import {
  Box3,BufferAttribute,BufferGeometry,Color,CylinderGeometry,DynamicDrawUsage,InstancedMesh,Matrix4,
  Mesh,MeshStandardMaterial,Vector3,type Object3D,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {quarter,sections} from './rail-section'
import {pedestal,pedestalDepth} from './rail-pedestal'
import {brackets,type Bracket} from './rail-bracket'
import {updateInstances} from '../render/instances'

const dir=new Vector3(),point=new Vector3(),ab=new Vector3(),ac=new Vector3()
const broad=new Vector3(),normal=new Vector3(),position=new Vector3()
const unpose=new Matrix4()
const sleeve=new Matrix4()

// A short, chamfered collar sits over the two ends of each extrusion.
// The tapered pedestals use this cap. The other brackets include their own.
function collar(){
  const parts:BufferGeometry[]=[]
  const add=(geometry:BufferGeometry,hex:number)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry
    const rgb=new Color(hex),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
    g.setAttribute('color',new BufferAttribute(colors,3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  add(new RoundedBoxGeometry(.024,.0446,.0266,1,.0026),0xd6ad56)
  for(const side of [-1,1]){
    const head=(top:number,bottom:number,height:number,z:number,n:number,hex:number)=>{
      const g=new CylinderGeometry(top,bottom,height,n)
      add(g.rotateX(side*Math.PI*.5).translate(0,0,z*side),hex)
    }
    head(.0061,.0067,.001,.01367,16,0x574b3d)
    head(.0057,.0061,.0008,.01446,16,0xafaba0)
    head(.0041,.0047,.00187,.01574,6,0xddd2b4)
    head(.0021,.0021,.00025,.01668,6,0x38332d)
  }
  return mergeGeometries(parts)
}

// Section A-A in NASA CR-2008-214165, figure 12. Round both lips and
// narrow the web. The transverse scale comes from each actual extrusion.
function dogBone(){
  const ring:number[][]=[]
  for(const [sx,sy] of [[1,1],[1,-1],[-1,-1],[-1,1]]){
    const path=sx===sy?quarter:[...quarter].reverse()
    for(const [y,z] of path.slice(0,-1))ring.push([y*.001*sx,z*.001*sy])
  }
  const xyz:number[]=[],normals:number[]=[],index:number[]=[]
  const n=ring.length
  for(let i=0;i<n;i++){
    const [y,z]=ring[i],a=ring[(i+n-1)%n],b=ring[(i+1)%n]
    const dy=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dy,dz)
    for(const x of [-.5,.5]){
      xyz.push(x,y,z)
      normals.push(0,-dz/length,dy/length)
    }
    const s=i*2,t=(i+1)%n*2
    index.push(s,s+1,t,t,s+1,t+1)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3))
  g.setAttribute('normal',new BufferAttribute(new Float32Array(normals),3))
  g.setIndex(index)
  return g
}

type Mount=Bracket|'pedestal'
type Ends=[Bracket,number][]

class Grip {
  a=new Vector3()
  b=new Vector3()
  middle=new Vector3()
  length:number
  axis=new Vector3()
  wide=new Vector3()
  score=0
  close=false
  fittings=false
  changed=false
  placement=new Matrix4()
  triangles:number[]=[]
  supports:number[]=[]
  feet:{type:Mount;pose:Matrix4}[]=[]
  constructor(readonly mm:number[]){
    this.a.fromArray(mm).multiplyScalar(.001)
    this.b.fromArray(mm,3).multiplyScalar(.001)
    this.middle.copy(this.a).lerp(this.b,.5)
    this.length=this.a.distanceTo(this.b)
    this.axis.subVectors(this.b,this.a).normalize()
  }
  distance(eye:Vector3){
    const d=dir.subVectors(eye,this.a).dot(this.axis)
    return point.copy(this.a).addScaledVector(this.axis,Math.min(this.length,Math.max(0,d))).distanceToSquared(eye)
  }
}

// Match the cut-out rail triangles to the same millimetre spans used by
// the hands. The widest longitudinal face gives the roll of the section.
// Some spans (including cylindrical Russian rails) have no matching cutout.
function identify(mesh:Mesh,spans:number[][]){
  const index=mesh.geometry.index!,p=mesh.geometry.attributes.position
  const mount=mesh.geometry.attributes._mount
  const styles:Partial<Record<number,Ends>>=mesh.parent!.userData.mounts??{}
  const endpoints=new Map<number,Grip[]>(),grips=spans.map(mm=>new Grip(mm))
  const key=(x:number,y:number,z:number)=>(x*2048+y)*2048+z
  const cell=.074
  for(const grip of grips)for(const q of [grip.a,grip.b]){
    const a=Math.floor(q.x/cell),b=Math.floor(q.y/cell),c=Math.floor(q.z/cell)
    for(let x=a;x<=a+1;x++)for(let y=b;y<=b+1;y++)for(let z=c;z<=c+1;z++){
      const k=key(x,y,z)
      if(!endpoints.has(k))endpoints.set(k,[])
      endpoints.get(k)!.push(grip)
    }
  }
  // Most vertices belong to mounts. Skip them before transforming, and
  // avoid retaining hundreds of thousands of short-lived Vector3s.
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const vertex=(target:Vector3,k:number)=>target.fromBufferAttribute(p,k).applyMatrix4(mesh.matrixWorld)
  for(let i=0;i<index.count;i+=3){
    const id=mount?.getX(index.getX(i))??0
    if(id){
      grips[(id-1)>>1].supports.push(i)
      continue
    }
    vertex(a,index.getX(i))
    const bucket=endpoints.get(key(Math.round(a.x/cell),Math.round(a.y/cell),Math.round(a.z/cell)))
    if(!bucket)continue
    vertex(b,index.getX(i+1))
    vertex(c,index.getX(i+2))
    let chosen:Grip|undefined,best=.032**2
    for(const grip of bucket){
      const d=Math.min(a.distanceToSquared(grip.a),a.distanceToSquared(grip.b))
      if(d>=best||grip.distance(b)>.032**2||grip.distance(c)>.032**2)continue
      chosen=grip
      best=d
    }
    if(!chosen)continue
    chosen.triangles.push(i)
    normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a))
    const area=normal.lengthSq()
    if(area>chosen.score){
      chosen.wide.crossVectors(normal,chosen.axis).normalize()
      chosen.score=area
    }
  }
  const fitted:Grip[]=[]
  for(const g of grips){
    if(g.triangles.length<6||g.score<(.008*g.length)**2)continue
    normal.crossVectors(g.axis,g.wide).normalize()
    let width=0,depth=0
    for(const k of g.triangles)for(let j=0;j<3;j++){
      const v=vertex(dir,index.getX(k+j)).sub(g.middle)
      width=Math.max(width,Math.abs(v.dot(g.wide)))
      depth=Math.max(depth,Math.abs(v.dot(normal)))
    }
    if(width<.014||width>.027||depth<.006||depth>.0165)continue
    if(g.supports.length){
      // The collision mesh retains the original cap and taper. Recover
      // the bearing plane at each end from its labelled vertices.
      const depths=[0,0]
      const ends=styles[(mount.getX(index.getX(g.supports[0]))-1)>>1]
      for(const i of g.supports)for(let j=i;j<i+3;j++){
        const k=index.getX(j),end=(mount.getX(k)-1)&1
        const d=vertex(dir,k).sub(g.a).dot(normal)
        if(Math.abs(d)>Math.abs(depths[end]))depths[end]=d
      }
      for(let j=0;j<2;j++){
        const z=normal.clone().multiplyScalar(-Math.sign(depths[j]))
        const x=g.axis.clone().multiplyScalar(j?-1:1),y=z.clone().cross(x)
        const [type,inset]=ends?.[j]??['pedestal',30]
        const center=(j?g.b:g.a).clone().addScaledVector(x,inset*.0001)
        if(type==='pedestal')z.multiplyScalar(Math.abs(depths[j])/pedestalDepth)
        g.feet.push({type,pose:new Matrix4().makeBasis(x,y,z).setPosition(center)})
      }
    }
    sections.set(g.mm,{wide:g.wide,width,depth})
    g.placement.makeBasis(g.axis.clone().multiplyScalar(g.length),
      broad.copy(g.wide).multiplyScalar(width/.019),normal.multiplyScalar(depth/.01)).setPosition(g.middle)
    fitted.push(g)
  }
  return fitted
}

// The distant rail mesh is cut into independently culled sections. A
// section has to change only when one of its grips changes representation.
// Copy whole spans of the index buffer rather than visiting each triangle.
class RailSection {
  private runs:{start:number;owner?:Grip;support:boolean}[]=[]
  private source:BufferAttribute['array']
  constructor(private geometry:BufferGeometry,owners:(Grip|undefined)[],runs?:number[],full?:BufferAttribute){
    const idx=geometry.index!,mount=geometry.attributes._mount
    idx.setUsage(DynamicDrawUsage)
    this.source=full?.array??idx.array.slice()
    // A few adjacent grips share a welded vertex. Use the actual
    // triangle offset, including after the level builder partitions a bank.
    const spans=runs??[0,idx.count]
    let previous:Grip|undefined,foot=false,i=0
    for(let k=0;k<spans.length;k+=2){
      const end=spans[k]+spans[k+1]
      for(let j=spans[k];j<end;j+=3,i+=3){
        const owner=owners[j/3],support=!!mount?.getX(idx.getX(i))
        if(!i||owner!==previous||foot!==support)this.runs.push({start:i,owner,support})
        previous=owner;foot=support
      }
    }
  }
  update(){
    if(!this.runs.some(r=>r.owner?.changed))return
    const index=this.geometry.index!,src=this.source
    let from=0,n=0
    for(let i=0;i<this.runs.length;i++){
      const {owner,start,support}=this.runs[i]
      if(!owner?.close||support&&!owner.fittings)continue
      if(start>from){
        index.array.set(src.subarray(from,start),n)
        n+=start-from
      }
      from=this.runs[i+1]?.start??src.length
    }
    if(from<src.length)index.array.set(src.subarray(from),n)
    n+=src.length-from
    this.geometry.setDrawRange(0,n)
    index.clearUpdateRanges()
    if(n)index.addUpdateRange(0,n)
    index.needsUpdate=true
  }
}

class RailBank {
  private inverse=new Matrix4()
  private bounds=new Box3()
  private detail:InstancedMesh
  private fittings:InstancedMesh
  private feet=new Map<Mount,InstancedMesh>()
  readonly distant:Mesh
  private sections?:RailSection[]
  private last=new Vector3(Infinity,0,0)
  private scale=0
  constructor(private mesh:Mesh,private grips:Grip[],shaft:BufferGeometry,material:MeshStandardMaterial,
    mount:BufferGeometry,finish:MeshStandardMaterial,forms:Record<Mount,BufferGeometry>){
    this.inverse.copy(mesh.matrixWorld).invert()
    const g=mesh.geometry,low=new BufferGeometry()
    low.attributes={...g.attributes}
    low.index=g.index!.clone().setUsage(DynamicDrawUsage)
    low.boundingSphere=g.boundingSphere
    low.boundingBox=g.boundingBox
    for(const grip of grips){
      this.bounds.expandByPoint(grip.a).expandByPoint(grip.b)
    }
    // The full index buffer stays intact for ray tests and tether contact.
    const distant=this.distant=new Mesh(low,mesh.material)
    mesh.layers.disableAll()
    const detail=this.detail=new InstancedMesh(shaft,material,grips.length)
    const fittings=this.fittings=new InstancedMesh(mount,finish,grips.length*2)
    const layers=[detail,fittings]
    for(const type of Object.keys(forms) as Mount[]){
      let count=0
      for(const grip of grips)for(const foot of grip.feet)if(foot.type===type)count++
      if(!count)continue
      const parts=new InstancedMesh(forms[type],finish,count)
      parts.name='Handrail '+type
      this.feet.set(type,parts)
      layers.push(parts)
    }
    for(const part of layers){
      part.instanceMatrix.setUsage(DynamicDrawUsage)
      part.matrixAutoUpdate=false
      part.matrix.copy(this.inverse)
      part.count=0
      part.visible=false
    }
    for(const child of [distant,...layers]){
      child.castShadow=child.receiveShadow=true
      mesh.add(child)
    }
  }
  split(sections:Mesh[],runs:number[][]){
    const owners=this.owners()
    this.sections=sections.map((p,i)=>new RailSection(p.geometry,owners,runs[i]))
  }
  private owners(){
    const owners:(Grip|undefined)[]=new Array(this.mesh.geometry.index!.count/3)
    for(const grip of this.grips){
      for(const i of grip.triangles)owners[i/3]=grip
      for(const i of grip.supports)owners[i/3]=grip
    }
    return owners
  }
  update(eye:Vector3,scale:number){
    unpose.multiplyMatrices(this.mesh.matrixWorld,this.inverse).invert()
    position.copy(eye).applyMatrix4(unpose)
    if(!this.detail.count&&this.bounds.distanceToPoint(position)>5*scale)return
    if(position.distanceToSquared(this.last)<.16**2&&Math.abs(scale-this.scale)<.018)return
    this.last.copy(position)
    this.scale=scale
    const inverseArea=1/(scale*scale)
    let changed=false,clamps=false
    for(const grip of this.grips){
      const distance=grip.distance(position)*inverseArea
      const close=distance<(grip.close?5.2:4.48)**2
      const fittings=distance<(grip.fittings?2.67:2.29)**2
      grip.changed=close!==grip.close||fittings!==grip.fittings
      if(close!==grip.close){changed=true;grip.close=close}
      if(fittings!==grip.fittings){clamps=true;grip.fittings=fittings}
    }
    if(clamps){
      const part=this.fittings
      part.count=0
      for(const mesh of this.feet.values())mesh.count=0
      for(const g of this.grips)if(g.fittings){
        for(const {pose,type} of g.feet){
          const batch=this.feet.get(type)!
          batch.setMatrixAt(batch.count++,pose)
        }
        if(g.feet.length&&g.feet[0].type!=='pedestal')continue
        sleeve.copy(g.placement).scale(broad.set(1/g.length,1,1))
        const inset=g.feet.length?.003:.009
        part.setMatrixAt(part.count++,sleeve.setPosition(point.copy(g.a).addScaledVector(g.axis,inset)))
        part.setMatrixAt(part.count++,sleeve.setPosition(point.copy(g.b).addScaledVector(g.axis,-inset)))
      }
      updateInstances(part)
      for(const mesh of this.feet.values())updateInstances(mesh)
    }
    if(!changed&&!clamps)return
    const detail=this.detail
    detail.count=0
    for(const grip of this.grips)if(grip.close)detail.setMatrixAt(detail.count++,grip.placement)
    updateInstances(detail)
    this.sections??=[new RailSection(this.distant.geometry,this.owners(),undefined,this.mesh.geometry.index!)]
    for(const section of this.sections)section.update()
  }
}

export class RailProfiles {
  private banks:RailBank[]=[]
  readonly fittings=new MeshStandardMaterial({name:'Rail collar',metalness:.68,roughness:.37,vertexColors:true})
  count=0
  split(mesh:Mesh,sections:Mesh[],runs:number[][]){
    this.banks.find(bank=>bank.distant===mesh)?.split(sections,runs)
  }
  install(root:Object3D,material:MeshStandardMaterial){
    root.updateMatrixWorld(true)
    const shaft=dogBone(),mount=collar(),forms={pedestal:pedestal(),...brackets()}
    const meshes:Mesh[]=[]
    root.traverse(o=>{
      if(o instanceof Mesh&&o.material.name==='EVA handrail'&&o.parent?.userData.spans)meshes.push(o)
    })
    for(const mesh of meshes){
      const grips=identify(mesh,mesh.parent!.userData.spans)
      if(!grips.length)continue
      this.count+=grips.length
      this.banks.push(new RailBank(mesh,grips,shaft,material,mount,this.fittings,forms))
    }
  }
  update(eye:Vector3,scale=1){for(const bank of this.banks)bank.update(eye,scale)}
}
