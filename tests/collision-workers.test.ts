import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,Mesh,Vector3} from 'three'

test('overlapping rooms can finish after both collision workers fail, preserving order and shared geometry',async t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Worker')
  const cpu=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'Worker',previous)
    else Reflect.deleteProperty(globalThis,'Worker')
    if(cpu)Object.defineProperty(globalThis,'navigator',cpu)
    else Reflect.deleteProperty(globalThis,'navigator')
  })
  let active=0,peak=0,disposed=0
  const jobs:number[]=[]
  class BlockedWorker {
    onmessage?:(event:{data:{type:string}})=>void
    onerror?:(event:{message:string})=>void
    constructor(){queueMicrotask(()=>this.onmessage?.({data:{type:'ready'}}))}
    postMessage({index}:{index:Uint16Array}){
      jobs.push(index.length)
      peak=Math.max(peak,++active)
      setImmediate(()=>{
        active--
        this.onerror?.({message:'No worker resources available'})
      })
    }
    terminate(){disposed++}
  }
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:BlockedWorker})
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{hardwareConcurrency:8}})
  const {Hull}=await import('../src/flight/collision')
  const large=new BoxGeometry(1,1,1,54,54,54)
  const medium=new BoxGeometry(2,2,2,12,12,12)
  const original=large.index!.array.slice()
  const a=new Hull(),b=new Hull()
  const surfaces=[new Mesh(medium),new Mesh(large),new Mesh(medium)]
  const first=a.prepare(surfaces)
  assert.equal(a.prepare(surfaces),first)
  await Promise.all([first,b.prepare([new Mesh(large)])])
  assert.equal(peak,2)
  assert.equal(disposed,2)
  assert.deepEqual(jobs,[large.index!.count,medium.index!.count])
  assert.deepEqual(a.surfaces.map(s=>s.mesh),surfaces)
  assert.equal(a.surfaces[0].tree,a.surfaces[2].tree)
  assert.equal(b.surfaces.length,1)
  const eye=new Vector3(0,0,3),axis=new Vector3(0,0,-1)
  assert.equal(a.raycast(eye,axis)?.z,1)
  a.release()
  assert.equal(a.surfaces.length,0)
  assert.equal(b.raycast(eye,axis)?.z,.5)
  assert.deepEqual(large.index!.array,original)
  await a.prepare([surfaces[1]])
  assert.equal(a.raycast(eye,axis)?.z,.5)
  assert.equal(jobs.length,2)
})
