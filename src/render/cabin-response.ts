import {MathUtils,Vector3,type Camera} from 'three'
import {modules} from '../station/layout'
import type {WindowFields} from '../station/daylight'

// Local exposure compensation, in addition to the station's light level.
// Use time experienced by the viewer, even if the orbit is fast-forwarded
// or paused. A monitor or a small patch of sun should never set the
// exposure of the whole frame.
export class CabinResponse {
  readonly shadows={value:.42}
  exposure=.78
  private offset=new Vector3()
  private forward=new Vector3()
  update(position:Vector3,daylight:WindowFields,level:number,elapsed:number,reset:boolean,luminance=.21,camera?:Camera){
    const dome=1-MathUtils.smoothstep(position.distanceToSquared(modules.cupola.center),.36,4.31)
    let sky=0
    if(camera)this.forward.setFromMatrixColumn(camera.matrixWorld,2).negate()
    for(const {at,area,light,outward} of daylight.openings){
      if(light.y<=0)continue
      const r2=this.offset.subVectors(at,position).lengthSq()
      if(r2>=12.25)continue
      // Each shutter reveals a different part of Earth. Give a window
      // straight ahead its projected area and retain the softer light
      // reflected into the cabin when turning away from it.
      this.offset.normalize()
      const projected=.28+.72*Math.max(0,this.offset.dot(outward))
      const view=camera?.42+1.1*Math.max(0,this.forward.dot(this.offset)):1
      const nearby=1-MathUtils.smoothstep(r2,6.25,12.25)
      sky+=light.y*area*projected*view*nearby/(1+1.3*r2)
    }
    // The same lamp output looks very different among white lockers and
    // dark fabric. Compensate for part of that difference, preserving the
    // character of each room. The dome is lit chiefly through its windows.
    const room=MathUtils.lerp(MathUtils.clamp(luminance,.09,.32),.21,dome)
    const gain=.78*Math.pow(.21/room,.32)
    const tau=gain<this.exposure?185:575
    this.exposure+=(gain-this.exposure)*(reset?1:1-Math.exp(-elapsed/tau))
    const ambient=.77*level*this.exposure*(1-.81*dome)+sky*1.53
    const target=.36+1.91/(1+5.7*ambient)
    const time=target<this.shadows.value?184:786
    this.shadows.value+=(target-this.shadows.value)*(reset?1:1-Math.exp(-elapsed/time))
  }
}

// When the ceiling lights are on, reduce diffuse fill most in recesses
// and keep the pools of direct light beneath the fixtures. Comparing
// direct-only and full solves puts the typical fill around .13 in the
// lightmaps' irradiance / pi units. The normal and transit draws share
// this curve, including its fade to the night floor.
export const overheadResponse=`
  vec3 overheadLight(vec3 tint,float irradiance){
    float fill=min(1.,.13/(irradiance+.03));
    float key=smoothstep(.34,.95,irradiance);
    return tint*(1.+(.18*key-.39*fill)*smoothstep(.02,.48,tint.g));
  }
`
