import {luminaire} from './luminaire'
import type {Room} from '../../src/station/layout'
import {Build,Random,X,Y,Z,palette as p,type XYZ} from './mesh'
import {bag,ratchet,stowage} from './textiles'
import {hatch} from './bulkheads'
import {label,listCard} from './atlas'
import {controls} from './fittings/controls'
import {handle,vent,bolts,flag} from './equipment'
import {distribution,terminal} from './harness'
import {plate} from './instruments'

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
  b.decal([-.154,h/2-.096,.1208],.369,.049,label(suffix,'#ebe8df','#173451',213,29))
  b.decal([.352,h/2-.096,.1208],.204,.043,label('ELM-PS  '+(id+1),'#dfe8ec','#14374c',161,33))
  if(priority){
    const split=id===7||id===0
    const count=split?4:2
    for(let j=0;j<count;j++){
      const height=q/count
      const y=(.5+j-count/2)*height
      b.at([0,y,.01],()=>{
        b.box([0,0,.068],[a-.009,height-.012,.078],tint,'paint',.009)
        b.box([0,0,.103],[a-.084,height-.059,.044],tint,'paint',.012)
        b.box([0,0,.125],[a-.144,height-.09,.008],0xd5d9d4)
        for(const s of [-1,1]){
          b.box([s*a*.422,0,.127],[.052,.119,.027],p.silver,'metal',.009)
          b.box([s*a*.422,0,.142],[.041,.08,.01],p.bolt,'metal')
          b.rod([s*a*.432,-.027,.149],[s*a*.422,.028,.157],.006,0xe4dfd6)
        }
        if(j===0&&count===4)vent(b,0,0,.129,.486,.181,14)
        else{
          for(const k of [-1,1])b.box([k*.284,0,.136],[.051,.046,.011],0x898b88,'soft')
          b.decal([.048,-.012,.132],.136,.171,listCard((id+j)%2?'lab':'stowage'))
          b.decal([-.264,height*.265,.132],.137,.035,label('STW '+(10*id+j+1),'#e9ecde','#192c30',128,32))
        }
        bolts(b,a*.464,height*.415,.132)
      })
    }
    if(id===3){
      for(let j=-1;j<=1;j++)bag(b,r,[j*.336,-.3,.151],.343,.603,r.range(.216,.321),r.range(-.072,.072))
      ratchet(b,[[-a*.485,-.21,.134],[-.423,-.195,.412],[0,-.226,.468],[.403,-.241,.429],[a*.485,-.264,.134]],.036,navy,true)
    }
  }else{
    b.box([0,0,.075],[a-.01,q,.061],p.white,'paint')
    for(let i=0;i<3;i++){
      const y=q*(.33-.333*i)
      if(i===1||i===2&&id%2){
        plate(b,i===1?'drawer':'gauges',[0,y,.128],a-.033,q*.299)
        handle(b,0,y-.144,.133,.324,p.gray,false,.01)
      }else for(const j of [-1,1]){
        bag(b,r,[j*.243*a,y,.11],a*.471,q*.326,r.range(.173,.309),r.range(-.108,.103))
      }
    }
    distribution(b,r,(col?1:-1)*(a/2+.015),q,.161)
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
    b.decal([0,.039,.096],.381,.069,label('きぼう   ELM-PS','#1a486a','#eef7ff',252,43))
    flag(b,-.022,-.088,.107,'JP',.135)
    bolts(b,.254,.228,.097)
    b.box([0,.965,.024],[.9,.126,.068],p.white,'paint')
    b.box([0,.965,.064],[.86,.084,.019],0xddedff,'lamp')
    b.diffuser([0,.965,.075],.837,.079,.381,[.88,.956,1])
  })
}


function cargoBay(b:Build,r:Random,w:number,h:number,col:number,face:number){
  const rack=face*4+col
  const tender=[1,2,5,8,9,11,14,15].includes(rack)
  b.box([0,0,.017],[w-.012,h-.008,.056],0x969895,'metal')
  for(const s of [-1,1]){
    b.box([s*(w/2-.035),0,.056],[.064,h-.015,.119],p.silver,'metal')
    b.box([s*(w/2-.037),0,.12],[.029,h-.052,.01],0x42474d,'rubber')
    for(let j=-7;j<=7;j++)b.disc([s*(w/2-.037),j*.11,.127],.007,.006,p.alum,'metal',8)
    b.rod([s*(w/2-.043),-.628,.139],[s*(w/2-.043),.628,.139],.015,col%2?p.blue:gray)
  }
  const rows=tender?2:3
  const rowHeight=(h-.106)/rows
  const projection:number[][]=[]
  for(let j=0;j<rows;j++){
    const y=rowHeight*(j+.5-rows/2)
    const count=r.chance(.275)?1:2
    const dx=(w-.146)/count
    const depth:number[]=[]
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*dx
      const roll=r.range(-.153,.151),tilt=r.range(-.172,.16)
      const size=r.range(.216,.395)
      const center=.095
      b.at([x,y,center],()=>{
        bag(b,r,[0,0,0],dx*r.range(.94,1.01),rowHeight*r.range(.91,1.015),size,roll)
      },[tilt,r.range(-.129,.111),0])
      depth.push(center+size+.033)
    }
    projection.push(depth)
  }
  // Restrained oversize parcels stand proud of the standard racks.
  // Vary their volume and attitude to leave an irregular central aisle.
  if(tender){
    const width=r.range(.61,.946),height=r.range(.491,.738)
    const x=r.range(-.14,.13),y=r.range(-.217,.267)
    const rot=r.range(-.579,.611),depth=r.range(.193,.264)
    b.at([x,y,.411],()=>{
      bag(b,r,[0,0,0],width,height,depth,0)
      for(const sign of [-1,1]){
        const x0=sign*.314*width
        ratchet(b,[[x0,-height*.54,-.014],[x0,-height*.46,depth*.813],[x0,-height*.319,depth+.018],
          [x0,height*.174,depth+.032],[x0,height*.42,depth*.892],[x0,height*.52,-.048]],.031,r.pick(tape),false,sign===1?.364:0)
      }
    },[r.range(-.127,.21),r.range(-.176,.206),rot])
    const reach=.411+depth+.075
    const y0=y+height*.206
    ratchet(b,[[-w*.473,y0+.343,.128],[-.481,y0+.226,.462],[x-width*.29,y0+.101,reach-.019],[x,y0,reach],[x+width*.378,y0-.104,reach-.009],[.48,y0-.25,.489],[w*.476,y0-.333,.131]],.026,r.pick(tape),true,.229)
  }else{
    const shift=r.range(-.118,.113)
    for(let i=0;i<2;i++){
      const x=(i-.5)*w*.436+shift
      const points:XYZ[]=[[x,-h*.487,.093]]
      for(let j=0;j<rows;j++){
        const z=projection[j][i]??projection[j][0]
        const y=(j+.5-rows/2)*rowHeight
        points.push([x-.032,y-.174,z-.018],[x,y+.012,z+.017],[x+.014,y+.178,z-.007])
      }
      points.push([x,h*.487,.093])
      ratchet(b,points,.035,i?r.pick(tape):0x546b84,false,r.range(.446,.893))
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
    for(const s of [-1,1]){
      const at=s*r.range(.559,.69)
      bag(b,r,[at,.299,.186],.77,.593,.373,s*.16)
      bag(b,r,[at,-.339,.182],.71,.612,.345,-s*.177)
      b.rod([s*.938,-.617,.193],[s*.938,.675,.193],.017,p.navy)
    }
    bag(b,r,[.074,.678,.361],.856,.581,.3,-.177)
    bag(b,r,[-.12,-.469,.413],.731,.667,.327,.27)
    for(const s of [-1,1]){
      const p0:XYZ=[-.915,s*.676,.19],p1:XYZ=[.901,-s*.699,.214]
      b.cable([p0,[-.692,.546*s,.569],[-.343,.291*s,.66],[-.044,.026,.656],[.358,-.335*s,.653],[.646,-.528*s,.594],p1],.006,0x34343a,'rubber',23)
      terminal(b,p0,.018)
      terminal(b,p1,.018)
    }
    b.box([0,.068,.134],[.454,.147,.025],navy,'rubber',.009)
    b.decal([0,.068,.148],.435,.124,label('LEONARDO','#243853','#ebecee',252,59))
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
          for(const x of [-.611,.611])controls(b,[x,y,.059],.371,.13,j?15:3)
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
