import {Quaternion,Vector3,type PerspectiveCamera} from 'three'

type Activity='quiet'|'telemetry'|'instruments'|'animated'|'window'|'crew'|'drift'

// Only pace the expensive draws. The flight clock, controls and collision
// still advance on every animation tick, including the first tick of a turn.
export class CabinRefresh {
  private eye=new Vector3()
  private attitude=new Quaternion()
  private zoom=0
  private clock=-1
  private light=-1
  private exposure=1
  private activeUntil=Infinity
  private turningUntil=0
  private next=0
  private cabinDue=0
  private activity?:Activity
  private windowAim=new Vector3()
  private lastWindow=-Infinity
  private streamAt=0
  resting=false

  // A visible room or fitting finished streaming. Replace the cached
  // image on the next tick without restarting the camera settling period.
  invalidate(){this.activity=undefined}

  wake(){
    this.activeUntil=Infinity
    this.turningUntil=0
    this.resting=false
  }

  // The next tick still samples controls and can wake immediately.
  betweenDraws(now:number){
    return this.resting&&this.activity!==undefined&&now+.5<this.next
  }

  turning(now:number){return now<this.turningUntil}

  // A port can cross the screen in a fraction of a second. Keep the
  // resident terrain during a sweep and request new pages only after
  // the view settles, including straight approaches to the glass.
  stream(now:number,camera:PerspectiveCamera,moving=false){
    const m=camera.matrixWorld.elements,aim=this.windowAim
    if(moving||this.turning(now)||now-this.lastWindow>800||aim.x*m[8]+aim.y*m[9]+aim.z*m[10]<.9995){
      aim.set(m[8],m[9],m[10])
      this.streamAt=now+140
    }
    this.lastWindow=now
    return now>=this.streamAt
  }

  draw(now:number,camera:PerspectiveCamera,clock:number,light:number,moving:boolean,activity:Activity,exposure=1){
    // Compare with the last *presented* pose. Ignore only subpixel settling
    // of the damped camera, so even very slow coasting keeps drawing.
    const angle=1-Math.abs(camera.quaternion.dot(this.attitude))
    if(this.activeUntil!==Infinity&&angle>1e-6)this.turningUntil=now+110
    if(moving||this.activeUntil===Infinity||clock!==this.clock||light!==this.light||exposure!==this.exposure||
        camera.position.distanceToSquared(this.eye)>1e-10||
        angle>1e-11||
        Math.abs(camera.zoom-this.zoom)>1e-5){
      this.activeUntil=now+600
    }
    this.resting=now>=this.activeUntil
    if(this.activity===activity&&this.betweenDraws(now))return 'skip'
    // Keep updating exposure after the camera stops. Telemetry has a
    // one-second clock, live camera feeds change every 575–668 ms.
    const slow=activity==='quiet'||activity==='telemetry'
    const interval=now<this.activeUntil+1600?1000/6:
      !slow||now<this.activeUntil+3400?600:activity==='telemetry'?1000:1800
    this.next=now+(slow||activity==='instruments'?interval:1000/12)
    // Reuse static surfaces between full updates to the room.
    if(this.resting&&(activity==='window'||activity==='crew'||activity==='drift')&&this.activity===activity&&now+.5<this.cabinDue)
      return activity
    this.activity=activity
    this.cabinDue=now+interval
    this.eye.copy(camera.position)
    this.attitude.copy(camera.quaternion)
    this.zoom=camera.zoom
    this.clock=clock
    this.light=light
    this.exposure=exposure
    return 'full'
  }
}
