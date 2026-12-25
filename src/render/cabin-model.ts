import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {releaseBuffer} from './cabin-buffers'

export type DecodeInput=Parameters<typeof MeshoptDecoder.decodeGltfBufferAsync>
interface View{
  params:DecodeInput
  done:(result:Promise<Uint8Array>|Uint8Array)=>void
}

let worker:Worker|undefined
let disabled=false,next=0
let batch:View[]=[]
const requests=new Map<number,View[]>()

function finish(views:View[],output?:Uint8Array[]){
  for(const [i,{params,done}] of views.entries())
    done(output?.[i]??MeshoptDecoder.decodeGltfBufferAsync(...params))
}

// A content policy or unsupported worker must not strand a room in
// the loading state. The original views stay valid until the reply.
function fallback(){
  disabled=true
  worker?.terminate()
  worker=undefined
  for(const views of requests.values())finish(views)
  requests.clear()
}

function start(){
  const decoder=new Worker(new URL('./cabin-model-worker.ts',import.meta.url),{type:'module'})
  decoder.onmessage=({data:{id,output}})=>{
    const views=requests.get(id)
    if(views)finish(views,output)
    requests.delete(id)
  }
  decoder.onerror=event=>{event.preventDefault();fallback()}
  decoder.onmessageerror=fallback
  return decoder
}

// GLTFLoader issues all views of a buffer in the same microtask turn.
// Kibo has nearly 3,000. Send them in one message so the shared packed
// buffer is copied once. Transfer the larger decoded buffers back.
function flush(){
  const views=batch
  batch=[]
  const id=next++
  requests.set(id,views)
  try{
    worker??=start()
    worker.postMessage({id,inputs:views.map(view=>view.params)})
  }catch{fallback()}
}

const decoder={
  ...MeshoptDecoder,
  decodeGltfBufferAsync(...params:DecodeInput){
    if(disabled||typeof Worker==='undefined')return MeshoptDecoder.decodeGltfBufferAsync(...params)
    return new Promise<Uint8Array>(done=>{
      if(!batch.length)queueMicrotask(flush)
      batch.push({params,done})
    })
  },
}
const full=new GLTFLoader().setMeshoptDecoder(decoder).register(parser=>({
  name:'CabinParts',
  async beforeRoot(){
    const {json}=parser,nodes:number[]=json.scenes[json.scene??0].nodes??[]
    if(nodes.length<20||!nodes.some(i=>json.nodes[i].extras?.id))return
    // Request all compressed views together to send only one copy of
    // the packed GLB. Assemble the cached parts over short tasks instead
    // of resolving thousands of mesh dependencies in a single turn.
    const pause=()=>new Promise(resolve=>setTimeout(resolve,0))
    await pause()
    await parser.getDependencies('bufferView')
    await pause()
    let start=performance.now()
    for(const index of nodes){
      await parser.getDependency('node',index)
      if(performance.now()-start>2.5){
        await pause()
        start=performance.now()
      }
    }
  },
}))
// The first visit mounts the moving parts independently of the static
// cabin. On return only the root with the room ID needs its meshes.
// Filter before loading dependencies so the decoder skips the rest.
const fixed=new GLTFLoader().setMeshoptDecoder(decoder).register(({json})=>({
  name:'FixedCabin',
  beforeRoot(){
    const scene=json.scenes[json.scene??0]
    scene.nodes=scene.nodes.filter((i:number)=>json.nodes[i].extras?.id)
    return null
  },
}))

export async function cabinModel(path:string,returning=false){
  const loader=returning?fixed:full
  // The cabin GLBs are self-contained. Let fetch assemble the bytes
  // without a per-chunk JS progress stream on the animation thread.
  const response=await fetch(path)
  if(!response.ok)throw Error('Model unavailable '+path)
  const data=await response.arrayBuffer()
  const {scene,parser}=await loader.parseAsync(data,'')
  // Views and embedded images can still be decoding after the first
  // worker reply. Release both packed copies only after parsing finishes.
  if('transfer' in data){
    releaseBuffer(data)
    if(parser.json.buffers?.length)releaseBuffer(await parser.getDependency('buffer',0))
  }
  return scene
}
