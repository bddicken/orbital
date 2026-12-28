import {Build,TAU,type Random,palette as p,Y,Z,outline} from './mesh'
import {handle} from './equipment'
import {russianPort} from './docking'
import {patch,tile} from './atlas'
import {connector,dacron,dial,pin} from './fittings/minilab'
import {metal as m} from './fittings/mechanical'
import {annulus} from './fittings/rings'
import type {Room} from '../../src/station/layout'

export const steel=0xadaca4
export const circle=(r:number,z:number)=>outline(r,r,z,1,64)

// Hatch drive cover with the socket for the crank and its two directions.
function drivePlate(){
  return tile('Hatch drive legend',204,120,g=>{
    g.scale(.68,.6818)
    g.fillStyle='#dddcd3';g.fillRect(0,0,300,176)
    g.fillStyle=g.strokeStyle='#1d2022';g.textAlign='center'
    g.font='bold 19px Helvetica';g.fillText('ПРИВОД  КРЫШКИ',150,28)
    g.font='bold 15px Helvetica'
    g.fillText('ОТКРЫТЬ',55,150);g.fillText('ЗАКРЫТЬ',245,150)
    g.lineWidth=3.5
    for(const s of [-1,1]){
      const a=s<0?Math.PI*1.02:-Math.PI*.02
      g.beginPath();g.arc(150,104,58,s<0?Math.PI*1.02:-Math.PI*.42,s<0?Math.PI*1.42:-Math.PI*.02);g.stroke()
      const x=150+58*Math.cos(a),y=104+58*Math.sin(a)
      g.beginPath();g.moveTo(x-9,y-3);g.lineTo(x+9,y-3);g.lineTo(x,y+13);g.closePath();g.fill()
    }
  })
}

export function closure(b:Build,r:Random,room:Room,side:number){
  const lock=room.id==='poisk',start=side<0
  const end=room.length*.5*side
  const name=start?(lock?'ЗВЕЗДА':'ЗАРЯ'):(lock?'ПРОГРЕСС 96':'ПРОГРЕСС 97')
  b.face([0,0,end],Z.clone().multiplyScalar(-side),Y,()=>{
    const drogue=lock&&!start
    const rim=drogue?.801:lock?.739:.904
    // Allow for the docking cone. Its tip reaches 337 mm inboard
    // of the nominal end plane at the centre of the pressure plate.
    const land=drogue?.361:0,shoulder=drogue?.278:0
    b.strip(circle(rim,shoulder-.011),circle(.608,land),lock?0xcfc7ab:0xb3b9b5)
    b.hoop([0,0,shoulder+(lock&&start?.127:.029)],lock?.752:rim-.049,.018,steel,'metal',56)
    b.hoop([0,0,shoulder+(drogue?.087:.036)],.693,.041,start?0xc27a29:0x434949,'soft',54)
    b.at([0,0,land],()=>russianPort(b,r,start,name,0,!start&&!lock,start))
    if(!lock&&start)b.fitting('Elastic hooks',[0,0,0],1.04,1.04,()=>b.detail(()=>{
      for(let i=0;i<12;i++)b.at([0,0,.0822],()=>{
        for(const s of [-1,1])b.rod([.504,s*.012,.003],[.504,s<0?-.035:.025,.009],.0022,m.nickel,'metal',6)
      },[0,0,(i+.5)*TAU/12])
    }))
    if(!lock&&!start){
      // Back the gathered hem with the lip of the pressure plate. The
      // central boss carries the folded probe through the insulation.
      annulus(b,[0,0,.141],.43,.409,.057,m.aluminum,'metal',64)
      b.disc([0,0,.125],.107,.08,m.aluminum,'metal',36)
      annulus(b,[0,0,.226],.095,.079,.012,m.iron,'metal',40)
      annulus(b,[0,0,.392],.077,.067,.009,m.iron,'metal',48)
    }
    for(const t of [-1,1])b.at([0,0,lock&&start?.138:shoulder],()=>{
      b.box([t*.407,.609,.084],[.223,.116,.125],0xb9b7a6,'metal',.015)
      b.box([t*.407,.609,.149],[.187,.091,.017],0xfff8ed,'lamp',.005)
      b.diffuser([t*.407,.609,.159],.18,.086,lock?.739:.415,lock?[1,.953,.846]:[.968,.99,1])
      // Rassvet's bulkhead is recessed behind the perimeter seal.
      if(!lock)for(const s of [-1,1]){
        const x=t*.749,y=-.007+s*.1785
        b.box([x,y,.028],[.049,.056,.086],m.aluminum,'metal',.005)
        b.box([x,y,-.003],[.074,.083,.016],m.nickel,'metal',.004)
      }
      handle(b,t*.749,-.007,.07,.327,p.bolt,true)
    })
  })
}

// Service hardware mounted around the hatches, each drawn on its own
// plane so the two modules can place it on their different end walls.
export function driveCover(b:Build){
  b.box([0,0,.028],[.2,.1,.056],0xdddcd3,'paint',.009)
  b.decal([0,.004,.0564],.165,.0865,drivePlate())
  annulus(b,[0,-.004,.062],.0155,.009,.006,m.silver,'metal',18)
  b.disc([0,-.004,.0575],.009,.003,m.black,'rubber',6)
  b.detail(()=>{for(const s of [-1,1])for(const k of [-1,1])pin(b,s*.088,k*.04,.056,.004)})
}
export function bulkheadPlugs(b:Build,n=4){
  b.box([0,0,.004],[.052*n+.02,.07,.012],0x34322b,'metal')
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*.052
    connector(b,[x,-.004,.01],.0145,'mated')
    b.cable([[x,-.004,.05],[x*.96,.008,.075],[x*.8,.043,.07],[x*.6,.07,.03],[x*.5,.082,-.004]],.0052,dacron,'rubber',12,6)
  }
}
export function stickers(b:Build,list:number[],pitch=.1){
  b.detail(()=>{
    for(const [i,id] of list.entries())b.at([(i-(list.length-1)/2)*pitch,.008*Math.sin(i*2.6),.0006],()=>{
      b.disc([0,0,0],.041,.0016,0xe6e3d8,'paint',18)
      dial(b,[0,0,.0011],.039,patch(id),18)
    },[0,0,.16*Math.sin(i*3.7)])
  })
}
