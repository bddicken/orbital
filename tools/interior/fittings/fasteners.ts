import {CircleGeometry,CylinderGeometry,Matrix4} from 'three'
import type {Build,Paint} from '../mesh'
import {metal as m} from './mechanical'

// Long rows of fasteners. Their backs and the sides of their recesses are
// never seen, so they are left out: a third of the triangles of screw().
const wall=new CylinderGeometry(1,1,1,7,1,true).rotateX(Math.PI/2),disc=new Map<number,CircleGeometry>()
function flat(sides:number){
  if(!disc.has(sides))disc.set(sides,new CircleGeometry(1,sides))
  return disc.get(sides)!
}
export function rivet(b:Build,x:number,y:number,z:number,r=.0045,dark=false){
  const tint=dark?m.gun:m.nickel
  b.piece(wall,new Matrix4().makeScale(r,r,.0029).setPosition(x,y,z+.001),tint,'metal')
  b.piece(flat(7),new Matrix4().makeScale(r,r,1).setPosition(x,y,z+.00245),tint,'metal')
  b.piece(flat(5),new Matrix4().makeScale(r*.413,r*.413,1).setPosition(x,y,z+.00305),dark?m.black:m.iron,'metal')
}
/** A round recess or inlay lying on a surface. */
export function dot(b:Build,x:number,y:number,z:number,r:number,tint:Paint,sides=12){
  b.piece(flat(sides),new Matrix4().makeScale(r,r,1).setPosition(x,y,z),tint,'metal')
}
