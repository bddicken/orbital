import {Color,QuadraticBezierCurve3,Vector3} from 'three'
import {Build,TAU,V,type XYZ} from '../mesh'
import {membrane} from './leaf-blade'

export type FruitProfile=[from:XYZ,tip:XYZ,bend:XYZ,radius:number,ripeness:number]

// Four plants at the second PH-04 harvest. The outward-facing peppers
// follow the different growth directions in ISS066-E-083264. Fruit on
// the hidden branches is reconstructed. Units in this file are mm.
const peppers:FruitProfile[][]=[
  [
    [[-102,278,167],[-192,295,169],[-5,17,3],17,1],
    [[-55,216,186],[-22,318,199],[-2,2,8],19,1],
    [[-46,144,179],[-102,102,193],[5,-4,9],16,.68],
    [[-182,96,149],[-148,24,174],[-4,-5,14],18,1],
    [[-141,221,72],[-196,155,76],[-11,2,4],15,.32],
    [[-94,148,31],[-68,80,63],[19,-4,-7],14,.1],
    [[-81,265,32],[-116,303,73],[-8,-3,-3],13,.29],
  ],
  [
    [[129,242,146],[102,334,149],[-1,7,9],16,1],
    [[48,176,157],[36,118,177],[3,2,10],14,.994],
    [[168,174,91],[202,115,63],[11,-6,0],15,.28],
    [[65,228,58],[18,172,87],[-5,-3,7],16,.8],
    [[124,140,17],[85,88,4],[8,-8,-10],13,.16],
    [[172,224,12],[178,299,1],[8,3,10],15,.96],
  ],
  [
    [[-128,221,-85],[-178,299,-115],[-10,6,-8],16,.75],
    [[-48,176,-131],[-73,248,-177],[-3,-1,-8],17,.94],
    [[-136,140,-159],[-175,94,-179],[0,-9,-11],14,.87],
    [[-115,198,-27],[-171,147,-39],[-3,-7,7],16,.57],
    [[-82,135,-58],[-121,86,-53],[-6,-3,6],14,.91],
    [[-39,239,-49],[-2,311,-34],[2,3,-14],14,.36],
    [[-131,252,-156],[-172,202,-196],[1,-7,-5],13,.05],
  ],
  [
    [[118,204,-64],[91,282,-16],[6,4,7],14,.58],
    [[144,249,-155],[195,285,-143],[1,13,-10],13,.93],
    [[50,172,-89],[28,226,-160],[-4,-3,-11],15,.78],
    [[84,148,-133],[101,93,-174],[7,2,-6],16,.99],
    [[149,146,-94],[187,191,-143],[12,1,3],15,.14],
    [[90,238,-167],[84,283,-195],[4,4,0],13,.22],
  ],
]

const green=new Color(0x536e2a),bronze=new Color(0x8c4626),red=new Color(0xab1227)
const bright=new Color(0xca2d1d),sallow=new Color(0x355d28)

function section(t:number){
  const shoulder=Math.min(1,Math.sqrt(Math.max(0,1-((t-.166)/.167)**2)))
  return (.034+(t<.166?shoulder:1)*Math.max(0,1-t**1.31)**.432)*(1+.040*Math.cos(t*11))
}

export class Chile{
  readonly axis:QuadraticBezierCurve3
  readonly start:Vector3
  readonly stop:Vector3
  readonly radius:number
  readonly maturity:number
  readonly contacts:{center:Vector3;radius:number}[]
  constructor(readonly plant:number,readonly id:number,profile:FruitProfile){
    const [from,end,bend,size,ripe]=profile
    this.start=V(from)
    this.stop=V(end)
    this.radius=size
    this.maturity=ripe
    const control=this.start.clone().lerp(this.stop,.5).addScaledVector(V(bend),2)
    this.axis=new QuadraticBezierCurve3(this.start,control,this.stop)
    this.contacts=Array.from({length:12},(_,j)=>{
      const t=(j+.5)/12
      return {center:this.axis.getPointAt(t),radius:size*section(t)*1.09+2.8}
    })
  }
  mesh(b:Build){
    const n=20,seed=this.plant*13.191+this.id*3.671
    const frames=this.axis.computeFrenetFrames(n,false)
    const profile=(p:Vector3,u:number,t:number)=>{
      const i=Math.round(t*n)
      const a=u*TAU
      const r=this.radius*section(t)
      const crease=Math.cos(3*a+seed+.8*t)*.062+.037*Math.sin(5*a+3.24*t)
      const twist=.039*Math.sin(t*26+2*Math.cos(a*2+seed))+.063*Math.sin(t*12+3*a+seed)+.017*Math.cos(a*4+6*t-seed)
      const ridge=.045*Math.cos(a*4+seed)*Math.sin(9*t+seed)
      const pulse=.029*Math.cos(a*9+seed+t*8)*Math.exp(-t*8)
      const radius=r*(1+crease+twist+ridge+pulse)
      this.axis.getPointAt(t,p)
      p.addScaledVector(frames.normals[i],radius*Math.cos(a))
      p.addScaledVector(frames.binormals[i],radius*.829*Math.sin(a))
    }
    const tint=new Color()
    membrane(b,19,n,profile,(u,t)=>{
      const a=TAU*u
      const f=Math.min(1,Math.max(0,this.maturity+.075*Math.sin(2*a+seed+3*t)+.079*(t-.5)))
      if(f<.37)tint.copy(sallow).lerp(green,f*2.1)
      else if(f<.65)tint.copy(green).lerp(bronze,(f-.37)/.28)
      else tint.copy(bronze).lerp(red,(f-.65)/.35)
      if(f>.8)tint.lerp(bright,.074*(1+Math.cos(37*t+2*Math.sin(3*a))))
      const shine=.822+.145*Math.sin(a+seed)+.074*Math.sin(7*a+t*14)
      return tint.multiplyScalar(shine)
    },'fruit',true)
    // The five flared sepals cradle the shoulder, sharing the axis of
    // the individual pepper instead of always pointing down.
    const stem=this.axis.getTangent(0)
    const x=frames.normals[0],y=frames.binormals[0]
    membrane(b,25,4,(p,u,t)=>{
      const a=u*TAU,tip=Math.max(0,Math.cos(5*a-.45))**1.6
      const extension=(.152+.26*tip)*t**2
      const r=this.radius*(.158+.61*t+.238*tip*t)
      p.copy(this.start).addScaledVector(stem,this.radius*(-.155+.472*t*t+extension))
        .addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*.894*Math.sin(a))
    },(u,v)=>tint.copy(green).lerp(sallow,.44*v+.18*Math.cos(u*5*TAU)),'paint',true)
    b.rod(this.start.clone().addScaledVector(stem,-4.8).toArray(),this.axis.getPoint(.041).toArray(),
      2.8,0x617c32,'paint',8)
  }
}

export const harvest=peppers.flatMap((group,i)=>group.map((p,j)=>new Chile(i,j,p)))

