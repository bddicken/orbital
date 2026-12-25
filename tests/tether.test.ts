import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,Vector3} from 'three'
import {Hull} from '../src/flight/collision'
import {Tether,tetherMax} from '../src/flight/tether'
import {TetherMotion} from '../src/flight/tether-motion'
import {TetherTube} from '../src/flight/tether-tube'

const v=(x:number,y:number,z=0)=>new Vector3(x,y,z)
const empty=new Vector3()
function sample(line:TetherMotion,u=.5){
  const p=new Vector3()
  line.displace(p,u)
  return p
}
test('a push and brake send a transverse wave along the free span at all frame rates',()=>{
  const cycle=(hz:number)=>{
    const line=new TetherMotion(),a=v(0,0),b=v(8,0)
    const offsets:Vector3[]=[]
    for(let i=-3;i<=4*hz;i++){
      const t=i/hz
      a.y=.55*Math.min(.5,Math.max(0,t))
      line.step(a,b,59,t,0)
      if(i<=0)assert.equal(sample(line).length(),0)
      if(i<=0||i%(hz/2)!==0)continue
      const deflection=sample(line)
      assert.ok(Math.abs(deflection.dot(b.clone().sub(a)))<1e-8)
      assert.ok(sample(line,0).length()===0&&sample(line,1).length()<1e-9)
      offsets.push(deflection)
    }
    return offsets
  }
  const ref=cycle(120)
  assert.ok(ref[0].y<-.02&&ref[1].y>.02)
  assert.ok(ref.at(-1)!.length()<.001)
  for(const hz of [24,30,60,144])cycle(hz).forEach((p,i)=>assert.ok(p.distanceTo(ref[i])<.0002))
})

test('the line takes up radial motion, settles under tension and resets on a new guide',()=>{
  const line=new TetherMotion(),a=v(0,0),b=v(5,0)
  line.step(a,b,60,0,0)
  line.step(a,b,60,.02,0)
  a.x=.03
  line.step(a,b,60,.04,0)
  assert.equal(sample(line,.32).length(),0)
  a.z=.012
  b.z=-.012
  line.step(a,b,60,.06,0)
  const left=sample(line,.25),right=sample(line,.75)
  assert.ok(left.z<-.003&&right.z>.003)
  line.step(a,b,60,.08,1)
  assert.equal(sample(line,.25).length(),0)
  b.z=.014
  line.step(a,b,60,.1,0)
  assert.ok(sample(line).length()>.001)
  assert.ok(line.step(a,b,59,.12,0)<0)
  assert.equal(sample(line,.25).length(),0)
  assert.ok(line.step(a,b,59,5,0)<0)
  b.y+=1
  assert.ok(line.step(a,b,59,5.02,0)<0)
})

test('the insulating sleeve keeps its length and orientation when the reel pays out',()=>{
  const tube=new TetherTube(4)
  const {uv,position,normal}=tube.attributes
  const origin=v(0,0),tip=v(0,0)
  const p=new Vector3(),n=new Vector3(),last=new Vector3()
  for(let i=0;i<=16;i++){
    const turn=(i-8)*.025
    const axis=v(Math.sin(turn),Math.cos(turn))
    tip.copy(axis).multiplyScalar(.4+i*1.47)
    const points=[origin,axis.clone().multiplyScalar(.036+.017*i),tip,tip]
    tube.update(points,{first:0,last:3,from:origin,to:tip})
    const end=tube.index!.getX(tube.drawRange.count-1)
    assert.ok(end<position.count)
    let sleeve=false,steel=false
    for(let k=0;k<=end;k++){
      const s=uv.getX(k)
      p.fromBufferAttribute(position,k).addScaledVector(axis,-s)
      n.fromBufferAttribute(normal,k)
      assert.ok(Math.abs(n.length()-1)<1e-6&&Math.abs(n.dot(axis))<1e-5)
      if(s<.175){assert.ok(p.length()>.0117);sleeve=true}
      if(s>.195){assert.ok(Math.abs(p.length()-.00352)<.00001);steel=true}
      if(k===0){
        if(i>0)assert.ok(last.dot(n)>.995)
        last.copy(n)
      }
    }
    assert.ok(sleeve&&steel)
    assert.ok(Math.abs(uv.getX(end)-tip.length())<.00001)
  }
  tube.update([origin,origin],{first:0,last:1,from:origin,to:origin})
  assert.equal(tube.drawRange.count,0)
})

const box=async(w=2,h=2,d=6)=>{
  const mesh=new Mesh(new BoxGeometry(w,h,d))
  mesh.updateMatrixWorld()
  const hull=new Hull()
  await hull.prepare([mesh])
  return {hull,mesh,line:new Tether(hull)}
}
test('the tether capsule detects corners at millimetre clearance and stops at the endpoint',async()=>{
  const {hull,mesh}=await box()
  assert.equal(hull.obstruction(v(-5,0),v(-1.2,0)),undefined)
  assert.equal(hull.obstruction(v(-5,1.02),v(5,1.02)),undefined)
  assert.equal(hull.obstruction(v(-5,1.005),v(5,1.005)),mesh)
  assert.equal(hull.obstruction(v(-5,0),v(5,0)),mesh)
  assert.equal(hull.obstruction(v(0,0,8),v(0,0,-8)),mesh)
})
test('clip stays fixed to the selected point on a rotating panel',async()=>{
  const {hull,mesh,line}=await box(4,2,.01)
  const p=v(1.5,.1,2)
  const hit=hull.contact(p,v(0,0,-1))!
  assert.ok(hit)
  assert.ok(hit.normal.z>.999)
  line.attach(p,hit.point,hit)
  const local=mesh.worldToLocal(hit.point.clone())
  for(let i=0;i<76;i++){
    mesh.rotation.y=.009*i
    mesh.position.y=.011*i
    mesh.updateMatrixWorld()
    hull.update()
    line.constrain(p,empty)
    assert.ok(line.anchor.distanceTo(mesh.localToWorld(local.clone()))<1e-9)
    assert.ok(line.length(p)<4)
  }
})
test('line folds around a box, limits travel along the folded path and releases on return',async()=>{
  const {hull,line}=await box()
  const p=v(-2.5,2.4),start=v(-3,0)
  line.attach(p,start)
  let most=0
  const walk=(finish:Vector3)=>{
    const initial=p.clone(),n=Math.ceil(initial.distanceTo(finish)/.04)
    for(let k=1;k<=n;k++){
      const velocity=finish.clone().sub(initial).normalize()
      p.lerpVectors(initial,finish,k/n)
      line.constrain(p,velocity)
      most=Math.max(most,line.bends)
      assert.ok(line.length(p)<=tetherMax+1e-8)
      for(let i=0;i<line.count;i++){
        const a=line.guide(i),b=i<line.count-1?line.guide(i+1):p
        assert.ok(!hull.obstruction(a,b,.005),'span '+a.toArray()+' to '+b.toArray())
      }
    }
  }
  walk(v(2.5,2.4))
  walk(v(2.5,-2.4))
  assert.ok(line.bends>=2)
  assert.ok(line.length(p)>p.distanceTo(start)+.9)
  walk(v(24,-16))
  assert.ok(Math.abs(line.length(p)-tetherMax)<1e-6)
  assert.ok(start.distanceTo(p)<tetherMax-.04)
  walk(v(2.5,2.4))
  walk(v(-2.5,2.4))
  assert.ok(most<10)
  assert.equal(line.bends,0)
  assert.ok(Math.abs(line.length(p)-p.distanceTo(start))<1e-9)
})

