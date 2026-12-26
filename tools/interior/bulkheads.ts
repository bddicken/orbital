import {nameplate} from './fittings/nameplate'
import {rim,seatCorners,vestibule} from './vestibule'
import {columbusEnd,kiboEnd} from './lab-ends'
import {aftBulkhead,pma} from './adapter'
import {tunnelOwner,type Room,type Opening} from '../../src/station/layout'
import {Build, Random, outline, palette as p, TAU, Y, Z} from './mesh'
import {seal} from './crewlock'
import {label} from './atlas'
import {bulkheadTrim,forwardEnd} from './harmony'
import {controls} from './fittings/controls'
import {cyrillic,sleeve} from './fittings/hatchware'
import {fan,flag,handle,laptop,vent} from './equipment'

export function hatch(b:Build,room:Room,w:number,h:number,cut:number,port:Opening){
  const russian=room.isRussian
  const dest=port.destination
  const {radius:r,round}=port.connection
  const lock=dest.id==='crewlock'
  const shape=round?1:.31,ny=lock?96:round?64:48
  if(!lock&&!round)return rim(b,room,w,h,cut,port)
  const ring=(size:number,z:number)=>lock?seal(size,z,ny):outline(size,size,z,shape,ny)
  const border=seatCorners(outline(w,h,0,cut,ny),w,h,cut)
  const paint=russian?0xb3b395:room.id==='unity'?0xd2ad95:room.id==='kibo'?0x749bbb:room.id==='harmony'?0xb6c9d0:0xc7d1d2
  const trim=Math.min(Math.min(w,h)-r,.188)
  if(lock){
    b.strip(border,outline(.771,.771,0,0,ny),paint)
    b.strip(outline(.771,.771,0,0,ny),ring(r+trim,0),0xc5a738,'metal')
  }else b.strip(border,ring(r+trim,0),paint)
  b.strip(ring(r+trim,0),ring(r+trim*.89,.026),p.alum,'metal')
  b.strip(ring(r+trim*.89,.026),ring(r+trim*.77,.026),0x555b5e,'rubber')
  b.strip(ring(r+trim*.77,.026),ring(r+trim*.63,.048),p.silver,'metal')
  b.strip(ring(r+trim*.63,.048),ring(r+trim*.31,.048),0xbac2c3,'metal')
  b.strip(ring(r+trim*.31,.048),ring(r+.016,.057),0x454848,'rubber')
  b.strip(ring(r+.016,.057),ring(r,.044),p.alum,'metal')
  b.strip(ring(r,.044),ring(r,-.013),0x989586,'metal')
  const fasteners=ring(r+.50*trim,.052)
  for(let i=0;i<fasteners.length;i+=lock?4:2){
    const a=fasteners[i]
    b.disc(a,.009,.007,p.bolt,'metal',6)
  }
  if(round) {
    for(let i=0;i<8;i++){
      const a=(i+.5)*TAU/8
      b.at([(r+.11)*Math.cos(a),(r+.11)*Math.sin(a),.056],()=>{
        b.box([0,0,0],[.123,.073,.054],0x969d9c,'metal',.009)
        b.box([0,0,.029],[.104,.043,.021],i===2?0xbd4532:0x5d6868,'metal')
      },[0,0,a])
    }
  }else for(const s of [-1,1]) {
    for(const j of [-1,1]){
      if(lock&&s<0&&j<0)continue // ventilation flange
      b.box([s*(r+.127),j*r*.59,.044],[.089,.15,.065],p.gray,'metal',.008)
      b.rod([s*(r+.119),j*r*.59-.065,.081],[s*(r+.119),j*r*.59+.065,.081],.025,p.alum)
      b.box([s*(r+.119),j*r*.59,.109],[.064,.038,.015],p.gold)
    }
    handle(b,s*(r+.111),0,.052,.38,p.blue,true)
    if(w>r+.25) {
      b.box([s*(w-.086),.03,.02],[.084,.739,.032],p.blue,'paint',.005)
      for(let j=-2;j<3;j++)b.box([s*(w-.086),j*.126,.04],[.052,.057,.014],p.silver,'metal')
    }
  }
  const plaqueY=Math.min(h-.078,r+trim+.078)
  b.box([.073,plaqueY,.02],[.778,.081,.043],0x838d90,'metal')
  b.box([0,plaqueY,.046],[.623,.119,.039],0x27373e,'rubber',.006)
  const caption=dest.id==='crewlock'?'EVA  /  CREW LOCK':dest.name.toUpperCase()
  b.decal([0,plaqueY,.066],.594,.098,label(caption,russian?'#495348':'#184767','#f6f6f3',448,78))
  flag(b,.405,plaqueY,.044,dest.mark,.129)
  const side=port.face==='start'||port.face==='end'
  if(h>r+.33){
    nameplate(b,[0,-r-.234,.024],.44,.067,.025,label('NO STEP  /  KEEP CLEAR','#efc142','#2c2621'))
    handle(b,0,-r-.124,.034,.551,p.gray)
    if(side){
      b.at([-.815,.814,.021],()=>{b.box([0,0,0],[.218,.141,.036],p.silver,'metal');controls(b,[0,0,.02],.21,.129,3)})
      b.cable([[-w+.1,-h*.47,.058],[-w+.112,-.09,.087],[-w+.132,h*.63,.117],[-w+.42,h*.842,.078],[-.167,h-.106,.062],[.603,h-.09,.057]],.019,p.rubber,'rubber',26)
      vent(b,0,h-.112,.007,.561,.135,6)
    }
  }
}
export function tunnel(b:Build,room:Room,opening:Opening){
  const gate=opening.connection
  if(tunnelOwner(gate)!==room)return
  if(room!==gate.from){
    const basis=room.inverse.clone().multiply(gate.from.transform)
    const inward=gate.direction.clone().negate().transformDirection(gate.from.inverse)
    return b.local(basis,()=>b.face(gate.from.local(gate.a).toArray(),inward,Z,()=>vestibule(b,opening)))
  }
  const from=room.local(gate.a),to=room.local(gate.b)
  const inward=gate.direction.clone().negate().transformDirection(room.inverse)
  const up=Math.abs(inward.y)>.99?Z:Y
  const right=up.clone().cross(inward)
  const delta=to.clone().sub(from),dx=delta.dot(right),dy=delta.dot(up)
  const l=gate.length,r=gate.radius,sections=opening.destination.id==='crewlock'?96:48
  b.face(from.toArray(),inward,up,()=>{
    if(room.id==='unity'&&opening.destination.id==='zarya')return pma(b,dx,dy,l)
    if(!gate.round&&opening.destination.id!=='crewlock')return vestibule(b,opening)
    if(gate.round)return sleeve(b,l,r,{joint:true,dx,dy,name:cyrillic[opening.destination.id]})
    const ring=(rad:number,z:number)=>opening.destination.id==='crewlock'?seal(rad,z,sections):outline(rad,rad,z,.31,sections,-z*dx/l,-z*dy/l)
    const count=Math.max(2,Math.ceil(l/.38))
    for(let k=0;k<count;k++){
      const a=-l*k/count,c=-l*(k+1)/count
      b.strip(ring(r,a),ring(r+.024,a-.035),p.gray,'metal')
      const wall=Array.from({length:7},(_,i)=>ring(r+.024,a-.035+(c-a+.07)*i/6))
      b.lining(wall,0xd5d4c9)
      b.strip(ring(r+.024,c+.035),ring(r,c),p.silver,'metal')
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const x=s*(r-.023),y=.311+i*.041
        b.rod([x,y,0],[x+dx,y+dy,-l],.017,i===1?p.gray:p.black,'rubber')
      }
    }
    if(l>1.8){
      for(let i=0;i<3;i++){
        const t=(i+.5)/3
        const y=dy*t+r-.08
        b.box([dx*t,y,-t*l],[.19,.046,.38],p.cream)
        b.box([dx*t,y-.025,-t*l],[.14,.03,.29],0xe2ebff,'lamp')
        b.light([dx*t,dy*t+.18,-t*l],.69)
      }
    }
  })
}
function closedHatch(b:Build,r:number,w:number,h:number,cut:number,name:string,round=false){
  const aperture=(n:number,z:number)=>outline(n,n,z,round?1:.32)
  b.strip(outline(w,h,0,cut),aperture(r+.13,0),p.white)
  b.strip(aperture(r+.13,0),aperture(r+.111,.037),p.alum,'metal')
  b.strip(aperture(r+.111,.037),aperture(r+.071,.048),p.rubber,'rubber')
  b.strip(aperture(r+.071,.048),aperture(r,.075),p.silver,'metal')
  b.strip(aperture(r,.075),aperture(.01,.075),p.cream)
  b.disc([0,0,.083],.118,.036,p.alum)
  b.disc([0,0,.108],.083,.019,p.bolt)
  b.hoop([0,0,.169],r*.42,.018,p.red)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    b.rod([0,0,.12],[r*.42*Math.cos(a),r*.42*Math.sin(a),.169],.012,p.gray)
  }
  for(const pt of aperture(r+.035,.078).filter((_,i)=>i%3===0))b.disc(pt,.014,.013,p.gray,'metal',8)
  nameplate(b,[0,-r*.708,.079],.386,.073,.005,label('HATCH CLOSED','#ad3524','#fff3eb'))
  nameplate(b,[0,r+.196,.01],.58,.095,.011,label(name,'#1d3e54','#f0f5f9',384,64))
}
export function sealed(b:Build,room:Room,end:boolean,rng:Random){
  const r=room.radius
  if(room.id==='harmony'&&end)return forwardEnd(b,room)
  if(room.id==='kibo'&&end)return kiboEnd(b,rng,r)
  if(room.id==='columbus'&&end)return columbusEnd(b,rng,r)
  if(room.id==='zvezda'&&end){
    closedHatch(b,.49,r,r,.26,'СЛУЖЕБНЫЙ ОТСЕК',true)
    for(const s of [-1,1])laptop(b,[s*.748,.202,.2],[0,-s*.32,0],
      {foot:[s*.708,.119,.011],elbow:[s*.617,.132,.114],side:s},s+2,1.1)
    return
  }
  const name=room.id==='harmony'?'PMA-2  /  FORWARD':room.id==='tranquility'?'BISHOP':room.isRussian?'СТЫКОВОЧНЫЙ УЗЕЛ':room.name.toUpperCase()
  closedHatch(b,r*.5,r,r,.26,name,room.isRussian||room.kind==='lock')
  for(const sign of [-1,1]){
    if(r>1.13){
      fan(b,sign*(r-.275),.6,.043,.112)
      controls(b,[sign*(r-.246),-.36,.006],.235,.28,rng.pick([2,3,6,7]))
      handle(b,sign*(r-.194),-.003,.016,.33,p.blue,true)
    }
  }
  if(r>=1.11)vent(b,0,r-.138,.02,.526,.153)
}
export function ends(b:Build,room:Room,rng:Random) {
  for(const sign of [-1,1]){
    const end=sign>0
    b.face([0,0,sign*room.length*.5],Z.clone().multiplyScalar(-sign),Y,()=>{
      const port=room.openings.find(e=>e.face===(end?'end':'start'))
      if(room.id==='unity'&&!end)aftBulkhead(b,rng,room.radius,room.radius)
      else if(port){
        hatch(b,room,room.radius,room.radius,.26,port)
        if(room.kind==='node')bulkheadTrim(b,room,port.destination.id)
      }
      else sealed(b,room,end,rng)
    })
  }
  for(const port of room.openings)tunnel(b,room,port)
}
