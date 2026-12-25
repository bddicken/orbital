import {Vector3, type PerspectiveCamera,type Scene} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {CrewRig} from '../crew/rig'
import {FloatBody} from '../crew/float'
import type {Spacewalker} from '../crew/emu'
import type {Suit} from './suit'
import {Profile} from './profile'
import {FlightSpace} from './clearance'
import {ChaseCamera} from './chase'
import type {Pilot} from './pilot'
import type {Controls,Mode} from './controls'

const far=new Vector3()

/** The eye and the tether remain attached to the pilot in both views.
 * The camera is an observer, never the collision origin for the player. */
export class Avatar {
  readonly space=new FlightSpace()
  readonly camera=new ChaseCamera()
  readonly profile=new Profile()
  cabin?:FloatBody
  outside?:Spacewalker
  private loading?:Promise<void>
  enabled=false
  active=false

  prepare(interior:Scene){
    return this.loading??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('./models/crew/flight.glb').then(({scene})=>{
        this.cabin=new FloatBody(new CrewRig(scene))
        scene.visible=false
        interior.add(scene)
      }).catch(error=>{
        this.loading=undefined
        throw error
      })
  }

  async prepareSuit(suit:Suit){
    this.outside=await suit.pressure()
  }

  reset(){
    // The same astronaut continues moving as we switch cameras.
    if(this.outside)this.outside.model.visible=false
    if(this.cabin){
      this.cabin.rig.model.visible=false
      this.cabin.reset()
    }
    this.camera.reset()
    this.active=false
  }

  control(mode:Mode,controls:Controls,pilot:Pilot,dt:number){
    const follow=this.enabled&&!pilot.tracking&&
      (mode==='inside'?!!this.cabin:mode==='eva'&&!!this.outside)
    if(!follow&&this.active)this.reset()
    this.active=controls.following=follow
    if(follow)this.camera.control(controls,dt)
  }

  update(camera:PerspectiveCamera,pilot:Pilot,dt:number,utc:number){
    if(!this.active)return
    this.space.update(pilot)
    if(!pilot.inside){
      const body=this.outside!
      body.update(pilot,dt)
      const display=this.camera.place(camera,pilot,this.space,0,dt,body.outline)
      body.model.visible=display>.74
      return
    }
    const narrow=this.cabin!.update(pilot,this.space,dt)
    this.cabin!.rig.watch?.update(utc)
    this.profile.crew(this.cabin!.rig)
    const display=this.camera.place(camera,pilot,this.space,narrow,dt,this.profile)
    this.cabin!.rig.model.visible=display>.74
  }

  /** Re-aim a point selected with the detached camera from the eyes. Grab
   * range and occlusion continue to be measured from the astronaut. */
  sight(from:Vector3,direction:Vector3,pilot:Pilot){
    if(!this.active)return direction
    const hit=this.space.cast(from,direction,16)
    if(hit)far.copy(hit.point)
    else far.copy(from).addScaledVector(direction,from.distanceTo(pilot.position)+2.5)
    return far.sub(pilot.position).normalize()
  }
}

