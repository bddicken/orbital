import {Box3,BufferAttribute,BufferGeometry,Matrix4,Mesh,Vector3,type Frustum,type FrustumArray,type GeometryGroup,type Object3D} from 'three'
import {sectionBatches} from './section-batches'
import {minLevelIndices,type CabinLevels,type MeshLevels,type SectionLevel} from './cabin-levels'

// The collision tree and interactive rays always see the whole original
// mesh. A draw-only child shares its buffers and picks contiguous runs
// of the index array for each view, including lights and mirror captures.
// No buffer is rebuilt or uploaded during a turn of the camera.
export type SectionView=(frustum:Frustum)=>Frustum

// A section far from the eye draws a reduced list of the same vertices,
// where one was baked and its deviation is small enough at that distance.
// The eye is the visitor's in every pass of a frame, shadows and mirrors
// included: a depth pass and the colour pass after it must agree exactly.
// A section that has changed keeps its new list until the eye has moved
// a little further, so that a slow drift does not flicker between two.
const slack=1.22
const detail={eye:new Vector3(),allowed:0,stamp:0}
/** Choose reductions for the frame about to be drawn. `allowed` is the
 * deviation accepted one metre from the eye, in metres: a share of the
 * size of a pixel there. Zero draws everything in full, as does a room
 * without baked reductions. */
export function sectionDetail(eye?:Vector3,allowed=0){
  detail.stamp++
  detail.allowed=eye?allowed:0
  if(eye)detail.eye.copy(eye)
}

function choose(options:(SectionLevel|undefined)[],world:Box3,last:number,budget=detail.allowed){
  if(budget>0&&options.length){
    const allowed=world.distanceToPoint(detail.eye)*budget
    for(let t=options.length-1;t>=0;t--){
      const level=options[t]
      if(level&&level.error<=allowed*(t<=last?slack:1))return t
    }
  }
  return -1
}

// The sphere of a long handrail or a thin control panel can reach well
// past the rim of a hatch. Cache its world box across passes, following
// moving doors and trays. Bind only this fitting and its view so a door
// can outlive the room without holding the other meshes in memory.
function clipped(mesh:Mesh,view?:SectionView,world=new Box3()){
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const model=new Matrix4()
  return (f:Frustum|FrustumArray)=>{
    if(view&&'planes' in f)f=view(f)
    if(world.isEmpty()||!model.equals(mesh.matrixWorld)){
      model.copy(mesh.matrixWorld)
      world.copy(g.boundingBox!).applyMatrix4(model).expandByScalar(.0005)
    }
    return f.intersectsBox(world)
  }
}

function drawMesh(source:Mesh,index:BufferAttribute){
  const full=source.geometry,g=new BufferGeometry()
  g.attributes=full.attributes
  g.index=index
  g.boundingSphere=full.boundingSphere
  g.boundingBox=full.boundingBox
  const image=new Mesh(g,Array.isArray(source.material)?source.material:[source.material])
  image.name=source.name+' sections'
  image.matrixAutoUpdate=false
  image.renderOrder=source.renderOrder
  image.castShadow=source.castShadow
  image.receiveShadow=source.receiveShadow
  image.raycast=()=>{}
  source.add(image)
  full.addEventListener('dispose',()=>g.dispose())
  return image
}

// A carrier, door or small fitting often has no sections. Keep its full
// mesh for contact and close views. A single child packs just the distinct
// reductions, with one immutable group per choice. This also lets eviction
// and GPU uploads see all the buffers, even the levels not in use today.
function singleDraw(source:Mesh,levels:MeshLevels,view?:SectionView){
  const full=source.geometry,material=source.material
  if(Array.isArray(material)||!full.index)return
  if(!full.boundingSphere)full.computeBoundingSphere()
  const options:SectionLevel[]=[],indices:BufferAttribute[]=[]
  let count=0,last=full.index.count
  for(const [i,level] of levels.sections[0].entries()){
    if(!level||level.count>=last)continue
    indices.push(levels.tiers[i])
    options.push({start:count,count:level.count,error:level.error})
    count+=level.count
    last=level.count
  }
  if(!count)return
  const array=full.attributes.position.count>65535?Uint32Array:Uint16Array
  const data=new array(count)
  const groups=options.map(({start,count},i)=>{
    data.set(indices[i].array,start)
    return {start,count,materialIndex:0}
  })
  const box=new Box3(),within=clipped(source,view,box)
  const image=drawMesh(source,new BufferAttribute(data,1)),g=image.geometry
  image.name=source.name+' reductions'
  let tier=-1,stamp=-1
  source.intersectsFrustum=frustum=>{
    g.groups.length=0
    if(!within(frustum))return false
    if(stamp!==detail.stamp){
      stamp=detail.stamp
      // A whole instrument can change at once, including its bright
      // hardware. Keep the error smaller than for individual rack cells.
      tier=choose(options,box,tier,detail.allowed*.76)
    }
    if(tier<0)return true
    g.groups.push(groups[tier])
    return false
  }
  image.intersectsFrustum=()=>g.groups.length>0
}

function sectionDraw(source:Mesh,sections:number[],view?:SectionView,levels?:MeshLevels){
  const material=source.material
  if(Array.isArray(material))return
  const full=source.geometry
  if(!full.boundingSphere)full.computeBoundingSphere()
  const draw=(index:BufferAttribute)=>{
    const image=drawMesh(source,index)
    // Three can compile the main draw list before traversing the shadow
    // camera. References retained by the first pass must remain immutable.
    const batch=material.transparent||'wireframe' in material&&material.wireframe
      ?undefined:sectionBatches(image,index,sections.length/7)
    return {image,g:image.geometry,batch,runs:new Map<number,GeometryGroup>()}
  }
  const ranges:{start:number;end:number;local:Box3;world:Box3;tier:number}[]=[]
  let start=0
  for(let i=0;i<sections.length;i+=7){
    const local=new Box3()
    local.min.fromArray(sections,i+1).multiplyScalar(1/32767)
    local.max.fromArray(sections,i+4).multiplyScalar(1/32767)
    // Inflate by two quantisation steps to cover rounding in the GPU.
    local.expandByScalar(2/32767)
    const end=start+sections[i]
    ranges.push({start,end,local,world:new Box3(),tier:-1})
    start=end
  }
  if(!full.index||start!==full.index.count)throw Error('Bad draw ranges in '+source.name)
  const whole=draw(full.index)
  // One more draw-only child for each reduction, all on the same vertices.
  const reduced=levels?.sections.length===ranges.length?levels.tiers.map(index=>index.count?draw(index):undefined):[]
  const {image,g}=whole
  const model=new Matrix4()
  let dirty=true,stamp=-1
  const pick=new Int8Array(ranges.length).fill(-1)
  // One open run for the whole list and one for each reduction.
  const lists=[whole,...reduced]
  const from=lists.map(()=>0),to=lists.map(()=>0)
  const open=lists.map(()=>false),blocked=lists.map(()=>false)
  const flush=(k:number)=>{
    if(!open[k])return
    open[k]=false
    const target=lists[k]!
    const key=from[k]*16777216+(to[k]-from[k])
    let span=target.runs.get(key)
    if(!span){
      // Spans already handed to a draw list are never changed, so the
      // cache can be emptied once a long flight has filled it.
      if(target.runs.size>2048)target.runs.clear()
      span={start:from[k],count:to[k]-from[k],materialIndex:0}
      target.runs.set(key,span)
    }
    target.g.groups.push(span)
  }
  const size=(i:number,tier:number)=>tier<0?ranges[i].end-ranges[i].start:levels!.sections[i][tier]!.count
  // Neighbouring sections often differ by one step, and every change of
  // list is another submission. A short run takes the finer list of a
  // neighbour instead: a few more triangles, never a larger deviation.
  const smooth=(count:number)=>{
    for(let a=0;a<count;){
      const tier=pick[a]
      let b=a+1,indices=size(a,tier)
      while(b<count&&pick[b]===tier){indices+=size(b,tier);b++}
      if(tier>=0&&indices<2400){
        const before=a?pick[a-1]:tier,after=b<count?pick[b]:tier
        // The coarser of the two finer neighbours joins a run for the least.
        const finer=Math.max(before<tier?before:-2,after<tier?after:-2)
        if(finer>-2){
          let held=true
          if(finer>=0)for(let k=a;k<b&&held;k++)held=!!levels!.sections[k][finer]
          if(held)for(let k=a;k<b;k++)pick[k]=finer
        }
      }
      a=b
    }
  }
  // Resolve short runs once in mesh order before clipping. Letting a
  // disappearing neighbour change the chosen tier made a stationary
  // rack pop during a pan, or disagree with its own shadow.
  const select=()=>{
    const count=ranges.length
    // A section that gains nothing from a reduction holds the same
    // triangles in several lists. Keep each run in one list for as long
    // as every section in it can be drawn from that list.
    let first=0,low=-1,high=-1
    for(let i=0;i<ranges.length;i++){
      const range=ranges[i]
      const most=range.tier=choose(levels!.sections[i],range.world,range.tier)
      let least=most
      while(least>=0&&size(i,least)===size(i,least-1))least--
      if(!i||Math.max(low,least)>Math.min(high,most)){
        for(let n=first;n<i;n++)pick[n]=high
        first=i
        low=least
        high=most
      }else{
        low=Math.max(low,least)
        high=Math.min(high,most)
      }
    }
    for(let n=first;n<count;n++)pick[n]=high
    if(count>1)smooth(count)
  }
  image.intersectsFrustum=frustum=>{
    const original=frustum
    if(view&&'planes' in frustum)frustum=view(frustum)
    if(dirty||!model.equals(image.matrixWorld)){
      model.copy(image.matrixWorld)
      for(const {world,local} of ranges)world.copy(local).applyMatrix4(model)
      dirty=false
      stamp=-1
    }
    for(const list of lists)if(list)list.g.groups.length=0
    if(reduced.length&&stamp!==detail.stamp){
      select()
      stamp=detail.stamp
    }
    for(let i=0;i<ranges.length;i++){
      if(!frustum.intersectsBox(ranges[i].world))continue
      const tier=pick[i],k=tier+1
      let a=ranges[i].start,b=ranges[i].end
      if(tier>=0){
        const level=levels!.sections[i][tier]!
        a=level.start
        b=a+level.count
      }
      // This section is drawn from one list. No run in another list that
      // also holds it may be carried across it, or it would be drawn twice.
      for(let other=0;other<lists.length;other++)
        if(other!==k&&open[other]&&(other===0||levels!.sections[i][other-1]))blocked[other]=true
      // Drawing a few hundred trivially rejected triangles costs
      // less than another submission. Coalesce across short gaps.
      if(open[k]&&a>=to[k]&&(a===to[k]||!blocked[k]&&a-to[k]<1704))to[k]=b
      else{
        flush(k)
        open[k]=true
        from[k]=a
        to[k]=b
      }
      blocked[k]=false
    }
    for(let k=0;k<lists.length;k++){
      flush(k)
      const list=lists[k]
      if(list&&'planes' in original)list.batch?.(list.g.groups,original)
    }
    return g.groups.length>0
  }
  source.intersectsFrustum=()=>false
  for(const tier of reduced){
    if(!tier)continue
    // The test above has just filled these for the same pass: Three
    // visits the children of a mesh in order, and this one comes after.
    tier.image.intersectsFrustum=()=>tier.g.groups.length>0
  }
}

// A single geometry box cannot bound a chain of instances or a skin.
function dynamic(this:Mesh,view:SectionView,f:Frustum|FrustumArray){
  return ('planes' in f?view(f):f).intersectsObject(this)
}

export function cabinSections(root:Object3D,view?:SectionView,levels?:CabinLevels){
  const sources:Mesh[]=[]
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    if(o.geometry.userData.sections||o.intersectsFrustum===Mesh.prototype.intersectsFrustum)sources.push(o)
  })
  for(const mesh of sources){
    if('boundingSphere' in mesh||mesh.morphTargetInfluences){
      if(view)mesh.intersectsFrustum=dynamic.bind(mesh,view)
      continue
    }
    const sections:number[]=mesh.geometry.userData.sections
    if(sections){
      sectionDraw(mesh,sections,view,levels?.attach(mesh.geometry,sections.length/7))
      continue
    }
    const reduced=levels&&mesh.geometry.index&&mesh.geometry.index.count>=minLevelIndices
      ?levels.attach(mesh.geometry,1):undefined
    if(reduced)singleDraw(mesh,reduced,view)
    else if(view)mesh.intersectsFrustum=clipped(mesh,view)
  }
}
