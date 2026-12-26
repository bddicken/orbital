import {Box3,BufferGeometry,Matrix4,Mesh,Vector3,type Frustum,type GeometryGroup,type Object3D} from 'three'
import type {CabinLevels,MeshLevels} from './cabin-levels'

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
// Scratch for one visibility test: the sections in view and their lists.
const seen:number[]=[],pick:number[]=[]
/** Choose reductions for the frame about to be drawn. `allowed` is the
 * deviation accepted one metre from the eye, in metres: a share of the
 * size of a pixel there. Zero draws everything in full, as does a room
 * without baked reductions. */
export function sectionDetail(eye?:Vector3,allowed=0){
  detail.stamp++
  detail.allowed=eye?allowed:0
  if(eye)detail.eye.copy(eye)
}

function sectionDraw(source:Mesh,sections:number[],view?:SectionView,levels?:MeshLevels){
  const material=source.material
  if(Array.isArray(material))return
  const full=source.geometry
  if(!full.boundingSphere)full.computeBoundingSphere()
  const draw=(index=full.index)=>{
    const g=new BufferGeometry()
    g.attributes=full.attributes
    g.index=index
    g.boundingSphere=full.boundingSphere
    g.boundingBox=full.boundingBox
    const image=new Mesh(g,[material])
    image.name=source.name+' sections'
    image.castShadow=source.castShadow
    image.receiveShadow=source.receiveShadow
    image.raycast=()=>{}
    // Three can compile the main draw list before traversing the shadow
    // camera. References retained by the first pass must remain immutable.
    return {image,g,runs:new Map<number,GeometryGroup>()}
  }
  const ranges:{start:number;end:number;local:Box3;world:Box3;tier:number;stamp:number}[]=[]
  let start=0
  for(let i=0;i<sections.length;i+=7){
    const local=new Box3()
    local.min.fromArray(sections,i+1).multiplyScalar(1/32767)
    local.max.fromArray(sections,i+4).multiplyScalar(1/32767)
    // Inflate by two quantisation steps to cover rounding in the GPU.
    local.expandByScalar(2/32767)
    const end=start+sections[i]
    ranges.push({start,end,local,world:new Box3(),tier:-1,stamp:-1})
    start=end
  }
  if(!full.index||start!==full.index.count)throw Error('Bad draw ranges in '+source.name)
  const whole=draw()
  // One more draw-only child for each reduction, all on the same vertices.
  const reduced=levels?.sections.length===ranges.length?levels.tiers.map(index=>index.count?draw(index):undefined):[]
  const {image,g}=whole
  const model=new Matrix4()
  let dirty=true
  const choose=(i:number)=>{
    const range=ranges[i]
    if(range.stamp===detail.stamp)return range.tier
    range.stamp=detail.stamp
    const options=levels!.sections[i]
    let tier=-1
    if(detail.allowed>0&&options.length){
      const allowed=range.world.distanceToPoint(detail.eye)*detail.allowed
      for(let t=options.length-1;t>=0;t--){
        const level=options[t]
        if(level&&level.error<=allowed*(t<=range.tier?slack:1)){tier=t;break}
      }
    }
    return range.tier=tier
  }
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
      let b=a+1,indices=size(seen[a],tier)
      while(b<count&&pick[b]===tier){indices+=size(seen[b],tier);b++}
      if(tier>=0&&indices<2400){
        const before=a?pick[a-1]:tier,after=b<count?pick[b]:tier
        // The coarser of the two finer neighbours joins a run for the least.
        const finer=Math.max(before<tier?before:-2,after<tier?after:-2)
        if(finer>-2){
          let held=true
          if(finer>=0)for(let k=a;k<b&&held;k++)held=!!levels!.sections[seen[k]][finer]
          if(held)for(let k=a;k<b;k++)pick[k]=finer
        }
      }
      a=b
    }
  }
  image.intersectsFrustum=frustum=>{
    if(view&&'planes' in frustum)frustum=view(frustum)
    if(dirty||!model.equals(image.matrixWorld)){
      model.copy(image.matrixWorld)
      for(const {world,local} of ranges)world.copy(local).applyMatrix4(model)
      dirty=false
    }
    for(const list of lists)if(list)list.g.groups.length=0
    let count=0
    // A section that gains nothing from a reduction holds the same
    // triangles in several lists. Keep each run in one list for as long
    // as every section in it can be drawn from that list.
    let first=0,low=-1,high=-1
    for(let i=0;i<ranges.length;i++){
      if(!frustum.intersectsBox(ranges[i].world))continue
      const most=reduced.length?choose(i):-1
      let least=most
      while(least>=0&&size(i,least)===size(i,least-1))least--
      seen[count]=i
      if(!count||Math.max(low,least)>Math.min(high,most)){
        for(let n=first;n<count;n++)pick[n]=high
        first=count
        low=least
        high=most
      }else{
        low=Math.max(low,least)
        high=Math.min(high,most)
      }
      count++
    }
    for(let n=first;n<count;n++)pick[n]=high
    if(reduced.length&&count>1)smooth(count)
    for(let n=0;n<count;n++){
      const i=seen[n],tier=pick[n],k=tier+1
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
    for(let k=0;k<lists.length;k++)flush(k)
    return g.groups.length>0
  }
  source.intersectsFrustum=()=>false
  source.add(image)
  full.addEventListener('dispose',()=>g.dispose())
  for(const tier of reduced){
    if(!tier)continue
    // The test above has just filled these for the same pass: Three
    // visits the children of a mesh in order, and this one comes after.
    tier.image.intersectsFrustum=()=>tier.g.groups.length>0
    source.add(tier.image)
    full.addEventListener('dispose',()=>tier.g.dispose())
  }
}

// Bind only the test and its mesh. Moving parts must not carry the
// traversal's list of fixed racks across a room eviction.
function clipped(this:Mesh,view:SectionView,f:Frustum){
  return ('planes' in f?view(f):f).intersectsObject(this)
}

export function cabinSections(root:Object3D,view?:SectionView,levels?:CabinLevels){
  const sources:Mesh[]=[]
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    if(o.geometry.userData.sections)sources.push(o)
    else if(view&&o.intersectsFrustum===Mesh.prototype.intersectsFrustum)
      o.intersectsFrustum=clipped.bind(o,view)
  })
  for(const mesh of sources){
    const sections:number[]=mesh.geometry.userData.sections
    sectionDraw(mesh,sections,view,levels?.attach(mesh.geometry,sections.length/7))
  }
}
