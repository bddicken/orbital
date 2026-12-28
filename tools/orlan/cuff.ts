import {Build,TAU,V,Z,type XYZ} from '../interior/mesh'
import type {GlovePattern} from '../interior/pressure-glove'
import {edge,gauss,smoothstep} from '../emu/textile'

const {sin,cos}=Math
const cloth=0xe4ddcd,thread=0xcfc6b2,blue=0x163575,gold=0xbb9346
const angle=1.995
const center:XYZ=[.076*cos(angle),.076*sin(angle)-.003,.095]
const normal=V([cos(angle),sin(angle),.078]).normalize()
const side=Z.clone().cross(normal).normalize()
const vertical=normal.clone().cross(side)
export const orlanCuff:GlovePattern={palm:0xc4bca9,grip:0xccc4b5,cloth,cuff}

// ISS065-E-317984 and ISS069-E-008728. The little inspection mirror is
// strapped around the cuff, on the thumb side of the back of the hand.
function mirror(b:Build){
  b.face(center,normal,Z,()=>{
    b.box([0,0,-.002],[.064,.076,.008],0x4b4231,'metal',.003)
    b.box([0,0,.0002],[.063,.075,.005],gold,'metal',.0022)
    b.box([0,0,.002],[.059,.071,.002],0x4b4333,'metal')
    b.decal([0,0,.0035],.057,.069,[0,0,1,1],0x96a3ad,'optical')
    for(const side of [-1,1]){
      b.box([side*.0287,0,.0031],[.0012,.0706,.00145],0x796440,'metal')
      b.box([0,side*.0347,.0031],[.0578,.0012,.00145],0x796440,'metal')
      b.at([side*.045,0,-.011],()=>b.box([0,0,0],[.027,.029,.004],blue,'soft'),[0,side*.86,0])
      b.box([side*.034,0,-.002],[.008,.042,.004],gold,'metal',.001)
      for(const y of [-.017,.017])b.disc([side*.034,y,.0002],.00143,.001,0xc7c2a1,'metal',8)
      b.box([side*.038,0,-.003],[.009,.03,.006],blue,'soft',.002)
      for(const x of [.034,.036])for(let i=-4;i<=4;i++)
        b.box([side*x,i*.003,.00015],[.00053,.00186,.0004],0xa5b1b2,'paint')
    }
    b.box([.044,0,-.005],[.017,.019,.004],0xe3ac21,'paint',.001)
  })
}

// Pinch the covering under the belt. Both edges of the band are sewn
// directly into the loft, including the transition around the buckle.
function cuff(b:Build){
  const n=60,m=56
  const point=(t:number,a:number):XYZ=>{
    const z=-.009+.161*t
    const elastic=gauss((t-.126)/.057)
    const belt=smoothstep(t,.48,.566)*(1-smoothstep(t,.727,.793))
    const puff=.0047*cos(38*t+1.74*sin(a*3+9*t)+.74*sin(5*a-3*t))
    const crease=.0021*cos(7*a+14*t)+.0033*sin(5*a-12*t)+.0013*sin(11*a+4*t)
    const ripple=.0022*sin(a*28+.78*sin(a*6))*elastic
    const radius=.052+.027*smoothstep(t,.097,.374)-.005*elastic-.008*belt-.007*smoothstep(t,.926,1)
      +(.49+.51*smoothstep(t,0,.21))*(puff+crease)*(1-.87*belt)+ripple
    const drift=(.0032*sin(3*a+11*t)+.0016*cos(5*a-17*t))*(1-.91*belt)
    const p=V([radius*cos(a),radius*sin(a)*(.728+.272*smoothstep(t,.015,.456))-.003,z+drift])
    // Compress both the folds and the binding under the hard backing.
    // Work in the tilted mirror frame so neither far corner shows cloth.
    const offset=p.clone().sub(V(center))
    const x=Math.abs(offset.dot(side)),y=Math.abs(offset.dot(vertical))
    const weight=(1-smoothstep(x,.031,.045))*(1-smoothstep(y,.039,.052))
    const push=Math.max(0,offset.dot(normal)+.0049)
    return p.addScaledVector(normal,-push*weight).toArray()
  }
  b.loft(Array.from({length:n+1},(_,i)=>Array.from({length:m},(_,j)=>point(i/n,j*TAU/m))),
    (i,j)=>i>=34&&i<44?blue:i===7||i===10||i===54||i===56||j===12||j===40?thread:cloth)
  for(const i of [7,10,34,44,57])edge(b,t=>point(i/n,t*TAU),m,.00123,i===34||i===44?0x294677:thread)
  for(const a of [12,40])edge(b,t=>point(.17+t*.392,TAU*a/m),22,.00122,thread)
  // Soft mouth over the wrist disconnect. It overlaps both the full
  // sleeve used in the airlock and the skinned sleeve used outside.
  b.disc([0,-.003,.145],.072,.015,thread,'soft',40)
  mirror(b)
  const sleeve=(i:number,j:number):XYZ=>{
    const t=i/105,a=TAU*j/48
    const u=t+.017*sin(a*2+13*t)+.009*cos(4*a-12*t)
    const fold=.0039*sin(67*u)+.0017*cos(123*u-4*a)+.0025*cos(8*a+14*t)
    const r=.073+.019*smoothstep(t,0,.32)+fold*(j<2||j>46?.29:1)
    return [r*cos(a),-.003+r*sin(a),.143+.486*t]
  }
  b.loft(Array.from({length:106},(_,i)=>Array.from({length:48},(_,j)=>sleeve(i,j))),
    (i,j)=>j===0||j===47?0xb02731:i===9||i===74||j===24?thread:cloth)
}
