import {decodeModel,type DecodeJob} from './cabin-decode'

self.onmessage=async({data}:{data:DecodeJob&{id:number}})=>{
  const {id}=data
  try{
    const {header,output}=await decodeModel(data)
    self.postMessage({id,header,output},{transfer:output.map(view=>view.buffer)})
  }catch{self.postMessage({id})}
}
