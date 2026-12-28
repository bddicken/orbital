import {Color,Quaternion,Vector3,type Mesh,type Raycaster,type WebGLRenderer} from 'three'
import type {Hull} from '../flight/collision'
import type {FeedTarget} from '../render/feed-target'

export interface Exposure {
  target:FeedTarget
  when:number
  start:number
}

// Measured from the centre of the back LCD, in the camera's local axes.
// The button is on the forward slope of the right grip, behind its rim
// when seen from the rear. Leave the LCD itself available for zoom.
export function placeRelease(button:Mesh,screen:Mesh){
  button.position.set(.073,.051,-.06796).applyQuaternion(screen.quaternion).add(screen.position)
  button.visible=false
}
const point=new Vector3(),offset=new Vector3()
export function releaseHit(button:Mesh,{ray}:Raycaster,hull?:Hull){
  button.getWorldPosition(point)
  const distance=offset.subVectors(point,ray.origin).dot(ray.direction)
  if(distance<=.092||distance>1.18||ray.distanceSqToPoint(point)>.034**2)return false
  return !hull?.raycast(ray.origin,ray.direction,distance-.092)
}

// Read only after an explicit save. Both backends deliver RGBA rows
// bottom first. The saved picture contains no LCD text or cabin glass.
export async function develop(renderer:WebGLRenderer,{target}:Exposure){
  const {width,height}=target
  const pixels=new Uint8Array(width*height*4)
  await renderer.readRenderTargetPixelsAsync(target,0,0,width,height,pixels)
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx)throw Error('Image unavailable')
  const image=ctx.createImageData(width,height)
  // Camera targets store linear samples. PNG and the browser's canvas
  // expect sRGB, independently of the cabin dimmer and the LCD mask.
  const color=new Color()
  const curve=Uint8ClampedArray.from({length:256},(_,i)=>255*color.setScalar(i/255).convertLinearToSRGB().r)
  const stride=4*width
  for(let y=0;y<height;y++){
    const first=(height-1-y)*stride
    for(let i=first,j=y*stride;i<first+stride;i+=4,j+=4){
      image.data[j]=curve[pixels[i]]
      image.data[j+1]=curve[pixels[i+1]]
      image.data[j+2]=curve[pixels[i+2]]
      image.data[j+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  return canvas
}

// Leave the pilot close enough for both the grip and the live display.
// The camera is tilted relative to the deck, so use its own up axis.
export function shootingPosition(screen:Mesh,aspect:number){
  const attitude=screen.getWorldQuaternion(new Quaternion())
  const eye=new Vector3(.012,.012,.285).applyQuaternion(attitude).add(screen.getWorldPosition(new Vector3()))
  return {eye,attitude,zoom:Math.min(2.65,Math.max(1.28,3.15*aspect))}
}
