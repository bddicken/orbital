import {Matrix4,Vector4,type Box3,type Object3D,type PerspectiveCamera} from 'three'
import type {Profile} from '../flight/profile'
import {CrewRegion} from './crew-region'

export interface PropPart {frame:Object3D;box:Box3}

// While the camera rests, track motion against the last displayed poses.
// A moving prop and a person share a draw. Include both even if one moved
// less than a pixel, so neither can be cut in half at the scissor edge.
export class CabinRegion {
  private crew=new CrewRegion()
  private view=new Matrix4()
  private transform=new Matrix4()
  private corner=new Vector4()
  private shown:number[]=[]
  private current:number[]=[]
  private previous=new Vector4()
  private rect=new Vector4()

  reset(){
    this.crew.reset()
    this.shown.length=0
  }

  // A rectangle updates part of the cabin. Undefined requires a full draw.
  update(actor:Profile|undefined,parts:PropPart[],camera:PerspectiveCamera,now:number,
    w:number,h:number,partial:boolean):Vector4|'unchanged'|undefined{
    const view=this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const {corner,shown,current,previous}=this
    const tolerance=Math.max(.35,Math.min(1,h/1400))
    let changed=!partial,n=0
    let l=w,r=0,b=h,t=0
    for(const {frame,box} of parts){
      if(!frame.visible||box.isEmpty())continue
      this.transform.multiplyMatrices(view,frame.matrixWorld)
      const {min,max}=box
      for(let i=0;i<8;i++){
        corner.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z,1).applyMatrix4(this.transform)
        // A part crossing the near plane needs a fresh full image.
        if(corner.w<=camera.near){this.reset();return}
        const x=w*.5*(1+corner.x/corner.w),y=h*.5*(1+corner.y/corner.w)
        if(!changed&&(Math.abs(x-shown[n])>tolerance||Math.abs(y-shown[n+1])>tolerance))changed=true
        current[n++]=x
        current[n++]=y
        l=Math.min(l,x);r=Math.max(r,x)
        b=Math.min(b,y);t=Math.max(t,y)
      }
    }
    if(!actor)this.crew.reset()
    if(!actor&&!n){this.shown.length=0;return}
    if(n!==shown.length)changed=true
    const body=actor?this.crew.update(actor,camera,now,w,h,partial,changed):'unchanged'
    if(!changed&&body==='unchanged')return 'unchanged'
    current.length=n
    this.shown=current
    this.current=shown
    if(!n)return shown.length?undefined:body

    // Include the wall revealed at the old position. Leave room around
    // the silhouette for antialiasing.
    const left=Math.max(0,Math.floor(Math.min(l,previous.x))-4)
    const bottom=Math.max(0,Math.floor(Math.min(b,previous.y))-4)
    const right=Math.min(w,Math.ceil(Math.max(r,previous.z))+4)
    const top=Math.min(h,Math.ceil(Math.max(t,previous.w))+4)
    previous.set(l,b,r,t)
    if(!partial||!shown.length||!body||right<=left||top<=bottom)return
    if(body==='unchanged')return this.rect.set(left,bottom,right-left,top-bottom)
    const x=Math.min(left,body.x),y=Math.min(bottom,body.y)
    return this.rect.set(x,y,Math.max(right,body.x+body.z)-x,Math.max(top,body.y+body.w)-y)
  }
}
