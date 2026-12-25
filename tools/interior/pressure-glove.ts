import {MathUtils,Vector3} from 'three'
import {Build,TAU,palette as p, type Paint, type Finish, type XYZ} from './mesh'

const porcelain=0xe5e4df,protective=0xc8c4b7,palm=0x838791,grip=0x9499a2,thread=0xd4cbb7
const covering=(color:Paint):Finish=>color===palm||color===grip?'rubber':'soft'
const {smoothstep}=MathUtils
const sq=(a:number)=>a*a
const bell=(t:number,w:number)=>Math.exp(-sq(t/w))
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
const rows=(n:number,m:number,map:(t:number,theta:number)=>XYZ)=>{
  const grid:XYZ[][]=[]
  for(let i=0;i<=n;i++){
    const ring:XYZ[]=[]
    for(let j=0;j<m;j++)ring.push(map(i/n,j*TAU/m))
    grid.push(ring)
  }
  return grid
}
const signPow=(v:number,p:number)=>Math.sign(v)*Math.pow(Math.abs(v),p)

// Right hand in its own frame. -Z runs down the fingers and +Y faces out
// of the back of the hand. The left hand is reflected at runtime. All
// poses use the same topology, including fabric and the silicone ridges.
function finger(b:Build,grasp:number,k:number,openRail:boolean){
  const thumb=k===4
  const baseX=[-.0425,-.0137,.0151,.0414,-.029][k]
  const wrap=smoothstep(grasp,.58,1)
  const baseZ=blend([.079,.084,.079,.069,.018][k],[.083,.085,.084,.081,.018][k],wrap)
  const span=blend([.106,.112,.108,.09,.116][k],[.119,.122,.119,.113,.119][k],wrap)
  const width=[.0153,.01525,.01436,.01341,.0189][k]
  const splay=[-.136,-.012,.082,.231,-.7][k]
  const offset=[.0038,.0052,.0031,-.0021,-.016][k]
  const n=90,m=20
  const tangent=new Vector3(),left=new Vector3(),back=new Vector3()
  const center=new Vector3(baseX,offset,-baseZ)
  const cloth:XYZ[][]=[],stripes:XYZ[][]=[]
  const flexion=1.17+k*.034
  for(let i=0;i<=n;i++){
    const t=i/n
    const loose=thumb
      ?.221+.213*grasp+.438*smoothstep(t,.14,.623)
      :.046+(.088+k*.044+grasp*.424)*smoothstep(t,0,.245)
       +(.298+flexion*grasp*.72)*smoothstep(t,.294,.531)
       +(.122+.334*grasp)*smoothstep(t,.59,.763)
    // A complete grip passes over both rounded edges of the rail.
    const closed=.072+.149*smoothstep(t,.08,.26)+1.32*smoothstep(t,.318,.595)+1.28*smoothstep(t,.693,.908)
    // Before contact, oppose the thumb but let the fingertips pass
    // above the raised edges. A relaxed fist would sweep through the bar.
    const opened=-.096+.142*smoothstep(t,.08,.26)+.426*smoothstep(t,.318,.595)+.229*smoothstep(t,.693,.908)
    const theta=thumb?loose+(openRail?.55*smoothstep(t,.012,.62):0):blend(loose,openRail?opened:closed,wrap)
    const yaw=thumb?splay-.421+.715*smoothstep(t,.20,.689)+.71*grasp*smoothstep(t,.323,.844)+.98*wrap*smoothstep(t,.22,.79)
      :splay*(1-.47*grasp)-k*.013*grasp
    tangent.set(Math.sin(yaw)*Math.cos(theta),-Math.sin(theta),-Math.cos(yaw)*Math.cos(theta))
    if(i)center.addScaledVector(tangent,span/n)
    left.set(Math.cos(yaw),0,Math.sin(yaw))
    back.crossVectors(left,tangent)
    const cap=smoothstep(t,.811,1)
    const tip=Math.sqrt(Math.max(.0001,1-sq(Math.max(0,t-.829)/.171)))
    const shape=width*(1+.118*bell(t-.126,.213)-.057*bell(t-.411,.051)
      -.038*bell(t-.686,.043)-.059*t)*tip
    const inner:XYZ[]=[],outer:XYZ[]=[]
    for(let j=0;j<m;j++){
      const a=-TAU*j/m+(thumb?-.417:0)
      const x=Math.cos(a),y=Math.sin(a)
      const isBack=smoothstep(y,-.119,.15)
      const rib=(.47-.47*Math.cos(t*TAU*20))*smoothstep(t,.052,.12)*(1-smoothstep(t,.718,.797))
      const gusset=.00062*Math.sin(72*t+1.47*Math.sin(a+2*t))+.00042*Math.sin(t*97+2*a+.11*k)
      const crease=-.00083*bell(t-.426-.036*x,.021)-.00072*bell(t-.672-.012*x,.034)
      const drift=blend(crease*.63+rib*.00132,gusset+crease,isBack)
      const radius=shape+drift*(1-cap)*(1-t*.23)
      const at=center.clone()
        .addScaledVector(left,x*radius)
        .addScaledVector(back,y*radius*(thumb?1.05:1.101))
      inner.push(at.toArray())
      outer.push(at.clone().addScaledVector(left,x*.00073).addScaledVector(back,y*.00073).toArray())
    }
    cloth.push(inner)
    stripes.push(outer)
  }
  b.loft(cloth,(i,j)=>{
    const t=i/n
    if(t>.788)return grip
    if(t>.759||j===0||j===m/2)return thread
    if(j<m/2){
      if(t<.066||Math.abs(t-.41)<.015||Math.abs(t-.672)<.012)return thread
      return palm
    }
    return porcelain
  },covering)
  for(const j of [0,m/2]){
    const seam=stripes.slice(0,70).filter((_,i)=>i%3===0).map(row=>row[j])
    b.cable(seam,.00074,protective,'soft',32,5)
  }
}

function hand(b:Build){
  const n=99,m=64
  const surface=(t:number,a:number):XYZ=>{
    const x=signPow(Math.cos(a),.768),y=signPow(-Math.sin(a),.742)
    const width=.047+.013*smoothstep(t,.081,.53)-.002*smoothstep(t,.662,.984)
    const length=.139-.012*x*x-.005*x
    const d=-.027+t*length
    const height=.035-.012*t+.003*bell(t-.44,.25)
    const cap=Math.sqrt(Math.max(.002,1-sq(Math.max(0,t-.832)/.168)))
    const wrinkled=.00085*Math.sin(a*9+13*t)+.00056*Math.sin(a*4+45*t)+.00028*Math.sin(a*7+58*t)
    const phase=(d+x*.023+.003*Math.sin(3*x+19*d))/.00655
    const gripWave=.00126*Math.sin(TAU*phase)
    const ridges=blend(gripWave,wrinkled,smoothstep(y,-.16,.074))
    return [x*(width+ridges*.471)*cap,y*(height+ridges)*cap+.003*t-.0062*x*x,-d]
  }
  b.loft(rows(n,m,surface),(_,j)=>j===0||j===m/2?thread:j<m/2?palm:porcelain,covering)
  for(const side of [-1,1]){
    const seam:XYZ[]=[]
    for(let i=0;i<=16;i++)seam.push(surface(i/17,side>0?0:Math.PI))
    b.cable(seam,.0017,thread,'soft',22,6)
  }
  // Woven back panel, stitched around the outside of the knuckles.
  const panel=(u:number,v:number):XYZ=>{
    const t=.17+v*.612
    const a=TAU*(.638+.224*u)
    const [x,y,z]=surface(t,a)
    return [x,y+.0022+.0016*Math.sin(v*3.14)*Math.sin(u*3.14),z]
  }
  for(let i=0;i<8;i++)for(let j=0;j<16;j++){
    const u=i/8,v=j/16
    b.quad(panel(u,v),panel(u+.125,v),panel(u+.125,v+.0625),panel(u,v+.0625),0xe2e1d9,'soft')
  }
  for(const s of [0,1]){
    b.cable(Array.from({length:16},(_,j)=>panel(s,j/15)),.00145,protective,'soft',19,6)
    b.cable(Array.from({length:9},(_,j)=>panel(j/8,s)),.00136,0xd7d3c7,'soft',11,6)
  }
}


function gauntlet(b:Build){
  const shell=(t:number,a:number):XYZ=>{
    const band=.0023*bell(t-.067,.019)+.0019*bell(t-.567,.023)+.0025*bell(t-.914,.013)
    const radius=.052+.022*smoothstep(t,.01,.392)+.005*Math.sin(t*Math.PI)-.0022*smoothstep(t,.628,.933)
    const fold=(.0022*Math.sin(a*6+9*t)+.0022*Math.sin(a*9-4*t)+.0016*Math.sin(a*15+5*t))*(1-.72*smoothstep(t,.682,.917))
    const gathered=.002*bell(t-.084,.117)*Math.sin(44*a+.33*Math.sin(a*5))
    const ring=radius+fold+band+gathered+.00089*Math.sin(t*34+5*a)
    return [Math.cos(a)*ring,Math.sin(a)*(ring*(.777+.187*t))-.002,.132*t-.025+.0026*Math.cos(a*4+.314)+.0015*Math.cos(a*9+6*t)]
  }
  b.loft(rows(55,64,shell),(i,j)=>i===31||i===49||i===51||j===3||j===35?0xcecabd:0xe6e5e0)
  // Project the wrist marker onto the same puckered surface as the cuff.
  const patch=(u:number,v:number):XYZ=>{
    const a=Math.PI/2+(.5-u)*1.187
    const [x,y,z]=shell(.641+.192*v,a)
    return [x+.00148*Math.cos(a),y+.00148*Math.sin(a),z]
  }
  for(let i=0;i<24;i++)for(let j=0;j<6;j++){
    const u=i/24,v=j/6,du=1/24,dv=1/6
    b.quad(patch(u,v+dv),patch(u+du,v+dv),patch(u+du,v),patch(u,v),0xffffff,'print',[u,v,du,dv])
  }
  for(const i of [.021,.558,.921,.971]){
    const seam=Array.from({length:65},(_,j)=>shell(i,TAU*j/64))
    b.cable(seam,i>.1?.0013:.00195,i<.12?0xf1eee5:0xd7d0c0,'soft',72,6)
  }
  b.at([-.053,.04,.052],()=>{
    b.box([0,0,0],[.042,.011,.042],p.padded,'soft',.005)
    b.box([-.024,.001,.005],[.023,.006,.028],p.white,'soft')
    b.box([-.029,.005,.005],[.009,.002,.024],0x847f74,'soft')
  },[-.05,.046,.64])
  for(const [z,r,w,tint] of [[.109,.073,.009,p.alum],[.119,.073,.014,0x1a6095],[.128,.074,.004,p.silver],[.138,.075,.016,0x1f6293],[.148,.071,.006,p.gray]]){
    b.disc([0,-.003,z],r,w,tint,'metal',64)
  }
  for(let k=0;k<24;k++){
    const a=TAU*k/24
    b.at([Math.cos(a)*.073,-.003+Math.sin(a)*.073,.138],()=>{
      b.box([0,0,0],[.006,.012,.012],0x29638c,'metal',.002)
      if(k%3===0)b.rod([0,0,-.015],[.002,0,-.015],.003,p.alum,'metal',6)
    },[0,0,a])
  }
  b.box([0,.071,.128],[.018,.007,.029],0xbab9af,'metal',.003)
  b.box([0,.076,.126],[.007,.004,.022],p.red)
  const sleeve=(t:number,a:number):XYZ=>{
    const u=t+.021*Math.sin(a*2+t*9)+.01*Math.cos(a*5-t*13)+.009*Math.cos(a*3-7*t)
    const folds=.66+.27*Math.sin(24*u+2*a)+.14*Math.sin(7*a+11*t)
    const r=.07+.022*smoothstep(t,0,.503)+.0028*Math.sin(a*6+4*t)
      +folds*(.0046*Math.sin(11*TAU*u)+.0017*Math.sin(28*TAU*u+a)+.0012*Math.cos(17*TAU*u+a))
    return [Math.cos(a)*r,-.003+Math.sin(a)*r,.143+.495*t]
  }
  b.loft(rows(118,48,sleeve),(i,j)=>i===13||i===62||i===63||j===7||j===31?0xcdcbbf:0xe3e3de)
  for(const j of [4,27])b.cable(Array.from({length:51},(_,i)=>sleeve(i/50,TAU*j/48)),.0023,0xd9d5c9,'soft',77)
}
export function pressureGlove(grasp:number,openRail=false){
  const b=new Build()
  hand(b)
  for(let i=0;i<5;i++)finger(b,grasp,i,openRail)
  gauntlet(b)
  return b
}

