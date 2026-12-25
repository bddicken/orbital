// Feedback from presentation intervals, in seconds. A single expensive
// upload or shader compile should not soften an otherwise steady view.
export class FramePacing {
  private sceneBytes=0
  private sum=0
  private count=0
  private shortest=Infinity
  private longest=0
  private steady=0
  private recoverAfter=4
  private probe?:{interval:number;scale:number}
  private capped=0

  private clear(){
    this.sum=this.count=this.longest=0
    this.shortest=Infinity
  }
  reset(){
    this.clear()
    this.steady=this.capped=0
    this.recoverAfter=4
    this.probe=undefined
  }
  // Return a new scale only when the drawing buffer actually needs resizing.
  sample(dt:number,scale:number,limit:number,sceneBytes=0){
    // A single arrival can install several meshes and compile their
    // programs on successive frames. Start a fresh sample at each
    // installation, without suspending adaptation during downloads.
    if(sceneBytes!==this.sceneBytes){
      this.sceneBytes=sceneBytes
      this.reset()
      return
    }
    if(!(dt>0&&dt<.5)){this.reset();return}
    this.sum+=dt
    this.count++
    this.shortest=Math.min(this.shortest,dt)
    this.longest=Math.max(this.longest,dt)
    if(this.sum-this.longest<.9||this.count<12)return
    const elapsed=this.sum-this.longest
    const mean=elapsed/(this.count-1)
    const uniform=mean-this.shortest<.0009
    this.clear()

    // A power-saving or low refresh display can have a fixed cadence.
    // If one step made no difference, restore the pixels and stop probing
    // until the cadence changes.
    const prior=this.probe
    this.probe=undefined
    if(uniform&&Math.abs(this.capped-mean)<.001)return
    this.capped=0
    if(prior&&uniform&&Math.abs(prior.interval-mean)<.001){
      this.capped=mean
      return Math.min(limit,prior.scale)
    }
    if(mean>.0188){
      this.steady=0
      this.recoverAfter=9
      // Pixel cost is quadratic in scale. Bound the change so a slow turn
      // doesn't immediately take the view all the way to the floor.
      const factor=Math.max(.82,Math.min(.94,Math.sqrt((1/60)/mean)))
      const next=Math.max(.64,Math.round(scale*factor*100)/100)
      if(next>=scale-.015)return
      if(uniform)this.probe={interval:mean,scale}
      return next
    }
    if(mean>.0173){this.steady=0;return}
    this.steady+=elapsed
    const headroom=mean<.015
    if(this.steady<(headroom?2:this.recoverAfter)||scale>=limit)return
    this.steady=0
    this.recoverAfter=2.7
    const next=scale+(headroom?.14:.08)
    return next>=limit-.015?limit:next
  }
}
