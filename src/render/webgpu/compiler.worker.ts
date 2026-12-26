import {init} from 'naga-wasm'
import url from 'naga-wasm/naga_bg.wasm?url'
import {compileShaders} from './shader'

const initialized=init({module_or_path:url})
self.onmessage=async({data:{id,vertex,fragment}})=>{
  try{
    await initialized
    self.postMessage({id,result:compileShaders(vertex,fragment)})
  }catch(error){
    self.postMessage({id,error:String(error)})
  }
}
