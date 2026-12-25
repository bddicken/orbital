import {Build,TAU} from './mesh'
import {domeFrame,round} from '../cupola-geometry'
import {cupolaFrame} from './cupola-frame'
import {sockets} from './shutter-wheel'
import {cupolaEquipment} from './cupola-console'
export {shutterWheel} from './shutter-wheel'

// The same seven pressure-pane bores continue through the exterior
// assembly. Retain only one optical surface for each window from inside.
export function cupola(b:Build){
  domeFrame(b,true)
  cupolaFrame(b)
  sockets(b)
  cupolaEquipment(b)
  b.strip(round(.713,-.631),round(.707,-.607),0x71777c,'metal')
  b.hoop([0,0,-.608],.722,.011,0x853c2b,'rubber',96)
  b.hoop([0,0,-.605],.745,.013,0xa9aeb0,'metal',96)
  for(let i=0;i<48;i++){
    const a=TAU*i/48
    b.disc([.762*Math.cos(a),.762*Math.sin(a),-.61],.007,.009,0xb3b3b2,'metal',8)
  }
  // No general lighting in the dome. Its sources are the four active
  // displays, seven windows and the open passage to Node 3.
}
