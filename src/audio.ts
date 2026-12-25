import type {Mode} from './flight/controls'

// The only audio sources are the two bundled recordings. No sound propagates
// from the exterior in an observer view.
export class Ambience {
  private context?:AudioContext
  private cabin?:GainNode
  private suit?:GainNode
  private pending?:Promise<void>
  private mode:Mode='orbit'
  enabled=false
  volume=.52
  private async create() {
    const ctx=this.context!
    const loop=async(file:string)=>{
      const response=await fetch('./audio/'+file+'.m4a')
      if(!response.ok)throw Error('Missing ambience')
      const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
      const source=ctx.createBufferSource()
      const mix=ctx.createGain()
      mix.gain.value=0
      source.buffer=buffer
      source.loop=true
      source.connect(mix).connect(ctx.destination)
      source.start()
      return mix
    }
    ;[this.cabin,this.suit]=await Promise.all([loop('ambient'),loop('helmet')])
  }
  async toggle() {
    this.enabled=!this.enabled
    if(this.enabled){
      this.context??=new AudioContext()
      await this.context.resume()
      this.pending??=this.create()
      try { await this.pending }
      catch(e){this.enabled=false;this.pending=undefined;throw e}
    }
    this.mix()
  }
  mix(mode=this.mode) {
    this.mode=mode
    if(!this.cabin||!this.suit||!this.context)return
    const at=this.context.currentTime
    const volume=(this.enabled&&!document.hidden)?this.volume:0
    this.cabin.gain.setTargetAtTime(mode==='inside'?volume:0,at,.29)
    this.suit.gain.setTargetAtTime(mode==='eva'?volume:0,at,.29)
  }
}
