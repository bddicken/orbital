import {Vector4,type PerspectiveCamera} from 'three'
import type {Profile} from '../flight/profile'

// Project the same body capsules used by the collision and shadow passes.
// A stationary camera can keep the rest of its resolved HDR colour and depth.
export class CrewRegion {
  private previous=new Vector4()
  private rect=new Vector4()
  private pose=new Float32Array(24*8)
  private shown=new Float32Array(24*8)
  private actor?:Profile
  private last=0

  reset(){this.actor=undefined}

  update(actor:Profile,camera:PerspectiveCamera,now:number,w:number,h:number,partial:boolean,force=false){
    const pose=this.pose,old=this.shown,p=camera.projectionMatrix.elements
    const count=actor.pack(camera.matrixWorldInverse,pose)
    const reuse=partial&&actor===this.actor
    let l=1,r=-1,b=1,t=-1
    // Periodic updates cover blinking and other small movements that
    // are not part of the collision shape.
    let changed=force||!reuse||now-this.last>=240
    for(let n=0;n<count;n++){
      const i=n*8
      // Include hair, garments and fingers beyond the collision surface.
      const radius=pose[i+3]+.105
      for(let j=0;j<2;j++){
        const x=pose[i]+j*pose[i+4],y=pose[i+1]+j*pose[i+5],d=-pose[i+2]-j*pose[i+6]
        if(d<=radius+camera.near){this.reset();return}
        if(!changed){
          const dx=x-old[i]-j*old[i+4],dy=y-old[i+1]-j*old[i+5],dz=d+old[i+2]+j*old[i+6]
          // Compare to the last image, allowing roughly two pixels of
          // motion at 720p before refreshing a distant operator.
          changed=(dx*dx+dy*dy+dz*dz)*p[5]**2>(d*.006)**2
        }
        l=Math.min(l,p[0]*(x-radius)/(x<radius?d-radius:d+radius))
        r=Math.max(r,p[0]*(x+radius)/(x> -radius?d-radius:d+radius))
        b=Math.min(b,p[5]*(y-radius)/(y<radius?d-radius:d+radius))
        t=Math.max(t,p[5]*(y+radius)/(y> -radius?d-radius:d+radius))
      }
    }
    if(!changed)return 'unchanged'
    this.last=now
    this.actor=actor
    old.set(pose)
    // Cover both poses, including the wall revealed by a moving limb.
    const prev=this.previous
    const left=Math.max(0,Math.floor((1+Math.min(l,prev.x))*w*.5)-4)
    const bottom=Math.max(0,Math.floor((1+Math.min(b,prev.y))*h*.5)-4)
    const right=Math.min(w,Math.ceil((1+Math.max(r,prev.z))*w*.5)+4)
    const top=Math.min(h,Math.ceil((1+Math.max(t,prev.w))*h*.5)+4)
    prev.set(l,b,r,t)
    if(reuse&&right>left&&top>bottom)return this.rect.set(left,bottom,right-left,top-bottom)
  }
}
