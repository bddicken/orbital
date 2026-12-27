import {
  BufferAttribute,BufferGeometry,DoubleSide,DynamicDrawUsage,Mesh,MeshDepthMaterial,
  ShapeUtils,Vector2,Vector3,
} from 'three'
import type {Profile} from '../flight/profile'
import type {RoomId} from '../station/layout'
import {cutDepth,openingRadius,questMouth} from '../station/quest'
import {poiskGlass} from '../station/poisk'
import {stationWindows} from '../station/window-layout'

// The interior view streams only the part of the pressure vessel the
// crew can see. Keep the missing hull opaque to sunlight. Project both
// ends of each bore onto a plane in the light's depth pass. Only the
// intersection of those outlines can admit a direct ray. The actual
// seals, shutter leaves and cabin equipment then narrow the beam.
export const sunDistance=142
export const sunMaskLayer=1

function circle(r:number){
  return Array.from({length:48},(_,i)=>{
    const a=2*Math.PI*i/48
    return new Vector2(r*Math.cos(a),r*Math.sin(a))
  })
}
function intersect(src:Vector2[],clip:Vector2[]){
  // Both polygons have positive winding when viewed from the Sun.
  for(let j=0,i=clip.length-1;j<clip.length&&src.length>=3;i=j++){
    const a=clip[i],b=clip[j]
    const dist=(p:Vector2)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
    const result:Vector2[]=[]
    let u=src[src.length-1],f=dist(u)
    for(const v of src){
      const g=dist(v)
      if(f*g<0)result.push(u.clone().lerp(v,f/(f-g)))
      if(g>=0)result.push(v)
      u=v
      f=g
    }
    src=result
  }
  return src
}
function bores(id:RoomId,exit:number){
  if(id==='crewlock'){
    const h=openingRadius-cutDepth
    const shape=intersect(circle(openingRadius),[new Vector2(-1,-1),new Vector2(1,-1),new Vector2(1,h),new Vector2(-1,h)])
    return [{outward:new Vector3(0,-1,0),depth:0,
      front:shape.map(p=>questMouth.clone().add(new Vector3(p.x,0,p.y)))}]
  }
  return stationWindows(id).map(({center,outward,right,up,depth,round,bottom,top,height},index)=>{
    if(index===exit){
      // During a transfer the fixed jamb sets the aperture. The actual
      // leaf, moving window and shade cast in the lamp's depth pass.
      center=center.clone().addScaledVector(outward,1.166-poiskGlass.front)
      depth=.169
      bottom=.98
    }
    const shape=round?circle(bottom/2):[
      new Vector2(-bottom/2,-height/2),new Vector2(bottom/2,-height/2),
      new Vector2(top/2,height/2),new Vector2(-top/2,height/2),
    ]
    const front=shape.map(p=>center.clone().addScaledVector(right,p.x).addScaledVector(up,p.y))
    return {outward,depth,front}
  })
}

const plane=2.35
const z=new Vector3(0,0,1)
const size=3.7
const frame=[new Vector2(-size,-size),new Vector2(size,-size),new Vector2(size,size),new Vector2(-size,size)]
const shapes=new Map<string,ReturnType<typeof bores>>()

export class SunMask extends Mesh<BufferGeometry,MeshDepthMaterial>{
  readonly apertures:{pane:number;outline:Vector2[]}[]=[]
  private shafts:{start:Vector3;end:Vector3;radius:number}[]=[]
  private coords=new BufferAttribute(new Float32Array(256*3),3).setUsage(DynamicDrawUsage)
  private order=new BufferAttribute(new Uint16Array(256*3),1).setUsage(DynamicDrawUsage)
  constructor(){
    // Only the shadow camera sees this mask. Using its actual depth
    // variant here also lets the cabin warm it before the first sunlit turn.
    super(new BufferGeometry(),new MeshDepthMaterial({side:DoubleSide}))
    this.geometry.setAttribute('position',this.coords)
    this.geometry.setIndex(this.order)
    this.geometry.setDrawRange(0,0)
    this.layers.set(sunMaskLayer)
    this.frustumCulled=false
    this.castShadow=true
    this.name='Window bores'
    this.raycast=()=>{}
  }
  reaches(profile:Profile){
    return this.shafts.some(({start,end,radius})=>profile.intersects(start,end,radius))
  }
  align(id:RoomId,origin:Vector3,sun:Vector3,open?:number[],exit=-1){
    const key=exit<0?id:id+exit
    let holes=shapes.get(key)
    if(!holes){
      holes=bores(id,exit)
      shapes.set(key,holes)
    }
    this.position.copy(origin).addScaledVector(sun,plane)
    this.quaternion.setFromUnitVectors(z,sun)
    const inverse=this.quaternion.clone().invert()
    const openings:Vector2[][]=[]
    this.apertures.length=0
    for(let i=0;i<holes.length;i++){
      const {outward,depth,front}=holes[i]
      const toLight=origin.clone().addScaledVector(sun,sunDistance).sub(front[0])
      if(outward.dot(toLight)<=.01)continue
      const project=(offset:number)=>front.map(point=>{
        const p=point.clone().sub(origin).addScaledVector(outward,-offset).applyQuaternion(inverse)
        const scale=(sunDistance-plane)/(sunDistance-p.z)
        return new Vector2(p.x*scale,p.y*scale)
      })
      const outer=project(0)
      const clear=depth?intersect(outer,project(depth)):outer
      if(clear.length>=3&&ShapeUtils.area(clear)>1e-7){
        // The station's shadow is independent of the lids. Keep the full
        // set of bores for it, but only cut open panes in the depth mask.
        if(!open||open[i]>.0001)openings.push(clear)
        this.apertures.push({pane:i,outline:clear})
      }
    }
    // Bound the light behind each clear polygon. Include the divergence
    // to the far edge of the depth pass and clearance around the fitted
    // body. A moving person outside these volumes cannot change the shadow.
    this.shafts.length=0
    for(const line of openings){
      const center=new Vector2()
      for(const p of line)center.add(p)
      center.multiplyScalar(1/line.length)
      let size=0
      for(const p of line)size=Math.max(size,p.distanceTo(center))
      const start=new Vector3(center.x,center.y,0).applyQuaternion(this.quaternion).add(this.position)
      const end=start.clone().sub(origin).addScaledVector(sun,-sunDistance)
        .multiplyScalar(43/(sunDistance-plane)).add(start)
      this.shafts.push({start,end,radius:size*1.32+.085})
    }
    const indices=ShapeUtils.triangulateShape(frame,openings)
    let n=0
    for(const line of [frame,...openings]){
      for(const p of line)this.coords.setXYZ(n++,p.x,p.y,0)
    }
    let k=0
    for(const tri of indices)for(const index of tri)this.order.setX(k++,index)
    this.geometry.setDrawRange(0,k)
    this.coords.needsUpdate=this.order.needsUpdate=true
    return openings.length
  }
}
