import {MathUtils} from 'three'
import type {Orbit,OrbitFrame} from '../orbit'
import type {Geography} from './geography'

type Position={lat:number;lon:number}
const xPos=(p:Position)=>.5+p.lon/360
const yPos=(p:Position)=>.5-p.lat/180
const geo=(value:number,a:string,b:string,precision:number)=>Math.abs(value).toFixed(precision)+'° '+(value<0?b:a)
export const coords=(p:Position,precision=2)=>geo(p.lat,'N','S',precision)+'   '+geo(p.lon,'E','W',precision)
export const speed=(frame:OrbitFrame)=>Math.round(frame.speed*3600).toLocaleString('en-US')
export const clock=(ms:number)=>new Date(ms).toISOString().slice(11,19)
export const date=(ms:number)=>new Date(ms).toLocaleString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'})
export const label=(ms:number)=>date(ms)+' · '+clock(ms)+' UTC'

// The cabin's flight display keeps its night palette independently of the HUD.
const maps={
  mini:{land:'#dedede',sea:'transparent',lines:'transparent',grid:'',
    past:'#fffb',future:'#fff',marker:[[8,'#fff4'],[4.55,'#111'],[3.22,'#fff']]},
  panel:{land:'#bdbdbd',sea:'#f0f0f0',lines:'#929292',grid:'#00000018',
    past:'#000b',future:'#181818',marker:[[8,'#0003'],[4.55,'#fff'],[3.22,'#111']]},
  monitor:{land:'#526e88',sea:'#0c2033',lines:'#314d64',grid:'#b0d7ec26',
    past:'#d5e7faae',future:'#99f4f0',marker:[[8,'#79eef752'],[4.55,'#081825'],[3.22,'#a2fff6'],[1.58,'#ffffff']]},
} as const
type MapView=keyof typeof maps

// Maps use the same evolving Earth-fixed frame as the rendered globe. Cache
// propagation samples to keep a moving ground track cheap while time advances.
export class Track {
  private points=new Map<number,Position>()
  private bases=new Map<MapView,HTMLCanvasElement>()
  private revision=-1
  private shade=document.createElement('canvas')
  private sunTime=-Infinity
  constructor(private orbit:Orbit,private geography:Geography){}
  private sample(ms:number){
    if(!this.points.has(ms))this.points.set(ms,this.orbit.ground(ms))
    return this.points.get(ms)!
  }
  private base(view:MapView) {
    if(!this.bases.has(view)) {
      const {land,sea,lines,grid}=maps[view]
      const w=view==='mini'?560:1700
      const canvas=document.createElement('canvas')
      canvas.width=w
      canvas.height=w/2
      const ctx=canvas.getContext('2d')!
      this.geography.paint(ctx,w,w/2,land,sea,lines)
      if(grid){
        ctx.strokeStyle=grid
        ctx.lineWidth=1.25
        ctx.beginPath()
        for(let i=1;i<12;i++){
          ctx.moveTo(w*i/12,0);ctx.lineTo(w*i/12,w/2)
          if(i<6){
            ctx.moveTo(0,w*i/12);ctx.lineTo(w,w*i/12)
          }
        }
        ctx.stroke()
      }
      this.bases.set(view,canvas)
    }
    return this.bases.get(view)!
  }
  private shadow(frame:OrbitFrame){
    if(Math.abs(frame.when-this.sunTime)<48000)return this.shade
    this.sunTime=frame.when
    const w=this.shade.width=480,h=this.shade.height=240
    const ctx=this.shade.getContext('2d')!
    const img=ctx.createImageData(w,h)
    const sun=frame.sun.clone().applyMatrix3(frame.worldToEarth)
    const horiz=Array.from({length:w},(_,i)=>{
      const lon=2*Math.PI*((i+.5)/w-.5)
      return Math.cos(lon)*sun.x+Math.sin(lon)*sun.y
    })
    for(let j=0;j<h;j++){
      const lat=Math.PI*(.5-(j+.5)/h)
      const vertical=Math.sin(lat)*sun.z,horizontal=Math.cos(lat)
      for(let i=0;i<w;i++){
        const dot=horiz[i]*horizontal+vertical
        const idx=4*(j*w+i)
        img.data[idx]=2
        img.data[idx+1]=4
        img.data[idx+2]=14
        img.data[idx+3]=156*(1-MathUtils.smoothstep(dot,-.09,.09))
      }
    }
    ctx.putImageData(img,0,0)
    return this.shade
  }
  draw(canvas:HTMLCanvasElement,frame:OrbitFrame,view:MapView){
    if(this.orbit.revision!==this.revision||this.points.size>1100){
      this.revision=this.orbit.revision
      this.points.clear()
    }
    const w=canvas.width,h=canvas.height
    const large=view!=='mini'
    const {past,future,marker}=maps[view]
    const ctx=canvas.getContext('2d')!
    ctx.save()
    ctx.clearRect(0,0,w,h)
    ctx.globalAlpha=large?1:.69
    ctx.drawImage(this.base(view),0,0,w,h)
    if(view==='panel')ctx.globalAlpha=.46
    if(large)ctx.drawImage(this.shadow(frame),0,0,w,h)
    ctx.globalAlpha=1
    const unit=large?w/835:w/176
    const cx=xPos(frame)*w,cy=yPos(frame)*h
    const step=30_000
    const n=Math.floor(frame.period*.5/step)
    for(const sign of [-1,1]){
      ctx.lineWidth=unit*(large?1.65:1.03)
      ctx.strokeStyle=sign<0?past:future
      if(sign<0)ctx.setLineDash([2*unit,2.45*unit])
      else ctx.setLineDash([])
      let x=cx,y=cy
      ctx.beginPath()
      ctx.moveTo(x,y)
      for(let i=1;i<=n;i++){
        const p=this.sample(Math.floor(frame.when/step)*step+sign*i*step)
        const next=xPos(p)*w,nextY=yPos(p)*h
        if(Math.abs(x-next)>w/2){
          const side=Math.sign(x-next)
          ctx.lineTo(next+side*w,nextY)
          ctx.moveTo(x-side*w,y)
        }
        ctx.lineTo(next,nextY)
        x=next
        y=nextY
      }
      ctx.stroke()
    }
    ctx.setLineDash([])
    for(const x of [cx,cx-w,cx+w]){
      if(x< -15*unit||x>w+15*unit)continue
      const size=large?1.55:1
      for(const [radius,fill] of marker) {
        ctx.fillStyle=fill
        ctx.beginPath()
        ctx.arc(x,cy,unit*radius*size,0,Math.PI*2)
        ctx.fill()
      }
    }
    ctx.restore()
  }
}
