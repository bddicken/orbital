import {MathUtils,Vector3} from 'three'
import {modules} from '../station/layout'
import type {WindowFields} from '../station/daylight'

// Local exposure compensation, in addition to the station's light level.
// Use time experienced by the viewer, even if the orbit is fast-forwarded
// or paused. A monitor or a small patch of sun should never set the
// exposure of the whole frame.
export class CabinResponse {
  readonly shadows={value:.42}
  private offset=new Vector3()
  update(position:Vector3,daylight:WindowFields,level:number,elapsed:number,reset:boolean){
    const dome=1-MathUtils.smoothstep(position.distanceToSquared(modules.cupola.center),.36,4.31)
    let sky=0
    for(const window of daylight.openings){
      const r2=this.offset.subVectors(position,window.at).lengthSq()
      if(r2>12.25)continue
      // A closed pane should not borrow the light from an open one
      // across the cabin when the observer leans up against its shade.
      sky+=window.sky.y*window.area/(1+1.3*r2)
    }
    const ambient=.77*level*(1-.81*dome)+sky*1.53
    const target=.36+1.91/(1+5.7*ambient)
    const time=target<this.shadows.value?184:786
    this.shadows.value+=(target-this.shadows.value)*(reset?1:1-Math.exp(-elapsed/time))
  }
}

// Lift the short toe of the ACES curve while the eye adapts. Shift
// the deepest tones toward rod vision using Ward Larson et al., 1997,
// eq. 13. Use the same response on the direct and composited paths.
export const cabinTone=`
  {
  #ifdef TONE_MAPPING
    vec3 cabinSensorRGB=max(gl_FragColor.rgb,vec3(0.));
  #endif
  #include <tonemapping_fragment>
  #ifdef TONE_MAPPING
    if(uCabinShadows>0.){
      float y=dot(cabinSensorRGB,vec3(.213,.715,.072));
      float adapted=smoothstep(.58,2.27,uCabinShadows);
      // Approximate rod luminance from CIE XYZ, scaled to keep D65
      // neutral. Clamp the fit outside the range of reflective colours.
      float x=dot(cabinSensorRGB,vec3(.41246,.35758,.18044));
      float z=dot(cabinSensorRGB,vec3(.01933,.11919,.95030));
      float rod=clamp(.389*(1.33*(y+z)/max(.000001,x)-.35),.3,1.85);
      float share=0.54*adapted/(1.+128.*y);
      vec3 dim=vec3(0.93,1.01,1.124)*rod;
      vec3 signal=mix(mix(vec3(y),cabinSensorRGB,.85),y*dim,share);
      float toe=1./(1.+mix(40.,35.,adapted)*y);
      float slope=uCabinShadows*toe*toe*(1.+0.835*adapted)*(1.-smoothstep(.046,.193,y));
      float yOut=dot(gl_FragColor.rgb,vec3(.213,.715,.072));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,yOut*dim,share)+signal*slope;
    }
  #endif
  }
`
