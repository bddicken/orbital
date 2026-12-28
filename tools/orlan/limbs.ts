import {CatmullRomCurve3,Matrix4,Vector3} from 'three'
import {Build,TAU,V,type XYZ} from '../interior/mesh'
import {armDimensions,type Garment} from '../emu/assembly'
import {edge,panel,smoothstep,gauss,lerp,sgnPow} from '../emu/textile'
import {trouserFit} from '../emu/lower'
import {folds} from './cloth'
import {flag,stationBadge} from './markings'

const {sin,cos,PI,abs}=Math
const cloth=0xebe4d6,seam=0xccc2ab,red=0xb32632,hem=0x9f252c
const width=.023
const points=48

// Keep both returned edges of the identification tape in the surface
// of the sleeve. The folds underneath flatten where the tape is taut.
// Sample the seam positions exactly, even as the local radius changes.
function strip(index:number,r:number){
  const side=index>points/2?index-points:index
  const half=width/(2*r)
  return Math.sign(side)*(abs(side)<=2?half*(abs(side)===1?.85:1):
    half+(PI-half)*(abs(side)-2)/(points/2-2))
}
const tape=(j:number)=>j<2||j>=points-2?j===1||j===points-2?hem:red:undefined
const ring=(r:number,at:(a:number)=>XYZ)=>Array.from({length:points},(_,j)=>at(strip(j,r)))

export function sleeve(b:Build,s:number){
  const {elbow,wrist,shoulder}=armDimensions(s)
  const lower=elbow.clone().lerp(wrist,.39)
  const top=V([s*.213,1.41,-.001])
  const axis=new CatmullRomCurve3([top,V([s*.253,1.373,-.001]),shoulder,
    shoulder.clone().lerp(elbow,.642),elbow.clone().lerp(lower,.245).addScaledVector(
      shoulder.clone().sub(elbow),.094),lower,wrist])
  // Use a broader turn for the cross sections. Frames following the
  // actual sharp elbow would fold through the inside of the sleeve.
  const heading=new CatmullRomCurve3([top,shoulder,shoulder.clone().lerp(elbow,.47),
    shoulder.clone().lerp(elbow,.852).lerp(wrist,.161),elbow.clone().lerp(wrist,.572),wrist])
  const x=new Vector3(),y=new Vector3()
  const pleats=folds(379+49*s,35)
  function section(t:number){
    const p=axis.getPointAt(t),dir=heading.getTangentAt(t)
    x.set(s,0,0).projectOnPlane(dir).normalize()
    y.crossVectors(dir,x)
    const inner=gauss((t-.574)/.145)
    const gathered=gauss((t-.647)/.101)+.58*gauss((t-.262)/.091)
    const cap=smoothstep(t,.002,.102)
    const end=smoothstep(t,.819,1)
    const r=.116-.064*(1-cap)-.023*smoothstep(t,.164,.39)-.021*end
    const band=smoothstep(t,.386,.399)*(1-smoothstep(t,.428,.442))
    const at=(a:number):XYZ=>{
      const wide=cos(a),front=-s*sin(a)
      const u=t+.019*sin(a*2+16*t)+.016*cos(4*a-13*t)+.008*cos(9*t-3*a)
      const ripple=.0018*cos(u*43)+.0024*sin(3*a-16*t)+.0016*cos(9*a-21*t)
      const pleat=.0108*pleats(u,a)+.0031*pleats(1-u,a+s*2.21)
      const strain=(.42+.58*cap)*(1-.47*end)*(.79+.21*sin(4*a+t*14))
      const bound=(1-smoothstep(Math.abs(a)*r,.01,.021))*smoothstep(t,.12,.19)
      const d=r+.002*bound+.0014*band-.018*inner*front+
        strain*(ripple+(.65+gathered)*pleat)*(1-.58*band)*(1-.44*bound)
      return p.clone().addScaledVector(x,d*wide).addScaledVector(y,d*sin(a))
        .addScaledVector(dir,.0027*sin(3*a-8*t)*(1-band)).toArray()
    }
    return {r,at}
  }
  const n=148
  const rows=Array.from({length:n+1},(_,i)=>{
    const {r,at}=section(i/n)
    return ring(r,at)
  })
  b.loft(rows,(i,j)=>{
    if(i>=58&&i<64)return i===58||i===63?hem:red
    if(i>16&&i<144&&tape(j))return tape(j)
    if(i===11||i===72||i===129||i===144||j===24)return seam
    return cloth
  })
  b.sphere([s*.224,1.385,-.003],[.088,.064,.086],cloth,'soft')
  for(const i of [11,58,64,144])edge(b,t=>rows[i][Math.round(points*t)%points],points,.0016,i===58||i===64?hem:seam)
  // Follow the triangles of the underlying sleeve, rather than spanning
  // the folds with the planar corners of an insignia.
  const left=s<0?4:points-12,right=left+8
  const from=s<0?29:24,to=52
  const patch=(u:number,v:number,lift:number)=>{
    const i=Math.round(lerp(to,from,v)),j=Math.round(lerp(right,left,u))
    const p=V(rows[i][j]),radial=p.clone().sub(axis.getPointAt(i/n)).normalize()
    return p.addScaledVector(radial,lift).toArray()
  }
  panel(b,8,to-from,(u,v)=>patch(u,v,.0022),0xffffff,'print',s<0?flag():stationBadge())
  for(const k of [0,1]){
    edge(b,t=>patch(k,t,.0016),to-from,.00167,seam)
    edge(b,t=>patch(t,k,.0016),8,.00167,seam)
  }
}

export function wrist(b:Build,s:number){
  const {elbow,wrist}=armDimensions(s)
  const z=elbow.clone().sub(wrist).normalize()
  const x=new Vector3(s,0,0).projectOnPlane(z).normalize()
  const y=z.clone().cross(x)
  b.local(new Matrix4().makeBasis(x,y,z).setPosition(wrist),()=>{
    b.sphere([0,0,.021],[.071,.071,.066],cloth,'soft')
    b.disc([0,0,.026],.072,.017,0xc5bbad,'soft',36)
    b.hoop([0,0,.035],.072,.0026,seam,'soft',38)
  })
}

// ISS069-E-056466. A smooth overshoe and thin full-length sole, with a
// narrow white knit cuff between the shoe and the gathered trousers.
function boot(b:Build){
  const sections=[
    [.005,.072,.196,.096],[.012,.077,.206,.102],[.018,.079,.208,.104],
    [.022,.078,.208,.103],[.032,.078,.205,.1],[.044,.079,.198,.099],
    [.057,.079,.183,.098],[.069,.08,.153,.097],[.086,.083,.133,.094],
    [.102,.082,.108,.093],[.118,.079,.094,.091],[.141,.078,.087,.089],
    [.153,.077,.083,.087],[.162,.074,.082,.085],
  ]
  const section=([y,w,front,back]:number[],scale=1)=>Array.from({length:42},(_,j):XYZ=>{
    const a=j*TAU/42,c=cos(a),u=sgnPow(sin(a),.714)
    const rise=gauss((1-u)/.25)*.019+.0021*gauss((u+1)/.24)
    const wear=(.0028*sin(5*a+y*88)+.0013*cos(11*a-18*y))*smoothstep(y,.028,.071)
    const x=(w+wear)*sgnPow(c,.872)*(1+.043*u)
    const z=.5*(back-front)-u*(front+back)*.5
    return [x*scale,y+rise*scale*(1-smoothstep(y,.053,.132)),.005+z*scale+(1-scale)*-.042]
  })
  b.loft([section(sections[0],.04),section(sections[0],.72),...sections.map(row=>section(row))],
    (i,j)=>i<5?i===4?0x898b82:0x777972:i===5||j===31?0xb6aa96:0xd1c3ac,'soft',undefined,cloth)
  // The very bottom ring is almost flat. Turn it inward to close the
  // centre of the sole without a fan across its upturned toe.
  b.at([0,.005,-.037],()=>b.disc([0,0,0],.009,.001,0x797c77,'soft',18),[PI/2,0,0])
  b.loft(Array.from({length:7},(_,i)=>Array.from({length:128},(_,j):XYZ=>{
    const a=j*TAU/128,r=(i<1||i===6?.076:.082)+(j%2?.00093:-.00093)
    return [r*cos(a),.125+i*.008+.0034*sin(a*2),.004-r*sin(a)]
  })),i=>i===1||i===4?0xd2cebf:0xf1ede4)
}

function leg(b:Build,s:number){
  const n=124,pleats=folds(61345+s*190,36)
  const rows=Array.from({length:n+1},(_,i)=>{
    const t=i/n,h=.146+.753*t
    const thigh=smoothstep(h,.519,.74),knee=gauss((h-.506)/.125)
    const r=.088+.014*smoothstep(t,.032,.256)+.013*thigh+.008*knee
    const z=.005+.052*smoothstep(h,.514,.847)-.076*knee
    const bias=-s*(.25+.12*knee)
    return ring(r,a=>{
      const phi=a+bias
      const front=s*sin(phi)
      const tape=1-smoothstep(abs(a)*r,.011,.025)
      const bunched=gauss((t-.041)/.074)+knee*(.56-.44*front)+gauss((t-.713)/.15)
      const u=t+.012*sin(2*phi+11*t)+.009*sin(4*phi-18*t)+.013*cos(phi-t*16)
      const ridges=pleats(u,phi)+.38*pleats(1-u,phi+s*2.13)
      const fold=.0113*ridges-.0061*gauss((u-.469+.029*front)/.013)
      const wrinkle=.0025*sin(6*phi-21*t)+.00145*cos(11*phi+t*18)
      const d=r+.002*tape-.0054*gauss((t-.024)/.011)+
        (.69+.82*bunched)*fold*(1-.67*tape)+wrinkle*(1-.61*tape)
      const x=s*(.126+.006*knee)+d*s*cos(phi)
      const drift=.0039*sin(2*phi+t*13)+.0028*cos(3*phi-23*t)
      return [x,h+drift,z-d*front]
    })
  })
  b.loft(rows,(i,j)=>{
    if(i>3&&i<120&&tape(j))return tape(j)
    if(j===22||i===2||i===4||i===32||i===81||i===116)return seam
    if(j===2||j===points-3)return 0xe1ddd0
    return 0xe1d7c4
  })
  for(const i of [3,81,116])edge(b,t=>rows[i][Math.round(t*points)%points],points,.00195,seam)
  for(const j of [2,points-2,22])
    edge(b,t=>rows[4+Math.round(116*t)][j],116,.0014,j===22?seam:0xd6d0bf)
  // The thigh pocket is lightly stuffed. Stitch the outer half to the
  // same moving surface as the trouser leg.
  const lower=s<0?29:8,upper=lower+11
  const bag=(u:number,v:number,flap=false)=>{
    const i=Math.round(83+v*27),j=Math.round(lerp(lower,upper,u))
    const p=V(rows[i][j])
    const normal=p.clone().sub(V([s*.126,p.y,.052*smoothstep(p.y,.514,.847)-.076*gauss((p.y-.506)/.125)]))
    const edge=Math.min(u,v,1-u,1-v)
    const fill=.019*smoothstep(edge,0,.152)+.005*sin(v*PI)
    const lip=flap?-.002+.011*smoothstep(edge,0,.09)*(1-.56*smoothstep(v,.73,.95)):-.001
    return p.addScaledVector(normal.normalize(),fill+lip).toArray()
  }
  panel(b,11,27,(u,v)=>bag(u,v),0xe8dfce)
  panel(b,11,7,(u,v)=>bag(u,(20+v*7)/27,true),cloth)
  for(const i of [0,1])edge(b,t=>bag(i,t),27,.002,seam)
  edge(b,t=>bag(t,20/27,true),11,.00167,seam)
}

export function legs(out:Garment){
  for(const s of [-1,1]){
    const side=s>0?'R':'L'
    out.add(trouserFit(side),b=>leg(b,s))
    out.add('Ankle'+side,b=>b.at([s*.126,0,0],()=>boot(b),[0,-s*.094,0]))
  }
}
