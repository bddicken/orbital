import {MathUtils,Vector3} from 'three'
import type {OrbitFrame} from './orbit'

export type Location={lat:number;lon:number;height?:number}
export const equator=6378.137
const scale=1/(1-1/298.257223563)
const e2=1-1/(scale*scale)
const {degToRad,radToDeg}=MathUtils

// Earth-fixed positions in km. The normal follows geodetic latitude.
// A zero-height target sits on the same ellipsoid as the globe shader.
export function surfaceNormal({lat,lon}:Location) {
  const a=degToRad(lat),b=degToRad(lon)
  return new Vector3(Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a))
}
export function sitePosition(place:Location) {
  const axis=surfaceNormal(place)
  const n=equator/Math.sqrt(1-e2*axis.z*axis.z)
  const z=axis.z
  axis.multiplyScalar(n+(place.height??0))
  axis.z-=n*e2*z
  return axis
}

const ray=new Vector3(),origin=new Vector3()
export function sightPoint(frame:OrbitFrame,direction:Vector3):Location|undefined{
  ray.copy(direction).applyMatrix3(frame.worldToEarth)
  origin.copy(frame.position)
  origin.z*=scale
  ray.z*=scale
  ray.normalize()
  const toward=-origin.dot(ray)
  if(toward<=0)return
  const disc=toward*toward-origin.lengthSq()+equator*equator
  if(disc<0)return
  const p=origin.addScaledVector(ray,toward-Math.sqrt(disc))
  return {lon:radToDeg(Math.atan2(p.y,p.x)),lat:radToDeg(Math.atan2(p.z*scale,Math.hypot(p.x,p.y)))}
}
