// Match the tapered pedestals, eye and angle brackets in the original
// metre-scale mesh. Preserve custom or incomplete assemblies as supplied.
import {Vector3,BufferAttribute,BufferGeometry,DoubleSide,Ray} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {components} from './islands.mjs'
import {lockSeats} from './exterior/lock-rails.mjs'
import {handleSeats} from './exterior/jem-equipment.ts'
import {equipmentSeats} from './exterior/quest-mounts.ts'

const point=(src,i)=>new Vector3().fromArray(src,3*i)
const middle=piece=>new Vector3().fromArray(piece.lo).lerp(new Vector3().fromArray(piece.hi),.5)

function span(mm,index){
  const a=new Vector3().fromArray(mm).multiplyScalar(.001),b=new Vector3().fromArray(mm,3).multiplyScalar(.001)
  const axis=b.clone().sub(a).normalize()
  const ends=[a,b].map(position=>({position,parts:[]}))
  return {mm,index,axis,ends,mid:a.clone().lerp(b,.5)}
}

// A rail in the reference file has an octagonal taper, either with
// the narrow end joined to it or as a separate 25 mm long stem.
function findFoot(end,axis,src){
  const parts=end.parts
  const box=parts.find(t=>t.n===12&&t.center.distanceTo(end.position)<.014)
  if(!box)return
  const foot=parts.find(t=>{
    const d=t.center.distanceTo(end.position)
    return (t.n===48||t.n===32||t.n===16||t.n===8)&&d>.036&&d<.073
  })
  if(!foot)return
  const toward=foot.center.clone().sub(box.center).projectOnPlane(axis).normalize()
  // A rotated octagon's axis-aligned bounds can put its centre
  // several millimetres off-axis. Use the rectangular end block for roll.
  let score=0
  for(let i=0;i<box.vertices.length;i+=3){
    const a=point(src,box.vertices[i])
    const n=point(src,box.vertices[i+1]).sub(a).cross(point(src,box.vertices[i+2]).sub(a))
    const area=n.length()
    if(area<=score)continue
    n.normalize()
    if(Math.abs(n.dot(toward))<.95)continue
    toward.copy(n.dot(toward)>0?n:n.negate()).projectOnPlane(axis).normalize()
    score=area
  }
  const side=axis.clone().cross(toward).normalize()
  const measure=piece=>{
    const low=new Vector3(Infinity,Infinity,Infinity),high=low.clone().negate()
    for(const j of piece.vertices){
      const p=point(src,j).sub(end.position),q=new Vector3(p.dot(axis),p.dot(side),p.dot(toward))
      low.min(q)
      high.max(q)
    }
    return {size:high.clone().sub(low),low,high}
  }
  const a=measure(box),b=measure(foot)
  const near=(v,target,tolerance)=>Math.abs(v-target)<tolerance
  const split=foot.n===32||foot.n===8
  if(!near(a.size.x,.0254,.004)||!near(a.size.y,.0381,.004)||!near(a.size.z,.0216,.004)||
    !near(b.size.x,.0508,.0055)||!near(b.size.y,.0508,.0055)||!near(b.high.z,.086,.007)||
    !near(b.size.z,split?.0508:.0762,.006))return
  const members=[box,foot]
  if(split){
    const stem=parts.find(t=>{
      if(t.n!==(foot.n===8?8:16))return false
      const {low,high,size}=measure(t)
      return near(size.x,.0127,.004)&&near(size.y,.0127,.004)&&near(low.z,.01,.004)&&near(high.z,.035,.004)
    })
    if(!stem)return
    members.push(stem)
  }
  return {members,toward}
}

// The brackets on the US modules and on the main truss terminate in
// the same 30 x 42 mm shoe. One has a through eye, the other a slotted
// angle. Match both ends in the grip's own frame, including handedness.
function bracket(end,axis,src){
  const shoe=end.parts.find(p=>p.n===44&&p.center.distanceTo(end.position)<.017)
  if(!shoe)return
  const offset=shoe.center.clone().sub(end.position)
  const ring=end.parts.find(p=>[84,92,94].includes(p.n))
  const toward=(ring?ring.center.clone().sub(end.position):offset.clone()).projectOnPlane(axis).normalize()
  // Find the plane of the outward lip, even on a short, faceted handle.
  let score=0
  for(let i=0;i<shoe.vertices.length;i+=3){
    const a=point(src,shoe.vertices[i])
    const n=point(src,shoe.vertices[i+1]).sub(a).cross(point(src,shoe.vertices[i+2]).sub(a))
    const area=n.length()
    if(area<=score)continue
    n.normalize()
    if(Math.abs(n.dot(toward))<.92)continue
    toward.copy(n.dot(toward)>0?n:n.negate()).projectOnPlane(axis).normalize()
    score=area
  }
  if(!score)return
  const across=axis.clone().cross(toward)
  const origin=end.position.clone().addScaledVector(axis,offset.dot(axis))
  const parts=end.parts.map(piece=>{
    const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate()
    for(const i of piece.vertices){
      const p=point(src,i).sub(origin)
      const q=new Vector3(p.dot(axis),p.dot(across),p.dot(toward)).multiplyScalar(1000)
      lo.min(q);hi.max(q)
    }
    const mid=hi.clone().lerp(lo,.5),size=hi.clone().sub(lo)
    return {piece,n:piece.n,x:mid.x,y:mid.y,z:mid.z,w:size.x,h:size.y,d:size.z}
  })
  const close=(x,c,err=3)=>Math.abs(x-c)<err
  const block=parts.find(p=>p.piece===shoe)
  if(!close(block.w,29.6)||!close(block.h,42.4))return
  const members=[shoe]
  let kind
  if(close(block.d,36.2)){
    const eye=parts.find(p=>[84,92,94].includes(p.n)&&close(p.x,-65)&&close(p.z,38)
      &&close(p.w,43)&&close(p.h,13)&&close(p.d,47))
    const post=parts.find(p=>p.n===12&&close(p.x,-29.5)&&close(p.z,40)&&close(p.w,42)&&close(p.d,39))
    if(!eye||!post)return
    const pin=parts.find(p=>p.n===18&&close(p.x,-36)&&close(p.z,14)&&close(p.w,13))
    if(pin)members.push(pin.piece)
    members.push(eye.piece,post.piece)
    kind='eye'
  }else if(close(block.d,42.3)){
    const side=parts.find(p=>(p.n===45||p.n===38)&&close(p.z,84.5)&&close(p.x,-29)
      &&close(p.w,51)&&close(p.d,111))
    if(!side)return
    if(side.n===38){
      const leg=parts.find(p=>p.n===7&&close(p.z,84.5)&&close(p.d,111))
      if(!leg)return
      members.push(leg.piece)
    }
    members.push(side.piece)
    kind=side.y<0?'left':'right'
  }else return
  return {toward,members,style:[kind,Math.round(offset.dot(axis)*10000)]}
}

function mountPairs(src,body,grip,rails){
  // Restrict searches to the donor mesh. Adjacent carriers can be
  // different parts even when the ends of their rails almost touch.
  const attached=[]
  for(const shape of components(grip)){
    const center=middle(shape)
    const rail=rails.find(r=>r.mid.distanceToSquared(center)<.008**2)
    if(!rail)continue
    const [a,b]=rail.ends
    if(a.position.distanceToSquared(center)<.072**2)continue
    attached.push({...rail,shape,ends:[a,b].map(t=>({position:t.position,parts:[]}))})
  }
  if(!attached.length)return []
  const ends=attached.flatMap(r=>r.ends)
  for(const piece of components(body)){
    const n=piece.vertices.length/3
    if(![7,8,12,16,18,32,38,44,45,48,84,92,94].includes(n))continue
    const center=middle(piece)
    let best,range=.106**2
    for(const e of ends){
      const gap=center.distanceToSquared(e.position)
      if(gap<range){range=gap;best=e}
    }
    if(best)best.parts.push({...piece,center,n})
  }
  const fitted=[]
  for(const r of attached){
    const [a,b]=r.ends.map((e,i)=>findFoot(e,r.axis,src)??bracket(e,r.axis.clone().multiplyScalar(i?-1:1),src))
    if(!a||!b||a.toward.dot(b.toward)<.975)continue
    if(!!a.style!==!!b.style)continue
    const normal=a.toward.clone().add(b.toward).normalize()
    // Use the broad face of the shaft to refine the outward axis. A
    // quantized cone may be almost a millimetre off the centre line.
    let score=0,best=normal
    const indices=r.shape.vertices
    for(let i=0;i<indices.length;i+=3){
      const a=point(src,indices[i])
      const n=point(src,indices[i+1]).sub(a).cross(point(src,indices[i+2]).sub(a))
      const area=n.length()
      if(area<=score)continue
      n.projectOnPlane(r.axis).normalize()
      if(Math.abs(n.dot(normal))<.96)continue
      score=area
      best=n.dot(normal)>0?n:n.negate()
    }
    normal.copy(best)
    fitted.push({...r,normal,feet:[a,b]})
  }
  return fitted
}

// The real rectangular openings in the insulation are boundary loops
// of the S0 skin. Some include two additional collinear vertices.
function cutouts(skin){
  const data=skin.getAttribute('POSITION').getArray()
  const keys=new Map(),edges=new Map(),neighbors=new Map()
  const p=new Vector3()
  function vertex(i){
    const key=p.fromArray(data,3*i).toArray().map(k=>Math.round(k*10000)).join()
    if(!keys.has(key))keys.set(key,i)
    return keys.get(key)
  }
  const index=skin.getIndices().getArray()
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=vertex(index[i+j]),b=vertex(index[i+(j+1)%3])
    const id=Math.min(a,b)*data.length+Math.max(a,b)
    if(!edges.delete(id))edges.set(id,[a,b])
  }
  for(const [a,b] of edges.values())for(const [s,t] of [[a,b],[b,a]]){
    if(!neighbors.has(s))neighbors.set(s,[])
    neighbors.get(s).push(t)
  }
  const openings=[]
  for(const first of neighbors.keys()){
    const points=[]
    const todo=[first]
    while(todo.length){
      const i=todo.pop()
      if(!neighbors.has(i))continue
      todo.push(...neighbors.get(i))
      neighbors.delete(i)
      points.push(point(data,i))
    }
    if(points.length<4||points.length>8)continue
    const center=points.reduce((a,p)=>a.add(p),new Vector3()).divideScalar(points.length)
    openings.push({points,center})
  }
  return openings
}

// A few of the smaller rails share one continuous cutout. Check
// both ends against that one loop before using its full width.
function opening(holes,rail,position){
  const {axis,normal,ends}=rail
  const y=axis.clone().cross(normal).normalize()
  const length=ends[0].position.distanceTo(ends[1].position)
  for(const h of holes){
    if(h.center.distanceToSquared(position)>.46**2)continue
    const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate()
    for(const p of h.points){
      const q=p.clone().sub(position)
      const local=new Vector3(q.dot(axis),q.dot(y),q.dot(normal))
      lo.min(local)
      hi.max(local)
    }
    const size=hi.clone().sub(lo)
    if(size.x<.047||size.y<.047||size.y>.216||size.z>.044||
      lo.x>.012||hi.x<-.012||lo.y>.012||hi.y<-.012||lo.z<-.05||hi.z>.157)continue
    const shared=size.x>.216
    if(shared&&(size.x>length+.28||(position===ends[0].position?hi.x<length+.01:lo.x>-.01-length)))continue
    return {hole:h,depth:lo.z,shared}
  }
}

// On some S0 facets the original blanket completely covers a rail.
// Sample both the grip and the four corners of each foot, rejecting
// overhangs and openings in the middle of the span.
function sewnPads({ends,axis,normal},blanket){
  const [a,b]=ends.map(e=>e.position)
  const sample=p=>blanket(p,normal,.12)
  const depths=[.2,.35,.5,.65,.8].map(f=>sample(a.clone().lerp(b,f)))
  const lo=Math.min(...depths),hi=Math.max(...depths)
  if(hi>.057||lo<-.10||hi-lo>.056)return
  const across=axis.clone().cross(normal)
  return ends.map(({position})=>{
    const points=[]
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const p=position.clone().addScaledVector(axis,sx*.039).addScaledVector(across,sy*.045)
      const d=sample(p)
      p.addScaledVector(normal,d<lo-.038||d>hi+.038?lo:d)
      points.push(p)
    }
    const depth=Math.min(lo,...points.map(p=>p.clone().sub(position).dot(normal)))
    return {hole:{points},depth}
  })
}

function installWells(r,holes,wells,blanket,distance){
  const pair=r.ends.map(e=>opening(holes,r,e.position))
  const sewn=!pair.every(Boolean)&&sewnPads(r,blanket)
  if(sewn)for(const i of [0,1])pair[i]??=sewn[i]
  if(!pair.every(Boolean))return
  const [a,b]=r.ends.map(e=>e.position)
  const shared=pair[0].hole===pair[1].hole
  if(!shared&&pair.some(q=>q.shared))return
  for(const [i,{hole}] of pair.entries()){
    if(i&&shared)break
    if(hole.used)throw Error('Shared opening at rail '+r.index)
    hole.used=true
    wells.push({index:r.index,side:i,axis:r.axis.toArray(),normal:r.normal.toArray(),
      center:r.ends[i].position.toArray(),other:shared?b.toArray():undefined,edge:hole.points.map(p=>p.toArray())})
  }
  const depth=pair.map(q=>q.depth)
  // The insulation can stand proud of the seats between the ends.
  const samples=[.2,.35,.5,.65,.8].map(t=>distance(a.clone().lerp(b,t),r.normal))
  const min=Math.min(...depth)
  const lift=Math.max(0,.066-min,Math.min(.081-min,.068-samples.sort((a,b)=>a-b)[2]))
  if(lift>.18||Math.max(...depth)+lift>.12)throw Error('Invalid blanket depth at rail '+r.index)
  return {depth,lift}
}

// Estimate the bearing plane from the actual structure behind each
// standoff. Do this once offline, separately for each rotating joint.
// Ignore the hardware being replaced and the decals on top of it.
function surface(groups,exclude){
  const positions=[],indices=[]
  let base=0
  for(const list of groups.values())for(const p of list){
    if(exclude.has(p)||p.getMaterial()?.getName()==='Lettering_1')continue
    const xyz=p.getAttribute('POSITION').getArray()
    positions.push(xyz)
    indices.push(p.getIndices().getArray())
    base+=xyz.length
  }
  const points=new Float32Array(base),triangles=new Uint32Array(indices.reduce((sum,a)=>sum+a.length,0))
  let v=0,k=0
  for(const [i,xyz] of positions.entries()){
    points.set(xyz,v)
    for(const index of indices[i])triangles[k++]=index+v/3
    v+=xyz.length
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new BufferAttribute(points,3))
  mesh.setIndex(new BufferAttribute(triangles,1))
  const tree=new MeshBVH(mesh,{maxLeafSize:12,verbose:false})
  const ray=new Ray()
  return (p,n,depth=.021)=>{
    ray.origin.copy(p).addScaledVector(n,-depth)
    ray.direction.copy(n)
    const hit=tree.raycastFirst(ray,DoubleSide,0,depth+.127)
    return hit&&Math.abs(hit.face.normal.dot(n))>.68?hit.distance-depth:Infinity
  }
}

function seatHeight(distance,center,axis,normal){
  const side=axis.clone().cross(normal).normalize()
  const hits=[distance(center,normal)]
  for(const dir of [side,axis])for(const s of [-1,1])
    hits.push(distance(center.clone().addScaledVector(dir,.016*s),normal))
  return hits.sort((a,b)=>a-b)[2]
}

// Find the exposed skin under a straight truss grip. Reject a partial
// blanket, another piece of equipment or a fold across a bearing. The
// depth is signed: a few coarse blankets extend right over the rail.
function insulationLift(r,skin,solid){
  const [a,b]=r.ends.map(e=>e.position)
  const side=r.axis.clone().cross(r.normal)
  let lo=Infinity,hi=-Infinity
  for(const t of [0,.15,.3,.5,.7,.85,1]){
    const center=a.clone().lerp(b,t)
    const depth=skin(center,r.normal,.14)
    if(depth<-.068||depth>.056)return 0
    lo=Math.min(lo,depth);hi=Math.max(hi,depth)
    if(hi-lo>.021)return 0
    for(const y of [0,-.032,.032]){
      const p=center.clone().addScaledVector(side,y)
      const dz=solid(p,r.normal,.14)
      // A carrier lip can sit alongside the outer edge of a post.
      // The full working length must still clear the glove.
      const edge=(t===0||t===1)&&y!==0
      if(dz<lo-(edge?.030:.012))return 0
    }
  }
  return .069-lo
}

function lettering(groups){
  const result=[]
  for(const list of groups.values())for(const prim of list){
    if(prim.getMaterial()?.getName()!=='Lettering_1')continue
    const xyz=prim.getAttribute('POSITION').getArray()
    for(const shape of components(prim))result.push({xyz,center:middle(shape),ids:new Set(shape.vertices)})
  }
  return result
}

function movePlate(labels,r,delta){
  const side=r.axis.clone().cross(r.normal)
  for(const {xyz,center,ids} of labels){
    if(center.distanceToSquared(r.mid)>.062**2)continue
    const p=center.clone().sub(r.mid)
    if(Math.abs(side.dot(p))>.018||Math.abs(r.normal.dot(p))>.018)continue
    for(const i of ids)point(xyz,i).add(delta).toArray(xyz,i*3)
  }
}

export function fitSupports(doc,parts,pieces,spans){
  const mounts={}
  const rails=new Map(Object.entries(spans).map(([group,rows])=>[group,rows.map(span)]))
  const skin=Array.from(parts.get('habitat').values()).flat().find(p=>
    p.getMaterial()?.getName()==='MLI.Generic'&&p.getAttribute('_ELEMENT')?.getScalar(0)===516)
  const holes=cutouts(skin),wells=[],seen=new Set()
  const surfaces=new Map(),exclude=new Set(pieces.flatMap(({prim,cut})=>[prim,cut]))
  const covers=new Map(),labels=new Map()
  const blanket=surface(new Map([[0,[skin]]]),new Set())
  let count=0,lifted=0
  for(const {prim,cut,group} of pieces){
    const src=prim.getAttribute('POSITION').getArray()
    const matches=mountPairs(src,prim,cut,rails.get(group))
    if(matches.length&&!surfaces.has(group))surfaces.set(group,surface(parts.get(group),exclude))
    const distance=surfaces.get(group)
    const marked=new Uint16Array(src.length/3),extra=[]
    const source=prim.getAttribute('_ELEMENT').getScalar(0)-1
    const s0=source===513
    const truss=[387,503,508,522,530].includes(source)
    if(truss&&!covers.has(group)){
      const local=parts.get(group)
      const films=[...local.values()].flat().filter(p=>p.getMaterial()?.getName().startsWith('MLI.'))
      covers.set(group,surface(new Map([[0,films]]),new Set()))
      labels.set(group,lettering(local))
    }
    for(const r of matches){
      const key=group+'/'+r.index
      if(seen.has(key))throw Error('Duplicate rail '+key)
      seen.add(key)
      count++
      if(r.feet[0].style){
        const styles=mounts[group]??={}
        styles[r.index]=r.feet.map(f=>f.style)
      }
      // Move both standoffs, the graspable span, collision and render
      // geometry together. Do not change the rail's roll or length.
      let seats
      if(s0&&!r.feet[0].style)seats=installWells(r,holes,wells,blanket,distance)
      if(source===0&&!r.feet[0].style)seats=equipmentSeats(r)
      if(source===181&&!r.feet[0].style)seats=handleSeats(r.ends[0].position,r.ends[1].position)
      if(!seats&&group==='habitat')seats=lockSeats(r)
      const lift=seats?.lift??(truss?insulationLift(r,covers.get(group),distance):0)
      if(lift>.0005){
        const delta=r.normal.clone().multiplyScalar(-lift)
        const ids=new Set(r.shape.vertices)
        for(const f of r.feet)for(const piece of f.members)for(const i of piece.vertices)ids.add(i)
        for(const i of ids)point(src,i).add(delta).toArray(src,3*i)
        if(truss)movePlate(labels.get(group),r,delta)
        for(let j=0;j<6;j++)r.mm[j]+=Math.round(1000*delta.getComponent(j%3))
        lifted++
      }
      // A 76 mm catalogue pedestal sinks to different levels under
      // blankets and debris shields. Terminate the flare just under the
      // measured surface so its apertures remain visible from outside.
      for(const [i,foot] of r.feet.entries()){
        const center=r.ends[i].position.clone().addScaledVector(r.axis,i?-.003:.003)
        const base=center.addScaledVector(r.normal,-lift)
        const h=seats?seats.depth[i]-.004+lift:seatHeight(distance,base,r.axis,r.normal)
        const depth=!foot.style&&h>.043&&h<.116?h+.001:.086
        const ids=new Set(foot.members.flatMap(o=>o.vertices))
        // The pedestals on the rotating wing have open-ended stems
        // exactly flush with the shoe. Seat them inside the solid block
        // before quantization, without moving either end of the grip.
        if(!foot.style&&group.includes('BETA_ROT')){
          const stem=new Set(foot.members.slice(1).flatMap(o=>o.vertices))
          for(const j of stem){
            const p=point(src,j)
            if(p.clone().sub(base).dot(r.normal)<.016)
              p.addScaledVector(r.normal,-.003).toArray(src,j*3)
          }
        }
        for(const j of ids){
          const p=point(src,j)
          const z=p.clone().sub(base).dot(r.normal)
          if(z<=.013)continue
          const factor=(depth-.013)/(.086-.013)
          p.addScaledVector(r.normal,(z-.013)*(factor-1)).toArray(src,j*3)
        }
        for(const member of foot.members){
          for(const j of member.vertices){
            marked[j]=1+r.index*2+i
            extra.push(j)
          }
        }
      }
    }
    const rest=prim.getIndices()
    const kept=rest.getArray().filter(i=>!marked[i])
    if(kept.length+extra.length!==rest.getCount())throw Error('Invalid support extraction')
    rest.setArray(kept)
    const idx=cut.getIndices()
    idx.setArray(new Uint32Array([...idx.getArray(),...extra]))
    cut.setAttribute('_MOUNT',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
      .setType('SCALAR').setArray(marked))
  }
  console.log('Matched',count,'pairs of rail supports,',wells.length,'blanket wells,',lifted,'raised rails')
  return {mounts,wells,openings:holes.filter(q=>!q.used).map(q=>q.points.map(p=>p.toArray()))}
}
