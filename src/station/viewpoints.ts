import {kiboAxis,kiboGlass} from './window-layout'
import {deckWindows,modules,poiskHatchZ,type RoomId,type XYZ} from './layout'

export interface Viewpoint {
  room:RoomId
  name:string
  eye:XYZ
  aim:XYZ
  up:'ceiling'|'forward'|'back'
  zoom:number
}

// Local eye and aim positions in metres. A window preset is a regular
// free-flight pose, so it follows the same hull and equipment limits.
const deck=(room:'destiny'|'zvezda',name:string,y:number,zoom:number):Viewpoint=>{
  const z=deckWindows[room]!.offset
  return {room,name,eye:[0,y,z],aim:[0,-1.5,z],up:'forward',zoom}
}
const forward=kiboAxis(-1),port=modules.kibo.length*.5
export const windows={
  dome:{room:'cupola',name:'Cupola · Panorama',eye:[0,0,-.602],aim:[0,0,.51],up:'ceiling',zoom:.81},
  cargo:{room:'cupola',name:'Cupola · Cygnus',eye:[-.386,.028,.018],aim:[-1.386,.012,.897],up:'back',zoom:1.212},
  limb:{room:'cupola',name:'Cupola · Horizon',eye:[.13,0,.141],aim:[1,0,.424],up:'back',zoom:1.84},
  nadir:{room:'cupola',name:'Cupola · Nadir',eye:[0,0,.192],aim:[0,0,.86],up:'ceiling',zoom:1.24},
  worf:deck('destiny','Destiny · WORF',-.844,2.33),
  lab:{room:'kibo',name:'Kibo · Porch',
    eye:[forward,kiboGlass.height+.162,port-.413],aim:[forward,kiboGlass.height-.013,port+.16],up:'ceiling',zoom:2.18},
  aft:{room:'cupola',name:'Cupola · Aft',eye:[-.065,-.113,.117],aim:[-.5,-.866,.465],up:'back',zoom:1.64},
  service:deck('zvezda','Zvezda · Earth',-.959,2.53),
  orbital:{room:'nauka',name:'Nauka · Horizon',eye:[0,-.213,5.017],aim:[0,-1.113,5.363],up:'back',zoom:2.39},
  hatch:{room:'poisk',name:'Poisk · Truss',eye:[.723,.007,poiskHatchZ+.107],aim:[1.235,.003,poiskHatchZ-.012],up:'forward',zoom:3.2},
} satisfies Record<string,Viewpoint>

export type WindowId=keyof typeof windows
export const windowIds:WindowId[]=['dome','limb','nadir','aft','cargo','worf','lab','service','orbital','hatch']
