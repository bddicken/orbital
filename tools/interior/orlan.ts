import {CatmullRomCurve3,Vector3} from 'three'
import {Build,type Paint,type XYZ,Random,palette as p,V,TAU,Z,Y} from './mesh'
import {label} from './atlas'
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
  const sides=20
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
    // Fabric hood with a stiff brow. It wraps over the top of the shell,
    // overhangs the visor and closes behind the head. Piping and tapes
    // are laid on the same surface.
    const hood=(u:number,t:number,off=0):XYZ=>{
      const front=u<=1,a=front?(-.12+1.24*u)*Math.PI:(1.12+.76*(u-1))*Math.PI
      const close=t>.72?Math.sqrt(Math.max(.05,1-((t-.72)/.3)**2)):1
      const lift=front?.018*Math.sin(Math.PI*Math.min(1,t*1.3))+.0034*Math.sin(u*47+t*13)*Math.min(1,t*5)+.0028*Math.sin(u*19-t*31):0
      const r=((front?.226:.196)+lift)*close+off
      return [r*Math.cos(a)*.97,.03+r*Math.sin(a)*1.02,.176-.4*t+(front?0:.004)]
    }
    const span=[...Array.from({length:35},(_,j)=>j/34),...Array.from({length:9},(_,j)=>1+(j+1)/10)]
    const shell=(t:number,off=0)=>span.map(u=>hood(u,t,off))
    b.loft([.99,.93,.84,.72,.58,.45,.32,.2,.09,0].map(t=>shell(t)),(k)=>k===8?cream:ivory,'soft')
    // Stiff white brow between the cloth and the visor ring
    b.loft([shell(.004),span.map(u=>{const [x,y]=hood(u,0),a=Math.atan2(y-.007,x);return [.177*Math.cos(a),.007+.177*Math.sin(a),.166] as XYZ})],0xe9e8e1,'paint')
    b.detail(()=>{
      b.cable([...span,0].map(u=>hood(u,.012,.001)),.0036,0xd0c8b4,'soft',60,5)
      for(const u of [.27,.5,.73])b.cable(Array.from({length:10},(_,k)=>hood(u,.03+k*.085,.0008)),.0022,0xc6bda6,'soft',18,4)
      for(const t of [.27,.52])b.cable(Array.from({length:21},(_,k)=>hood(.1+.8*k/20,t,.0004)),.0017,0xc6bda6,'soft',30,4)
      // Fastener tapes for the sun shade
      for(const u of [.385,.615])sheet(b,3,3,(x,y)=>hood(u+(x-.5)*.055,.12+y*.1,.0022),0xf0eee6,'soft',undefined,true)
    })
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
    // Camera at the corner of the brow
    b.at([.088,.205,.176],()=>{
      b.box([0,0,0],[.042,.036,.022],0x22262a,'polymer',.005)
      b.disc([0,0,.0125],.0115,.004,m.gun,'metal',16)
      b.disc([0,0,.0148],.008,.0015,0x0c1016,'instrumentGlass',14)
    },[0,0,-.42])
    b.detail(()=>{
      tag(b,[0,.224,.1735],.06,.014,'№ '+(id===1?5:4),'#e6e4dc')
      for(let i=0;i<9;i++){const a=(.08+.84*i/8)*Math.PI;pin(b,.198*Math.cos(a),.018+.2*Math.sin(a),.171,.0032)}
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
      // Return the guard into the console below the suit pressure dial.
      b.rod([s*.161,-.054,.068],[s*.161,.016,.068],.006,p.alum)
      for(const y of [-.034,.016]){
        b.disc([s*.157,y,.04],.009,.009,m.nickel,'metal',10)
        b.rod([s*.157,y,.044],[s*.161,y,.068],.005,p.alum)
      }
    }
    b.rod([-.161,-.054,.071],[.161,-.054,.071],.006,p.alum)
  },[-.481,0,0])
  // Safety tethers in gathered covers. The hooks are parked on the belt.
  gathered(b,[[-.124,-.03,.306],[-.12,-.09,.36],[-.06,-.23,.372],[.03,-.33,.35],[.14,-.36,.312],[.212,-.3,.25],[.225,-.22,.2]],.0155,stripe)
  b.rod([-.124,.004,.292],[-.124,-.034,.31],.0175,m.nickel,'metal',12)
  b.detail(()=>hook(b,[.228,-.2,.196],[.1,.5*wall,.3],m.silver,1.05))
  gathered(b,[[-.19,-.16,.19],[-.236,-.28,.235],[-.17,-.42,.27],[-.05,-.46,.255],[.03,-.4,.26],[.04,-.3,.262]],.0125,0xb65d25)
  b.detail(()=>{
    hook(b,[.041,-.27,.258],[0,.3,-.1],m.silver)
    hook(b,[-.187,-.137,.19],[.2,-.3,.2],0xd5d6d0,1.05)
  })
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
  b.loft([sole(.148,1),sole(.153,1.05),sole(.188,1.06),sole(.192,1),sole(.1925,.03)],0x34373a,'rubber')
  b.detail(()=>{for(let k=-4;k<=4;k++)b.box([0,.052+k*.029,.193],[.13*Math.sqrt(1-(k/5.2)**2),.013,.005],0x47494b,'rubber')})
  // Instep strap with its buckle, laced round behind the heel
  const band=(z:number,k:number)=>Array.from({length:22},(_,j):XYZ=>{const a=TAU*j/22,s=Math.sin(a);return [.0872*k*Math.cos(a),.03+.1235*k*s,z-.016*s]})
  b.loft([band(.082,.99),band(.084,1.025),band(.102,1.03),band(.104,.995)],0x4f5963,'soft')
  b.detail(()=>b.box([0,.158,.077],[.032,.006,.026],m.nickel,'metal',.002))
}

// Outer glove with rubber grips on the palm side and dark fingertips.
// The hand hangs slightly curled, as a pressurised glove does when empty.
const cloth=0xe7e3d8,grips=0xd6a12e,tips=0x2b4a40
function handwear(b:Build,side:number){
  const n=18
  const palm=[[-.128,.05,.047],[-.1,.053,.047],[-.072,.048,.039],[-.048,.046,.033],[-.018,.053,.031],[.012,.0575,.0295],[.036,.0565,.026],[.05,.05,.02],[.058,.034,.011],[.06,.012,.003]]
  b.loft(palm.map(([z,x,y],k)=>Array.from({length:n},(_,j):XYZ=>{
    const a=TAU*j/n,c=Math.cos(a),s=Math.sin(a),fold=k>1&&k<7?.0016*Math.sin(3*a+z*190):0
    return [(x+fold)*Math.sign(c)*Math.abs(c)**.85,(y+fold)*s-(k>5?.004:0),z]
  })),(k,j)=>k>3&&k<8&&j>=n*.58&&j<n*.92?grips:cloth,c=>c===grips?'rubber':'soft')
  // Strap over the back of the hand, with its slide
  b.loft([-.006,-.004,.012,.014].map((z,k)=>Array.from({length:n},(_,j):XYZ=>{
    const a=TAU*j/n,c=Math.cos(a),q=k%3?.0032:.0002
    return [(.0562+q)*Math.sign(c)*Math.abs(c)**.85,(.0306+q)*Math.sin(a),z]
  })),0xcfc8b6,'soft')
  b.detail(()=>b.box([side*.012,.0345,.004],[.026,.004,.024],m.nickel,'metal',.0015))
  const digit=(base:XYZ,length:number,r:number,yaw:number,pitch:number,curl:number,phase:number)=>{
    const steps=[0,.09,.2,.31,.4,.5,.6,.7,.8,.89,.95,.985,1],at=new Vector3(...base),rows:XYZ[][]=[]
    const ease=(t:number,a:number,c:number)=>{const x=Math.min(1,Math.max(0,(t-a)/(c-a)));return x*x*(3-2*x)}
    for(const [i,t] of steps.entries()){
      const p=pitch+curl*(.3*ease(t,0,.2)+.62*ease(t,.28,.52)+.5*ease(t,.6,.82))
      const dir=new Vector3(Math.sin(yaw)*Math.cos(p),-Math.sin(p),Math.cos(yaw)*Math.cos(p))
      if(i)at.addScaledVector(dir,length*(t-steps[i-1]))
      const left=new Vector3(Math.cos(yaw),0,-Math.sin(yaw)),back=dir.clone().cross(left)
      const q=r*(t>.86?Math.sqrt(Math.max(.02,1-((t-.86)/.142)**2)):1)*(1-.1*t+.05*Math.cos(t*38+phase))
      rows.push(Array.from({length:10},(_,j)=>{const a=TAU*j/10;return at.clone().addScaledVector(left,q*Math.cos(a)).addScaledVector(back,q*1.06*Math.sin(a)).toArray()}))
    }
    b.loft(rows,(k,j)=>k>7?tips:k>0&&j>=5&&j<9?grips:cloth,c=>c===cloth?'soft':'rubber')
  }
  const inner=-side
  for(const [k,x,z,l,r,yaw] of [[0,.0405,.044,.088,.0158,.1],[1,.0135,.05,.098,.0162,.02],[2,-.0135,.047,.093,.0158,-.06],[3,-.039,.038,.076,.0146,-.16]])
    digit([inner*x,-.006,z],l,r,inner*yaw,.1,.95+.09*k,k*1.7)
  digit([inner*.038,-.012,-.03],.092,.0192,inner*.72,.28,.5,.6)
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
      b.at([0,.004,.157],()=>handwear(b,s),[0,s*.096,-s*.984])
      b.box([0,.058,.063],[.088,.037,.114],0xe4dcc7,'soft',.01)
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
      b.box([0,0,-.006],[.112,.15,.056],0xd9cfb6,'soft',.011)
      b.box([0,.054,.018],[.118,.05,.02],ivory,'soft',.007)
      b.detail(()=>{
        for(const k of [-1,1])b.disc([k*.034,.04,.0285],.0055,.0025,m.nickel,'metal',8)
        for(const k of [-1,1])b.box([k*.052,-.012,.0217],[.0012,.11,.0008],0xb3a789,'soft')
        if(s>0)tag(b,[0,-.03,.022],.05,.018,'ОРЛАН','#d5cbb3','#4b463a')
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
