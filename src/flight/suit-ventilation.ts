// Both suits are heard from inside the helmet. The fan is independent
// of the wearer's effort and has no path to the cabin's reflections.
type Fan={source:AudioBufferSourceNode,mix:GainNode}

export class SuitVentilation {
  private current?:Fan
  private selected?:boolean
  private buffers=new Map<boolean,AudioBuffer>()
  private pending=new Set<boolean>()
  constructor(private ctx:AudioContext,private output:GainNode,
    private load:(orlan:boolean)=>Promise<AudioBuffer>){}
  select(orlan?:boolean){
    this.selected=orlan
    if(orlan===undefined){
      this.retire(.11)
      return
    }
    const buffer=this.buffers.get(orlan)
    if(buffer){
      this.start(buffer,orlan)
      return
    }
    // While waiting, keep an audible fan if we already have one.
    // Never let a late download switch suits after a jump or a return.
    if(this.pending.has(orlan))return
    this.pending.add(orlan)
    void this.load(orlan).then(buffer=>{
      this.pending.delete(orlan)
      this.buffers.set(orlan,buffer)
      if(this.selected===orlan)this.start(buffer,orlan)
    }).catch(()=>{
      this.pending.delete(orlan)
      if(orlan&&this.selected===orlan)this.select(false)
    })
  }
  private start(buffer:AudioBuffer,orlan:boolean){
    if(this.current?.source.buffer===buffer)return
    const now=this.ctx.currentTime
    this.retire(.06)
    const source=this.ctx.createBufferSource(),mix=this.ctx.createGain()
    source.buffer=buffer
    source.loop=true
    if(orlan){
      // Keep the seam inside the encoder padding, with 350 ms of
      // matching signal at both ends of the 13.3 s cycle.
      source.loopStart=.35
      source.loopEnd=13.65
    }
    mix.gain.value=0
    mix.gain.setTargetAtTime(1,now,.06)
    source.connect(mix).connect(this.output)
    source.start(now,source.loopStart)
    this.current={source,mix}
  }
  private retire(fade:number){
    if(!this.current)return
    const {source,mix}=this.current,now=this.ctx.currentTime
    mix.gain.setTargetAtTime(0,now,fade)
    source.stop(now+7*fade)
    this.current=undefined
  }
}
