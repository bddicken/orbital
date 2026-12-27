import {CatmullRomCurve3,Matrix4,SphereGeometry,type Vector3} from 'three'
import {Build,type XYZ,Random,palette as p,V,TAU,Z,Y} from './mesh'
import {label} from './atlas'
import {terminal} from './harness'
import {turned} from './fittings/rings'
import {lever,manometer,pin,tag} from './fittings/minilab'
import {cover,metal as m} from './fittings/mechanical'
import {orlanGlove} from './orlan-glove'
import {carrier} from './orlan-rig'

const ivory=0xe0d7c1,cream=0xcdc3ab,silver=0xb2b2a8
const rubber=0x292823
const blue=0x204b90,red=0xae3433

// Restraint fabric gathers at the elbows, knees and ankles. The tape
// and the flag share the garment vertices, even inside a tight fold.
function limb(b:Build,r:Random,at:XYZ[],radii:number[],stripe:number,sleeve=false){
  const curve=new CatmullRomCurve3(at.map(V)),length=curve.getLength()
  const n=Math.round(length/.0122),side=Math.sign(at[0][0])
  const frame=curve.computeFrenetFrames(n,false),phase=r.range(0,TAU)
  const front=V(sleeve?[0,0,1]:[side*.795,0,.607])
  const heading=Math.atan2(frame.binormals[0].dot(front),frame.normals[0].dot(front))
  // Add a binding on either side of the flag. Keep one column on the
  // centre of the identification tape down the rest of the arm or leg.
  const patch=9-side*3
  const angles=Array.from({length:21},(_,i)=>i)
  if(sleeve)angles.splice(patch+1,2,patch+.14,patch+1,patch+2,patch+2.86)
  const band=angles.indexOf(10)
  const edges=[.036,.04,.059,.075,.091,.107,.111]
  const creases=sleeve?[.21,.331,.408,.493,.58,.647,.752,.864,.928]:
    [.098,.18,.271,.363,.41,.487,.573,.641,.815,.913,.963]
  const rows:XYZ[][]=[],centers:Vector3[]=[]
  for(let k=0;k<=n;k++){
    const t=sleeve&&k>=3&&k<=9?edges[k-3]/length:k/n
    const distance=t*length,pt=curve.getPointAt(t)
    centers.push(pt)
    const q=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(q))
    const size=radii[i]+(radii[i+1]-radii[i])*(q-i)
    const bend=frame.tangents[Math.min(n,k+1)].clone().sub(frame.tangents[Math.max(0,k-1)])
    rows.push(angles.map((u,j)=>{
      const a=heading+(u-10.5)*TAU/21
      const normal=frame.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[k],Math.sin(a))
      const inside=Math.max(0,normal.dot(bend))
      let fold=.0038*Math.sin(phase+5*a+.19*k)+.0028*Math.sin(3*a-.345*k)
      for(const [index,at] of creases.entries()){
        const turn=phase+index*2.113
        const offset=.017*Math.sin(2*a+turn)+.007*Math.cos(a-turn*2)
        const x=(distance-at*length+offset)/(.012+.004*Math.sin(turn+3*a))
        if(Math.abs(x)>3)continue
        const weight=.5+.5*Math.cos(a+turn)
        fold+=(.004+.009*weight)*(1.65*x*x-1)*Math.exp(-x*x)
      }
      const flag=sleeve&&k>=3&&k<=9&&j>=patch&&j<=patch+5
      const d=size+(flag?.003+.22*fold:fold)-.021*inside
      return pt.clone().addScaledVector(normal,d).toArray()
    }))
  }
  b.loft(rows,(k,j)=>{
    if(sleeve&&k>=3&&k<9&&j>=patch&&j<patch+5){
      if(k<5||k===8||j===patch||j===patch+4)return 0xe0ad43
      return [0xf2eee6,0x2a4f9b,0xc53531][k-5]
    }
    if(sleeve?k===10||k===11||k>11&&j===band:j===band)return stripe
    return k/n>.75?0xddd3bf:ivory
  })
  if(sleeve)b.detail(()=>{
    const [x,y,w,h]=label('РОССИЯ','#e3c069','#2b2a2c',84,18)
    const top=(k:number,j:number):XYZ=>V(rows[k][j]).lerp(centers[k],-.005).toArray()
    for(let i=0;i<3;i++){
      const j=patch+3-i
      b.quad(top(5,j+1),top(5,j),top(4,j),top(4,j+1),0xffffff,'print',[x+i*w/3,y,w/3,h])
    }
  })
  return frame.tangents[n]
}
function helmet(b:Build,id:number){
  b.at([0,.478,.08],()=>{
    b.sphere([0,.014,-.02],[.181,.188,.182],ivory,'soft')
    // The hood is fairly square above the temples. It narrows to the
    // circular seal below the lamps. Sew the tapes to this same surface.
    const hood=(u:number,t:number,off=0):XYZ=>{
      const a=TAU*u,c=Math.cos(a),s=Math.sin(a)
      const squareness=s>0?(Math.abs(c)**3.25+s**3.25)**(-1/3.25):1
      const close=t>.68?Math.sqrt(1-((t-.68)/.33)**2):1
      const wrinkle=.0027*Math.sin(47*u+t*13)+.0022*Math.sin(19*u-t*31)
      const lift=Math.min(t*12,1)*(.012+wrinkle)
      const r=close*squareness
      return [(r*(.184+lift)+off)*c,.007+(r*((s>0?.201:.174)+lift)+off)*s,.18-.414*t]
    }
    const span=Array.from({length:48},(_,i)=>i/48)
    const shell=(t:number)=>span.map(u=>hood(u,t))
    b.loft([.999,.946,.84,.7,.58,.44,.31,.19,.106,.054,.02,0].map(shell),k=>k===10?cream:ivory)
    b.loft([shell(0),span.map((u):XYZ=>[.169*Math.cos(u*TAU),.007+.169*Math.sin(u*TAU),.179])],0xedeae3,'paint')
    b.detail(()=>{
      b.cable([...span,0].map(u=>hood(u,.012,.001)),.0031,0xd0c8b4,'soft',56,5)
      for(const u of [.166,.25,.334])b.cable(Array.from({length:10},(_,k)=>hood(u,.014+k*.093,.0008)),.0022,0xc6bda6,'soft',18,4)
      for(const t of [.106,.31,.58])b.cable(Array.from({length:21},(_,k)=>hood(.5*k/20,t,.0004)),.0017,0xc6bda6,'soft',28,4)
      tag(b,[0,.191,.1803],.057,.013,'№ '+(id===1?5:4),'#e6e4dc')
      for(const s of [-1,1])pin(b,s*.083,.18,.1794,.004)
    })
    turned(b,[0,.007,0],[[.174,.123],[.174,.18],[.17,.186],[.164,.187],[.157,.184],[.152,.16],[.152,.123]],0xcfcfc8,'metal',40)
    b.hoop([0,.007,.181],.157,.0055,rubber,'rubber',44)
    // Y is the pole on a Three sphere. Rotate the open hemisphere toward
    // the cabin so the light solver sees outward normals all the way to
    // the seal. The analytic pole also avoids a separate flat disk there.
    const dome=new SphereGeometry(1,48,15,0,TAU,0,Math.PI/2).rotateX(Math.PI/2)
    b.piece(dome,new Matrix4().makeScale(.159,.157,.124).setPosition(0,.007,.166),0xe3af5d,'visor')
    dome.dispose()
    // Paired reflectors in aluminium housings with two smaller lamps
    // below. The fronts sit just proud of the edge of the sun shield.
    for(const s of [-1,1])b.at([s*.194,.071,.185],()=>{
      b.box([s*.004,.01,-.069],[.09,.166,.122],ivory,'soft',.023)
      cover(b,[0,.018,.005],.069,.141,.046,0xc5c6be,'metal',.012)
      cover(b,[0,.005,.01],.063,.094,.006,0xd0d1cc,'metal',.004)
      cover(b,[0,.07,.009],.06,.031,.006,0xc8c8c1,'metal')
      b.box([0,.07,.01],[.021,.015,.003],m.black,'polymer')
      for(const [i,y] of [.027,-.015].entries()){
        turned(b,[0,y,.005],[[.018,0],[.018,.007],[.016,.008],[.007,.005],[.005,.005],[.005,0]],i?0xc5c5bd:0xe2e3dc,'metal',16)
        b.disc([0,y,.01],.0056,.002,i?m.ceramic:0xe6dfa2,'polymer',10)
        b.detail(()=>b.disc([0,y,.0133],.016,.0007,0xdfe5e6,'instrumentGlass',16))
      }
      b.detail(()=>{for(const k of [-1,1])for(const y of [-.036,.047,.078])pin(b,k*.025,y,.009,.002)})
      b.box([-s*.01,-.077,-.024],[.039,.057,.041],0xd8d9d3,'paint',.004)
      b.box([-s*.01,-.077,-.003],[.03,.051,.003],m.gun,'metal')
      for(const y of [-.065,-.089])b.disc([-s*.01,y,0],.0095,.004,0xeceadd,'polymer',12)
      b.cable([[s*.02,-.069,-.052],[s*.028,-.13,-.066],[s*.03,-.22,-.115],[s*.018,-.31,-.174]],.0085,0xbab29c,'soft',14,7)
    },[-.05,s*.12,0])
    for(const s of [-1,1])b.at([s*.124,.156,.179],()=>{
      b.box([0,0,-.007],[.039,.031,.022],s>0?m.black:0xe8e6dd,'polymer',.004)
      b.disc([0,0,.0045],.0115,.004,s>0?m.gun:m.shell,'metal',16)
      b.disc([0,0,.007],.008,.002,s>0?0x0c1016:m.ceramic,'polymer',14)
    })
    b.at([0,-.159,.037],()=>{
      b.hoop([0,0,0],.176,.014,silver,'metal',42)
      b.hoop([0,0,.027],.174,.021,cream,'soft',38)
    },[Math.PI/2,0,0])
  },[.091,0,0])
}
function controller(b:Build,stripe:number,id:number){
  // Chest pack with its snap tabs, emblem and pressure relief valve.
  b.box([-.076,.144,.202],[.186,.193,.09],ivory,'soft',.03)
  for(let i=0;i<6;i++)b.box([-.146+i*.0285,.2395,.243],[.022,.034,.012],0xe9e8e2,'polymer',.003)
  b.detail(()=>{for(let i=0;i<6;i++)b.box([-.146+i*.0285,.242,.2505],[.012,.017,.003],0xc9cac4,'polymer')})
  b.box([-.076,.177,.25],[.124,.075,.007],stripe===blue?0x244a86:0x7b2b2e,'soft',.003)
  b.box([-.076,.177,.2522],[.115,.067,.006],0x1f4682,'soft',.0025)
  b.decal([-.076,.158,.2556],.1,.022,label('РОСКОСМОС','#1f4682','#f1eede',84,20))
  b.hoop([-.08,.19,.2555],.0145,.0017,0xeceadf,'soft',18)
  b.detail(()=>{
    for(let i=0;i<5;i++)b.disc([-.118+i*.021+(i>2?.014:0),.193+.008*Math.sin(i*2),.2556],.0021,.001,0xe4b93f,'soft',5)
    b.at([-.077,.192,.2562],()=>b.box([0,0,0],[.004,.036,.001],0xc23a35,'soft'),[0,0,-.6])
  })
  turned(b,[-.076,.09,.244],[[.0245,0],[.0245,.007],[.019,.01],[.017,.004],[0,.004],[0,0]],0xf0efe9,'polymer',22)
  b.disc([-.076,.09,.2505],.011,.006,0xe6e5de,'polymer',14)
  b.at([.064,.222,.236],()=>{
    b.box([0,0,-.024],[.094,.034,.047],ivory,'soft',.009)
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
      b.box([s*.078,-.006,.05],[.019,.048,.025],0x847d6a,'metal')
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
  carrier(b,id,stripe)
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

// Returns the point where the station umbilical enters the suit.
export function orlan(b:Build,r:Random,id:number){
  const stripe=id===1?red:blue
  // The rear-entry hatch nests into the rigid torso, between the
  // two supports. Its closed back follows the stowage rack.
  b.box([0,.165,-.068],[.429,.782,.16],0xd9cfb8,'soft',.052)
  b.box([0,.244,-.144],[.391,.597,.039],0x9f998d,'metal',.016)
  b.box([0,.088,.021],[.441,.61,.38],ivory,'soft',.129)
  b.sphere([0,.163,.047],[.232,.275,.173],ivory,'soft')
  b.sphere([0,-.156,.063],[.227,.176,.163],0xd4c9b0,'soft')
  for(const s of [-1,1]){
    // Piping along the edge of the backpack that is also the entry door.
    b.cable([[s*.2,-.2,.004],[s*.222,-.1,-.05],[s*.224,.2,-.06],[s*.208,.46,-.06],[s*.14,.545,-.07],[0,.56,-.07]],.0085,stripe,'soft',24,6)
    b.rod([s*.194,-.146,-.108],[s*.188,.423,-.108],.029,0x8f8b80,'metal')
    b.sphere([s*.207,.246,.016],[.134,.133,.133],0xd9cfb8,'soft')
    b.rod([s*.175,.237,.037],[s*.251,.231,.064],.114,0xd9cfb8,'soft',22)
    b.rod([s*.211,.237,.051],[s*.222,.236,.055],.117,p.alum,'metal',28)
    // The blue suit has its outer elbow raised. On the red one the
    // outboard hand hangs below the console, clear of the tool carrier.
    const low=id===1&&s===1
    const cuff:XYZ=low?[.315,-.14,.247]:s<0?[-.294,id<0?.047:.006,.337]:[.278,-.102,.321]
    const elbow:XYZ=low?[.364,-.021,.126]:[s*.352,.006,.129]
    const arm:XYZ=low?[.355,-.08,.185]:[s*.349,.001,.225]
    const tangent=limb(b,r,[[s*.238,.231,.066],[s*.294,.144,.104],elbow,arm,cuff],[.105,.094,.093,.083,.069],stripe,true)
    b.face(cuff,tangent,Y,()=>orlanGlove(b,s,s===id))
    const bent=id===-1&&s===-1
    const ankle:XYZ=[s*(id===s?.164:.146),bent?-.853:-.909,bent?.055:.143]
    const leg=limb(b,r,[[s*.101,-.178,.066],[s*.126,-.34,.102],[s*.152,-.537,bent?.16:.132],[s*.151,-.634,bent?.191:.137],ankle],[.118,.122,.109,.101,.086],stripe)
    b.face(ankle,leg,Z,()=>boot(b,stripe))
    b.rod([s*.183,-.096,.119],[s*.217,-.13,.071],.041,0xb5b0a6)
    b.box([s*.16,-.119,.189],[.094,.086,.051],cream,'soft',.013)
    // Thigh pocket: a bellows bag with a flap and two snaps
    b.at([s*.149,-.44,bent?.252:.236],()=>{
      b.box([0,0,-.006],[.112,.15,.056],0xd9cfb6,'soft',.011)
      b.box([0,.054,.018],[.118,.05,.02],ivory,'soft',.007)
      b.detail(()=>{
        for(const k of [-1,1])b.disc([k*.034,.04,.0285],.0055,.0025,m.nickel,'metal',8)
        for(const k of [-1,1])b.box([k*.052,-.012,.0217],[.0012,.11,.0008],0xb3a789,'soft')
        if(s>0)tag(b,[0,-.03,.022],.05,.018,'ОРЛАН','#d5cbb3','#4b463a')
      })
    },[bent?.2:.07,s*.12,0])
    b.cable([[s*.074,-.079,.182],[s*.197,-.119,.196],[s*.212,-.15,.133],[s*.208,-.175,-.082]],.011,0x696563,'soft',13)
  }
  helmet(b,id)
  controller(b,stripe,id)
  for(const y of [-.166,-.14]){
    b.cable([[-.225,y,-.035],[-.204,y,.123],[0,y,.221],[.202,y,.126],[.225,y,-.036]],.013,y<-.15?stripe:0xc7bb9c,'soft',22,7)
  }
  // Station hose for oxygen, water and power, mated on the outboard side.
  const port:XYZ=[id*.225,.364,.054]
  const n=V([id*.74,.54,.612]).normalize()
  const stem=(t:number)=>V(port).addScaledVector(n,t).toArray()
  b.rod(stem(-.06),stem(.041),.024,m.nickel,'metal',14)
  b.rod(stem(-.004),stem(.017),.029,m.silver,'metal',12)
  b.rod(stem(.028),stem(.043),.023,stripe,'paint',16)
  const at=b.point(stem(.038))
  return {at,n:b.point(stem(.048)).sub(at).normalize()}
}
