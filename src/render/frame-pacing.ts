// Feedback from presentation intervals, in seconds, and from the time the
// graphics processor spent on each frame where the browser reports it.
//
// Two things are chosen here. The resolution scale keeps the GPU inside
// the frame with room to spare, so an ordinary variation does not miss a
// refresh. The cadence is the number of display refreshes per frame. A
// view that cannot hold every refresh of a fast display looks smoother at
// an even half rate than alternating between short and long frames.
//
// A single expensive upload or shader compile must not soften a steady
// view, so decisions use the share of late frames, never one long one.
const floor=.64
// Share of the frame interval taken by the median GPU time. On an Apple
// M3 at 60 Hz, frames begin to arrive late once that median passes about
// 12 ms. The reading includes time spent waiting, and a GPU slows its own
// clock under a light load, so the same view can read 6 ms or 10 ms. Only
// a small value is evidence: below `idle` the GPU is not what makes a
// frame late and has room for more pixels. Above `busy` it has none.
const busy=.7,settle=.56,idle=.46
// Never pace below about thirty frames a second.
const slowest=.0345

function bits(n:number){
  let count=0
  for(n>>>=0;n;n&=n-1)count++
  return count
}

export class FramePacing {
  /** Display refreshes per presented frame. */
  cadence=1
  /** Seconds between refreshes of this display, once observed. */
  refresh=0
  /** False holds the resolution, for a preset with a fixed scale. */
  adaptive=true
  private sceneBytes=0
  private sum=0
  private count=0
  private shortest=Infinity
  private longest=0
  private late=0
  private early=0
  private gpu=new Float32Array(160)
  private gpuCount=0
  private cpu=new Float32Array(160)
  private cpuCount=0
  // The shortest interval of recent windows. A display that slows down,
  // or a window dragged to another screen, replaces it within seconds.
  private recent:number[]=[]
  private steady=0
  private recoverAfter=4
  private marginal=0
  private eased=0
  private raised=-Infinity
  private ceiling=Infinity
  private hold=9
  private place=''
  private known=new Map<string,{ceiling:number;hold:number;strikes:number}>()
  private heldUntil=-Infinity
  private clock=0
  private strained=0
  private relaxed=0
  private retry=12
  private sinceSlower=0
  // The last 32 frames, one bit each, set where a frame was late.
  private history=0
  // Times the full rate of a fast display was tried here and given up.
  private strikes=0
  // When the faster rate was last tried without proof that it fits, and
  // how many such attempts in a row had to be given up at once.
  private trial=-Infinity
  private failed=0
  // The largest recent GPU reading, fading slowly. Moving through a view
  // costs more than looking at it, and the next movement will again.
  private peak=0
  private lastTick=0
  private lastFrame=0
  private ticks:number[]=[]
  private gated=false
  // Skip the first few frames, hidden by the loading screen, to measure
  // the display before any drawing can stretch the interval.
  private probing=8
  private probe=Infinity
  private probeAfter=10
  private sinceProbe=0

  private clear(){
    this.sum=this.count=this.longest=this.late=this.early=this.gpuCount=this.cpuCount=0
    this.shortest=Infinity
  }
  // Start a fresh sample. Keep what is known about the display and the
  // chosen cadence: a hatch crossing or a pause is not a new device.
  reset(){
    this.clear()
    this.steady=this.strained=this.relaxed=this.marginal=0
  }
  // The window, the preset or the resolution changed.
  restart(){
    this.reset()
    this.recoverAfter=4
    this.hold=9
    this.raised=-Infinity
    this.ceiling=Infinity
    this.heldUntil=-Infinity
    this.known.clear()
    this.eased=0
    this.retry=3
    this.sinceSlower=0
    this.strikes=this.peak=this.history=this.failed=0
    this.trial=-Infinity
  }

  /** The scale each place was last brought down to, where one was. */
  remembered(){
    const places:Record<string,number>={}
    const all=new Map(this.known).set(this.place,{ceiling:this.ceiling,hold:this.hold,strikes:this.strikes})
    for(const [place,{ceiling}] of all)if(place&&Number.isFinite(ceiling))places[place]=ceiling
    return places
  }
  /** Begin with what an earlier visit learned. A place already seen in
   * this one keeps what it has shown since. */
  recall(places:Record<string,number>){
    for(const [place,ceiling] of Object.entries(places))
      if(place!==this.place&&!this.known.has(place)&&ceiling>0)this.known.set(place,{ceiling,hold:9,strikes:0})
  }

  // At 30 fps a device can downclock enough that its GPU timer still
  // looks busy in an easier room. Test the otherwise unused refresh.
  get checkCompletion(){return this.cadence>1&&this.cadence*this.refresh>.02&&!this.probing}

  /** Call on every animation tick, in milliseconds. False skips the frame
   * so that those which are drawn arrive at an even interval. */
  gate(now:number,finished=false){
    this.gated=true
    const raw=now-this.lastTick
    this.lastTick=now
    const valid=raw>2&&raw<100
    if(this.probing>0){
      // Nothing is drawn during a probe, so callbacks arrive at the
      // display's own rate even when every drawn frame runs long.
      if(valid)this.probe=Math.min(this.probe,raw)
      if(--this.probing>0)return false
      if(this.probe<Infinity){
        const found=this.probe*.001
        // Finding the same slow display again makes the next check rarer.
        this.probeAfter=Math.abs(found-this.refresh)<.0004?Math.min(300,this.probeAfter*2):10
        this.adopt(found)
      }
      this.sinceProbe=0
      this.ticks.length=0
      return false
    }
    if(valid){
      // An overrun only ever lengthens an interval. Trust a shorter one
      // once it has appeared a few times, never a single stray timestamp.
      const ticks=this.ticks
      ticks.push(raw)
      if(ticks.length>90)ticks.shift()
      if(ticks.length>=12&&(!this.refresh||raw*.001<this.refresh-.0004)){
        let a=Infinity,b=Infinity,c=Infinity
        for(const t of ticks){
          if(t<a){c=b;b=a;a=t}
          else if(t<b){c=b;b=t}
          else if(t<c)c=t
        }
        if(!this.refresh||c*.001<this.refresh-.0004)this.adopt(c*.001)
      }
    }else this.ticks.length=0
    const gap=now-this.lastFrame
    if(this.cadence>1&&this.refresh&&gap<(this.cadence-.5)*this.refresh*1000){
      // A late animation callback can make an overrun look ready.
      if(finished&&gap>this.refresh*750&&gap<this.refresh*1250)this.early++
      return false
    }
    this.lastFrame=now
    return true
  }
  // Draw on fewer refreshes. Each time the full rate of a fast display has
  // to be given up in this place, wait twice as long before trying it again.
  private slower(){
    if(this.cadence>=this.slowestCadence)return
    // A machine that cannot hold the faster rate anywhere is asked less
    // and less often, in new places too.
    this.failed=this.clock-this.trial<6?Math.min(5,this.failed+1):0
    if(this.cadence===1){
      this.strikes=Math.min(5,this.strikes+1)
      this.retry=Math.min(300,12*2**this.strikes)
    }else this.retry=this.sinceSlower<6?Math.min(120,this.retry*2):12
    this.strained=this.relaxed=this.history=0
    this.sinceSlower=0
    this.cadence++
    this.steady=0
  }
  private adopt(interval:number){
    // With the resolution left to this class, begin a fast display at its
    // even half rate. Beginning at the full rate showed uneven motion as
    // soon as the view first moved, on all but the fastest hardware. A
    // view that seems to have room is tried at the full rate in about
    // three seconds, once the first images have finished arriving.
    if(!this.refresh&&this.gated&&this.adaptive&&interval<.012&&this.cadence===1){
      this.cadence=2
      this.sinceSlower=0
      this.retry=1
    }
    this.refresh=interval
    this.cadence=Math.min(this.cadence,this.slowestCadence)
  }
  private get slowestCadence(){return this.refresh?Math.max(1,Math.floor(slowest/this.refresh)):1}

  // Hunting for the largest size that holds costs a burst of late frames
  // at every failed attempt. Treat the size just given up as the ceiling
  // for a while, and for twice as long each time it fails again soon.
  private lower(scale:number,next:number,timed:boolean){
    if(next>=scale-.015)return
    // With GPU readings, a view that turns out to have room is raised at
    // once, so the ordinary wait can be long. A room costs very different
    // amounts in different directions, and climbing back every few seconds
    // only to fail on the next look down its length is worse than staying
    // a little lower. Without readings, waiting is the only way back up.
    const base=timed?30:9
    // Several steps down in a row are one descent, not repeated failures.
    this.hold=this.clock-this.raised<8?Math.min(160,Math.max(base,this.hold*2)):this.clock-this.raised<90?Math.max(base,this.hold):base
    this.ceiling=next
    this.heldUntil=this.clock+this.hold
    this.recoverAfter=9
    return next
  }
  private percentile(values:Float32Array,count:number,p:number){
    const sorted=values.subarray(0,count).sort()
    return sorted[Math.min(count-1,Math.floor(p*count))]
  }

  /** Return a new scale only when the drawing buffer needs resizing.
   * `gpu` and `cpu` are milliseconds spent on an earlier frame. Leave
   * `limit` equal to `scale` for a fixed resolution. */
  sample(dt:number,scale:number,limit:number,sceneBytes=0,gpu?:number,cpu?:number,place=''){
    // What one room could not hold says nothing about the next, and a
    // room visited before should not be learned again by dropping frames.
    if(place!==this.place){
      this.known.set(this.place,{ceiling:this.ceiling,hold:this.hold,strikes:this.strikes})
      this.place=place
      const known=this.known.get(place)
      this.ceiling=known?.ceiling??Infinity
      this.hold=known?.hold??9
      this.strikes=known?.strikes??0
      this.peak=this.history=this.strained=this.relaxed=0
      this.trial=-Infinity
      // A place that has never had to give up the faster rate is another
      // view altogether. Try it there after a few seconds, not a dozen.
      if(this.cadence>1)this.retry=this.strikes?Math.min(300,12*2**this.strikes):Math.min(60,3*2**this.failed)
      this.heldUntil=known?this.clock+Math.max(30,this.hold):-Infinity
      this.clear()
      this.steady=this.marginal=this.eased=0
      // Arrive at the size this place is known to hold.
      if(this.adaptive&&scale>this.ceiling+.015)return Math.max(Math.min(floor,limit),this.ceiling)
    }
    // A single arrival can install several meshes and compile their
    // programs on successive frames. Start a fresh sample at each
    // installation, without suspending adaptation during downloads. What
    // earlier samples showed still stands: a room that streams a fitting
    // every second would otherwise never count two good ones in a row.
    if(sceneBytes!==this.sceneBytes){
      this.sceneBytes=sceneBytes
      this.clear()
      return
    }
    if(!(dt>0&&dt<.5)){this.reset();return}
    this.sum+=dt
    this.count++
    this.shortest=Math.min(this.shortest,dt)
    this.longest=Math.max(this.longest,dt)
    const interval=this.cadence*(this.refresh||Math.min(this.shortest,...this.recent))
    const tardy=dt>interval+.5*(this.refresh||interval)
    if(tardy)this.late++
    // A frame several refreshes long is a stall, not a view that is too
    // slow for this rate. Those are left to the longer sample below.
    this.history=this.history<<1|(tardy&&dt<3.5*this.refresh?1:0)
    // At every refresh of a fast display, a view that starts to move can
    // begin missing many of them at once. Waiting two samples to be sure
    // would show two seconds of uneven motion. A quarter of the last 32
    // frames is certain enough, and takes a third of a second.
    if(this.cadence===1&&this.refresh&&this.refresh<.012&&this.count>=32&&bits(this.history)>=8){
      this.slower()
      this.clear()
      return
    }
    if(gpu!==undefined&&gpu>0&&this.gpuCount<this.gpu.length)this.gpu[this.gpuCount++]=gpu
    if(cpu!==undefined&&this.cpuCount<this.cpu.length)this.cpu[this.cpuCount++]=cpu
    if(this.sum-this.longest<.9||this.count<12)return
    const elapsed=this.sum-this.longest
    const mean=elapsed/(this.count-1)
    const late=this.late/this.count
    const early=this.early/this.count
    const timed=this.gpuCount>=Math.max(6,this.count/3)
    const load=timed?this.percentile(this.gpu,this.gpuCount,.5)*.001:0
    const work=this.cpuCount>=6?this.percentile(this.cpu,this.cpuCount,.8)*.001:0
    this.clock+=this.sum
    this.sinceSlower+=this.sum
    this.peak=Math.max(this.peak*.98,load)
    // Without gate(), infer the refresh from the frames themselves.
    this.sinceProbe+=this.sum
    const uniform=mean-this.shortest<.0009
    if(!this.gated){
      this.recent.push(this.shortest)
      if(this.recent.length>8)this.recent.shift()
      this.adopt(Math.min(...this.recent))
    }
    this.clear()
    const refresh=this.refresh,target=this.cadence*refresh
    if(!refresh)return
    // Every frame one step late looks the same as a slower display: a
    // laptop that switched to a power-saving rate, or a window moved to
    // another screen. So does a display that has only ever been seen
    // through long frames. Look at the display itself before deciding.
    if(this.gated&&(uniform&&late>.9||refresh>.0185)&&this.sinceProbe>this.probeAfter){
      this.probing=6
      this.probe=Infinity
      return
    }
    const adaptive=this.adaptive
    const least=Math.min(floor,limit)

    // A fast display rarely fits a detailed view in a single refresh.
    // Use every refresh only while that costs no resolution: an even half
    // rate at full detail looks better than a soft, uneven full rate.
    const bonus=this.cadence===1&&refresh<.012
    const next=this.cadence+1
    // Halving sixty frames a second is a real loss. Halving 120 is not,
    // so there even a few late frames each second are reason enough.
    const strained=late>(next*refresh>.026?.45:bonus?.05:.15)
    // Sixty frames a second that were only being tried, from thirty, are
    // given up at the first sample that shows they do not fit, whatever
    // the resolution. A fast display has its own quicker test above.
    const tried=next*refresh>.026&&this.clock-this.trial<6
    if(strained&&this.cadence<this.slowestCadence&&(tried||!adaptive||bonus||scale<=least+.015||timed&&load<settle*target)){
      // Two windows in a row: one burst of uploads is not a slow scene.
      // Thirty frames a second is a last resort, so that takes four.
      if(++this.strained>=(tried?1:next*refresh>.026?4:2))this.slower()
      return
    }
    this.strained=0
    if(this.cadence>1){
      const faster=(this.cadence-1)*refresh
      // A small reading proves the frame fits the shorter interval. A
      // larger one proves nothing, so try the faster rate now and then.
      const proven=timed&&load<.42*faster
      // Drawing half as often, a GPU slows its clock and the same view
      // reads twice as long: 7 ms at sixty frames a second became 17 ms
      // at thirty. Only a reading beyond that rules the faster rate out.
      // With the resolution left to this class the limit stays low: the
      // size has grown to fill the slower interval, and would not fit.
      // Below fifty frames a second no reading is trusted at all. Staying
      // there with the GPU idle, at the lowest resolution, is far worse
      // than a second of uneven frames now and then: a burst of work from
      // another program once left a view at thirty for half a minute.
      const heavy=target>.02?Infinity:(this.adaptive?.75:1.5)*faster
      const room=late<.02&&work<.5*faster&&(proven||this.sinceSlower>this.retry&&(!timed||this.peak<heavy))
      // Actual completion by the skipped refresh is stronger evidence
      // than an estimate based on the timer. Keep the resolution and
      // try the faster cadence promptly, backing off on repeat failures.
      const ready=early>=.87&&late<.05&&work<.5*faster&&this.sinceSlower>.8*2**this.strikes
      if(room||ready){
        if(ready||++this.relaxed>=2&&this.sinceSlower>Math.min(this.retry,3)){
          this.relaxed=this.strained=0
          this.sinceSlower=0
          this.trial=proven&&!ready?-Infinity:this.clock
          this.cadence--
          this.steady=0
          // At thirty frames a second the size has grown to fill the longer
          // interval, and at that size sixty cannot hold: the trial failed
          // every time, and the view stayed at thirty with the GPU half
          // idle. Begin the faster rate with the pixels its interval pays
          // for. What fits beyond that is earned back in the usual way.
          if(adaptive&&!proven&&!ready&&target>.02){
            const fit=Math.max(least,Math.round(scale*Math.sqrt(faster/target)*100)/100)
            if(fit<scale-.015)return fit
          }
          return
        }
      }else this.relaxed=0
    }

    if(!adaptive)return
    const share=timed?load/target:undefined
    // Late frames with an idle GPU come from this thread. Fewer pixels
    // would not bring them back. The time spent in this thread's own
    // frame says nothing here: it also grows while waiting on a busy GPU.
    const ours=share!==undefined&&share<idle
    if(mean>1.128*target){
      this.steady=this.marginal=0
      if(ours)return
      // Pixel cost is quadratic in scale. Bound the change so a slow turn
      // doesn't immediately take the view all the way to the floor.
      const factor=Math.max(.82,Math.min(.94,Math.sqrt(target/mean)))
      return this.lower(scale,Math.max(least,Math.round(scale*factor*100)/100),timed)
    }
    if(late>.04){
      // A few late frames every second are still visible. A GPU that is
      // clearly at its limit gives up a little resolution at once. One
      // that may only be near it does so after a second look and twice at
      // most: a cost that persists at every size is not a matter of pixels.
      this.steady=0
      if(share===undefined||share<settle||ours)return
      if(share<busy){
        if(this.eased>=2||++this.marginal<2)return
        this.eased++
      }
      this.marginal=0
      return this.lower(scale,Math.max(least,Math.round(scale*.94*100)/100),timed)
    }
    this.marginal=0
    if(mean>1.038*target){this.steady=0;return}
    this.eased=0
    if(scale>=limit)return
    this.steady+=elapsed
    // Presentation intervals cannot show spare capacity, and a GPU that
    // slows its clock under a light load reports longer frames than it
    // needs. Climb quickly only on a clearly small reading. Otherwise
    // step up after a steady spell and see whether it holds.
    const ample=share!==undefined&&share<.3,light=share!==undefined&&share<idle
    if(share!==undefined&&share>busy)return
    if(this.steady<(ample?0:light?1.5:this.recoverAfter))return
    let higher=ample?scale*1.2:light?scale*1.1:scale+.08
    // Stay below a size that recently could not be held, unless the GPU
    // now clearly has room: the view has changed.
    if(this.clock<this.heldUntil&&!light)higher=Math.min(higher,this.ceiling)
    higher=Math.min(limit,higher)
    if(higher<scale+.015)return
    this.steady=0
    this.recoverAfter=2.7
    this.raised=this.clock
    const raised=higher>=limit-.015?limit:Math.round(higher*100)/100
    // A size above the old ceiling becomes the new one only by holding.
    if(raised>this.ceiling)this.ceiling=Infinity
    return raised
  }
}
