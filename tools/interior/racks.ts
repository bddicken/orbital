import {luminaire} from './luminaire'
import {resistance,nodeThreeRack,nodeThreeSlab} from './tranquility'
import {galleyWall,unityPanel} from './galley'
import {endStrip,harmonyRack,harmonySlab,quarterCorners,shutPort} from './harmony'
import {quarters} from './quarters'
import {quarterZ,quarterWidth} from '../../src/station/berths'
import {crewLock,ventilation} from './crewlock'
import {cargoModule} from './cargo'
import {beam} from './beam'
import {bishop} from './bishop'
import {poisk} from './poisk'
import {rassvet} from './rassvet'
import {zarya,zvezda,nauka} from './russian'
import {prichal} from './prichal'

import {suit,stowedGloves} from './emu'
import {distribution,coiled,loom} from './harness'
import {plate} from './instruments'
import {cover} from './fittings/mechanical'
import {laboratory} from './lab-shell'
import {rackSides} from './fittings/shell'
import {deckWindows,transferRing,type Room} from '../../src/station/layout'
import {viewingPort} from './observatory'
import { Build, type XYZ, palette as p, Random, X,Y,Z } from './mesh'
import { ends, hatch } from './bulkheads'
import { bag, bolts, handle, laptop, vent } from './equipment'
import {cargoLanguage,label} from './atlas'
import {controls} from './fittings/controls'
import {batteryRack,bulkheadItems,deckPanel,doorItems,overhead,toolRack} from './fittings/suit-room'

const wireColors=[0x303234,0x20242b,0x50555b,0xb4b8ba,0xe5e0d5,0x515a61,0x354967,0x1e5790,0xc6c3af,0xcda53b]
const rackNames=['EXPRESS','HRF','LIFE SCIENCES','RACK POWER','ECLSS','COOLING','PAYLOAD','AVIONICS','EXPERIMENT','FLUIDS']
const russian=['ПИТАНИЕ','СИСТЕМА','ОБМЕН','СВЯЗЬ','ПРИБОРЫ','ВОЗДУХ','ХРАНЕНИЕ']
const hatchSpan=.914

// The two aft racks of the equipment lock hold batteries and tools. The
// draws of the general rack are kept, since they also place the laptop.
function airlockRack(b:Build,r:Random,w:number,h:number,n:number,room:Room,side:number){
  const plan=new Build()
  let screen:[XYZ,XYZ]|undefined
  scienceRack(plan,r,w,h,n,room,(at,angle)=>{screen=[at,angle]})
  b.box([0,0,.008],[w-.01,h,.025],0x353a3f)
  for(const s of [-1,1]){
    b.box([s*(w*.5-.022),0,.049],[.04,h-.014,.093],p.gray,'metal')
    b.box([s*(w*.5-.022),0,.098],[.013,h-.036,.005],p.silver,'metal')
    for(let j=0;j<10;j++)b.disc([s*(w*.5-.022),(.09*j-.406)*h,.102],.005,.012,p.bolt,'metal',6)
  }
  if(side>0)batteryRack(b,w,h)
  else toolRack(b,w,h)
  if(screen){
    const y=screen[0][1]
    laptop(b,...screen,{foot:[side*(w*.5-.022),y-.062,.1],elbow:[side*w*.32,y-.041,.216]},n,1.04)
  }
}
function scienceRack(b:Build,r:Random,w:number,h:number,n:number,room:Room,screen?:(at:XYZ,angle:XYZ)=>void){
  const russianModule=room.isRussian,trim=russianModule?0x5f8780:room.id==='kibo'?0x146191:p.gray
  const frameColor=russianModule?r.pick([0xd1cdbb,0xbcbdae,0xa4b4ae]):r.pick([0xc4cdd2,0xd9dad5,0xb6bfc2,0xe0e2df])
  b.box([0,0,.008],[w-.01,h,.025],0x353a3f)
  for(const s of [-1,1]) {
    b.box([s*(w*.5-.022),0,.049],[.04,h-.014,.093],trim,'metal')
    b.box([s*(w*.5-.022),0,.098],[.013,h-.036,.005],p.silver,'metal')
    for(let j=0;j<10;j++)b.disc([s*(w*.5-.022),(.09*j-.406)*h,.102],.005,.012,p.bolt,'metal',6)
  }
  const w0=w-.098
  const rows=r.pick([3,4,4,5])
  const dy=(h-.093)/rows
  b.box([0,h*.5-.044,.063],[w0,.088,.104],frameColor)
  const title=russianModule?r.pick(russian):r.pick(rackNames)
  b.decal([0,h*.5-.044,.117],Math.min(.392,w0*.66),.049,label(title))
  const lappy=w>.63 && (n%4===1||r.chance(.145))
  for(let k=0;k<rows;k++){
    const y=-h*.5+(k+.5)*dy
    const count=r.chance(.39)&&w0>.63?2:1
    for(let col=0;col<count;col++){
      const wid=w0/count
      const left=-w0*.5+wid*(col+.5)
      b.at([left,y,0],()=>{
        const d=r.range(.036,.073)
        const face=wid-.013
        b.box([0,0,.046],[face,dy-.012,d*2],frameColor,'paint',.009)
        const z=.046+d
        const which=Math.floor(r.range(0,18))
        controls(b,[0,0,z+.001],face-.014,dy-.034,which,(k+n+col)%3===0)
      })
    }
  }
  if(lappy){
    const at:XYZ=[w*.083,r.range(.138,.384),.316],angle:XYZ=[.05,.033,r.range(-.07,.07)]
    if(screen)screen(at,angle)
    else laptop(b,at,angle,{foot:[w*.5-.022,at[1]-.062,.1],elbow:[w*.32,at[1]-.041,.216]},n,1.04)
  }
  if(r.chance(.36))bag(b,r,[r.range(-.12,.12)*w,-h*.301,.123],Math.min(.55,w*.76),.328,.14,r.range(-.06,.06))
  if(w>.48&&r.chance(.6))handle(b,-w*.385,0,.128,.467,room.isRussian?p.green:p.blue,true)
}
function slab(b:Build,r:Random,w:number,h:number,kind:'deck'|'ceiling',section:number,room:Room) {
  if(room.id==='tranquility')return nodeThreeSlab(b,r,w,h,section,kind==='ceiling')
  if(room.id==='quest'&&kind==='deck')return deckPanel(b,w,h,section)
  if(room.id==='harmony'&&section>0)return harmonySlab(b,w,h,section,kind==='ceiling')
  if(room.id==='unity')return unityPanel(b,r,w,h,kind==='ceiling',section)
  const rus=room.isRussian
  const color=rus?(kind==='deck'?0x69877d:0xd8d5c2):kind==='deck'?0xc8cccb:0xdeddd5
  b.box([0,0,.011],[w-.014,h-.014,.044],color,'paint',.011)
  b.box([0,0,.039],[w-.065,h-.057,.019],color,'paint',.008)
  bolts(b,w*.455,h*.41,.052)
  if(kind==='deck'){
    if(h>.56){
      for(const s of [-1,1]){
        b.box([s*w*.401,0,.053],[.026,h*.774,.009],p.silver,'metal')
        b.box([s*w*.4,0,.06],[.013,h*.757,.006],0x6e7f87,'rubber')
      }
      if(section%2===0) {
        b.box([0,0,.053],[w*.37,h*.69,.012],0x596369)
        for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++)
          b.box([w*i*.115,h*j*.134,.061],[w*.094,h*.107,.006],0xa6b0b3,'metal')
      }else handle(b,0,h*.27,.052,.42,rus?p.green:p.blue)
    }
    b.decal([w*.224,h*.299,.052],.143,.05,label(room.code+'  D'+section))
  }else if(h>.48){
    const full=room.kind==='store'||r.chance(.36)
    if(full){
      bag(b,r,[0,0,.05],w*.61,Math.min(h*.858,.612),.145)
    }else {
      const panel=r.pick([3,4,5,8,11,15])
      if(room.id==='quest')b.at([0,0,.047],()=>overhead(b,w*.522,h*.86,section))
      else controls(b,[0,0,.05],w*.522,h*.768,panel)
      vent(b,w*.35,0,.057,.193,h*.61,14)
    }
    for(const s of [-1,1]){
      const x=w*.443*s
      b.box([x,0,.059],[.075,h*.837,.036],p.silver,'metal')
      b.box([x,0,.082],[.06,h*.804,.015],0xd4eaff,'lamp')
    }
  }
}

function wallRack(b:Build,r:Random,w:number,h:number,section:number,side:number,room:Room){
  const n=section+(side>0?0:5)
  if(room.id==='quest'&&section===0) {
    b.box([0,0,.041],[w-.021,h-.022,.069],p.cream,'paint',.016)
    for(const s of [-1,1]){
      b.box([s*(w*.5-.097),0,.069],[.167,h-.054,.105],0x386591,'paint',.012)
      b.box([0,s*h*.37,.076],[w-.129,.047,.068],p.alum,'metal')
      handle(b,s*(w*.5-.063),.12,.119,.561,p.gray,true)
      for(let j=0;j<8;j++){
        b.box([s*(w*.5-.113),h*(j/10-.38),.127],[.049,.038,.011],p.padded,'soft')
      }
    }
    plate(b,'comms',[0,-.571,.083],.948,.385)
    stowedGloves(b,.699)
    distribution(b,r,side*.537,h,.174,true)
    b.box([0,-.375,.133],[.84,.076,.197],0x6e7473,'metal',.011)
    b.decal([0,-.372,.234],.249,.043,label('EMU  DONNING   /   DCM','#f4d966','#292a29',245,41))
    coiled(b,r,[-side*.377,-.606,.203],.124,0xaeac9f,6)
    loom(b,r,[[.214,.585,.195],[.412,.53,.252],[.55,.294,.189],[.547,-.043,.25],[.574,-.455,.227],[.362,-.642,.154]],.037,3,p.padded)
    suit(b,0,-.06,.085,-side*.085)
    for(const s of [-1,1])doorItems(b,s*(w*.5-.113),s,s*side>0?1:2)
    return
  }
  if(room.id==='tranquility')return nodeThreeRack(b,r,w,h,section,side)
  if(room.id==='unity')return galleyWall(b,r,w,h,section,side)
  if(room.id==='quest')return airlockRack(b,r,w,h,n,room,side)
  if(room.id==='harmony'&&section>0)return harmonyRack(b,w,h,section,side)
  scienceRack(b,r,w,h,n,room)
}
function wall(b:Build,r:Random,room:Room,side:number,vertical:boolean){
  const length=room.length,rad=room.radius,flat=rad*.74
  const inward=(vertical?X:Y).clone().multiplyScalar(-side)
  const origin:XYZ=vertical?[side*rad,0,0]:[0,side*rad,0]
  const target=vertical?(side<0?'left':'right'):(side<0?'floor':'ceiling')
  const openings=room.openings.filter(o=>o.face===target)
  b.face(origin,inward,vertical?Y:Z,()=>{
    const alongSign=vertical?side:1
    let next=0
    const slot=(a:number,c:number)=>{
      const length=c-a
      if(length<.002)return
      const normalWidth=room.id==='tranquility'?1.32:room.id==='destiny'?1.26:room.kind==='store'?.99:room.id==='quest'?1.325:1.08
      const count=room.id==='kibo'&&vertical?6:room.id==='columbus'?4:Math.max(1,Math.round(length/normalWidth))
      const width=length/count
      const middle=(c+a)*.5
      const x=vertical?middle*alongSign:0, y=vertical?0:middle
      const port=vertical||side>0?undefined:deckWindows[room.id]
      const recovery=room.id==='tranquility'&&target==='floor'&&next===0&&count===2
      const galley=room.id==='unity'&&vertical&&side>0&&next===0
      const open=room.id==='tranquility'&&vertical&&side>0&&next===0&&count===2
      if(!port){
        const back=recovery?.772:galley||open?.371:.029
        const w=vertical?length:flat*2,h=vertical?flat*2:length
        b.box([x,y,-back],[w,h,.06],0x69757a,'metal')
        if(galley)b.at([x,y,0],()=>rackSides(b,w,h,.341))
      }
      for(let i=0;i<count;i++){
        const mid=(a+width*(i+.5))*alongSign
        b.at(vertical?[mid,0,0]:[0,mid,0],()=>{
          if(port&&port.section!==next)b.box([0,0,-.029],[flat*2,width,.06],0x69757a,'metal')
          if(port&&port.section===next){
            if(Math.abs(mid-port.offset)>.001)throw new Error('Deck window position mismatch '+room.id)
            viewingPort(b,room,flat*2,width)
          }else if(width<.49&&room.kind==='node'){
            endStrip(b,vertical?width:flat*2,vertical?flat*2:width,vertical,{unity:'NOD1',harmony:'NOD2',tranquility:'NOD3'}[room.id as 'unity']+(vertical?side>0?'P':'S':side>0?'O':'D')+'6',next+(vertical?side>0?1:2:side>0?3:4))
          }else if(width<.49){
            b.box([0,0,.03],vertical?[width-.01,flat*2,.07]:[flat*2,width-.01,.07],p.silver)
            if(width>.156)vent(b,0,0,.067,vertical?width*.6:.48,vertical?.415:width*.6,5)
          }else if(vertical){
            wallRack(b,r,width,2*flat,next,side,room)
          }else slab(b,r,flat*2,width,side<0?'deck':'ceiling',next,room)
        })
        next++
      }
    }
    let low=-length*.5
    if(room.id==='tranquility'){
      slot(low,-2.618)
      low=-2.618
      next=0
      if(!vertical&&side>0){
        // ARED is mounted on the overhead opposite the Cupola opening.
        const center=room.openings.find(o=>o.destination.id==='cupola')!.offset
        slot(low,center-hatchSpan)
        b.at([0,center,0],()=>resistance(b,r,2*flat,2*hatchSpan))
        low=center+hatchSpan
      }
    }
    if(room.id==='unity'&&!vertical&&side<0){
      // Cargo ships berth below, between the openings to Quest and Node 3.
      const center=room.openings.find(o=>o.destination.id==='quest')!.offset
      slot(low,center-hatchSpan)
      b.at([0,center,0],()=>shutPort(b,room,flat,hatchSpan,'NADIR','NADIR HATCH'))
      low=center+hatchSpan
    }
    if(room.id==='harmony'){
      slot(low,quarterZ-quarterWidth*.5)
      low=quarterZ+quarterWidth*.5
      if(!vertical){
        // The two docking ports that face Earth and space share a ring with
        // the laboratories. Both are shut here.
        const center=room.openings.find(o=>o.destination.id==='kibo')!.offset
        slot(low,center-hatchSpan)
        b.at([0,center,0],()=>shutPort(b,room,flat,hatchSpan,side<0?'NADIR':'ZENITH',side<0?'NADIR HATCH':'ZENITH HATCH',side>0))
        low=center+hatchSpan
      }
    }
    for(const o of openings.sort((a,c)=>a.offset-c.offset)){
      const half=Math.min(hatchSpan,length*.5-Math.abs(o.offset))
      slot(low,o.offset-half)
      b.at(vertical?[o.offset*alongSign,0,0]:[0,o.offset,0],()=>{
        hatch(b,room,vertical?half:flat,vertical?flat:half,0,o)
      })
      low=o.offset+half
    }
    slot(low,length*.5)
  })
}

function corners(b:Build,r:Random,room:Room){
  // Keep the raceway out of the four acoustic enclosures in Bay 5.
  const start=room.id==='harmony'?quarterZ+quarterWidth*.5+.034:-room.length*.5
  const length=room.length*.5-start,rad=room.radius
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const inward=X.clone().multiplyScalar(-sx).addScaledVector(Y,-sy).normalize()
    const pos:XYZ=[sx*rad*.87,sy*rad*.87,start+length*.5]
    const half=rad*.26*Math.SQRT1_2
    b.face(pos,inward,Z,()=>{
      b.box([0,0,-.041],[half*2+.005,length,.082],0x677179,'metal')
      // The two upper raceways carry the SSLA assemblies. The deck
      // grilles keep their independent, shorter spacing.
      const panels=sy<0?Math.max(1,Math.floor(length/.66)):
        room.id==='unity'?4:room.id==='quest'?2:5
      for(let i=0;i<panels;i++){
        const span=length/panels,y=-length*.5+span*(i+.5)
        b.box([0,y,.002],[half*2-.018,span-.009,.026],sy>0?0xaaa9a2:0x737f85,'metal')
        b.box([0,y,.02],[half*1.38,span*.756,.019],0x424c4f,'rubber')
        if(sy>0){
          const offset=room.id==='tranquility'&&sx<0?(i===1?-.259:i===2?.259:0):0
          b.box([0,y+offset,.053],[.188,.668,.061],p.gray,'metal',.009)
          const power=.752*Math.floor(length/.66)/panels
          // A cover closes the gap to the next light, over the splices.
          if(i&&room.kind==='node')b.at([0,y-span/2,.0275],()=>{
            const [low,high]=[-1,0].map(k=>room.id==='tranquility'&&sx<0?(i+k===1?-.259:i+k===2?.259:0):0)
            const from=low+.334-span/2+.02,to=high-.334+span/2-.02
            if(to-from<.09)return
            cover(b,[0,(from+to)/2,.006],half*1.62,to-from,.006,0xb9b8b0,'paint',.006)
            for(const s of [-1,1])for(const t of [from+.018,to-.018])b.disc([s*half*.7,t,.007],.0055,.003,p.silver,'metal',8)
          })
          luminaire(b,[0,y+offset,.088],sx*Math.PI/2,power,[.963,.983,1],i+(sx+1)*4)
        }else{
          vent(b,.01,y,.035,half*1.075,span*.724,19)
        }
        for(const k of [-1,1])b.box([k*half*.77,y,.054],[.036,.036,.062],p.silver,'metal')
      }
      for(let k=0;k<5;k++){
        const x=half*(.52+.086*k)*(k%2?1:-1)
        const path:XYZ[]=[]
        const sections=Math.ceil(length/.44)
        for(let j=0;j<=sections;j++)path.push([x+r.range(-.014,.014),-length/2+length*j/sections,r.range(.081,.109)+.009*k])
        b.cable(path,k===0?.021:.009,r.pick(wireColors),'rubber',sections*3)
      }
      for(const s of [-1,1]) {
        b.rod([half*.922*s,-length*.5,.145],[half*.922*s,length*.5,.145],.017,room.isRussian?0x8aac9d:0x28658b)
        for(let j=0;j<panels;j++) {
          const y=-length*.5+(j+.5)*length/panels
          b.rod([half*.922*s,y,.141],[half*.8*s,y,.041],.018,p.silver)
          b.box([half*.72*s,y,.137],[half*.427,.025,.032],p.padded)
        }
      }
    })
  }
}
export function cabin(b:Build,room:Room){
  const seed=room.id.split('').reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,337)
  const r=new Random(seed)
  cargoLanguage(room.isRussian&&room.id!=='zarya')
  if(room.id==='leonardo')return cargoModule(b,room,r)
  if(room.id==='logistics')return b.groupFittings('JLP',()=>cargoModule(b,room,r))
  if(room.kind==='lab')return laboratory(b,room,r)
  if(room.id==='crewlock')return crewLock(b,room,r)
  if(room.id==='quest'){
    ventilation(b,room)
    bulkheadItems(b,room.length/2)
  }
  if(room.id==='bishop')return bishop(b,room)
  if(room.id==='beam')return b.groupFittings('BEAM',()=>beam(b,room,r))
  if(room.id==='prichal')return prichal(b,room,r)
  // One draw per finish per section, with the two ends culled independently.
  if(room.id==='rassvet')return b.groupFittings(([, ,z])=>'MRM1 '+Math.round(z/1.7),()=>rassvet(b,room,r))
  if(room.id==='poisk')return poisk(b,room)
  if(room.id==='zvezda'||room.id==='zarya'){
    // Each pair of bays shares a set of finishes around the aisle. The
    // transfer sphere can be culled independently beyond the forward ring.
    const start=transferRing(room),pair=(room.length*.5-start)/5
    const build=room.id==='zarya'?zarya:zvezda
    return b.groupFittings(([, ,z])=>room.id+' '+Math.min(4,Math.floor((z-start)/pair)),()=>build(b,room,r))
  }
  if(room.id==='nauka')return nauka(b,room,r)
  ends(b,room,r)
  if(room.id==='harmony'){
    quarters(b,r)
    quarterCorners(b)
  }
  for(const s of [-1,1]){
    wall(b,r,room,s,true)
    wall(b,r,room,s,false)
  }
  corners(b,r,room)
}
