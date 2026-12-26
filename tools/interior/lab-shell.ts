import {nameplate} from './fittings/nameplate'
import {luminaire} from './luminaire'
import {deckWindows,labPitch as pitch,type Room} from '../../src/station/layout'
import {Build,Random,V,X,Y,Z,palette as p,type XYZ} from './mesh'
import {label,listCard} from './atlas'
import {controls} from './fittings/controls'
import {bolts,handle,vent} from './equipment'
import {frame,labRack} from './labs'
import {freezer} from './fittings/freezer'
import {plate} from './instruments'
import {hatch,ends} from './bulkheads'
import {viewingPort,telephoto} from './observatory'
import {bag} from './textiles'
import {terminal,serviceLoop,loom,coiled} from './harness'
import {jemOutboard} from './lab-ends'

const blue=0x23668d
const enamel=[0xdadbd8,0xdedcd4,0xd6d5ca,0xcccfc9,0xd0cdbf]
const names={
  destiny:['DDCU 2','RSR','EXPRESS 6','MSRR 1','EXPRESS 1','EXPRESS 2'],
  columbus:['ZSR 1','ZSR 2','ZSR 3','FSL'],
  kibo:['DMS 2','JRSR 2','JRSR 1','ICS / PROX','DMS 1']
}

// The floor and ceiling are rack faces too. Seat tracks carry handrails,
// boot restraints, work surfaces and tie-downs at a 1.10 m pitch.
function deck(b:Build,r:Random,room:Room,w:number,n:number){
  const jp=room.id==='kibo',us=room.id==='destiny',h=pitch
  if(deckWindows[room.id]?.section===n)return viewingPort(b,room,w,h)
  // JEM deck facility, rotated with the rack height along the room's
  // transverse axis. Its lids swing into the aisle from the floor.
  if(jp&&n===3)return b.at([0,0,0],()=>{
    b.box([0,0,-.65],[pitch,w,.052],p.dark,'metal')
    frame(b,pitch,w,'MELFI','JPM1D4',.624)
    freezer(b,pitch-.149,w-.191,1)
  },[0,0,Math.PI*.5])
  const base=r.pick(enamel),half=w/2
  b.box([0,0,.002],[w-.004,h-.004,.022],0x777d7d,'metal')
  b.box([0,0,.027],[w-.021,h-.055,.032],base,'paint',.006)
  for(const s of [-1,1]){
    b.box([0,s*h*.481,.05],[w-.012,.038,.051],p.alum,'metal')
    b.box([0,s*h*.481,.077],[w-.012,.019,.007],0x706f68,'rubber')
    for(let i=0;i<19;i++)b.box([(i-9)*w*.051,s*h*.481,.081],[.019,.021,.003],i%5===1?p.bolt:p.silver,'metal')
    b.box([s*w*.479,0,.052],[.026,h*.92,.018],p.alum,'metal')
    for(let j=0;j<5;j++)b.disc([s*w*.479,(j-2)*h*.204,.064],.005,.006,p.dark,'metal',6)
  }
  for(const s of [-1,1]){
    b.box([s*w*.234,0,.044],[w*.459,h*.9,.021],r.pick(enamel),'paint',.005)
    b.at([s*w*.234,0,.055],()=>bolts(b,w*.217,h*.43,0))
  }
  for(let i=0;i<4;i++){
    const x=r.range(-.406,.406)*w,y=r.range(-.33,.33)*h
    b.box([x,y,.056],[.077,.026,.003],r.pick([p.padded,0xc6bdac,0xe8e6db]),'soft')
  }
  b.decal([half-.235,h*.394,.057],.24,.039,label(room.code+'1D'+(us?6-n:n+1),'#dddacf','#303434',135,25))
  if(n===0||n===2&&jp||us&&n===4){
    const x=us&&n===4?-.339:.073
    b.box([x,0,.063],[.67,.815,.031],0x7d8383,'metal',.011)
    for(let j=-1;j<=1;j++){
      for(let k=0;k<4;k++){
        b.box([x+j*.203,(k-1.5)*.191,.08],[.154,.133,.01],0x454e53,'rubber')
        b.box([x+j*.203,(k-1.5)*.191,.089],[.137,.114,.011],0xdddcd1,'soft')
      }
    }
    for(const s of [-1,1]){
      b.box([x+s*.326,0,.089],[.033,.829,.025],p.silver,'metal')
      for(let j=0;j<8;j++)b.disc([x+s*.326,(j-3.5)*.1,.105],.005,.007,p.bolt,'metal',6)
    }
    b.decal([x+.472,.233,.06],.197,.033,label('NO STEP','#efeadd','#9a4426',119,20))
  }else{
    const pos=n===1?-.16:.051
    handle(b,pos,-h*.396,.065,jp?.903:.68,blue,false,.016)
    b.rod([pos-.291,-h*.396,.122],[pos-.248,-h*.396,.122],.022,0x282729,'rubber')
    if(n%2===0){
      b.box([pos+.148,-h*.393,.148],[.127,.106,.072],blue,'metal',.009)
      b.rod([pos+.148,-h*.393,.189],[pos+.148,-h*.342,.228],.022,p.alum)
    }
  }
  if(room.id==='columbus'&&n!==0){
    const side=n===1?-1:1
    bag(b,r,[side*(n===1?.598:.515),0,.063],n===3?.65:.56,n===2?.533:.803,n===1?.426:.368,-.085+side*.149)
    if(n===1)bag(b,r,[.545,.084,.069],.551,.427,.231,-.176)
  }
  if(us&&n===1){
    b.at([.581,.089,.056],()=>{
      b.box([0,0,.107],[.431,.704,.211],0x5c6563,'metal',.023)
      b.box([0,0,.212],[.407,.666,.043],p.white,'paint',.021)
      controls(b,[0,.092,.234],.375,.419,7)
      handle(b,0,-.203,.235,.28,p.gray)
      coiled(b,r,[.176,.093,.293],.087,p.black,4)
    },[0,-.089,.036])
  }
}
function ceiling(b:Build,r:Random,room:Room,w:number,n:number){
  const h=pitch,us=room.id==='destiny',eu=room.id==='columbus'
  b.box([0,0,.037],[w-.007,h-.01,.088],r.pick(enamel),'paint',.01)
  const title=names[room.id as keyof typeof names][n]
  const payload=us&&n>=2||eu&&n===3
  if(payload){
    b.box([0,0,.082],[w-.086,h-.063,.047],p.bolt,'metal')
    const offset=n%2===1?.204:-.244
    for(const side of [-1,1]){
      const width=w*.474-offset*side
      const x=offset+width*side*.5
      const key=side>0?n%2===1?'payload':'interfaces':n%3===2?'locker':'comms'
      b.box([x,0,.121],[width-.019,.991,.051],0xcaccc6,'metal')
      plate(b,key,[x,.147,.15],width-.026,.667)
      controls(b,[x,-.336,.149],width-.036,.276,n*3+(side>0?1:0))
      serviceLoop(b,r,x+side*width*.304,-.111,.151,.179,-side,2)
    }
    loom(b,r,[[-.549,-.242,.153],[-.65,-.165,.226],[-.539,.043,.275],[-.224,.203,.26],[.125,.329,.217],[.696,.424,.177]],.035,3,p.padded)
    if(n%2===0)coiled(b,r,[.441,-.142,.196],.126,0xc2bdb1,5)
  }else{
    for(const s of [-1,1]){
      const x=w*.227*s
      b.box([x,0,.082],[w*.448,h*.846,.02],r.pick(enamel),'paint',.009)
      if(eu){
        // Soft stowage fronts with narrow Velcro bands and chart pockets.
        for(let k=0;k<3;k++){
          b.box([x,(k-1)*.29,.106],[w*.436,.277,.038],r.pick(enamel),'soft',.017)
          b.box([x,(k-1)*.29-.077,.128],[w*.265,.019,.007],p.cream,'soft')
        }
      }else{
        b.at([x,0,.094],()=>bolts(b,.192*w,.374*h,0))
        if(s<0)vent(b,x,-.18,.102,.426,.262,16)
        if(s>0&&n!==2)controls(b,[x,.139,.098],.674,.292,6+n)
      }
      b.box([s*.462*w,0,.114],[.053,1.04,.094],p.silver,'metal')
      for(let i=0;i<9;i++)b.disc([s*.462*w,(i-4)*.117,.164],.006,.009,p.bolt,'metal',6)
    }
    b.at([r.range(.095,.313),-.079,.134],()=>{
      b.box([0,0,0],[.251,.308,.011],p.padded,'soft')
      b.decal([0,0,.006],.224,.297,listCard(n%2?'lab':'stowage'))
      for(const s of [-1,1])b.box([s*.097,.139,.012],[.056,.022,.006],0xd7c4a1,'soft')
    },[0,.024,-.026])
  }
  for(const s of [-1,1])b.box([0,s*(h*.5-.013),.091],[w,.027,.057],0xa6a8a5,'metal')
  nameplate(b,[-.408,.474,payload?.169:.134],.335,.057,payload?.024:.055,label(title,'#e5e1d6','#2a3132',167,28))
  handle(b,n%2===0?.101:-.037,-h*.411,payload?.171:.136,n%2===0?1.054:.631,blue,false,.016)
}


function conduits(b:Build,r:Random,room:Room){
  const L=room.length/2,rad=room.radius
  const jp=room.id==='kibo',eu=room.id==='columbus'
  const railCount=Math.ceil(room.length/.947)
  const half=.26*rad/Math.SQRT2
  for(const u of [-1,1])for(const v of [-1,1]){
    const crown=v===1
    const face=V([-u,-v,0]).normalize()
    b.face([.87*u*rad,.87*v*rad,0],face,Z,()=>{
      b.box([0,0,-.012],[half*2+.006,room.length,.038],p.dark,'metal')
      const len=room.length/railCount
      for(let i=0;i<railCount;i++){
        b.at([0,-L+(i+.5)*len,0],()=>{
          b.box([0,0,.021],[2*half-.009,len-.009,.047],crown?0xb3b4b0:jp?0x266696:0x67777d,'metal')
          b.box([0,.327*len,.047],[1.44*half,.05,.014],p.silver,'metal')
          for(const k of [-1,1])b.disc([k*.52*half,.327*len,.059],.01,.014,p.bolt,'metal',6)
          if(crown){
            // SSLA bays alternate with ventilation and distribution.
            // Two banks of 6 in Destiny, 4 in Columbus and 8 in Kibo.
            // Leave the outboard end in Columbus free above the
            // stowage and camera mounts on the end cone.
            if(jp?i%4===1:eu?i===1||i===3||i===6:i%3===1){
              vent(b,.01,.029,.043,half*1.01,.373,17)
              plate(b,'power',[0,-.303*len,.063],.189,.12)
              if(eu||!jp)coiled(b,r,[-.089,.157,.091],.084,p.padded,3)
            }else{
              const tint:XYZ=jp?[.936,.974,1]:[1,.974,.926]
              luminaire(b,[0,0,.132],u*Math.PI/2,jp?1.725:eu?2.044:1.968,tint,i+11*(u+1))
            }
          }else if(jp){
            b.box([0,.007,.057],[half*1.464,len*.893,.029],0x2b6d98)
            for(const t of [-1,1])b.box([0,t*len*.368,.08],[.087,.045,.031],p.silver,'metal')
            if(i%3===0)controls(b,[0,-.039,.079],.239,.109,i)
          }else{
            if(i%3===0)vent(b,0,.015,.061,half*.91,len*.734,18)
            else plate(b,i%2?'power':'air',[0,.003,.059],half*1.208,len*.854)
            if(i%2)serviceLoop(b,r,-.065,.204,.082,.206,1,2)
          }
        })
      }
      for(const side of [-1,1]){
        const x=side*.848*half
        b.box([x,0,.083],[.025,room.length,.071],0x8b9193,'metal')
        for(let i=0;i<railCount;i++){
          const y=-L+(i+.5)*len
          b.box([x,y,.136],[.054,.064,.059],p.silver,'metal',.004)
          b.disc([x,y,.167],.008,.009,p.bolt,'metal',6)
        }
        if(!jp&&crown||side===u){
          const route:XYZ[]=[]
          for(let k=0;k<=railCount;k++)route.push([x*.88+r.range(-.016,.02),-L+len*k,r.range(.147,.181)])
          loom(b,r,route,crown?.041:.029,3,r.chance(.47)?0xd7d8ca:0x85847e)
        }
      }
    })
  }
}

function endPanels(b:Build,r:Random,w:number,h:number,side:number,top:boolean,front:boolean,room:Room){
  if(h<.001)return
  if(room.id==='kibo'&&front)return jemOutboard(b,r,w,h,side,top)
  const vertical=side!==0,span=vertical?h:w,height=vertical?w:h
  b.box([0,0,.026],[span-.006,height-.006,.053],0xbec3c2)
  b.box([0,0,.056],[span-.047,height-.042,.021],room.id==='kibo'?0x7f9bb4:r.pick(enamel),'paint',.006)
  if(vertical){
    const amt=Math.min(.413,h*.716)
    for(const s of [-1,1]){
      const x=s*span*.402
      b.box([x,0,.084],[.038,w-.025,.062],p.alum,'metal')
      if(s===1)handle(b,x,.018,.129,.614,blue,true)
      else{
        loom(b,r,[[x,-w*.459,.061],[x+.011,-.32,.176],[x-.033,.101,.163],[x,.484,.17],[x+.022,w*.467,.092]],.049,3,p.cream)
      }
    }
    if(side<0!==front){
      bag(b,r,[0,.344,.071],amt,.522,.212,.027)
      bag(b,r,[0,-.208,.071],amt,.504,.154,-.04)
      plate(b,'comms',[0,-.629,.091],amt,.198)
    }else{
      b.box([0,.202,.079],[amt,.719,.052],0xc0c3bd,'metal')
      plate(b,'control',[0,.202,.108],amt-.012,.706)
      vent(b,0,-.419,.082,amt*.936,.283,12)
      terminal(b,[.02,.591,.083],.029)
      if(room.id==='destiny'||side>0){
        const x=side*-.016
        b.rod([x,.579,.062],[x,.642,.335],.019,p.gray)
        b.rod([x,.642,.33],[x,.529,.334],.023,p.rubber)
        telephoto(b,[x,.426,.329],[.154,front?-.918*side:side*.874,-.069],.223)
        coiled(b,r,[-.062,-.639,.157],.125,p.black,5)
      }
    }
  }else{
    handle(b,0,0,.068,.771,blue)
    if(top){
      for(const s of [-1,1])vent(b,s*.614,0,.074,.263,Math.min(h*.55,.235),8)
      b.cable([[-.78,0,.077],[-.671,-.037,.174],[0,-h*.236,.157],[.693,-.123,.169],[.824,0,.067]],.012,p.rubber,'rubber',24)
    }
  }
}
export function laboratory(b:Build,room:Room,r:Random){
  const L=room.length*.5,rad=room.radius,flat=rad*.74,width=2*flat
  const jem=room.id==='kibo',n=room.id==='columbus'?4:6
  const radial=room.openings.find(o=>o.face==='ceiling')
  const begin=jem?radial!.offset-.914-5*pitch:-n*pitch/2
  const finish=begin+n*pitch
  ends(b,room,r)
  for(const vertical of [true,false])for(const side of [-1,1]){
    const inward=(vertical?X:Y).clone().multiplyScalar(-side)
    const origin:XYZ=vertical?[side*rad,0,0]:[0,side*rad,0]
    const top=!vertical&&side>0
    const end=top&&radial?radial.offset+.914:finish
    const place=(along:number,fn:()=>void)=>b.at(vertical?[side*along,0,0]:[0,along,0],fn)
    b.face(origin,inward,vertical?Y:Z,()=>{
      place((-L+begin)*.5,()=>endPanels(b,r,width,L+begin,vertical?side:0,top,false,room))
      for(let i=0;i<n;i++){
        if(top&&radial&&i===n-1){
          place(radial.offset,()=>hatch(b,room,flat,.914,0,radial))
          break
        }
        place(begin+pitch*(i+.5),()=>{
          if(vertical){
            // A new piece of equipment must not reshuffle the rest of
            // the room, including its deck clutter, cameras and wiring.
            const rackSeed=room.id.charCodeAt(0)*713329+353521*(i+1)+183971*(side+2)
            if(!labRack(b,new Random(rackSeed),pitch,width,i,side,room))throw Error('Missing lab rack '+room.id+' '+i)
          }else if(top)ceiling(b,r,room,width,i)
          else deck(b,r,room,width,i)
        })
      }
      place((end+L)*.5,()=>endPanels(b,r,width,L-end,vertical?side:0,top,true,room))
    })
  }
  conduits(b,r,room)
}
