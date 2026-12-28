import {Build,Random,palette as p} from './mesh'
import {controls} from './fittings/controls'
import {bag,handle,laptop,vent} from './equipment'
import {coiled,distribution,loom} from './harness'
import {stowage} from './textiles'
import {Restraints} from './fittings/cargo-strap'
import {frame} from './labs'
import {waterRecovery} from './fittings/water-recovery'
import {plate} from './instruments'
import {hygiene} from './fittings/hygiene'
import {hygieneShell} from './fittings/hygiene-sides'
import {treadmill} from './fittings/treadmill'
import {cover,metal as m} from './fittings/mechanical'
import {document} from './fittings/papers'
import {hooks} from './fittings/node-panel'
import {oxygenBay,rackDoor,scrubberBay} from './fittings/air-racks'
import {converter,fabricDoor,tapeNote} from './fittings/node-stowage'
import {line} from './fittings/lines'
import {port} from './fittings/ports'

export {resistance} from './fittings/ared'

const blue=0x0e5d89

// Aft wall, as seen from the treadmill. Oxygen generation in bay 5,
// air revitalization in bay 4. Each rack has its left door on and its
// right door off, so the machine inside can be seen.
function air(b:Build,r:Random,w:number,h:number,first:boolean){
  frame(b,w,h,first?'OXYGEN GENERATION':'AIR REVITALIZATION',first?'NOD3 A5':'NOD3 A4',.3)
  const span=w-.174,half=span*.494,x=span*.249
  b.box([0,.81,.078],[span,.146,.074],p.cream,'paint',.007)
  b.box([0,-.744,.078],[span,.274,.074],p.cream,'paint',.007)
  b.box([-x,.063,.025],[half,1.34,.07],0x8b9091,'metal')
  plate(b,'air',[0,.805,.121],span,.119)
  plate(b,'interfaces',[0,-.787,.121],span,.105)
  for(const s of [-1,1]){
    b.box([s*x,-.663,.166],[span*.48,.119,.057],p.white,'paint',.011)
    controls(b,[s*x,-.667,.198],span*.413,.086,first?1:6)
  }
  b.at([x,.063,.075],()=>first?oxygenBay(b,half-.022,1.316):scrubberBay(b,half-.022,1.316))
  handle(b,-x-.243,.014,.13,.771,blue,true,.016)
  distribution(b,r,span*.477,h,.199,true)
  if(first){
    b.fitting('Oxygen rack door',[-x,.063,.11],half,1.34,()=>{
      rackDoor(b,[0,.298,0],half-.02,.735,undefined,'OGS D1');rackDoor(b,[0,-.372,0],half-.02,.59,undefined,'OGS D3')
      hooks(b,[[.2,-.03],[.12,.57],[-.22,.6],[.2,-.62]],.0005)
      tapeNote(b,[.02,.61,.0006],'H2O FEED BAG  CHG 1/14',.0105,.02)
    })
    b.rod([-.431,.122,.14],[-.112,.236,.313],.017,p.gray)
    b.box([-.232,.205,.342],[.419,.298,.063],p.silver,'metal',.01)
    laptop(b,[-.234,.23,.475],[-.071,.14,-.05],{pin:[-.234,.172,.369]},0,.96,-.961)
    coiled(b,r,[-.408,-.006,.22],.099,0xe4dece,4)
    bag(b,r,[-.253,-.36,.115],.469,.34,.17)
    return
  }
  b.fitting('Air rack door',[-x,.063,.11],half,1.34,()=>{
    rackDoor(b,[0,.268,0],half-.02,.795,[.045,.02,.165],'AR1 D2');rackDoor(b,[0,-.402,0],half-.02,.53,undefined,'AR1 D4')
    hooks(b,[[.2,.54],[.16,.54],[-.2,-.62],[.2,-.6]],.0005)
    // Brown hook tape in rows, where the crew parks what it is using.
    b.detail(()=>{for(const [x,y,w] of [[-.1,.61,.2],[-.13,.0,.15],[.07,-.02,.16]])b.box([x,y,.0012],[w,.026,.0024],0x8f6f4c,'soft')})
    cover(b,[.0,-.36,.016],.235,.33,.016,0xb58f55,'soft',.01)
    cover(b,[0,-.212,.026],.1,.024,.012,m.aluminum,'metal',.005);b.box([0,-.219,.034],[.078,.016,.005],m.nickel,'metal',.002)
    document(b,[.004,-.372,.0175],.208,.284,'CO2 SCRUBBER',['1  FAN OFF  WAIT 10 MIN','2  BEDS ARE HOT  GLOVES','3  TAPE EVERY OPEN DUCT','4  SWAP VALVE  V104','5  TORQUE  4 NM','6  LEAK CHECK','','*DUST  WEAR A MASK','CO2 NOW  2.1 MM HG'],{hold:'none',curl:.35})
  })
}


function logistics(b:Build,r:Random,w:number,h:number,section=0,side=0,up=false){
  b.box([0,0,.045],[w-.012,h-.012,.116],0x757671,'metal')
  const load=new Restraints(b)
  // The two banks by the CBM leave space for the jumper bundle.
  const end=up||side>0
  const numbers=['1.0-2216','M01-408','2.0-0937','0.5-7713','CTB 3140','3.0-1182']
  for(const s of [-1,1]){
    const i=section*2+(s>0?1:0)+(up?3:0)+(side>0?1:0)
    for(let k=-1;k<=1;k++){
      const code=k===0?numbers[i%numbers.length]:undefined
      bag(b,r,[s*(end?.203:.237)*w,k*h*.319,.109],w*(end?.367:.437),.296*h,.277+r.f()*.059,r.range(-.057,.053),{code})
    }
  }
  for(const s of [-1,1])load.strap([s*.284*w,-h*.483,.111],[-s*.305*w,h*.485,.111],.03,0xb6b3a7,.71)
}

export function nodeThreeRack(b:Build,r:Random,w:number,h:number,section:number,side:number){
  if(section>=2)return stowage(b,()=>logistics(b,r,w,h,section,side))
  if(side>0)air(b,r,w,h,section===0)
  else if(section===0)treadmill(b,r,w,h)
  else{
    frame(b,w,h,'WASTE & HYGIENE','NOD3 F4')
    hygiene(b,r,w,h)
    b.fitting('Compartment sides',[0,0,.4],1.12,1.74,()=>b.at([0,0,-.4],()=>hygieneShell(b)))
  }
}

export function nodeThreeSlab(b:Build,r:Random,span:number,length:number,section:number,up:boolean){
  const w=length,h=span
  b.at([0,0,0],()=>{
    if(section>=2)return stowage(b,()=>logistics(b,r,w,h,section,0,up))
    if(!up){
      frame(b,w,h,'WATER RECOVERY  '+(section+1),'NOD3 D'+(5-section),.742)
      waterRecovery(b,w-.149,h-.191,section===1?2:1)
      return
    }
    frame(b,w,h,'AVIONICS  '+(2-section),'NOD3 O'+(5-section))
    plate(b,'connectors',[0,.726,.132],w-.193,.246)
    for(let i=0;i<3;i++){
      const y=.347-i*.468
      b.box([0,y,.109],[w-.18,.465,.111],0xc5c6bf,'paint',.011)
      if(i===0&&section===0)plate(b,'drawer',[0,y,.168],w-.204,.433)
      if(i===0&&section)b.fitting('Overhead power converter',[0,y,.168],w-.3,.43,()=>{
        // The supply for the pumps below, bolted flat to its cold plate.
        converter(b,[.03,0,.052],.74,.39,'DDCU N3O5A',5)
        port(b,[-.4,.1,0],.02,'plug');port(b,[-.4,-.1,0],.02,'plug',-1);port(b,[-.27,-.13,.052],.0165,'plug')
        line(b,[[-.4,.1,.05],[-.4,.07,.11],[-.38,-.05,.12],[-.28,-.09,.15],[-.27,-.13,.1]],.0105,{jacket:'braid',ties:[.3,.7],tags:[[.5,'W305']]})
        hooks(b,[[-.44,0],[-.36,.17]],.0005)
      })
      if(i===1){
        controls(b,[0,y,.168],.715,.347,7+section)
        for(const s of [-1,1])vent(b,s*.454,y,.17,.106,.29,16)
      }
      if(i===2&&section===0)bag(b,r,[0,y,.156],.887,.412,.176)
      if(i===2&&section)b.fitting('Gym lockers',[0,y,.166],w-.2,.43,()=>{
        for(const s of [-1,1])fabricDoor(b,[s*.235,0,.004],.45,.42,s+21,s<0?'RUN SHOES':'HR MONITORS',s<0?0xc3c5c0:0x9fb0bc)
      })
    }
    for(const s of [-1,1]){
      const x=s*.487
      handle(b,x,.075,.214,.813,blue,true)
      loom(b,r,[[x,.791,.133],[x,.634,.237],[x*.75,.435,.327],[x*.884,.144,.219],[x,-.31,.214]],.028,4)
    }
  },[0,0,up?-Math.PI/2:Math.PI/2])
}
