import {MathUtils} from 'three'
import {nx,ny} from './source'

// GFS describes convective clouds. We simulate the flashes within them.
// Use the OTD global mean as a sampling budget. Individual times and
// locations within the forecast columns are illustrative.
const frequency=44,interval=1000/frequency
const maximumDuration=530
export const flashLimit=1+Math.ceil(maximumDuration/interval)
const nearby=Math.ceil(1100/interval)
const smooth=MathUtils.smoothstep

export type Flash={
  lat:number;lon:number;top:number;size:number;start:number;duration:number;power:number;east:number;north:number
}

// Weight by area, convective cover and vertical extent, with a
// preference for storms over land. Avoid storing empty grid cells.
export class Storms {
  private cells:number[]=[]
  private weights:number[]=[]
  private total=0
  private row=0
  constructor(private data:ArrayLike<number>,private land:(lat:number,lon:number)=>boolean){}

  // Scan a new forecast in strips during flight. Wait for the whole
  // distribution before sampling so loading order cannot bias it.
  index(rows=ny){
    const {data,land}=this
    if(data.length!==nx*ny*4)return false
    const end=Math.min(ny,this.row+rows)
    for(;this.row<end;this.row++){
      const row=this.row
      const lat=90-(row+.5)/4
      const area=Math.cos(lat*Math.PI/180)
      for(let col=0;col<nx;col++){
        const i=4*(row*nx+col),r=data[i]
        if(r<93)continue
        // Top and base are pressure altitudes in km, premultiplied
        // by the square root of convective cloud cover.
        const top=20*data[i+1]/r,base=8*data[i+2]/r,limit=20*data[i+3]/255
        const depth=smooth(top-base,6,13)*smooth(top,7.5,13)
        const reach=smooth(top/Math.max(limit,6),.53,.93)
        if(!depth||!reach)continue
        const weight=area*(r/255)**3*depth*reach
        this.total+=weight*(land(lat,(col+.5)/4-180)?10:1)
        this.cells.push(i)
        this.weights.push(this.total)
      }
    }
    return this.row===ny
  }

  get count(){return this.cells.length}

  // Each slot has its own seed. Seeking the clock or visiting the same
  // storm through another window must yield precisely the same flash.
  private sample(slot:number):Flash{
    let seed=Math.imul(slot,0x9e3779b1)
    seed^=seed>>>16
    const random=()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    const target=random()*this.total
    let a=0,b=this.cells.length-1
    while(a<b){
      const m=(a+b)>>>1
      if(this.weights[m]>target)b=m
      else a=m+1
    }
    const i=this.cells[a],cell=i/4
    const lon=(cell%nx+.16+.68*random())/4-180,lat=90-(Math.floor(cell/nx)+.16+.68*random())/4
    const azimuth=random()*Math.PI*2,reach=.28+random()*.95
    return {east:Math.cos(azimuth)*reach,north:Math.sin(azimuth)*reach,
      lat,lon,top:20*this.data[i+1]/this.data[i],size:6+9*random(),
      start:(slot+random())*interval,duration:maximumDuration-187*random(),power:.34+.66*random()**2}
  }

  private last=-Infinity
  private recent:Flash[]=[]
  private active:Flash[]=[]
  at(when:number):readonly Flash[]{
    if(this.row!==ny||!this.cells.length)return this.active
    const last=Math.floor(when/interval),first=last-flashLimit-nearby+1
    if(this.last===last)return this.active
    if(this.last<first||this.last>last){
      this.recent.length=0
      this.last=first-1
    }
    this.recent.splice(0,last-this.last)
    for(let i=this.last+1;i<=last;i++)this.recent.push(this.sample(i))
    this.last=last
    // Keep a crowded storm from strobing. Use the unfiltered history
    // so jumping to an instant gives the same result as flying to it.
    this.active.length=0
    next:for(let i=nearby;i<this.recent.length;i++){
      const f=this.recent[i],cos=Math.cos(f.lat*Math.PI/180)
      for(let j=i-nearby;j<i;j++){
        const p=this.recent[j],dy=p.lat-f.lat
        if(Math.abs(dy)>.85)continue
        const d=Math.abs(p.lon-f.lon),dx=Math.min(d,360-d)*cos
        if(dx*dx+dy*dy<.85**2)continue next
      }
      this.active.push(f)
    }
    return this.active
  }
}

export function pulse(flash:Flash,when:number){
  const t=(when-flash.start)/flash.duration
  return flash.power*smooth(t,0,.22)*(1-smooth(t,.22,1))
}
