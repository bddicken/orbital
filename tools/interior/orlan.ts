import {CatmullRomCurve3} from 'three'
import {Build,type Paint,type XYZ,Random,palette as p,V,TAU,Z,Y} from './mesh'
import {label} from './atlas'
import {glove} from './emu'
import {terminal} from './harness'
import {annulus,turned} from './fittings/rings'
import {sheet} from './fittings/flexible'
import {lever,manometer,pin,tag} from './fittings/minilab'
import {metal as m} from './fittings/mechanical'
import {write} from './fittings/lettering'

const ivory=0xe0d7c1,cream=0xcdc3ab,silver=0xb2b2a8
const rubber=0x292823
const blue=0x204b90,red=0xae3433

// A loose restraint layer on a jointed pressure garment. Recess the
// concertina folds on the inside of a bend, then place the suit stripe
// on top of the same points to avoid intersections at the elbow.
function limb(b:Build,r:Random,at:XYZ[],radii:number[],stripe:number){
  const curve=new CatmullRomCurve3(at.map(V))
  const n=Math.round(curve.getLength()*84)
  const frame=curve.computeFrenetFrames(n,false)
  const phase=r.range(0,TAU)
  const sides=22
  const rows:XYZ[][]=[]
  let band=0
  for(let k=0;k<=n;k++){
    const t=k/n,pt=curve.getPointAt(t)
    const s=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(s))
    const size=radii[i]+(radii[i+1]-radii[i])*(s-i)
    const bend=frame.tangents[Math.min(n,k+1)].clone().sub(frame.tangents[Math.max(0,k-1)])
    const ring:XYZ[]=[]
    let front=-Infinity
    for(let j=0;j<sides;j++){
      const a=j*TAU/sides
      const normal=frame.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[k],Math.sin(a))
      const compression=Math.max(0,normal.dot(bend))
      const ripple=(.0056+.008*compression)*Math.cos(2.196*k+Math.sin(a*3+k*.51)+.727*Math.cos(phase+a+k*.28))+
        .0037*Math.sin(phase+5*a+.82*k)+.002*Math.sin(a*3-k*1.51)
      const d=size+ripple-.009*compression
      if(k===0&&normal.z>front){front=normal.z;band=j}
      ring.push(pt.clone().addScaledVector(normal,d).toArray())
    }
    rows.push(ring)
  }
  b.loft(rows,(k,j)=>{
    const t=(k+.5)/n
    return j===band||(t>.237&&t<.299)||t>.93?stripe:(t>.62?0xdbd1ba:ivory)
  })
  return frame.tangents[n]
}
// Elastic cover gathered over a tether or hose. The ruffles are in the
// silhouette, so they stay visible when the light is flat.
export function gathered(b:Build,path:XYZ[],radius:number,tint:Paint,pitch=.0165,sides=8){
  const curve=new CatmullRomCurve3(path.map(V)),n=Math.round(curve.getLength()/pitch)*2
  const frame=curve.computeFrenetFrames(n,false)
  const rows:XYZ[][]=[]
  for(let k=0;k<=n;k++){
    const at=curve.getPointAt(k/n)
    rows.push(Array.from({length:sides},(_,j)=>{
      const a=TAU*j/sides,r=radius*(k%2?1.1:.9)*(1+.09*Math.sin(a*2+k*.7)+.05*Math.sin(k*1.9+j))
      return at.clone().addScaledVector(frame.normals[k],r*Math.cos(a)).addScaledVector(frame.binormals[k],r*Math.sin(a)).toArray()
    }))
  }
  b.loft(rows,tint,'soft')
}
// Locking tether hook: a flat body with an open gate and a swivel.
export function hook(b:Build,at:XYZ,angle:XYZ,tint:Paint=m.silver,scale=1){
  b.at(at,()=>{
    const q=(x:number,y:number):XYZ=>[x*scale,y*scale,0]
    b.cable([q(-.004,0),q(-.017,.022),q(-.017,.062),q(-.003,.082),q(.015,.074),q(.02,.052)],.0052*scale,tint,'metal',14,6)
    b.rod(q(.019,.053),q(.008,.004),.0042*scale,m.nickel,'metal',7)
    b.box([.001*scale,-.008*scale,0],[.026*scale,.026*scale,.012*scale],tint,'metal')
    b.disc([.001*scale,-.028*scale,0],.0085*scale,.012*scale,m.tungsten,'metal',10)
  },angle)
}

function helmet(b:Build,id:number){
  b.at([0,.478,.08],()=>{
    b.sphere([0,.021,-.02],[.205,.216,.198],ivory,'soft')
    // Fabric hood with a stiff brow. It wraps over the top of the shell
    // and overhangs the visor.
    const hood:XYZ[][]=[]
    for(let k=0;k<=8;k++){
      const t=k/8,z=.176-.3*t,lift=.018*Math.sin(Math.PI*Math.min(1,t*1.3))
      hood.push(Array.from({length:30},(_,j):XYZ=>{
        const front=j<=21,u=front?j/21:1-(j-21)/9,a=(-.12+1.24*u)*Math.PI
        const r=(front?.226:.196)+(front?lift:0)+(front?.0035*Math.sin(j*2.3+k*1.7):0)
        return [r*Math.cos(a)*.97,.03+r*Math.sin(a)*1.02,z+(front?0:.004)]
      }))
    }
    b.loft(hood.reverse(),(k)=>k===7?cream:ivory,'soft')
    turned(b,[0,.007,0],[[.176,.1],[.176,.168],[.171,.19],[.163,.196],[.156,.19],[.152,.16],[.152,.1]],0xd3d5d0,'metal',36)
    b.hoop([0,.007,.186],.1575,.0055,rubber,'rubber',44)
    // The gold visor is a mirror, so its curve needs many more rows than
    // the cloth around it.
    const glass:XYZ[][]=[]
    for(let k=0;k<=12;k++){
      const t=.012+Math.PI/2*(k/12)*1.06
      glass.push(Array.from({length:40},(_,j):XYZ=>[.1545*Math.sin(t)*Math.cos(TAU*j/40),.007+.1525*Math.sin(t)*Math.sin(TAU*j/40),.158+.112*Math.cos(t)]))
    }
    b.loft(glass,0xb68339,'visor')
    b.disc([0,.007,.2698],.0025,.0005,0xb68339,'visor',8)
    // Lamps, camera and spare battery on either side of the visor.
    for(const s of [-1,1])b.at([s*.198,.07,.118],()=>{
      b.box([0,.01,-.012],[.068,.186,.078],ivory,'soft',.015)
      b.box([0,.012,.031],[.058,.156,.012],0xc3c5c0,'metal',.004)
      b.box([0,.075,.041],[.05,.036,.02],0xd9d6ca,'paint',.004)
      b.disc([0,.076,.0515],.0085,.003,m.black,'polymer',12)
      for(const [i,y] of [.026,-.028].entries()){
        turned(b,[0,y,.036],[[.0215,0],[.0215,.007],[.0185,.008],[.008,.001],[0,.001],[0,0]],i?0xe0e2df:0xd4d6cf,'metal',16)
        b.disc([0,y,.0385],.006,.003,i?m.ceramic:0xe6dfa2,'polymer',8)
      }
      b.detail(()=>{
        for(const k of [-1,1])for(const y of [-.056,.0,.051])pin(b,k*.024,y,.037,.0024)
        b.disc([0,.026,.0442],.0205,.001,0xdfe5e6,'instrumentGlass',16)
        b.disc([0,-.028,.0442],.0205,.001,0xdfe5e6,'instrumentGlass',16)
      })
      b.box([-s*.008,-.115,.016],[.032,.056,.026],0xd8d9d3,'paint',.004)
      for(const y of [-.102,-.128])b.disc([-s*.008,y,.03],.0085,.004,0xeceadd,'polymer',10)
      b.cable([[s*.02,-.1,-.01],[s*.032,-.15,-.01],[s*.03,-.22,-.04],[s*.018,-.31,-.11]],.0085,0xbab29c,'soft',14,7)
    },[-.1,s*.3,0])
    b.box([0,.236,.13],[.12,.03,.05],0xe8e6de,'paint',.008)
    b.box([.092,.226,.146],[.04,.032,.05],0x22262a,'polymer',.005)
    b.detail(()=>{
      tag(b,[0,.236,.1552],.06,.013,'№ '+(id===1?5:4),'#e6e4dc')
      for(let i=0;i<9;i++){const a=(.08+.84*i/8)*Math.PI;pin(b,.193*Math.cos(a),.025+.19*Math.sin(a),.174,.0032)}
    })
    b.at([0,-.159,.037],()=>{
      b.hoop([0,0,0],.176,.014,silver,'metal',42)
      b.hoop([0,0,.027],.174,.021,cream,'soft',38)
    },[Math.PI/2,0,0])
  },[.091,0,0])
}
function controller(b:Build,stripe:number,id:number,wall:number){
  // Chest pack with its snap tabs, emblem and pressure relief valve.
  b.box([-.076,.144,.202],[.186,.193,.09],ivory,'soft',.03)
  for(let i=0;i<6;i++)b.box([-.146+i*.0285,.2395,.243],[.022,.034,.012],0xe9e8e2,'polymer',.003)
  b.detail(()=>{for(let i=0;i<6;i++)b.box([-.146+i*.0285,.242,.2505],[.012,.017,.003],0xc9cac4,'polymer')})
  b.box([-.076,.177,.25],[.124,.075,.007],stripe===blue?0x244a86:0x7b2b2e,'soft',.003)
  b.box([-.076,.177,.2522],[.115,.067,.006],0x1f4682,'soft',.0025)
  b.decal([-.076,.158,.2556],.1,.022,label('РОССИЯ','#1f4682','#f1eede',84,20))
  b.hoop([-.08,.19,.2555],.0145,.0017,0xeceadf,'soft',18)
  b.detail(()=>{
    for(let i=0;i<5;i++)b.disc([-.118+i*.021+(i>2?.014:0),.193+.008*Math.sin(i*2),.2556],.0021,.001,0xe4b93f,'soft',5)
    b.at([-.077,.192,.2562],()=>b.box([0,0,0],[.004,.036,.001],0xc23a35,'soft'),[0,0,-.6])
  })
  turned(b,[-.076,.09,.244],[[.0245,0],[.0245,.007],[.019,.01],[.017,.004],[0,.004],[0,0]],0xf0efe9,'polymer',22)
  b.disc([-.076,.09,.2505],.011,.006,0xe6e5de,'polymer',14)
  b.at([.064,.222,.236],()=>{
    b.box([0,0,0],[.1,.03,.003],0xf2f1ea,'soft')
    b.detail(()=>tag(b,[0,0,.0019],.094,.025,'ОРЛАН-МКС  №'+(id===1?5:4),'#f1f0e9'))
  },[0,.22,-.08])
  // Oxygen controls: the main and reserve lever with its red lanyard,
  // and the cooling selector behind its marked window.
  b.box([.103,.152,.2],[.13,.1,.052],0xe2dac6,'soft',.012)
  b.box([.082,.155,.2285],[.062,.078,.007],0xe7e5dc,'polymer',.003)
  b.box([.147,.155,.2285],[.05,.078,.007],0xf0efe9,'polymer',.003)
  b.rod([.147,.155,.215],[.147,.155,.239],.021,m.black,'polymer',18)
  b.box([.147,.155,.2405],[.006,.034,.006],m.ceramic,'polymer')
  b.box([.079,.166,.236],[.013,.04,.009],m.nickel,'metal',.003)
  b.cable([[.079,.185,.238],[.075,.2,.255],[.07,.165,.263],[.074,.127,.256],[.081,.108,.242]],.0055,0xc2322b,'soft',14,6)
  b.detail(()=>{
    tag(b,[.082,.184,.2323],.056,.011,'АВАР  ОТКЛ','#e5e3da')
    tag(b,[.082,.126,.2323],.052,.011,'ОСН   РЕЗ','#e5e3da')
    tag(b,[.147,.186,.2323],.044,.0115,'ТЕПЛО','#efeee8','#b5352b')
    tag(b,[.147,.124,.2323],.044,.0115,'ХОЛОД','#efeee8','#2a5796')
    for(let i=0;i<5;i++)b.at([.147,.155,.2325],()=>b.box([.0243,0,0],[.005,.0015,.001],m.gun),[0,0,.9+i*.35])
  })
  b.box([.166,.071,.186],[.05,.05,.03],0xb9b6a9,'metal',.005)
  manometer(b,[.17,.071,.2],.023,.4,{unit:'кгс/см²',top:0.6,name:'СКАФАНДР'})
  // Lower control unit
  b.at([0,-.006,.22],()=>{
    b.box([0,0,0],[.337,.097,.079],0xb9b6a9,'metal',.011)
    b.box([0,.009,.042],[.124,.068,.017],0x505754,'metal',.005)
    b.box([0,.014,.0515],[.088,.034,.003],0x141a17,'polymer')
    b.decal([0,.014,.0533],.076,.026,label('РО₂ 0,40','#1c2620','#9fd58d',90,31))
    b.detail(()=>{
      tag(b,[0,-.0115,.0509],.07,.0095,'РЕЖИМ','#505754','#e2e2d6')
      for(let i=-1;i<2;i++)lever(b,i*.034,-.036,.0395,i!==0)
    })
    for(const s of [-1,1]){
      terminal(b,[s*.128,-.001,.046],.023,s===1?stripe:p.alum)
      b.box([s*.078,-.006,.05],[.019,.048,.019],0x847d6a,'metal')
      b.disc([s*.076,0,.067],.009,.017,0xe7e2d5,'paint',10)
      b.rod([s*.161,-.052,.068],[s*.161,.049,.068],.006,p.alum)
    }
    b.rod([-.161,-.054,.071],[.161,-.054,.071],.006,p.alum)
  },[-.481,0,0])
  // Safety tethers in gathered covers. The hooks are parked on the belt.
  gathered(b,[[-.124,-.03,.306],[-.12,-.09,.36],[-.06,-.23,.372],[.03,-.33,.35],[.14,-.36,.312],[.212,-.3,.25],[.225,-.22,.2]],.0155,stripe)
  b.rod([-.124,.004,.292],[-.124,-.034,.31],.0175,m.nickel,'metal',12)
  hook(b,[.228,-.2,.196],[.1,.5*wall,.3],m.silver,1.05)
  gathered(b,[[-.19,-.16,.19],[-.236,-.28,.235],[-.17,-.42,.27],[-.05,-.46,.255],[.03,-.4,.26],[.04,-.3,.262]],.0125,0xb65d25)
  hook(b,[.041,-.27,.258],[0,.3,-.1],m.silver)
  hook(b,[-.187,-.137,.19],[.2,-.3,.2],0xd5d6d0,1.05)
  // Waist clamp for the tool carrier
  b.box([-.03,-.135,.235],[.07,.082,.028],0xb3b5b0,'metal',.004)
  b.box([-.03,-.135,.257],[.044,.05,.02],0x8b8f8d,'metal',.003)
  b.rod([-.072,-.155,.252],[.012,-.155,.252],.006,m.silver,'metal',10)
  b.detail(()=>{for(const s of [-1,1])for(const k of [-1,1])pin(b,-.03+s*.028,-.135+k*.034,.249,.0036)})
}

const flagRows:[number,Paint][]=[[1,0xf2eee6],[0,0x2a4f9b],[-1,0xc53531]]
// Embroidered flag following the curve of the sleeve.
function sleeveFlag(b:Build,at:XYZ,side:number,R:number){
  b.at(at,()=>{
    const on=(u:number,v:number,lift:number):XYZ=>{const a=u/R;return [R*Math.sin(a),v,R*Math.cos(a)-R+lift]}
    const patch=(w:number,h:number,y:number,lift:number,c:Paint)=>sheet(b,4,1,(u,v)=>on((u-.5)*w,y+(v-.5)*h,lift),c,'soft')
    patch(.094,.078,0,.0012,0xd9a93b)
    b.detail(()=>sheet(b,4,1,(u,v)=>on((u-.5)*.088,.027+(v-.5)*.018,.0022),0xffffff,'print',label('РОССИЯ','#e3c069','#2b2a2c',84,18)))
    for(const [k,c] of flagRows)patch(.086,.0165,-.011+k*.0165,.0022,c)
  },[-.12,side*.74,0])
}

function boot(b:Build,stripe:number){
  b.disc([0,0,.006],.089,.032,stripe,'paint',24)
  const spec:[number,number,number,number][]=[[.012,.09,.09,0],[.05,.086,.098,.008],[.085,.084,.118,.026],[.12,.085,.143,.046],[.15,.083,.15,.052],[.166,.079,.146,.052]]
  b.loft(spec.map(([z,x,y,c])=>Array.from({length:22},(_,j):XYZ=>{
    const a=TAU*j/22,fold=.0022*Math.sin(5*a+z*90)
    return [(x+fold)*Math.cos(a),c+(y+fold)*Math.sin(a),z]
  })),0x687480,'soft')
  const sole=(z:number,k:number)=>Array.from({length:22},(_,j):XYZ=>{const a=TAU*j/22;return [.0815*k*Math.cos(a),.052+.149*k*Math.sin(a),z]})
  b.loft([sole(.16,1.02),sole(.19,1.03),sole(.192,.98)],0x34373a,'rubber')
  b.disc([0,.052,.1905],.06,.002,0x34373a,'rubber',18)
  b.detail(()=>{for(let k=-4;k<=4;k++)b.box([0,.052+k*.029,.193],[.13*Math.sqrt(1-(k/5.2)**2),.013,.005],0x47494b,'rubber')})
  b.box([0,.143,.088],[.09,.012,.026],0x525d68,'soft',.004)
}

// Returns the point where the station umbilical enters the suit.
export function orlan(b:Build,r:Random,id:number){
  const stripe=id===1?red:blue
  b.box([0,.165,-.122],[.429,.782,.234],0xd9cfb8,'soft',.062)
  b.box([0,.244,-.236],[.391,.597,.054],0x9f998d,'metal',.019)
  b.box([0,.088,.021],[.441,.61,.38],ivory,'soft',.129)
  b.sphere([0,.163,.047],[.232,.275,.173],ivory,'soft')
  b.sphere([0,-.156,.063],[.227,.176,.163],0xd4c9b0,'soft')
  for(const s of [-1,1]){
    // Piping along the edge of the backpack that is also the entry door.
    b.cable([[s*.2,-.2,.004],[s*.222,-.1,-.05],[s*.224,.2,-.06],[s*.208,.46,-.06],[s*.14,.545,-.07],[0,.56,-.07]],.0085,stripe,'soft',24,6)
    b.rod([s*.194,-.146,-.123],[s*.188,.423,-.123],.029,0x8f8b80,'metal')
    b.sphere([s*.207,.246,.016],[.134,.133,.133],0xd9cfb8,'soft')
    b.rod([s*.175,.237,.037],[s*.251,.231,.064],.114,0xd9cfb8,'soft',22)
    b.rod([s*.211,.237,.051],[s*.222,.236,.055],.117,p.alum,'metal',28)
    const cuff:XYZ=[s*.283,-.072+(s===id?.113:.012),.321]
    const tangent=limb(b,r,[[s*.238,.231,.066],[s*.294,.144,.104],[s*.352,.006,.129],[s*.349,.001,.225],cuff],[.105,.094,.093,.083,.069],stripe)
    b.face(cuff,tangent,Y,()=>{
      annulus(b,[0,0,.027],.079,.05,.028,p.alum,'metal',20)
      annulus(b,[0,0,.045],.074,.05,.02,cream,'soft',20)
      annulus(b,[0,0,.058],.0735,.05,.013,stripe,'paint',20)
      b.at([0,.015,.157],()=>glove(b,s),[0,s*.096,-s*.984])
      b.box([0,.064,.063],[.088,.027,.114],0xe4dcc7,'soft',.01)
      // Wrist mirror for reading the chest controls, on its strap.
      if(s===id)b.at([0,.081,.05],()=>{
        b.box([0,0,0],[.064,.004,.052],0xb39b4a,'metal',.0018)
        b.box([0,.0028,0],[.055,.002,.044],0xdfe6ea,'machined')
        b.box([0,-.008,0],[.11,.004,.021],stripe===red?blue:stripe,'soft')
      },[.12,0,0])
      else b.detail(()=>b.at([0,.0785,.066],()=>{for(const [i,t] of ['ВЫХОД','1. ОСМОТР','2. ФАЛЫ','3. СВЯЗЬ'].entries())write(b,t,(x,y)=>[x+.004,y+.016-i*.011,0],.056,.0068,0xe8e1cd,'dark',true)},[-Math.PI/2,0,0]))
    })
    const arm:XYZ=[s*.268,.184,.092],n:XYZ=[s*.66,.12,.74],q=.111
    sleeveFlag(b,[arm[0]+n[0]*q,arm[1]+n[1]*q,arm[2]+n[2]*q],s,.1)
    const ankle:XYZ=[s*.137,-.91,.153]
    const leg=limb(b,r,[[s*.101,-.178,.066],[s*.126,-.34,.102],[s*.152,-.537,.132],[s*.151,-.634,.137],ankle],[.118,.122,.109,.101,.086],stripe)
    b.face(ankle,leg,Z,()=>boot(b,stripe))
    b.rod([s*.183,-.096,.119],[s*.217,-.13,.071],.041,0xb5b0a6)
    b.box([s*.16,-.119,.189],[.094,.086,.051],cream,'soft',.013)
    // Thigh pocket: a bellows bag with a flap and two snaps
    b.at([s*.149,-.44,.236],()=>{
      b.box([0,0,-.008],[.112,.15,.046],0xd9cfb6,'soft',.011)
      b.box([0,.054,.012],[.118,.05,.02],ivory,'soft',.007)
      b.detail(()=>{
        for(const k of [-1,1])b.disc([k*.034,.04,.0225],.0055,.0025,m.nickel,'metal',8)
        for(const k of [-1,1])b.box([k*.052,-.012,.0155],[.0012,.11,.0008],0xb3a789,'soft')
        if(s>0)tag(b,[0,-.03,.0158],.05,.018,'ОРЛАН','#d5cbb3','#4b463a')
      })
    },[.07,s*.12,0])
    b.cable([[s*.074,-.079,.182],[s*.197,-.119,.196],[s*.212,-.15,.133],[s*.208,-.175,-.082]],.011,0x696563,'soft',13)
  }
  helmet(b,id)
  controller(b,stripe,id,id)
  for(const y of [-.166,-.14]){
    b.cable([[-.225,y,-.035],[-.204,y,.123],[0,y,.221],[.202,y,.126],[.225,y,-.036]],.013,y<-.15?stripe:0xc7bb9c,'soft',22,7)
  }
  // Station hose for oxygen, water and power, mated on the outboard side.
  const port:XYZ=[id*.232,.03,.122]
  b.rod([id*.19,.03,.11],port,.026,m.silver,'metal',14)
  return {at:b.point(port),n:b.point([id*.9,.0,.42]).sub(b.point([0,0,0])).normalize()}
}
