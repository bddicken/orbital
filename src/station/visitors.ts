import type {XYZ} from './layout'

// Static manifest from NASA's station configuration diagram for this date.
// Port centres are measured on the JSC IGOAL mesh in the scene's LVLH axes.
export const configurationDate='21 Dec 2026'
export const visiting=[
  {id:'dragon',name:'Crew-13 Dragon',port:'Harmony zenith',origin:[11.669,.174,0],axis:[0,1,0],vertical:[1,0,0],tilt:0},
  // The UltraFlex booms span port to starboard below Unity. The nearer
  // fan lines up with the Cupola in ISS074-E-0609033.
  {id:'cygnus',name:'Cygnus NG-25',port:'Unity nadir',origin:[-4.447,-6.878,0],axis:[0,-1,0],vertical:[1,0,0],tilt:0},
  {id:'progress95',name:'Progress 95',port:'Zvezda aft',origin:[-35.676,-4.139,0],axis:[-1,0,0],vertical:[0,1,0],tilt:-.64},
  {id:'progress96',name:'Progress 96',port:'Poisk zenith',origin:[-23.689,1.032,0],axis:[0,1,0],vertical:[-1,0,0],tilt:1.17},
  {id:'progress97',name:'Progress 97',port:'Rassvet nadir',origin:[-11.135,-11.243,0],axis:[0,-1,0],vertical:[1,0,0],tilt:-1.14},
  {id:'soyuz',name:'Soyuz MS-29',port:'Prichal nadir',origin:[-23.689,-21.833,-.019],axis:[0,-1,0],vertical:[1,0,0],tilt:-.96},
] satisfies {id:string;name:string;port:string;origin:XYZ;axis:XYZ;vertical:XYZ;tilt:number}[]

export type Ship=typeof visiting[number]

export const shipCenter=(ship:Ship)=>ship.id==='cygnus'?4.05:3.56

export function offsetForShip(ship:Ship,solarX:number):XYZ{
  const face=solarX<0?-1:1
  switch(ship.id){
    // Keep the open cap in profile on the crew side. Across the trunk,
    // look past the laboratory and down the solar-cell blanket.
    case 'dragon':return face>0?[8.25,3.28,-10.56]:[-11.55,2.6,-5.47]
    // From aft, the Progress arrays at Rassvet cross this sightline.
    case 'cygnus':return [9.43,-12.41,-5.5]
    case 'progress95':return [-5,14,4]
    // Look down past Poisk or up past Rassvet so the tilted leaves
    // stay broadside and clear of the other ships, even in portrait.
    case 'progress96':return face>0?[6.3,11.3,-5.3]:[-8.6,10.4,-3.8]
    case 'progress97':return face>0?[7,-11.3,-4.4]:[-10.9,-8.2,3.1]
    // On Soyuz at Prichal, keep the hinges against the Earth or open sky.
    default:return face>0?[12.3,5.7,-3.5]:[-11.6,-2.9,-7.3]
  }
}
