// Short synthesized sounds for things the visitor deliberately touches.
// They play even with the ambience off, at a modest level.
let context:AudioContext|undefined
function output(level:number){
  context??=new AudioContext()
  if(context.state==='suspended')void context.resume()
  const gain=context.createGain()
  gain.gain.value=level
  gain.connect(context.destination)
  return {ctx:context,gain,now:context.currentTime+.02}
}
const quiet=(play:()=>void)=>{try{play()}catch{/* Sound is optional. */}}

/** Two strokes, close together, as for a visiting captain. */
export const ringBell=()=>quiet(()=>{
  const {ctx,gain,now}=output(.17)
  // Partials of a small cast bell: hum, prime, tierce, quint, nominal.
  const partials=[[.5,.34,3.4],[1,.62,2.6],[1.19,.42,2.1],[1.5,.2,1.5],[2,.5,1.7],[2.66,.22,.9],[3.01,.16,.7],[4.1,.1,.45]]
  for(const strike of [0,.42])for(const [ratio,level,decay] of partials){
    const tone=ctx.createOscillator(),env=ctx.createGain()
    tone.frequency.value=1046*ratio*(1+(ratio>1?.0012:0))
    env.gain.setValueAtTime(0,now+strike)
    env.gain.linearRampToValueAtTime(level,now+strike+.004)
    env.gain.exponentialRampToValueAtTime(.0001,now+strike+decay)
    tone.connect(env).connect(gain)
    tone.start(now+strike)
    tone.stop(now+strike+decay+.05)
  }
})

/** Karplus-Strong strings, tuned to one open chord after another. */
const chords=[[82.4,123.5,164.8,207.7,246.9,329.6],[110,164.8,220,277.2,329.6],[98,123.5,146.8,196,246.9,392],[146.8,220,293.7,370]]
let chord=0
export const strumGuitar=()=>quiet(()=>{
  const {ctx,gain,now}=output(.3)
  const notes=chords[chord++%chords.length]
  notes.forEach((frequency,i)=>{
    const rate=ctx.sampleRate,length=Math.floor(rate*2.6)
    const buffer=ctx.createBuffer(1,length,rate),data=buffer.getChannelData(0)
    const period=Math.round(rate/frequency),line=new Float32Array(period)
    let low=0
    for(let k=0;k<period;k++){low+=.55*(Math.random()*2-1-low);line[k]=low}
    for(let k=0,p=0;k<length;k++){
      const next=(p+1)%period
      data[k]=line[p]*Math.min(1,(length-k)/2400)
      line[p]=.4985*(line[p]+line[next])
      p=next
    }
    const source=ctx.createBufferSource(),body=ctx.createBiquadFilter()
    body.type='peaking'
    body.frequency.value=205
    body.gain.value=5
    source.buffer=buffer
    source.connect(body).connect(gain)
    source.start(now+i*.034)
  })
})

/** A soft falling or rising blip for the softer objects. */
export const chirp=(from:number,to:number,seconds=.12,level=.09)=>quiet(()=>{
  const {ctx,gain,now}=output(level)
  const tone=ctx.createOscillator(),env=ctx.createGain()
  tone.type='sine'
  tone.frequency.setValueAtTime(from,now)
  tone.frequency.exponentialRampToValueAtTime(to,now+seconds)
  env.gain.setValueAtTime(0,now)
  env.gain.linearRampToValueAtTime(1,now+.012)
  env.gain.exponentialRampToValueAtTime(.0001,now+seconds)
  tone.connect(env).connect(gain)
  tone.start(now)
  tone.stop(now+seconds+.02)
})
/** Hook-and-loop letting go, then taking hold. */
export const velcro=()=>quiet(()=>{
  const {ctx,gain,now}=output(.075)
  const buffer=ctx.createBuffer(1,ctx.sampleRate*.24,ctx.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const t=i/data.length
    data[i]=(Math.random()*2-1)*(Math.random()<.3+.5*t?1:.12)*Math.sin(Math.PI*t)
  }
  const source=ctx.createBufferSource(),band=ctx.createBiquadFilter()
  band.type='bandpass'
  band.frequency.value=2600
  band.Q.value=.7
  source.buffer=buffer
  source.connect(band).connect(gain)
  source.start(now)
})
