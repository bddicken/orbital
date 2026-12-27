import {MathUtils,Vector3} from 'three'
import {Build,TAU,type Paint,type XYZ,V} from './mesh'
import {annulus} from './fittings/rings'
import {cover,metal} from './fittings/mechanical'
import {spot,write} from './fittings/lettering'
import {sheet} from './fittings/flexible'

const cloth=0xe9e1cf,hem=0xd3c7b0,grip=0xe8aa21,cap=0x25463a
const surface=(color:Paint)=>color===cap?'rubber':color===grip?'grip':'soft'
const rounded=(v:number,power:number)=>Math.sign(v)*Math.abs(v)**power

// Sample along the fabric, keeping separate folds over each joint. Each
// pair gives the fraction of the length and the local radius multiplier.
const sections=[
  [0,1.06],[.13,1.05],[.17,.98],[.21,1.06],[.27,1.02],[.31,.96],[.35,1.043],
  [.4,.99],[.45,.922],[.49,1.047],[.53,.951],[.59,1.02],[.64,.978],[.69,.913],
  [.73,1.022],[.79,.947],[.827,.964],[.85,.89],[.91,.809],[.96,.607],[.992,.301],
]
function finger(b:Build,base:XYZ,length:number,radius:number,yaw:number,curl:number,phase:number,thumb=0){
  const at=V(base),rows:XYZ[][]=[]
  const smooth=MathUtils.smoothstep
  const direction=(t:number)=>{
    const turn=thumb?thumb*(.937-1.34*smooth(t,.09,.92)):yaw
    const angle=thumb?.408+curl*smooth(t,.12,.77):.175+curl*(
      .214*smooth(t,0,.22)+.65*smooth(t,.26,.56)+.445*smooth(t,.56,.8))
    return new Vector3(Math.sin(turn)*Math.cos(angle),-Math.sin(angle),Math.cos(turn)*Math.cos(angle))
  }
  for(const [i,[t,scale]] of sections.entries()){
    if(i){
      const start=sections[i-1][0]
      at.addScaledVector(direction((start+t)*.5),length*(t-start))
    }
    const dir=direction(t),across=new Vector3(dir.z,0,-dir.x).normalize()
    // Oppose the thumb pad to the fingers as the thumb turns inwards.
    if(thumb)across.applyAxisAngle(dir,-thumb*1.22)
    const back=dir.clone().cross(across)
    rows.push(Array.from({length:12},(_,j)=>{
      const a=TAU*j/12,c=Math.cos(a),s=Math.sin(a)
      const fold=i<17?.00091*Math.sin(3*a+phase+t*34)+.00062*Math.cos(a+phase-t*51):0
      const r=radius*scale+fold
      const p=i<17?.83:.97
      return at.clone().addScaledVector(across,r*rounded(c,p)).addScaledVector(back,r*1.022*rounded(s,p))
        .addScaledVector(dir,fold*1.32).toArray()
    }))
  }
  // Narrow strips of bare fabric separate the yellow gripping pads
  // where the fingers flex. The green rubber wraps over the entire tip.
  b.loft(rows,(i,j)=>{
    if(i>=17)return cap
    if(j>=7&&j<11&&(i<7||i>8&&i<13||i>13))return grip
    return i===16?hem:cloth
  },surface,undefined,cap)
}

function gauntlet(b:Build,side:number){
  const inner=-side
  // Distance from cuff, half breadth, half thickness. The hand flattens
  // at the knuckles and fills the gaps between the five overlapping roots.
  const profile=[
    [.01,.057,.054],[.033,.057,.056],[.047,.054,.053],[.055,.056,.055],[.06,.05,.05],
    [.082,.05,.05],[.088,.055,.054],[.096,.056,.05],[.106,.051,.044],[.112,.048,.038],
    [.12,.049,.035],[.127,.05,.036],[.132,.047,.033],[.141,.054,.034],[.153,.055,.033],
    [.159,.053,.031],[.166,.056,.032],[.178,.058,.031],[.18,.058,.031],[.193,.059,.028],
    [.199,.058,.024],[.205,.051,.02],[.209,.039,.014],[.211,.016,.009],
  ]
  const sides=20
  const rows=profile.map(([z,x,y],i)=>Array.from({length:sides},(_,j):XYZ=>{
    const a=TAU*j/sides,c=Math.cos(a),s=Math.sin(a)
    const fold=i===4||i===5?0:.0016*Math.cos(4*a+z*118)+.0011*Math.sin(7*a-z*92)
    const k=MathUtils.smoothstep(z,.092,.18)
    return [(x+fold)*rounded(c,1-.19*k),(y+fold)*rounded(s,1-.3*k)-.004*k,
      z+fold*1.21+k*.004*(inner*c-Math.abs(c))]
  }))
  b.loft(rows,(i,j)=>{
    if(i>=12&&i<22&&j>=12&&j<18&&i!==15&&i!==18)return grip
    return i===17||i===9?hem:cloth
  },surface,undefined,cloth)
  b.detail(()=>{
    for(const j of [0,10])b.cable(rows.slice(8,21).map(row=>row[j]),.00115,hem,'soft',14,4)
  })
  for(const [i,[x,z,length,r,yaw]] of [
    [.042,.184,.094,.0157,.081],[.014,.191,.102,.0159,.024],
    [-.014,.189,.095,.0155,-.036],[-.0405,.18,.081,.0143,-.116],
  ].entries()){
    finger(b,[inner*x,-.006,z],length,r,inner*yaw,.91+i*.072,side*.41+i*1.88)
  }
  finger(b,[inner*.029,-.014,.127],.111,.0196,0,.31,side*1.2,inner)
}

function referenceCard(b:Build){
  // The printed checks wrap around the forearm next to the mirror.
  const at=(x:number,y:number,lift=0):XYZ=>{
    const a=x/.055,r=.055+lift
    return [r*Math.sin(a),r*Math.cos(a),-y]
  }
  sheet(b,10,3,(u,v)=>at((u-.5)*.064,(v-.5)*.058),0xe8e1cd,'soft')
  for(const [i,t] of ['ВЫХОД','1. ОСМОТР','2. ФАЛЫ','3. СВЯЗЬ'].entries()){
    write(b,t,(x,y)=>at(x,y+.0195-i*.013,.00035),.055,.0076,0xe8e1cd,'dark',true)
  }
  for(let i=0;i<=4;i++)sheet(b,10,1,(u,v)=>at((u-.5)*.059,.026-i*.013+v*.0007,.0004),0x655f50,'print',spot())
  for(const s of [-1,1])sheet(b,1,1,(u,v)=>at(s*.029+u*.0007,(v-.5)*.053,.0004),0x655f50,'print',spot())
}

function wrist(b:Build,side:number,outboard:boolean){
  annulus(b,[0,0,.01],.074,.053,.017,metal.silver,'metal',24)
  // Turn the padded cuff back into the bore. The elastic strap pulls
  // down the thinner glove liner beyond it.
  const cuff=[[.069,-.004],[.076,.004],[.078,.011],[.077,.015],[.079,.021],[.08,.04],[.077,.045],[.071,.045],[.056,.031],[.054,.021]]
  b.loft(cuff.map(([r,z])=>Array.from({length:24},(_,i):XYZ=>{
    const a=TAU*i/24,q=r+.0016*Math.sin(a*6+110*z)+.0018*Math.cos(3*a+side)
    return [q*Math.cos(a),q*Math.sin(a),z+.0034*Math.cos(3*a+side)+.0017*Math.sin(a*6)]
  })),i=>i===1||i===4?hem:i>6?0xc4b99f:0xddd3bc)
  const strap=[[.05,.059],[.053,.06],[.053,.082],[.05,.083]]
  b.loft(strap.map(([r,z])=>Array.from({length:24},(_,j):XYZ=>{
    const a=TAU*j/24
    return [r*Math.cos(a),r*Math.sin(a),z]
  })),0x193d78)
  b.at([0,0,.071],()=>b.at([0,.057,0],()=>{
    b.box([0,0,-.006],[.036,.025,.011],0x18366b,'soft')
    cover(b,[0,0,0],.059,.063,.006,0xc3a159,'metal',.004)
    cover(b,[0,0,.001],.054,.058,.002,metal.gun,'metal',.003)
    // Use the same parallax-corrected airlock capture as the faceplates.
    b.box([0,0,.0012],[.051,.055,.001],0xd7dde1,'visor')
    b.detail(()=>{for(const s of [-1,1]){
      b.box([s*.03,0,-.0025],[.009,.033,.004],0xb69c61,'metal')
      for(const y of [-.012,.012])b.disc([s*.032,y,0],.0017,.002,metal.silver,'metal',8)
    }})
  },[-Math.PI/2,0,0]),[0,0,-side*(outboard?.76:1.07)])
  if(!outboard)b.detail(()=>b.at([0,0,.073],()=>referenceCard(b),[0,0,side*.48]))
}

// Local +Z runs along the arm and +Y faces the back of the glove.
export function orlanGlove(b:Build,side:number,outboard:boolean){
  b.at([0,0,0],()=>{
    gauntlet(b,side)
    wrist(b,side,outboard)
  },[0,0,-side*(outboard?.94:1.015)])
}
