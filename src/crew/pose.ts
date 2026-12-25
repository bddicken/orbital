import {Euler, MathUtils, Quaternion, Vector3} from 'three'

const {clamp,lerp,smoothstep}=MathUtils
const turn=new Euler()
const rotate=(q:Quaternion,x:number,y=0,z=0)=>q.setFromEuler(turn.set(x,y,z,'YXZ'))

export class ArmPose {
  readonly clavicle=new Quaternion()
  // Wrist relative to the upper arm socket, expressed in the chest frame.
  readonly reach=new Vector3()
  readonly pole=new Vector3()
  twist=0
  wrist=0
  curl=.19
  point=0
}

export class LegPose {
  readonly thigh=new Quaternion()
  readonly knee=new Quaternion()
  readonly foot=new Quaternion()
}

export interface FlightPosture {
  /** Angle from upright towards head-first flight, in radians. */
  slope:number
  /** Fraction of a full tuck while passing through a hatch. */
  narrow:number
  /** Fraction of normal translation speed. */
  speed:number
  /** Body pitch and yaw lag behind the pilot's line of sight. */
  pitch:number
  yaw:number
  bank:number
  /** Forward view in the camera frame, independent of the eye saccades. */
  lookX:number
  lookY:number
}

export function resting():FlightPosture{
  return {slope:.7,narrow:0,speed:0,pitch:0,yaw:0,bank:0,lookX:0,lookY:0}
}

export class CrewPose {
  pelvis=new Quaternion()
  spine=new Quaternion()
  chest=new Quaternion()
  neck=new Quaternion()
  head=new Quaternion()
  gaze=new Quaternion()
  eyesClosed=0
  sightDistance=2.2
  smile=0
  breath=0
  seal=0
  lift=0
  focus=0
  arms=[new ArmPose(),new ArmPose()]
  legs=[new LegPose(),new LegPose()]

  face(t:number,x=0,y=0){
    const time=t%12.73
    const close=(at:number)=>smoothstep(time,at,at+.056)*(1-smoothstep(time,at+.073,at+.193))
    this.eyesClosed=close(2.39)+close(5.85)+close(6.187)+close(11.33)
    const aside=smoothstep(time,1.72,1.807)*(1-smoothstep(time,2.39,2.52))
      -smoothstep(time,8.171,8.228)*(1-smoothstep(time,9.85,9.927))
    // Overlapping, unequal periods avoid synchronising the mouth and
    // eyelids to the same repeated sequence of movements.
    const exhale=smoothstep(Math.sin(1.24*t-.61)+.20*Math.sin(2.48*t),-.13,.86)
    const study=smoothstep(Math.sin(t*.754+.26)+.21*Math.cos(t*1.81),.38,1.1)
    this.breath=exhale*(.027+.007*Math.sin(t*.23))
    this.seal=(1-exhale)*(.11+.046*study)
    this.smile=.137*smoothstep(Math.sin(.471*t)+.24*Math.sin(1.14*t),.37,1.17)
    this.focus=.105*study+.047*this.eyesClosed
    this.lift=.123*Math.abs(aside)+.049*this.smile/.137
    rotate(this.gaze,.053+y+Math.sin(1.62*t)*.023+aside*.042,
      x+aside*.147+.032*Math.sin(2.93*t))
  }

  float(t:number,{slope,narrow,speed,pitch,yaw,bank,lookX,lookY}:FlightPosture){
    const still=1-speed,open=1-narrow
    const breathing=Math.sin(1.24*t)+.26*Math.sin(2.48*t)
    const rhythm=Math.sin(t*.814)
    const bend=open*(.062+.025*still+.014*breathing)
    // Slight thoracic flexion and spinal counter-rotation. Head extension
    // peaks before the shoulders and hips line up with the hatch.
    rotate(this.pelvis,slope-bend,yaw*.18,-bank*.3+open*.056*Math.sin(t*.696))
    rotate(this.spine,bend*.61,.057*open*rhythm+yaw*.22,bank*.53+.018*rhythm)
    rotate(this.chest,bend*.39+.009*breathing,-.103*open*rhythm+yaw*.26,bank*.56+.034*open*Math.sin(.553*t))
    const lift=-Math.min(1.074,slope*.875)+pitch
    const neckTurn=clamp(-yaw*.66+lookX,-.77,.77)
    rotate(this.neck,lift*.51+lookY*.34,neckTurn*.36,-bank*.14)
    rotate(this.head,lift*.49+lookY*.66+.017*breathing,
      neckTurn*.64+open*Math.sin(t*.657)*.052,-bank*.12+.026*open*Math.sin(t*.577))
    this.face(t,lookX*.19,lookY*.22-Math.max(0,slope+lift)*.45)
    for(let i=0;i<2;i++){
      const s=i?-1:1
      const arm=this.arms[i]
      const leg=this.legs[i]
      const wave=Math.sin(t*(i?.878:.803)+s*1.74)
      const idle=Math.sin(t*.67+s*2.16)
      const lead=s*Math.sin(.513*t+.756)
      const forwards=clamp(.042+.611*speed+.635*narrow+.147*lead+.077*idle,0,1)
      const stretch=(1-.632*narrow)*(.129*idle+.094*wave+.124*s)
      // The shoulder girdle lifts first. Arms settle near the rib cage at
      // rest, come forward as the flyer accelerates, then align by the head.
      const elevation=lerp(.231*slope-.567,slope-.213,forwards)+stretch*.88
      const reach=lerp(.348,.486,forwards)+(1-.5*narrow)*(.028*wave+.024*lead)
      rotate(arm.clavicle,0,-s*(.085+forwards*.108),s*(.042+.332*forwards+.02*idle))
      arm.reach.set(s*(open*(-.045+.048*wave+.071*speed)+narrow*(.016+.038*lead)),
        reach*Math.sin(elevation),reach*Math.cos(elevation))
      arm.pole.set(s*(.88+.261*wave),-.89*Math.cos(elevation),.79*Math.sin(elevation)-.188)
      arm.twist=s*(.227-.515*forwards+.305*idle)
      arm.wrist=-.083+.118*wave+.075*s
      arm.curl=.268+.153*still+.087*idle-.093*forwards
      arm.point=0

      // Relaxed hip and knee flexion, one leg trailing the other. The
      // shoulders and feet have independent periods rather than a walk cycle.
      // Reference angles in NASA's neutral body posture study are
      // approximately 126 degrees at the hip and 133 at the knee.
      const tuck=open*(.712-.418*speed+.213*s+.083*Math.sin(t*.552+s))
      const scissors=-.092+.103*open+open*(.023+.052*idle)+narrow*.017*wave
      rotate(leg.thigh,-tuck-.095,s*(.021+open*.149),s*scissors)
      rotate(leg.knee,.206+.931*tuck+.103*wave*open+narrow*.043*lead)
      rotate(leg.foot,.326+.293*speed+.509*narrow+.094*idle,s*(.064+.08*wave),s*.058)
    }
    return this
  }
}

