import {Build,X,Z} from './mesh'
import {skirt} from './fittings/cupola-skirt'
import {cupolaCamera} from './fittings/cupola-cameras'
import {label} from './atlas'
import {robotics} from './fittings/cupola-robotics'
import {domeStep} from '../../src/station/cupola'

const black=0x17191c
const radial=X.clone().negate()
const sides=[-1,1]

// Wiping kits are secured to the inside edge of the round assembly.
function kits(b:Build){
  for(const s of sides)b.at([0,0,0],()=>{
    b.face([.395,0,.389],Z.clone().negate(),X,()=>{
      b.box([0,0,0],[.19,.084,.048],0xbfbdb6,'paint',.011)
      b.box([0,0,.024],[.184,.083,.014],0xd7d8d5,'rubber',.006)
      b.box([0,.006,.033],[.129,.031,.006],0xb4a78c,'soft',.003)
      for(const d of sides)b.box([d*.073,0,.03],[.017,.082,.007],0xd0cfc9,'soft',.002)
      b.decal([0,-.022,.0318],.062,.017,label('Wipes  '+(s<0?'A':'B'),'#e9e8e0','#282827',144,32))
      b.box([-.092,-.005,.016],[.009,.039,.024],black,'rubber',.003)
    })
  },[0,0,domeStep*3.5+s*.273])
}

export function cupolaEquipment(b:Build){
  for(let i=0;i<6;i++)b.at([0,0,0],()=>{
    b.face([.767,0,-.208],radial,Z,()=>skirt(b,i))
    if(i===1)robotics(b)
    if(i===4||i===5)b.face([.767,0,-.208],radial,Z,()=>{
      b.fitting(i===4?'Window camera':'Telephoto stowage',[0,0,0],.629,.534,()=>cupolaCamera(b,i))
    })
  },[0,0,domeStep*i])
  kits(b)
}
