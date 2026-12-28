import type {Mesh} from 'three'
import {openingLight} from './compartment-light'

// Unloaded drive check. Lengths are in metres, with a speed readout in
// mph as on T2. Ten seconds includes both run-up and the roll to rest.
export const slatPitch=.0656
export const minimumSpeed=1.5
export const beltSpeed=minimumSpeed*.44704
const acceleration=1.3,coast=1.8
export const checkSeconds=10

// Integrate the trapezoidal speed profile directly. A pause in rendering,
// speeding up the orbit or looking away from the screen cannot change
// how far the belt has moved.
export class TreadmillDrive{
  // Unwrap the measured pitches for the surface shader so the scuffs
  // continue with the belt as the repeating geometry wraps.
  readonly scroll={value:0}
  private light?:ReturnType<typeof openingLight>
  private belt?:Mesh
  private origin=0
  private scale=1
  private prior=0
  private start?:number
  private release=0
  elapsed=0
  distance=0
  fraction=0
  active=false
  get coasting(){return this.active&&this.elapsed>=this.release}
  get offset(){
    const travel=this.prior+this.distance
    return travel%slatPitch
  }
  mount(mesh?:Mesh){
    this.light=mesh&&openingLight(mesh)
    this.belt=mesh
    if(!mesh)return
    // The glTF parent decodes the room's normalized vertex coordinates.
    this.origin=mesh.position.y
    this.scale=mesh.parent?.scale.y??1
    this.pose()
  }
  private pose(){
    if(!this.belt)return
    this.light?.(this.offset/slatPitch)
    this.belt.position.y=this.origin+this.offset/this.scale
    this.belt.updateMatrix()
  }
  toggle(){
    if(this.active){
      this.release=Math.min(this.release,this.elapsed)
      return
    }
    this.prior+=this.distance
    this.distance=this.elapsed=this.fraction=0
    this.start=undefined
    this.release=checkSeconds-coast
    this.active=true
  }
  advance(now:number){
    if(!this.active)return
    this.start??=now
    const ramp=Math.min(acceleration,this.release)
    const peak=ramp/acceleration
    const end=this.release+coast*peak
    this.elapsed=Math.min(end,Math.max(this.elapsed,(now-this.start)*.001))
    const up=Math.min(this.elapsed,ramp)
    const steady=Math.max(0,Math.min(this.elapsed,this.release)-ramp)
    const down=Math.max(0,this.elapsed-this.release)
    this.active=this.elapsed<end
    this.fraction=this.active?up/acceleration-down/coast:0
    this.distance=beltSpeed*(.5*up*up/acceleration+steady+down*(peak-.5*down/coast))
    this.scroll.value=this.prior+this.distance-this.offset
    this.pose()
  }
}
