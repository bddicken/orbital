import type {Vector3} from 'three'
import type {Pilot} from '../flight/pilot'
import type {Room} from './layout'
import type {QuarterDoor} from './quarters'

// Stereo returns only. Keep the panned direct sound and the already
// diffuse circulation bed out of the impulse. Distances in metres.
export function reflection(room:Room,berth:boolean,rate:number,ear:number){
  const soft=berth?.46:room.kind==='store'?.68:1
  const across=berth?.97:2*room.radius
  const along=berth?1.86:room.length
  const first=Math.min(across,along)*rate/343
  // Close packed racks give short returns. Upholstery in the bunks
  // and the strapped bags in the stores absorb the late reflections.
  const decay=(.102+Math.min(.132,along*.014))*soft
  // At this point less than 0.004% of the reflected energy remains.
  const out=new Float32Array(Math.ceil(rate*decay*.65+first*1.5))
  const offset=ear?1:-1
  let seed=573+ear*179+Math.round(along*1e3)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1
  for(const [i,time] of [.71+.039*offset,.98-.04*offset,1.42+.06*offset,1.91-.05*offset].entries()){
    out[Math.round(first*time)]=[1,-.82,.69,-.5][i]
  }
  const start=Math.round(first*1.38)
  const fade=Math.exp(-6.91/(decay*rate))
  const low=1-Math.exp(-2*Math.PI*175/rate)
  let high=1-Math.exp(-2*Math.PI*4100*soft/rate)
  let density=.23*Math.sqrt(48000/rate),tone=0,rumble=0,energy=0
  for(let i=Math.floor(first*.66);i<out.length;i++){
    if(i>=start){
      out[i]+=density*random()
      density*=fade
      high*=1-2/(rate*decay)
    }
    tone+=high*(out[i]-tone)
    rumble+=low*(tone-rumble)
    out[i]=(tone-rumble)*Math.min(1,(out.length-1-i)/(rate*.003))
    energy+=out[i]*out[i]
  }
  const gain=.235*soft/Math.sqrt(energy)
  for(let i=0;i<out.length;i++)out[i]*=gain
  return out
}

type Path={
  input:GainNode
  tail:ConvolverNode
  door?:QuarterDoor
  filter?:BiquadFilterNode
  loss:number
}

function throughDoor(path:Path,listener?:QuarterDoor){
  const {door,filter,input}=path
  if(!filter)return
  const loss=listener===door?0:(1-(listener?.fraction??1))+(1-(door?.fraction??1))
  if(Math.abs(loss-path.loss)<.001)return
  const at=input.context.currentTime,gain=10**(-.43*loss),hz=19000/(1+15*loss)
  if(path.loss<0){
    input.gain.value=gain
    filter.frequency.value=hz
  }else{
    input.gain.setTargetAtTime(gain,at,.04)
    filter.frequency.setTargetAtTime(hz,at,.04)
  }
  path.loss=loss
}

export class CabinReflections {
  private paths=new Map<Room|QuarterDoor,Path>()
  private partitions=false
  private last=0
  private next=0
  constructor(private pilot:Pilot,private ctx:AudioContext,private output:AudioNode){}
  input(origin?:Vector3){
    const {room,position,quarters}=this.pilot
    const inNode=room.id==='harmony'
    const listener=inNode?quarters?.current(position):undefined
    const door=inNode&&origin?quarters?.current(origin):listener
    const key=door??room
    const cached=this.paths.get(key)
    if(cached){
      throughDoor(cached,listener)
      return cached.input
    }
    const ctx=this.ctx,input=ctx.createGain(),send=ctx.createGain(),tail=ctx.createConvolver()
    // Mono send lets an impact on one side reach both ears after its
    // first bounce. The unreflected sound retains its original pan.
    send.channelCount=1
    send.channelCountMode='explicit'
    const left=reflection(room,!!door,ctx.sampleRate,0)
    const impulse=ctx.createBuffer(2,left.length,ctx.sampleRate)
    impulse.getChannelData(0).set(left)
    impulse.getChannelData(1).set(reflection(room,!!door,ctx.sampleRate,1))
    tail.normalize=false
    tail.buffer=impulse
    const filter=inNode?ctx.createBiquadFilter():undefined
    if(filter){
      this.partitions=true
      filter.type='lowpass'
      filter.Q.value=-3
      input.connect(filter)
    }
    const direct=filter??input
    direct.connect(this.output)
    direct.connect(send).connect(tail).connect(this.output)
    const path={input,tail,door,filter,loss:-1}
    throughDoor(path,listener)
    this.paths.set(key,path)
    this.last=ctx.currentTime
    return input
  }
  update(active:boolean){
    if(!this.paths.size)return
    const at=this.ctx.currentTime
    if(at<this.next)return
    this.next=at+.035
    if(active)this.last=at
    else if(at-this.last>.3)return this.clear()
    if(!this.partitions)return
    const {position,quarters}=this.pilot
    const listener=quarters?.current(position)
    for(const path of this.paths.values())throughDoor(path,listener)
  }
  clear(){
    for(const {tail} of this.paths.values())tail.disconnect()
    this.paths.clear()
    this.partitions=false
    this.next=0
  }
}
