import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,CatmullRomCurve3,DoubleSide,Float32BufferAttribute,Matrix4,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {laptop} from '../tools/interior/fittings/notebook'
import {ChainPath} from '../src/station/cable-carrier'
import {Routing} from '../tools/interior/fittings/routing'
import {Build,Random} from '../tools/interior/mesh'
import {bag} from '../tools/interior/textiles'
import {hygiene} from '../tools/interior/fittings/hygiene'
import {annulus} from '../tools/interior/fittings/rings'

test('the overhead carrier stays connected and takes up the slide travel without stretching',()=>{
  const fixed=new Vector3(.141,.198,-.139),moving=new Vector3(-.021,.198,-.404)
  const delta=new Vector3(0,0,.456)
  const path=new ChainPath({fixed:fixed.toArray(),moving:moving.toArray(),lead:.032},delta)
  const end=new Vector3(),p=new Vector3(),q=new Vector3()
  for(let i=0;i<=100;i++){
    const t=i/100
    assert.ok(path.point(0,t,p).distanceTo(fixed)<1e-8)
    end.copy(moving).addScaledVector(delta,t)
    assert.ok(path.point(path.length,t,q).distanceTo(end)<1e-8)
    for(let j=1;j<=path.steps;j++){
      path.point(path.pitch*j,t,q)
      assert.ok(Math.abs(q.distanceTo(p)/path.pitch-1)<.004)
      assert.ok(Math.abs(q.y-.198)<1e-6)
      p.copy(q)
    }
  }
})

test('preparing a pair of overlapping hoses moves their bends while leaving both connectors seated',()=>{
  const routing=new Routing()
  let count=0
  for(const s of [-1,1]){
    const a:[number,number,number]=[-.21,.061*s,0],b:[number,number,number]=[.21,-.061*s,0]
    routing.add([a,[0,0,.1+.002*s],b],.011,points=>{
      count++
      assert.ok(new Vector3(...points[0]).distanceTo(new Vector3(...a))<1e-8)
      assert.ok(new Vector3(...points.at(-1)!).distanceTo(new Vector3(...b))<1e-8)
    })
  }
  const {gap}=routing.render()
  assert.ok(gap>0)
  assert.equal(count,2)
})

test('turned faces and barrels keep their physical scale when the assembly is rotated and batched',()=>{
  const make=(rotation:number)=>{
    const b=new Build()
    b.at([.533,.478,-.186],()=>{
      b.disc([0,.1,.134],.161,.218,0x92a3af,'machined',19)
      annulus(b,[0,-.258,.098],.109,.074,.032,0x718392,'machined',25)
    },[rotation,-1.2*rotation,rotation*.53])
    return b.batch('machined')
  }
  const {uv,positions}=make(0)
  assert.deepEqual(make(.791).uv,uv)
  assert.equal(positions.length/3,uv.length/2)
  const radii=uv.filter((u,i)=>!(i%2)&&u>.25)
  assert.ok(radii.length>=75&&radii.length<uv.length/2-75)
  const set=new Set<number>()
  for(let i=0;i<uv.length;i+=2){
    if(uv[i]<.25)continue
    const r=Math.hypot(uv[i]-.62,uv[i+1]-.5)
    set.add(Math.round(r*1000))
  }
  for(const mm of [0,74,109,161])assert.ok(set.has(mm),'radius '+mm)
  assert.ok(uv.every(value=>value>=0&&value<=1))
})
test('turned parts share their barrel normals around the seam and keep a sharp bore',()=>{
  const b=new Build(),n=24
  annulus(b,[0,0,0],.105,.04,.032,0xbbbbbb,'machined',n)
  const {normals,positions,indices}=b.batch('machined')
  assert.equal(positions.length,6*2*n*3)
  assert.equal(indices.length,6*n*6)
  const axis=new Vector3(),p=new Vector3()
  for(let j=0;j<n;j++){
    const first=6*j
    axis.fromArray(normals,first)
    p.fromArray(positions,first).setZ(0).normalize()
    assert.ok(axis.distanceTo(p)<1e-7)
    assert.ok(axis.fromArray(normals,first+6*n*2).z>.99999)
    assert.ok(axis.fromArray(normals,first+6*n*4).distanceTo(p.negate())<1e-7)
  }
})

test('the computer leads seat in the tray and dock without crossing the case or one another',()=>{
  for(const [tilt,size,side] of [[-.678,.94,-1],[-1.35,.964,1],[-1.6,1,-1],[-1.26,1.1,-1]]){
    const rack=size===1.1
    const b=new Build(),leads:{curve:CatmullRomCurve3;radius:number}[]=[]
    // Leave the cables out of the collision mesh. An end must land in
    // the connector, and the rest of each curve needs room for its jacket.
    b.cable=(path,radius)=>{leads.push({curve:new CatmullRomCurve3(path.map(p=>b.point(p))),radius})}
    b.at([.346,.27,.114],()=>{
      if(rack)laptop(b,[-.017,.26,.364],[-.068,-.093,.013],{
        foot:[0,.151,.128],elbow:[-.014,.127,.209],power:[[-.207,.013,.218],[-.28,-.24,.128]],
        data:[[.179,.077,.223],[.215,-.07,.207],[.24,-.27,.128]],
      },0,size,tilt)
      else laptop(b,[.072,.269,.242],[.15,.24,-.06],{pin:[.071,.226,.112],side},1,size,tilt)
    },[-.32,.14,1.428])
    assert.equal(leads.length,rack?4:2)
    const g=new BufferGeometry(),xyz:number[]=[],indices:number[]=[]
    for(const batch of b.batches.values()){
      const offset=xyz.length/3
      xyz.push(...batch.positions)
      for(const i of batch.indices)indices.push(offset+i)
    }
    g.setAttribute('position',new Float32BufferAttribute(xyz,3))
    g.setIndex(indices)
    const tree=new MeshBVH(g)
    const paths=leads.map(({curve,radius})=>{
      for(const t of [0,1])assert.ok(tree.closestPointToPoint(curve.getPoint(t))!.distance<.0065)
      const path=curve.getSpacedPoints(64)
      for(const p of path.slice(5,-5))assert.ok(tree.closestPointToPoint(p)!.distance>radius)
      return path
    })
    for(const [i,path] of paths.entries())for(let j=0;j<i;j++){
      const clearance=leads[i].radius+leads[j].radius
      for(const p of path)for(const q of paths[j])assert.ok(p.distanceToSquared(q)>clearance**2)
    }
  }
})

// Work from physical pieces, not just their bounding boxes. A screw
// hovering above a plate has no chain of triangle contacts to the wall.
// Printing is a separate surface and cannot hold a fitting in place.
function mounted(b:Build){
  const geometry=new BufferGeometry(),points:number[]=[],indices:number[]=[],owner:number[]=[]
  const components:number[]=[]
  for(const batch of b.batches.values()){
    if(batch.finish==='print')continue
    const base=points.length/3
    for(const coord of batch.positions)points.push(coord)
    for(const id of batch.indices)indices.push(base+id)
    for(const [j,part] of batch.pieces.entries()){
      const end=batch.pieces[j+1]?.index??batch.indices.length
      for(let k=part.index;k<end;k+=3)owner.push(components.length)
      components.push(components.length)
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setIndex(indices)
  const tree=new MeshBVH(geometry,{indirect:true})
  const root=(i:number)=>{
    while(i!==components[i]){components[i]=components[components[i]];i=components[i]}
    return i
  }
  let left=components.length
  tree.bvhcast(tree,new Matrix4(),{
    intersectsTriangles:(a,c,i,j)=>{
      const x=root(owner[i]),y=root(owner[j])
      if(x!==y&&a.intersectsTriangle(c,undefined,true)){
        components[y]=x
        left--
      }
      return left===1
    },
  })

  assert.equal(left,1,'separate groups of hardware')
  return tree
}

test('the hygiene compartment stays connected with or without fine fittings',()=>{
  for(const full of [true,false]){
    const b=new Build(full)
    hygiene(b,new Random(41),1.3895,1.9536)
    mounted(b)
  }
})

test('bag straps, zipper and inventory pocket stay sewn to the fabric across different loads',()=>{
  const ray=new Ray(new Vector3(),new Vector3(0,0,-1))
  const cases=[
    ['transfer',23,.234,.52,.17],['transfer',31,1.156,.61,.145],['transfer',17,.45,.238,.26],
    ['large',5,.94,.56,.444],['flap',18,.51,.53,.23],['net',9,.51,.58,.24],['labelled',321,.48,.6,.26],
  ] as const
  for(const [kind,seed,w,h,d] of cases){
    const b=new Build()
    bag(b,new Random(seed),[0,0,0],w,h,d,.37,{kind})
    const tree=mounted(b)
    const {positions,indices}=b.batch('print')
    assert.ok(indices.length)
    const p=new Vector3()
    for(let i=0;i<indices.length;i+=3){
      const center=ray.origin.set(0,0,0)
      for(let k=0;k<3;k++)center.add(p.fromArray(positions,3*indices[i+k]))
      center.multiplyScalar(1/3)
      const z=center.z
      center.z=1
      const hit=tree.raycastFirst(ray,DoubleSide)
      assert.ok(hit&&z-hit.point.z>.003&&z-hit.point.z<.016,'inventory card clears and follows the lid')
    }
  }
})
