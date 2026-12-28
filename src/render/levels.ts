import {ShellOcclusion} from './shell-occlusion'
import {pixelScale} from './display-size'
import {Frustum,InstancedMesh,Matrix4,Box3,BufferAttribute,BufferGeometry,Mesh,SkinnedMesh,Sphere,Vector3,Vector4,type Camera,type Object3D,type RenderItem,type WebGLRenderer} from 'three'
import {auxiliaryView} from './feed-target'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Repeated,reduction,type Reduction} from './repeated'
import {inflatedResponse} from '../raster'

export const minIndices=6600
// Layer 0 is the visible station, 1 is the helmet in first person.
// The Sun can see the individual sections even in the distant view.
export const castSections=2
const stationCasterBudget=.25

// The optional index sets refer to vertices in the *final* Meshopt GLBs.
// Ignore stale data after an asset rebuild, even if the counts still match.
export function meshKey(geometry:BufferGeometry){
  const p=geometry.attributes.position,index=geometry.index!
  let hash=2166136261
  for(let i=0;i<67;i++){
    const k=index.getX(Math.floor(i*index.count/67))
    hash=Math.imul(hash^k,16777619)
    hash=Math.imul(hash^Math.round(p.getX(k)*1e6),16777619)
    hash=Math.imul(hash^Math.round(p.getY(k)*1e6),16777619)
    hash=Math.imul(hash^Math.round(p.getZ(k)*1e6),16777619)
  }
  return p.count+'/'+index.count+'/'+(hash>>>0)
}
export interface IndexSet {offset:number;bytes:number;count:number;error:number}
export interface Section {bounds:number[];runs:number[];levels:IndexSet[]}
export type Manifest=Record<string,Section[]>
interface Span {index:BufferAttribute;start:number;shadow:boolean}
interface Level extends Reduction {span?:Span}
interface Part {geometry:BufferGeometry;levels:Level[];runs:number[]}
interface Batch {mesh:Mesh;items:Detail[];error:number;combined:boolean;matrix:Matrix4}

const point=new Vector3(),bounds=new Box3()
const frustum=new Frustum(),clip=new Matrix4()
const crop=new Matrix4(),rect=new Vector4(),viewport=new Vector4()

// The scissor rejects pixels behind cabin walls. Cull station sections and
// instances there too, without changing the actual lens, detail or shadows.
export function stationProjection(renderer:WebGLRenderer,camera:Camera){
  const projection=camera.projectionMatrix
  if(renderer.getRenderTarget()||!renderer.getScissorTest())return projection
  const {x,y,z:w,w:h}=renderer.getScissor(rect).multiplyScalar(renderer.getPixelRatio()).round()
  const {x:left,y:bottom,z:width,w:height}=renderer.getCurrentViewport(viewport)
  // Match WebGL's physical pixel rectangle, with a one-pixel guard.
  return crop.set(
    width/(w+2),0,0,(width-2*(x-left)-w)/(w+2),
    0,height/(h+2),0,(height-2*(y-bottom)-h)/(h+2),
    0,0,1,0,
    0,0,0,1,
  ).multiply(projection)
}

class Detail {
  bounds=new Box3()
  span?:Span
  range={start:0,count:0}
  private last=0
  constructor(readonly mesh:Mesh,readonly levels:Level[]){
    const g=mesh.geometry,full=g.index!,normal=g.drawRange
    // A 2 mm texel in the suit depth pass can still use the finest
    // reduction. Keep a tighter tolerance for station shadows.
    const caster=mesh instanceof SkinnedMesh||mesh.morphTargetInfluences?.length ? .68 : stationCasterBudget
    const shadowRange={start:0,count:0}
    const choose=(renderer:WebGLRenderer,camera:Camera,shadow:boolean)=>{
      if(normal.count<full.count)return
      const fixed=camera.projectionMatrix.elements[15]===1
      let footprint=pixelScale(renderer,camera)
      if(!fixed){
        point.setFromMatrixPosition(camera.matrixWorld)
        bounds.copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld)
        footprint*=bounds.distanceToPoint(point)
      }
      const main=!shadow&&!fixed&&!auxiliaryView(camera,renderer.getRenderTarget())
      const budget=shadow?(fixed?caster:Math.max(caster,.55)):.5
      const level=this.pick(footprint,main,budget)
      if(shadow&&level.span?.shadow){
        // The Sun needs one section even when the colour pass already
        // joined its draw to the next one. Keep those two ranges separate.
        g.index=level.span.index
        shadowRange.start=level.span.start
        shadowRange.count=level.index.count
        g.drawRange=shadowRange
      }else g.index=level.index
    }
    mesh.onBeforeRender=(renderer,_scene,camera,_geometry,material)=>{
      if(this.span){
        g.index=this.span.index
        g.drawRange=this.range
      }else choose(renderer,camera,material.type==='MeshDepthMaterial')
    }
    mesh.onBeforeShadow=(renderer,_mesh,_camera,light)=>choose(renderer,light,true)
    // The collision BVHs, tether and handrail queries must always see
    // the source index, including the exact cutouts of active grips.
    mesh.onAfterRender=mesh.onAfterShadow=()=>{g.index=full;g.drawRange=normal}
  }
  pick(footprint:number,main:boolean,budget:number){
    const next=reduction(this.levels,footprint,main?this.last:0,budget)
    if(main)this.last=next
    return this.levels[next]
  }
}

function sectionSize(runs:number[]){
  let count=0
  for(let i=1;i<runs.length;i+=2)count+=runs[i]
  return count
}

// A view into one index buffer per tier. Lay out the spans before
// decoding so even a large truss needs only one copy of its indices.
function layout(sections:Section[],source:BufferGeometry,sunStep:number){
  const array=source.attributes.position.count>65535?Uint32Array:Uint16Array
  const rails=!!source.attributes._mount
  const sizes=new Map<number,number>(),mixed=new Set<number>()
  let error=0
  const rows=sections.map(({runs,levels})=>{
    const all=[{error:0,count:sectionSize(runs)},...levels]
    const last=levels.length,solar=reduction(all,sunStep,0,stationCasterBudget)
    error=Math.max(error,all[last].error)
    return all.map(({count},i)=>{
      // Count from the orbit tier (0) so adjacent sections with
      // different numbers of reductions can still draw together.
      if(rails&&i===0&&last>0)return
      const tier=i===last?0:i>0?last-i:solar===0?-1:-2
      if(tier>0&&i!==solar)mixed.add(tier)
      const start=sizes.get(tier)??0
      sizes.set(tier,start+count)
      return {tier,start}
    })
  })
  const indices=new Map<number,BufferAttribute>()
  for(const [tier,size] of sizes)indices.set(tier,new BufferAttribute(new array(size),1))
  // At startup a shadow cast by one section should not upload a
  // whole tier. Give full-resolution casters their own shared buffer
  // and use individual views for reductions that only some casters need.
  const spans=rows.map(row=>row.map(slot=>slot&&{
    index:indices.get(slot.tier)!,start:slot.start,shadow:!mixed.has(slot.tier),
  }))
  return {spans,distant:{index:indices.get(0)!,error}}
}

export class ExteriorLevels {
  private sections:Manifest={}
  private data?:Uint8Array
  private attached=new WeakMap<BufferGeometry,Part[]>()
  private batches:Batch[]=[]
  private distant=new WeakMap<BufferGeometry,Level>()
  private singles:Mesh[]=[]
  private repeated:Repeated[]=[]

  private source=new WeakMap<Object3D,number>()
  // A combined draw takes its sort depth from the first visible section.
  // Letting that depth change the order of nearly flush parts made them
  // flicker on conventional depth buffers. Keep each material together,
  // then follow the same source and section order as the packed indices.
  readonly order=(a:RenderItem,b:RenderItem)=>
    a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
    a.material.id-b.material.id||a.materialVariant-b.materialVariant||
    (this.source.get(a.object)??a.id)-(this.source.get(b.object)??b.id)||a.id-b.id

  private shells?:ShellOcclusion
  constructor(private station?:Object3D,private sunStep=0){
    if(station)this.shells=new ShellOcclusion()
  }
  async load(path='./models/exterior-levels.bin?rev=40'){
    try{
      const response=await fetch(path)
      if(!response.ok)return
      const [data]=await Promise.all([inflatedResponse(response),MeshoptDecoder.ready])
      this.read(data.buffer)
    }catch{/* The source meshes are always playable at full detail. */}
  }
  read(buffer:ArrayBuffer){
    this.sections={}
    this.data=undefined
    if(buffer.byteLength<4)return
    const length=new DataView(buffer).getUint32(0,true)
    if(length>buffer.byteLength-4)return
    const manifest:Manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)))
    const payload=new Uint8Array(buffer,4+length)
    let cursor=0
    for(const [name,sections] of Object.entries(manifest)){
      const [,size]=name.split('/').map(Number)
      let used=0
      for(const {levels,runs,bounds} of sections){
        if(runs.length%2||sections.length>1&&bounds.length!==6)return
        let full=runs.length?0:size
        for(let i=0;i<runs.length;i+=2){
          if(runs[i]<0||runs[i]%3||runs[i+1]%3||runs[i]+runs[i+1]>size)return
          full+=runs[i+1]
        }
        used+=full
        for(const {offset,bytes,count,error} of levels){
          if(offset!==cursor||bytes<=0||count<=0||count%3||count>full||error<0)return
          cursor+=bytes
        }
      }
      if(used!==size)return
    }
    if(cursor!==payload.length)return
    this.sections=manifest
    this.data=payload
  }
  private decode(source:BufferGeometry):Part[]{
    const cached=this.attached.get(source)
    if(cached)return cached
    const sections=this.sections[meshKey(source)]??[]
    const array=source.attributes.position.count>65535?Uint32Array:Uint16Array
    const packed=sections.length>1?layout(sections,source,this.sunStep):undefined
    function target(span:Span|undefined,count:number){
      return span?span.index.array.subarray(span.start,span.start+count):new array(count)
    }
    const parts=sections.map(({runs,bounds,levels},part)=>{
      const spans=packed?.spans[part],full=spans?.[0]
      let geometry=source
      if(runs.length){
        geometry=new BufferGeometry()
        geometry.attributes={...source.attributes}
        const high=target(full,sectionSize(runs))
        for(let i=0,j=0;i<runs.length;i+=2){
          high.set(source.index!.array.subarray(runs[i],runs[i]+runs[i+1]),j)
          j+=runs[i+1]
        }
        // Close rail grips edit individual sections as they switch to
        // instances. Keep their mutable lists out of all shared draws.
        geometry.index=new BufferAttribute(source.attributes._mount&&full?high.slice():high,1)
        geometry.boundingBox=new Box3(new Vector3().fromArray(bounds),new Vector3().fromArray(bounds,3))
        geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new Sphere())
      }else if(!geometry.boundingBox)geometry.computeBoundingBox()
      const choices:Level[]=[{index:geometry.index!,error:0,span:source.attributes._mount?undefined:full}]
      for(const {offset,bytes,count,error} of levels){
        const span=spans?.[choices.length],reduced=target(span,count)
        const dest=new Uint8Array(reduced.buffer,reduced.byteOffset,reduced.byteLength)
        MeshoptDecoder.decodeIndexBuffer(dest,count,reduced.BYTES_PER_ELEMENT,this.data!.subarray(offset,offset+bytes))
        choices.push({index:new BufferAttribute(reduced,1),error,span})
      }
      return {geometry,levels:choices,runs}
    })
    if(packed)this.distant.set(source,packed.distant)
    this.attached.set(source,parts)
    return parts
  }
  private batch(mesh:Mesh,items:Detail[]){
    const g=mesh.geometry,full=g.index!
    const combined=this.distant.get(g)!
    if(!g.boundingBox)g.computeBoundingBox()
    const {index,error}=combined
    mesh.castShadow=false
    mesh.onBeforeRender=()=>{g.index=index}
    mesh.onAfterRender=()=>{g.index=full}
    this.batches.push({mesh,items,error,combined:false,matrix:new Matrix4().makeScale(0,0,0)})
  }
  view(renderer:WebGLRenderer,camera:Camera,depth:boolean,projection=camera.projectionMatrix){
    if(!this.batches.length&&!this.singles.length&&!this.repeated.length)return
    point.setFromMatrixPosition(camera.matrixWorld)
    const fixed=camera.projectionMatrix.elements[15]===1
    const main=!depth&&!fixed&&!auxiliaryView(camera,renderer.getRenderTarget())
    const wide=main&&point.lengthSq()>70**2
    const cover=main&&!wide?this.shells?.view(camera,projection,point):undefined
    const step=pixelScale(renderer,camera)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(projection,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    const budget=depth?(fixed?.25:.55):.5
    for(const family of this.repeated)family.view(frustum,point,step,fixed,main,budget,cover)
    for(const mesh of this.singles){
      if(wide||frustum.intersectsBox(bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld))
        &&!cover?.hidden(bounds))mesh.layers.set(0)
      else mesh.layers.set(castSections)
    }
    for(const batch of this.batches){
      const {mesh,items,error}=batch
      if(!mesh.visible)continue
      // In orbit the entire assembly often fits the coarsest level.
      // The Sun still renders individual sections using its own budget.
      const combined=wide&&bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
        .distanceToPoint(point)*step*.5>=error
      if(combined){
        if(!batch.combined){
          batch.combined=true
          mesh.layers.enable(0)
          for(const item of items)item.mesh.layers.set(castSections)
        }
        continue
      }
      if(batch.combined){
        batch.combined=false
        mesh.layers.disable(0)
      }
      // Sections are identity children. Only articulating assemblies
      // need to recompute their world boxes during a spacewalk.
      if(!batch.matrix.equals(mesh.matrixWorld)){
        batch.matrix.copy(mesh.matrixWorld)
        for(const item of items)item.bounds.copy(item.mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
      }
      let run:Detail|undefined
      for(const item of items){
        const node=item.mesh,g=node.geometry
        item.span=undefined
        // A draw shared with a neighbour must also survive Three's
        // per-object sphere test on the first section of the run.
        if(!frustum.intersectsBox(item.bounds)||cover?.hidden(item.bounds)||!frustum.intersectsObject(node)){
          node.layers.set(castSections)
          run=undefined
          continue
        }
        node.layers.set(0)
        if(g.drawRange.count<item.levels[0].index.count){run=undefined;continue}
        const level=item.pick(step*(fixed?1:item.bounds.distanceToPoint(point)),main,budget)
        const span=level.span
        if(!span){run=undefined;continue}
        if(run?.span&&run.span.index===span.index&&run.range.start+run.range.count===span.start){
          run.range.count+=level.index.count
          node.layers.set(castSections)
        }else{
          run=item
          item.span=span
          item.range.start=span.start
          item.range.count=level.index.count
        }
      }
    }
  }
  private single(mesh:Mesh){
    if(!mesh.frustumCulled||Array.isArray(mesh.material)||mesh.material.transparent)return
    if(mesh.layers.mask!==1||mesh.morphTargetInfluences||mesh instanceof SkinnedMesh||mesh instanceof InstancedMesh)return
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
    this.singles.push(mesh)
  }
  install(root:Object3D,split?:(mesh:Mesh,sections:Mesh[],runs:number[][])=>void){
    const meshes:Mesh[]=[]
    const copies=new Map<Object3D,Map<BufferGeometry,Mesh[]>>()
    root.traverse(o=>{
      if(!(o instanceof Mesh)||!o.layers.mask||!o.geometry.index)return
      if(o.userData.sourceElement!==undefined&&o.parent){
        // Separated by parent so that the two rotating radiator beams
        // retain their own rigid transforms and cached shadow poses.
        let siblings=copies.get(o.parent)
        if(!siblings)copies.set(o.parent,siblings=new Map())
        const group=siblings.get(o.geometry)??[]
        group.push(o)
        siblings.set(o.geometry,group)
      }else if(this.data&&o.geometry.index.count>=minIndices)meshes.push(o)
      else if(root===this.station)this.single(o)
    })
    for(const siblings of copies.values())for(const [geometry,group] of siblings){
      let levels:Level[]=[{index:geometry.index!,error:0}]
      try{
        const parts=this.decode(geometry)
        if(parts.length===1)levels=parts[0].levels
      }catch{/* A missing reduction still permits instancing. */}
      this.repeated.push(new Repeated(group,levels,castSections))
    }
    for(const mesh of meshes){
      let parts:Part[]
      try{parts=this.decode(mesh.geometry)}
      catch{continue} // A damaged optional stream must not block entry.
      if(!parts.length){
        if(root===this.station)this.single(mesh)
        continue
      }
      if(parts.length===1){
        new Detail(mesh,parts[0].levels)
        this.single(mesh)
        continue
      }
      // Keep the original node, transform, assembly metadata and complete
      // collision mesh. Use individually culled sections at close range.
      mesh.layers.disableAll()
      const sections:Mesh[]=[],items:Detail[]=[]
      for(const {geometry,levels} of parts){
        const section=new Mesh(geometry,mesh.material)
        this.source.set(section,mesh.id)
        section.matrixAutoUpdate=false
        section.renderOrder=mesh.renderOrder
        section.castShadow=mesh.castShadow
        section.receiveShadow=mesh.receiveShadow
        mesh.add(section)
        sections.push(section)
        items.push(new Detail(section,levels))
      }
      this.batch(mesh,items)
      split?.(mesh,sections,parts.map(p=>p.runs))
    }
  }
}
