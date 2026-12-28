import {Build,Random,type Rect,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m,screw} from './mechanical'
import {webbing} from './restraints'
import {facets,sheet} from './flexible'
import {line} from './lines'
import {stock,legend} from './markings'
import {annulus} from './rings'

const pair=[-1,1]
const entries=['AUDIO','CABLES','TAPES','CAMERAS','STRAPS','KITS','BAGS','TOOLS','GLOVES','LENSES','TOWELS','CLOTHING']
function inventory(key:number){
  return tile('JPM ZSR '+key,209,123,g=>{
    g.fillStyle='#ebece9';g.fillRect(0,0,209,123)
    g.fillStyle='#525b65';g.fillRect(7,7,195,27)
    g.fillStyle='#eeeeea';g.font='bold 16px Helvetica'
    g.fillText(entries[key],15,26,135)
    g.fillText((key%2?'B':'A')+(1+(key>>1)),169,26)
    g.fillStyle='#3d4243';g.font='bold 12px Helvetica'
    g.fillText('JPM1A5     ZSR    /    '+(key+1),12,50)
    g.font='10px Helvetica'
    for(let k=0;k<3;k++){
      g.fillText('P/N    901'+(445+17*key+7*k)+'   –   0'+(k+1),14,68+k*17)
      g.fillText('QTY   '+(1+(key+2*k)%5),151,68+k*17)
      g.fillRect(11,72+k*17,184,1)
    }
  })
}

// Twelve separately tensioned fabric bins. Coordinates on the pocket,
// inventory card, perimeter binding and hook patches all use the same
// bulging surface. The hanging pull is held at the outer folded seam.
export function stowageBin(b:Build,n:number,w:number,h:number,card?:Rect){
  const r=new Random(91+n*1289),sign=n%2?1:-1
  const phi=r.range(0,6.28),puff=r.range(.019,.042)
  const cloth=r.pick([0xe0ded4,0xe2e0d7,0xdad8ce,0xe7e5de,0xdcd9d1])
  const field=(x:number,y:number,rise=0):XYZ=>{
    const slack=Math.max(0,(1-x**4)*(1-y**4))
    const corner=Math.exp(-4*(2-Math.abs(x)-Math.abs(y)))
    const crease=.0035*Math.sin(20*x+9*y+phi)+.0024*Math.cos(12*y+13*x+2*phi)
    const wrinkle=.006*corner*Math.cos(24*(x-sign*y)+phi)+crease*(1-.872*slack)
    const atEdge=Math.abs(y)**4
    return [w*x*.491+.0016*atEdge*Math.sin(x*5+phi),h*y*.489-.006*atEdge*(1-x*x)+
      .003*Math.sin(phi+3*x-y),.012+rise+puff*slack+.0032*Math.sin(6*x+4*y+phi)+wrinkle]
  }
  const fabric=(u:number,v:number)=>field(2*u-1,2*v-1)
  const stamp=(x:number,y:number,u:number,v:number,z:number)=>{
    const face=card?facets(fabric,18,12,z):undefined
    return (s:number,t:number)=>{
      const a=x+(2*s-1)*u/w,c=y+(2*t-1)*v/h
      return face?face(.5+a*.5,.5+c*.5):field(a,c,z)
    }
  }
  sheet(b,18,12,fabric,cloth,'canvas')
  // Trim and gusset share the exact perimeter vertices of the textile.
  const ring:XYZ[]=[]
  for(const s of [1,-1]){
    for(let j=0;j<18;j++)ring.push(field((j/9-1)*s,-s))
    for(let j=0;j<12;j++)ring.push(field(s,(j/6-1)*s))
  }
  b.strip(ring.map(([x,y])=>[x,y,-.046]),ring,0xbab5aa,'soft')
  b.cable([...ring,ring[0]],.00248,0xbcb7a9,'soft',68,5)
  const u=-.367*sign,v=.222+r.range(-.08,.08)
  if(card){
    // A sewn pocket with a folded hem. Its centre follows the triangular
    // facets of the compressed load, including the valleys of the folds.
    const pocket=stamp(u,v,.176,.114,.004)
    const outside=stamp(u,v,.19,.128,-.0032)
    const border=(pt:typeof pocket)=>{
      const rim:XYZ[]=[]
      for(const s of [0,1]){
        for(let i=0;i<10;i++)rim.push(pt(s+(1-2*s)*i/10,s))
        for(let i=0;i<8;i++)rim.push(pt(1-s,s+(1-2*s)*i/8))
      }
      return rim
    }
    b.loft([border(outside),border(pocket)],m.tape)
    sheet(b,10,8,pocket,0xf2f2e9,'laminate',card)
  }else{
    sheet(b,8,6,stamp(u,v,.176,.114,.0021),m.tape,'canvas')
    sheet(b,8,6,stamp(u,v,.161,.103,.00342),0xebeff3,'laminate',inventory(n))
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.455
    const hook=stamp(x,-.576,.066,.028,.00255)
    sheet(b,4,3,hook,0xc2bfb1,'canvas')
    if(card)for(const s of [0,1])sheet(b,4,1,(t,v)=>{
      const [a,c,d]=hook(t,s)
      return [a,c,d-.006*(s?v:1-v)]
    },0xc2bfb1,'soft')
    b.detail(()=>{
      for(const s of pair)b.cable(Array.from({length:5},(_,k)=>stamp(x,-.576,.061,.023,.0038)(k*.25,.5+s*.5)),
        .00072,m.shell,'soft',5,5)
    })
  }
  const latch=field(sign*.969,.188,.007)
  b.at(latch,()=>{
    cover(b,[0,0,.009],.021,.044,.017,m.nickel,'metal',.004)
    annulus(b,[0,0,.015],.009,.005,.007,m.silver,'metal',12)
    const pull=-sign*.029
    b.at([pull,-.018,.018],()=>{
      cover(b,[0,0,.002],.068,.017,.004,n===3?0xc4a45c:0xc9c3ae,'soft',.004)
      b.rod([sign*.029,-.009,.003],[sign*.029,.009,.003],.0022,m.nickel,'metal')
    },[0,0,.599*sign])
  })
}

export function zsr(b:Build,w:number,h:number){
  b.fitting('Soft stowage',[0,0,.126],w,h,()=>{
    cover(b,[0,0,-.038],w-.012,h-.019,.035,0x989383,'soft')
    const pitch=(h-.067)/6,span=(w-.04)/2
    for(let n=0;n<12;n++){
      const x=(n%2?1:-1)*.5*span,y=pitch*(2.5-(n>>1))
      b.at([x,y,0],()=>stowageBin(b,n,span-.009,pitch-.004))
    }
    for(const s of pair){
      const x=(w*.5-.018)*s
      cover(b,[x,0,.017],.029,h-.017,.064,m.aluminum,'metal',.005)
      for(let i=-6;i<=6;i++)screw(b,x,i*pitch*.485,.017,.005)
    }
    cover(b,[0,0,.017],.017,h-.029,.064,0xd5cfbe,'soft')
    for(const s of pair)webbing(b,[s*.377,0,.064],h-.022,.029,Math.PI/2,
      s<0?0xe2decf:0xeae6de,-.016,s*.55)
    for(const s of pair){
      const y=s*(h-.04)*.5
      cover(b,[0,y,.023],w-.02,.028,.069,m.aluminum,'metal')
      for(const t of pair)b.box([.377*t,y,.045],[.059,.023,.059],m.nickel,'metal')
    }
    const hook:XYZ=[-.19,.664,.053]
    b.box(hook,[.026,.03,.021],m.gun,'rubber')
    const coil:XYZ[]=[]
    for(let i=0;i<81;i++){
      const angle=i*Math.PI/8
      coil.push([-.19+.114*Math.sin(angle),.558+.103*Math.cos(angle),.077+i*.00054+.008*Math.sin(3*angle)])
    }
    line(b,coil,.0048,{color:m.seal,ties:[.21,.617,.797],tags:[[.73,'USB A']]})
    stock(b,[.311,.898,.024],.054,5)
    legend(b,[0,-.898,.0238],.112,.016,'ZSR  1A5','foil')
  })
}
