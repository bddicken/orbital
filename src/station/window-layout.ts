import {Color,Vector3} from 'three'
import {deckWindows,modules,poiskHatchZ,type RoomId} from './layout'
import {domeGlass,domeStep,paneNormal,paneVertical} from './cupola'
import {poiskGlass} from './poisk'

// Effective solar irradiance in the cabin renderer's compressed range.
export const incidentSun=25.3
export const sunWhite=new Color(1,.954,.882)

// Fraction of the entrance pupil exposed to sky and reflected sunlight.
// The direct beam is masked separately by the moving hardware.
export interface WindowCovers {
  readonly revision:number
  transmission(index:number):number
}

// Room-space position of the outer opening, including its recess. A ray
// from here to an interior surface still has to clear the entire barrel.
export interface Aperture {
  center:Vector3
  outward:Vector3
  up:Vector3
  height:number
  bottom:number
  top:number
  round:boolean
  depth:number
}
const z=new Vector3(0,0,1)
const y=new Vector3(0,1,0)

// NASA lists two 20-inch windows on the JEM port bulkhead. The lip
// stands proud of the stitched wall. The pressure stack extends behind
// the rim into the mounting collar. Depths fitted to ISS019-E-013699.
// IGOAL 219 and 220 locate the cover centres. The pair is 4 mm
// aft of the nominal module axis. Positive local X points aft.
export const kiboGlass={radius:.254,height:.456,recess:.18,lip:.034,seal:.02}
export const kiboAxis=(side:number)=>.004+side*.899

// The flat panes reflect a light field traced from nine points on the
// glass. Focus at the main fixtures, in metres along the inward normal.
// The Cupola has a separate, live capture from inside its dome.
export const portFocus:Partial<Record<RoomId,number>>={destiny:2.6,kibo:4.2,nauka:2.17,zvezda:2.55,poisk:2}
export const portSampling={spacing:.683,concentration:3.25,resolution:256}

function circle(center:Vector3,outward:Vector3,up:Vector3,radius:number,depth:number):Aperture{
  return {center,outward,up,height:2*radius,bottom:2*radius,top:2*radius,round:true,depth}
}
// The bore in the two deep, Earth-facing deck windows cuts off direct
// sun before the grazing angle at which the Sun clears the limb.
export function receivesSun(id:RoomId){
  return id==='cupola'||id==='poisk'||id==='kibo'||id==='nauka'
}
export function windowsOf(id:RoomId):Aperture[]{
  const room=modules[id],deck=deckWindows[id]
  if(deck){
    return [circle(new Vector3(0,-(deck.height??room.radius)-deck.depth,deck.offset),
      y.clone().negate(),z.clone(),deck.radius,deck.depth)]
  }
  if(id==='kibo'){
    const {height,recess,radius,lip}=kiboGlass
    return [-1,1].map(s=>circle(new Vector3(kiboAxis(s),height,room.length*.5+recess),
      z.clone(),y.clone(),radius,recess+lip))
  }
  if(id==='poisk'){
    return [-1,1].map(s=>circle(new Vector3(s*poiskGlass.front,0,poiskHatchZ),
      new Vector3(s,0,0),y.clone(),poiskGlass.radius,poiskGlass.depth))
  }
  if(id==='cupola'){
    const a=domeGlass
    const panes:Aperture[]=[]
    for(let i=0;i<6;i++){
      const outward=paneNormal.clone().applyAxisAngle(z,i*domeStep)
      const up=paneVertical.clone().applyAxisAngle(z,i*domeStep)
      const center=outward.clone().multiplyScalar(a.sideExterior).addScaledVector(up,a.tangent)
      panes.push({center,outward,up,bottom:a.lowerWidth,top:a.upperWidth,
        height:a.sideHeight,round:false,depth:a.sideThickness})
    }
    panes.push(circle(new Vector3(0,0,a.exterior),z.clone(),y.clone(),a.radius,a.thickness))
    return panes
  }
  return []
}

const stationPanes=new Map<RoomId,(Aperture&{right:Vector3})[]>()
// Shared, fixed in station coordinates. Keep the originals in room
// coordinates for the model builder and its light transport solver.
export function stationWindows(id:RoomId){
  let panes=stationPanes.get(id)
  if(!panes){
    const {rotation,transform}=modules[id]
    panes=windowsOf(id).map(p=>{
      p.center.applyMatrix4(transform)
      p.outward.applyQuaternion(rotation)
      p.up.applyQuaternion(rotation)
      return {...p,right:p.up.clone().cross(p.outward)}
    })
    stationPanes.set(id,panes)
  }
  return panes
}
