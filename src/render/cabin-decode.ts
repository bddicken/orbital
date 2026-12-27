import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {releaseBuffer} from '../buffers'

export type DecodeInput=Parameters<typeof MeshoptDecoder.decodeGltfBufferAsync>
export type DecodeJob={inputs:DecodeInput[]}|{file:Blob}
export interface DecodedModel {
  header?:string
  output:Uint8Array<ArrayBuffer>[]
}

interface BufferView {
  buffer:number
  byteOffset?:number
  byteLength:number
  extensions?:{EXT_meshopt_compression?:{
    buffer:number;count:number;mode:DecodeInput[3];filter?:DecodeInput[4]
    byteStride:number;byteLength:number;byteOffset?:number
  }}
}

// Only unpack a self-contained GLB with a JSON chunk, a binary chunk
// and embedded meshopt or image data. Other layouts use the standard loader.
function unpack(raw:ArrayBuffer){
  const data=new DataView(raw)
  const field=(i:number)=>data.getUint32(i,true)
  if(field(0)!==0x46546c67||field(4)!==2||field(8)!==raw.byteLength||field(16)!==0x4e4f534a)
    throw Error('Expected a GLB 2 header')
  const end=20+field(12),start=end+8
  if(field(end+4)!==0x004e4942||start+field(end)!==raw.byteLength)
    throw Error('Expected a single binary chunk')
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,end-20)))
  if(model.images?.some((image:{uri?:string})=>image.uri)||model.buffers[0].uri)throw Error('Model has additional resources')
  const views:BufferView[]=model.bufferViews
  const inputs=views.map((view):DecodeInput|Uint8Array<ArrayBuffer>=>{
    const src=view.extensions?.EXT_meshopt_compression
    if(!src&&view.buffer===0){
      // Embedded images need independent backing stores too. They travel
      // with the vertex arrays, without the large original GLB.
      return new Uint8Array(raw,start+(view.byteOffset??0),view.byteLength).slice()
    }
    if(src?.buffer!==0||src.count*src.byteStride!==view.byteLength)throw Error('Mixed buffer layout')
    const bytes=new Uint8Array(raw,start+(src.byteOffset??0),src.byteLength)
    // GLTFLoader will bind these decoded views directly. Strip the
    // compression metadata before handing the scene description back.
    delete view.extensions!.EXT_meshopt_compression
    return [src.count,src.byteStride,bytes,src.mode,src.filter]
  })
  return {header:JSON.stringify(model),inputs}
}

export async function decodeModel(job:DecodeJob):Promise<DecodedModel>{
  await MeshoptDecoder.ready
  const raw='file' in job?await job.file.arrayBuffer():undefined
  try{
    const {header,inputs}='inputs' in job?{header:undefined,inputs:job.inputs}:unpack(raw!)
    const output=inputs.map(input=>{
      if(input instanceof Uint8Array)return input
      const [count,stride,source,mode,filter]=input
      const dest=new Uint8Array(count*stride)
      MeshoptDecoder.decodeGltfBuffer(dest,count,stride,source,mode,filter)
      return dest
    })
    return {header,output}
  }finally{if(raw)releaseBuffer(raw)}
}
