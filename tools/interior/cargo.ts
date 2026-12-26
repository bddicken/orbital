import {luminaire} from './luminaire'
import type {Room} from '../../src/station/layout'
import {Build,Random,X,Y,Z,palette as p,type XYZ} from './mesh'
import {bag,stowage} from './textiles'
import {Restraints} from './fittings/cargo-strap'
import {hatch} from './bulkheads'
import {label} from './atlas'
import {controls} from './fittings/controls'
import {handle,vent,bolts,flag} from './equipment'
import {distribution,terminal} from './harness'
import {plate} from './instruments'
import {bulkheadDetail,canister,coil,crate,lockers,net,storeDoor,tiedown,waterBag} from './fittings/stowed-cargo'

const tape=[0x9a987e,0x676658,0xbfb78e,0xced1c4]
const gray=0x77818a,navy=0x264262,green=0x78918a
const finish=[0xd6dbd3,0xc4c8bf,0xaeb7b1,0xcacec6]

// The ELM-PS has two opposed tiers of four racks and a blind endcap.
// Their removable covers carry the inventory cards. The high-contrast
// rails and cold corner lights are prominent in the JAXA handbook.
function locker(b:Build,r:Random,w:number,h:number,col:number,face:number){
  const id=face*2+col
  const priority=[0,3,4,7].includes(id)
  b.box([0,0,.024],[w-.009,h,.066],0x4c5d63,'metal')
  for(const s of [-1,1]){
    const x=s*(w*.5-.044)
    b.box([x,0,.052],[.069,h-.029,.126],gray,'metal')
    b.box([x,0,.119],[.026,h-.034,.015],0x283e56,'metal')
    for(let j=-8;j<=8;j++)b.disc([x,.102*j,.13],.006,.007,p.silver,'metal',8)
    b.box([0,s*(h*.5-.07),.078],[w-.129,.132,.084],p.cream,'paint',.008)
    b.box([0,s*(h*.5-.043),.125],[w-.141,.023,.016],navy,'metal')
    if(s===(col?1:-1))handle(b,0,(h*.5-.083)*s,.126,.525,0x215f91)
  }
  const a=w-.154,q=h-.266
  const tint=col===1&&face%2===0?green:finish[face]
  const suffix=['STOWAGE','JEM PAYLOAD','EQUIPMENT','SAMPLES'][face]
  b.decal([-.154,h/2-.096,.128],.369,.049,label(suffix,'#ebe8df','#173451',213,29))
  b.decal([.352,h/2-.096,.128],.204,.043,label('ELM-PS  '+(id+1),'#dfe8ec','#14374c',161,33))
  if(priority){
    // A Japanese stowage rack carries its doors in a common frame.
    b.box([0,0,.045],[a-.004,q-.002,.05],0x596267,'metal')
    const doors:[number,number,number,number][]=id===0?[[.25,.375,.5,.25],[-.25,.375,.5,.25],[0,.125,1,.25],[.2,-.125,.6,.25],[-.3,-.125,.4,.25],[0,-.375,1,.25]]:
      id===3?[]:id===4?[[-.25,.2,.5,.6],[-.25,-.3,.5,.4]]:[[0,.4,1,.2],[-.3,.05,.4,.5],[.2,.175,.6,.25],[.2,-.075,.6,.25],[-.16,-.35,.68,.3],[.34,-.35,.32,.3]]
    for(const [j,[x,y,u,v]] of doors.entries()){
      storeDoor(b,[x*a,y*q,.085],a*u-.008,q*v-.008,id*5+j,j%3===1?0xd9dbd4:tint,'JLP'+(face+1)+'-'+(col+1)+(j+1))
    }
    if(id===4){
      // Two metal vessels in foam blocks, with small bags above and below.
      b.box([a*.25,0,.076],[a*.49,q-.01,.012],0xb9bcb8,'metal')
      const load=new Restraints(b)
      for(const x of [.145,.36])canister(b,[a*x,.006*q,.19],.095,q*.48,id+Math.round(x*10))
      bag(b,r,[a*.25,q*.393,.085],a*.429,q*.176,.24,.027)
      bag(b,r,[a*.25,-q*.385,.085],a*.427,q*.183,.26,-.028)
      for(const y of [.13,-.1])load.strap([a*.015,y*q,.089],[a*.49,y*q,.089],.034,navy,.52)
    }
    if(id===3){
      b.box([0,q*.25,.076],[a-.01,q*.48,.012],0xb9bcb8,'metal')
      const load=new Restraints(b)
      waterBag(b,r,[-a*.328,q*.27,.24],.155,.6,true,.05)
      waterBag(b,r,[0,q*.24,.235],.15,.58,true,-.06)
      waterBag(b,r,[a*.329,q*.265,.245],.158,.61,true,.03)
      for(const y of [.36,.155])load.cord([-a*.49,y*q,.092],[a*.49,y*q,.092])
      const lower=new Restraints(b)
      for(let j=-1;j<=1;j++)bag(b,r,[j*.348,-.38,.079],.288,.606,r.range(.216,.321),r.range(-.05,.05))
      lower.strap([-a*.485,-.26,.078],[a*.485,-.34,.078],.036,navy)
    }
  }else{
    b.box([0,0,.075],[a-.01,q,.061],p.white,'paint')
    const rail=col?1:-1
    for(let i=0;i<3;i++){
      const y=q*(.33-.333*i)
      if(i===1||i===2&&id%2){
        if(i===1)plate(b,(['drawer','locker','payload','comms'] as const)[id>>1],[0,y,.128],a-.033,q*.299)
        else if(id===1)plate(b,'gauges',[0,y,.128],a-.033,q*.299)
        else{
          const load=new Restraints(b)
          for(const x of [-.25,.25])waterBag(b,r,[x*a-rail*.023,y,.248],.14,a*.396,false,x*.16)
          for(const x of [-.36,-.14,.14,.36]){
            load.cord([x*a,y-q*.158,.121],[x*a,y+q*.158,.121])
            for(const s of [-1,1])tiedown(b,x*a,y+s*q*.163,.1055)
          }
        }
      }else for(const j of [-1,1]){
        bag(b,r,[j*.221*a-rail*.04,y,.11],a*.381,q*.292,r.range(.173,.309),r.range(-.062,.058))
      }
    }
    distribution(b,r,rail*(a/2+.015),q,.161)
  }
}

function japaneseEnd(b:Build,room:Room){
  const w=room.radius
  b.face([0,0,room.length/2],Z.clone().negate(),Y,()=>{
    b.box([0,0,-.028],[w*2,w*2,.061],0x9b9e96,'metal')
    b.box([0,0,.006],[1.773,1.783,.067],0xd8d6cb,'soft',.031)
    for(const s of [-1,1]){
      b.box([0,s*.742,.057],[1.609,.266,.054],0xdcdcd0,'paint',.013)
      b.box([s*.777,0,.041],[.197,1.494,.067],p.white,'paint',.011)
      for(const t of [-1,1]){
        b.box([s*.537,t*.522,.068],[.437,.587,.049],0xc5c9be,'paint',.02)
        vent(b,s*.536,t*.533,.096,.379,.307,21)
        b.box([s*.532,t*.737,.124],[.334,.037,.026],p.silver,'metal')
      }
      b.box([s*.513,0,.078],[.393,.437,.035],0xcccdc4,'paint',.014)
      b.box([s*.703,0,.099],[.018,.337,.012],p.gray,'metal')
      b.box([0,.449*s,.057],[.602,.339,.034],p.white,'soft',.016)
      handle(b,s*.969,0,.051,.714,0x246a97,true)
      b.box([s*.966,0,.023],[.115,1.566,.059],p.silver,'metal')
      for(const t of [-1,1]){
        b.rod([s*.288,t*.288,.084],[s*.412,t*.397,.084],.012,gray)
      }
    }
    b.box([0,0,.062],[.612,.568,.046],0xd5d9d0,'paint',.017)
    b.box([0,0,.089],[.567,.523,.011],p.cream,'paint',.005)
    b.decal([0,.039,.096],.381,.069,label('KIBO   LOGISTICS   ELM-PS','#1a486a','#eef7ff',300,54))
    flag(b,-.022,-.088,.107,'JP',.135)
    bolts(b,.254,.228,.097)
    bulkheadDetail(b)
    b.box([0,.965,.024],[.9,.126,.068],p.white,'paint')
    b.box([0,.965,.064],[.86,.084,.019],0xddedff,'lamp')
    b.diffuser([0,.965,.075],.837,.079,.381,[.88,.956,1])
  })
}


// The sixteen racks hold different loads: small bags in rows, one large
// bag over the rest, a netted pile, foam crates, or the closed lockers.
type Load='rows'|'over'|'net'|'crates'|'lockers'
const loads:Load[]=['rows','over','lockers','net', 'over','crates','rows','over', 'over','net','rows','crates', 'lockers','over','rows','over']
const elastic=[0x1f2124,0x1f2124,0x2a3040,0xc9c6b8]

function cargoBay(b:Build,r:Random,w:number,h:number,col:number,face:number){
  const rack=face*4+col,load=loads[rack]
  b.box([0,0,.017],[w-.012,h-.008,.056],0x969895,'metal')
  for(const s of [-1,1]){
    b.box([s*(w/2-.035),0,.056],[.064,h-.015,.119],p.silver,'metal')
    b.box([s*(w/2-.037),0,.12],[.029,h-.052,.01],0x42474d,'rubber')
    for(let j=-7;j<=7;j++)b.disc([s*(w/2-.037),j*.11,.127],.007,.006,p.alum,'metal',8)
    b.rod([s*(w/2-.043),-.628,.139],[s*(w/2-.043),.628,.139],.015,col%2?p.blue:gray)
  }
  if(load==='lockers'){
    lockers(b,r,w-.15,h-.06,rack)
    // A soft bag, a few coiled straps and a crate held in front of the doors.
    const y=rack?-h*.27:h*.26
    const stack=new Restraints(b)
    b.at([r.range(-.1,.1),y,.125],()=>bag(b,r,[0,0,0],.62,.44,.25,r.range(-.09,.09)))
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
    // Water containers lie two and two under a net.
    for(const [i,[x,y]] of [[-.274,.471],[.272,.435],[-.276,.004],[.27,-.032],[-.274,-.46],[.272,-.494]].entries())
      waterBag(b,r,[x,y,.27+r.range(-.01,.02)],.17+r.range(-.008,.01),.465,false,r.range(-.06,.06)*(i%2?1:-1))
    net(b,stack,w-.1,h-.09,0xb9b296)
    return
  }
  const rows=load==='rows'?3:2,rowHeight=(h-.179)/rows
  for(let j=0;j<rows;j++){
    const y=rowHeight*(j+.5-rows/2)
    const count=load==='rows'&&j===rack%3?r.pick([1,3]):r.chance(.275)?1:2
    const dx=(w-.179)/count
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*dx
      const roll=r.range(-.063,.062),tilt=r.range(-.062,.058)
      const size=r.range(.216,load==='over'?.29:load==='net'?.35:.395)
      b.at([x,y,.075],()=>{
        bag(b,r,[0,0,0],dx*r.range(.871,.919),rowHeight*r.range(.863,.932),size,roll)
      },[tilt,r.range(-.058,.055),0])
    }
  }
  if(load==='net'){
    net(b,stack,w-.1,h-.09,0x8f9184)
  // Restrained oversize parcels stand proud of the standard racks.
  // Vary their volume and attitude to leave an irregular central aisle.
  }else if(load==='over'){
    const width=r.range(.61,.946),height=r.range(.487,.639)
    const x=r.range(-.14,.13),y=r.range(-.128,.115)
    const rot=r.range(-.365,.425),depth=r.range(.193,.264)
    const webbed=rack%3!==2
    b.at([x,y,.447],()=>{
      const parcel=new Restraints(b)
      bag(b,r,[0,0,0],width,height,depth,0)
      for(const sign of [-1,1]){
        const x0=sign*.314*width,z=-depth*.03-.007
        // These two restraints go all the way round the parcel. The
        // diagonal outside them pulls it back to the rack's seat tracks.
        const low:XYZ=[x0,-height*.435,z],high:XYZ=[x0,height*.435,z]
        if(webbed)parcel.strap(low,high,.031,r.pick(tape),sign===1?.364:0,true)
        else parcel.cord(low,high,.0042,r.pick(elastic),true)
      }
    },[r.range(-.044,.06),r.range(-.05,.052),rot])
    const y0=y+height*.206
    const first:XYZ=[-w*.473,y0+.343,.129],last:XYZ=[w*.476,y0-.333,.131]
    if(webbed)stack.strap(first,last,.026,r.pick(tape),.229)
    else{
      stack.cord(first,last,.0042,r.pick(elastic))
      stack.cord([first[0],y0-.423,.138],[last[0],y0+.253,.138],.0042,r.pick(elastic))
    }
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

function italianEnd(b:Build,room:Room,r:Random){
  b.face([0,0,room.length/2],Z.clone().negate(),Y,()=>{
    b.box([0,0,-.051],[2.33,2.33,.101],0xa8a9a3,'metal')
    b.disc([0,0,.043],1.137,.117,0xa7a8a3,'metal',56)
    b.hoop([0,0,.101],1.019,.022,p.silver,'metal',62)
    b.disc([0,0,.11],.867,.032,0xcac7ba,'soft',48)
    for(let j=0;j<4;j++){
      b.at([0,0,0],()=>{
        b.box([0,.655,.133],[1.304,.046,.044],p.silver,'metal')
        for(let i=-2;i<=2;i++)b.box([i*.276,.655,.164],[.036,.061,.032],r.pick([p.bolt,p.blue,p.gold]),'metal',.006)
      },[0,0,j*Math.PI/2])
    }
    const load=new Restraints(b)
    for(const s of [-1,1]){
      const at=s*r.range(.51,.561)
      bag(b,r,[at,.291,.149],.651,.529,.168,s*.085)
      bag(b,r,[at,-.292,.145],.622,.532,.169,-s*.09)
      b.rod([s*.938,-.617,.193],[s*.938,.675,.193],.017,p.navy)
    }
    bag(b,r,[.036,.296,.377],.768,.407,.26,-.111)
    bag(b,r,[-.048,-.264,.38],.746,.433,.276,.084)
    for(const s of [-1,1]){
      const p0:XYZ=[-.65,s*.633,.179],p1:XYZ=[.65,-s*.637,.182]
      load.cord(p0,p1,.006,0x34343a)
      terminal(b,p0,.018)
      terminal(b,p1,.018)
    }
    b.box([0,.754,.135],[.454,.147,.025],navy,'rubber',.009)
    b.decal([0,.754,.149],.435,.124,label('LEONARDO','#243853','#ebecee',252,59))
  })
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
      }else vent(b,0,y,.058,span*.578,l*.712,17)
      for(const sign of [-1,1]){
        const x=span*.421*sign
        b.box([x,y,.084],[.037,.063,.136],p.alum,'metal')
      }
    }
    for(const sign of [-1,1]){
      const x=span*.421*sign
      b.rod([x,-room.length/2,.138],[x,room.length/2,.138],.016,japanese?p.blue:p.gray)
    }
  })
}
export function cargoModule(b:Build,room:Room,r:Random){
  const j=room.id==='logistics'
  const rad=room.radius,length=room.length,n=j?2:4
  const w=(length-(j?.723:.641))/n,h=rad*1.48
  b.face([0,0,-length/2],Z,Y,()=>hatch(b,room,rad,rad,.26,room.openings[0]))
  if(j)japaneseEnd(b,room)
  else italianEnd(b,room,r)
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
          if((face+(s>0?1:0))%2===1)vent(b,0,y,.069,.543,.126,7)
          else handle(b,0,y,.061,.621,j?p.blue:p.alum)
          for(const x of [-.611,.611])controls(b,[x,y,.059],.371,.13,j?[15,2,4,9][(face+(x>0?1:0))%4]:[3,2,0,4][(face+(s>0?2:0)+(x>0?1:0))%4])
        }
        for(let k=0;k<n;k++){
          b.at([0,w*(k+.5-n*.5),0],()=>{
            if(j)locker(b,r,w,h,k,face)
            else stowage(b,()=>cargoBay(b,r,w,h,k,face))
          },[0,0,Math.PI/2])
        }
      })
    },[0,0,face*Math.PI/2])
  }
}
