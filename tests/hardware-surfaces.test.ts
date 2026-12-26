import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {MeshoptSimplifier} from 'meshoptimizer'
import {opaqueRegion} from '../tools/hardware-mask'
import {closeFolds,surfaces} from '../tools/surface-indices'

await MeshoptSimplifier.ready

test('overlapping hardware keeps the lit face, including reversed winding and split vertices',()=>{
  const points=new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,1,0, 1,0,0, 0,0,0])
  const faces=new Uint32Array([0,1,2, 3,4,5, 0,1,1])
  assert.deepEqual([...surfaces(points,i=>i<3?1:0)(faces,0)],[0,1,2])
  assert.deepEqual([...surfaces(points,i=>i<3?0:1)(faces,0)],[3,4,5])
  const cutout={solid:()=>false,match:()=>false}
  assert.deepEqual([...surfaces(points,undefined,cutout)(faces,0)],[0,1,2,3,4,5])
})

test('opposite diagonals of a flattened box keep a single complete sheet',()=>{
  const p=new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0])
  const faces=new Uint32Array([0,1,2, 0,2,3, 3,1,0, 1,3,2])
  assert.deepEqual([...surfaces(p)(faces,.00045)],[0,1,2,0,2,3])
  const open=faces.slice(0,9)
  assert.deepEqual(surfaces(p)(open,.00045),open)
})

test('two neighbouring plates may cover a third only when they leave no gap',()=>{
  const points=new Float32Array([0,0,0, 1,0,0, 0,1,0, .5,.5,0, .5,.5,0])
  const faces=new Uint32Array([0,1,2, 0,1,3, 0,4,2])
  const light=(i:number)=>i>2?1:0
  assert.deepEqual(surfaces(points,light)(faces,0),faces.slice(3))
  // With a gap the larger plate stays, covering both smaller ones.
  points[12]=.49
  assert.deepEqual(surfaces(points,light)(faces,0),faces.slice(0,3))
})

test('a folded sheet closes across its shared hinge and leaves nearby detached edges alone',()=>{
  const points=new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,1,.001, 0,1,.0007])
  const original=points[14],faces=new Uint32Array([0,1,2, 1,0,3])
  closeFolds(points,faces)
  assert.equal(points[11],0)
  assert.equal(points[14],original)
  assert.equal(surfaces(points)(faces,.00045).length,3)
})

test('texture cutouts, filter borders and UV repeats protect the material underneath',async()=>{
  const raw=Buffer.alloc(16*16*4,255)
  raw[4*(8*16+8)+3]=0
  const image=await sharp(raw,{raw:{width:16,height:16,channels:4}}).png().toBuffer()
  const solid=await opaqueRegion(image,.4,[1,0],[2,1])
  assert.ok(solid)
  assert.ok(solid(.06,.12,.15,.25))
  assert.equal(solid(.25,.5,.26,.54),false)
  assert.equal(solid(.75,.5,.76,.54),false)
  assert.equal(solid(.22,.5,.24,.54),false)
  assert.equal(solid(.46,.12,.51,.25),false)
})

test('partial overlaps separate without splitting welded corners or moving the whole panel',()=>{
  const points=new Float32Array([0,0,0, 1,0,0, 0,1,0, .3,0,0, 1.3,0,0, .3,1,0, 0,0,0])
  const faces=new Uint32Array([0,1,2, 3,4,5])
  assert.deepEqual(surfaces(points,()=>1,undefined,.0002)(faces,.00045),faces)
  assert.equal(points[2],points[20])
  assert.ok(Math.abs(points[2]-points[11])>.0005)
  for(let i=2;i<points.length;i+=3)assert.ok(Math.abs(points[i])<=.00181)
})
