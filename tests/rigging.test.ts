import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {ChainPath} from '../src/station/cable-carrier'
import {Routing} from '../tools/interior/fittings/routing'
import {Build} from '../tools/interior/mesh'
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
