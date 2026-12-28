import {Frustum,Matrix4,Sphere,type Group,type MeshStandardMaterial,type PerspectiveCamera} from 'three'
import {cabinModel} from '../render/cabin-model'
import {geometryBuffers,releaseBuffers,retireGeometry} from '../render/cabin-buffers'
import {CrewAisle} from '../flight/crew-aisle'
import type {Pilot} from '../flight/pilot'
import type {OccupantLight} from '../render/occupant-light'
import type {Interior} from '../station/interior'
import {modules,type RoomId} from '../station/layout'
import {CrewRig,crewFile} from './rig'
import {CrewStation,type Specialist,type WorkSite} from './station'
import {Operator} from './operator'

const bounds=new Sphere(undefined,1.17)
const frustum=new Frustum(),view=new Matrix4()
const phase={mina:2.91,rae:8.17,lev:5.96}
function loadModel(id:Specialist,compact:boolean){
  return cabinModel(crewFile(id,compact))
}

interface Assignment {
  desk:WorkSite
  loading?:Promise<void>
  person?:Operator
  aisle?:CrewAisle
  field?:OccupantLight
  retry:number
  posed?:number
}

function release(rig:CrewRig){
  rig.model.removeFromParent()
  for(const mesh of rig.meshes){
    const m=mesh.material as MeshStandardMaterial
    for(const texture of [m.map,m.normalMap]){
      texture?.dispose()
      if(typeof ImageBitmap!=='undefined'&&texture?.image instanceof ImageBitmap)texture.image.close()
    }
    m.dispose()
    retireGeometry(mesh.geometry)
  }
  releaseBuffers(geometryBuffers(rig.model))
  for(const skeleton of new Set(rig.meshes.map(mesh=>mesh.skeleton)))skeleton.dispose()
}

/** Attach operators to the same room asset that supplies the actual
 * handholds. The rig has a world-space root, independent of rack LOD. */
export class StationCrew {
  private assignments=new Map<RoomId,Assignment>()
  private visible:Assignment[]=[]
  task(id:RoomId){return this.assignments.get(id)?.person?.task}
  get singleProfile(){return this.visible.length===1?this.visible[0].person?.profile:undefined}
  constructor(private load:(id:Specialist,compact:boolean)=>Promise<Group>=loadModel){}

  private remove(id:RoomId,job:Assignment,interior:Interior,pilot:Pilot){
    pilot.crew.delete(id)
    if(job.person){
      interior.releasePerson(job.person.rig)
      release(job.person.rig)
    }
    this.assignments.delete(id)
  }

  // A direct trip waits for the same operator that a flight through the
  // hatch would start in the background. Only advance() places the aisle
  // collider, once the pilot has actually arrived.
  prepare(id:RoomId,interior:Interior,pilot:Pilot,compact:boolean,now=performance.now()){
    const desk=interior.cabins.get(id)?.userData.desk as WorkSite|undefined
    const job=this.assignments.get(id)
    if(job){
      if(job.desk===desk&&job.retry>now)return job.loading
      this.remove(id,job,interior,pilot)
    }
    if(!desk)return
    const task:Assignment={desk,retry:Infinity}
    this.assignments.set(id,task)
    return task.loading=this.assign(id,task,interior,compact)
  }

  private async assign(id:RoomId,task:Assignment,interior:Interior,compact:boolean){
    const {desk}=task
    let rig:CrewRig|undefined
    try{
      const model=await this.load(desk.person,compact)
      rig=new CrewRig(model,crewFile(desk.person,compact))
      if(this.assignments.get(id)!==task){release(rig);return}
      if(interior.prepare){
        await interior.preparePerson(rig)
        if(this.assignments.get(id)!==task){
          interior.releasePerson(rig)
          release(rig)
          return
        }
      }
      const job=new Operator(rig,new CrewStation(modules[id],desk))
      task.aisle=new CrewAisle(job.site,job.profile)
      model.visible=false
      interior.scene.add(model)
      task.person=job
    }catch(error){
      if(rig){
        interior.releasePerson(rig)
        release(rig)
      }
      task.retry=performance.now()+15000
      console.warn('Crew unavailable',desk.person,error)
    }
  }

  advance(interior:Interior,pilot:Pilot,now:number,compact:boolean,betweenDraws=false){
    for(const [id,job] of this.assignments){
      if(job.desk===interior.cabins.get(id)?.userData.desk)continue
      this.remove(id,job,interior,pilot)
    }
    for(const [id,cabin] of interior.cabins){
      const desk=cabin.userData.desk as WorkSite|undefined
      if(!desk||!interior.ready(id))continue
      const job=this.assignments.get(id)
      if(!job||job.retry<=now){
        const neighbour=!compact&&pilot.room.openings.some(h=>h.destination.id===id)
        if(cabin.visible||pilot.room.id===id||pilot.traveling===id||neighbour)void this.prepare(id,interior,pilot,compact,now)
        continue
      }
      if(!job.person||!job.aisle)continue
      const {site,profile}=job.person
      // Only the nearby moving collider needs a fresh pose between
      // displays. Keep distant hair dynamics within their integration step.
      if(betweenDraws&&job.posed!==undefined&&now-job.posed<145&&
        pilot.crew.has(id)&&profile.gap(pilot.position)>.72)continue
      job.posed=now
      job.person.update(now*.001+phase[site.person])
      // On a slow connection the player may have swum up to the keys
      // before the rig arrives. Wait to introduce it in clear space.
      if(!pilot.crew.has(id)&&(!pilot.traveling||pilot.room.id!==id)&&profile.gap(pilot.position)>.33)
        pilot.crew.set(id,job.aisle)
    }
  }

  frame(interior:Interior,pilot:Pilot,camera:PerspectiveCamera){
    this.visible.length=0
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    for(const [id,job] of this.assignments){
      if(!job.person)continue
      const {profile,rig}=job.person
      profile.midpoint(bounds.center)
      rig.model.visible=pilot.crew.has(id)&&!!interior.cabins.get(id)?.visible&&frustum.intersectsSphere(bounds)
      if(rig.model.visible)this.visible.push(job)
    }
    return this.visible.length>0
  }

  illuminate(interior:Interior,camera:PerspectiveCamera,now:number,utc:number,fine:boolean){
    let closest:Assignment|undefined,range=Infinity
    for(const job of this.visible){
      const {rig,profile,site}=job.person!
      rig.watch?.update(utc)
      rig.detail(camera,fine)
      job.field=interior.lightPerson(rig,profile,site.room.id,now)
      const distance=profile.center.distanceToSquared(camera.position)
      if(distance<range){closest=job;range=distance}
    }
    return closest
  }
}
