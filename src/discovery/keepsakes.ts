import {
  Box3,Euler,Frustum,Group,MathUtils,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,Quaternion,Ray,Sphere,Vector3,
  type Material,type Object3D,type PerspectiveCamera,
} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import type {Hull} from '../flight/collision'
import type {PropPart} from '../render/cabin-region'
import {KeepsakeLight} from '../render/keepsake-light'
import {WaterBall} from '../render/water-ball'
import type {Interior} from '../station/interior'
import type {Exterior} from '../station/exterior'
import {modules,type Room,type RoomId} from '../station/layout'
import {eggs,festive,type Egg} from './eggs'
import {opening,place,ranks} from './chess'
import {chirp,ringBell,strumGuitar,velcro} from './sounds'

const {clamp,damp,smoothstep}=MathUtils
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const finishes:Record<string,[metalness:number,roughness:number]>={
  fur:[0,.94],mask:[0,.52],gloss:[0,.11],varnish:[0,.27],metal:[.92,.34],anodized:[.3,.42],brass:[1,.2],felt:[0,1],
  brick:[0,.29],shell:[0,.42],skin:[0,.5],grip:[0,.68],soft:[0,.95],rubber:[0,.7],paint:[0,.6],
}
const v=new Vector3(),q=new Quaternion(),m=new Matrix4(),ray=new Ray(),grown=new Box3(),part=new Box3(),turn=new Euler()
const frustum=new Frustum(),bubble=new Sphere()
const y=new Vector3(0,1,0),z=new Vector3(0,0,1)

interface Behaviour {
  start?(k:Keepsake):void
  /** `eye` is in the keepsake's parent frame. */
  update?(k:Keepsake,dt:number,now:number,eye:Vector3):void
  act(k:Keepsake,eye:Vector3):string|void
}

/** One prop with a home position. Loose ones drift, get nudged by a
 * passing visitor and find their way back. */
export class Keepsake {
  readonly root=new Group()
  readonly parts=new Map<string,Object3D>()
  readonly bounds=new Box3()
  readonly offset=new Vector3()
  readonly velocity=new Vector3()
  readonly spin=new Vector3()
  readonly home=new Vector3()
  readonly rest=new Quaternion()
  readonly state:Record<string,number>={}
  readonly targets:PropPart[]=[]
  readonly pieces:{model:Object3D;square:string;from:Vector3;to:Vector3;t:number;taken?:boolean}[]=[]
  light?:KeepsakeLight
  water?:WaterBall
  spot=0
  ready=false
  /** Until when a touch or a passing visitor keeps it in motion. */
  livelyUntil=-Infinity
  constructor(readonly egg:Egg){
    this.root.name='keepsake '+egg.id
    this.settle(0)
  }
  get room():RoomId|undefined{return this.egg.spots[this.spot].room}
  settle(index:number){
    this.spot=index%this.egg.spots.length
    const {at,turn:angles}=this.egg.spots[this.spot]
    this.home.fromArray(at)
    this.rest.setFromEuler(turn.set(...angles))
    this.offset.setScalar(0)
    this.velocity.setScalar(0)
    this.dress()
    this.pose()
  }
  dress(){
    const {hide=[]}=this.egg.spots[this.spot]
    for(const [name,part] of this.parts)if(this.egg.id!=='chess')part.visible=!hide.includes(name)
  }
  pose(){
    this.root.position.copy(this.home).add(this.offset)
    this.root.quaternion.copy(this.rest)
    if(this.spin.lengthSq()>0)this.root.quaternion.multiply(q.setFromEuler(turn.set(this.spin.x,this.spin.y,this.spin.z)))
  }
  world(out=new Vector3()){return this.root.getWorldPosition(out)}
  get radius(){return this.bounds.getSize(v).length()*.5}
  /** Which way it faces, in station coordinates. */
  front(out=new Vector3()){
    const flat=this.egg.model==='bricks'||this.egg.model==='chess'
    return out.copy(flat?y:z).transformDirection(this.root.matrixWorld)
  }
  /** Distance along a world ray, or nothing. Each part has its own box,
   * with a little slack so that a finger can land on a small prop. */
  hit(origin:Vector3,direction:Vector3,slack=.012){
    if(!this.ready||!this.root.visible||!this.root.parent)return
    let best:number|undefined
    for(const {frame,box} of this.targets){
      if(!frame.visible)continue
      m.copy(frame.matrixWorld).invert()
      ray.set(origin,direction).applyMatrix4(m)
      box.getCenter(v)
      const along=v.sub(ray.origin).dot(ray.direction)
      if(along<0)continue
      grown.copy(box).expandByScalar(Math.max(.004,along*slack))
      const contact=ray.intersectBox(grown,v)
      if(!contact)continue
      const distance=contact.distanceTo(ray.origin)
      if(best===undefined||distance<best)best=distance
    }
    return best
  }
  /** Boxes in the frame of each moving part. */
  measure(){
    this.targets.length=0
    const add=(frame:Object3D)=>{
      const box=new Box3()
      m.copy(frame.matrixWorld).invert()
      frame.traverse(o=>{
        if(!(o instanceof Mesh))return
        o.geometry.computeBoundingBox()
        box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).applyMatrix4(m))
      })
      this.targets.push({frame,box})
    }
    if(this.water)this.targets.push({frame:this.root,box:this.bounds.clone()})
    else for(const holder of this.parts.values())if(holder.visible)add(holder)
  }
}
// The prefers-reduced-motion setting stills everything that moves by itself.
const calm=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches?0:1

function drift(k:Keepsake,now:number,size:number,rate=1){
  size*=calm
  const t=now*.001*rate,s=k.home.x*7+k.home.z*3
  k.root.position.set(size*Math.sin(t*.31+s),size*.8*Math.sin(t*.23+s*2),size*.6*Math.sin(t*.27+s*3)).add(k.home).add(k.offset)
}
const swing=(k:Keepsake,name:string,frequency:number,decay:number,dt:number)=>{
  k.state[name+'v']=(k.state[name+'v']??0)-((k.state[name]??0)*frequency*frequency+(k.state[name+'v']??0)*decay)*dt
  return k.state[name]=(k.state[name]??0)+k.state[name+'v']*dt
}
const look=new Matrix4(),target=new Quaternion(),origin=new Vector3()

const behaviours:Record<string,Behaviour>={
  gorilla:{
    update(k,dt,now,eye){
      const d=eye.distanceTo(k.home)
      // Stay low until a visitor is close, then rise to look at them.
      const want=smoothstep(3.6-d,0,2.1)
      k.state.rise=damp(k.state.rise??0,want,2.4,dt)
      if(Math.abs(want-k.state.rise)>.01)k.livelyUntil=now+200
      const up=v.set(0,1,0).applyQuaternion(k.rest)
      k.offset.copy(up).multiplyScalar(-.17*(1-k.state.rise))
      k.state.wave=Math.max(0,(k.state.wave??0)-dt)
      const arm=k.parts.get('wave')
      const hello=smoothstep(k.state.rise,.6,1)*(.35+.65*smoothstep(k.state.wave,0,.4))
      if(arm)arm.rotation.z=-.08+.2*calm*hello*Math.sin(now*.0078)
      k.pose()
      drift(k,now,.006)
      k.root.quaternion.multiply(q.setFromAxisAngle(y,.05*calm*Math.sin(now*.0009)))
    },
    act(k){k.state.wave=2.6;k.state.seen=1;chirp(170,95,.26,.16)},
  },
  guitar:{
    update(k,dt,now){
      k.spin.z=.05*swing(k,'kick',2.1,1.1,dt)
      k.pose()
      drift(k,now,.008)
    },
    act(k){strumGuitar();k.state.kickv=(k.state.kickv??0)+1.6},
  },
  bell:{
    update(k,dt){
      const part=k.parts.get('swing')
      if(part)part.rotation.x=swing(k,'arc',7.4,.95,dt)
    },
    act(k){ringBell();k.state.arcv=(k.state.arcv??0)+3.1},
  },
  tomatoes:{
    update(k,dt,now){
      const s=swing(k,'squash',13,3.4,dt)
      k.root.scale.set(1+.4*s,1+.4*s,1-.9*s)
      k.pose()
      drift(k,now,.004)
    },
    act(k){k.state.squashv=(k.state.squashv??0)+4.6;chirp(240,150,.09,.07)},
  },
  'int-ball':{
    update(k,dt,now,eye){
      // Face the visitor, at the pace of eight small fans.
      origin.copy(k.root.position)
      look.lookAt(eye,origin,y)
      target.setFromRotationMatrix(look)
      k.state.trick=Math.max(0,(k.state.trick??0)-dt)
      k.rest.slerp(target,1-Math.exp(-2.2*dt))
      k.pose()
      if(k.state.trick>0)k.root.quaternion.multiply(q.setFromAxisAngle(z,2*Math.PI*smoothstep(1-k.state.trick/1.5,0,1)))
      drift(k,now,.018,1.6)
      const eyes=k.parts.get('eyes')
      if(!eyes)return
      const blink=now%4300<140||now%9700>9560
      const s=k.state.trick>0?.42:blink?.08:1
      const height=damp(eyes.scale.y,s,28,dt)
      eyes.scale.set(1,height,1)
      eyes.position.y=.012*(1-height)
    },
    act(k){k.state.trick=1.5;chirp(880,1320,.09,.07);setTimeout(()=>chirp(1180,1760,.12,.07),110)},
  },
  'brick-station':{
    update(k,dt,now){
      k.state.rate=damp(k.state.rate??.05,.05,.35,dt)
      k.spin.y+=k.state.rate*dt*(calm||Number(k.state.rate>.1))
      k.pose()
      drift(k,now,.012)
    },
    act(k){k.state.rate=2.3},
  },
  chess:{
    start(k){
      for(const man of ranks){
        const model=k.parts.get(man.kind)!.clone()
        model.visible=true
        // Knights face their opponents.
        model.rotation.y=man.kind[0]==='w'?Math.PI:0
        const [a,b]=place(man.square)
        model.position.set(a,.0015,b)
        k.root.add(model)
        k.pieces.push({model,square:man.square,from:model.position.clone(),to:model.position.clone(),t:1})
      }
      for(const [name,part] of k.parts)if(name!=='board')part.visible=false
    },
    update(k,dt){
      for(const man of k.pieces)if(man.t<1){
        man.t=Math.min(1,man.t+dt/.85)
        const t=smoothstep(man.t,0,1)
        man.model.position.lerpVectors(man.from,man.to,t)
        man.model.position.y+=.052*Math.sin(Math.PI*t)
        man.model.rotation.z=.5*Math.sin(Math.PI*t)*Math.sin(t*5)
      }
    },
    act(k){
      if(k.pieces.some(man=>man.t<1))return
      velcro()
      const move=opening[k.state.ply??0]
      const slide=(man:Keepsake['pieces'][number],square:string)=>{
        const [a,b]=place(square)
        man.square=square
        man.from.copy(man.model.position)
        man.to.set(a,.0015,b)
        man.t=0
      }
      if(!move){
        ranks.forEach((home,i)=>{if(k.pieces[i].square!==home.square)slide(k.pieces[i],home.square)})
        k.state.ply=0
        return 'New game'
      }
      const [san,from,to]=move
      slide(k.pieces.find(man=>man.square===from)!,to)
      k.state.ply=(k.state.ply??0)+1
      return san+(san.includes('…')?' · Earth':' · Space')
    },
  },
  'little-earth':{
    update(k,dt,now){
      const s=swing(k,'squash',9,3,dt)
      k.root.scale.set(1+.5*s,1-.8*s,1+.5*s)
      k.spin.set(.12*Math.sin(now*.00031),.35*Math.sin(now*.00019),.16*Math.sin(now*.00023)).multiplyScalar(calm)
      k.pose()
      drift(k,now,.03)
    },
    act(k){k.state.squashv=(k.state.squashv??0)+3.4;chirp(620,980,.13,.07)},
  },
  'water-ball':{
    update(k,dt,now){
      k.water!.update(dt)
      k.pose()
      drift(k,now,.02,.8)
    },
    act(k,eye){
      k.water!.poke(v.subVectors(eye,k.root.position),.85)
      k.velocity.addScaledVector(v.normalize(),-.09)
      chirp(310,720,.11,.1)
    },
  },
  spatula:{
    update(k,dt){
      k.spin.z=.3*swing(k,'arc',4.2,1.1,dt)
      k.pose()
    },
    act(k){k.state.arcv=(k.state.arcv??0)+1.9},
  },
  stockings:{
    update(k,dt,now){
      const gust=swing(k,'arc',3.4,.8,dt)
      for(const [name,part] of k.parts)if(name.startsWith('sock')){
        const i=Number(name.slice(5))
        part.rotation.x=calm*(.09*Math.sin(now*.0006+i*1.7)+.05*Math.sin(now*.0011+i))+gust*(.7+.12*i)
        part.rotation.z=.05*calm*Math.sin(now*.0005+i*2.3)
      }
    },
    act(k){k.state.arcv=(k.state.arcv??0)+1.5;chirp(1568,1568,.35,.05);setTimeout(()=>chirp(2093,2093,.5,.05),130)},
  },
}
// The rest hang still until somebody touches them.
const still=new Set(['bell','chess','spatula'])

// Contact spheres in model metres. Follow the two bouts and neck of
// the guitar, and the truss and panel tips of the spinning station.
// A single sphere large enough for either would hit well before a wing
// reached the bags, or push the guitar right out of the crew quarters.
type Probe=[x:number,y:number,z:number,r:number]
const loose:Partial<Record<string,Probe[]>>={
  'int-ball':[[0,0,0,.108]],'little-earth':[[0,0,0,.148]],
  'water-ball':[[0,0,0,.056]],tomatoes:[[0,0,0,.099]],
  guitar:[[0,-.108,.003,.186],[0,.107,.005,.151],[0,.264,.04,.09],
    [0,.398,.04,.09],[0,.542,.033,.087],[0,.619,.02,.07]],
  'brick-station':[[0,0,0,.154],[-.126,-.025,0,.079],
    ...[-.226,.226].flatMap(z=>[-.128,0,.128].map((x):Probe=>[x,.006,z,.094]))],
}
const center=new Vector3(),before=new Vector3(),speed=new Vector3(),inverse=new Quaternion()
function deflect(k:Keepsake,shape:Probe[],room:Room,hull:Hull){
  const {position,quaternion,scale}=k.root
  const size=Math.max(scale.x,scale.y,scale.z)
  inverse.copy(room.rotation).invert()
  speed.copy(k.velocity).applyQuaternion(room.rotation)
  let contact=false
  for(const [x,y,z,r] of shape){
    center.set(x,y,z).multiply(scale).applyQuaternion(quaternion).add(position).applyMatrix4(room.transform)
    before.copy(center)
    hull.resolve(center,speed,r*size,.16)
    if(center.equals(before))continue
    contact=true
    const move=center.sub(before).applyQuaternion(inverse)
    position.add(move)
    k.offset.add(move)
  }
  if(contact)k.velocity.copy(speed).applyQuaternion(inverse)
}

/** Loads each prop near its room, animates it and keeps it lit. */
export class Keepsakes {
  readonly drifting:PropPart[]=[]
  readonly all=eggs.map(egg=>new Keepsake(egg))
  private loading=new Map<Keepsake,Promise<void>>()
  private failed=new Map<Keepsake,number>()
  private last=0
  private room?:RoomId
  constructor(private interior:Interior,private exterior:Exterior,private fixtures?:ReadonlyMap<RoomId,Hull>){}
  find(id:string){return this.all.find(k=>k.egg.id===id)}
  present(k:Keepsake,when:number){return !k.egg.seasonal||festive(when)}

  // Start the small models while their room downloads. A direct arrival
  // can join the same work, including preparation of the prop materials.
  prefetch(room:RoomId,when:number){
    const now=performance.now(),pending:Promise<void>[]=[]
    for(const k of this.all){
      if(k.room!==room||k.ready||!this.present(k,when)||(this.failed.get(k)??0)>now)continue
      pending.push(this.load(k))
    }
    return Promise.all(pending)
  }
  private material(key:string,k:Keepsake):Material{
    if(key==='glow'){
      const glow=new MeshBasicMaterial({vertexColors:true})
      glow.color.setScalar(2.4)
      return glow
    }
    const [metalness,roughness]=finishes[key]??[0,.7]
    const film=key==='film'
    // Fur, sheets and thin shells show both faces. Solids do not need to.
    const material=new MeshStandardMaterial({vertexColors:true,metalness,roughness:film?.12:roughness,side:2,
      transparent:film,opacity:film?.2:1,depthWrite:!film})
    if(film){
      material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float rim=1.-abs(dot(normal,normalize(vViewPosition)));
          diffuseColor.a=clamp(.1+.42*rim*rim+.6*dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.33)),0.,.86);
          #include <opaque_fragment>`)
      }
      material.customProgramCacheKey=()=>'keepsake film'
    }
    material.name='keepsake '+key
    if(k.room)k.light!.apply(material)
    else this.exterior.nearby.receive(material)
    return material
  }
  load(k:Keepsake){
    const running=this.loading.get(k)
    if(running)return running
    const task=(async()=>{
      const {lightVolumes,lighting}=this.interior
      if(k.egg.model==='water'){
        if(!k.room)throw Error('Water needs a cabin')
        k.water=await WaterBall.load(.047,lighting,modules[k.room])
        k.root.add(k.water.mesh)
        k.bounds.setFromCenterAndSize(v.setScalar(0),new Vector3(.1,.1,.1))
        k.measure()
      }else{
        const {scene}=await loader.loadAsync('./interior/keepsakes/'+k.egg.model+'.glb')
        if(k.room)k.light=new KeepsakeLight(lightVolumes,lighting)
        const materials=new Map<string,Material>()
        for(const node of [...scene.children]){
          const pivot=node.userData.pivot as number[]|undefined
          const holder=new Group()
          holder.name=node.name
          if(pivot){
            holder.position.fromArray(pivot)
            node.position.sub(v.fromArray(pivot))
          }
          holder.add(node)
          k.root.add(holder)
          k.parts.set((node.userData.name??node.name).replaceAll('_',' '),holder)
        }
        k.root.traverse(o=>{
          if(!(o instanceof Mesh))return
          const key=(o.material as Material).name
          if(!materials.has(key))materials.set(key,this.material(key,k))
          o.material=materials.get(key)!
          // The Sun's shadow map is cached. A drifting caster would leave
          // its shadow behind.
          o.castShadow=false
          o.receiveShadow=!k.room
        })
      }
      behaviours[k.egg.id].start?.(k)
      if(!k.water){
        // Measure in the prop's own frame, before it is parented.
        const {position,quaternion}=k.root
        const at=position.clone(),angle=quaternion.clone()
        position.setScalar(0)
        quaternion.identity()
        k.root.updateMatrixWorld(true)
        k.bounds.setFromObject(k.root)
        k.measure()
        position.copy(at)
        quaternion.copy(angle)
      }
      k.dress()
      // Link custom film, fabric and glass before a turn can reveal them.
      if(k.room)await this.interior.prepareProp(k.root,k.room)
      k.ready=true
      k.state.arcv=0
      this.interior.invalidate?.()
    })().catch(error=>{
      this.loading.delete(k)
      this.failed.set(k,performance.now()+20000)
      console.warn('Keepsake unavailable',k.egg.id,error)
    })
    this.loading.set(k,task)
    return task
  }
  private attach(k:Keepsake){
    const parent:Object3D|undefined=k.room?this.interior.cabins.get(k.room):this.exterior.scene
    if(!parent)return false
    if(k.root.parent!==parent)parent.add(k.root)
    return true
  }
  /** Bring everything in this room, and in the rooms you can see from it. */
  update(inside:boolean,room:RoomId,camera:Vector3,when:number,now:number){
    const dt=clamp((now-this.last)*.001,0,.05)
    this.last=now
    if(this.room!==room){
      const left=this.room
      this.room=room
      for(const k of this.all){
        if(k.egg.id==='gorilla'&&k.state.seen&&k.room===left&&k.room!==room){
          // It never waits in the same place twice.
          k.state.seen=k.state.rise=0
          k.settle(k.spot+1)
        }
      }
    }
    const near=inside?new Set([room,...modules[room].openings.map(o=>o.destination.id)]):undefined
    for(const k of this.all){
      const here=k.room?!!near?.has(k.room):true
      const shown=here&&this.present(k,when)
      k.root.visible=shown
      if(!shown)continue
      if(!k.ready){
        if((this.failed.get(k)??0)<now)void this.load(k)
        continue
      }
      if(!this.attach(k))continue
      const eye=v.copy(camera)
      if(k.room)eye.applyMatrix4(modules[k.room].inverse)
      const local=eye.clone()
      const shape=loose[k.egg.id]
      if(shape){
        if(k.room===room){
          const reach=k.radius*.8+.24
          const gap=origin.copy(k.home).add(k.offset).sub(local),d=gap.length()
          if(d<reach&&d>.001)k.velocity.addScaledVector(gap.divideScalar(d),(reach-d)*9*dt)
        }
        k.velocity.addScaledVector(k.offset,-1.1*dt).multiplyScalar(Math.exp(-1.1*dt))
        k.offset.addScaledVector(k.velocity,dt).clampLength(0,.42)
        if(k.velocity.lengthSq()>2e-4)k.livelyUntil=now+200
      }
      behaviours[k.egg.id].update?.(k,dt,now,local)
      // The idle bob and spin clear the cabin at home. Only query the
      // collision index after a nudge, using this frame's animated pose.
      if(shape&&k.room&&k.offset.lengthSq()>1e-6){
        const hull=this.fixtures?.get(k.room)
        if(hull)deflect(k,shape,modules[k.room],hull)
      }
      k.root.updateMatrixWorld(true)
      // Never fill the view with the inside of a gorilla.
      k.root.visible=k.radius<.3||!k.room||local.distanceTo(k.root.position)>.34
      if(k.room)k.light?.update(k.world(origin),k.room,now)
    }
  }
  /** How soon the cabin has to be drawn again for the props in view.
   * One that was just touched needs every frame. A slow drift can share
   * the reduced rate of the other moving equipment. */
  motion(camera:PerspectiveCamera,now:number):'lively'|'drifting'|undefined{
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    this.drifting.length=0
    let result:'drifting'|undefined
    for(const k of this.all){
      if(!k.room||!k.ready||!k.root.visible||!this.interior.cabins.get(k.room)?.visible)continue
      const lively=now<k.livelyUntil
      if(!lively&&(still.has(k.egg.id)||!calm&&k.egg.id!=='int-ball'))continue
      k.world(bubble.center)
      bubble.radius=k.radius+.05
      // A cabin beyond a hatch can be visible while its walls hide
      // a floating object well outside the opening.
      if(!this.interior.sightlines.section(k.room,frustum).intersectsSphere(bubble))continue
      if(lively)return 'lively'
      for(const part of k.targets)this.drifting.push(part)
      result='drifting'
    }
    return result
  }
  act(k:Keepsake,camera:Vector3){
    // Long enough for the slowest swing to die away.
    k.livelyUntil=performance.now()+8000
    const eye=camera.clone()
    if(k.room)eye.applyMatrix4(modules[k.room].inverse)
    return behaviours[k.egg.id].act(k,eye)
  }
}
