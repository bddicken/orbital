import {Vector3,type Object3D} from 'three'
import {pvrPitch,pvrTilt,perforation} from '../station/pvr'
import {repairCenter} from '../station/mast-layout'
import {isServiceTarget,type ServiceTarget,type ServiceWing} from '../station/service-arrays'
import {isWing,isRadiator,type Joint} from '../station/angles'
import type {ArrayDrive} from '../station/arrays'
import type {Radiators} from '../station/thermal'
import type {Hull} from './collision'
import {Site} from './site'

export type Equipment=Joint|ServiceTarget|'panel7'|'impact'|'repair'
export type Inspection={
  site:Site
  frame:Object3D
  offset:Vector3
  up:Vector3
  aspect:number
  resize?:(aspect:number)=>Inspection|undefined
}

// Look along the hardware from its outer edge. Resolve against the same
// surfaces used by EVA so the approach and the selected point agree,
// even after all twelve rotary joints have changed position.
export function inspectEquipment(
  key:Equipment,hull:Hull,arrays:ArrayDrive,radiators:Radiators,aspect=1.6,
):Inspection|undefined{
  let frame:Object3D
  const target=new Vector3(),offset=new Vector3(),up=new Vector3(),axis=new Vector3()
  let portrait=1/Math.min(1,Math.max(aspect,.56))
  if(isServiceTarget(key)){
    const [name,side]=key.split('-') as [ServiceWing,string]
    const pair=arrays.service.wings.get(name)!
    frame=pair.children.find(o=>o.userData.side===(side==='port'?-1:1))!
    if(name==='Zarya'){
      target.set(.31,0,4.872)
      axis.set(0,.356,.934).normalize()
      offset.set(-2.63,3.24,3.62)
      up.set(-1,0,0)
    }else{
      const long=name==='Zvezda'
      target.set(.442,0,long?8.424:6.821)
      axis.set(0,1,0)
      offset.set(long?-2.21:2.75,long?5.57:4.396,long?8.91:7.72)
      up.set(.038,1,0)
    }
  }else if(key==='repair'){
    frame=arrays.betas.find(b=>b.wing==='4B')!.group
    // The loop on stiffener 3 stays visible from behind the blanket.
    // An oblique view separates the wire pairs from the ribbons below.
    target.set(-repairCenter,-2.879,0)
    axis.set(0,0,-1)
    // The other four fasteners extend 2.58 m toward one edge and
    // 1.74 m toward the other. Keep the long span across a wide
    // monitor and along a phone, with the lower edge clear of the HUD.
    if(aspect>=1){
      offset.set(-.5,.21,-.84).setLength(Math.max(4.78,7.38/aspect))
      up.set(1,.15,0)
    }else{
      offset.set(-.1,-.55,-.83).setLength(Math.max(8.58,3.78/aspect))
      up.set(.06,-1,0)
    }
    portrait=1
  }else if(key==='impact'){
    frame=arrays.coolers.get('P4')!
    const s=Math.sin(pvrTilt),c=Math.cos(pvrTilt)
    // Aim at the internal back wall close to the entrance. A ray
    // through the empty centre would hit a solar wing instead.
    target.set(.0068-s*perforation.y,-2*pvrPitch-c*perforation.y,perforation.x+.023)
    axis.set(-c,s,0)
    up.set(0,0,1)
    offset.set(-.419,.124,.124)
  }else if(key==='panel7'||isRadiator(key)){
    const stem=key==='P1'?'PORT':'STBD'
    const bank=radiators.pivots.find(p=>p.name.startsWith(stem))!
    frame=bank.children[1]
    if(key==='panel7'){
      target.set(-18.86,0,-4.05)
      offset.set(2.75,-3.61,.52)
    }else{
      target.set(-12.03,0,0)
      offset.set(-17.74,-13.2,-7.18)
    }
    up.set(-1,0,0)
    axis.set(0,-1,0)
  }else if(isWing(key)){
    const {group,side}=arrays.betas.find(b=>b.wing===key)!
    const sign=Math.sign(group.position.x)
    frame=group
    target.set(sign*19.98,1.63,0)
    axis.set(0,0,side)
    offset.set(sign*21.51,6.72,side*17.84)
    up.set(sign,.118,0)
  }else{
    const sign=key==='port'?-1:1
    frame=arrays.banks.get(sign===1?'STBD':'PORT')!
    target.set(-sign*.07,0,26.41*sign)
    axis.set(0,1,0)
    offset.set(-sign*2.02,7.46,sign*4.9)
    up.set(0,1,0)
  }
  const point=frame.localToWorld(target)
  axis.transformDirection(frame.matrixWorld)
  const standOff=key==='impact'?.33:isServiceTarget(key)?1.36:key==='port'||key==='starboard'?2.74:4.16
  const eye=point.clone().addScaledVector(axis,standOff)
  const hit=hull.contact(eye,axis.negate(),6.5)
  if(!hit)return
  const dist=offset.length()
  const dir=offset.clone().transformDirection(frame.matrixWorld)
  const left=new Vector3()
  for(const fraction of [1,.84,.7,.55,.4,.26,.17,.115,.075]){
    const d=dist*fraction*portrait
    eye.copy(hit.point).addScaledVector(dir,d)
    if(hull.near(eye,.32))continue
    left.copy(hit.point).addScaledVector(dir,.09)
    if(hull.obstruction(left,eye,.027))continue
    const site=new Site(hit,eye,up.clone().transformDirection(frame.matrixWorld))
    return {site,frame,offset:offset.setLength(d),up,aspect,
      resize:next=>inspectEquipment(key,hull,arrays,radiators,next)}
  }
}
