import {Build,TAU,V,Y,type XYZ} from '../interior/mesh'
import {type Garment} from '../emu/assembly'
import {alu,steel,thread,ivory,teflon,cover,edge,smoothstep,sgnPow,gauss} from '../emu/textile'
import {sleeves} from '../emu/sleeves'
import {legs,sleeve,wrist} from './limbs'
import {helmet} from './helmet'
import {pack} from './pack'
import {controller} from './torso'

const {cos,sin,PI}=Math
const red=0xb42a35
function jacket(b:Build){
  const n=84,m=56
  const at=(t:number,a:number):XYZ=>{
    const h=.717+.759*t
    const high=smoothstep(t,.766,1),low=gauss(t/.082)
    const w=.228+.012*gauss((t-.716)/.173)-.043*high-.089*low
    const depth=.191+.019*gauss((t-.647)/.219)-.021*high-.103*low
    const stitch=gauss((t-.269)/.012)+gauss((t-.427)/.011)
    const bunch=.54+.59*gauss((t-.19)/.191)+gauss((t-.875)/.112)
    const u=t+.023*sin(2*a+7*t)+.016*sin(5*a-13*t)
    const crease=sin(71*u-5*a+.67*cos(11*u+2*a))
    const r=.0035*sin(6*a-17*t)+.0026*cos(8*a+11*t)+
      bunch*(.0038*crease-.0045*gauss(crease*1.55-1.1))-.0048*stitch
    return [(w+r)*sgnPow(cos(a),.819),h+.003*sin(a*5-19*t),.021-(depth+r)*sgnPow(sin(a),.786)]
  }
  const rows=Array.from({length:n+1},(_,i)=>Array.from({length:m},(_,j)=>at(i/n,j*TAU/m)))
  b.loft(rows,(i,j)=>j===4||j===24||i===23||i===38?thread:i<19?0xe1d8c6:0xeae3d4,'soft',undefined,ivory)
  b.sphere([0,.797,.023],[.195,.089,.157],0xe1d7c4,'soft')
  for(const j of [4,24])edge(b,t=>at(t,j*TAU/m),60,.002,thread)
  for(const s of [-1,1]){
    b.face([s*.222,1.3,-.002],V([s,-.06,-.05]).normalize(),Y,()=>{
      b.disc([0,0,-.013],.135,.062,ivory,'soft',40)
      b.hoop([0,0,.002],.135,.012,teflon,'soft',48)
      b.hoop([0,0,.015],.132,.008,thread,'soft',48)
      b.hoop([0,0,.021],.128,.009,0xe9e2d5,'soft',48)
    })
    b.cable([[s*.161,1.399,-.097],[s*.21,1.311,-.12],[s*.203,1.15,-.13],
      [s*.193,1.033,-.141],[s*.194,.929,-.112]],.0072,thread,'soft',28,7)
  }
}

function waist(b:Build){
  const belt=(a:number,h:number,r=0):XYZ=>[(.235+r)*sgnPow(cos(a),.8),h+.005*sin(3*a),.021-(.198+r)*sgnPow(sin(a),.798)]
  b.loft([[.855,.002],[.861,.009],[.872,.01],[.891,.01],[.901,.008],[.907,.001]].map(([h,r])=>
    Array.from({length:64},(_,j)=>belt(j*TAU/64,h,r))),i=>i===2?red:0xd8cdb4)
  for(const h of [.868,.895])edge(b,t=>belt(t*TAU,h,.011),64,.0024,thread)
  for(const s of [-1,1]){
    const a=PI/2+s*.712
    b.face(belt(a,.88,.01),V([cos(a),0,-sin(a)]),Y,()=>{
      b.box([0,0,0],[.061,.051,.022],steel,'metal',.005)
      b.rod([-.021,0,.015],[.021,0,.015],.009,alu,'metal')
      for(const x of [-.02,.02])b.box([x,0,.01],[.009,.042,.021],alu,'metal')
    })
    // The clip origin is also used by the leg clearance solver.
    b.cable([[s*.154,.898,-.14],[s*.206,.861,-.186],[s*.22,.813,-.196],[s*.173,.805,-.145],
      [s*.161,.858,-.132]],.0086,0xb9b5a7,'metal',19,7)
    b.box([s*.209,.827,-.193],[.035,.05,.031],0x8a7755,'metal',.007)
    b.disc([s*.207,.827,-.21],.009,.004,alu,'metal',12)
    cover(b,[s*.23,.867,.001],[.06,.106,.103],.022,5+s,.57,ivory)
    b.cable([[s*.244,.829,.006],[s*.253,.871,.021],[s*.242,.91,.044]],.006,0xa3a49e,'metal',14)
  }
}

export function orlan(suit:Garment,housing:Garment){
  housing.add('HUT',pack)
  housing.add('HUT',helmet)
  suit.add(p=>['Waist','HUT',smoothstep(p.y,.841,1.023)],jacket)
  suit.add('Waist',waist)
  suit.add('HUT',controller)
  legs(suit)
  sleeves(suit,sleeve,wrist,'Wrist')
}
