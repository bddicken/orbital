import {Group,MathUtils,type Object3D} from 'three'
import {radians} from './angles'

export const serviceAxes={
  Zvezda:[-27.655,-4.139],
  Nauka:[-23.67,-13.16],
  Zarya:[-15.05,-4.16],
} as const
export type ServiceWing=keyof typeof serviceAxes
export type ServiceTarget=`${ServiceWing}-${'port'|'starboard'}`
export const serviceModules=Object.keys(serviceAxes) as ServiceWing[]
export const serviceTargets=serviceModules.flatMap(name=>[`${name}-port`,`${name}-starboard`] as ServiceTarget[])
export const isServiceTarget=(key:string):key is ServiceTarget=>serviceTargets.includes(key as ServiceTarget)

// In daylight the SM can follow the projection of the Sun in 22.5°
// increments. Blend across a short fraction of each step for a finite
// slew even when the user samples the orbit backwards or out of order.
// The transition duration and MLM single-axis tracking are estimates.
export function steppedBearing(angle:number){
  const increment=22.5*radians
  const phase=angle/increment,step=Math.floor(phase)
  return (step+MathUtils.smoothstep(phase-step,.375,.625))*increment
}
export class ServiceArrays {
  readonly wings=new Map<ServiceWing,Group>()
  constructor(private readonly station:Group){}
  install(source:Group,prepare:(o:Object3D)=>void){
    for(const name of serviceModules){
      const [x,y]=serviceAxes[name]
      const pair=new Group()
      pair.name=name+' panels'
      pair.position.set(x,y,0)
      const wing=source.children.find(o=>o.userData.part===name)!
      for(const side of [1,-1]){
        const frame=new Group()
        frame.userData.service=name
        frame.userData.side=side
        if(side<0){
          frame.rotation.y=Math.PI
          if(name==='Nauka')frame.position.z=-.037
        }
        frame.add(wing.clone())
        frame.traverse(prepare)
        pair.add(frame)
      }
      // The FGB wings remain folded clear of the two TRRJs.
      if(name==='Zarya')pair.rotation.z=-67.38*radians
      this.station.add(pair)
      this.wings.set(name,pair)
    }
  }
  point(alpha:number){
    let travel=0
    this.wings.forEach((pair,name)=>{
      if(name==='Zarya')return
      const a=name==='Zvezda'?steppedBearing(alpha):alpha
      travel=Math.max(travel,Math.abs(a-pair.rotation.z))
      pair.rotation.z=a
    })
    return travel
  }
}
