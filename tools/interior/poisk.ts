import {Vector3} from 'three'
import {Build,type XYZ,type Paint,Random,palette as p,TAU,X,Y,Z,outline} from './mesh'
import {fan,handle} from './equipment'
import {closure,bulkheadPlugs,circle,driveCover,steel,stickers} from './minilab-ends'
import {Restraints} from './fittings/cargo-strap'
import {gathered,hook,orlan} from './orlan'
import {cage,connector,dacron,torch,felt,fuses,handwheel,hank,manometer,number,orange,pin,plate,pouch,rail,strap,tag,blower} from './fittings/minilab'
import {absorber,battery,coupling,dome,exitPanel,flightBook,medicalKit,floorGrille,interfaceUnit,powerSide,procedure,scienceRack,tank,valveSide} from './fittings/airlock'
import {cover,metal as m} from './fittings/mechanical'
import {annulus} from './fittings/rings'
import {label} from './atlas'
import {tapeRoll} from './fittings/rassvet-lab'
import {plaque} from './fittings/lettering'
import {poiskHatchNumber,poiskHatchZ,type Room} from '../../src/station/layout'

const pair=[-1,1]
const lining=0xddd4b4
const cone=(z:number)=>1.123-.278*Math.max(0,(Math.abs(z)-.812)/.853)**2

// Fittings on the curved lining. The plate behind each one fills the
// space left by a flat back on a round wall.
function mount(b:Build,name:string,angle:number,z:number,w:number,h:number,run:()=>void,vertical:'level'|'axis'='level',lift=0){
  const slope=(cone(z+.01)-cone(z-.01))/.02
  const out=new Vector3(Math.cos(angle),Math.sin(angle),0)
  const along=out.clone().multiplyScalar(slope).add(Z).normalize()
  const inward=out.clone().negate().addScaledVector(along,out.dot(along)).normalize()
  const chord=vertical==='level'?h:w,R=cone(z),sag=R-Math.sqrt(R*R-chord*chord/4)
  const at=out.multiplyScalar(R-sag-lift).setZ(z)
  const up=vertical==='axis'?along:along.clone().cross(inward)
  if(vertical==='level'&&up.y<0)up.negate()
  b.fitting(name,[0,0,0],Math.max(w,.01),Math.max(h,.01),()=>b.face(at.toArray(),inward,up,run))
  return sag
}
const backing=(b:Build,w:number,h:number,depth:number,tint:Paint=felt)=>cover(b,[0,0,0],w,h,depth,tint,'soft',.01)

// Poisk has two inward-opening, metre-wide EVA hatches. The central
// observation panes look out along the actual normals of the MRM-2 model.
function evaPanel(b:Build,side:number){
  const ring=circle
  const bands:[number,number,number][]=[
    [.612,-.011,0x666c6a],[.586,.023,steel],[.557,.027,0x303430],[.529,.023,0x6d4937],[.508,.039,0x929182],
    [.493,.064,0x6f97a6],[.386,.064,0x6f97a6],[.312,.078,0x6b92a1],[.241,.081,0x928c7c],[.231,.101,p.alum],
    [.216,.116,0x2d3a3a],[.189,.108,p.alum],[.179,.096,0x332821],[.163,.061,0x343233],[.153,-.106,0x5e5a48],
  ]
  for(let i=0;i<bands.length-1;i++){
    const [u,z,c]=bands[i],[v,k]=bands[i+1]
    b.strip(ring(u,z),ring(v,k),c,i>=5&&i<8?'paint':'metal')
  }
  // Match the final metal bore, right down to the facet count.
  b.disc([0,0,-.109],.153,.006,0xabc5d7,'window',64)
  b.hoop([0,0,.096],.229,.009,0x64625e)
  for(let j=0;j<18;j++)b.at([0,0,0],()=>{
    b.disc([0,.203,.113],.007,.009,0x55534d,'metal',6)
    b.disc([0,.565,.029],.01,.009,p.bolt,'metal',6)
    if(j%3===0){
      b.box([0,.505,.078],[.125,.118,.031],0x68665c,'metal',.007)
      b.box([0,.531,.119],[.09,.062,.057],p.alum,'metal',.012)
      b.rod([-.068,.536,.145],[.068,.536,.145],.014,0x393930)
      b.box([0,.466,.116],[.034,.098,.023],steel,'metal')
    }
  },[0,0,j*TAU/18])
  for(const k of pair){
    const x=k*.356
    b.box([x,0,.093],[.094,.279,.062],0x526467,'paint',.013)
    handle(b,x,-.006,.135,.245,0x9aa3a5,true,.013)
    b.box([k*.112,-.296,.086],[.158,.06,.013],0x6e826d)
    plaque(b,[k*.112,-.296,.0932],.15,.05,k===1?'ЗАКРЫТО':'ЛЮК  ВЛ-'+poiskHatchNumber(side),0xeeeadd)
  }
  b.box([0,.364,.091],[.331,.032,.034],0xa2946d,'metal',.006)
  b.box([0,.297,.087],[.341,.08,.016],0x4e6161,'paint',.009)
  b.decal([0,.294,.0955],.332,.064,label('ВЫХОД  /  EVA','#e2dfcb','#4a3025',221,41))
  // The blue face is conical, so plates stand on it with a square edge.
  const stand=(x:number,y:number,w:number,h:number,turn:number,run:()=>void)=>b.at([x,y,.0815],()=>{
    b.box([0,0,-.012],[w,h,.024],0x5f828f)
    run()
  },[0,0,turn])
  stand(-.268,-.268,.134,.172,.05,()=>procedure(b,[0,0,.0004],0,true))
  stand(.268,-.268,.134,.172,-.05,()=>procedure(b,[0,0,.0004],0,false))
  // Green tape names the hatch from across the module.
  stand(-.27,.268,.156,.052,.75,()=>{
    b.box([0,0,.0006],[.15,.046,.001],0x2e8a45,'soft')
    b.detail(()=>tag(b,[0,0,.0014],.14,.04,'ВЛ-'+poiskHatchNumber(side),'#2e8a45','#10150f'))
  })
  // Pressure relief valve with its own small gauge
  stand(.27,.262,.12,.12,-Math.PI/4,()=>{
    handwheel(b,[0,-.004,0],.04,'КВД',.4)
    b.rod([0,.05,.012],[0,.082,.012],.01,m.nickel,'metal',9)
    b.box([0,.09,.006],[.05,.03,.034],m.aluminum,'metal',.004)
  })
  // Crank drive: worm box on the frame, shaft and folding handle.
  b.box([.45,-.213,.076],[.187,.147,.097],steel,'metal',.011)
  b.at([.45,-.213,.1255],()=>{
    b.box([0,0,0],[.166,.124,.004],0x8fa4ab,'metal')
    annulus(b,[-.035,.012,.022],.026,.013,.022,m.silver,'metal',22)
    b.disc([-.035,.012,.006],.013,.006,m.black,'rubber',6)
    b.rod([.045,-.034,.014],[.045,.044,.014],.0085,m.nickel,'metal',10)
    b.rod([.045,.044,.014],[.045,.044,.05],.007,m.nickel,'metal',10)
    b.rod([.045,.044,.046],[.045,.044,.09],.013,0x7a4327,'polymer',12)
    b.detail(()=>{
      tag(b,[-.022,-.045,.0025],.11,.013,'ПРИВОД  ОТКР ↔ ЗАКР','#8fa4ab','#14181a')
      for(const s of pair)for(const k of pair)pin(b,s*.074,k*.053,.002,.0045)
    })
  })
  b.box([-.688,-.096,.004],[.089,.119,.178],0x8a8676,'metal',.009)
  connector(b,[-.688,-.096,.093],.02,'mated')
  coupling(b,[-.386,.188,.066],.014,0xb03a2c,false)
  b.cable([[-.386,.188,.095],[-.42,.21,.17],[-.507,.156,.176],[-.57,.071,.15],[-.64,.0,.17],[-.688,-.08,.17],[-.688,-.096,.13]],.0085,dacron,'soft',30,8)
  b.detail(()=>b.cable([[-.386,.188,.095],[-.41,.2,.16],[-.495,.166,.19],[-.565,.091,.168],[-.62,.02,.19],[-.675,-.07,.18],[-.688,-.096,.13]],.004,p.black,'rubber',26,5))
}

function shell(b:Build,room:Room,side:number,wall:boolean){
  const half=room.length*.5
  const inward=(wall?X:Y).clone().multiplyScalar(-side)
  b.face([0,0,0],inward,wall?Y:X,()=>{
    const x0=wall?side*poiskHatchZ:0
    const steps=96
    const profile=(u:number,rise?:(a:number)=>number):XYZ[]=>Array.from({length:steps},(_,i)=>{
      const a=TAU*i/steps,c=Math.cos(a),s=Math.sin(a)
      const edge=1/Math.max(Math.abs(c),Math.abs(s))
      const xi=wall?x0+.572*c:.004*c
      const arc=wall?Math.asin(s*.572/cone(xi)):s*.003
      const x=xi+(half*c*edge-xi)*u
      const y=arc+(s*Math.PI*.25*edge-arc)*u
      const radius=cone(x)-(rise?rise(a):0)
      return [x,radius*Math.sin(y),-radius*Math.cos(y)]
    })
    // Seams follow the corners, where the four quilted panels meet.
    b.lining(Array.from({length:19},(_,i)=>profile(1-i/18)),wall?lining:side===1?0xd3c7a0:0xe3dcc2,'soft',
      {cuts:[12,36,60,84]})
    if(wall){
      // Lap the conical flange under the blue hatch instead of
      // stopping short of its bevel at oblique angles.
      b.strip(profile(0),outline(.598,.598,-1.124,1,steps,x0,0),0x8f8e80,'metal')
      b.fitting('Spacewalk hatch',[x0,0,-1.119],1.2,1.2,()=>evaPanel(b,side))
      // White dust cover gathered around the hatch frame on a drawstring.
      const fold=(k:number,n:number)=>(a:number)=>n*(1+.4*Math.sin(17*a+k*1.3)+.3*Math.sin(27*a-k*2)+.2*Math.sin(39*a+k))
      b.loft([profile(.008,fold(0,.012)),profile(.035,fold(1,.034)),profile(.085,fold(2,.036)),profile(.135,fold(3,.026)),profile(.17,fold(4,.012)),profile(.182,()=>-.004)].reverse(),0xe9e7de,'soft')
      b.cable([...profile(.02,()=>.043),profile(.02,()=>.043)[0]].filter((_,i)=>i%3===0),.0038,0xc27a35,'soft',96,5)
    }else b.disc([0,0,-1.12],.016,.008,lining,'soft',10)
  })
}

// Fabric seams, tape and snaps that hold the lining to the shell.
function upholstery(b:Build){
  b.fitting('Lining seams',[0,0,0],1,1,()=>b.detail(()=>{
    const at=(a:number,z:number,lift=.0015):XYZ=>{const r=cone(z)-lift;return [r*Math.cos(a),r*Math.sin(a),z]}
    for(const z of [-1.16,.5,1.2])for(const from of [.79,2.36,3.93,5.5]){
      if(z===.5&&from>5)continue
      const path=Array.from({length:13},(_,i)=>at(from+1.56*i/12,z))
      b.cable(path,.0026,0xb6aa86,'soft',26,4)
    }
    for(const a of [.42,.95,2.19,2.72,3.5,5.92])for(const [z0,z1] of [[-1.62,-1.02],[.36,1.62]]){
      b.cable(Array.from({length:7},(_,i)=>at(a,z0+(z1-z0)*i/6)),.0024,0xb6aa86,'soft',12,4)
    }
    // Yellow tape over the joints beside the end frames
    for(const z of [-1.6,1.6])for(const [a0,a1] of [[.5,1.05],[2.1,2.65],[3.3,3.8],[5.6,6.1]]){
      const n=8
      for(let i=0;i<n;i++){
        const u=a0+(a1-a0)*i/n,v=a0+(a1-a0)*(i+1)/n
        b.quad(at(u,z-.018,.002),at(v,z-.018,.002),at(v,z+.018,.002),at(u,z+.018,.002),0xd9a81f,'soft')
      }
    }
    for(const z of [-1.4,-1.08,.42,.78,1.14,1.46])for(let i=0;i<12;i++){
      const a=TAU*(i+.35)/12
      if(z>.3&&z<1.3&&Math.sin(a)>.4)continue
      const q=at(a,z,.002)
      b.rod(q,[q[0]*.995,q[1]*.995,q[2]],.0075,0x4a463b,'metal',7)
    }
  }))
}

export function poisk(b:Build,room:Room){
  const hoses:{at:Vector3;n:Vector3}[]=[]
  const inlets=new Map<number,{at:Vector3;n:Vector3}>()
  for(const s of pair){
    shell(b,room,s,true)
    shell(b,room,s,false)
    closure(b,new Random(5113+s),room,s)
    hatchRails(b,s)
    // Each empty suit is tied to a pair of temporary support rods.
    const x=s*.569,y=.824
    const n=new Vector3(-x,-y,-.126).normalize()
    b.face([x,y,.274],n,Z,()=>{
      for(const u of pair){
        b.rod([u*.189,-.779,-.023],[u*.189,.743,-.023],.017,steel)
        for(const v of pair){
          b.rod([u*.189,v*.624,-.112],[u*.189,v*.624,.076],.016,p.bolt)
          annulus(b,[u*.189,v*.624,-.09],.034,.015,.01,m.aluminum,'metal',18)
        }
        b.rod([u*.189,.31,-.023],[u*.189,.36,-.023],.0185,0xb5642a,'soft',12)
      }
      b.fitting('Orlan spacesuit '+s,[0,0,.13],1,1.6,()=>b.at([0,0,0],()=>{
        const port=orlan(b,new Random(8207+s),s)
        hoses.push(port)
      },[.021,s*.069,s*.053]))
      b.cable([[-.18,.71,-.024],[0,.627,.068],[.224,.59,.157],[.26,.322,.141],[.189,.076,.098]],.0095,0xd8d2bf,'soft',22,7)
      gathered(b,[[s*-.189,.63,.05],[s*-.23,.5,.1],[s*-.27,.3,.12],[s*-.25,.12,.1],[s*-.189,.02,-.01]],.012,0xb65d25)
      hook(b,[s*-.189,.655,.05],[0,0,0],0xd9dad4,1.1)
    })
    sideWall(b,s,point=>inlets.set(s,point))
    deckSide(b,s)
  }
  // Suit hoses in white sleeves, with a coupling marked in suit colours.
  for(const [i,s] of pair.entries()){
    const suit=hoses[i],unit=inlets.get(s)!
    const out=(q:{at:Vector3;n:Vector3},k:number)=>q.at.clone().addScaledVector(q.n,k)
    const a=out(suit,.0),c=out(unit,.03),mid=a.clone().lerp(c,.5).add(new Vector3(-s*.09,-.1,.03))
    const path=[a,out(suit,.07),mid.clone().lerp(out(suit,.12),.4),mid,mid.clone().lerp(out(unit,.16),.55),out(unit,.12),c].map(v=>v.toArray())
    b.cable(path,.0165,0xe6e0cf,'soft',40,10)
    const k=path[3],dir=new Vector3(...path[4]).sub(new Vector3(...path[2])).normalize()
    const end=(t:number)=>new Vector3(...k).addScaledVector(dir,t).toArray()
    b.rod(end(-.05),end(.05),.0245,m.silver,'metal',18)
    b.rod(end(-.006),end(.006),.028,m.gun,'metal',18)
    for(const t of [-.034,.026])b.rod(end(t),end(t+.014),.0252,s>0?0xb32c29:0x2558a5,'paint',18)
    b.fitting('Suit hose',[0,0,0],.2,.2,()=>b.detail(()=>{
      b.cable(path.map(([x,y,z],j):XYZ=>[x+.017*Math.cos(j*1.9),y+.017*Math.sin(j*1.9),z+.009*Math.sin(j)]),.0032,0x6a7378,'rubber',34,5)
    }))
  }
  floor(b)
  overhead(b)
  endBays(b)
  upholstery(b)
}

// Curved grab rails either side of the hatch, with the wiring that
// follows them. Everything returns to the wall at both ends.
function hatchRails(b:Build,s:number){
  for(const [i,y] of pair.entries()){
    const z=(a:number)=>poiskHatchZ+y*(.699+.034*Math.cos(a*3)),half=.66
    const on=(a:number,q:number,dz=0):XYZ=>[s*q*Math.cos(a),q*Math.sin(a),z(a)+dz]
    const tint=y>0?0x9d9a8f:0xa9aeac
    const rows:XYZ[][]=[]
    for(let k=0;k<=20;k++){
      const a=(k/20-.5)*2*half
      rows.push([on(a,1.028,-.018),on(a,1.028,.018),on(a,1.041,.018),on(a,1.041,-.018)])
    }
    b.loft(s>0?rows:rows.reverse(),tint,'metal')
    b.fitting('Hatch hand rail '+s+y,[0,0,0],.1,1.3,()=>{
      for(const a of [-half,-.33,0,.33,half]){
        b.rod(on(a,1.035),on(a,1.128),.013,m.aluminum,'metal',10)
        b.detail(()=>b.rod(on(a,1.012),on(a,1.028),.0085,m.nickel,'metal',8))
      }
      b.detail(()=>{
        for(const a of [-.48,.2]){
          const c=on(a,1.0272),n=new Vector3(-s*Math.cos(a),-Math.sin(a),0)
          b.face(c,n,new Vector3(0,1,0).addScaledVector(n,-n.y).normalize(),()=>b.at([0,0,0],()=>tag(b,[0,0,0],.075,.03,String(6101+i+(s>0?2:0)),'#ece9dc','#17191b'),[0,0,Math.PI/2]))
        }
      })
    })
    // Loom clipped to the rail
    for(let k=0;k<3;k++){
      const path:XYZ[]=[on(-half-.045,1.16,.05),on(-half-.035,1.06,.05+.012*k)]
      for(let j=0;j<=9;j++){
        const a=(j/9-.5)*2*half
        path.push(on(a,1.022+.006*Math.sin(j*2+k),.045+.0145*k+.004*Math.cos(j*1.7+k*2)))
      }
      path.push(on(half+.035,1.06,.05+.012*k),on(half+.045,1.16,.05))
      b.cable(path,.0072,[dacron,0x3b4348,0xb9b5a5][k],'rubber',28,5)
    }
    b.fitting('Rail loom ties '+s+y,[0,0,0],.1,1.3,()=>b.detail(()=>{
      for(let k=0;k<7;k++){const a=(k/6-.5)*1.24;b.at(on(a,1.022,.06),()=>b.box([0,0,0],[.021,.018,.048],k%3?p.black:0xc9b98c,'soft'),[0,0,s>0?a:Math.PI-a])}
    }))
  }
}

// The wall beyond each hatch: the suit panel above, and stores or
// science equipment below it.
function sideWall(b:Build,s:number,feed:(point:{at:Vector3;n:Vector3})=>void){
  b.face([s*1.035,.225,.915],X.clone().multiplyScalar(-s),Y,()=>{
    b.fitting('Suit interface '+s,[0,0,0],.56,.33,()=>{
      interfaceUnit(b,s>0?1:2)
      const at=b.point([-.195,-.077,.1])
      feed({at,n:b.point([-.195,-.077,1.1]).sub(at)})
      for(const k of pair)b.box([k*.2,0,-.05],[.05,.26,.06],m.aluminum,'metal')
    })
  })
  b.face([s*1.0,-.16,.915],X.clone().multiplyScalar(-s),Y,()=>{
    if(s>0)b.fitting('Science rack',[0,-.01,.02],.62,.38,()=>scienceRack(b))
    else{
      b.fitting('Pressurant tank',[.14,-.01,.0],.36,.4,()=>tank(b,.155))
      b.fitting('Tool bag',[-.18,-.02,0],.26,.32,()=>{
        // Shelf the bag is strapped to
        cover(b,[0,0,-.008],.29,.32,.012,plate,'metal',.012)
        for(const v of pair)b.box([0,v*.12,-.07],[.22,.04,.12],m.aluminum,'metal')
        const load=new Restraints(b)
        pouch(b,[0,-.015,-.01],[.24,.31,.16],0x5f6b4e,64,'ИНСТРУМЕНТ ВКД',true)
        load.strap([-.15,.05,-.03],[.15,.05,-.03],.024,0xc17a33,.6)
      })
    }
  })
  mount(b,'Wall sockets '+s,s>0?.04:Math.PI-.04,1.42,.22,.33,()=>{
    backing(b,.2,.3,.02,plate)
    for(let k=0;k<4;k++)connector(b,[-.045+(k&1)*.09,.09-(k>>1)*.085,0],.0185,(['green','mated','steel','green'] as const)[k])
    b.detail(()=>{
      for(let k=0;k<4;k++)tag(b,[-.045+(k&1)*.09,.049-(k>>1)*.085,.0006],.05,.0135,(s>0?'25':'26')+k+'ГК','#a7aaa8','#15181a')
      for(const u of pair)for(const v of pair)pin(b,u*.088,v*.138,0,.0055)
    })
    number(b,0,-.1,0,s>0?'406':'206',30+s,.1)
  })
}

// Inclined consoles along the deck. Each has its own equipment above a
// lamp, a strap rail and the safety tethers between them.
function deckSide(b:Build,s:number){
  b.face([s*.6,-.829,.269],new Vector3(-s*.6,.829,0).normalize(),Z,()=>{
    b.box([0,.241,-.029],[.531,1.65,.14],0xc5b993,'paint',.02)
    for(const [y,h] of [[-.31,.52],[.89,.33]])cover(b,[0,y,.047],.5,h,.012,felt,'soft',.014)
    b.box([0,.351,.047],[.506,.7,.05],0xa9a894,'metal',.012)
    b.fitting('Side console '+s,[0,.353,.0725],.48,.66,()=>{
      cover(b,[0,0,.002],.478,.665,.006,0xd4cfba,'paint',.01)
      b.at([0,-.0,.0025],()=>{if(s>0)powerSide(b);else valveSide(b)})
      b.detail(()=>{
        for(const u of pair)for(const v of pair)pin(b,u*.224,v*.318,.002,.0065)
        tag(b,[.12,-.292,.0026],.17,.022,s>0?'ПАНЕЛЬ  403':'ПАНЕЛЬ  201','#d4cfba','#17191a')
      })
      if(s<0){rail(b,[-.03,-.273,.0025],.2,.045,false)}else rail(b,[-.1,-.285,.0025],.2,.045,false)
    })
    b.fitting('Console stowage '+s,[0,.89,.047],.5,.32,()=>{
      pouch(b,[s*.03,.01,0],[.34,.24,.075],s>0?0x274f80:orange,90+s,s>0?'ПЕРЧАТКИ  ОРЛАН':'УКЛАДКА  ВКД')
      for(const v of pair)strap(b,[-.23,v*.135,0],[.23,v*.135,0],.018)
    })
    b.fitting('Tether rail '+s,[0,-.31,.047],.5,.5,()=>{
      rail(b,[0,.19,0],.36,.05,false)
      for(let k=0;k<2;k++){
        const x=-.09+k*.17
        b.detail(()=>gathered(b,[[x,.155,.05],[x-.035,.06,.045],[x-.03,-.08,.035],[x+.03,-.12,.04],[x+.065,-.05,.045],[x+.05,.07,.04],[x+.035,.155,.05]],.0115,k?0xb65d25:s>0?0xa43230:0x2a5aa8))
        hook(b,[x,.165,.05],[0,0,0],0xd9dad4,.9);hook(b,[x+.036,.165,.05],[0,0,.1],m.silver,.9)
      }
      number(b,-.18,-.2,0,s>0?'104':'103',44+s,.09)
      strap(b,[-.08,-.2,0],[.22,-.2,0],.018)
    })
    b.box([0,-.63,.047],[.467,.098,.127],p.alum,'metal',.012)
    b.box([0,-.63,.118],[.414,.074,.018],0xfff4e8,'lamp',.005)
    b.diffuser([0,-.63,.129],.403,.067,.934,[1,.942,.843])
    b.fitting('Lamp guard '+s,[0,-.63,0],.45,.1,()=>cage(b,[0,0,0],.45,.084,.142,3,.035))
    b.rod([s*.273,-1.257,.092],[s*.273,.889,.092],.016,0xb5702c)
    for(const y of [-1.15,-.62,-.1,.42,.84])b.box([s*.273,y,.05],[.028,.03,.09],m.aluminum,'metal')
    for(const y of [-1.257,.889])b.box([s*.273,y,.05],[.034,.02,.11],0x8a5524,'metal')
  })
  // Pipe and cable run low on the wall, passing behind the lining at
  // both ends.
  for(let k=0;k<4;k++){
    const path:XYZ[]=[]
    const stops=[-1.49,-1.465,-1.4,-1.05,-.7,-.3,.1,.5,.9,1.25,1.4,1.465,1.49]
    for(const [i,z] of stops.entries()){
      const end=i===0||i===stops.length-1,q=cone(z)*(end?1.05:i===1||i===stops.length-2?.985:.965)-(end?0:.012*(k&1))
      const a=-.77-.024*k+.01*Math.sin(i*2.1+k)
      path.push([s*q*Math.cos(a),q*Math.sin(a),z])
    }
    b.cable(path,k===0?.013:.0075,[0x98a3a0,dacron,0x4b555b,dacron][k],k===0?'metal':'rubber',44,k===0?9:6)
  }
  b.fitting('Deck pipe clips '+s,[0,0,0],.1,3,()=>b.detail(()=>{
    for(const z of [-1.3,-1.02,-.7,.98,1.28]){
      const q=cone(z)*.965,a=-.8
      b.at([s*q*Math.cos(a),q*Math.sin(a),z],()=>b.box([0,0,0],[.036,.1,.02],m.aluminum,'metal'),[0,0,s>0?a:-a+Math.PI])
    }
  }))
}

function floor(b:Build){
  b.face([0,-1.02,.193],Y,Z,()=>{
    b.box([0,0,-.037],[.893,2.321,.145],0xc3b89e,'soft',.03)
    b.fitting('Floor covering',[0,0,0],.88,2.3,()=>{
      for(const [y,h] of [[-.845,.58],[.44,.5],[.94,.42]])cover(b,[0,y,.043],.86,h-.01,.012,0x77794f,'soft',.018)
      b.detail(()=>{
        for(const y of [-1.0,-.7,.44,.94])for(const s of pair)b.box([s*.38,y,.0435],[.05,.032,.0016],0x505233,'soft')
        for(const [y,h] of [[-.845,.55],[.94,.4]])b.box([0,y,.0437],[.024,h,.0014],0xc9c6b5,'soft')
      })
      for(const s of pair)floorGrille(b,[s*.2,.96,.043],.31,.3)
      floorGrille(b,[-.2,-.86,.043],.31,.42)
      rail(b,[.2,-.86,.043],.42,.055)
      number(b,.33,-.86,.0435,'101',3,.085)
    })
    b.box([0,-.175,.072],[.65,.6,.137],0xc5bfaf,'paint',.011)
    b.fitting('Airlock control panel',[0,-.165,.143],.6,.55,()=>{
      exitPanel(b)
      for(const s of pair)rail(b,[s*.313,0,-.003],.48,.05)
    })
    for(const s of pair)fan(b,.172*s,.45,.058,.095)
    b.fitting('Floor fan covers',[0,.45,.043],.6,.24,()=>{
      strap(b,[-.4,.28-.1,.001],[.4,.28-.1,.001],.018)
      b.detail(()=>{for(const s of pair)tag(b,[s*.172,-.145,.0007],.09,.018,s<0?'ВЕНТ  В1':'ВЕНТ  В2','#d8d4c2')})
    })
  })
}

// Ladder and air ducts between the suits.
function overhead(b:Build){
  b.face([0,1.067,.083],Y.clone().negate(),Z,()=>{
    for(const x of [-.131,.131]){
      b.rod([x,-1.233,.12],[x,1.31,.12],.016,p.alum,'metal',14)
      for(let k=-2;k<=2;k++)b.box([x,k*.48,.074],[.041,.043,.183],0x8e866b,'metal',.005)
    }
    b.fitting('Overhead ladder',[0,0,0],.3,2.5,()=>{
      for(const y of [-1.12,-.84,-.62,-.1,.13]){
        b.rod([-.131,y,.12],[.131,y,.12],.0125,0x9ba1a1,'metal',12)
        for(const s of pair)b.box([s*.131,y,.12],[.05,.036,.042],p.alum,'metal',.006)
      }
      b.detail(()=>{
        for(const [x,y] of [[-.131,-.98],[.131,-.36],[-.131,.26],[.131,1.12]])b.rod([x,y-.022,.12],[x,y+.022,.12],.0172,0xbd6a22,'soft',14)
        // The left upright is behind the loom, so its number is on a rung.
        b.at([.131,-.25,.1373],()=>tag(b,[0,0,0],.07,.022,'6113','#ece9dc'),[0,0,Math.PI/2])
        tag(b,[.05,-.84,.1335],.07,.02,'6112','#ece9dc')
      })
      hank(b,[0,-.226,.117],.085,.13,7,dacron,87,.0042)
      gathered(b,[[-.1,-.62,.14],[-.02,-.72,.16],[.07,-.7,.155],[.09,-.86,.15],[-.03,-.98,.16],[-.115,-1.09,.145]],.013,0xb65d25)
      hook(b,[-.1,-.61,.14],[0,0,.4],0xd9dad4)
    })
    b.box([0,.742,.069],[.331,.29,.166],0x968c76,'metal',.017)
    fan(b,0,.74,.159,.092)
    b.fitting('Overhead air unit',[0,.742,.15],.33,.29,()=>b.detail(()=>{
      tag(b,[0,.127,.0024],.16,.02,'ВОЗДУХОВОД','#b3aa92')
      for(const s of pair)for(const k of pair)pin(b,s*.148,k*.126,.002,.006)
    }))
    b.box([0,.417,.12],[.294,.123,.141],steel,'metal',.009)
    b.box([0,.417,.195],[.244,.079,.021],0xfff7df,'lamp',.005)
    b.diffuser([0,.417,.207],.231,.069,.894,[1,.925,.812])
    b.fitting('Overhead lamp guard',[0,.417,.19],.3,.1,()=>cage(b,[0,0,0],.275,.094,.036,3,.05))
    for(let k=0;k<3;k++)b.cable([[-.1+k*.016,-1.3,.02],[-.1+k*.014,-1.2,.1],[-.147+k*.012,-.483,.165+k*.004],[-.16+k*.012,.114,.157],[-.185+k*.01,.46,.126],[-.19+k*.012,.75,.14],[-.15+k*.014,1.05,.16],[-.12+k*.014,1.24,.1],[-.12+k*.014,1.34,-.02]],.007,[p.black,dacron,0x6b757b][k],'rubber',40,6)
  })
}

// Equipment in the narrow bays by the two end hatches.
function endBays(b:Build){
  // Zvezda end, clockwise from the +x wall
  mount(b,'Fuse block',.1,-1.32,.24,.31,()=>{
    backing(b,.23,.29,.03,plate);fuses(b,[0,.02,0],.17,.21,'БПП-30  А15',5)
    b.detail(()=>tag(b,[0,-.122,.0006],.12,.02,'ПАНЕЛЬ  401','#a7aaa8'))
  },'level',.011)
  mount(b,'Distribution block',Math.PI-.1,-1.32,.24,.31,()=>{
    backing(b,.23,.29,.03,plate);fuses(b,[0,.045,0],.18,.16,'РБС-10/4',8,'jack')
    manometer(b,[-.055,-.09,0],.04,.745,{unit:'мм рт.ст.',top:1000,name:'ДАВЛЕНИЕ'})
    b.detail(()=>tag(b,[.055,-.09,.0006],.08,.02,'402','#a7aaa8'))
  },'level',.011)
  for(const s of pair){
    const a=Math.PI/2-s*.72
    mount(b,'Duct fan '+s,a,-1.3,.24,.24,()=>{
      backing(b,.25,.25,.035,0xd9d4c0);blower(b,[0,0,0],.088,.065)
    },'axis')
    mount(b,'Relay boxes '+s,Math.PI/2-s*.36,-1.36,.12,.2,()=>{
      for(const k of pair){
        b.box([k*.052,0,.02],[.082,.125,.046],0x868d8d,'paint',.006)
        b.box([k*.052,-.0,.0435],[.052,.075,.003],0x939a99,'paint')
        b.rod([k*.052,.062,.02],[k*.052,.092,.02],.0095,0xb19a59,'metal',9)
        b.cable([[k*.052,.09,.02],[k*.052,.125,.024],[k*.04,.17,.012],[k*.03,.2,-.02]],.0045,dacron,'rubber',10,5)
      }
      b.detail(()=>{for(const k of pair)tag(b,[k*.052,.0,.0454],.05,.018,'≠5УН1-А'+(k+4),'#939a99','#15191a')})
    },'axis')
    // Instrument sockets low on the wall, by the floor
    mount(b,'Service sockets '+s,-Math.PI/2+s*.62,-1.36,.3,.12,()=>{
      backing(b,.31,.13,.04,plate)
      for(let k=0;k<4;k++)connector(b,[(k-1.5)*.066,.012,0],.0175,(s>0?['green','mated','steel','green'] as const:['mated','green','green','open'] as const)[k])
      b.detail(()=>{for(let k=0;k<4;k++)tag(b,[(k-1.5)*.066,-.034,.0006],.05,.0135,'Х'+(s>0?31:41)+k,'#a7aaa8','#15181a')})
    },'axis')
    // Progress end
    mount(b,'Hatch drive '+s,-Math.PI/2+s*.55,1.46,.24,.13,()=>{
      backing(b,.25,.14,.035,0xd4d1c3)
      if(s>0)driveCover(b)
      else{handwheel(b,[-.055,0,0],.042,'КВД',.2);manometer(b,[.06,0,0],.046,.745,{unit:'мм рт.ст.',top:1000,name:'ДАВЛЕНИЕ'})}
    },'axis')
  }
  mount(b,'Bulkhead connectors',Math.PI/2,-1.52,.26,.1,()=>bulkheadPlugs(b,4),'axis',.004)
  for(const [i,id] of [2,7,12].entries())
    mount(b,'Crew sticker '+i,Math.PI/2+(i-1)*.125,1.5,.08,.08,()=>stickers(b,[id]),'axis',.002)
  mount(b,'Floor plate',-Math.PI/2,-1.36,.34,.2,()=>{
    backing(b,.36,.23,.04,0x77794f)
    strap(b,[-.14,.04,0],[.14,.04,0],.02);number(b,0,-.045,0,'102',6,.09)
  },'axis')
  for(const s of pair)mount(b,'Wall strap '+s,s>0?-.33:Math.PI+.33,-1.36,.3,.06,()=>{
    strap(b,[-.15,0,0],[.15,0,0],.02,0xb8702e,.026)
    b.detail(()=>s>0?torch(b,[0,0,.013],0,0x2b2f33):tapeRoll(b,[.02,0,0],.05,0xc9cbc7))
  },'level',.006)
  mount(b,'Medical kit',.47,-1.32,.22,.28,()=>medicalKit(b),'level',.006)
  mount(b,'Flight documents',Math.PI-.47,-1.32,.22,.28,()=>flightBook(b),'level',.006)
  mount(b,'Suit absorber cartridge',.56,1.4,.3,.2,()=>absorber(b),'level',.01)
  mount(b,'Suit battery',Math.PI-.56,1.4,.3,.18,()=>battery(b),'level',.01)
  // Copper covers over the fasteners of the shell
  for(const s of pair)for(const [i,[a,z]] of [[-.5,.5],[-.52,.64],[-.56,-1.17],[-.6,-1.44],[.72,1.13]].entries())
    mount(b,'Fastener cover '+s+i,s>0?a:Math.PI-a,z,.07,.07,()=>dome(b),'level',.001)
}
