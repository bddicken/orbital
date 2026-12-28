import {cabinFov} from '../src/flight/cabin-arrival'
import {crewModel,stationOperators} from './crew-asset'
import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {Box2,Box3,Color,Matrix3,Matrix4,Mesh,PerspectiveCamera,Raycaster,Texture,Triangle,Vector2,Vector3,Quaternion} from 'three'
import {panelPixels} from '../src/render/cabin-panels'
import {CrewAisle} from '../src/flight/crew-aisle'
import type {Mechanism} from '../src/station/mechanisms'
import {ChainPath} from '../src/station/cable-carrier'
import {Interior} from '../src/station/interior'
import {lightPoses} from '../src/station/cabin-assets'
import {serviceLid} from '../src/station/service-window'
import {feed} from '../src/station/lab-feed'
import {placeRelease,releaseHit,shootingPosition} from '../src/station/camera-photo'
import {alignViewfinder,verticalAngle} from '../src/station/viewfinder'
import {windowsOf} from '../src/station/window-layout'
import {poiskGlass,poiskShade} from '../src/station/poisk'
import {keyPitch,keys as lightKeys} from '../src/station/ssla'
import {Shutters,shutterIndices} from '../src/station/cupola'
import {spindles} from '../src/station/shutter-controls'
import {questOffset,withinOpening} from '../src/station/quest'
import {cabins, modules, bodyRadius,deckWindows,transferRing,labPitch,accessible,poiskPorts,poiskHatchZ,type XYZ} from '../src/station/layout'
import {windowIds,windows} from '../src/station/viewpoints'
import {hatchX,hatchY,leaves,quarterWidth,quarterZ} from '../src/station/berths'
import {evaClearance,Hull} from '../src/flight/collision'
import {Passage} from '../src/flight/airlock'
import {PoiskPassage} from '../src/flight/poisk-passage'
import {cabinTravel} from './astronaut'
import {cabinAssets} from './cabin-assets'
import {Pilot} from '../src/flight/pilot'
import {Orbit} from '../src/orbit'
import {Observation,PassFinder} from '../src/flight/observation'
import landmarks from '../src/flight/landmarks.json'
import type {VideoControl} from '../src/station/video-bank'
import type {ConsoleLocation} from '../src/station/workstations'
import {WorkLight} from '../src/station/work-light'
import {ScreenLight} from '../src/render/screen-meter'
import type {Controls} from '../src/flight/controls'

const pilot=new Pilot()
const interior=new Interior(new Texture())
const controls=(code='')=>({
  key:(...codes:string[])=>codes.includes(code)?1:0,
  look:new Vector2(),stick:new Vector2(),zoom:0,sensitivity:1,
}) as Controls
const idle=controls()
const go=controls('KeyW')
const forward=new Vector3(0,0,-1)
before(async()=>{
  const scene=await cabinAssets(new URL('../public/interior/',import.meta.url)).all()
  interior.install(scene,new Texture())
  pilot.quarters=interior.quarters
  for(const room of cabins){
    const model=new Hull()
    await interior.indexCabin(room.id,model)
    pilot.fixtures.set(room.id,model)
  }
})

test('SSLA stations have four reachable buttons clear of mounting rails and cables',()=>{
  const expected={destiny:12,kibo:16,columbus:8,unity:8,harmony:14,tranquility:10,
    logistics:4,leonardo:8,quest:4} as const
  const failures:string[]=[]
  for(const room of cabins){
    const count=expected[room.id as keyof typeof expected]
    if(!count)continue
    const l=interior.lighting
    const heads=l.inRoom(room.id)
    assert.equal(heads.length,count,room.id)
    const hull=pilot.fixtures.get(room.id)!
    for(const [i,head] of heads.entries()){
      // A clear click ray alone is insufficient if the observer would
      // overlap a stowage bag. Find a real float position for every key.
      const eyes:Vector3[]=[]
      for(const d of [.42,.651,.84,1.05,1.149]){
        for(const offset of [0,.138,-.128,.266,-.244]){
          const eye=head.at.clone().addScaledVector(head.normal,d).addScaledVector(head.right,offset)
          if(accessible(eye)&&!hull.near(eye,bodyRadius))eyes.push(eye)
        }
      }
      for(const [k,name] of lightKeys.entries()){
        const reachable=eyes.some(eye=>{
          const ray=head.at.clone().addScaledVector(head.up,(1.5-k)*keyPitch).sub(eye).normalize()
          return l.resolve(room.id,eye,ray,hull)===name
        })
        if(!reachable)failures.push(room.id+' '+i+' '+name)
      }
    }
  }
  assert.deepEqual(failures,[])
})

test('the loaded 3D cabin model has a clear spawn in every room',()=>{
  assert.equal(interior.cabins.size,cabins.length)
  for(const room of cabins){
    pilot.enter(room.id)
    const models=pilot.fixtures.get(room.id)!
    assert.ok(models.surfaces.length>2)
    assert.equal(models.near(pilot.position,bodyRadius),undefined,room.name)
  }
})

test('Leonardo leaves a continuous aisle from the hatch to the rear cargo',()=>{
  const room=modules.leonardo,hull=pilot.fixtures.get(room.id)!
  for(let z=-room.length/2;z<=1.66;z+=.01){
    assert.ok(!hull.near(room.world(0,0,z),bodyRadius+.035),'obstruction at '+z)
  }
})

test('the sloping aisle through PMA-1 stays clear of cargo, cords and ducting',()=>{
  const room=modules.unity,hull=pilot.fixtures.get(room.id)!
  const {a,b}=room.openings.find(o=>o.destination===modules.zarya)!.connection
  const eye=new Vector3()
  for(let i=0;i<=360;i++){
    assert.ok(!hull.near(eye.lerpVectors(a,b,i/360),bodyRadius+.11),'obstruction at sample '+i)
  }
})

test('Unity has no hidden point lights and all three PMA-1 emitters follow their diffusers',()=>{
  const room=modules.unity,model=interior.cabins.get(room.id)!.children[0]
  const sources=model.userData.lamps as {at:XYZ;u?:XYZ;v?:XYZ}[]
  assert.ok(sources.every(l=>l.u&&l.v))
  const tunnel=sources.filter(({at})=>at[2]<-room.length/2)
  assert.equal(tunnel.length,3)
  const lamps:Mesh[]=[]
  model.traverse(m=>{if(m instanceof Mesh&&m.material.name==='lamp')lamps.push(m)})
  for(const {at,u,v} of tunnel){
    const x=new Vector3(...u!).applyQuaternion(room.rotation),y=new Vector3(...v!).applyQuaternion(room.rotation)
    const inward=x.clone().cross(y).normalize(),back=inward.clone().negate()
    for(const [a,b] of [[0,0],[.72,.72],[.72,-.72],[-.72,-.72],[-.72,.72]]){
      const from=room.world(...at).addScaledVector(x,a).addScaledVector(y,b).addScaledVector(inward,.08)
      const [hit]=new Raycaster(from,back,0,.13).intersectObjects(lamps,false)
      assert.ok(hit&&Math.abs(hit.distance-.08)<.002,'misaligned diffuser at '+at)
    }
  }
})

test('Zarya and Zvezda each have twelve general lighting panels in addition to local task lights',()=>{
  for(const id of ['zarya','zvezda'] as const){
    const lamps=interior.cabins.get(id)!.children[0].userData.lamps as {u?:number[];v?:number[]}[]
    const panels=lamps.filter(({u,v})=>u&&v&&Math.abs(Math.hypot(...u)-.196)<1e-6&&Math.abs(Math.hypot(...v)-.048)<1e-6)
    assert.equal(panels.length,12,id)
    assert.ok(lamps.length>panels.length)
  }
})

test('each extended lamp and live display has its own depth and coverage tile',async()=>{
  for(const room of cabins){
    const field=interior.lighting.panels.field(room)
    field.update(new Color(),1)
    const count=Math.max(...field.uniforms.uPanelBands.value)
    if(!count)continue
    const file=new URL('../public/interior/light/'+room.id+'.lamps.webp',import.meta.url)
    const {data,info}=await sharp(fileURLToPath(file)).raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height],[4*panelPixels,Math.ceil(count/4)*panelPixels],room.id)
    let partial=0,invalid=0
    // A fluorescent tube can enclose its own source. There should be
    // rays to the cabin as well as short rays to the housing or rack.
    for(let i=0;i<count;i++){
      const offset=(Math.floor(i/4)*info.width+i%4)*panelPixels
      let min=255,max=0
      for(let y=0;y<panelPixels;y++)for(let x=0;x<panelPixels;x++){
        const index=(offset+info.width*y+x)*info.channels
        const depth=data[index],code=data[index+1]
        // At least seven rays hit the group containing the median.
        // The other depth can account for between one and six rays.
        if(code){
          if(code<32||code>=224)invalid++
          partial++
        }
        min=Math.min(min,depth)
        max=Math.max(max,depth)
      }
      assert.ok(min<180&&max>70,room.id+' light '+i+' depths '+min+' to '+max)
    }
    assert.equal(invalid,0,room.id+' invalid lamp coverage')
    assert.ok(partial>0,room.id+' has only the median depth')
  }
})

test('the four spherical transfer bays have inward normals and continuous lighting across each panel',async()=>{
  const v=new Vector3(),n=new Vector3(),local=new Matrix4()
  for(const id of ['prichal','zvezda','zarya','nauka'] as const){
    const room=modules[id]
    const z=id==='prichal'?0:id==='nauka'?deckWindows.nauka!.offset:room.sides[0].offset
    const radius=id==='prichal'?1.284:Math.hypot(room.length/2-Math.abs(z),.628)
    const map=new URL('../public/interior/light/'+id+'-surfaces.webp',import.meta.url)
    const {width,height}=await sharp(fileURLToPath(map)).metadata()
    const chart=new Box2(),pixel=new Vector2()
    let count=0
    for(const {mesh,pose} of pilot.fixtures.get(id)!.surfaces){
      if(Array.isArray(mesh.material)||!['metal','paint'].includes(mesh.material.name))continue
      local.multiplyMatrices(room.inverse,pose)
      const {position,normal,uv1}=mesh.geometry.attributes
      const wall=new Uint8Array(position.count)
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i).applyMatrix4(local)
        v.z-=z
        if(Math.abs(v.length()-radius)>.00019)continue
        n.fromBufferAttribute(normal,i).transformDirection(local)
        if(n.dot(v.normalize())>-.996)continue
        assert.ok(n.add(v).length()<.014,id+' faceted wall')
        assert.ok(uv1&&uv1.getX(i)>0&&uv1.getY(i)>0,id+' missing wall sample')
        // Check one complete angular chart in the shipped texture.
        // Omit the shared edge where two panel IDs are equally valid.
        if(v.x>Math.max(Math.abs(v.y),Math.abs(v.z))+.001)
          chart.expandByPoint(pixel.set(uv1.getX(i)*width,uv1.getY(i)*height))
        wall[i]=1
      }
      const index=mesh.geometry.index!
      for(let j=0;j<index.count;j+=3){
        const a=index.getX(j)
        if(!wall[a])continue
        for(let k=1;k<=2;k++){
          const b=index.getX(j+k)
          assert.ok(wall[b]&&Math.hypot(uv1.getX(a)-uv1.getX(b),uv1.getY(a)-uv1.getY(b))<.02,
            id+' crosses a lighting seam')
        }
        count++
      }
    }
    assert.ok(count>6000,id+' incomplete lining')
    const span=chart.getSize(pixel)
    assert.ok(span.x>0&&Math.abs(span.x-span.y)<.5,id+' distorted lining light map '+span.toArray())
  }
})

test('both sides of the Zvezda and Nauka door frames stand clear of the corner panel ends',()=>{
  for(const room of [modules.zvezda,modules.nauka]){
    const hull=pilot.fixtures.get(room.id)!
    const split=room.id==='zvezda'?.6*transferRing(room)+.2*room.length:.846
    for(const x of [-.9635,.9635])for(const y of [-.9573,.9573])for(const side of [-1,1]){
      const eye=room.world(x,y,split+.09*side)
      const hit=hull.contact(eye,room.axis.clone().multiplyScalar(-side),.1)
      assert.ok(hit,room.id+' open corner')
      // The old single sheet was flush with the four chase end caps.
      const offset=side*(room.local(hit.point).z-split)
      assert.ok(offset>.003&&offset<.05,room.id+' overlapping frame at '+[x,y,side])
    }
  }
})

test('printed signs follow their mounting plates and the folds of the BEAM liner',()=>{
  // Sample each facet of the shipped ink. The collision model omits
  // prints, so rays measure the actual support, including quantization.
  const triangle=new Triangle(),centre=new Vector3(),normal=new Vector3(),transform=new Matrix3()
  function check(id:'beam'|'bishop'|'quest'|'destiny'|'logistics'|'rassvet',minimum:number,includes:(p:Vector3,area:number)=>boolean){
    const room=modules[id],hull=pilot.fixtures.get(id)!
    let count=0
    interior.cabins.get(id)!.traverse(o=>{
      if(!(o instanceof Mesh)||o.material.name!=='print')return
      const {index,attributes}=o.geometry
      transform.getNormalMatrix(o.matrixWorld)
      for(let i=0;i<index.count;i+=3){
        triangle.setFromAttributeAndIndices(attributes.position,index.getX(i),index.getX(i+1),index.getX(i+2))
        for(const v of [triangle.a,triangle.b,triangle.c])v.applyMatrix4(o.matrixWorld)
        triangle.getMidpoint(centre)
        const p=room.local(centre)
        if(!includes(p,triangle.getArea()))continue
        // Use the authored plane for narrow strokes. Position compression
        // can change a sliver's edge directions by several degrees.
        normal.fromBufferAttribute(attributes.normal,index.getX(i)).applyNormalMatrix(transform)
        const name=id+' sign at '+p.toArray()
        assert.ok(!hull.raycast(centre,normal,.0003,0),name+' passes behind its mount')
        const hit=hull.raycast(centre,normal.negate(),.002,0)
        assert.ok(hit&&hit.distanceTo(centre)>.0003,name+' has no clear ink layer')
        count++
      }
    })
    assert.ok(count>=minimum,id+' sign coverage')
  }
  check('beam',8*100,p=>Math.hypot(p.x,p.y)>1.1&&p.z>.58&&p.z<.666)
  check('bishop',2,p=>p.x>.90&&Math.abs(p.y)<.07&&Math.abs(p.z+.071)<.05)
  check('quest',4,(p,a)=>p.y<-.7&&Math.abs(p.x)<.2&&a>.012)
  check('destiny',4,(p,a)=>p.y>.8&&Math.abs(p.z)>3.7&&a>.025)
  // Mobile draws only the base mesh. Keep the detector numbers,
  // institute badge and checklist together with their backing fabric.
  check('rassvet',150,p=>p.x>.35&&p.x<.72&&Math.abs(p.y-.16)<.18&&Math.abs(p.z+1.756)<.184)
  check('rassvet',123,p=>p.x>.706&&p.x<.74&&p.y>.22&&p.y<.41&&Math.abs(p.z-.785)<.087)
  // Each name tape follows the front of its orange cartridge bag.
  for(const y of [.145,.402])check('rassvet',40,p=>p.x>.54&&p.x<.6&&p.z>-1.05&&p.z<-.71&&Math.abs(p.y-y)<.018)
  // Both triangles of each JLP rack ID and the full width of the
  // handwritten tape just above the Kibo hatch vent.
  check('logistics',18,(p,a)=>a>.008&&a<.0085&&Math.abs(Math.max(Math.abs(p.x),Math.abs(p.y))-1.0914)<.002||
    a>.021&&p.z<-1.57&&p.y>1.17)
})

test('the visitor can float between the BEAM bags and comes to rest at the restraint net',()=>{
  const room=modules.beam,hull=pilot.fixtures.get(room.id)!
  const net=hull.surfaces.find(({mesh})=>!Array.isArray(mesh.material)&&mesh.material.name==='netting')?.mesh
  assert.ok(net&&!Array.isArray(net.material)&&net.material.transparent&&!net.material.depthWrite)
  assert.ok(!net.castShadow,'the open weave casts a solid disc')
  pilot.enter(room.id)
  pilot.position.copy(room.world(0,0,-1.22))
  pilot.target.setFromUnitVectors(forward,room.axis)
  pilot.attitude.copy(pilot.target)
  for(let i=0;i<240;i++)pilot.tick(go,1/60)
  const at=room.local(pilot.position)
  assert.ok(at.z>.88&&at.z<.98&&Math.hypot(at.x,at.y)<.06,at.toArray().join(','))
  assert.ok(!hull.near(pilot.position,bodyRadius-.002))
})

test('a push toward a real science rack stops short of the glovebox',()=>{
  const room=modules.destiny
  pilot.enter(room.id)
  pilot.position.copy(room.world(0,0,1.5*labPitch))
  const wall=room.across.clone().negate()
  const model=pilot.fixtures.get(room.id)!
  const start=pilot.position.clone()
  const front=model.raycast(start,wall,room.radius)
  assert.ok(front)
  pilot.target.setFromUnitVectors(forward,wall)
  pilot.attitude.copy(pilot.target)
  for(let i=0;i<85;i++)pilot.tick(go,1/60)
  const travelled=start.distanceTo(pilot.position)
  assert.ok(travelled>.2)
  assert.ok(travelled<room.radius-bodyRadius-.18)
  assert.ok(!model.near(pilot.position,bodyRadius-.002))
  assert.ok(travelled+bodyRadius<=start.distanceTo(front)+.04)
})

test('the loaded rack and airlock geometry keeps all guided destinations reachable',()=>{
  const fail:string[]=[]
  for(const from of cabins)for(const to of cabins){
    if(from===to)continue
    pilot.enter(from.id)
    pilot.glide(to.id)
    for(let i=0;i<1800&&pilot.traveling;i++){
      pilot.tick(idle,.0625)
      assert.ok(accessible(pilot.position))
    }
    if(pilot.traveling||pilot.room!==to)fail.push(from.name+' / '+to.name+' in '+pilot.room.name)
  }
  assert.deepEqual(fail,[])
})

test('flying through either face of every hatch keeps both passage ends visible',()=>{
  const view=new PerspectiveCamera(73,1.59,.02,200)
  const expected=new Quaternion()
  for(const room of cabins)for(const door of room.openings){
    pilot.enter(room.id)
    pilot.position.copy(door.center).addScaledVector(door.normal,-.515)
    expected.setFromUnitVectors(forward,door.normal)
    pilot.attitude.copy(expected)
    pilot.target.copy(expected)
    const id=room.name+' to '+door.destination.name
    for(let i=0;i<(door.connection.length+1.18)*40;i++){
      pilot.tick(go,1/40)
      view.position.copy(pilot.position)
      view.quaternion.copy(pilot.attitude)
      view.updateMatrixWorld()
      interior.visibleFrom(pilot.room,view)
      assert.ok(interior.cabins.get(pilot.room.id)!.visible,id)
      assert.ok(interior.cabins.get(door.destination.id)!.visible,id)
    }
    assert.equal(pilot.room,door.destination,id)
  }
})

test('a hatch visible down the aisle can be selected and reached simply by holding forward',()=>{
  const seen:string[]=[]
  for(const room of cabins)for(const port of room.openings){
    pilot.enter(room.id)
    const look=port.center.clone().sub(pilot.position)
    const range=look.length()
    look.normalize()
    if(pilot.fixtures.get(room.id)!.raycast(pilot.position,look,Math.max(.001,range-.1)))continue
    const pair=room.id+' to '+port.destination.id
    seen.push(pair)
    pilot.attitude.copy(pilot.target.setFromUnitVectors(forward,look))
    assert.equal(pilot.opening?.destination.id,port.destination.id,pair)
    const far=port.destination.openings.find(d=>d.connection===port.connection)!
    for(let i=0;i<(range+port.connection.length+2)*40;i++){
      pilot.tick(go,1/40)
      if(pilot.position.clone().sub(far.center).dot(port.normal)>.16)break
    }
    assert.equal(pilot.room.id,port.destination.id,pair)
    assert.ok(port.destination.distance(pilot.position)<0,pair)
    assert.ok(pilot.forward.angleTo(look)<1e-6,pair)
  }
  for(const pair of ['destiny to harmony','kibo to logistics','nauka to prichal','zarya to zvezda']){
    assert.ok(seen.includes(pair),pair)
  }
})

test('off-centre keyboard and touch approaches work in both directions with the real hatch geometry',()=>{
  let visits=0
  for(const room of cabins)for(const port of room.openings)for(const sign of [-1,1]){
    pilot.enter(room.id)
    const across=room.up.clone().cross(port.normal)
    if(across.lengthSq()<.1)across.copy(room.across)
    const shift=across.multiplyScalar(sign)
    const eye=port.center.clone().addScaledVector(port.normal,-.591).addScaledVector(shift,.246)
    assert.ok(accessible(eye))
    assert.ok(!pilot.fixtures.get(room.id)!.near(eye,bodyRadius))
    pilot.position.copy(eye)
    const aim=port.center.clone().addScaledVector(shift,-.11).sub(eye).normalize()
    pilot.attitude.copy(pilot.target.setFromUnitVectors(forward,aim))
    const input=sign>0?go:controls()
    if(sign<0)input.stick.set(.036,-.7)
    const time=port.connection.length+1.63
    for(let i=0;i<time*40&&port.destination.distance(pilot.position)>-.117;i++){
      pilot.tick(input,1/30)
      assert.ok(accessible(pilot.position))
      assert.equal(pilot.traveling,undefined)
    }
    const pair=room.id+' to '+port.destination.id
    assert.equal(pilot.room.id,port.destination.id,pair)
    assert.ok(port.destination.distance(pilot.position)<-.06,pair)
    visits++
  }
  assert.equal(visits,4*(cabins.length-1))
})

test('sightlines cull walls while preserving adjoining corridors and observation ports',()=>{
  const camera=new PerspectiveCamera(70,1.5,.02,200)
  for(const room of cabins){
    pilot.enter(room.id)
    camera.position.copy(pilot.position)
    camera.quaternion.copy(pilot.attitude)
    camera.updateMatrixWorld()
    const window=interior.visibleFrom(room,camera)
    if(['cupola','kibo'].includes(room.id))assert.equal(window,room.id)
    if(room.id==='destiny'){
      assert.ok(interior.cabins.get('harmony')!.visible)
      assert.ok(!interior.cabins.get('zvezda')!.visible)
      assert.ok(!interior.cabins.get('quest')!.visible)
    }
  }
})

test('both Poisk hatches look outside and start a spacewalk on the selected side',()=>{
  const room=modules.poisk
  const view=new PerspectiveCamera(73,1.59,.02,200)
  for(const port of poiskPorts){
    pilot.enter('poisk')
    const point=room.world(port.side*.441,0,poiskHatchZ)
    pilot.position.copy(point)
    assert.equal(pilot.poiskExit(port.normal),port.side)
    assert.equal(pilot.poiskExit(room.axis),undefined)
    view.position.copy(point)
    view.up.copy(room.up)
    view.lookAt(port.center)
    view.updateMatrixWorld()
    assert.equal(interior.visibleFrom(room,view),'poisk')
    // The first hard surface down the centre must be the glass at the
    // back of the viewing tube, beyond the internal pressure cover.
    const hit=pilot.fixtures.get('poisk')!.raycast(point,port.normal,1)
    assert.ok(hit&&hit.distanceTo(port.outside)<.05)
    pilot.exit('poisk',port.side)
    assert.ok(port.normal.dot(pilot.position.clone().sub(port.outside))>1)
    assert.equal(pilot.returnRoom,'poisk')
    assert.ok(pilot.distance<7)
  }
})

test('a Poisk crossing clears the suit, keeps the opposite seal and exposes only the chosen opening',()=>{
  const hull=pilot.fixtures.get('poisk')!,room=modules.poisk
  for(const {normal,side,center} of poiskPorts){
    pilot.enter('poisk')
    const p=pilot.position
    assert.equal(pilot.poiskExit(center.clone().sub(p).normalize()),side)
    const route=new PoiskPassage(true,side,p,pilot.attitude)
    const move=(path:PoiskPassage)=>{
      for(let i=0;i<=144;i++){
        path.sample(path.duration*i/144)
        interior.isolate(path.pressure,0,path.lever,true,side)
        interior.cabins.get('poisk')!.updateWorldMatrix(true,true)
        hull.update()
        assert.ok(!hull.near(path.position,evaClearance),'helmet clearance at '+path.elapsed)
      }
    }
    move(route)
    const eye=room.world(0,0,poiskHatchZ)
    assert.ok(!hull.raycast(eye,normal,1.5))
    assert.ok(hull.raycast(eye,normal.clone().negate(),1.5))
    assert.ok(interior.poiskInboard.visible)
    assert.equal(interior.lighting.daylight.poisk.clear,1)
    pilot.exit('poisk',side)
    pilot.openPoisk=side
    p.copy(route.position)
    const ray=center.clone().sub(p).normalize()
    assert.equal(pilot.poiskEntry(ray),side)
    assert.equal(pilot.poiskEntry(room.axis),undefined)
    assert.equal(pilot.poiskEntry(ray,p.clone().addScaledVector(ray,.5)),undefined)
    const camera=new PerspectiveCamera(73,1.5,.046,200)
    camera.position.copy(p)
    for(const sign of [1,-1]){
      camera.lookAt(p.clone().addScaledVector(ray,sign))
      camera.updateMatrixWorld()
      assert.equal(interior.sightlines.fromPoisk(camera,side),sign===1)
    }
    pilot.openPoisk=0
    const home=new PoiskPassage(false,side,p,route.attitude,1,true)
    assert.equal(home.pressure,1)
    move(home)
    assert.equal(home.pressure,0)
    assert.ok(hull.raycast(eye,normal,1.5))
    interior.isolate(0,0,0,false,side)
    assert.equal(interior.poiskInboard.visible,false)
  }
})

test('the Destiny handwheel controls the external shutter without occluding the bore',()=>{
  const room=modules.destiny,hull=pilot.fixtures.get('destiny')!
  const {mechanisms,lighting}=interior
  const cover=lighting.daylight.worf
  const wheel=mechanisms.rooms.get('destiny')!.find(m=>m.motion.shade===0)!
  const eye=room.world(...windows.worf.eye)
  const knob=wheel.mount.getWorldPosition(new Vector3())
  const select=(point:Vector3)=>mechanisms.resolve(room.id,eye,point.clone().sub(eye).normalize(),hull)
  const tick=(n:number)=>{
    for(let j=0;j<n;j++)mechanisms.update(room.id,.05,eye,hull)
  }
  assert.equal(select(room.world(0,-2.2,deckWindows.destiny!.offset)),undefined)
  assert.equal(select(knob)?.label,'Close lab shutter')
  assert.ok(wheel.toggle(eye))
  tick(44)
  assert.ok(cover.closed>0&&cover.closed<1)
  assert.ok(cover.transmission()>0&&cover.transmission()<1)
  assert.ok(wheel.toggle(eye))
  tick(45)
  assert.equal(cover.closed,0)
  assert.ok(wheel.toggle(eye))
  tick(65)
  assert.equal(select(knob)?.label,'Open lab shutter')
  assert.equal(cover.closed,1)
  assert.equal(wheel.moving,false)
  assert.ok(wheel.parkShade())
  hull.update()
  assert.equal(cover.closed,0)
  assert.equal(wheel.parkShade(),false)
})

test('the red Kibo handwheels can be reached and reversed independently at either window',()=>{
  const room=modules.kibo,hull=pilot.fixtures.get('kibo')!
  const {mechanisms,lighting}=interior
  const shutters=lighting.daylight.kibo
  const panes=windowsOf(room.id)
  const wheels=panes.map((_,i)=>mechanisms.rooms.get(room.id)!.find(m=>m.motion.shade===i)!)
  for(const [i,pane] of panes.entries()){
    const wheel=wheels[i],name=i?'aft':'forward'
    const eye=room.world(...windows.lab.eye).addScaledVector(room.across,pane.center.x-panes[0].center.x)
    const knob=wheel.mount.getWorldPosition(new Vector3())
    const select=(point:Vector3)=>mechanisms.resolve(room.id,eye,point.clone().sub(eye).normalize(),hull)
    const tick=(n:number)=>{
      for(let j=0;j<n;j++)mechanisms.update(room.id,.05,eye,hull)
    }
    assert.equal(select(pane.center.clone().applyMatrix4(room.transform)),undefined)
    assert.equal(select(knob)?.label,'Close '+name+' shutter')
    assert.ok(wheel.toggle(eye))
    tick(38)
    assert.ok(shutters.transmission(i)>0&&shutters.transmission(i)<1)
    assert.equal(shutters.open[1-i],1-i)
    assert.ok(wheel.toggle(eye))
    tick(40)
    assert.equal(shutters.open[i],1)
    assert.ok(wheel.toggle(eye))
    tick(60)
    assert.equal(shutters.open[i],0)
    assert.equal(wheel.moving,false)
    assert.equal(select(knob)?.label,'Open '+name+' shutter')
  }
  assert.deepEqual(shutters.open,[0,0])
  assert.ok(wheels[0].parkShade())
  assert.deepEqual(shutters.open,[1,0])
  assert.ok(!wheels[0].parkShade())
  assert.ok(wheels[1].parkShade())
  hull.update()
  assert.deepEqual(shutters.open,[1,1])
})

test('the inboard Zvezda lid clears the viewing position before travel and returns to its exact stop',()=>{
  const room=modules.zvezda,hull=pilot.fixtures.get('zvezda')!
  const {mechanisms,lighting}=interior
  const lid=mechanisms.rooms.get(room.id)!.find(m=>m.motion.shade===0)!
  const cover=lighting.daylight.service
  const z=deckWindows.zvezda!.offset,eye=room.world(0,-.24,z)
  const pin=lid.mount.getWorldPosition(new Vector3())
  const glass=room.world(0,-1.7,z)
  const pick=(point:Vector3)=>mechanisms.resolve(room.id,eye,point.clone().sub(eye).normalize(),hull)
  const tick=(n:number)=>{
    for(let i=0;i<n;i++)mechanisms.update(room.id,.05,eye,hull)
    assert.ok(lid.mount.getWorldPosition(new Vector3()).distanceTo(pin)<1e-6)
  }
  assert.equal(pick(glass),undefined)
  assert.equal(pick(lid.bounds.getCenter(new Vector3()).applyMatrix4(lid.mount.matrixWorld))?.label,'Close window cover')
  // An observer leaning into the well blocks the swing. Back away
  // to operate it, even if the pilot can already reach the handle.
  assert.ok(!lid.toggle(room.world(...windows.service.eye)))
  assert.ok(lid.toggle(eye))
  tick(14)
  assert.ok(cover.closed>0&&cover.closed<1)
  assert.ok(cover.transmission()>0&&cover.transmission()<1)
  assert.ok(lid.toggle(eye))
  tick(18)
  assert.equal(cover.closed,0)
  assert.ok(lid.toggle(eye))
  tick(30)
  assert.equal(cover.closed,1)
  assert.equal(pick(glass)?.label,'Open window cover')
  assert.equal(lid.moving,false)
  assert.ok(lid.parkShade())
  hull.update()
  assert.equal(cover.closed,0)
  assert.equal(pick(glass),undefined)
  assert.equal(lid.parkShade(),false)
})

test('the shadow lifts off Zvezda’s felt backing before the cover reaches its seat',async()=>{
  const id='zvezda',room=modules[id],poses=lightPoses[id]!
  const local=new Matrix4(),p=new Vector3(),pixel=new Vector2(),chart=new Box2()
  const sectors=new Uint16Array(8)
  // Locate the broad strip behind the hinge using the shipped room
  // geometry. Its two outer edges are both beyond the radius of the lid.
  for(const {mesh,pose} of pilot.fixtures.get(id)!.surfaces){
    if(Array.isArray(mesh.material)||mesh.material.name!=='soft')continue
    const {position,normal,uv1,_irradiance:light}=mesh.geometry.attributes
    local.multiplyMatrices(room.inverse,pose)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(local)
      if(Math.abs(p.y+room.radius-serviceLid.seat)>.0005)continue
      const x=p.x,z=p.z-deckWindows.zvezda!.offset
      if(p.fromBufferAttribute(normal,i).transformDirection(local).y<.999)continue
      // Fast draws the interpolated vertex irradiance. Every sector
      // needs lit points between the shadowed edges of the two trims.
      const r=Math.hypot(x,z)
      if(r>.348&&r<.394&&light.getY(i)>.08)sectors[Math.floor(8+4*Math.atan2(z,x)/Math.PI)%8]++
      if(Math.abs(Math.abs(x)-.4125)>.0005||z<.415)continue
      chart.expandByPoint(pixel.set(uv1.getX(i),uv1.getY(i)))
    }
  }
  assert.ok(sectors.every(n=>n>4),'missing vertex lighting on the window liner '+sectors)
  assert.ok(!chart.isEmpty()&&chart.min.x>0&&chart.max.x<1/poses)
  for(const size of ['surfaces','compact']){
    const file=new URL('../public/interior/light/'+id+'-'+size+'.webp',import.meta.url)
    const {data,info:{width,height}}=await sharp(fileURLToPath(file)).greyscale().raw().toBuffer({resolveWithObject:true})
    const mean=(column:number)=>{
      let sum=0,count=0
      for(let y=Math.ceil(chart.min.y*height)+1;y<chart.max.y*height-2;y++)
        for(let x=Math.ceil(chart.min.x*width)+1;x<chart.max.x*width-2;x++){
          sum+=data[y*width+x+column*width/poses]**2
          count++
        }
      assert.ok(count>256)
      return sum/count
    }
    const parked=mean(0),seated=mean(poses/2),near=mean(poses/2-1),far=mean(poses-1)
    assert.ok(parked<.7*seated,size+' lost the parked shadow')
    assert.ok(near>.85*seated&&far>.85*seated,size+' left a shadow at half travel')
    assert.ok(Math.abs(far-near)<.07*seated,size+' discontinuity crossing the two strips')
  }
})

test('both Poisk shades can be reached, reverse mid-stroke and park clear of the glass',()=>{
  const room=modules.poisk,hull=pilot.fixtures.get('poisk')!
  const {mechanisms,lighting}=interior
  const sky=lighting.daylight.poisk
  for(const [i,port] of poiskPorts.entries()){
    const shade=mechanisms.rooms.get('poisk')!.find(m=>m.motion.shade===i)!
    assert.equal(shade.label,'Close shade '+(i+1))
    const eye=room.world(.37*port.side,0,poiskHatchZ)
    const {pivotX:x,pivotY:y,angle}=poiskShade,c=Math.cos(angle),s=Math.sin(angle)
    const parked=room.world(.99*port.side,y*(1-c)+x*s,poiskHatchZ+port.side*(x*(1-c)-y*s))
    const select=(point:Vector3)=>mechanisms.resolve(room.id,eye,point.clone().sub(eye).normalize(),hull)
    assert.equal(select(port.center),undefined)
    assert.equal(select(parked)?.motion.name,shade.motion.name)
    const tick=(n:number)=>{
      for(let j=0;j<n;j++)mechanisms.update(room.id,.05,eye,hull)
      assert.equal(sky.transmission(1-i),1)
    }
    assert.ok(shade.toggle(eye))
    tick(9)
    assert.ok(sky.transmission(i)>0&&sky.transmission(i)<1)
    assert.ok(shade.toggle(eye))
    tick(10)
    assert.equal(sky.transmission(i),1)
    assert.ok(shade.toggle(eye))
    tick(18)
    assert.equal(select(port.center)?.label,'Open shade '+(i+1))
    assert.equal(sky.transmission(i),0)
    // The truss preset restores just the selected shade, even if moving.
    assert.ok(shade.toggle(eye))
    tick(4)
    assert.ok(shade.parkShade())
    hull.update()
    assert.equal(sky.transmission(i),1)
    assert.equal(shade.moving,false)
    assert.equal(shade.parkShade(),false)
    const point=hull.raycast(eye,port.normal,1)!
    assert.ok(Math.abs(point.sub(room.center).dot(port.normal)-poiskGlass.front)<.005)
  }
})

test('both Kibo windows can be approached over the airlock without hitting the camera or bags',()=>{
  const room=modules.kibo,hull=pilot.fixtures.get('kibo')!
  const start=room.world(0,.63,2.55)
  for(const pane of windowsOf('kibo')){
    const eye=room.world(pane.center.x,windows.lab.eye[1],windows.lab.eye[2])
    for(let i=0;i<=80;i++){
      const point=start.clone().lerp(eye,i/80)
      assert.ok(accessible(point))
      assert.equal(hull.near(point,bodyRadius),undefined,'obstruction approaching Kibo window '+pane.center.x+' at step '+i)
    }
    const glass=room.world(pane.center.x,pane.center.y,pane.center.z)
    const hit=hull.raycast(eye,glass.clone().sub(eye).normalize())
    assert.ok(hit&&hit.distanceTo(glass)<.001)
  }
})

test('each observation preset is clear of equipment and looks through a real pane',()=>{
  const camera=new PerspectiveCamera(76,1.6,.021,800)
  const ray=new Raycaster()
  for(const id of windowIds){
    const view=windows[id]
    pilot.observe(view)
    const room=pilot.room
    assert.equal(room.id,view.room,id)
    assert.ok(accessible(pilot.position),id)
    const hull=pilot.fixtures.get(room.id)!
    assert.equal(hull.near(pilot.position,bodyRadius),undefined,id)
    camera.position.copy(pilot.position)
    camera.quaternion.copy(pilot.attitude)
    camera.zoom=pilot.zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    assert.equal(interior.visibleFrom(room,camera),room.id,id)
    ray.set(pilot.position,pilot.forward)
    const hit=ray.intersectObject(interior.cabins.get(room.id)!)[0]
    assert.ok(hit&&hit.object instanceof Mesh&&hit.object.material.transparent,id)
  }
})

test('the diagonal raceways and both ends of the berth ring close the gaps in Harmony',()=>{
  const room=modules.harmony,hull=pilot.fixtures.get('harmony')!
  for(const sx of [-1,1])for(const sy of [-1,1]){
    // Sweep both the narrow channel between doors and the deep corner
    // where the full-size raceway meets the shorter crew-quarter cover.
    for(let i=0;i<23;i++)for(let j=0;j<9;j++){
      const z=-room.length/2+.025+i*.064
      const origin=room.world(0,0,z)
      const ray=room.world(sx*(.8+.05*j),sy*(1.2-.05*j),z).sub(origin).normalize()
      assert.ok(hull.raycast(origin,ray,2.1),'open diagonal at '+[sx,sy,z,j])
    }
    const origin=room.world(0,0,.51)
    for(let i=0;i<11;i++)for(let j=0;j<11;j++){
      const ray=room.world(sx*(.704+.048*i),sy*(.704+.048*j),quarterZ+quarterWidth/2).sub(origin).normalize()
      assert.ok(hull.raycast(origin,ray,4.4),'open return at '+[sx,sy,i,j])
    }
  }
})

test('each Harmony berth has its own three-stop fan control facing the occupant',()=>{
  const q=interior.quarters,room=modules.harmony,hull=pilot.fixtures.get('harmony')!
  const mechanisms=interior.mechanisms
  const dials=mechanisms.rooms.get(room.id)!.filter(m=>m.motion.fan!==undefined)
  assert.equal(dials.length,4)
  for(const [i,door] of q.doors.entries()){
    const dial=dials.find(p=>p.motion.fan===i)!
    const {berth}=door
    const eye=berth.world(room,hatchX,hatchY,-.643)
    const center=dial.origin.clone().applyMatrix4(room.transform)
    const aim=center.clone().sub(eye).normalize()
    const offset=berth.world(room,.042,.708,-.157).sub(eye).normalize()
    const aisle=berth.world(room,hatchX,hatchY,.613)
    assert.equal(mechanisms.resolve(room.id,aisle,center.clone().sub(aisle).normalize(),hull),undefined)
    assert.equal(dial.fraction,.5)
    const controls=[
      ['Set fan high',1],['Set fan low',0],['Set fan medium',.5],
    ] as const
    for(const [label,to] of controls){
      assert.equal(mechanisms.resolve(room.id,eye,aim,hull)?.label,label,berth.name+' dial')
      assert.equal(mechanisms.resolve(room.id,eye,offset,hull),dial,berth.name+' fan scale')
      assert.ok(dial.toggle(eye))
      assert.equal(dial.toggle(eye),false,'finish the current turn first')
      for(let j=0;dial.moving&&j<24;j++)mechanisms.update(room.id,.025,eye,hull)
      assert.equal(dial.moving,false)
      assert.equal(dial.fraction,to)
      assert.ok(Math.abs(dial.mount.quaternion.angleTo(new Quaternion())-2.34*to)<1e-6)
      for(const other of dials)if(other!==dial)assert.equal(other.fraction,.5)
    }
  }
})

test('open, enter, close and leave each of the four crew quarters in Harmony',()=>{
  const q=interior.quarters,room=modules.harmony,hull=pilot.fixtures.get('harmony')!
  assert.equal(q.doors.length,4)
  const settle=()=>{
    for(let i=0;i<600&&(pilot.traveling||q.doors.some(leaf=>leaf.moving));i++){
      pilot.tick(idle,1/45)
      assert.ok(accessible(pilot.position))
      assert.equal(hull.near(pilot.position,bodyRadius-.002),undefined)
    }
    assert.ok(!pilot.traveling)
  }
  for(const door of q.doors){
    const {berth}=door
    const center=berth.world(room)
    const point=berth.world(room,hatchX,hatchY,.665)
    const aim=(to=center)=>to.clone().sub(pilot.position).normalize()
    const action=(to=center)=>q.resolve(pilot.position,aim(to),hull)
    pilot.enter('harmony')
    pilot.position.copy(point)
    if(!door.open){
      assert.equal(action()?.door,door)
      assert.equal(action()?.kind,'switch')
      const panel=hull.raycast(pilot.position,aim(),1)
      assert.ok(panel&&panel.distanceTo(center)<.1)
      assert.ok(door.toggle(pilot.position))
      settle()
    }
    assert.equal(action()?.kind,'enter',berth.name)
    assert.ok(!hull.raycast(pilot.position,aim(),1.12))
    assert.ok(!door.toggle(center))
    pilot.useBerth(door,true)
    settle()
    assert.equal(pilot.berth,door)
    assert.ok(berth.local(room,pilot.position).z<-.62)
    assert.equal(action()?.kind,'leave')
    assert.equal(action(berth.world(room,hatchX+.36,hatchY,0))?.kind,'switch')
    for(const side of [-1,1])assert.equal(action(berth.world(room,hatchX+side*.347,hatchY,-.327))?.kind,'switch')
    assert.ok(door.toggle(pilot.position))
    settle()
    assert.equal(action()?.kind,'switch')
    assert.ok(!door.open)
    for(const [i,leaf] of leaves.entries()){
      const x=leaf.x+(i===0?1:-1)*(leaf.width-.057)
      for(const s of [-1,1]){
        const origin=berth.world(room,x,hatchY,s*.21)
        const ray=berth.world(room,x,hatchY,0).sub(origin).normalize()
        const grip=hull.raycast(origin,ray,.23)
        assert.ok(grip&&s*(berth.local(room,grip).z+.019)>.04,'recessed latch on each side of both leaves')
      }
    }
    pilot.glide('columbus')
    settle()
    assert.ok(door.clear)
    assert.equal(pilot.room.id,'columbus')
    pilot.enter('harmony')
    pilot.position.copy(point)
    pilot.useBerth(door,true)
    settle()
    pilot.useBerth(door,false)
    settle()
    assert.equal(pilot.berth,undefined)
    assert.ok(pilot.position.distanceTo(point)<.04)
    if(berth.name!=='Port'){
      assert.ok(door.toggle(pilot.position))
      settle()
    }
  }
})


test('curved hatch linings and tunnel walls carry their own fine light map',async()=>{
  // Vertex light alone draws each triangle of these broad surfaces.
  const p=new Vector3(),a=new Vector3(),local=new Matrix4()
  for(const [id,name,z,low,high,minimum] of [
    ['cupola','soft',[-1.35,-.66],.55,.76,8000],
    ['crewlock','paint',[-.8,.8],.846,.851,1800],
    ['poisk','soft',[-1.4,1.4],.9,1.13,9000],
    ['beam','rubber',[-1.4,1.4],.9,1.37,50000],
  ] as const){
    const room=modules[id]
    const {width,height}=await sharp(fileURLToPath(new URL('../public/interior/light/'+id+'-surfaces.webp',import.meta.url))).metadata()
    let mapped=0,coarse=0
    for(const {mesh,pose} of pilot.fixtures.get(id)!.surfaces){
      if(Array.isArray(mesh.material)||mesh.material.name!==name)continue
      local.multiplyMatrices(room.inverse,pose)
      const {position,uv1}=mesh.geometry.attributes
      if(!uv1)continue
      const index=mesh.geometry.index!
      for(let j=0;j<index.count;j+=3){
        const ids=[0,1,2].map(k=>index.getX(j+k))
        if(!ids.every(i=>{
          p.fromBufferAttribute(position,i).applyMatrix4(local)
          return p.z>z[0]&&p.z<z[1]&&Math.hypot(p.x,p.y)>low&&Math.hypot(p.x,p.y)<high
        })||!ids.every(i=>uv1.getX(i)>0))continue
        mapped++
        const [i,k]=ids
        const span=p.fromBufferAttribute(position,i).applyMatrix4(local)
          .distanceTo(a.fromBufferAttribute(position,k).applyMatrix4(local))
        const texels=Math.hypot((uv1.getX(i)-uv1.getX(k))*width,(uv1.getY(i)-uv1.getY(k))*height)
        if(span>.02&&span/texels>.0095)coarse++
      }
    }
    assert.ok(mapped>minimum,id+' has only '+mapped+' mapped faces')
    assert.ok(coarse<mapped*.01,id+' has '+coarse+' coarse faces')
  }
})

test('sewn bags carry unbroken material coordinates and dimensions in the exported cabin',()=>{
  for(const id of ['kibo','columbus','leonardo'] as const){
    let count=0,interiorPoints=0
    const corners=new Set<number>()
    interior.cabins.get(id)!.traverse(o=>{
      if(!(o instanceof Mesh))return
      const a=o.geometry.getAttribute('_sewn')
      if(!a)return
      for(const material of [o.material].flat())assert.equal(material.name,'soft')
      assert.equal(a.itemSize,4)
      assert.equal(a.count,o.geometry.attributes.position.count)
      for(let i=0;i<a.count;i++){
        const w=(a.getZ(i)*255/160)**2,h=(a.getW(i)*255/160)**2
        if(w===0&&h===0)continue
        assert.ok(w>.001&&h>.001&&w<2.56&&h<2.56)
        const x=a.getX(i),y=a.getY(i)
        if((x===0||x===1)&&(y===0||y===1))corners.add(x+2*y)
        if(x>0&&x<1&&y>0&&y<1)interiorPoints++
        count++
      }
    })
    assert.equal(corners.size,4,id)
    assert.ok(count>0&&interiorPoints>count/3,id)
  }
})

test('the cabin model leaves all laptop display faces and work lamps unobstructed',()=>{
  let count=0
  for(const room of cabins){
    const hull=pilot.fixtures.get(room.id)!
    const model=interior.cabins.get(room.id)!.children[0]
    const screens=model.userData.displays as ConsoleLocation[]
    const work=(model.userData.work??[]) as ConsoleLocation[]
    assert.ok(work.length<=1)
    for(const info of [...screens,...work]){
      const c=room.world(...info.at)
      const n=new Vector3(...info.normal).applyQuaternion(room.rotation)
      const y=new Vector3(...info.up).applyQuaternion(room.rotation)
      const x=y.clone().cross(n)
      // Sample rays alone can miss the tip of a support bracket or
      // a narrow lead. Check the entire readout and 58 mm of clearance.
      const pose=new Matrix4().makeBasis(x,y,n).setPosition(c)
      const clear=new Box3(new Vector3(-.47*info.width,-.47*info.height,.00035),
        new Vector3(.47*info.width,.47*info.height,.058))
      for(const surface of hull.surfaces){
        const toModel=surface.inverse.clone().multiply(pose)
        assert.ok(!surface.tree.intersectsBox(clear,toModel),room.name+' obstruction at '+info.at.join('/'))
      }
      const toward=n.clone().negate()
      for(const u of [-.45,-.25,0,.25,.45])for(const v of [-.44,0,.44]){
        const pt=c.clone().addScaledVector(x,u*info.width).addScaledVector(y,v*info.height)
        const eye=pt.clone().addScaledVector(n,.063)
        assert.equal(hull.raycast(eye,toward,.062,.001),undefined,room.name+' at '+info.at.join('/'))
      }
      count++
    }
  }
  assert.ok(count>=20)
})

test('the T2 console faces the runner and is reachable past the rail from the aisle',()=>{
  const room=modules.tranquility,hull=pilot.fixtures.get(room.id)!
  const model=interior.cabins.get(room.id)!.children[0]
  const display=(model.userData.displays as ConsoleLocation[]).find(site=>site.channel===feed.treadmill)!
  const center=room.world(...display.at),up=new Vector3(...display.up).applyQuaternion(room.rotation)
  const normal=new Vector3(...display.normal).applyQuaternion(room.rotation)
  const side=up.clone().cross(normal)
  assert.ok(up.dot(room.across)>.96&&normal.dot(room.up)>.96)
  for(const eye of [room.world(.172,.01,-1.923),room.world(.037,.026,-1.784)]){
    assert.ok(accessible(eye)&&!hull.near(eye,bodyRadius))
    for(const x of [-.46,0,.46])for(const y of [-.45,0,.45]){
      const ray=center.clone().addScaledVector(side,x*display.width).addScaledVector(up,y*display.height).sub(eye)
      const reach=ray.length()
      assert.ok(reach<1.1&&!hull.raycast(eye,ray.normalize(),reach-.01))
    }
  }
})

test('the Unity galley lamp is reachable from the aisle and aims at the tabletop',()=>{
  const room=modules.unity,hull=pilot.fixtures.get(room.id)!
  const model=interior.cabins.get(room.id)!.children[0]
  const [source]=model.userData.work as ConsoleLocation[]
  const lamp=new WorkLight(source,new ScreenLight(source.channel,source.work))
  lamp.housing.applyMatrix4(room.transform)
  lamp.housing.updateMatrixWorld(true)
  const center=room.world(...source.at),normal=new Vector3(...source.normal).applyQuaternion(room.rotation)
  for(const eye of [room.world(.01,.382,-1.232),room.world(.044,.062,-.37),room.world(.057,.037,-1.31),
    room.world(.12,.18,-1.606),room.world(-.016,-.02,-1.73)]){
    assert.ok(accessible(eye)&&!hull.near(eye,bodyRadius))
    assert.ok(lamp.hit(new Raycaster(eye,center.clone().sub(eye).normalize(),.002,1.46),hull))
  }
  const hit=hull.contact(center,normal,2)
  assert.ok(hit&&hit.point.distanceTo(room.world(-.658,-.124,-1.703))<.03)
})

test('the ARED lamp is reachable from the aisle and lights both foot pads past the lift bar',()=>{
  const room=modules.tranquility,hull=pilot.fixtures.get(room.id)!
  const model=interior.cabins.get(room.id)!.children[0]
  const [source]=model.userData.work as ConsoleLocation[]
  const lamp=new WorkLight(source,new ScreenLight(source.channel,source.work))
  lamp.housing.applyMatrix4(room.transform)
  lamp.housing.updateMatrixWorld(true)
  const center=room.world(...source.at),normal=new Vector3(...source.normal).applyQuaternion(room.rotation)
  for(const eye of [room.world(0,-.135,1.075),room.world(.343,0,1.28),room.world(-.417,.011,.799)]){
    assert.ok(accessible(eye)&&!hull.near(eye,bodyRadius))
    const pick=new Raycaster(eye,center.clone().sub(eye).normalize(),.002,1.46)
    assert.ok(lamp.hit(pick,hull))
  }
  for(const x of [-.316,.316]){
    const pad=room.world(x,.994,.826),ray=pad.clone().sub(center).normalize()
    const hit=hull.contact(center,ray,2)
    assert.ok(ray.dot(normal)>.87&&hit&&hit.point.distanceTo(pad)<.001)
  }
})

test('only a ray through the D-shaped EVA hatch can leave Quest by touch',()=>{
  pilot.enter('crewlock')
  const room=modules.crewlock
  const toward=(x:number,y:number)=>room.world(x,-.631,questOffset-y).sub(pilot.position).normalize()
  assert.ok(pilot.questExit(pilot.forward))
  assert.ok(pilot.questExit(toward(.3,.3)))
  assert.ok(!pilot.questExit(toward(0,-.49)))
  assert.ok(!pilot.questExit(toward(.421,.392)))
  assert.ok(!pilot.questExit(room.up))
  assert.ok(!pilot.questExit(room.axis))
  pilot.enter('quest')
  assert.ok(!pilot.questExit(room.up.clone().negate()))
  pilot.exit('quest')
  assert.equal(pilot.returnRoom,'crewlock')
})

test('the Quest hinge turns on its pin without sweeping into the seal, controls or suit hoses',async()=>{
  const hull=pilot.fixtures.get('crewlock')!,cabin=interior.cabins.get('crewlock')!
  const lever=hull.surfaces.filter(s=>interior.hatch.lever.getObjectById(s.mesh.id))
  const moving=hull.surfaces.filter(s=>interior.hatch.door.getObjectById(s.mesh.id))
  const leaf=moving.filter(s=>!lever.includes(s))
  const fixed=hull.surfaces.filter(s=>!moving.includes(s))
  const hardware=moving.filter(s=>lever.includes(s)||interior.hatch.back.getObjectById(s.mesh.id))
  const plug=new Hull(),meshes:Mesh[]=[]
  interior.inboard.traverse(o=>{if(o instanceof Mesh)meshes.push(o)})
  assert.ok(lever.length&&leaf.length&&fixed.length&&meshes.length)
  const transform=new Matrix4()
  const clear=(a:Hull['surfaces'],b:Hull['surfaces'],name:string)=>{
    for(const x of a)for(const y of b){
      if(!x.bounds.intersectsBox(y.bounds))continue
      transform.multiplyMatrices(x.inverse,y.pose)
      assert.ok(!x.tree.bvhcast(y.tree,transform,{
        intersectsTriangles:(u,v)=>u.intersectsTriangle(v,undefined,true),
      }),name)
    }
  }
  const pose=(pressure:number,lock:number,active=true)=>{
    interior.isolate(pressure,0,lock,active)
    cabin.updateMatrixWorld(true)
    hull.update()
  }
  try{
    pose(0,0)
    // This temporary hatch is absent from the navigation hull.
    await plug.prepare(meshes)
    clear(fixed,plug.surfaces,'inboard hatch or ventilation duct')
    // One full turn plus 80 degrees. Check both knobs against the
    // fittings, and the retracting cams against the fixed coaming.
    for(let i=0;i<=88;i++){
      pose(0,i/88)
      clear(lever,leaf,'lock lever at '+i)
      clear(hardware,fixed,'latch at '+i)
    }
    for(let i=0;i<=36;i++){
      pose(i/36,1)
      clear(moving,fixed,'pressure hatch at '+i)
    }
  }finally{
    pose(0,0,false)
    plug.release()
  }
})

test('the Quest crank drives all six latches clear and the open door receives cabin light',()=>{
  const {door,lever,back}=interior.hatch
  const cranks=back.children.filter(group=>group.children[0].userData.hatch.bearing)
  const rods=back.children.filter(group=>group.children[0].userData.hatch.throw)
  assert.equal(cranks.length,13)
  assert.equal(rods.length,13)
  const point=new Vector3(),toDoor=new Matrix4()
  // Check the delivered mesh, including the rollers on the latch tips.
  const engaged=()=>{
    door.updateWorldMatrix(true,true)
    toDoor.copy(back.matrixWorld).invert()
    return cranks.filter(group=>{
      let overlaps=false
      group.traverse(mesh=>{
        if(!(mesh instanceof Mesh))return
        const position=mesh.geometry.getAttribute('position')
        const frame=toDoor.clone().multiply(mesh.matrixWorld)
        for(let i=0;i<position.count;i++){
          point.fromBufferAttribute(position,i).applyMatrix4(frame)
          if(!withinOpening(point.x,point.z-questOffset)){
            overlaps=true
            break
          }
        }
      })
      return overlaps
    }).length
  }
  const readings=()=>{
    const values:number[]=[]
    back.traverse(mesh=>{
      if(!(mesh instanceof Mesh))return
      const light=mesh.geometry.getAttribute('_irradiance')
      for(let i=0;i<light.count;i++)values.push(light.getY(i))
    })
    return values
  }
  try{
    interior.isolate(0,0,0,true)
    assert.equal(engaged(),6)
    assert.equal(back.visible,false)
    const shut=readings()
    for(let i=1;i<=16;i++){
      interior.isolate(0,0,i/16,true)
      assert.ok(Math.abs(lever.rotation.y*180/Math.PI-440*i/16)<1e-6)
      for(const group of rods){
        // The bar and the end of either parallel crank must describe
        // the same arc. The bar itself never rotates or changes length.
        const [x,y]=group.children[0].userData.hatch.throw
        const pin=new Vector3(x,0,-y)
        const eye=pin.clone().add(group.position)
        for(const bearing of cranks)assert.ok(point.copy(pin).applyQuaternion(bearing.quaternion).distanceTo(eye)<1e-7)
      }
    }
    assert.equal(engaged(),0)
    interior.isolate(1,0,1,true)
    assert.ok(back.visible)
    assert.equal(engaged(),0)
    const lit=readings()
    assert.ok(lit.filter((v,i)=>v>shut[i]+.02).length>lit.length*.2)
    interior.isolate(0,0,0,true)
    assert.deepEqual(readings(),shut)
  }finally{
    interior.isolate(0,0,0,false)
    door.updateWorldMatrix(true,true)
  }
})

test('the Quest passage stays clear of the actual pressure leaf, lever and frame',()=>{
  const lock=pilot.fixtures.get('crewlock')!
  try{
    for(const outward of [true,false]){
      if(outward)pilot.enter('crewlock')
      else pilot.exit('quest')
      const route=new Passage(outward,pilot.position,pilot.attitude)
      const eye=pilot.position.clone(),rotation=pilot.attitude.clone()
      let crossings=0,inside=!route.outside
      for(let i=0;i<=320;i++){
        route.sample(route.duration*i/320)
        if(route.pressure>0)assert.equal(route.lever,1,'swing only with latches retracted')
        if(route.cover>0)assert.equal(route.pressure,1,'blanket moves clear of the open leaf')
        if(route.outside===inside){
          assert.equal(route.pressure,1)
          assert.equal(route.cover,1)
          crossings++
          inside=!route.outside
        }
        interior.isolate(route.pressure,route.cover,route.lever,true)
        interior.cabins.get('crewlock')!.updateMatrixWorld(true)
        lock.update()
        assert.ok(interior.inboard.visible)
        assert.ok(!lock.near(route.position,bodyRadius),'pressure leaf at '+route.elapsed)
        assert.ok(route.position.distanceTo(eye)<.087,'smooth position at '+route.elapsed)
        assert.ok(rotation.angleTo(route.attitude)<.063,'smooth turn at '+route.elapsed)
        eye.copy(route.position)
        rotation.copy(route.attitude)
      }
      assert.equal(crossings,1)
      assert.equal(route.outside,outward)
      assert.equal(route.lever,Number(outward))
      assert.equal(route.pressure,Number(outward))
      assert.equal(route.cover,0)
      if(!outward){
        pilot.enter('crewlock')
        assert.ok(pilot.position.distanceTo(eye)<1e-6)
        assert.ok(rotation.angleTo(pilot.attitude)<1e-6)
      }
    }
  }finally{
    interior.isolate(0,0,0,false)
    interior.cabins.get('crewlock')!.updateMatrixWorld(true)
    lock.update()
  }
  assert.ok(!interior.inboard.visible)
})


test('both TORU screens and their corners are visible from the service module aisle',()=>{
  const room=modules.zvezda
  const screens=interior.cabins.get(room.id)!.children[0].userData.displays as ConsoleLocation[]
  const hull=pilot.fixtures.get(room.id)!
  for(const channel of [feed.simvol,feed.klest]){
    const screen=screens.find(d=>d.channel===channel)
    assert.ok(screen)
    const n=new Vector3(...screen.normal).applyQuaternion(room.rotation)
    const up=new Vector3(...screen.up).applyQuaternion(room.rotation)
    const east=up.clone().cross(n)
    const center=room.world(...screen.at)
    const eye=center.clone().addScaledVector(n,.721)
    assert.ok(accessible(eye))
    assert.equal(hull.near(eye,bodyRadius),undefined)
    for(const x of [-.47,0,.47])for(const y of [-.47,0,.47]){
      const ray=center.clone().addScaledVector(east,x*screen.width).addScaledVector(up,y*screen.height).sub(eye)
      const distance=ray.length()
      assert.equal(hull.raycast(eye,ray.normalize(),distance-.003),undefined,'Channel '+channel+' at '+x+' '+y)
    }
  }
})

test('the mounted camera can be reached and its optical axis clears both edges of window 5',()=>{
  const room=modules.cupola
  const shell=interior.cabins.get(room.id)!.children[0]
  const screens=shell.userData.displays as ConsoleLocation[]
  const screen=screens.find(d=>d.channel===feed.viewfinder)
  assert.ok(screen)
  const n=new Vector3(...screen.normal).applyQuaternion(room.rotation)
  const up=new Vector3(...screen.up).applyQuaternion(room.rotation)
  const panel=new Mesh()
  panel.position.copy(room.world(...screen.at))
  panel.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(n),up,n))
  panel.scale.set(screen.width,screen.height,1)
  const camera=new PerspectiveCamera(verticalAngle,1.5,.009,187)
  const hull=pilot.fixtures.get(room.id)!
  const button=new Mesh()
  placeRelease(button,panel)
  for(const aspect of [.49,1,1.6]){
    const view=shootingPosition(panel,aspect)
    assert.equal(hull.near(view.eye,bodyRadius),undefined)
    assert.ok(accessible(view.eye))
    const point=(at:Vector3)=>new Raycaster(view.eye,at.clone().sub(view.eye).normalize())
    assert.ok(releaseHit(button,point(button.position),hull))
    assert.ok(!releaseHit(button,point(panel.position),hull))
    camera.position.copy(view.eye)
    camera.quaternion.copy(view.attitude)
    camera.fov=cabinFov(aspect)
    camera.aspect=aspect
    camera.zoom=view.zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for(const p of [panel.position,button.position]){
      const screen=p.clone().project(camera)
      assert.ok(Math.abs(screen.x)<.87&&Math.abs(screen.y)<.7)
    }
  }
  alignViewfinder(camera,panel)
  const eye=panel.position.clone().addScaledVector(n,.264)
  assert.equal(hull.near(eye,bodyRadius),undefined)
  const aim=camera.getWorldDirection(new Vector3())
  assert.equal(hull.raycast(eye,aim,.258),undefined)
  const pane=windowsOf(room.id)[4]
  const start=camera.position.clone().applyMatrix4(room.inverse)
  const direction=aim.transformDirection(room.inverse)
  const side=pane.up.clone().cross(pane.outward)
  for(const depth of [0,pane.depth]){
    const target=pane.center.clone().addScaledVector(pane.outward,-depth)
    const d=target.clone().sub(start).dot(pane.outward)/direction.dot(pane.outward)
    assert.ok(d>.022)
    const offset=start.clone().addScaledVector(direction,d).sub(target)
    const v=.5+offset.dot(pane.up)/pane.height
    const halfWidth=.5*(pane.bottom+(pane.top-pane.bottom)*v)
    assert.ok(v>.05&&v<.95)
    assert.ok(Math.abs(side.dot(offset))<halfWidth-.012)
  }
})

test('cupola hardware leaves room to lean under the central pane in every direction',()=>{
  const hull=pilot.fixtures.get('cupola')!
  for(const r of [0,.125,.215])for(let i=0;i<60;i++){
    const a=Math.PI*i/30
    const eye=modules.cupola.world(r*Math.cos(a),r*Math.sin(a),.169)
    assert.equal(hull.near(eye,bodyRadius),undefined,'direction '+i+' radius '+r)
  }
})

test('the seven physical knobs can be operated from the Cupola hatch',()=>{
  pilot.enter('cupola')
  const controls=interior.shutterControls,shutters=new Shutters()
  const hull=pilot.fixtures.get('cupola')!
  assert.equal(controls.wheels.length,7)
  for(const angle of [1,.8,.2,0,1]){
    shutters.all(angle,true)
    assert.ok(controls.update(shutters))
    assert.ok(!controls.update(shutters))
    hull.update()
    for(const i of shutterIndices){
      const face=spindles[i].face
      const wheel=controls.wheels[i]
      assert.ok(wheel.localToWorld(new Vector3(0,0,.031)).distanceTo(face)<1e-6)
      const dir=face.clone().sub(pilot.position).normalize()
      const hit=hull.raycast(pilot.position,dir)
      assert.ok(hit&&hit.distanceTo(face)<.012,'visible knob '+(i+1))
      assert.equal(controls.resolve(pilot.position,dir,hull),i)
    }
    assert.equal(controls.resolve(pilot.position,pilot.forward,hull),undefined)
  }
})

test('tracking clears the Cupola retaining ring and stays behind the actual glazing',()=>{
  const dome=interior.cabins.get('cupola')!
  const hull=pilot.fixtures.get('cupola')!
  const orbit=new Orbit()
  const search=new PassFinder(orbit)
  const time=Date.parse('2026-12-24T12:43:00Z')
  const ray=new Raycaster()
  for(const target of landmarks.slice(0,10)){
    for(const pass of search.find(target,time)){
      const observation=new Observation(pass)
      for(const t of [pass.from,pass.when,pass.until]){
        assert.ok(observation.aim(pilot,orbit.frame(t)))
        assert.equal(hull.near(pilot.position,bodyRadius),undefined,target.name)
        assert.ok(!hull.obstruction(pilot.position,observation.lens,.038),target.name+' lens clearance')
        ray.set(observation.lens,pilot.forward)
        const hit=ray.intersectObject(dome)[0]
        assert.ok(hit&&hit.object instanceof Mesh&&hit.object.material.transparent,target.name)
      }
    }
  }
})

test('first-person flight can pass every occupied workstation at both speeds',async()=>{
  const crew=await stationOperators(interior,true)
  assert.equal(crew.length,3)
  let time=0
  const dt=1/30
  try{
    for(const job of crew){
      const {site,profile}=job,{room}=site
      const z=room.local(new Vector3().setFromMatrixPosition(site.transform)).z
      const hull=pilot.fixtures.get(room.id)!
      pilot.crew.set(room.id,new CrewAisle(site,profile))
      for(const sign of [-1,1])for(const fast of [false,true]){
        pilot.enter(room.id)
        pilot.position.copy(room.world(0,0,z-sign*2))
        pilot.target.setFromRotationMatrix(new Matrix4().lookAt(pilot.position,room.world(0,0,z+sign*2),room.up))
        pilot.attitude.copy(pilot.target)
        const input=controls()
        input.key=(...keys)=>keys.includes('KeyW')||fast&&keys.includes('ShiftLeft')?1:0
        const label=site.person+' '+sign+(fast?' fast':' normal')
        for(let i=0;i<6/dt&&(room.local(pilot.position).z-z)*sign<1.62;i++){
          job.update(time+=dt)
          pilot.tick(input,dt)
          assert.ok(accessible(pilot.position),label+' out of bounds')
          assert.ok(profile.gap(pilot.position)>bodyRadius-.003,label+' crew contact')
          assert.ok(!hull.near(pilot.position,bodyRadius-.003),label+' fixture contact')
          assert.equal(pilot.traveling,undefined)
        }
        assert.ok((room.local(pilot.position).z-z)*sign>=1.62,label+' obstructed aisle')
      }
    }
  }finally{pilot.crew.clear()}
})

for(const [hz,aspect,offset] of [
  [30,1.644],[23,.475],[16,.545],[40,.482],
  [30,1.62,0],[23,.475,-1],[16,.545,1],
] as const){
  const manual=offset===undefined?undefined:{input:go,offset}
  const travel=manual?'manual':'guided'
  test('third-person '+travel+' hatch clearance at '+hz+' Hz, aspect '+aspect,async()=>{
    const crew=await stationOperators(interior,aspect<1)
    for(const {site,profile} of crew)pilot.crew.set(site.room.id,new CrewAisle(site,profile))
    try{
      cabinTravel(await crewModel('flight'),pilot,idle,hz,aspect,crew,manual)
    }finally{pilot.crew.clear()}
  })
}
test('both heels clear the PMA-1 packs while turning into Rassvet at high refresh rates',async()=>{
  const door=modules.zarya.openings.find(h=>h.destination===modules.rassvet)!
  for(const hz of [60,90,144]){
    cabinTravel(await crewModel('flight'),pilot,idle,hz,1.6,[],undefined,door)
  }
})

test('the combustion chamber can be inspected and its cover stops before contact',()=>{
  const {destiny}=modules
  const hull=pilot.fixtures.get('destiny')!,actuators=interior.mechanisms
  const lid=actuators.rooms.get('destiny')!.find(o=>o.motion.name==='CIR chamber')!
  const eye=destiny.world(0,0,labPitch*.5)
  const blocked=destiny.world(-.498,-.028,labPitch*.5)
  const direction=destiny.across.clone().negate()
  const pick=(eye:Vector3,ray:Vector3)=>actuators.resolve('destiny',eye,ray,hull)
  const tick=(p:Vector3)=>actuators.update('destiny',1/25,p,hull)
  const depth=()=>hull.raycast(eye,direction,1.5)!.distanceTo(eye)
  const shut=depth()
  assert.equal(pick(eye,direction),lid)
  assert.equal(lid.label,'Open chamber')
  assert.equal(pick(eye,destiny.up),undefined)
  assert.equal(lid.toggle(blocked),false)
  assert.equal(lid.toggle(eye),true)
  for(let i=0;i<8;i++)tick(eye)
  for(let i=0;i<70&&lid.moving;i++){
    tick(blocked)
    assert.equal(hull.near(blocked,bodyRadius),undefined)
  }
  assert.ok(lid.fraction>0&&lid.fraction<1&&!lid.moving)
  assert.ok(lid.toggle(eye))
  for(let i=0;i<70&&lid.moving;i++)tick(eye)
  assert.equal(lid.fraction,0)
  assert.ok(lid.toggle(eye))
  const moving=hull.surfaces.filter(a=>lid.mount.getObjectById(a.mesh.id))
  const fixed=hull.surfaces.filter(a=>!lid.mount.getObjectById(a.mesh.id))
  assert.ok(moving.length&&fixed.length)
  for(let i=0;i<70&&lid.moving;i++){
    tick(eye)
    for(const a of moving)for(const b of fixed){
      if(!a.bounds.intersectsBox(b.bounds))continue
      const transform=a.inverse.clone().multiply(b.pose)
      assert.ok(!a.tree.bvhcast(b.tree,transform,{
        intersectsTriangles:(u,v)=>u.intersectsTriangle(v),
      }),'door touches frame at '+lid.fraction)
    }
  }
  assert.equal(lid.fraction,1)
  assert.ok(depth()-shut>.128)
  assert.equal(pick(eye,direction),undefined)
  const center=lid.bounds.getCenter(new Vector3()).applyMatrix4(lid.mount.matrixWorld)
  assert.equal(pick(eye,center.sub(eye).normalize())?.label,'Close chamber')
  assert.ok(lid.toggle(eye))
  for(let i=0;i<70&&lid.moving;i++)tick(eye)
  assert.equal(lid.fraction,0)
  assert.ok(Math.abs(depth()-shut)<.0001)
})


function advance(part:Mechanism,eye:Vector3,check=true){
  const {id}=part,mechanisms=interior.mechanisms,hull=pilot.fixtures.get(id)!
  const owners=new Map<Mesh,Mechanism>()
  for(const item of [part,...part.followers])item.mount.traverse(o=>{
    if(o instanceof Mesh)owners.set(o,item)
  })
  const active=hull.surfaces.filter(f=>owners.has(f.mesh))
  const others=hull.surfaces.filter(f=>!owners.has(f.mesh))
  const xf=new Matrix4()
  assert.ok(part.toggle(eye),part.motion.name)
  for(let i=0;i<=Math.ceil(part.motion.seconds/.046)&&part.moving;i++){
    mechanisms.update(id,.046,eye,hull)
    if(!check)continue
    for(const [index,own] of active.entries()){
      const member=owners.get(own.mesh)!
      assert.equal(member.fraction,part.fraction)
      const checkWith=part.followers.length?[...others,...active.slice(0,index)]:others
      for(const other of checkWith){
        if(owners.get(other.mesh)===member||!own.bounds.intersectsBox(other.bounds))continue
        xf.copy(own.inverse).multiply(other.pose)
        const hit=own.tree.bvhcast(other.tree,xf,{intersectsTriangles:(a,b)=>a.intersectsTriangle(b)})
        assert.ok(!hit,id+' '+member.motion.name+' hits '+
          (owners.get(other.mesh)?.motion.name??other.mesh.name)+' at '+part.fraction)
      }
    }
  }
  assert.equal(part.fraction,Number(part.open))
}

test('all three MELFI racks have four functioning lids and sixteen independently sliding trays apiece',()=>{
  for(const id of ['destiny','kibo'] as const){
    const cabin=modules[id],hull=pilot.fixtures.get(id)!
    const mechanisms=interior.mechanisms
    const parts=mechanisms.rooms.get(id)!
    const lids=parts.filter(p=>p.motion.name.startsWith('MELFI dewar ')&&!p.motion.behind)
    assert.equal(lids.length,id==='destiny'?4:8)
    for(const lid of lids){
      const trays=parts.filter(p=>p.motion.behind===lid.motion.name)
      assert.equal(trays.length,4)
      const toward=trays[0].shift.clone().normalize().negate()
      const aim=toward.clone().applyQuaternion(cabin.rotation)
      const across=lid.axis.clone().applyQuaternion(cabin.rotation)
      const up=across.clone().cross(aim)
      const c=trays[0].origin.clone()
      const eye=c.addScaledVector(toward,-c.dot(toward)).applyMatrix4(cabin.transform)
      const near=(d:number)=>eye.clone().addScaledVector(aim,cabin.radius-d)
      assert.ok(trays.every(t=>!t.mount.visible&&!t.canMove(eye)))
      assert.equal(mechanisms.resolve(id,eye,aim,hull),lid)
      assert.equal(lid.label,'Open freezer')
      assert.ok(!lid.canMove(near(.522)))
      advance(lid,eye)
      assert.equal(lid.label,'Close freezer')
      for(const tray of trays){
        const slot=tray.motion.name.at(-1)!
        const origin=eye.clone().addScaledVector(up,'AB'.includes(slot)?.076:-.076)
          .addScaledVector(across,'BD'.includes(slot)?.075:-.075)
        assert.ok(tray.mount.visible)
        assert.equal(mechanisms.resolve(id,origin,aim,hull)?.motion.name,tray.motion.name)
        assert.equal(tray.label,'Pull tray')
        assert.ok(!tray.canMove(near(.606)))
        const stowed=hull.raycast(origin,aim,2)!.distanceTo(origin)
        advance(tray,origin)
        assert.equal(lid.blocker,'Stow tray')
        assert.ok(!lid.toggle(eye))
        assert.equal(tray.label,'Stow tray')
        const pulled=hull.raycast(origin,aim,2)!.distanceTo(origin)
        assert.ok(Math.abs(stowed-pulled-.518)<.001)
        assert.equal(mechanisms.resolve(id,origin,aim,hull)?.motion.name,tray.motion.name)
        advance(tray,origin,false)
      }
      assert.ok(lid.canMove(eye))
      const handle=lid.bounds.getCenter(new Vector3()).applyMatrix4(lid.mount.matrixWorld)
      assert.equal(mechanisms.resolve(id,eye,handle.sub(eye).normalize(),hull),lid)
      advance(lid,eye,false)
      assert.ok(trays.every(t=>!t.mount.visible))
    }
  }
})

test('the Polar basket and both SABL trays can be extended together without crossing a door or jumper',()=>{
  const id='destiny',room=modules.destiny,hull=pilot.fixtures.get(id)!
  const mechanisms=interior.mechanisms,parts=mechanisms.rooms.get(id)!
  const ops=['Polar','SABL 1','SABL 2'].map(name=>{
    const cover=parts.find(item=>item.motion.name===name)!
    const tray=parts.find(item=>item.motion.behind===name)!
    const eye=room.world(.045,tray.origin.y,tray.origin.z)
    const toward=room.across
    const hit=()=>mechanisms.resolve(id,eye,toward,hull)?.motion.name
    assert.ok(!tray.accessible&&!tray.canMove(eye))
    assert.equal(hit(),name)
    advance(cover,eye)
    assert.equal(hit(),tray.motion.name)
    assert.ok(tray.mount.visible)
    const before=hull.raycast(eye,toward,2)!.distanceTo(eye)
    advance(tray,eye)
    const depth=hull.raycast(eye,toward,2)!.distanceTo(eye)
    assert.ok(Math.abs(before-depth-tray.shift.length())<.001)
    assert.equal(hit(),tray.motion.name)
    assert.equal(cover.blocker,tray.label)
    assert.ok(!cover.canMove(eye))
    return {cover,tray,eye}
  })
  for(const {cover,tray,eye} of ops){
    advance(tray,eye)
    assert.ok(cover.canMove(eye))
    const target=cover.bounds.getCenter(new Vector3()).applyMatrix4(cover.mount.matrixWorld)
    const picked=mechanisms.resolve(id,eye,target.sub(eye).normalize(),hull)
    assert.equal(picked?.motion.name,cover.motion.name)
    advance(cover,eye)
    assert.ok(!tray.mount.visible)
  }
})

for(const id of ['destiny','cupola'] as const)
test('all three robotics monitors and fourteen routed keys can be reached in '+id,()=>{
  const room=modules[id]
  const hull=pilot.fixtures.get(id)!
  const node=interior.cabins.get(id)!.children[0]
  const buttons=node.userData.buttons as VideoControl[]
  const monitors=(node.userData.displays as ConsoleLocation[]).filter(d=>d.monitor!==undefined)
  assert.deepEqual(monitors.map(m=>m.monitor),[0,1,2])
  assert.equal(buttons.filter(b=>b.mode==='monitor').length,3)
  assert.equal(buttons.filter(b=>b.mode==='zoom').length,1)
  assert.deepEqual(buttons.filter(b=>b.mode==='camera').map(b=>b.key),[0,1,2,3,4,5,6,7,8,9])
  const eyes=id==='cupola'?[room.world(-.106,-.107,-.116),room.world(-.187,.021,-.137)]:
    [room.world(.19,.217,-1.5*labPitch+.077),room.world(-.155,.158,-1.5*labPitch-.064)]
  for(const eye of eyes){
    assert.ok(!hull.near(eye,bodyRadius))
    for(const object of [...monitors,...buttons]){
      const dir=room.world(...object.at).sub(eye)
      const distance=dir.length()
      assert.ok(distance<1.46)
      assert.ok(!hull.raycast(eye,dir.normalize(),distance-.012),object.at.join(' / '))
    }
  }
})

test('the desk, pump cover and tool bin clear their hinges and neighbouring racks',()=>{
  const id='destiny',room=modules[id],mechanisms=interior.mechanisms
  for(const name of ['Pump access','LSR toolkit','Work surface']){
    const lid=mechanisms.rooms.get(id)!.find(item=>item.motion.name===name)!
    assert.ok(lid,name)
    const aim=()=>lid.bounds.getCenter(new Vector3()).applyMatrix4(lid.mount.matrixWorld).sub(eye).normalize()
    const eye=room.world(0,name==='LSR toolkit'?.62:name==='Work surface'?-.15:.08,lid.origin.z)
    const toward=aim()
    const pick=(dir:Vector3)=>mechanisms.resolve(id,eye,dir,pilot.fixtures.get(id))
    assert.equal(pick(toward),lid)
    advance(lid,eye)
    assert.notEqual(pick(toward),lid)
    assert.equal(pick(aim()),lid)
    advance(lid,eye)
    assert.equal(pick(toward),lid)
  }
})

test('the water rack guides, lower covers and distillation cradle keep clear of the neighbouring fixtures',()=>{
  const id='tranquility',room=modules[id],mechanisms=interior.mechanisms
  const parts=mechanisms.rooms.get(id)!
  const drum=parts.find(part=>part.motion.name==='Distillation drum')!
  const one=parts.find(part=>part.motion.name==='WRS 1 cover')!
  const two=parts.find(part=>part.motion.name==='WRS 2 cover')!
  const eye=room.world(-.245,0,one.origin.z-.311)
  // Compare identity without asking the test runner to print a whole
  // Three.js scene (including every geometry buffer) on a missed pick.
  const checkPick=(p:Mechanism,dz=0,dx=0)=>{
    const from=eye.clone().addScaledVector(room.across,dx)
    const center=p.bounds.getCenter(new Vector3()).applyMatrix4(p.mount.matrixWorld)
    const ray=center.addScaledVector(room.axis,dz).sub(from).normalize()
    const picked=mechanisms.resolve(id,from,ray,pilot.fixtures.get(id))
    assert.ok(picked===p,`${p.motion.name} at ${p.fraction} from ${dx} m sideways picked ${picked?.motion.name??'nothing'}`)
  }
  // The raised T2 rail passes between the aisle and this cover.
  for(const dx of [-.045,0,.045])checkPick(one,-.295,dx)
  advance(one,eye)
  checkPick(one)
  assert.ok(!drum.canMove(eye))
  eye.copy(room.world(-.15,0,two.origin.z-.217))
  checkPick(two)
  advance(two,eye)
  checkPick(drum)
  advance(drum,eye)
  checkPick(drum)
  assert.equal(two.blocker,'Retract drum')
  assert.equal(two.toggle(eye),false)
  assert.ok(drum.shift.length()>.22)
  assert.ok(drum.shift.y>.22)
  advance(drum,eye)
  checkPick(two)
  advance(two,eye)
  assert.ok(!drum.mount.visible)
  eye.copy(room.world(-.245,0,one.origin.z-.311))
  advance(one,eye)
})

test('lifting each cover relights fixed hardware in that compartment and restores the dark state on close',()=>{
  const id='tranquility'
  const room=modules[id],group=interior.cabins.get(id)!
  const parts=interior.mechanisms.rooms.get(id)!
  const fixed:Mesh[]=[]
  group.traverse(o=>{
    if(!(o instanceof Mesh)||parts.some(p=>p.mount.getObjectById(o.id)))return
    const color=o.geometry.getAttribute('_irradiance')??o.geometry.getAttribute('color')
    if(color&&color.normalized&&color.itemSize>=3)fixed.push(o)
  })
  const colors=()=>fixed.map(o=>{
    const a=o.geometry.getAttribute('_irradiance')??o.geometry.getAttribute('color')
    const values=new Uint8Array(a.count)
    for(let i=0;i<values.length;i++)values[i]=Math.round(255*a.getY(i))
    return values
  })
  const shut=colors()
  const seen=new Set<number>()
  for(const cover of parts.filter(p=>p.motion.name.endsWith('cover'))){
    const eye=room.world(0,0,cover.origin.z)
    advance(cover,eye,false)
    const raised=colors()
    let count=0
    for(const [i,array] of raised.entries()){
      for(let k=0;k<array.length;k++){
        const gain=array[k]-shut[i][k]
        assert.ok(gain>=-1)
        if(gain>2){
          const key=i*1e7+k
          assert.ok(!seen.has(key),'a neighbouring cover changed the same vertex')
          seen.add(key)
          count++
        }
      }
    }
    assert.ok(count>100,cover.motion.name+' changed '+count+' fixed vertices')
    advance(cover,eye,false)
    assert.deepEqual(colors(),shut)
  }
  assert.ok(seen.size>200)
})

test('Kibo’s aquatic habitat has opposed views, a working lid, a separate bench and a clear display',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms
  const model=interior.cabins.get(id)!.children[0]
  const tanks=model.userData.tanks
  const monitor=(model.userData.displays as ConsoleLocation[]).filter(info=>info.channel===feed.habitat)
  assert.equal(monitor.length,1)
  assert.equal(tanks.length,2)
  const a=new Vector3().fromArray(tanks[0].normal),b=new Vector3().fromArray(tanks[1].normal)
  assert.ok(a.dot(b)<-.999)
  const d=new Vector3().fromArray(tanks[0].at).sub(new Vector3().fromArray(tanks[1].at))
  assert.ok(Math.abs(d.length()-.134)<.0001)
  assert.ok(d.normalize().dot(a)>.999)
  const parts=mechanisms.rooms.get(id)!
  const lid=parts.find(p=>p.motion.name==='Habitat lid')!
  const bench=parts.find(p=>p.motion.name==='MSPR 1 bench')!
  const hull=pilot.fixtures.get(id)!
  const eye=room.world(0,.072,lid.origin.z)
  const hit=(part:typeof lid)=>{
    const c=part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld)
    assert.equal(mechanisms.resolve(id,eye,c.sub(eye).normalize(),hull)?.motion.name,part.motion.name)
    advance(part,eye)
  }
  hit(lid)
  hit(bench)
  const toScreen=room.world(...monitor[0].at).sub(eye.copy(room.world(.205,-.168,lid.origin.z)))
  assert.ok(!hull.raycast(eye,toScreen.clone().normalize(),toScreen.length()-.002))
  eye.copy(room.world(0,.072,lid.origin.z))
  hit(lid)
  hit(bench)
})

test('the furnace cartridge travels through its bearing, clears all jumpers and holds the lid open',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms
  const parts=mechanisms.rooms.get(id)!
  const lid=parts.find(p=>p.motion.name==='Furnace lid')!
  const carrier=parts.find(p=>p.motion.name==='ELF cartridge')!
  const bench=parts.find(p=>p.motion.name==='MSPR 2 bench')!
  const eye=room.world(-.129,.354,lid.origin.z-.033)
  const hit=(p:Mechanism)=>{
    const center=p.bounds.getCenter(new Vector3()).applyMatrix4(p.mount.matrixWorld)
    return mechanisms.resolve(id,eye,center.sub(eye).normalize(),pilot.fixtures.get(id))?.motion.name
  }
  assert.equal(hit(lid),'Furnace lid')
  assert.equal(carrier.toggle(eye),false)
  assert.equal(bench.label,'Extend bench')
  advance(bench,eye)
  advance(lid,eye)
  assert.equal(hit(carrier),'ELF cartridge')
  assert.ok(carrier.mount.visible)
  advance(carrier,eye)
  assert.ok(carrier.shift.x>.47)
  assert.equal(lid.blocker,'Stow cartridge')
  assert.equal(lid.toggle(eye),false)
  assert.equal(hit(carrier),'ELF cartridge')
  advance(carrier,eye)
  assert.equal(hit(lid),'Furnace lid')
  advance(lid,eye)
  advance(bench,eye)
  assert.ok(!carrier.mount.visible)
  const displays=interior.cabins.get(id)!.children[0].userData.displays as ConsoleLocation[]
  assert.equal(displays.filter(p=>p.channel===feed.furnace).length,1)
})

test('Saibo doors frame six independently reachable trays and the rotor on its cable carrier',()=>{
  const id='kibo',room=modules.kibo,mechanisms=interior.mechanisms
  const parts=mechanisms.rooms.get(id)!
  const stack=parts.find(p=>p.motion.name==='Saibo stack')!
  const bench=parts.find(p=>p.motion.name==='Clean bench')!
  const lower=parts.find(p=>p.motion.name==='Saibo centrifuge')!
  const trays=parts.filter(p=>p.motion.behind===stack.motion.name)
  assert.equal(trays.length,6)
  const rotor=parts.find(p=>p.motion.behind===lower.motion.name)!
  const chain=interior.cabins.get(id)!.getObjectByName('CBEF turntable cable carrier')!
  assert.ok(chain&&!chain.visible)
  const eye=room.world(.113,.31,stack.origin.z+.222)
  const aim=(part:Mechanism)=>{
    const center=part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld)
    // Line up with an individual handle from the central aisle.
    const from=center.clone().applyMatrix4(room.inverse)
    const origin=room.world(.113,from.y,from.z)
    assert.equal(mechanisms.resolve(id,origin,center.sub(origin).normalize(),
      pilot.fixtures.get(id))?.motion.name,part.motion.name)
  }
  const fixtures=interior.cabins.get(id)!.children[0].userData.lamps as {
    at:[number,number,number];slide?:{name:string};independent?:boolean
  }[]
  const carried=fixtures.filter(f=>f.slide?.name===bench.motion.name).map(f=>{
    assert.ok(f.independent)
    const at=room.world(...f.at)
    const lamp=interior.lighting['sources'].find(s=>s.at.distanceTo(at)<1e-6)
    assert.ok(lamp&&lamp.independent)
    return {lamp,local:bench.mount.worldToLocal(at)}
  })
  assert.equal(carried.length,2)
  let samples=0
  const unbind=bench.onLight(()=>{
    for(const {lamp,local} of carried){
      assert.ok(bench.mount.localToWorld(local.clone()).distanceTo(lamp.at)<1e-6)
    }
    samples++
  })
  assert.ok(!rotor.toggle(eye))
  aim(bench)
  advance(bench,eye)
  aim(stack)
  advance(stack,eye)
  aim(lower)
  advance(lower,eye)
  assert.ok(chain.visible)
  for(const item of [...trays,rotor]){
    assert.ok(item.mount.visible)
    aim(item)
    advance(item,eye)
  }
  assert.equal(stack.blocker,'Stow tray')
  assert.equal(lower.blocker,'Stow rotor')
  assert.ok(!stack.toggle(eye)&&!lower.toggle(eye))
  for(const item of [rotor,...trays].reverse()){
    aim(item)
    advance(item,eye)
  }
  advance(bench,eye)
  advance(stack,eye)
  advance(lower,eye)
  unbind()
  assert.ok(samples>30)
  assert.equal(bench.fraction,0)
  assert.ok(!chain.visible&&!rotor.mount.visible)
  assert.ok(trays.every(tray=>!tray.mount.visible))
})

test('Ryutai has two reachable doors, a sliding fluid cell and a two-position optical stage',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms
  const parts=mechanisms.rooms.get(id)!
  const hull=pilot.fixtures.get(id)!
  const displays=interior.cabins.get(id)!.children[0].userData.displays as ConsoleLocation[]
  assert.equal(displays.filter(p=>p.channel===feed.ryutai).length,1)
  const aim=new Vector3(1,0,0).applyQuaternion(room.rotation)
  for(const title of ['Ryutai cell','SCOF optics']){
    const cover=parts.find(p=>p.motion.name===title)!
    const inner=parts.find(p=>p.motion.behind===title)!
    const eye=room.world(.083,inner.origin.y-(title==='SCOF optics'?.035:.142),inner.origin.z)
    const hit=()=>mechanisms.resolve(id,eye,aim,hull)?.motion.name
    assert.equal(hit(),title)
    assert.ok(!inner.mount.visible&&!inner.canMove(eye))
    advance(cover,eye)
    assert.equal(hit(),inner.motion.name)
    advance(inner,eye)
    assert.equal(hit(),inner.motion.name)
    if(title==='SCOF optics'){
      assert.equal(cover.blocker,undefined)
      advance(cover,eye)
      assert.ok(!inner.mount.visible&&!inner.canMove(eye))
      advance(cover,eye)
      assert.equal(inner.fraction,1)
      assert.equal(hit(),inner.motion.name)
      assert.ok(inner.toggle(eye))
      assert.equal(cover.blocker,'Stage moving')
      assert.ok(inner.toggle(eye))
    }else{
      assert.equal(cover.blocker,'Stow cell')
      assert.ok(!cover.canMove(eye))
    }
    advance(inner,eye)
    advance(cover,eye)
    assert.equal(hit(),title)
  }
})

test('Kobairo transfers its cartridge through the clamp, reverses mid-stroke and updates its lights',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms,hull=pilot.fixtures.get(id)!
  const parts=mechanisms.rooms.get(id)!
  const arm=parts.find(p=>p.motion.name==='Kobairo exchange')!
  const magazine=parts.find(p=>p.motion.name==='Kobairo magazine')!
  const chamber=parts.find(p=>p.motion.name==='Kobairo chamber')!
  const bank=arm.followers.find(p=>p.motion.name==='Kobairo sequencer')!
  assert.equal(arm.followers.length,12)
  const eye=room.world(-.268,.191,arm.origin.z-.305)
  const select=(target:Vector3)=>mechanisms.resolve(id,eye,target.sub(eye).normalize(),hull)
  const aim=(part:Mechanism)=>select(part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld))
  const button=arm.followers.find(p=>p.motion.name==='Kobairo key 2')!
  const lit=()=>{
    let count=0
    bank.mount.traverse(o=>{
      if(!(o instanceof Mesh)||o.material.name!=='lamp')return
      const c=o.geometry.getAttribute('color')
      for(let i=0;i<c.count;i++)if(c.getY(i)>.18)count++
    })
    return count
  }
  const position=()=>arm.mount.position.clone().sub(arm.origin)
  assert.equal(aim(arm)?.motion.name,magazine.motion.name)
  assert.equal(aim(button)?.motion.name,arm.motion.name)
  assert.equal(lit(),0)
  advance(magazine,eye)
  const sample=arm.bounds.getCenter(new Vector3()).applyMatrix4(arm.mount.matrixWorld)
  assert.equal(select(sample)?.motion.name,arm.motion.name)
  assert.ok(arm.toggle(eye))
  while(arm.moving&&arm.fraction<.696)mechanisms.update(id,.046,eye,hull)
  assert.ok(arm.moving)
  const progress=position()
  assert.ok(Math.abs(progress.z-.112)<1e-6&&progress.y<-.15&&progress.y>-.42)
  assert.ok(lit()>0)
  advance(arm,eye)
  assert.equal(arm.fraction,0)
  assert.ok(position().length()<1e-7)
  assert.equal(lit(),0)
  advance(arm,eye)
  assert.ok(position().distanceTo(new Vector3(0,-.59,.112))<1e-6)
  assert.ok(lit()>0)
  assert.equal(aim(button)?.motion.name,arm.motion.name)
  advance(chamber,eye)
  advance(magazine,eye)
  advance(arm,eye)
  assert.equal(lit(),0)
  advance(chamber,eye)
  assert.equal(aim(arm)?.motion.name,magazine.motion.name)
})


test('the PH-04 window shows a locked tray, then the open door clears the full crop',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms
  const hull=pilot.fixtures.get(id)!,parts=mechanisms.rooms.get(id)!
  const hatch=parts.find(p=>p.motion.name==='APH door')!
  const tray=parts.find(p=>p.motion.behind===hatch.motion.name)!
  const displays=interior.cabins.get(id)!.children[0].userData.displays as ConsoleLocation[]
  assert.equal(displays.filter(p=>p.channel===feed.plant).length,1)
  const eye=room.world(-.227,tray.origin.y-.019,tray.origin.z)
  const ray=room.across.clone().negate()
  const pick=()=>mechanisms.resolve(id,eye,ray,hull)?.motion.name
  const reach=()=>hull.raycast(eye,ray,1.5)!.distanceTo(eye)
  assert.ok(tray.motion.glazed&&tray.mount.visible)
  assert.equal(tray.canMove(eye),false)
  assert.equal(pick(),hatch.motion.name)
  assert.equal(tray.blocker,'Open habitat')
  advance(hatch,eye)
  assert.equal(pick(),tray.motion.name)
  const closed=reach()
  advance(tray,eye)
  assert.equal(pick(),tray.motion.name)
  assert.ok(Math.abs(closed-reach()-.27)<.0002)
  assert.equal(hatch.blocker,'Stow tray')
  assert.ok(!hatch.toggle(eye))
  advance(tray,eye)
  advance(hatch,eye)
  assert.equal(pick(),hatch.motion.name)
  assert.equal(tray.mount.visible,true)
})

test('both MERLIN shelves stay on their own guides and lock their own doors until retracted',()=>{
  const id='kibo',room=modules[id],mechanisms=interior.mechanisms
  const hull=pilot.fixtures.get(id)!,parts=mechanisms.rooms.get(id)!
  const ray=room.across.clone().negate()
  const lockers=[3,5].map(k=>{
    const name='MERLIN '+k
    const hatch=parts.find(p=>p.motion.name===name)!
    const shelf=parts.find(p=>p.motion.behind===name)!
    const eye=room.world(-.278,shelf.origin.y,shelf.origin.z)
    const pick=()=>mechanisms.resolve(id,eye,ray,hull)?.motion.name
    const reach=()=>hull.raycast(eye,ray,1.5)!.distanceTo(eye)
    return {name,hatch,shelf,eye,pick,reach}
  })
  for(const {name,hatch,shelf,eye,pick,reach} of lockers){
    assert.equal(pick(),name)
    assert.equal(shelf.mount.visible,false)
    assert.equal(shelf.blocker,'Open locker')
    advance(hatch,eye)
    assert.equal(pick(),shelf.motion.name)
    const initial=reach()
    advance(shelf,eye)
    assert.equal(pick(),shelf.motion.name)
    assert.ok(Math.abs(initial-reach()-.233)<.0003)
    assert.equal(hatch.blocker,'Stow shelf')
    assert.ok(!hatch.toggle(eye))
  }
  for(const {name,hatch,shelf,eye,pick} of lockers){
    advance(shelf,eye)
    advance(hatch,eye)
    assert.equal(pick(),name)
    assert.equal(shelf.mount.visible,false)
  }
})

test('the Unity galley allows both cold lockers and both warmers to open together',()=>{
  const id='unity',room=modules[id],mechanisms=interior.mechanisms,hull=pilot.fixtures.get(id)!
  const parts=mechanisms.rooms.get(id)!
  const doors=['FRIDGE 1','FRIDGE 2','Food warmer 1','Food warmer 2']
    .map(name=>parts.find(it=>it.motion.name===name)!)
  for(const part of doors){
    const eye=room.world(.23,part.origin.y+.129,part.origin.z)
    const center=part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld)
    assert.equal(mechanisms.resolve(id,eye,center.sub(eye).normalize(),hull)?.motion.name,part.motion.name)
    advance(part,eye)
    assert.equal(part.label,part.motion.name.startsWith('FRIDGE')?'Close fridge':'Close warmer')
  }
  for(const part of doors.reverse()){
    const eye=room.world(.23,part.origin.y+.109,part.origin.z)
    const target=part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld)
    assert.equal(mechanisms.resolve(id,eye,target.sub(eye).normalize(),hull)?.motion.name,part.motion.name)
    advance(part,eye)
    assert.equal(part.fraction,0)
  }
})

test('Columbus covers and slides can be reached, opened together and stowed without contacting surrounding equipment',()=>{
  const id='columbus',room=modules[id],mechanisms=interior.mechanisms,hull=pilot.fixtures.get(id)!
  const parts=mechanisms.rooms.get(id)!
  const cases=[
    ['HRF rotor cover',-.402,.199,-1.579],
    ['SLAMMD arm',.203,.138,-1.405],
    ['Biolab hatch',-.508,-.116,.88],
    ['EDR drawer',.26,.358,1.112],
    ['FSL experiment module',.129,.086,-1.298],
  ] as const
  const items=cases.map(([name,x,y,z])=>{
    const part=parts.find(p=>p.motion.name===name)
    assert.ok(part,name)
    const eye=room.world(x,y,z)
    assert.ok(accessible(eye)&&!hull.near(eye,bodyRadius),name+' observer position')
    return {part,eye}
  })
  for(const {part,eye} of [...items,...items.toReversed()]){
    const name=part.motion.name
    const center=part.bounds.getCenter(new Vector3()).applyMatrix4(part.mount.matrixWorld)
    const direction=center.sub(eye).normalize()
    assert.equal(mechanisms.resolve(id,eye,direction,hull)?.motion.name,name,name+' selection')
    const old=part.fraction
    advance(part,eye)
    assert.equal(part.fraction,1-old)
  }
})

test('visitors can float into CASA, reach its reading light and back out through the liner',()=>{
  const id='columbus',room=modules[id],hull=pilot.fixtures.get(id)!
  const model=interior.cabins.get(id)!.children[0]
  const [source]=model.userData.work as ConsoleLocation[]
  const feed=new ScreenLight(source.channel,source.work)
  assert.ok(Number.isFinite(feed.target.x)&&feed.target.x>0)
  const lamp=new WorkLight(source,feed)
  lamp.housing.applyMatrix4(room.transform)
  lamp.housing.updateMatrixWorld(true)
  const light=room.world(...source.at)
  for(const eye of [room.world(.005,.449,1.594),room.world(.006,1.33,1.666)]){
    assert.ok(accessible(eye)&&!hull.near(eye,bodyRadius))
    const pick=new Raycaster(eye,light.clone().sub(eye).normalize(),.002,1.46)
    assert.ok(lamp.hit(pick,hull))
  }
  const center=1.5*labPitch
  assert.ok(!accessible(room.world(0,1.53,center-labPitch)),'only the bunk extends past the overhead racks')
  assert.ok(!accessible(room.world(0,1.76,center)),'back of the bunk')
  pilot.enter(id)
  pilot.position.copy(room.world(0,.331,center))
  // Cross the frame with a full body radius, then check that the
  // lining arrests the forward motion and the same route leads out.
  for(const s of [1,-1]){
    pilot.velocity.copy(room.up).multiplyScalar(s)
    for(let i=0;i<76;i++){
      pilot.move(1/60)
      if(s===1&&pilot.velocity.dot(room.up)<.98)break
    }
    const at=room.local(pilot.position)
    if(s===1)assert.ok(at.y>1.39&&at.y<1.64,at.toArray().join(','))
    else assert.ok(at.y<.54&&at.y>0,at.toArray().join(','))
    assert.ok(!hull.near(pilot.position,bodyRadius-.002))
  }
})

test('the Columbus service loops stay seated and stop the slide before reaching the pilot',()=>{
  const id='columbus',room=modules[id],hull=pilot.fixtures.get(id)!
  const {mechanisms}=interior
  const slide=mechanisms.rooms.get(id)!.find(p=>p.motion.name==='FSL experiment module')!
  const lines=slide.motion.hoses!
  assert.equal(lines.length,4)
  assert.ok(Math.abs(slide.origin.z+1.5*labPitch-.23)<.002,'at the hatch end of the overhead rack')
  const paths=lines.map(hose=>new ChainPath(hose,slide.shift))
  const skin=hull.surfaces.find(s=>s.mesh.name===slide.motion.name+' hoses')!
  const eye=room.world(.129,.086,-1.298),under=room.world(-.324,.312,-1.3115)
  assert.ok(accessible(under)&&!hull.near(under,bodyRadius))
  assert.ok(!slide.toggle(under),'the pilot is clear of the tray but in the path of the bend')
  const point=new Vector3(),normal=new Vector3(),direction=new Vector3(),end=new Vector3()
  const check=()=>{
    const t=slide.fraction**2*(3-2*slide.fraction)
    for(const [i,path] of paths.entries()){
      const hose=lines[i]
      path.point(0,t,point)
      assert.ok(point.distanceTo(new Vector3(...hose.fixed))<1e-6)
      end.set(...hose.moving).addScaledVector(slide.shift,t)
      path.point(path.length,t,point)
      assert.ok(point.distanceTo(end)<1e-6)
      // Probe the apex from the aisle. Its mesh transform is unchanged
      // while its vertices and collision tree move by half a stroke.
      path.point(hose.lead+t*slide.shift.length()/2+path.radius*Math.PI/2,t,point)
      normal.copy(slide.shift).normalize()
      const local=end.copy(point).addScaledVector(normal,.049)
      assert.ok(Math.abs(path.distance(local,t)-.049)<1e-6)
      const from=room.world(local.x,local.y,local.z)
      direction.copy(normal).negate().applyQuaternion(room.rotation)
      const hit=hull.contact(from,direction,.065)
      assert.ok(hit?.mesh===skin.mesh)
      assert.ok(Math.abs(hit!.point.distanceTo(from)+hose.radius-.049)<.001)
      assert.ok(mechanisms.resolve(id,from,direction,hull)===slide)
    }
  }
  check()
  assert.ok(slide.toggle(eye))
  for(let i=0;i<40&&slide.moving;i++){
    mechanisms.update(id,.05,under,hull)
    check()
  }
  assert.ok(slide.fraction>0&&slide.fraction<1&&!slide.moving)
  advance(slide,eye)
  assert.equal(slide.fraction,0)
  advance(slide,eye)
  check()
  advance(slide,eye)
  check()
})

test('the local fan coasts behind its grille and keeps the switch position through a reversal',()=>{
  const room=modules.zvezda,hull=pilot.fixtures.get(room.id)!
  const {mechanisms}=interior
  const blower=mechanisms.blower
  assert.ok(blower)
  const {control,outlet}=blower
  const eye=room.world(.335,.12,-3.914)
  assert.equal(hull.near(eye,bodyRadius),undefined)
  assert.ok(accessible(eye))
  for(const point of [outlet,control.mount.getWorldPosition(new Vector3())]){
    const ray=point.clone().sub(eye).normalize()
    assert.equal(mechanisms.resolve(room.id,eye,ray,hull)?.label,'Stop fan')
    assert.equal(mechanisms.resolve(room.id,eye,ray.negate(),hull),undefined)
  }
  let blade:Mesh|undefined
  interior.cabins.get(room.id)!.traverse(o=>{
    if(o instanceof Mesh&&o.material.name==='impeller')blade=o
  })
  assert.ok(blade)
  assert.equal(blade.visible,false)
  assert.equal(blower.advance(0),false)
  const toggle=()=>{
    assert.ok(control.toggle(eye))
    for(let i=0;i<3&&control.moving;i++)mechanisms.update(room.id,.05,eye,hull)
    assert.ok(!control.moving)
  }
  toggle()
  assert.equal(control.label,'Start fan')
  blower.advance(100)
  blower.advance(800)
  assert.ok(blower.speed>.26&&blower.speed<.29)
  assert.ok(blade.visible)
  const vertex=new Vector3().fromBufferAttribute(blade.geometry.getAttribute('position'),0)
  const start=blade.localToWorld(vertex.clone())
  assert.ok(start.distanceTo(outlet)<.081)
  blower.advance(845)
  const end=blade.localToWorld(vertex.clone())
  assert.ok(start.distanceTo(end)>.012)
  assert.ok(Math.abs(start.distanceTo(outlet)-end.distanceTo(outlet))<1e-6)
  const before=blower.speed
  toggle()
  blower.advance(845)
  assert.equal(blower.speed,before)
  blower.advance(935)
  assert.ok(blower.speed>before&&blower.speed<1)
  toggle()
  blower.advance(935)
  blower.advance(5500)
  assert.equal(blower.speed,0)
  assert.ok(blade.visible)
  assert.equal(blower.advance(5600),false)
  toggle()
  blower.advance(5600)
  blower.advance(7700)
  assert.equal(blower.speed,1)
  assert.equal(blade.visible,false)
  assert.equal(control.label,'Stop fan')
})

test('both Quest helmet covers lift clear of the aisle and return by tapping the exposed visor',()=>{
  const room=modules.quest,hull=pilot.fixtures.get(room.id)!,{mechanisms}=interior
  const covers=mechanisms.rooms.get(room.id)!.filter(part=>part.motion.name.startsWith('EMU '))
  assert.equal(covers.length,2)
  const eye=room.world(0,.326,-.675)
  assert.ok(accessible(eye))
  const move=(part:Mechanism)=>{
    assert.ok(part.toggle(eye))
    for(let i=0;i<25&&part.moving;i++){
      mechanisms.update(room.id,.05,eye,hull)
      assert.equal(hull.near(eye,bodyRadius),undefined)
    }
    assert.ok(!part.moving)
  }
  for(const cover of covers){
    const ray=cover.bounds.getCenter(new Vector3()).applyMatrix4(cover.mount.matrixWorld).sub(eye).normalize()
    assert.equal(mechanisms.resolve(room.id,eye,ray,hull)?.label,'Uncover visor')
    move(cover)
    assert.equal(cover.fraction,1)
    const hit=hull.contact(eye,ray,1.68)!
    assert.ok(!Array.isArray(hit.mesh.material)&&hit.mesh.material.name==='visor')
    assert.equal(mechanisms.resolve(room.id,eye,ray,hull)===cover,true)
    const raised=cover.bounds.getCenter(new Vector3()).applyMatrix4(cover.mount.matrixWorld).sub(eye).normalize()
    assert.equal(mechanisms.resolve(room.id,eye,raised,hull)?.label,'Cover visor')
  }
  for(const cover of covers){
    move(cover)
    assert.equal(cover.fraction,0)
  }
})
