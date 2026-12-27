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
  revision=0
  transmission(index:number){return this.open[index]}
  move(index:number,closed:number){
    const fraction=exposedGlass(closed)
    if(this.open[index]===fraction)return
    this.open[index]=fraction
    this.revision++
  }
}
