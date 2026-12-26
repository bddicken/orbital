import type {Commands} from './commands'

// One start and up to fifteen canvas pass endings per frame. Alternate
// two ranges so a submission never overwrites the queries it resolves.
const queriesPerFrame=16
const framesPerBatch=4
const queriesPerBatch=queriesPerFrame*framesPerBatch
const bytesPerBatch=queriesPerBatch*8

// Timestamp the first pass through the last canvas pass. Mapping is
// asynchronous. A slow readback should never make the next frame wait.
export class DeviceClock {
  private queries?:GPUQuerySet
  private resolve?:GPUBuffer
  private pool:GPUBuffer[]=[]
  private results:number[]=[]
  private measuring=false
  private started=false
  private range=0
  private ends:number[]=[]
  private first=0
  private last=0
  private marker?:{ready:boolean}
  constructor(private commands:Commands){
    const {device}=commands
    if(!device.features.has('timestamp-query'))return
    this.queries=device.createQuerySet({type:'timestamp',count:2*queriesPerBatch})
    this.resolve=device.createBuffer({size:bytesPerBatch,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
    for(let i=0;i<3;i++)this.pool.push(device.createBuffer({size:bytesPerBatch,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}))
  }
  get available(){return !!this.queries}
  // Called after present() has submitted the frame. The next animation
  // tick consumes this marker even when the GPU is still busy. A late
  // completion can only update its own marker, never the next frame.
  mark(){
    if(this.marker)return
    const marker={ready:false}
    this.marker=marker
    void this.commands.device.queue.onSubmittedWorkDone().then(()=>{marker.ready=true},()=>{})
  }
  finished(){
    const ready=this.marker?.ready??false
    this.marker=undefined
    return ready
  }
  begin(){
    // Resolving the current frame just before present can stall the
    // compositor. Read an already submitted batch before the next draw.
    if(this.ends.length===framesPerBatch)this.collect()
    this.measuring=this.pool.length>0
    this.started=false
    this.first=this.range+this.ends.length*queriesPerFrame
    this.last=0
  }
  writes(canvas=false):GPURenderPassTimestampWrites|undefined{
    if(!this.measuring||this.started&&!canvas||this.last===queriesPerFrame-1)return
    const writes={querySet:this.queries!,beginningOfPassWriteIndex:this.started?undefined:this.first,
      endOfPassWriteIndex:canvas?this.first+(++this.last):undefined}
    this.started=true
    return writes
  }
  finish(){
    if(!this.measuring||!this.last)return
    this.measuring=false
    this.ends.push(this.last)
  }
  private collect(){
    const buffer=this.pool.pop()!,{commands,ends}=this
    commands.end()
    commands.current.resolveQuerySet(this.queries!,this.range,queriesPerBatch,this.resolve!,0)
    commands.current.copyBufferToBuffer(this.resolve!,0,buffer,0,bytesPerBatch)
    this.range=this.range===0?queriesPerBatch:0
    this.ends=[]
    commands.afterSubmit(()=>{
      void buffer.mapAsync(GPUMapMode.READ).then(()=>{
        const stamps=new BigUint64Array(buffer.getMappedRange())
        for(let i=0;i<ends.length;i++){
          const at=i*queriesPerFrame,start=stamps[at],stop=stamps[at+ends[i]]
          if(stop>start&&this.results.length<2*framesPerBatch)this.results.push(Number(stop-start)*1e-6)
        }
        buffer.unmap()
        this.pool.push(buffer)
      },()=>buffer.destroy())
    })
  }
  end(){this.measuring=false}
  read(){return this.results.shift()}
}
