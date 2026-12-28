import {Build,type XYZ} from '../mesh'
import {cover,enclosure,led,metal as m,screw,vent} from './mechanical'
import {port,toggle,dataSocket} from './ports'
import {legend,warning} from './markings'
import {patch} from './lines'
import {breakers} from './controls'

const sides=[-1,1]
type Utility='interfaces'|'air'|'power'|'connectors'
type Connections={occupied?:number[],live?:number[],lower?:boolean,wet?:number[]}
export const dataPin=[-.416,-.228,.126,.314]
export const powerPin=dataPin.map(x=>x+.064)
export const coolantPin=[-.053,.053]

// Electrical, data and water distribution panel on the EXPRESS racks.
// Upper row has locations 1, 2, 5 and 6. The second starts at locker 3.
// Separate the connector flange, nut, cap, keeper and short safety lead.
export function distributionPanel(b:Build,spec:Connections={}){
  const p=.0064
  enclosure(b,.938,.093,0xd9d9d2)
  for(let i=0;i<4;i++){
    const x=dataPin[i],center=x+.064
    const id=(spec.lower?3:1)+2*Math.floor(i/2)+i
    const lit=spec.live?.includes(i)??false
    b.box([center,0,.0057],[.184,.077,.0018],m.shell)
    const y=-.003
    const occupied=spec.occupied??[]
    if(!occupied.includes(i*2))port(b,[x,y,p],.0162,'blank',-1)
    if(!occupied.includes(1+i*2))port(b,[powerPin[i],y,p],.0181,'blank')
    led(b,x+.104,.003,p,lit,0x3ad465,.0059)
    toggle(b,[x+.131,-.003,p],.0075,lit)
    legend(b,[center,.029,.00724],.062,.011,'LOCKER '+id,'foil')
    b.detail(()=>{
      legend(b,[x,.0205,.00711],.039,.0084,'DATA  J2')
      legend(b,[powerPin[i],.0205,.00712],.044,.0084,'POWER J1')
      legend(b,[x+.105,-.018,.00711],.017,.012,['B','D','H','J'][i]+(spec.lower?'2':'1'),'foil')
      for(const j of sides){
        b.box([center+j*.09,0,.00694],[.0011,.072,.00063],m.tungsten)
        b.box([center+.059*j,.03,.00697],[.061,.001,.0007],m.tungsten)
        b.box([center,-.035*j,.00696],[.18,.0009,.00063],m.nickel)
      }
    })
  }
  legend(b,[0,.011,p],.041,.009,'COOLANT')
  b.detail(()=>{
    legend(b,[0,-.008,p],.032,.008,'WATER')
    for(const s of sides)for(const j of sides)screw(b,s*.009,j*.022,.005,.0037)
  })
  for(let k=0;k<2;k++){
    const x=coolantPin[k]
    if(!spec.wet?.includes(k))port(b,[x,0,.005],.0224,k===0?'supply':'return')
    b.detail(()=>legend(b,[x,-.032,p],.036,.0078,k===0?'SUPPLY':'RETURN'))
  }
}

// Two push-pulls, green status lens and a guarded toggle. Scale the
// spacing with the panel, retaining the size of the couplings.
function outlet(b:Build,w:number,h:number,id:number,live:boolean,data:boolean){
  const r=Math.min(.0167,w*.096,h*.182)
  const z=.004
  b.box([0,0,.0017],[w,h,.0037],id%2?0xc9c9be:0xd2d2cb)
  const y=-h*.054
  for(const s of sides){
    const x=w*(s<0?-.323:-.017)
    const cap=(id+(s>0?1:3))%4!==0
    if(data&&s>0&&w>.164)dataSocket(b,[x,y,z],Math.min(.05,w*.268),9)
    else port(b,[x,y,z],r,cap?'blank':s<0?'signal':'power',s)
  }
  led(b,w*.209,y+.006,z,live,0x279747,Math.min(w*.029,r*.329))
  toggle(b,[w*.366,y,z],r*.413,live)
  legend(b,[0,h*.354,z+.00047],Math.min(w*.486,.084),Math.min(.0116,h*.156),
    (data?'LINK ':'28 VDC  ')+(id+1))
  b.detail(()=>{
    for(const s of sides){
      b.box([s*(w/2-.003),0,z],[.00089,h*.906,.0005],m.tungsten)
      b.box([0,s*(h/2-.003),z],[w-.006,.00089,.0005],m.tungsten)
    }
    for(const i of [0,1])legend(b,[w*(-.323+.306*i),-.373*h,z+.00053],
      Math.min(.034,w*.187),Math.min(.0081,h*.129),i===0?'DATA':data?'J2':'PWR')
  })
}

// Larger coolant and gas feed-throughs use hex locking rings and
// tethered dust covers. The paired plugs are both fixed to the rack.
function fluidPair(b:Build,w:number,h:number,kind:'water'|'purge',live:boolean,id:number){
  const r=Math.min(h*.216,w*.117,.0244)
  const d=.257*w
  b.box([0,0,.002],[w,h,.0039],m.aluminum)
  if(live){
    const bow=Math.max(.069,Math.min(.163,w*.561))
    patch(b,[-d,0,.004],[d,0,.004],[
      [-d-.012,-.013,bow*.734],[-d-.005,-.073,bow],[-d*.21,-.097,bow*1.11],
      [d,-.063,bow],[d+.006,-.011,bow*.683],
    ],r*.479,{jacket:'braid',ties:[.191,.824],tags:[[.404,'serial']],index:id},true)
  }else{
    for(const s of sides)port(b,[d*s,0,.0043],r,s<0?'supply':'return',s)
  }
  const top=kind==='water'
  legend(b,[0,h*.142,.00433],w*.218,Math.min(.011,h*.101),top?'H2O':'GN2')
  b.detail(()=>{
    for(const s of sides){
      legend(b,[s*d,-h*.372,.0045],w*.295,Math.min(.0098,h*.096),
        top?s<0?'SUPPLY':'RETURN':s<0?'VENT':'PURGE','foil')
      for(const t of sides)screw(b,s*(w*.5-.006),t*(h*.5-.008),.004,.0029)
    }
  })
}

function utilityRow(b:Build,key:Utility,w:number,h:number,serial:number,low:boolean,columns?:number){
  if(w<.138||h<.044){
    port(b,[0,0,0],Math.min(w*.219,h*.259,.017),key==='power'?'power':'blank')
    return
  }
  if(key==='air'){
    if(w<.312)return vent(b,[0,0,0],w-.004,h-.003,true)
    const side=serial%2?1:-1
    const intake=Math.min(w*.51,.566)
    const size=w-intake-.006
    b.at([(intake*.5+.003)*side,0,0],()=>fluidPair(b,size,h,'purge',false,serial))
    const x=side*(intake-w)*.5
    vent(b,[x,0,0],intake-.004,h-.003,true)
    if(intake>.26){
      cover(b,[x,0,.016],.091,.041,.012,m.shell)
      warning(b,[x,0,.017],.077,'vent')
    }
    return
  }
  if(key==='connectors'&&w>.493){
    const count=w>.725?3:2
    const span=w/count
    for(let i=0;i<count;i++){
      b.at([(i-.5*(count-1))*span,0,0],()=>{
        if(i===1)fluidPair(b,span-.006,h,'water',false,serial)
        else outlet(b,span-.006,h,1+i+serial%5,serial%3===1,i===0)
      })
    }
    return
  }
  const slots=columns??Math.max(1,Math.min(5,Math.round(w/.204)))
  for(let i=0;i<slots;i++){
    const x=(i+.5-slots*.5)*w/slots
    const span=w/slots-.004
    b.at([x,0,0],()=>{
      if(i===Math.floor(slots/2)&&slots>2&&key==='interfaces')
        fluidPair(b,span,h,'water',false,serial)
      else if(i===slots-1&&low&&serial%3===0)breakers(b,span,h,serial)
      else outlet(b,span,h,(low?5:0)+i,((serial*3+i)%9===1),key==='interfaces')
    })
  }
}

function widePanel(b:Build,key:Utility,w:number,h:number,id:number,columns?:number){
  enclosure(b,w,h,id%2?m.shell:m.deck)
  if(h>.344){
    const tall=h*.242
    const span=w-.033
    const mid=h*.5-tall-.018
    for(const sign of sides)b.at([0,sign*(h*.5-tall*.5-.012),.005],()=>{
      utilityRow(b,key,span,tall-.008,id+(sign===1?1:0),sign===-1,columns)
    })
    cover(b,[0,0,.015],span-.004,mid*2,.014,m.deck)
    vent(b,[-span*.251,0,.015],span*.412,mid*1.476,true)
    b.at([span*.245,0,.015],()=>breakers(b,span*.476,mid*1.65,id))
    return
  }
  const rows=h>.173&&w>.29?2:1
  const active=h-Math.min(.021,h*.192)
  const H=active/rows
  for(let i=0;i<rows;i++){
    const y=(rows*.5-i-.5)*H
    b.at([0,y,.0056],()=>{
      if(i===1&&key==='air')utilityRow(b,'connectors',w-.033,H-.004,id+7,true)
      else utilityRow(b,key,w-Math.min(.033,w*.122),H-.004,id+i,i>0,columns)
    })
  }
  if(w>.517)for(const s of sides)b.detail(()=>screw(b,s*(w/2-.008),0,.005,.0037))
}

export function utilities(b:Build,key:Utility,at:XYZ,w:number,h:number,panel?:{serial:number;columns:number}){
  const p=b.point(at)
  const serial=panel?.serial??Math.abs(Math.floor(p.x*317+p.y*471+109*p.z))
  b.fitting(key,at,w,h,()=>{
    if(h>w*1.47)b.at([0,0,0],()=>widePanel(b,key,h,w,serial,panel?.columns),[0,0,Math.PI*.5])
    else widePanel(b,key,w,h,serial,panel?.columns)
  })
}
