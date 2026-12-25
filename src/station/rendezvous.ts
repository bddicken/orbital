import {
  CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,
  type WebGLRenderer,type Vector3,
} from 'three'
import type {OrbitFrame} from '../orbit'
import type {LabFeed} from './lab-feed'

// The TORU screens share a synthetic approach / back-out exercise. The
// station ephemeris only describes the ISS. It cannot provide relative
// measurements for a visiting vehicle. Distances are m and time is s.
const period=288,rate=2*Math.PI/period
export function exercise(ms:number){
  const t=(ms*.001%period)*rate
  const c=Math.cos(t),s=Math.sin(t)
  const depth=11.6+8.8*c,axial=-8.8*rate*s
  const u=.42*Math.sin(2*t+.32),v=.33*Math.cos(3*t-.4)
  const du=.84*rate*Math.cos(2*t+.32),dv=-.99*rate*Math.sin(3*t-.4)
  // The range finder reads slant range, whereas perspective and the
  // two miss angles use axial distance.
  const range=Math.hypot(depth,u,v)
  return {depth,u,v,du,dv,range,rangeRate:(depth*axial+u*du+v*dv)/range,
    yaw:Math.atan2(u,depth),pitch:Math.atan2(v,depth),roll:.038*Math.sin(2*t+.4)}
}
type Readings=ReturnType<typeof exercise>
type Context=CanvasRenderingContext2D
const degrees=180/Math.PI
const white='#d3d9dd'
const font='bold 21px monospace'
const number=(x:number,n=2)=>x.toFixed(n).replace('.',',')
const signed=(x:number,n=2)=>(x<0?'−':'+')+number(Math.abs(x),n)

// Monochrome camera in a ground trainer. Project a disk, stand-off
// cross and mounting plate separately. The cross moves against the
// disk at oblique angles, as it would on an optical alignment target.
function target(g:Context,q:Readings){
  const f=1590
  const p=(x:number,y:number,z=0)=>{
    const scale=f/(q.depth-z)
    return [(q.u+x)*scale,(y-q.v)*scale] as const
  }
  function plate(x:number,y:number,w:number,h:number,z:number,tint:string){
    const [a,b]=p(x,y,z),s=f/(q.depth-z)
    g.fillStyle=tint;g.fillRect(a-w*s/2,b-h*s/2,w*s,h*s)
  }
  function disc(x:number,y:number,z:number,r:number,tint:string){
    const [a,b]=p(x,y,z)
    g.fillStyle=tint;g.beginPath();g.arc(a,b,r*f/(q.depth-z),0,Math.PI*2);g.fill()
  }
  g.save()
  g.translate(288,216)
  g.rotate(q.roll)
  for(const side of [-1,1]){
    plate(side*.225,.319,.034,.654,-.048,'#484a4b')
    plate(side*.223,.319,.021,.654,-.044,'#6f7478')
    for(const y of [.065,.342,.53])disc(side*.226,y,-.031,.013,'#2e3339')
  }
  plate(0,.024,.621,.625,-.023,'#292f36')
  plate(0,0,.614,.619,-.002,'#7f858b')
  plate(0,0,.594,.59,.001,'#959b9f')
  disc(0,0,.007,.258,'#31383d')
  disc(0,0,.01,.238,'#aeb7be')
  disc(0,0,.012,.178,'#42484e')
  disc(0,0,.014,.153,'#a0abb0')
  for(const i of [-1,1]){
    for(const j of [-1,1])disc(i*.265,j*.265,.008,.011,'#565b62')
    plate(.187*i,0,.191,.019,.016,'#303338')
    plate(0,.187*i,.019,.191,.016,'#303338')
  }
  disc(0,0,.017,.059,'#272e33')
  disc(0,0,.021,.044,'#8b9399')
  const a=p(0,0,.021),b=p(0,0,.236)
  g.lineWidth=.017*f/q.depth;g.strokeStyle='#191d21'
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
  plate(0,0,.343,.016,.233,'#161c22');plate(0,0,.016,.343,.233,'#161c22')
  plate(0,0,.338,.005,.236,'#d1d6db');plate(0,0,.005,.338,.236,'#d1d6db')
  disc(0,0,.238,.018,'#e1e9ed')
  g.restore()
}

function reticle(g:Context){
  g.fillStyle=white
  for(const s of [-1,1]){
    for(let i=0;i<24;i++){
      const x=23+11*i
      g.fillRect(288+s*x,215,5,2)
      if(i<16)g.fillRect(287,216+s*x,2,5)
      if(i%4===2){
        g.fillRect(288+s*x,210,2,12)
        if(i<14)g.fillRect(282,216+s*x,12,2)
      }
    }
  }
  g.fillRect(281,215,14,2);g.fillRect(287,209,2,14)
}

function rows(g:Context,x:number,y:number,items:string[],right=false){
  g.textAlign=right?'right':'left'
  g.fillStyle=white
  g.shadowColor='rgba(0,0,0,.9)';g.shadowBlur=2
  for(const [k,line] of items.entries())if(line)g.fillText(line,x,y+24*k)
  g.shadowBlur=0
}
function frame(g:Context,orbit:OrbitFrame,training:boolean,wide:boolean){
  const q=exercise(orbit.when)
  const utc=new Date(orbit.when).toISOString().slice(11,19)
  g.fillStyle='#191f29';g.fillRect(0,0,576,432)
  g.font=font
  if(training){
    if(!wide)target(g,q)
    reticle(g)
    rows(g,15,32,['Ф44 СБЛИЖЕНИЕ','ТРЕНАЖЁР','  Б1','ДУС 12  1'])
    rows(g,561,32,['Т='+utc,'СМ    ТОРУ','γ '+signed(q.roll*degrees)+'°',
      'ψ '+signed(q.yaw*degrees)+'°','ϑ '+signed(q.pitch*degrees)+'°'],true)
    rows(g,16,376,['ρ    '+number(q.range,3)+' м','ρ′   '+signed(q.rangeRate,3)+' м/с'])
    rows(g,561,302,['ΔY   '+signed(q.u,3),'ΔZ   '+signed(q.v,3),'',
      'ΔVy  '+signed(q.du,3),'ΔVz  '+signed(q.dv,3)],true)
    if(wide){
      rows(g,15,151,['БЛОК  1','ТЕСТ   ВКЛ'])
      rows(g,15,279,['КАНАЛ  2','КОНТРОЛЬ'])
      rows(g,561,177,['КУРС  1'],true)
    }
  }else{
    const date=new Date(orbit.when)
    rows(g,15,32,['МКС   ОРБИТА','СМ    ЗВЕЗДА'])
    rows(g,561,32,['Т='+utc,date.toISOString().slice(0,10)],true)
    const items=[
      ['ШИРОТА',signed(orbit.lat,3)+'°'],['ДОЛГОТА',signed(orbit.lon,3)+'°'],
      ['ВЫСОТА',number(orbit.km)+' КМ'],['СКОРОСТЬ',number(orbit.speed,4)+' КМ/С'],
      ['ПЕРИОД',number(orbit.period/60000)+' МИН'],['СОЛНЦЕ',number(100*orbit.illumination,1)+' %'],
    ]
    for(const [i,[title,value]] of items.entries()){
      rows(g,34,113+i*42,[title])
      rows(g,542,113+i*42,[value],true)
    }
    g.fillStyle='#727e85';g.fillRect(14,78,548,2);g.fillRect(14,352,548,2)
    rows(g,16,389,['UTC     /     '+orbit.source.toUpperCase()])
  }
  // Very shallow raster modulation. Mip filtering integrates the lines
  // when the instrument is seen from across the module.
  g.fillStyle='rgba(4,8,12,.116)'
  for(let i=1;i<432;i+=2)g.fillRect(0,i,576,1)
}

export class Rendezvous implements LabFeed{
  // Select fallback fonts for Cyrillic and Greek during cabin setup.
  // Doing this in the first fillText can stall a turn into Zvezda.
  static prepareFont(){
    const ctx=document.createElement('canvas').getContext('2d')
    if(!ctx)return
    ctx.font=font
    ctx.measureText('МКС 12′ ρ γ ψ ϑ° Δ −')
  }
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  private readonly ctx:Context
  private readonly image:CanvasTexture
  private training=true
  private previous=-Infinity
  private lastSample=NaN
  private source=''
  constructor(private wide:boolean){
    const canvas=document.createElement('canvas')
    canvas.width=576;canvas.height=432
    this.ctx=canvas.getContext('2d',{alpha:false})!
    this.image=new CanvasTexture(canvas)
    this.image.colorSpace=SRGBColorSpace
    this.monitor=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:this.image}))
  }
  get label(){return this.training?'Orbit':'Training'}
  next(){
    const page=this.label
    this.training=!this.training
    this.previous=-Infinity
    this.lastSample=NaN
    return page
  }
  update(_renderer:WebGLRenderer,_eye:Vector3,visible:boolean,time:number,now:number,fast:boolean,orbit:OrbitFrame){
    if(!visible||!Number.isFinite(time))return
    const step=this.training?100:1000
    const tick=Math.floor(time/step)
    if(tick===this.lastSample&&orbit.source===this.source)return
    if(now-this.previous<(fast?202:76))return
    this.lastSample=tick
    this.source=orbit.source
    this.previous=now
    frame(this.ctx,orbit,this.training,this.wide)
    this.image.needsUpdate=true
  }
}
