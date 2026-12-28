import {MathUtils,Vector3} from 'three'
import {locate,modules,transitAt,type RoomId} from './layout'
import type {Quarters} from './quarters'

// Gain, low shelf, three equalizer bands, high shelf (dB). Fitted to
// the octave spectra in ICES-2024-354, figs. 1–7, relative to our air
// circulation loop. Keep 40% of the reported dBA spread for headphones.
// The quieter stores and payload lock share the PMM and crew-lock curves.
type Response=readonly [number,number,number,number,number,number]
const store:Response=[-4.9,-.9,0,-.2,2,1.2]
const lock:Response=[-5.9,5.1,5.1,2.8,-2.8,-2.7]
// Only the sound entering from the aisle goes through this filter.
// The two fans inside each berth have their own unfiltered paths.
const quarters:Response=[-9.6,5.2,2.2,.3,-2.7,-8.3]
const aft:Response=[3,-4.3,-1,-2.3,-.8,2.6]
const roomTone:Record<RoomId,Response>={
  unity:[-1.2,-.3,-2.2,1.3,.2,1.5],
  quest:[-1.4,.4,1.1,3,-1.8,.1],
  crewlock:lock,bishop:lock,
  destiny:[1.8,-.7,-.2,-1,-.3,2],
  columbus:[-.8,-.2,1.4,.6,.8,1.5],
  kibo:[-.8,4,.1,0,-1,3.5],
  logistics:[-3.8,-.4,-2.5,1.5,-.7,7],
  cupola:[-3.2,2.8,1.5,-1.8,1.1,.1],
  leonardo:store,beam:store,
  harmony:[-.5,-.1,.5,1,1.1,.6],
  tranquility:[-.8,.5,-.1,-.2,1,2.2],
  zarya:[.4,-4,4,-.9,3,1],
  rassvet:[2.2,-3.9,-.2,.6,2.1,2.6],
  nauka:[3.3,-5.5,1.5,.3,2.7,-1],
  poisk:[1.6,-6.9,1.7,-1.8,3,-.2],
  zvezda:[2.2,-2.2,2.1,-.7,1.1,.7],
  prichal:[-2.4,1.1,.2,-.1,-.2,1.4],
}

const along=new Vector3()
export function cabinSound(out:Float32Array,eye:Vector3,berths?:Quarters){
  function blend(a:Response,b:Response,t:number){
    for(let i=0;i<a.length;i++)out[i]=MathUtils.lerp(a[i],b[i],t)
  }
  // Tunnel mouths are the same two planes used by the flight model.
  // The aft lab pumps have a stronger upper-mid band toward Unity.
  const gate=transitAt(eye)
  if(gate){
    const from=gate.from.id,to=gate.to.id
    const progress=along.subVectors(eye,gate.a).dot(gate.direction)
    blend(roomTone[from],to==='destiny'?aft:roomTone[to],MathUtils.smoothstep(progress,0,gate.length))
    return
  }
  const room=locate(eye)
  const response=roomTone[room.id]
  if(room.id==='destiny'){
    blend(response,aft,MathUtils.smoothstep(-room.local(eye).z,1.1,3.38))
    return
  }
  const berth=room.id==='harmony'&&berths?.current(eye)
  if(berth){
    // The local ventilation keeps running when the doors shut.
    const depth=-berth.berth.local(modules.harmony,eye).z
    blend(response,quarters,MathUtils.smoothstep(depth,0,.46)*(1-.78*berth.fraction))
  }else out.set(response)
}

// Smooth the filter coefficients on the audio clock. Parameter updates
// are needed only while crossing a threshold or moving a door.
export class CabinAcoustics {
  private previous=new Float32Array(6).fill(NaN)
  private response=new Float32Array(6)
  private next=0
  private controls:AudioParam[]
  constructor(private ctx:AudioContext,source:AudioNode,destination:AudioNode){
    const level=ctx.createGain()
    this.controls=[level.gain]
    for(const frequency of [163,250,500,1000,1780]){
      const band=ctx.createBiquadFilter()
      band.type=frequency===163?'lowshelf':frequency===1780?'highshelf':'peaking'
      band.frequency.value=frequency
      band.Q.value=1.28
      this.controls.push(band.gain)
      source.connect(band)
      source=band
    }
    source.connect(level).connect(destination)
  }
  update(eye:Vector3,berths?:Quarters){
    const now=this.ctx.currentTime
    if(now<this.next)return
    this.next=now+.055
    cabinSound(this.response,eye,berths)
    for(let i=0;i<this.controls.length;i++){
      const v=this.response[i]
      if(Math.abs(this.previous[i]-v)<.018)continue
      const value=i===0?10**(v/20):v
      if(Number.isNaN(this.previous[i]))this.controls[i].value=value
      else this.controls[i].setTargetAtTime(value,now,.092)
      this.previous[i]=v
    }
  }
}
