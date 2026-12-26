import {DeviceClock} from './clock'

// All draws in a submission share one upload. A dynamic offset selects the
// snapshot for the current draw, so later changes to a material cannot affect
// earlier draws. Queue writes precede the commands that consume them.
const arenaBytes=8*1024*1024
export class Commands {
  readonly clock:DeviceClock
  private encoder?:GPUCommandEncoder
  pass?:GPURenderPassEncoder
  private readonly scratch=new Uint32Array(arenaBytes/4)
  private used=0
  readonly arena:GPUBuffer
  private readonly stride:number
  private retired:(GPUBuffer|GPUTexture)[]=[]
  private scheduled=false
  private callbacks:(()=>void)[]=[]
  serial=1
  constructor(readonly device:GPUDevice,private recover:(error:unknown)=>boolean){
    this.clock=new DeviceClock(this)
    this.stride=device.limits.minUniformBufferOffsetAlignment
    this.arena=device.createBuffer({label:'Draw uniforms',size:arenaBytes,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  }
  get current(){
    if(!this.encoder){
      this.encoder=this.device.createCommandEncoder()
      // Camera prewarming, environment processing and uploads can all
      // render between animation ticks.
      if(!this.scheduled){
        this.scheduled=true
        queueMicrotask(()=>{this.scheduled=false;this.submit()})
      }
    }
    return this.encoder
  }
  end(){
    this.pass?.end()
    this.pass=undefined
  }
  retire(resource:GPUBuffer|GPUTexture|undefined){
    if(!resource)return
    if(this.encoder)this.retired.push(resource)
    else resource.destroy()
  }
  afterSubmit(fn:()=>void){
    this.callbacks.push(fn)
  }
  snapshot(data:Uint32Array){
    const n=Math.ceil(data.byteLength/this.stride)*this.stride
    if(this.used+n>arenaBytes)this.submit()
    const bytes=this.used
    this.scratch.set(data,bytes/4)
    this.used+=n
    return bytes
  }
  submit(){
    const encoder=this.encoder
    if(!encoder)return
    // Detach before calling the driver. A failed present must not leave
    // a finished encoder for the scheduled upload microtask to submit again.
    this.encoder=undefined
    try{
      this.end()
      const queue=this.device.queue
      if(this.used)queue.writeBuffer(this.arena,0,this.scratch,0,this.used/4)
      queue.submit([encoder.finish()])
    }catch(error){
      // A submission between frames has no animation loop to catch it.
      this.callbacks.length=0
      this.used=0
      if(!this.recover(error))throw error
      return
    }
    this.used=0
    this.serial++
    for(const item of this.retired)item.destroy()
    this.retired.length=0
    for(const callback of this.callbacks)callback()
    this.callbacks.length=0
  }
}
