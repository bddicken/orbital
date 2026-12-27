import {MathUtils} from 'three'

// Gagarin Cosmonaut Training Center's 228 mm clear diameter. The flange,
// lever pivot and parked angle are measured against ISS072-E-350829.
// Front and seat distances are measured from the MRM-2 centreline.
export const poiskGlass={radius:.114,front:1.228,seat:1.119,depth:.164}
export const poiskShade={radius:.133,pivotX:-.145,pivotY:-.178,angle:1.195}

export function exposedGlass(closed:number){
  // Both centres lie on the same pivot circle. The uncovered fraction is
  // the pane area less the two circular segments cut by the common chord.
  const {radius:r}=poiskGlass,{radius:s,pivotX,pivotY,angle}=poiskShade
  const d=2*Math.hypot(pivotX,pivotY)*Math.sin(.5*angle*(1-closed))
  if(d>=r+s)return 1
  if(d<=s-r)return 0
  const x=(r*r+d*d-s*s)/(2*d)
  const y=Math.sqrt(Math.max(0,r*r-x*x))
  const segment=(radius:number,offset:number)=>radius*radius*Math.atan2(y,offset)-offset*y
  return 1-(segment(r,x)+segment(s,d-x))/(Math.PI*r*r)
}

export class PoiskShades {
  private readonly open=[1,1]
  // A displaced leaf admits light around the rim even with the blind
  // closed. Preserve its setting for the moment the plug seats again.
  pane=-1
  clear=0
  travel=0
  revision=0
  exit(side:number,pressure:number){
    this.travel=pressure
    const pane=pressure>0?(side>0?1:0):-1
    const clear=.09*MathUtils.smoothstep(pressure,0,.33)+.91*MathUtils.smoothstep(pressure,.32,.83)
    if(pane===this.pane&&clear===this.clear)return
    this.pane=pane
    this.clear=clear
    this.revision++
  }
  transmission(index:number){
    return index===this.pane?MathUtils.lerp(this.open[index],1,this.clear):this.open[index]
  }
  move(index:number,closed:number){
    const fraction=exposedGlass(closed)
    if(this.open[index]===fraction)return
    this.open[index]=fraction
    this.revision++
  }
}
