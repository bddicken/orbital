import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {isDeepStrictEqual} from 'node:util'
import {Mesh,type BufferGeometry,type Object3D} from 'three'
import {decodeModel,type DecodeJob} from '../src/render/cabin-decode'
import {cabinModel} from '../src/render/cabin-model'

function meshes(scene:Object3D){
  const parts:unknown[]=[]
  scene.traverse(m=>{
    if(!(m instanceof Mesh))return
    const {index,attributes,userData}:BufferGeometry=m.geometry
    const arrays=Object.values(attributes).map(a=>a.array)
    parts.push([m.name,m.material.name,m.matrix.elements,userData,index?.array,...arrays])
  })
  return parts
}

test('a lab can arrive as a single file and still load after a worker failure',async()=>{
  const bytes=await readFile(new URL('../public/interior/rooms/destiny.glb',import.meta.url))
  const path=URL.createObjectURL(new Blob([new Uint8Array(bytes)]))
  const previous=globalThis.Worker
  let mode:'load'|'unsupported'|'stop'='load',packed=0,ordinary=0,stops=0
  class Decoder{
    onmessage?:(event:{data:unknown})=>void
    onerror?:(event:{preventDefault:()=>void})=>void
    async postMessage(job:DecodeJob&{id:number}){
      const {id}=job
      if('file' in job){
        packed++
        if(mode==='stop')return this.onerror?.({preventDefault(){}})
        if(mode==='unsupported')job.file=job.file.slice(0,10)
      }else ordinary++
      try{
        const result=await decodeModel(job)
        this.onmessage?.({data:structuredClone({id,...result},{transfer:result.output.map(v=>v.buffer)})})
      }catch{this.onmessage?.({data:{id}})}
    }
    terminate(){stops++}
  }
  try{
    globalThis.Worker=Decoder as unknown as typeof Worker
    const room=await cabinModel(path)
    const expected=meshes(room)
    assert.ok(expected.length>0)
    assert.equal(packed,1)
    assert.equal(ordinary,0)
    const fixed=await cabinModel(path,true)
    assert.equal(packed,1)
    assert.equal(ordinary,1)
    const racks=room.children.find(child=>child.userData.id==='destiny')!
    assert.ok(isDeepStrictEqual(meshes(fixed),meshes(racks)))
    mode='unsupported'
    const normal=await cabinModel(path)
    assert.equal(packed,2)
    assert.equal(ordinary,2)
    assert.ok(isDeepStrictEqual(meshes(normal),expected))
    mode='stop'
    const recovered=await cabinModel(path)
    assert.equal(packed,3)
    assert.equal(stops,1)
    assert.ok(isDeepStrictEqual(meshes(recovered),expected))
  }finally{
    globalThis.Worker=previous
    URL.revokeObjectURL(path)
  }
})
