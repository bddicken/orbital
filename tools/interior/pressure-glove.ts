import {BufferGeometry,Float32BufferAttribute,MathUtils,Matrix4,Vector3} from 'three'
import {Build,TAU,palette as p, type Paint, type XYZ} from './mesh'
import {cuffSeat,wristMirror} from '../emu/mirror'

const porcelain=0xe5e4df,protective=0xc8c4b7,thread=0xd4cbb7
export interface GlovePattern {
  palm:number
  grip:number
  cloth:number
  cuff:(b:Build)=>void
}
const emu:GlovePattern={palm:0x81878a,grip:0x92989a,cloth:porcelain,cuff:gauntlet}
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
const sheet=(columns:number,lines:number,point:(u:number,v:number)=>XYZ)=>
  Array.from({length:lines+1},(_,j)=>Array.from({length:columns+1},(_,i)=>point(i/columns,j/lines)))

// Right hand in its own frame. -Z runs down the fingers and +Y faces out
// of the back of the hand. The left hand is reflected at runtime. All
// poses use the same topology, including fabric and the silicone ridges.
function finger(b:Build,grasp:number,k:number,openRail:boolean,depth:(v:Vector3)=>number,{palm,grip,cloth:backing}:GlovePattern){
  const thumb=k===4
  const baseX=[-.0425,-.0137,.0151,.0414,-.029][k]
  const wrap=smoothstep(grasp,.58,1)
  const baseZ=blend([.079,.084,.079,.069,.018][k],[.083,.085,.084,.081,.018][k],wrap)
  const span=blend([.106,.112,.108,.09,.116][k],[.119,.122,.119,.113,.119][k],wrap)
  const width=[.0153,.01525,.01436,.01341,.0189][k]
  const splay=[-.136,-.012,.082,.231,-.7][k]
  const offset=[.0038,.0052,.0031,-.0021,-.016][k]
  const n=90,m=thumb?24:20,heel=thumb?16:0
  const tangent=new Vector3(),left=new Vector3(),back=new Vector3()
  const center=new Vector3(baseX,offset,-baseZ)
  const cloth:XYZ[][]=[],stripes:XYZ[][]=[]
  const flexion=1.17+k*.034
  // Space the last rings by arc length over the rounded fingertips.
  const tipRows=9
  const sample=(i:number)=>i<=n-tipRows?i/n:1-tipRows/n*(1-Math.cos((n-i)*Math.PI/(2*tipRows)))
  for(let i=-heel;i<=n;i++){
    const t=sample(i)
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
    if(i>0)center.addScaledVector(tangent,span*(t-sample(i-1)))
    else center.set(baseX-.121*t,offset-.062*t,-baseZ+.039*t)
    left.set(Math.cos(yaw),0,Math.sin(yaw))
    back.crossVectors(left,tangent)
    const cap=smoothstep(t,.811,1)
    const tip=Math.sqrt(Math.max(.0016,1-sq(Math.max(0,t-.829)/.171)))
    const shape=width*(1+.118*bell(t-.126,.213)+(thumb?.224*bell(t,.221):0)-.057*bell(t-.411,.051)
      -.038*bell(t-.686,.043)-.059*t)*tip
    const rib=(.47-.47*Math.cos(t*TAU*20)-.058*Math.cos(t*TAU*40))
      *(thumb?smoothstep(t,-.16,-.04):smoothstep(t,.052,.12))*(1-smoothstep(t,.718,.797))
    const inner:XYZ[]=[],outer:XYZ[]=[]
    for(let j=0;j<m;j++){
      const a=-TAU*j/m+(thumb?-.417:0)
      const x=Math.cos(a),y=Math.sin(a)
      const isBack=smoothstep(y,-.119,.15)
      // Oblique creases pull straighter on the outside of a bent
      // knuckle. Leave the silicone section in contact with the grip.
      const fold=TAU*(t*12.8+.14*k+.32*x+.23*Math.sin(2*a+8*t)+.21*Math.sin(15*t+k))
      const gather=.00072*Math.sin(fold)-.00031*Math.cos(2*fold)+.00038*Math.sin(t*64+3*a+.59*k)
      const edge=.00062*Math.sin(72*t+1.47*Math.sin(a+2*t))+.00042*Math.sin(t*97+2*a+.11*k)
      const gusset=blend(edge,gather*(1-.45*wrap*bell(t-.49,.16)),thumb?0:smoothstep(y,.03,.51))
      const crease=-.00083*bell(t-.426-.036*x,.021)-.00072*bell(t-.672-.012*x,.034)
      const drift=blend(crease*.63+rib*.00132,gusset+crease,isBack)
      const radius=shape+drift*(1-cap)*(1-t*.23)
      // The coating spreads into the thumb pad near the heel of the hand.
      const flare=thumb?.41*bell(t-.034,.246)*smoothstep(x,-.21,.88):0
      const at=center.clone()
        .addScaledVector(left,x*radius*(1+flare))
        .addScaledVector(back,y*radius*(thumb?1.05:1.101))
      inner.push(at.toArray())
      outer.push(at.clone().addScaledVector(left,x*.00073).addScaledVector(back,y*.00073).toArray())
    }
    cloth.push(inner)
    stripes.push(outer)
  }
  // Tuck the finger gusset into the knuckle panel.
  const start=cloth[0]
  const inset=(u:number):XYZ[]=>start.map(([x,y,z])=>[
    x*(1-u*.19),y*(1-u*.25),z+.026*u,
  ])
  if(!thumb)cloth.unshift(inset(1),inset(.53))
  b.loft(cloth,(i,j)=>{
    const t=(i-(thumb?heel:2))/n
    if(t>.788)return grip
    if(t>.759||j===0||j===m/2)return thread
    if(j<m/2){
      if((thumb?Math.abs(t-.147)<.009:t<.063)||Math.abs(t-.41)<.015||Math.abs(t-.672)<.012)return thread
      return palm
    }
    return backing
  },color=>color===palm||color===grip?'rubber':'soft',undefined,grip)
  // Trace the moving junction with the lower palm pad. Join each
  // rib to the binding, including when the thumb is opposed.
  if(thumb){
    const seam=Array.from({length:17},(_,i):XYZ=>{
      const u=.225*m*(1-i/16),j=Math.floor(u)
      const at=(r:number)=>new Vector3(...cloth[r][j]).lerp(new Vector3(...cloth[r][j+1]),u-j)
      let a=at(0),d=depth(a)
      for(let r=1;r<=heel+30;r++){
        const c=at(r),e=depth(c)
        if(e<=0){
          a.lerp(c,d/(d-e))
          break
        }
        a=c;d=e
      }
      a.y-=.0013
      return a.toArray()
    })
    const binding=seam.map((v,i):XYZ=>v.map((x,k)=>
      .4*x+.23*((seam[i-1]??v)[k]+(seam[i+1]??v)[k])+.07*((seam[i-2]??v)[k]+(seam[i+2]??v)[k])
    ) as XYZ)
    const [x,y,z]=binding[0]
    const [u,v,w]=binding.at(-1)!
    b.cable([[x,y+.004,z+.002],...binding,[u,v+.004,w]],.00178,thread,'soft',36,8)
  }
  for(const j of [0,m/2]){
    const seam=stripes.slice(0,70+heel).filter((_,i)=>i%3===0).map(row=>row[j])
    b.cable(seam,.00074,protective,'soft',32,5)
  }
}

function hand(b:Build,curl:number,{palm,cloth:porcelain}:GlovePattern){
  const m=36,pitch=.00655
  const cut=(x:number)=>.0514-.022*x-.0027*Math.sin(3*x+1.13)
  const length=(x:number)=>.139-.012*x*x-.005*x
  const bias=(x:number)=>-.005*x-.0012*Math.sin(2*x)
  const surface=(t:number,a:number):XYZ=>{
    const x=signPow(Math.cos(a),.768),y=signPow(-Math.sin(a),.742)
    const width=.047+.013*smoothstep(t,.081,.53)-.002*smoothstep(t,.662,.984)
    const d=-.027+t*length(x)
    const height=.035-.012*t+.003*bell(t-.44,.25)
    const cap=Math.sqrt(Math.max(.002,1-sq(Math.max(0,t-.832)/.168)))
    const wrinkled=.00085*Math.sin(a*9+13*t)+.00056*Math.sin(a*4+45*t)+.00028*Math.sin(a*7+58*t)
    const dist=d-cut(x)
    const phase=(dist>=0?dist:d-bias(x))/pitch
    const wave=Math.sin(TAU*phase)
    const gripWave=(.00116*wave+.00016*Math.cos(2*TAU*phase))*smoothstep(Math.abs(dist),.001,.0032)
    const ridges=blend(gripWave,wrinkled,smoothstep(y,-.16,.074))
    return [x*(width+ridges*.471)*cap,y*(height+ridges)*cap+.003*t-.0062*x*x,blend(-d,-.1117,smoothstep(t,.993,1))]
  }
  // Cut both ribbed pads on the bias. Use a row at each sixth of a
  // ridge, ending at the binding or the fingers. The columns need
  // different counts to stay in phase across the diagonal seam.
  const skin=new BufferGeometry(),points:number[]=[]
  const faces=new Map<Paint,number[]>()
  const columns=Array.from({length:m+32},(_,j)=>{
    const q=Math.PI*(j<=m?j/m:1+(j-m)/32)
    const x=j<=m?Math.cos(q)*(1-.083*sq(Math.sin(q))):signPow(Math.cos(q),.768)
    const a=j<=m?Math.acos(signPow(x,1/.768)):q
    const end=length(x)-.027
    const vertex=(d:number)=>{
      const id=points.length/3
      points.push(...surface((d+.027)/length(x),a))
      return id
    }
    const band=(lo:number,hi:number,zero:number)=>{
      const column=[{id:vertex(lo),step:-Infinity}]
      const step=j<=m?pitch/6:.0025
      for(let k=Math.ceil((lo-zero+.00045)/step);zero+k*step<hi-.00045;k++)
        column.push({id:vertex(zero+k*step),step:k*step})
      column.push({id:vertex(hi),step:Infinity})
      return column
    }
    const wrist=band(-.027,cut(x)-.0012,bias(x))
    const fingers=band(cut(x)+.0012,end,cut(x))
    return [wrist,[wrist.at(-1)!,fingers[0]],fingers]
  })
  for(let j=0;j<columns.length;j++)for(const [k,a] of columns[j].entries()){
    const color=j===0||j===m||k===1&&j<m?thread:j<m?palm:porcelain
    if(!faces.has(color))faces.set(color,[])
    const indices=faces.get(color)!,d=columns[(j+1)%columns.length][k]
    let r=0,s=0
    while(r<a.length-1||s<d.length-1){
      const advance=s===d.length-1||r<a.length-1&&a[r+1].step<=d[s+1].step
      indices.push(a[r].id,d[s].id,advance?a[++r].id:d[++s].id)
    }
  }
  const end=points.length/3
  points.push(0,.003,-.112)
  for(let j=0;j<columns.length;j++){
    const next=(j+1)%columns.length
    faces.get(j<m?palm:porcelain)!.push(end,columns[j][2].at(-1)!.id,columns[next][2].at(-1)!.id)
  }
  skin.setAttribute('position',new Float32BufferAttribute(points,3))
  skin.setIndex([...faces.values()].flat())
  skin.computeVertexNormals()
  for(const [color,indices] of faces)b.piece(skin.setIndex(indices),new Matrix4(),color,color===palm?'rubber':'soft')
  skin.dispose()
  for(const side of [-1,1]){
    const seam:XYZ[]=[]
    for(let i=0;i<=16;i++)seam.push(surface(i/17,side>0?0:Math.PI))
    b.cable(seam,.0017,thread,'soft',22,6)
  }
  // ISS075-E-0253533. The bias of the material runs diagonally over
  // the knuckles. Draw the binding down to the hand at the edges. A
  // single smooth sheet shares the normals between adjacent pleats.
  const panel=(u:number,v:number):XYZ=>{
    const w=u-.5
    const t=.318+.489*v+.021*w-.057*w*w*v
    const a=TAU*(.75+w*(.22+.023*v-.019*Math.pow(2*v-1,8)))
    const [x,y,z]=surface(t,a)
    const edge=Math.min(u,1-u,v,1-v)
    const line=v-.247*w-.032*Math.sin(7*u+3*v)
    const pleats=.00176*bell(line-.728,.041)-.00092*bell(line-.651,.029)
      +.0013*bell(line-.467,.047)-.0006*bell(line-.396,.042)
      +.00058*Math.cos(TAU*(6.6*v+.78*u)+.74*Math.sin(11*u-4*v))
    const lift=.0026+.0006*Math.cos(9*u-6*v)+pleats*(1-.38*curl)
    return [x,y+.00062+.00077*bell(edge-.04,.026)+lift*smoothstep(edge,.027,.169),z]
  }
  b.lining(sheet(28,36,panel),(i,j)=>i===0||j===0||i===35||j===27?0xd6d1c3:porcelain,
    'soft',{open:true})
  for(const s of [0,1]){
    b.cable(Array.from({length:25},(_,j)=>panel(s,j/24)),.00144,thread,'soft',30,6)
    b.cable(Array.from({length:25},(_,j)=>panel(j/24,s)),.00128,0xdad7cb,'soft',28,6)
  }
  // Signed height over the silicone at the base of the thumb.
  return ({x,y,z}:Vector3)=>{
    let u=x/.057,t=0
    for(let k=0;k<3;k++){
      t=(.027-z)/length(u)
      u=MathUtils.clamp(x/(.047+.013*smoothstep(t,.081,.53)),-1,1)
    }
    return y-surface(t,Math.acos(signPow(u,1/.768)))[1]
  }
}

function gauntlet(b:Build){
  // The cuff flares over the disconnect. Tuck the last few millimetres
  // of the rolled hem back underneath the cloth, against the wrist ring.
  const shell=(t:number,a:number):XYZ=>{
    const end=smoothstep(t,.571,.962),hem=smoothstep(t,.956,1)
    const band=.0012*bell(t-.2,.022)+.0013*bell(t-.493,.019)+.002*bell(t-.948,.021)
    const radius=.052+.022*smoothstep(t,.028,.392)+.005*Math.sin(t*Math.PI)+.0102*end-.016*hem
    const fold=(.0022*Math.sin(a*6+9*t)+.0022*Math.sin(a*9-4*t)+.0016*Math.sin(a*15+5*t))*(1-.58*end)
    const grain=.00088*Math.sin(t*34+5*a)+.00066*Math.cos(13*a-42*t+.83*Math.sin(5*a+17*t))
    const ring=radius+fold+band+grain
    const z=.131*t-.011+.009*end-.012*hem+(.0026+.002*end)*Math.cos(a*4+.314)+.0015*Math.cos(a*9+6*t)
    return cuffSeat([Math.cos(a)*ring,Math.sin(a)*(ring*(.774+.216*t))-.002,z])
  }
  b.loft(rows(56,72,shell),(i,j)=>i===11||i===51||i===52||j===3||j===39?0xd3d0c4:0xe6e5e0)
  for(const t of [.2,.923,.959]){
    b.cable(Array.from({length:73},(_,j)=>shell(t,TAU*j/72)),t>.94?.00181:.00098,t>.94?p.white:0xd9d3c6,'soft',78,6)
  }
  // A double row of puckered elastic. Phase varies across the elastic
  // strip and the gathers disappear where the hem turns into the glove.
  b.loft(rows(13,230,(t,a)=>{
    const [x,y,z]=shell(.137*t,a)
    const cinch=.012*(1-smoothstep(t,0,.2))+.004*smoothstep(t,.84,1)
    const lip=.00175*bell(t-.32,.165)+.00181*bell(t-.743,.183)
    const phase=46*a+.49*Math.sin(12*a+9*t)+1.12*Math.sin(5*a-8*t)
    const crest=.00094*Math.cos(phase)+.00048*Math.cos(27*a-9*t)+.00037*Math.sin(38*a+8*t)
    const r=lip+.00139+crest-cinch
    return [x+r*Math.cos(a),y+r*Math.sin(a),z-.004+.00051*Math.sin(phase+3*t)]
  }),i=>i===6?0xcfc9ba:porcelain)

  // Position the heater pulls and their stitched openings in cuff
  // coordinates. Sew the folded edges into the openings.
  const point=(t:number,a:number,h:number):XYZ=>{
    const [x,y,z]=shell(t,a)
    return [x+h*Math.cos(a),y+h*Math.sin(a),z]
  }
  for(const marked of [false,true]){
    const axis=Math.PI/2+(marked?-.246:.366)
    const patch=(u:number,v:number)=>point(.373+.156*(.5-v),axis+.297*(.5-u),
      -.001+.0032*smoothstep(Math.min(u,v,1-u,1-v),0,.22))
    b.lining(sheet(10,10,patch),(i,j)=>i===1||i===8||j===1||j===8?0xc0b9a6:0xd3cdbf,'soft',{open:true})
    b.lining(sheet(6,4,(u,v)=>point(.368+(marked?.08:.107)*(.5-v),axis+(marked?.203:.109)*(.5-u),.0024)),0x8d8471,'soft',{open:true})
    const tab=(u:number,v:number,back=0)=>{
      const bend=smoothstep(v,0,.34)
      const rise=.0085*bend+.0036*v+.0018*Math.sin(Math.PI*v)-.002
      const a=axis+(marked?.193*(.5-u)-.046*v:.032*(.5-u)+.309*v)
      const t=marked?.349+.052*(1-bend)-.103*v+.017*(u-.5)*v:.375-.023*v-.098*(u-.5)
      return point(t,a,rise+.0013*Math.sin(3*u+v)-back*.0025)
    }
    b.lining(sheet(6,12,(u,v)=>tab(u,v)),marked?0xffffff:0xcabca0,marked?'print':'soft',{open:true})
    b.lining(sheet(6,12,(u,v)=>tab(1-u,v,1)),0xc2b599,'soft',{open:true})
    for(const s of [0,1]){
      b.lining(sheet(1,12,(u,v)=>tab(s,v,s?u:1-u)),0xd1c5ab,'soft',{open:true})
      b.cable(Array.from({length:13},(_,j)=>tab(s,j/12,.27)),.00083,0xd7cbae,'soft',12,5)
    }
    b.lining(sheet(6,1,(u,v)=>tab(u,1,v)),thread,'soft',{open:true})
    b.cable(Array.from({length:7},(_,i)=>tab(i/6,1,.5)),.00133,thread,'soft',7,6)
  }
  // Small loop of bound webbing on the thumb side of the gauntlet.
  b.lining(sheet(9,8,(u,v)=>point(.619-.135*v,2.62+.329*(.5-u),
    -.0009+.004*smoothstep(Math.min(u,v,1-u,1-v),0,.23))),p.padded,'soft',{open:true})
  b.cable([[.58,-.093,-.003],[.598,-.091,.008],[.631,-.065,.015],[.648,0,.017],
    [.633,.065,.015],[.598,.091,.008],[.58,.093,-.003]].map(([t,a,h])=>point(t,2.62+a,h)),.0028,0xcfc3a4,'soft',22,8)

  for(const [z,r,w,tint] of [[.109,.073,.009,p.alum],[.119,.073,.014,0x355e77],[.128,.074,.004,p.silver],[.138,.075,.016,0x375d76],[.148,.071,.006,p.gray]]){
    b.disc([0,-.003,z],r,w,tint,'metal',64)
  }
  for(let k=0;k<24;k++){
    const a=TAU*k/24
    b.at([Math.cos(a)*.073,-.003+Math.sin(a)*.073,.138],()=>{
      b.box([0,0,0],[.006,.012,.012],0x547084,'metal',.002)
      if(k%3===0)b.rod([0,0,-.015],[.002,0,-.015],.003,p.alum,'metal',6)
    },[0,0,a])
  }
  b.box([0,.071,.135],[.018,.007,.019],0xbab9af,'metal',.003)
  b.box([0,.076,.137],[.007,.004,.013],p.red)
  wristMirror(b,shell)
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
export function pressureGlove(grasp:number,openRail=false,pattern=emu){
  const b=new Build()
  const depth=hand(b,openRail?0:smoothstep(grasp,.22,1),pattern)
  for(let i=0;i<5;i++)finger(b,grasp,i,openRail,depth,pattern)
  pattern.cuff(b)
  return b
}

