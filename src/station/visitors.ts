import type {XYZ} from './layout'

// Static manifest from NASA's station configuration diagram for this date.
// Port centres are measured on the JSC IGOAL mesh in the scene's LVLH axes.
export const configurationDate='21 Dec 2026'
export const visiting=[
  {id:'dragon',name:'Crew-13 Dragon',port:'Harmony zenith',origin:[11.669,.174,0],axis:[0,1,0],vertical:[1,0,0],tilt:0},
  {id:'cygnus',name:'Cygnus NG-25',port:'Unity nadir',origin:[-4.447,-6.878,0],axis:[0,-1,0],vertical:[0,0,-1],tilt:0},
  {id:'progress95',name:'Progress 95',port:'Zvezda aft',origin:[-35.676,-4.139,0],axis:[-1,0,0],vertical:[0,1,0],tilt:-.64},
  {id:'progress96',name:'Progress 96',port:'Poisk zenith',origin:[-23.689,1.032,0],axis:[0,1,0],vertical:[-1,0,0],tilt:1.17},
  {id:'progress97',name:'Progress 97',port:'Rassvet nadir',origin:[-11.135,-11.243,0],axis:[0,-1,0],vertical:[1,0,0],tilt:-1.14},
  {id:'soyuz',name:'Soyuz MS-29',port:'Prichal nadir',origin:[-23.689,-21.833,-.019],axis:[0,-1,0],vertical:[1,0,0],tilt:-.96},
] satisfies {id:string;name:string;port:string;origin:XYZ;axis:XYZ;vertical:XYZ;tilt:number}[]

export type Ship=typeof visiting[number]

export function offsetForShip(ship:Ship,solarX:number):XYZ{
  const face=solarX<0?-1:1
  switch(ship.id){
    case 'dragon':return [face>0?11:-4,4,face>0?8:-13]
    case 'cygnus':return [face*9,-8,-14]
    case 'progress95':return [-4,4,16]
    case 'progress96':return [face*14,5,6]
    case 'progress97':return [face*14,-5,4]
    default:return [face*15,-3,4]
  }
}
