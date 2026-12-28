import {Vector3} from 'three'
import {Site} from '../flight/site'
import {identify} from '../station/components'
import {bodyRadius,modules,type RoomId} from '../station/layout'
import type {Simulation} from '../simulation'
import {exhibits,moduleText,type Exhibit,type Zone} from './catalog'
import {exhibitAt,exteriorExhibit,facing,vantage,type Vantage} from './finder'
import {Keepsakes,type Keepsake} from './keepsakes'
import {DiscoveryLog} from './log'

const reach=4.4
const direction=new Vector3(),point=new Vector3()

/** Whatever the pointer, or the centre of the view, rests on. */
export interface Sight {
  id:string
  name:string
  exhibit?:Exhibit
  zone?:Zone
  keepsake?:Keepsake
  module?:RoomId
}
export interface Topic {
  id:string
  name:string
  place:string
  text:string
  source:Exhibit['source']
  egg:boolean
}

export class Discovery {
  readonly log=new DiscoveryLog()
  readonly keepsakes:Keepsakes
  sight?:Sight
  private checked=-Infinity
  onFound:(egg:Keepsake)=>void=()=>{}
  constructor(private sim:Simulation){
    this.keepsakes=new Keepsakes(sim.interior,sim.exterior,sim.pilot.fixtures)
  }
  get available(){
    const {sim}=this
    return !sim.waiting&&!sim.passage&&!sim.pilot.tracking&&!sim.pilot.traveling
  }
  private keepsakeAt(origin:Vector3,ray:Vector3,limit:number){
    const {sim}=this,inside=sim.mode==='inside'
    let best:Keepsake|undefined
    for(const k of this.keepsakes.all){
      if(!!k.room!==inside||k.room&&k.room!==sim.pilot.room.id)continue
      const d=k.hit(origin,ray,k.room?.012:.016)
      if(d===undefined||d>limit+k.radius*.6)continue
      limit=d
      best=k
    }
    return best
  }
  /** Resolve a ray from the camera. Prefer a prop over the wall behind it. */
  resolve(ray:Vector3):Sight|undefined{
    const {sim}=this,{camera,pilot}=sim
    if(!this.available)return
    const inside=sim.mode==='inside',room=pilot.room
    const hull=inside?pilot.fixtures.get(room.id):pilot.hull
    const range=inside?reach+camera.position.distanceTo(pilot.position):sim.mode==='eva'?90:900
    const contact=hull?.contact(camera.position,ray,range)
    const keepsake=this.keepsakeAt(camera.position,ray,contact?contact.point.distanceTo(camera.position):range)
    if(keepsake){
      const known=this.log.has(keepsake.egg.id)
      return {id:keepsake.egg.id,name:known?keepsake.egg.name:'What’s this?',keepsake}
    }
    if(!contact)return
    if(inside){
      const match=exhibitAt(room,contact.point)
      return match&&{id:match.exhibit.id,name:match.exhibit.name,exhibit:match.exhibit,zone:match.zone}
    }
    return this.outside(identify(contact))
  }
  private outside(part:{name:string;room?:RoomId}):Sight|undefined{
    const exhibit=exteriorExhibit(part.name)
    if(exhibit)return {id:exhibit.id,name:exhibit.name,exhibit}
    if(part.room)return {id:'module/'+part.room,name:modules[part.room].name,module:part.room}
  }
  update(now:number){
    const {sim}=this,{controls}=sim
    this.keepsakes.update(sim.mode==='inside',sim.pilot.room.id,
      sim.camera.position,sim.frame.when,now)
    if(now-this.checked<70)return
    this.checked=now
    // The overview has no centre of attention without a pointer. Use the
    // part that was selected there last.
    if(sim.mode==='orbit'&&!controls.hovering){
      const site=sim.overview.site
      const part=site?.component??sim.inspected
      this.sight=part&&this.available?this.outside(part):undefined
      return
    }
    const ray=controls.hovering&&controls.enabled?sim.sightline(controls.cursor.x,controls.cursor.y):
      sim.camera.getWorldDirection(direction)
    this.sight=this.resolve(ray)
  }
  /** What to read about now. An empty wall falls back to the module. */
  topic(sight=this.sight):Topic|undefined{
    const {sim}=this
    if(sight?.keepsake){
      const {egg,room}=sight.keepsake
      return {id:egg.id,name:egg.name,text:egg.text,source:egg.source,place:room?modules[room].name:'Outside',egg:true}
    }
    if(sight?.exhibit){
      const {id,name,text,source,topic}=sight.exhibit
      return {id,name,text,source,place:(sight.zone?modules[sight.zone.room].name:'Outside')+' · '+topic,egg:false}
    }
    const id=sight?.module??(sim.mode==='inside'&&this.available?sim.pilot.room.id:undefined)
    if(!id)return
    const room=modules[id]
    return {id:'module/'+room.id,name:room.name,place:room.role,egg:false,...moduleText[room.id]}
  }
  /** A loose prop within arm's reach of the visitor. */
  within(position:Vector3,ray:Vector3){
    const {sim}=this,{pilot}=sim
    const hull=sim.mode==='inside'?pilot.fixtures.get(pilot.room.id):pilot.hull
    const wall=hull?.raycast(position,ray,2.3)
    const k=this.keepsakeAt(position,ray,wall?wall.distanceTo(position):2.3)
    if(k)return {label:k.egg.action,perform:()=>this.touch(k)}
  }
  /** Mark something as seen. Reports a new Easter egg once. */
  record(id:string){
    if(!this.log.add(id))return false
    const k=this.keepsakes.find(id)
    if(k)this.onFound(k)
    return true
  }
  /** Ring the bell, poke the water and so on. */
  touch(k:Keepsake){
    const {sim}=this
    const reply=this.keepsakes.act(k,sim.camera.position)
    if(reply===false)return
    sim.audio.touch(k)
    if(sim.mode==='orbit')sim.approach(k.world(point),Math.max(2.4,k.radius*4.2))
    const first=this.record(k.egg.id)
    if(reply&&!first)sim.announcements(reply)
    if(!sim.audio.enabled&&(k.egg.id==='bell'||k.egg.id==='guitar'))
      sim.announcements('Turn on Sound in the menu to hear the '+k.egg.id)
  }
  async visit(id:string){
    const {sim}=this
    const exhibit=exhibits.find(e=>e.id===id),k=this.keepsakes.find(id)
    if(k?.room){
      const id=k.room
      if(!await this.arrive(id))return
      await this.keepsakes.load(k)
      // Let the next frame hang it in the room.
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      if(!k.ready||sim.mode!=='inside'||sim.pilot.room.id!==id)return
      const view=facing(modules[id],modules[id].world(...k.home.toArray()),k.front(),Math.min(.3,k.radius),sim.pilot.fixtures.get(id)!)
      if(view)this.stand(view)
      return
    }
    if(k){
      await sim.go('orbit')
      if(sim.mode==='orbit')sim.approach(k.world(point),Math.max(2.6,k.radius*4.2))
      return
    }
    if(!exhibit)return
    if(!exhibit.zones){
      if(exhibit.equipment){await sim.showEquipment(exhibit.equipment);return}
      if(!exhibit.view)return
      await sim.pilot.hull.prepare(sim.exterior.meshes)
      await sim.go('orbit')
      if(sim.mode!=='orbit')return
      sim.exterior.station.updateMatrixWorld(true)
      sim.pilot.hull.update()
      const site=this.sightline(exhibit)
      if(site)sim.overview.focus(site.site,site.camera)
      return
    }
    const {pilot}=sim
    // Prefer the example in the room the visitor is already in.
    const zone=exhibit.zones.find(z=>sim.mode==='inside'&&z.room===pilot.room.id)??exhibit.zones[0]
    if(!await this.arrive(zone.room))return
    const hull=pilot.fixtures.get(zone.room)!
    if(id==='cupola-cameras'){
      const camera=sim.interior.workstations?.cameraView(sim.camera.aspect)
      if(camera&&!hull.near(camera.eye,bodyRadius)){
        this.stand(camera,camera.zoom)
        return
      }
    }
    const view=vantage(exhibit,hull,zone,pilot.crew.get(zone.room)?.profile)
    if(view)this.stand(view)
  }
  private stand({eye,attitude}:Vantage,zoom=1){
    const {pilot}=this.sim
    pilot.stop()
    pilot.position.copy(eye)
    pilot.target.copy(attitude)
    pilot.attitude.copy(attitude)
    pilot.zoom=pilot.zoomTarget=zoom
  }
  /** Find the part from the outside. Wings, radiators and the arm move,
   * so widen the search around the usual spot until a ray lands on it. */
  private sightline(exhibit:Exhibit){
    const {sim}=this,{at,from}=exhibit.view!
    const axis=new Vector3(...from).normalize(),center=new Vector3(...at)
    const side=new Vector3(0,1,0).cross(axis).normalize(),top=axis.clone().cross(side)
    for(let i=0;i<900;i++){
      const r=.42*Math.sqrt(i),a=i*2.39996
      const aim=center.clone().addScaledVector(side,r*Math.cos(a)).addScaledVector(top,r*Math.sin(a))
      const eye=aim.addScaledVector(axis,75),contact=sim.pilot.hull.contact(eye,axis.clone().negate())
      if(!contact||exteriorExhibit(identify(contact).name)!==exhibit)continue
      const camera=sim.camera.clone()
      camera.position.copy(eye)
      return {site:new Site(contact,eye),camera}
    }
  }
  /** The entry as it would look when pointed at. */
  sightOf(exhibit:Exhibit):Sight{
    const {sim}=this,room=sim.mode==='inside'?sim.pilot.room.id:undefined
    return {id:exhibit.id,name:exhibit.name,exhibit,zone:exhibit.zones?.find(z=>z.room===room)}
  }
  private async arrive(room:RoomId){
    await this.sim.go(room)
    return this.sim.mode==='inside'&&this.sim.pilot.room.id===room
  }
}
