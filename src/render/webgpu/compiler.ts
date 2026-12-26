import {compileShaders,type ShaderPair} from './shader'

export class ShaderError extends Error {}

// Three can switch the side of a shared depth material between warm-up
// and a live shadow pass. Winding and culling are pipeline state. Reuse
// the translation only when neither shader reads the side defines.
export function programKey(vertex:string,fragment:string){
  const pair=(vertex+'\n'+fragment).replace(/^#define SHADER_NAME .*$/gm,'')
  const shared=pair.replace(/^#define (?:DOUBLE_SIDED|FLIP_SIDED)\n/gm,'')
  return /\b(?:DOUBLE_SIDED|FLIP_SIDED)\b/.test(shared)?pair:shared
}

// Three polls the status of materials it preloads with compileAsync. Do
// their translation on a worker. A first draw can still need an uncached
// material immediately (e.g. changing an instrument or taking a photo).
export class Translation {
  private result?:ShaderPair
  private requested=false
  private failure?:string
  constructor(private compiler:Compiler,private vertex:string,private fragment:string){}
  get ready(){
    if(this.result||this.failure)return true
    if(!this.requested){
      this.requested=true
      this.compiler.request(this,this.vertex,this.fragment)
    }
    return !!this.result||!!this.failure
  }
  finish(result?:ShaderPair,error?:string){
    if(this.result)return
    if(result){
      this.result=result
      this.vertex=this.fragment=''
    }
    this.failure=error
  }
  compile(){
    if(this.result||this.failure)return
    try{this.finish(compileShaders(this.vertex,this.fragment))}
    catch(error){this.finish(undefined,String(error))}
  }
  get shader(){
    if(!this.result)this.compile()
    if(this.failure)throw new ShaderError('WebGPU shader translation failed. '+this.failure)
    return this.result!
  }
}

export class Compiler {
  private worker?:Worker
  private pending=new Map<number,Translation>()
  private id=0
  private failed=false
  request(job:Translation,vertex:string,fragment:string){
    if(!this.worker&&!this.failed){
      try{
        const worker=this.worker=new Worker(new URL('./compiler.worker.ts',import.meta.url),{type:'module'})
        worker.onmessage=({data:{id,result,error}})=>{
          this.pending.get(id)?.finish(result,error)
          this.pending.delete(id)
        }
        worker.onerror=event=>{
          event.preventDefault()
          this.stop(true)
        }
        worker.onmessageerror=()=>this.stop(true)
      }catch{this.failed=true}
    }
    if(this.worker){
      this.pending.set(++this.id,job)
      this.worker.postMessage({id:this.id,vertex,fragment})
    }else job.compile()
  }
  stop(retry=false){
    this.worker?.terminate()
    this.worker=undefined
    this.failed=true
    for(const job of this.pending.values()){
      if(retry)job.compile()
      else job.finish(undefined,'WebGPU device lost')
    }
    this.pending.clear()
  }
}
