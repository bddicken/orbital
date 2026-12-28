import {CanvasTexture,SRGBColorSpace} from 'three'
import type {Orbit,OrbitFrame} from '../orbit'
import {Track,clock,coords,speed} from '../ui/track'

export const displayNames=['Ground track','Orbit plots','Exterior camera','Lighting']
const green='#7ce8b0',amber='#efc664',white='#d6e1e9',blue='#73bfd4'
type Context=CanvasRenderingContext2D
const line=(c:Context,x1:number,y1:number,x2:number,y2:number,color:string)=>{
  c.strokeStyle=color;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
}
function type(c:Context,text:string,x:number,y:number,size=14,tint=white){
  c.font='bold '+size+'px "IBM Plex Mono", monospace'
  c.fillStyle=tint
  c.fillText(text,x,y)
}
function base(c:Context,channel:number,f:OrbitFrame){
  c.fillStyle='#080f18'
  c.fillRect(0,0,512,320)
  c.fillStyle='#30445e'
  c.fillRect(0,0,512,26)
  type(c,['ISS   /   GROUND TRACK','GN&C   /   ORBIT HISTORY','VIDEO   /   EXTERNAL','LVLH   /   LIGHTING'][channel],11,19,16,'#f0f1f8')
  type(c,clock(f.when)+' UTC',382,19,15,green)
  c.fillStyle='#1e3041'
  c.fillRect(0,295,512,25)
  type(c,['TRACK 01','GN&C 02','CAM 03','LVLH 04'][channel],12,313,13,blue)
  type(c,f.km.toFixed(1)+' km',133,313,13)
  type(c,speed(f)+' km/h',243,313,13)
  type(c,f.illumination>.5?'IN SUN':'ECLIPSE',420,313,13,f.illumination>.5?amber:blue)
}
function circular(c:Context,x:number,y:number,r:number,tint:string,solid=false){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2)
  if(solid){c.fillStyle=tint;c.fill()}
  else{c.strokeStyle=tint;c.stroke()}
}
function attitude(c:Context,f:OrbitFrame){
  const x=149,y=160
  circular(c,x,y,114,'#101f2d',true)
  c.lineWidth=1
  for(const r of [30,60,90,114])circular(c,x,y,r,'#325365')
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    line(c,x,y,x+Math.sin(a)*114,y+Math.cos(a)*114,'#385267')
  }
  type(c,'FWD',x-12,42,12)
  type(c,'AFT',x-12,287,12)
  type(c,'P',17,y+4,14)
  type(c,'S',271,y+4,14)
  for(const s of [-1,1]){
    c.fillStyle='#628da7'
    for(let k=0;k<2;k++){
      const a=x+s*(34+15*k)
      c.fillRect(a-5,y-24,10,47)
      c.fillStyle='#4b7992'
    }
  }
  c.fillStyle='#c4d2d5'
  c.fillRect(x-52,y-2,104,4)
  c.fillRect(x-4,y-19,8,56)
  c.fillRect(x-19,y-16,38,6)
  for(const [i,body] of [f.sun,f.moon].entries()){
    const q=x+body.z*103,t=y-body.x*103
    const hue=i?blue:amber
    c.lineWidth=1.7
    line(c,x,y,q,t,hue)
    circular(c,q,t,6,hue,body.y>=0)
    const oy=i*127
    type(c,i?'MOON':'SUN',303,57+oy,16,hue)
    for(const [k,v] of body.toArray().entries()){
      const h=83+oy+21*k
      type(c,['FWD','ZEN','STBD'][k],303,h,13,'#a3bccd')
      type(c,(v<0?'−':'+')+Math.abs(v).toFixed(5),381,h,15,green)
    }
  }
  line(c,301,154,487,154,'#455565')
}

type Sample={time:number;lat:number;radius:number}
export class FlightDisplays {
  readonly texture:CanvasTexture
  private surface=document.createElement('canvas')
  private world=document.createElement('canvas')
  private ctx:Context
  private lastTime=-Infinity
  private lastPaint=-Infinity
  private revision=-1
  private series:Sample[]=[]
  constructor(private orbit:Orbit,private track:Track){
    this.surface.width=1024;this.surface.height=640
    this.world.width=720;this.world.height=360
    this.ctx=this.surface.getContext('2d')!
    const tex=this.texture=new CanvasTexture(this.surface)
    tex.flipY=false
    tex.colorSpace=SRGBColorSpace
    tex.anisotropy=4
  }
  private plots(c:Context,f:OrbitFrame){
    const last=Math.floor(f.when/30000)*30000
    const n=Math.ceil(f.period/30000)
    if(this.series.at(-1)?.time!==last||this.revision!==this.orbit.revision){
      this.revision=this.orbit.revision
      const old=this.series
      this.series=Array.from({length:n+1},(_,i)=>{
        const time=last-(n-i)*30000
        const reuse=old.find(s=>s.time===time)
        if(reuse)return reuse
        const {r}=this.orbit.state(time)
        const radius=r.length()
        return {time,radius,lat:Math.asin(r.z/radius)*180/Math.PI}
      })
    }
    for(const [index,color] of [green,amber].entries()){
      const y=58+124*index
      const low=index?Math.floor(Math.min(...this.series.map(s=>s.radius)))-1:-60
      const high=index?Math.ceil(Math.max(...this.series.map(s=>s.radius)))+1:60
      type(c,index?'GEOCENTRIC RADIUS (km)':'GEOCENTRIC LATITUDE (°)',15,y-9,13,white)
      type(c,index?f.position.length().toFixed(2):(Math.asin(f.position.z/f.position.length())*180/Math.PI).toFixed(2),415,y-9,15,color)
      c.lineWidth=1
      for(let j=0;j<=4;j++)line(c,54,y+j*23,495,y+j*23,'#274054')
      for(let j=0;j<=12;j++)line(c,54+j*36.75,y,54+j*36.75,y+92,'#274054')
      type(c,''+high,13,y+6,13)
      type(c,''+low,13,y+91,13)
      c.strokeStyle=color;c.lineWidth=2.2;c.beginPath()
      for(const [i,sample] of this.series.entries()){
        const value=index?sample.radius:sample.lat
        c.lineTo(54+441*i/n,y+92*(high-value)/(high-low))
      }
      c.stroke()
    }
    type(c,'−1 REV',55,289,11,blue);type(c,'NOW',469,289,11,blue)
  }
  update(f:OrbitFrame,now:number){
    if(Math.abs(f.when-this.lastTime)<750||now-this.lastPaint<255)return
    this.lastTime=f.when;this.lastPaint=now
    const c=this.ctx
    for(let i=0;i<4;i++){
      c.save()
      c.translate(i%2*512,(i>>1)*320)
      base(c,i,f)
      if(i===0){
        this.track.draw(this.world,f,'monitor')
        c.drawImage(this.world,12,31,488,237)
        type(c,coords(f,3),14,288,15,green)
        type(c,f.source.toUpperCase(),394,288,15,white)
      }else if(i===1)this.plots(c,f)
      else if(i===3)attitude(c,f)
      c.restore()
    }
    this.texture.needsUpdate=true
  }
}
