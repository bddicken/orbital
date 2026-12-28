import {luminaire} from './luminaire'
import type {Room} from '../../src/station/layout'
import {Build,Random,X,Y,Z,palette as p,type XYZ} from './mesh'
import {bag,stowage} from './textiles'
import {Restraints} from './fittings/cargo-strap'
import {dot} from './fittings/fasteners'
import {hatch} from './bulkheads'
import {duffel} from './fittings/pmm-duffel'
import {racewayCover,racewayRails} from './fittings/pmm-raceway'
import {pmmEnd} from './fittings/pmm-end'
import {controls} from './fittings/controls'
import {handle,vent} from './equipment'
import {japaneseEnd,japaneseRack,japaneseSill} from './jlp'
import {coil,crate,lockers,net,tiedown,waterBag} from './fittings/stowed-cargo'

const tape=[0x9a987e,0x676658,0xbfb78e,0xced1c4]
const gray=0x77818a,navy=0x264262

// The sixteen racks hold different loads: small bags in rows, one large
// bag over the rest, a netted pile, foam crates, or the closed lockers.
type Load='rows'|'over'|'net'|'crates'|'lockers'
const loads:Load[]=['rows','over','lockers','net', 'over','crates','rows','over', 'over','net','rows','crates', 'lockers','over','rows','over']
const elastic=[0x1f2124,0x1f2124,0x2a3040,0xc9c6b8]
// Nominal single and double CTB envelopes from the STS-92 stowage table.
const single=[.502,.425,.235],double=[.502,.476,.476]

// Packs secured outboard of the main load. Measurements are in the
// frame of the rack, with +x towards the closed end of the PMM.
type Pack=[x:number,y:number,roll:number,width:number,height:number,depth:number,tag:string]
const outer:Record<number,Pack>={
  1:  [.047,-.06,-.186,.938,.591,.269,'M01-3110'],
  4:  [.038,.075,.248,.851,.643,.265,'05497'],
  7:  [-.086,.046,-.192,.857,.642,.266,'5840'],
  8:  [.097,-.064,.139,.841,.626,.263,'M02-0716'],
  13: [.03,.037,.182,.962,.608,.364,'4615'],
  15: [-.084,.044,.257,.795,.563,.256,'40621'],
}
function outerLoad(b:Build,r:Random,stack:Restraints,rack:number,w:number){
  const [x,y,roll,width,height,depth,tag]=outer[rack]
  const blue=rack===7||rack===13
  b.at([x,y,.413],()=>{
    if(blue)return duffel(b,width,height,depth,tag,rack===7?1.25:3.74)
    const pack=new Restraints(b)
    bag(b,r,[0,0,0],width,height,depth,0,{
      kind:'large',barcode:true,packed:true,code:tag,cloth:rack===1?0xe1ddca:0xf2f0ea,edge:0xdad6cc,tape:0xeae6dc,
    })
    for(const sign of [-1,1]){
      const x0=sign*width*.369,z=-depth*.03-.019
      const low:XYZ=[x0,-height*.435,z],high:XYZ=[x0,height*.435,z]
      if(rack===4||rack===8)pack.strap(low,high,.029,rack===8?0x26272a:0xd6d2bf,sign===1?.364:0,true)
      else pack.cord(low,high,.0042,r.pick(elastic),true)
    }
  },[r.range(-.043,.054),r.range(-.048,.035),roll])
  const rail=w/2-.043,k=blue?.14:.159
  for(const s of [-1,1]){
    const a:XYZ=[-rail,y+k*s-roll*rail,.154],c:XYZ=[rail,y+(k+.051)*s+roll*rail,.154]
    if(rack===8&&s>0)stack.strap(a,c,.026,0x232628,.752)
    else stack.cord(a,c,.0041,blue||rack===4?0xd8d6c9:0x27282a)
  }
}

// The grab bar stands on two saddles over the recessed track. Keep
// the holes flush with the extrusion, including the ones behind the bar.
function track(b:Build,side:number,w:number,h:number,tint:number){
  const x=side*(w/2-.043)
  b.box([side*(w/2-.035),0,.045],[.064,h-.015,.097],p.silver,'metal')
  b.box([x,0,.094],[.029,h-.052,.006],0x42474d,'metal')
  for(let j=-7;j<=7;j++)dot(b,x,j*.11,.0978,.008,0x16191c,8)
  b.rod([x,-.628,.139],[x,.628,.139],.015,tint)
  for(const s of [-1,1]){
    b.box([x,s*.625,.114],[.03,.036,.044],p.alum,'metal')
    b.rod([x,s*.603,.139],[x,s*.651,.139],.02,p.silver,'metal',10)
    dot(b,x,s*.625,.1596,.005,0x3b4147,6)
  }
}

function cargoBay(b:Build,w:number,h:number,col:number,face:number){
  const rack=face*4+col,load=loads[rack],r=new Random(83271+131*rack)
  b.box([0,0,.017],[w-.012,h-.008,.056],0x969895,'metal')
  for(const s of [-1,1])track(b,s,w,h,col%2?p.blue:gray)
  if(load==='lockers'){
    lockers(b,r,w-.15,h-.06,rack)
    // A soft bag, a few coiled straps and a crate held in front of the doors.
    const y=rack?-h*.27:h*.26
    const stack=new Restraints(b)
    b.at([r.range(-.1,.1),y,.161],()=>bag(b,r,[0,0,0],.62,.44,.25,r.range(-.09,.09)))
    for(const x of [-.17,.15]){
      for(const s of [-1,1])tiedown(b,x+s*.0305,y+(s>0?.338:-.328),.1092)
      stack.cord([x-.03,y-.32,.127],[x+.03,y+.33,.127])
    }
    coil(b,[.3,-y*.72,.115],.075,0x32506f)
    coil(b,[-.34,-y*1.4,.115],.06,0xd8d2bd,3)
    return
  }
  const stack=new Restraints(b)
  if(load==='crates'){
    const twin=rack===5
    const plan=twin?[[-.254,.426,.46,.552,.4,'90-1184'],[.27,.388,.481,.651,.33,'P5021'],[-.25,-.27,.48,.77,.36,'60-5032'],[.29,-.342,.416,.765,.43,'1088']]:
      [[.0,.483,.924,.54,.36,'40-5175'],[-.256,-.12,.456,.609,.42,'1062'],[.261,-.183,.447,.686,.35,'C3P4-20'],[-.259,-.575,.437,.275,.31,'1019']]
    for(const [i,[x,y,u,v,d,name]] of (plan as [number,number,number,number,number,string][]).entries()){
      if(i===(twin?2:0))b.at([x,y,.095],()=>bag(b,r,[0,0,0],u,v,d,r.range(-.03,.03)))
      else crate(b,r,[x,y,.061],u-.02,v-.02,d,r.range(-.034,.036),name)
    }
    for(const x of [-.3,.24])stack.cord([x-.05,-h*.431,.056],[x+.04,h*.431,.056])
    stack.cord([-w*.48,.34,.139],[w*.48,-.1,.139],.0042,r.pick(elastic))
    return
  }
  if(rack===9){
    // Water containers are held three rows deep under the net.
    for(const [i,[x,y]] of [[-.274,.471],[.272,.435],[-.276,.004],[.27,-.032],[-.274,-.46],[.272,-.494]].entries())
      waterBag(b,r,[x,y,.27+r.range(-.01,.02)],.17+r.range(-.008,.01),.465,false,r.range(-.06,.06)*(i%2?1:-1))
    net(b,stack,w-.1,h-.09,0xb9b296)
    return
  }
  // Some have been unpacked and the cloth no longer fills its slot.
  const rows=load==='rows'?3:2,rowHeight=(h-.179)/rows
  for(let j=0;j<rows;j++){
    const y=rowHeight*(j+.5-rows/2)
    const count=load==='rows'&&j===rack%3?r.pick([1,3]):r.chance(.275)?1:2
    const dx=(w-.179)/count
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*dx
      const roll=r.range(-.047,.047),tilt=r.range(-.036,.037)
      if(load==='rows'&&count===2){
        const [width,height,depth]=i===(rack+j)%3?double:single
        b.at([(i-.5)*.552,y,.078],()=>bag(b,r,[0,0,0],width,height,depth,roll*.44,{
          kind:'transfer',cloth:r.pick([0xeeede7,0xebe6d8,0xe0dcd0]),web:0xd4d0c3,edge:0xcbc5b8,tape:0xe5e2d3,
        }),[tilt*.42,r.range(-.013,.013),0])
      }else{
        // The last net on the deck sits under the stowed suit.
        // Use partly emptied packs at its far edge so the suit
        // can settle back into the gap without catching on a corner.
        const size=load==='net'?(x>0?.17:.267):r.range(.228,load==='over'?.289:.373)
        b.at([x,y,.088],()=>{
          bag(b,r,[0,0,0],dx*r.range(.882,.937),rowHeight*r.range(.881,.941),size,roll,
            load==='over'?{kind:'transfer',cloth:0xece9dc,web:0xd4d1c7,edge:0xcacac4,tape:0xebe8dc}:{})
        },[tilt,r.range(-.025,.025),0])
      }
    }
  }
  if(load==='net'){
    net(b,stack,w-.1,h-.09,0x8f9184)
  }else if(load==='over'){
    outerLoad(b,r,stack,rack,w)
  }else{
    const shift=r.range(-.118,.113),webbed=rack%4!==2
    for(let i=0;i<2;i++){
      const x=(i-.5)*w*.436+shift
      const start:XYZ=[x,-h*.431,.051],end:XYZ=[x,h*.431,.051]
      if(webbed)stack.strap(start,end,.035,i?r.pick(tape):0x546b84,r.range(.446,.893))
      else stack.cord(start,end,.0042,r.pick(elastic))
    }
  }
}

function corner(b:Build,room:Room,s:number,t:number,japanese:boolean){
  const inward=X.clone().multiplyScalar(-s).addScaledVector(Y,-t).normalize()
  const center=room.radius*.87,span=room.radius*.3677
  b.face([s*center,t*center,0],inward,Z,()=>{
    b.box([0,0,-.031],[span+.009,room.length,.062],japanese?navy:gray,'metal')
    const count=japanese?3:5
    const l=room.length/count
    for(let i=0;i<count;i++){
      const y=(i+.5-count/2)*l
      const light=japanese?i===(s*t>0?0:2):i===1||i===3
      b.box([0,y,.022],[span-.047,l-.069,.061],p.silver,'metal')
      if(light){
        b.box([0,y,.063],[.243,.688,.063],japanese?p.white:0xd6d4ce,'paint',.009)
        luminaire(b,[0,y,.099],s*t*Math.PI/2,japanese?1.371:1.265,
          japanese?[.922,.979,1]:[1,.956,.918],(s+1)*2+i+(t+1)*6)
      }else if(!japanese&&i!==(s*t>0?0:4)){
        racewayCover(b,y,l,(s+1)*3+t+1+i/2)
      }else vent(b,0,y,.058,span*.578,l*.712,17)
      for(const sign of [-1,1]){
        const x=span*.421*sign
        b.box([x,y,.084],[.037,.063,.136],p.alum,'metal')
      }
    }
    if(!japanese)return racewayRails(b,span*.421,room.length)
    for(const sign of [-1,1]){
      const x=span*.421*sign
      b.rod([x,-room.length/2,.138],[x,room.length/2,.138],.016,p.blue)
    }
  })
}
export function cargoModule(b:Build,room:Room,r:Random){
  const j=room.id==='logistics'
  const rad=room.radius,length=room.length,n=j?2:4
  const w=(length-(j?.723:.641))/n,h=rad*1.48
  b.face([0,0,-length/2],Z,Y,()=>hatch(b,room,rad,rad,.26,room.openings[0]))
  if(j)japaneseEnd(b,room)
  else pmmEnd(b,room)
  for(const side of [-1,1]){
    for(const other of [-1,1])corner(b,room,side,other,j)
  }
  for(let face=0;face<4;face++){
    b.at([0,0,0],()=>{
      b.face([0,-rad,0],Y,Z,()=>{
        b.box([0,0,-.042],[h+.003,length,.082],0x9f9c8e,'metal')
        for(const s of [-1,1]){
          const d=(length-n*w)*.5
          const y=s*(length-d)*.5
          b.box([0,y,.022],[h,d-.013,.071],0xcdcdc5,'paint',.014)
          if(j){
            japaneseSill(b,face,s,y)
            continue
          }
          if((face+(s>0?1:0))%2===1)vent(b,0,y,.069,.543,.126,7)
          else handle(b,0,y,.061,.621,p.alum)
          for(const x of [-.611,.611])controls(b,[x,y,.059],.371,.13,[3,2,0,4][(face+(s>0?2:0)+(x>0?1:0))%4])
        }
        for(let k=0;k<n;k++){
          b.at([0,w*(k+.5-n*.5),0],()=>{
            if(j)japaneseRack(b,r,w,h,k,face)
            else stowage(b,()=>cargoBay(b,w,h,k,face))
          },[0,0,Math.PI/2])
        }
      })
    },[0,0,face*Math.PI/2])
  }
}
