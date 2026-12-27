// Quest uses the Shuttle B-type pressure hatch without the central
// window. Work in the plane of the leaf, with Z pointing into the cabin.
// The low side is visible between the swinging leaf and thermal blanket.
import {Group,Quaternion,Vector3,Vector4} from 'three'
import {actuatorHeight,crank,pullBar,questOffset,rockerTravel,PressureHatch,type HatchPart} from '../../../src/station/quest'
import type {Room} from '../../../src/station/layout'
import {Build,TAU,Y,Z,type XYZ} from '../mesh'
import {label} from '../atlas'
import {metal as m,cover,screw} from './mechanical'
import {annulus} from './rings'
import {nameplate} from './nameplate'
import {hatchNotice,pressureGauge} from './airlock-console'

const gold=0xe3b735,arm=0xb5b3a9,leaf=0xd9d8d2
const {sin,cos,PI}=Math

function circle(b:Build,x:number,y:number,z:number,r:number,n:number,diameter:number){
  for(let i=0;i<n;i++){
    const a=(i+.5)*TAU/n
    screw(b,x+r*cos(a),y+r*sin(a),z,diameter*.5)
  }
}

// Tapered webs cast into the high-pressure face. Leave flats between
// them for the valve caps, gauge and warning plate.
function web(b:Build,a:number,end:number){
  b.at([0,0,0],()=>{
    const rim=(h:number,w:number):XYZ[]=>[
      [.093,-w*.78,h],[end-.021,-w,h],[end,-w*.72,h-.004],[end,w*.72,h-.004],[end-.021,w,h],[.093,w*.78,h],
    ]
    b.strip(rim(.166,.029),rim(.181,.0155),leaf)
    b.strip(rim(.181,.0155),rim(.206,.009),leaf)
    b.strip(rim(.206,.009),rim(.21,.0068),leaf)
    const [p,q,r,s,t,u]=rim(.21,.0068)
    b.quad(p,q,t,u,leaf)
    b.quad(q,r,s,t,leaf)
    for(const x of [.151,end-.054])screw(b,x,0,.21,.0032)
  },[0,0,a])
}

function valve(b:Build,y:number){
  b.at([0,y,.177],()=>{
    b.disc([0,0,.002],.049,.011,m.nickel,'metal',24)
    annulus(b,[0,0,.016],.045,.034,.013,m.aluminum)
    b.disc([0,0,.024],.036,.041,m.iron,'metal',24)
    b.disc([0,0,.044],.039,.035,0x28282a,'rubber',28)
    b.disc([0,0,.061],.033,.004,m.black,'rubber')
    b.disc([0,0,.064],.014,.004,0x536a79,'metal')
    for(let i=0;i<20;i++)b.at([0,0,0],()=>{
      b.box([.039,0,.045],[.0028,.004,.028],0x343537,'rubber')
    },[0,0,i*TAU/20])
    for(const s of [-1,1])screw(b,s*.041,0,.016,.0035)
    b.cable([[.013,.023,.057],[.041,.018,.064],[.054,-.006,.037],[.044,-.022,.012],[.028,-.019,.004]],
      .0015,m.nickel,'metal',14,5)
  })
}

// A fixed yellow pull handle spans the two clearance pockets. The
// dark collars sit inboard of the two separate mounting flanges.
function pull(b:Build,z:number,h:number){
  const y=-pullBar.offset
  for(const s of [-1,1]){
    cover(b,[.117*s,y,z+.008],.055,.05,.027,gold,'anodized')
    b.rod([s*.117,y,z],[s*.11,y,h+.003],.016,gold,'anodized',14)
    b.rod([s*.116,y,z+.009],[s*.116,y,z+.019],.018,m.gun,'metal')
    for(const k of [-1,1])screw(b,s*.136,y+.016*k,z+.008,.004)
  }
  b.rod([-.12,y,h],[.12,y,h],pullBar.radius,gold,'anodized',16)
  for(const s of [-1,1])b.rod([s*.092,y,h],[s*.096,y,h],pullBar.radius+.0007,0xb88b17,'anodized')
}

function gearbox(b:Build){
  const y=actuatorHeight
  b.disc([0,y,.193],.091,.046,arm,'metal',48)
  b.disc([0,y,.211],.078,.052,m.aluminum,'metal',40)
  annulus(b,[0,y,.221],.091,.075,.013,gold,'anodized',56)
  annulus(b,[0,y,.239],.074,.058,.016,m.gun,'metal',48)
  circle(b,0,y,.239,.065,10,.0085)
  b.disc([0,y,.238],.055,.019,m.nickel,'metal',32)
  b.disc([0,y,.249],.036,.016,m.iron,'metal')
  annulus(b,[0,y,.265],.029,.022,.011,m.aluminum,'metal')
  for(const s of [-1,1]){
    // Circumferential arrows below the crank, in opposite senses.
    for(let j=0;j<8;j++){
      const a=.07*j-.24
      b.at([0,y,.222],()=>b.box([s*.083,0,0],[.0024,.0069,.001],m.black),[0,0,a])
    }
    for(const d of [-1,1])b.rod([s*.079,y+s*.026,.222],[s*(.081+d*.004),y+s*.017,.222],.0013,m.black)
  }
}

export function cabinFace(b:Build){
  for(const s of [-1,1]){
    for(const [a,end] of [[.28,.445],[.79,.445],[1.07,.427],[-.09,.445],[-.65,.446],[-1.03,.402]]){
      web(b,s>0?a:PI-a,end)
    }
  }
  // Shallow scallops in the casting run into the surrounding lip.
  // Keep the paired round ends in the same surface as the parent web.
  for(const sign of [-1,1])for(const [a,w] of [[.53,.372],[.094,.263],[-.401,.368],[-.84,.207],[1.264,.255]]){
    const edge=(k:number,r:number,z:number):XYZ=>{
      const angle=a+(k/32-.5)*w
      return [r*cos(angle),r*sin(angle),.1767+Math.min(1,k/2,(32-k)/2)*(z-.1767)]
    }
    const profile=(k:number)=>{
      const x=Math.abs(k-16)
      const r=.379-.016*Math.sqrt(Math.max(0,1-((x-8)/3.5)**2))+.009*Math.max(0,x-14)**2
      return [edge(k,.45,.178),edge(k,.43,.181),edge(k,r+.003,.181),edge(k,r,.177)]
    }
    b.at([0,0,0],()=>{
      let last=profile(0)
      for(let i=1;i<=32;i++){
        const row=profile(i)
        for(let j=0;j<3;j++)b.quad(last[j],row[j],row[j+1],last[j+1],leaf)
        last=row
      }
    },[0,0,sign>0?0:PI-2*a])
  }
  // The ISS leaf is blank here, unlike the Orbiter's viewing port.
  b.disc([0,0,.179],.101,.031,leaf,'paint',48)
  annulus(b,[0,0,.211],.1,.078,.021,m.aluminum,'metal',48)
  b.disc([0,0,.197],.078,.01,0xa9a89f,'paint',48)
  circle(b,0,0,.211,.089,10,.007)
  gearbox(b)
  pull(b,.19,pullBar.height)
  valve(b,-.183)
  valve(b,-.285)
  cover(b,[-.295,-.107,.19],.125,.115,.021,leaf)
  hatchNotice(b,[-.295,-.107,.204],'EVA HATCH')
  b.disc([.297,-.11,.177],.047,.013,m.aluminum,'metal',32)
  pressureGauge(b,[.297,-.11,.182],.052,0)
  cover(b,[0,-.364,.216],.241,.048,.047,arm,'metal',.009)
  b.decal([0,-.364,.2166],.218,.036,label('EVA   /   HATCH','#212528','#f2f3ee',256,38))
  nameplate(b,[.159,.239,.215],.098,.024,.045,label('LATCH','#287853','#f6f6f1',113,28))
  nameplate(b,[-.166,.239,.215],.107,.024,.045,label('UNLATCH','#962f22','#f6f6f1',131,28))
  for(const s of [-1,1])for(const a of [1.204,1.332]){
    screw(b,.411*s*cos(a),.411*sin(a),.181,.004)
  }
}

function handCrank(b:Build,grip:number){
  const {arm:x,base,radius:r}=crank,end=base+grip
  b.disc([0,0,-.013],.021,.026,m.nickel,'metal')
  b.disc([0,0,0],.033,.021,m.iron,'metal',32)
  cover(b,[.087,0,.009],.179,.031,.018,m.aluminum,'metal',.008)
  cover(b,[.093,0,.01],.111,.013,.004,0x888780,'metal',.005)
  b.disc([0,0,.011],.026,.008,arm,'metal')
  b.disc([0,0,.018],.014,.007,m.gun,'metal',6)
  b.disc([x,0,.003],.021,.026,m.nickel,'metal',18)
  // A captive, freely turning knob with rubber lands and metal ferrules.
  b.disc([x,0,.034],.012,.046,m.silver,'metal',18)
  b.disc([x,0,base+grip/2],r-.001,grip,0x2d2c29,'rubber',24)
  const lands=Math.round((grip-.01)/.0065)
  for(let i=0;i<lands;i++)b.disc([x,0,base+.008+i*(grip-.016)/(lands-1)],r,.002,0x454340,'rubber',20)
  for(const z of [base,end])b.disc([x,0,z],r+.001,.006,arm,'metal',24)
  b.disc([x,0,end+.003],.018,.002,gold,'anodized')
  screw(b,x,0,end+.004,.005)
  // Safety catch and pin.
  cover(b,[.025,-.014,.025],.059,.016,.012,gold,'anodized',.005)
  b.disc([.006,-.014,.018],.006,.022,m.iron,'metal')
  for(let i=0;i<3;i++)b.at([.024+i*.01,-.014,.0255],()=>b.box([0,0,0],[.004,.014,.001],m.gun),[0,0,-.35])
}

export function handCranks(b:Build,room:Room){
  b.face([0,-room.radius,questOffset],Y,Z.clone().negate(),()=>{
    // On the cabin side leave a full pressure glove's width between
    // the collars. The short low-side knob fits under the blanket.
    b.at([0,actuatorHeight,crank.height],()=>handCrank(b,crank.grip),[0,0,crank.phase])
    b.at([0,actuatorHeight,.017],()=>handCrank(b,.062),[PI,0,-crank.phase])
  })
}

// Six latches around the D-shaped rim, with intermediate bell cranks
// to clear the corners. The last bearing is the gearbox output.
type Point=[number,number]
const pivots:Point[]=[
  [0,.457],[-.228,.395],[-.395,.228],[-.457,0],[-.395,-.228],[-.249,-.346],
  [0,-.353],[.249,-.346],[.395,-.228],[.457,0],[.395,.228],[.228,.395],
  [0,actuatorHeight],
]
const gear=pivots.length-1
const links=Array.from({length:gear+1},(_,i)=>{
  const j=i===gear?1:(i+1)%gear
  const [x,y]=pivots[i],[X,Y]=pivots[j]
  const angle=Math.atan2(Y-y,X-x)+PI/2-rockerTravel/2
  const r=i===gear?.036:.024
  const arm:Point=[r*cos(angle),r*sin(angle)]
  return {i,j,arm,z:i===gear?.054:.072}
})

// Mounting plates and the two folded struts that hold the leaf open.
export function vacuumFace(b:Build){
  for(const [i,[x,y]] of pivots.entries()){
    if(i===gear){
      b.disc([x,y,.103],.061,.071,m.nickel,'metal',40)
      b.disc([x,y,.068],.044,.016,m.iron,'metal',32)
      b.disc([x,y,.056],.018,.019,arm,'metal')
    }else{
      b.at([x,y,0],()=>{
        cover(b,[0,0,.137],.057,.066,.026,m.nickel,'metal',.011)
        for(const s of [-1,1])for(const t of [-1,1])
          b.disc([s*.019,t*.023,.109],.0045,.006,m.gun,'metal',6)
        b.disc([0,0,.109],.017,.016,m.iron,'metal')
      },[0,0,Math.atan2(y,x)])
    }
  }
  for(const s of [-1,1]){
    const p:XYZ=[s*.197,-.336,.082],q:XYZ=[s*.262,.226,.082]
    for(const [x,y] of [p,q]){
      b.box([x,y,.111],[.053,.056,.058],m.nickel,'metal',.008)
      b.disc([x,y,.082],.019,.034,m.gun,'metal',16)
      b.disc([x,y,.064],.011,.007,m.silver,'metal',6)
    }
    const end:XYZ=[s*.231,-.042,.082]
    b.rod(p,q,.009,m.silver,'metal',12)
    b.rod(p,end,.016,arm,'metal',12)
    b.rod([end[0],end[1]-.017,.082],end,.018,m.iron,'metal',12)
    b.disc([.086*s,-.232,.116],.046,.038,m.tungsten,'metal',28)
    b.disc([.086*s,-.232,.096],.038,.014,m.gun,'metal')
    b.disc([.086*s,-.232,.088],.022,.011,m.iron,'metal')
    b.disc([.086*s,-.232,.08],.013,.009,m.black,'metal',10)
  }
  b.disc([-.16,-.149,.124],.049,.026,m.aluminum,'metal',32)
  b.at([-.16,-.149,.108],()=>pressureGauge(b,[0,0,0],.042,0),[0,PI,0])
  b.at([0,0,.131],()=>pull(b,0,.066),[0,PI,0])
}

function bellcrank(b:Build,id:number){
  const [x,y]=pivots[id]
  const z=id===gear?.067:.094
  b.disc([x,y,z],.012,.014,m.nickel,'metal',16)
  b.disc([x,y,z-.009],.007,.005,m.gun,'metal',6)
  for(const link of links){
    if(link.i!==id&&link.j!==id)continue
    const [u,v]=link.arm
    const top=link.i===gear?.066:z
    if(link.i===gear&&id!==gear)b.disc([x,y,.079],.008,.027,m.nickel,'metal',12)
    b.rod([x,y,top],[x+u,y+v,top],.006,m.aluminum,'metal',10)
    b.disc([x+u,y+v,(top+link.z)/2],.0046,top-link.z+.013,m.gun,'metal',10)
  }
  if(id<gear&&id%2===0)b.at([x,y,z],()=>{
    // The three opposing pairs alternate a plain jaw and a kicker cam.
    cover(b,[.029,0,.006],.065,.023,.013,arm,'metal',.005)
    b.disc([.057,0,.004],.01,.016,m.gun,'metal',14)
    b.disc([.057,0,-.005],.005,.004,m.silver,'metal',6)
    if(id%4===0)b.rod([.014,.002,0],[.032,.021,0],.008,m.nickel,'metal')
  },[0,0,Math.atan2(y,x)])
}

function pushrod(b:Build,link:typeof links[number]){
  const {i,j,arm:[u,v],z}=link
  const [x,y]=pivots[i],[X,Y]=pivots[j]
  const at=(t:number):XYZ=>[x+u+t*(X-x),y+v+t*(Y-y),z]
  b.rod(at(0),at(1),.004,m.silver,'metal',9)
  b.rod(at(.19),at(.81),.006,arm,'metal',10)
  for(const f of [0,1]){
    const [a,d]=at(f)
    b.disc([a,d,z],.007,.008,m.nickel,'metal',12)
    b.disc([a,d,z-.005],.004,.004,m.iron,'metal',6)
    const t=f?.81:.19
    b.rod(at(t-.023),at(t+.023),.0075,m.tungsten,'metal',6)
  }
}

export function driveHatch(room:Room,emit:(part:Build,name:string,motion:HatchPart)=>void){
  const make=(draw:(b:Build)=>void)=>{
    const b=new Build()
    b.face([0,-room.radius,questOffset],Y,Z.clone().negate(),()=>draw(b))
    return b
  }
  pivots.forEach((bearing,i)=>emit(make(b=>bellcrank(b,i)),'Hatch crank '+i,{bearing}))
  for(const link of links)emit(make(b=>pushrod(b,link)),'Hatch rod '+link.i,{throw:link.arm})
}

// Use the same kinematics to trace shadows from the open door as to
// animate it. The lighting solver expects a single rigid transform,
// including both the linkage throw and the rotation about the hinge.
export function hatchMotion(part:HatchPart){
  const hatch=new PressureHatch(),node=new Group()
  hatch.mount(node,part)
  hatch.set(1,1)
  hatch.door.updateMatrixWorld(true)
  const q=node.getWorldQuaternion(new Quaternion())
  const {x,y,z,w}=new Vector4().setAxisAngleFromQuaternion(q)
  const pivot:XYZ=[0,0,0],axis:XYZ=[x,y,z],shift=node.getWorldPosition(new Vector3()).toArray()
  return {name:'EVA hatch',pivot,axis,angle:w,shift}
}
