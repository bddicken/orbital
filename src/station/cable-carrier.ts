import {
  BoxGeometry,Color,CylinderGeometry,DynamicDrawUsage,Float32BufferAttribute,InstancedMesh,
  Matrix4,MeshStandardMaterial,Vector3,type BufferGeometry,type Group,
} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {XYZ} from './layout'
import type {Mechanism} from './mechanisms'

export interface Carrier{
  fixed:XYZ
  moving:XYZ
  lead:number
}

const v=new Vector3(),pose=new Matrix4()
const direction=new Vector3(),across=new Vector3(),a=new Vector3(),b=new Vector3()

// A U-bend with a fixed bend radius, two parallel runs and constant
// chain length. When a tray advances by s, the bend advances by s/2.
export class ChainPath{
  readonly length:number
  readonly radius:number
  readonly steps:number
  readonly pitch:number
  readonly up=new Vector3()
  private origin:Vector3
  private forward:Vector3
  private inward:Vector3
  private travel:number
  private lead:number
  private start:number
  constructor({fixed,moving,lead}:Carrier,slide:Vector3){
    this.origin=new Vector3(...fixed)
    this.travel=slide.length()
    this.forward=slide.clone().normalize()
    this.inward=new Vector3(...moving).sub(this.origin)
    const along=this.inward.dot(this.forward)
    this.start=along
    this.inward.addScaledVector(this.forward,-along)
    this.radius=this.inward.length()*.5
    this.inward.normalize()
    this.up.crossVectors(this.forward,this.inward)
    this.lead=lead
    this.length=2*lead+Math.PI*this.radius-along
    this.steps=Math.round(this.length/.018)
    this.pitch=this.length/this.steps
    if(lead<0||this.radius<.023||this.travel*.5+along>lead+1e-5)throw Error('Invalid cable carrier travel')
  }
  point(s:number,fraction:number,target:Vector3,tangent?:Vector3){
    const straight=this.lead+.5*this.travel*fraction
    target.copy(this.origin)
    tangent?.copy(this.forward)
    if(s<straight)return target.addScaledVector(this.forward,s)
    const d=s-straight,arc=this.radius*Math.PI
    if(d>=arc){
      tangent?.negate()
      return target.addScaledVector(this.forward,straight-(d-arc)).addScaledVector(this.inward,2*this.radius)
    }
    const theta=d/this.radius
    tangent?.multiplyScalar(Math.cos(theta)).addScaledVector(this.inward,Math.sin(theta))
    return target.addScaledVector(this.forward,straight+Math.sin(theta)*this.radius)
      .addScaledVector(this.inward,(1-Math.cos(theta))*this.radius)
  }
  // Test a proposed stroke against the two straight runs and the arc
  // without moving any vertices or involving the collision tree.
  distance(point:Vector3,fraction:number){
    const straight=this.lead+.5*this.travel*fraction,r=this.radius
    v.subVectors(point,this.origin)
    const x=v.dot(this.forward),y=v.dot(this.inward),z=v.dot(this.up)
    const gap=x>=straight?Math.hypot(x-straight,y-r)-r:
      Math.min(Math.hypot(Math.min(x,0),y),Math.hypot(Math.min(x-this.start-this.travel*fraction,0),y-2*r))
    return Math.hypot(gap,z)
  }
}

function link(length:number){
  const pieces:BufferGeometry[]=[]
  const color=new Color()
  function add(shape:BufferGeometry,shade:number){
    const points=shape.getAttribute('position').count
    const data=new Float32Array(points*3)
    color.set(shade)
    for(let i=0;i<points;i++)color.toArray(data,i*3)
    shape.setAttribute('color',new Float32BufferAttribute(data,3))
    pieces.push(shape)
  }
  for(const s of [-1,1]){
    add(new BoxGeometry(.013,.0036,length*.934).translate(0,s*.0081,0),0x202023)
    add(new BoxGeometry(.0026,.016,length*.833).translate(.0059*s,0,0),0x202328)
  }
  add(new CylinderGeometry(.0068,.0068,.02,10).translate(0,0,-length*.5),0x16191e)
  add(new CylinderGeometry(.0032,.0032,.0208,9).translate(0,0,-length*.5),0x616467)
  add(new BoxGeometry(.009,.012,length),0x111417)
  return mergeGeometries(pieces)
}

export function cableCarrier(parent:Group,part:Mechanism,info:Carrier,cover?:Mechanism){
  const path=new ChainPath(info,part.shift)
  const chain=new InstancedMesh(link(path.pitch),new MeshStandardMaterial({
    vertexColors:true,roughness:.61,metalness:.285,
  }),path.steps)
  chain.name=part.motion.name+' cable carrier'
  chain.instanceMatrix.setUsage(DynamicDrawUsage)
  parent.add(chain)
  part.onLight(fraction=>{
    path.point(0,fraction,a)
    for(let i=0;i<path.steps;i++){
      path.point((i+1)*path.pitch,fraction,b)
      direction.subVectors(b,a).normalize()
      across.crossVectors(path.up,direction)
      pose.makeBasis(across,path.up,direction)
      pose.setPosition(v.lerpVectors(a,b,.5))
      chain.setMatrixAt(i,pose)
      a.copy(b)
    }
    chain.instanceMatrix.needsUpdate=true
    chain.computeBoundingSphere()
  })
  cover?.onLight(t=>{chain.visible=t>0})
  return chain
}
