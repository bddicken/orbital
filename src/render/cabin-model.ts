import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {releaseBuffer} from '../buffers'
import type {DecodeInput,DecodeJob,DecodedModel} from './cabin-decode'
export type {DecodeInput} from './cabin-decode'

const largeModel=8*1024*1024
interface View{
  params:DecodeInput
  done:(result:Promise<Uint8Array>|Uint8Array)=>void
}

let worker:Worker|undefined
let disabled=false,next=0
let batch:View[]=[]
const requests=new Map<number,(reply?:DecodedModel)=>void>()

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
  for(const answer of requests.values())answer()
  requests.clear()
}

function start(){
  const decoder=new Worker(new URL('./cabin-model-worker.ts',import.meta.url),{type:'module'})
  decoder.onmessage=({data})=>{
    requests.get(data.id)?.(data.output?data:undefined)
    requests.delete(data.id)
  }
  decoder.onerror=event=>{event.preventDefault();fallback()}
  decoder.onmessageerror=fallback
  return decoder
}

function decode(job:DecodeJob){
  return new Promise<DecodedModel|undefined>(resolve=>{
    if(disabled||typeof Worker==='undefined')return resolve(undefined)
    const id=next++
    requests.set(id,resolve)
    try{
      worker??=start()
      worker.postMessage({id,...job})
    }catch{fallback()}
  })
}

// GLTFLoader issues all views of a buffer in the same microtask turn.
// Kibo has nearly 3,000. Send them in one message so the shared packed
// buffer is copied once. Transfer the larger decoded buffers back.
function flush(){
  const views=batch
  batch=[]
  void decode({inputs:views.map(view=>view.params)}).then(reply=>finish(views,reply?.output))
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
const fullLoader=(buffers?:DecodedModel['output'])=>new GLTFLoader().setMeshoptDecoder(decoder).register(parser=>({
  name:'CabinParts',
  // The large labs arrive with all views already decoded.
  loadBufferView(i){return buffers?Promise.resolve(buffers[i].buffer):null},
  async beforeRoot(){
    const {json}=parser,nodes:number[]=json.scenes[json.scene??0].nodes??[]
    if(nodes.length<20||!nodes.some(i=>json.nodes[i].extras?.id))return
    // Request all compressed views together to send only one copy of
    // the packed GLB. Assemble the cached parts over short tasks instead
    // of resolving thousands of mesh dependencies in a single turn.
    const pause=()=>new Promise(resolve=>setTimeout(resolve,0))
    await pause()
    if(!buffers){
      await parser.getDependencies('bufferView')
      await pause()
    }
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
const full=fullLoader()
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

// Large responses can miss the HTTP cache even when immutable. Store
// just the two mobile startup GLBs, one revision per path. Keep storage
// optional and never put a failed download on the next visit's path.
export async function stationModel(path:string){
  const key=new URL(path,document.baseURI)
  const revision=key.searchParams.get('rev')
  key.search=''
  let storage:Cache|undefined
  if(revision)try{
    storage=await caches.open('orbital-mobile-station-v1')
    const saved=await storage.match(key)
    if(saved?.headers.get('X-Revision')===revision)return await unpackStation(await saved.blob())
  }catch{/* Storage may be denied, or a saved response may be damaged. */}
  const response=await fetch(path)
  if(!response.ok)throw Error('Model unavailable '+path)
  const file=await response.blob()
  const model=await unpackStation(file)
  if(storage&&revision){
    const saved=new Response(file,{headers:{'X-Revision':revision}})
    void storage.put(key,saved).catch(()=>{/* Private windows and full disks can reject writes. */})
  }
  return model
}

// Transfer decoded views once, keeping the packed file off the main thread.
async function unpackStation(file:Blob){
  const reply=await decode({file})
  if(reply?.header)return fullLoader(reply.output).parseAsync(reply.header,'')
  return parseRaw(await file.arrayBuffer(),new GLTFLoader().setMeshoptDecoder(MeshoptDecoder))
}

export async function cabinModel(path:string,returning=false){
  const loader=returning?fixed:full
  // The cabin GLBs are self-contained. Let fetch assemble the bytes
  // without a per-chunk JS progress stream on the animation thread.
  const response=await fetch(path)
  if(!response.ok)throw Error('Model unavailable '+path)
  // On first entry to a large lab the usual loader would copy up to
  // 20 MB into a second buffer and enqueue nearly 3,000 individual
  // reads on the UI thread. A Blob can reach the worker without copying
  // its contents here. Keep it for the normal path if the worker fails.
  const length=Number(response.headers.get('Content-Length'))
  const large=length>largeModel||!length&&path.includes('/interior/rooms/')
  const file=large&&!returning&&!disabled&&typeof Worker!=='undefined'?await response.blob():undefined
  if(file&&file.size>largeModel){
    const reply=await decode({file})
    if(reply?.header)return (await fullLoader(reply.output).parseAsync(reply.header,'')).scene
  }
  return (await parseRaw(await (file??response).arrayBuffer(),loader)).scene
}

async function parseRaw(data:ArrayBuffer,loader:GLTFLoader){
  const model=await loader.parseAsync(data,'')
  const {parser}=model
  // Views and embedded images can still be decoding after the first
  // worker reply. Release both packed copies only after parsing finishes.
  if('transfer' in data){
    releaseBuffer(data)
    if(parser.json.buffers?.length)releaseBuffer(await parser.getDependency('buffer',0))
  }
  return model
}
