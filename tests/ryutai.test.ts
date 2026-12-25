import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector2} from 'three'
import {discRadius,spacing,surface,volumeFraction} from '../src/station/ryutai/bridge'
import {FlowPaths} from '../src/station/ryutai/paths'
import cell from '../src/station/ryutai/cell.json'

const asset=new URL('../public/data/ryutai.bin',import.meta.url)
test('the Ryutai liquid bridge is pinned, has constant curvature and preserves its fill volume',()=>{
  const n=512,h=1/n
  assert.equal(surface(1),1)
  assert.equal(surface(-1),1)
  let volume=0
  for(let j=0;j<n;j++){
    const x=h*(j+.5),q=surface(x)
    const slope=(surface(x+h)-surface(x-h))/(2*h)
    const curvature=(surface(x+h)-2*q+surface(x-h))/(h*h)
    const metric=Math.hypot(1,slope)
    assert.ok(Math.abs(1/(q*metric)-curvature/metric**3-.95500413)<1.e-6)
    volume+=h*q*q
  }
  assert.ok(Math.abs(volume-volumeFraction)<1.e-7)
})

test('each 180 µm particle clears the glass and the free surface through every interpolated cycle',async()=>{
  const file=await readFile(asset)
  const bytes=new Uint8Array(file).buffer
  const paths=new FlowPaths(bytes)
  const p=new Vector2(),last=new Vector2(),start=new Vector2()
  assert.equal(paths.temperature[0],65535)
  assert.equal(paths.temperature.at(-1),0)
  assert.ok(paths.temperature.every((value,i)=>!i||value<=paths.temperature[i-1]))
  for(const [id,period] of paths.period.entries()){
    assert.ok(period>10&&period<1000)
    paths.point(id,0,start)
    last.copy(start)
    const n=paths.steps*6
    let circulation=0
    for(let j=1;j<=n;j++){
      paths.point(id,j/n,p)
      assert.ok((1-Math.abs(p.x))*spacing*.5>cell.diameter*.5)
      assert.ok((surface(p.x)-p.y)*discRadius>cell.diameter*.5)
      assert.ok(p.y>0)
      const speed=p.distanceTo(last)*discRadius*n/period
      assert.ok(speed<1.5)
      circulation+=last.cross(p)
      last.copy(p)
    }
    assert.ok(circulation<0)
    assert.ok(p.equals(start))
    assert.ok(paths.point(id,1e6+.5,p).equals(paths.point(id,.5,last)))
  }
  assert.throws(()=>new FlowPaths(bytes.slice(0,1200)),/Invalid Ryutai/)
})
