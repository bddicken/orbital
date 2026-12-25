import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Mesh,type Object3D} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {cabinModel,type DecodeInput} from '../src/render/cabin-model'

function surfaces(scene:Object3D){
  const sizes:number[]=[]
  scene.traverse(o=>{
    if(o instanceof Mesh)sizes.push(o.geometry.attributes.position.count,o.geometry.index!.count)
  })
  assert.ok(sizes.length>0)
  return sizes
}

test('a worker failure returns pending cabin buffers to the local decoder and permits later visits',async()=>{
  const raw=await readFile(new URL('../public/interior/rooms/beam.glb',import.meta.url))
  const path=URL.createObjectURL(new Blob([new Uint8Array(raw)]))
  const previous=globalThis.Worker
  let starts=0,stops=0
  const batches:DecodeInput[][]=[]
  class FailedWorker{
    onerror?: (e:{preventDefault:()=>void})=>void
    constructor(){starts++}
    postMessage({inputs}:{inputs:DecodeInput[]}){
      batches.push(inputs)
      setImmediate(()=>this.onerror?.({preventDefault(){}}))
    }
    terminate(){this.onerror=undefined;stops++}
  }
  try{
    globalThis.Worker=FailedWorker as unknown as typeof Worker
    const [a,b]=await Promise.all([cabinModel(path),cabinModel(path)])
    assert.equal(starts,1)
    assert.equal(stops,1)
    assert.ok(batches.length>0&&batches.length<=2)
    assert.ok(batches.every(batch=>batch.length>5))
    assert.equal(a.children[0].userData.id,'beam')
    assert.deepEqual(surfaces(b),surfaces(a))
    assert.deepEqual(surfaces(await cabinModel(path)),surfaces(a))
    assert.equal(starts,1)
  }finally{
    globalThis.Worker=previous
    URL.revokeObjectURL(path)
  }
})

test('the staged Kibo load preserves part order and revisiting only decodes the fixed racks',async()=>{
  const data=await readFile(new URL('../public/interior/rooms/kibo.glb',import.meta.url))
  const path=URL.createObjectURL(new Blob([new Uint8Array(data)]))
  try{
    const [room,revisit]=await Promise.all([cabinModel(path),cabinModel(path,true)])
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const {scene}=await loader.parseAsync(new Uint8Array(data).buffer,'')
    const parts=(root:Object3D)=>root.children.map(o=>[o.name,o.userData,o.position.toArray()])
    assert.deepEqual(parts(room),parts(scene))
    assert.deepEqual(surfaces(room),surfaces(scene))
    const racks=room.children.find(o=>o.userData.id==='kibo')!
    assert.ok(room.children.some(o=>o.userData.motion))
    assert.equal(revisit.children.length,1)
    assert.equal(revisit.children[0].userData.id,'kibo')
    assert.deepEqual(surfaces(revisit),surfaces(racks))
  }finally{URL.revokeObjectURL(path)}
})
