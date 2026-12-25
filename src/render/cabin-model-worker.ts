import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import type {DecodeInput} from './cabin-model'

self.onmessage=async({data:{id,inputs}}:{data:{id:number;inputs:DecodeInput[]}})=>{
  try{
    await MeshoptDecoder.ready
    const output=inputs.map(([count,stride,source,mode,filter])=>{
      const data=new Uint8Array(count*stride)
      MeshoptDecoder.decodeGltfBuffer(data,count,stride,source,mode,filter)
      return data
    })
    self.postMessage({id,output},{transfer:output.map(view=>view.buffer)})
  }catch{self.postMessage({id})}
}
