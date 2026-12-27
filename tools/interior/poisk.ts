import {MathUtils,Vector3} from 'three'
import {Build,type XYZ,type Paint,Random,palette as p,TAU,X,Y,Z,outline} from './mesh'
import {fan} from './equipment'
import {closure,bulkheadPlugs,driveCover,steel,stickers} from './minilab-ends'
import {Restraints} from './fittings/cargo-strap'
import {orlan} from './orlan'
import {gathered,hook} from './orlan-rig'
import {cage,connector,dacron,torch,felt,fuses,handwheel,hank,manometer,number,orange,pin,plate,pouch,rail,strap,tag,blower} from './fittings/minilab'
import {absorber,battery,dome,exitPanel,flightBook,medicalKit,floorGrille,interfaceUnit,powerSide,scienceRack,tank,valveSide} from './fittings/airlock'
import {cover,metal as m} from './fittings/mechanical'
import {annulus} from './fittings/rings'
import {evaRim} from './fittings/poisk-hatch'
import {tapeRoll} from './fittings/rassvet-lab'
import {poiskGlass} from '../../src/station/poisk'
import {poiskHatchZ,type Room} from '../../src/station/layout'

const pair=[-1,1]
const lining=0xddd4b4
// Inside the MRM-2 shell (IGOAL 272). Only the belt between the two
// exits has the full diameter. The shoulder under the docking collar
// is much steeper than the one leading into Zvezda.
function cone(z:number){
  if(z<-.946)return 1.039-.32*Math.min(1,((z+.946)/.669)**2)
  if(z<0)return 1.039+.084*MathUtils.smoothstep(z,-.946,-.672)
  if(z<1.15)return 1.123-.084*MathUtils.smoothstep(z,.012,.289)
  return Math.max(.65,1.039-1.09*(z-1.15))
}
// The circular inset on the forward face depresses the insulation
// behind one deck console. Both adjoining sheets share this profile.
function liningRadius(z:number,forward:number){
  const r=cone(z)
  if(forward<.75)return r
  return Math.min(r,.951+1.675*(z+.073)**2+3.21*(1-forward))
}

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

// Gather the sewn cover onto the round blue return. The back seam
// follows the insulation (including the dent by the forward console).
// Limit its width along the module axis to clear the two wiring looms.
function hatchCover(b:Build,side:number,edge:XYZ[]){
  const rows:XYZ[][]=[edge]
  const x0=side*poiskHatchZ
  for(const [i,p] of edge.entries()){
    const a=TAU*i/edge.length,c=Math.cos(a),s=Math.sin(a)
    const point=(r:number,h:number):XYZ=>[x0+r*c,r*s,h-poiskGlass.seat]
    // Keep each fold in register from the wall seam to the drawstring.
    const crease=(t:number)=>.007*Math.sin(13*a+t)+.005*Math.sin(21*a-.6*t)+.003*Math.sin(31*a+t)
    const lip=.13+.026*s*s
    const roll=point(.559,lip+crease(0)*.45)
    const row:XYZ[]=[]
    for(const [t,lift,height] of [[.056,.008,.24],[.19,.014,.65],[.43,.02,1],[.67,.019,1],[.85,.014,.7],[.93,.009,.6]]){
      row.push([MathUtils.lerp(p[0],roll[0],t),MathUtils.lerp(p[1],roll[1],t),
        MathUtils.lerp(p[2],roll[2],t)+lift+height*crease(t-1)])
    }
    row.push(roll,point(.554,lip-.001+crease(0)*.35),point(.549,lip+crease(0)*.25),point(.544,.116))
    row.forEach((q,j)=>(rows[j+1]??=[]).push(q))
  }
  b.lining(rows,i=>i===7?0xcac4b3:i>7?0xe2dfd2:0xeae7de,'soft',{cuts:[12,36,60,84],stitched:true})
}

function shell(b:Build,room:Room,side:number,wall:boolean){
  const half=room.length*.5
  const inward=(wall?X:Y).clone().multiplyScalar(-side)
  b.face([0,0,0],inward,wall?Y:X,()=>{
    const radiusAt=(x:number)=>cone((wall?side:-side)*x)
    const x0=wall?side*poiskHatchZ:0
    const steps=96
    const profile=(u:number):XYZ[]=>Array.from({length:steps},(_,i)=>{
      const a=TAU*i/steps,c=Math.cos(a),s=Math.sin(a)
      const edge=1/Math.max(Math.abs(c),Math.abs(s))
      const seam=.633+.048*s*s+.078*Math.sin(2*a)**2
      const xi=wall?x0+seam*c:.004*c
      const arc=wall?Math.asin(s*seam/radiusAt(xi)):s*.003
      const along=(wall?side:-side)*c>0?1.412:half
      const x=xi+(along*c*edge-xi)*u
      const y=arc+(s*Math.PI*.25*edge-arc)*u
      const forward=Math.SQRT1_2*(side*Math.cos(y)-Math.sin(y))*(wall?1:-1)
      const radius=liningRadius((wall?side:-side)*x,forward)
      return [x,radius*Math.sin(y),-radius*Math.cos(y)]
    })
    // Seams follow the corners, where the four quilted panels meet.
    const panels=Array.from({length:19},(_,i)=>profile(1-i/18))
    b.lining(panels,wall?lining:side===1?0xd3c7a0:0xe3dcc2,'soft',
      {cuts:[12,36,60,84]})
    if(wall){
      // Lap the conical flange under the blue hatch instead of
      // stopping short of its bevel at oblique angles.
      const seam=panels.at(-1)!
      b.strip(seam,outline(.587,.587,-1.112,1,steps,x0,0),0x8f8e80,'metal')
      b.fitting('Spacewalk hatch',[x0,0,-poiskGlass.seat],1.2,1.2,()=>evaRim(b))
      hatchCover(b,side,seam)
    }else b.disc([0,0,-1.12],.016,.008,lining,'soft',10)
  })
}

// Fabric seams, tape and snaps that hold the lining to the shell.
function upholstery(b:Build){
  b.fitting('Lining seams',[0,0,0],1,1,()=>b.detail(()=>{
    const at=(a:number,z:number,lift=.0015):XYZ=>{
      const r=liningRadius(z,Math.cos(a+Math.PI/4))-lift
      return [r*Math.cos(a),r*Math.sin(a),z]
    }
    for(const z of [-1.16,.5,1.2])for(const from of [.79,2.36,3.93,5.5]){
      if(z===.5&&from>5)continue
      const path=Array.from({length:13},(_,i)=>at(from+1.56*i/12,z))
      b.cable(path,.0026,0xb6aa86,'soft',26,4)
    }
    for(const a of [.42,.95,2.19,2.72,3.5,5.92])for(const [z0,z1] of [[-1.62,-1.02],[.36,1.38]]){
      b.cable(Array.from({length:7},(_,i)=>at(a,z0+(z1-z0)*i/6)),.0024,0xb6aa86,'soft',12,4)
    }
    // Yellow tape over the joints beside the end frames
    for(const z of [-1.6,1.332])for(const [a0,a1] of [[.5,1.05],[2.1,2.65],[3.3,3.8],[5.6,6.1]]){
      const n=8
      for(let i=0;i<n;i++){
        const u=a0+(a1-a0)*i/n,v=a0+(a1-a0)*(i+1)/n
        b.quad(at(u,z-.018,.002),at(v,z-.018,.002),at(v,z+.018,.002),at(u,z+.018,.002),0xd9a81f,'soft')
      }
    }
    for(const z of [-1.4,-1.08,.42,.78,1.14,1.32])for(let i=0;i<12;i++){
      const a=TAU*(i+.35)/12
      if(z>.3&&z<1.3&&Math.sin(a)>.4)continue
      const q=at(a,z,.002)
      b.rod(q,[q[0]*.995,q[1]*.995,q[2]],.0075,0x4a463b,'metal',7)
    }
  }))
}

export function poisk(b:Build,room:Room){
  const hoses:{at:Vector3;n:Vector3}[]=[]
  const inlets=new Map<number,ReturnType<typeof interfaceUnit>>()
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
      b.fitting('Orlan spacesuit '+s,[0,0,.13],1,1.6,()=>b.at([0,s<0?.029:-.041,0],()=>{
        const port=orlan(b,new Random(8207+s),s)
        hoses.push(port)
      },[.021,s*.077,s<0?-.047:.023]))
      b.cable([[-.18,.71,-.024],[0,.627,.068],[.224,.59,.157],[.26,.322,.141],[.189,.076,.098]],.0095,0xd8d2bf,'soft',22,7)
      gathered(b,[[s*-.189,.63,.05],[s*-.23,.5,.1],[s*-.27,.3,.12],[s*-.25,.12,.1],[s*-.189,.02,-.01]],.012,0xb65d25)
      hook(b,[s*-.189,.655,.05],[0,0,0],0xd9dad4,1.1)
    })
    sideWall(b,s,point=>inlets.set(s,point))
    deckSide(b,s)
  }
  // Route the white umbilical above the sleeve. Fan it back out to the
  // oxygen socket, the two water connections and the telemetry plug.
  for(const [i,s] of pair.entries()){
    const suit=hoses[i],ports=inlets.get(s)!
    const coupling=ports[1].at.clone().lerp(ports[2].at,.5).addScaledVector(X,-s*.195)
    const stem=(dx:number)=>coupling.clone().addScaledVector(X,s*dx).toArray()
    const path:XYZ[]=[suit.at.toArray(),suit.at.clone().addScaledVector(suit.n,.078).toArray(),
      [s*.65,.331,s<0?.823:.744],[s*.628,.235,s<0?.926:.838],
      [s*.643,.166,coupling.z],stem(-.067),stem(.015)]
    b.fitting('Suit hose '+s,[0,0,0],.28,.53,()=>{
      b.cable(path,.018,0xe6e0cf,'soft',32,10)
      b.rod(stem(-.054),stem(.02),.0245,m.silver,'metal',18)
      b.rod(stem(-.021),stem(-.011),.027,m.gun,'metal',18)
      for(const t of [-.044,-.004])b.rod(stem(t),stem(t+.014),.0252,s>0?0xb32c29:0x2558a5,'paint',18)
      for(const [j,{at,color}] of ports.entries()){
        const signal=j===3,offset=(j-1.5)*s
        const plug=(d:number)=>at.clone().addScaledVector(X,-s*d).toArray()
        const tip=coupling.clone().addScaledVector(X,s*.014).addScaledVector(Z,offset*.011)
        const mid=tip.clone().lerp(at,.41).addScaledVector(Y,-.033+.018*Math.cos(j))
        b.cable([tip.toArray(),mid.toArray(),plug(.069),plug(.018)],signal?.005:.0081,signal?m.iron:dacron,signal?'rubber':'soft',15,7)
        b.rod(plug(-.002),plug(.025),signal?.014:.021,m.silver,'metal',12)
        b.rod(plug(.007),plug(.016),signal?.015:.022,color,'paint',12)
        b.rod(plug(.021),plug(.04),signal?.009:.013,m.tungsten,'metal',10)
      }
    })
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
    // The narrower shoulder of the compartment is only 1.024 m
    // from the centre at the middle of the rear rail. Give the hand
    // space behind the rail and land the feet on the curved insulation.
    const front=.974,back=front+.016,tint=y>0?0x9d9a8f:0xa9aeac
    const rows:XYZ[][]=[]
    for(let k=0;k<=20;k++){
      const a=(k/20-.5)*2*half
      rows.push([on(a,front,-.015),on(a,front,.015),on(a,front+.003,.018),on(a,back-.003,.018),
        on(a,back,.015),on(a,back,-.015),on(a,back-.003,-.018),on(a,front+.003,-.018)])
    }
    b.loft(s>0?rows:rows.reverse(),tint,'metal')
    b.fitting('Hatch hand rail '+s+y,[0,0,0],.1,1.3,()=>{
      for(const a of [-half,-.33,0,.33,half]){
        const wall=liningRadius(z(a),Math.SQRT1_2*(s*Math.cos(a)-Math.sin(a)))
        b.rod(on(a,back-.005),on(a,wall),.011,m.aluminum,'metal',12)
        b.rod(on(a,wall-.008),on(a,wall+.008),.023,m.nickel,'metal',16)
        b.rod(on(a,front-.002),on(a,front+.001),.01,m.tungsten,'metal',12)
        b.detail(()=>b.rod(on(a,front-.007),on(a,front-.002),.007,m.aluminum,'metal',6))
      }
      for(const a of [-half,half])b.at(on(a,front+.008),()=>{
        b.box([0,0,0],[.017,.012,.036],m.tungsten,'metal',.003)
      },[0,0,s>0?a:Math.PI-a])
      b.detail(()=>{
        for(const a of [-.48,.2]){
          const n=new Vector3(-s*Math.cos(a),-Math.sin(a),0)
          b.face(on(a,front-.002),n,Y,()=>b.at([0,0,0],()=>{
            cover(b,[0,0,0],.078,.031,.005,m.aluminum,'metal',.002)
            tag(b,[0,0,.0004],.075,.03,String(6101+i+(s>0?2:0)),'#ece9dc','#17191b')
          },[0,0,Math.PI/2]))
        }
      })
    })
    // Loom clipped to the wall on the outboard side of the supports.
    for(let k=0;k<3;k++){
      const path:XYZ[]=[on(-half-.045,1.055,.05),on(-half-.035,1.028,.05+.012*k)]
      for(let j=0;j<=9;j++){
        const a=(j/9-.5)*2*half
        path.push(on(a,1.022+.006*Math.sin(j*2+k),.045+.0145*k+.004*Math.cos(j*1.7+k*2)))
      }
      path.push(on(half+.035,1.028,.05+.012*k),on(half+.045,1.055,.05))
      b.cable(path,.0072,[dacron,0x3b4348,0xb9b5a5][k],'rubber',28,5)
    }
    b.fitting('Rail loom ties '+s+y,[0,0,0],.1,1.3,()=>b.detail(()=>{
      for(let k=0;k<7;k++){
        const a=(k/6-.5)*1.24
        b.at(on(a,1.022,.06),()=>{
          b.box([0,0,0],[.024,.015,.049],k%3?p.black:0xc9b98c,'soft',.002)
          b.box([.016,0,0],[.012,.012,.031],m.iron,'metal')
        },[0,0,s>0?a:Math.PI-a])
      }
    }))
  }
}

// The wall beyond each hatch: the suit panel above, and stores or
// science equipment below it.
function sideWall(b:Build,s:number,feed:(ports:ReturnType<typeof interfaceUnit>)=>void){
  b.face([s*.983,.212,.89],X.clone().multiplyScalar(-s),Y,()=>{
    b.fitting('Suit interface '+s,[0,0,0],.56,.33,()=>{
      feed(interfaceUnit(b,s>0?1:2))
      for(const k of pair)b.box([k*.2,-.031,-.034],[.05,.156,.045],m.aluminum,'metal')
    })
  })
  b.face([s*.959,-.16,.877],X.clone().multiplyScalar(-s),Y,()=>{
    if(s>0)b.fitting('Science rack',[0,-.01,.02],.62,.38,()=>scienceRack(b))
    else{
      b.fitting('Pressurant tank',[.14,-.01,.0],.36,.4,()=>tank(b,.155))
      b.fitting('Tool bag',[-.18,-.02,0],.26,.32,()=>{
        // Shelf the bag is strapped to
        cover(b,[0,0,-.008],.29,.32,.012,plate,'metal',.012)
        for(const v of pair)b.box([0,v*.12,-.032],[.22,.04,.056],m.aluminum,'metal')
        const load=new Restraints(b)
        pouch(b,[0,-.015,-.01],[.24,.31,.16],0x5f6b4e,64,'ИНСТРУМЕНТ ВКД',true)
        load.strap([-.15,.05,-.03],[.15,.05,-.03],.024,0xc17a33,.6)
      })
    }
  })
  mount(b,'Wall sockets '+s,s>0?.04:Math.PI-.04,1.34,.22,.33,()=>{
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
  const normal=new Vector3(-s*.6,.829,0).normalize()
  b.face(normal.clone().multiplyScalar(s>0?-.927:-.974).setZ(.245).toArray(),normal,Z,()=>{
    b.box([0,.189,-.001],[.531,1.546,.084],0xc5b993,'paint',.02)
    for(const [y,h] of [[-.31,.52],[.826,.265]])cover(b,[0,y,.047],.5,h,.012,felt,'soft',.014)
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
    b.fitting('Console stowage '+s,[0,.824,.047],.5,.32,()=>{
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
    // Recess the fitting over the inset, clear of the swinging door.
    b.at([0,-.63,s>0?-.047:0],()=>{
      b.box([0,0,.047],[.467,.098,.127],p.alum,'metal',.012)
      b.box([0,0,.118],[.414,.074,.018],0xfff4e8,'lamp',.005)
      b.diffuser([0,0,.129],.403,.067,.934,[1,.942,.843])
      b.fitting('Lamp guard '+s,[0,0,0],.45,.1,()=>cage(b,[0,0,0],.45,.084,.142,3,.035))
    })
    b.rod([s*.273,-1.257,.092],[s*.273,.889,.092],.016,0xb5702c)
    for(const y of [-1.15,-.62,-.1,.42,.84])b.box([s*.273,y,.05],[.028,.03,.09],m.aluminum,'metal')
    for(const y of [-1.257,.889])b.box([s*.273,y,.05],[.034,.02,.11],0x8a5524,'metal')
  })
  // Pipe and cable run low on the wall, passing behind the lining at
  // both ends.
  for(let k=0;k<4;k++){
    const path:XYZ[]=[]
    const stops=[-1.49,-1.465,-1.4,-1.05,-.7,-.42,-.28,-.06,.13,.25,.5,.9,1.115,1.25,1.31,1.335]
    for(const [i,z] of stops.entries()){
      const end=i===0||i===stops.length-1
      const a=-.77-.024*k+.01*Math.sin(i*2.1+k)
      const r=liningRadius(z,s>0?Math.cos(a+Math.PI/4):0)
      const q=r*(end?1.018:i===1||i===stops.length-2?.985:.965)-(end?0:.012*(k&1))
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
  b.face([0,-.95,.193],Y,Z,()=>{
    b.box([0,-.082,.004],[.893,2.158,.063],0xc3b89e,'soft',.024)
    b.fitting('Floor covering',[0,0,0],.88,2.16,()=>{
      for(const [y,h] of [[-.845,.58],[.408,.408],[.811,.384]])cover(b,[0,y,.043],.86,h-.01,.012,0x77794f,'soft',.018)
      b.detail(()=>{
        for(const y of [-1.0,-.7,.44,.94])for(const s of pair)b.box([s*.38,y,.0435],[.05,.032,.0016],0x505233,'soft')
        for(const [y,h] of [[-.845,.55],[.811,.359]])b.box([0,y,.0437],[.024,h,.0014],0xc9c6b5,'soft')
      })
      for(const s of pair)floorGrille(b,[s*.2,.81,.043],.31,.3)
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
  b.face([0,1.029,.083],Y.clone().negate(),Z,()=>{
    for(const x of [-.131,.131]){
      b.rod([x,-1.233,.12],[x,1.196,.12],.016,p.alum,'metal',14)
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
    for(let k=0;k<3;k++)b.cable([[-.1+k*.016,-1.3,.02],[-.1+k*.014,-1.2,.1],[-.147+k*.012,-.483,.165+k*.004],[-.16+k*.012,.114,.157],[-.185+k*.01,.46,.126],[-.19+k*.012,.75,.14],[-.15+k*.014,1.05,.16],[-.12+k*.014,1.136,.1],[-.12+k*.014,1.151,.063]],.007,[p.black,dacron,0x6b757b][k],'rubber',40,6)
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
    mount(b,'Hatch drive '+s,-Math.PI/2+s*.55,1.366,.24,.13,()=>{
      backing(b,.25,.14,.035,0xd4d1c3)
      if(s>0)driveCover(b)
      else{handwheel(b,[-.055,0,0],.042,'КВД',.2);manometer(b,[.06,0,0],.046,.745,{unit:'мм рт.ст.',top:1000,name:'ДАВЛЕНИЕ'})}
    },'axis')
  }
  mount(b,'Bulkhead connectors',Math.PI/2,-1.52,.26,.1,()=>bulkheadPlugs(b,4),'axis',.004)
  for(const [i,id] of [2,7,12].entries())
    mount(b,'Crew sticker '+i,Math.PI/2+(i-1)*.125,1.371,.08,.08,()=>stickers(b,[id]),'axis',.002)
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
  mount(b,'Suit absorber cartridge',.56,1.315,.3,.2,()=>absorber(b),'level',.01)
  mount(b,'Suit battery',Math.PI-.56,1.315,.3,.18,()=>battery(b),'level',.01)
  // Copper covers over the fasteners of the shell
  for(const s of pair)for(const [i,[a,z]] of [[-.5,.5],[-.52,.64],[-.56,-1.17],[-.6,-1.44],[.72,1.13]].entries())
    mount(b,'Fastener cover '+s+i,s>0?a:Math.PI-a,z,.07,.07,()=>dome(b),'level',.001)
}
