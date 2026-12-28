import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {PerspectiveCamera,Scene,Vector3,type WebGLRenderer} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {cabins,modules,passages,type RoomId} from '../src/station/layout'
import {Shutters} from '../src/station/cupola'
import {CabinLighting} from '../src/station/lighting'
import {CrewRig} from '../src/crew/rig'
import {Orbit} from '../src/orbit'
import {Profile} from '../src/flight/profile'
import {ProbeVolume} from '../src/render/probe-volume'
import {CrewShadow} from '../src/render/crew-shadow'
import type {OccupantLight} from '../src/render/occupant-light'

const frame=new Orbit().frame(Date.parse('2026-12-24T06:09:00Z'))
const cache=new Map<RoomId,ProbeVolume>()
function volume(id:RoomId){
  let v=cache.get(id)
  if(!v){
    v=new ProbeVolume(inflateSync(readFileSync(new URL('../public/interior/light/'+id+'.volume',import.meta.url))))
    cache.set(id,v)
  }
  return v
}

test('the spatial lighting field is continuous through every cabin and pressure passage',()=>{
  const lights=new CabinLighting(new Scene())
  lights.update(modules.unity.center,frame,120)
  for(const room of cabins){
    const field=volume(room.id)
    field.adjust(lights)
    const values=new Float32Array(72)
    field.incident(room.center,values)
    assert.ok(values[0]>.98,room.id+' center')
    assert.ok(values[1]>.004&&values[1]<5,room.id+' energy '+values[1])
    assert.ok(field.header.sources.length<=values.length-2)
    for(const source of field.header.sources){
      assert.ok(source.at.every(Number.isFinite))
      assert.ok(source.channel<field.header.channels)
    }
  }
  const point=new Vector3(),values=new Float32Array(72)
  for(const {a,b,from,to,length} of passages){
    const label=from.id+' → '+to.id
    for(const offset of [new Vector3(),from.up.clone().multiplyScalar(.205),to.across.clone().multiplyScalar(-.237)]){
      let previous=0
      for(let i=-24;i<=Math.ceil(100*length)+24;i++){
        point.lerpVectors(a,b,i*.01/length).add(offset)
        values.fill(0)
        volume(from.id).incident(point,values)
        volume(to.id).incident(point,values)
        assert.ok(values[0]>.86&&values[0]<1.14,label+' weight '+values[0]+' at '+i)
        const energy=values[1]/values[0]
        assert.ok(energy>.0001&&energy<4,label+' energy '+energy)
        if(previous)assert.ok(Math.abs(previous-energy)<.106,label+' light discontinuity at '+i)
        previous=energy
      }
      assert.ok(a.distanceTo(b)>.09)
    }
  }
})

test('objects entering Leonardo and Bishop receive light from both sides of the hatch',()=>{
  for(const id of ['leonardo','bishop'] as const){
    const field=volume(id),room=modules[id]
    function measure(depth:number,source:RoomId){
      const values=new Float32Array(72)
      field.incident(room.world(0,0,depth-room.length/2),values)
      return field.header.sources.reduce((sum,s,i)=>
        s.room===source&&s.kind==='lamp'?sum+values[i+2]:sum,0)
    }
    const incoming=measure(.16,'tranquility')
    assert.ok(incoming>.01,id+' missing Node 3 lamps')
    assert.ok(measure(.16,id)>.05,id+' missing local lamps')
    assert.ok(measure(room.length-.33,'tranquility')<incoming*.5,id+' light behind cargo or walls')
  }
})

test('the independent pane lobes obey the shutters in both rooms sharing the hatch',()=>{
  const lights=new CabinLighting(new Scene()),shutters=new Shutters()
  lights.daylight.register('cupola')
  lights.program='dark'
  const field=volume('cupola'),node=volume('tranquility')
  function measure(pane:number){
    shutters.all(0,true)
    if(pane>=0)shutters.set(pane,1,true)
    lights.shutters(shutters)
    lights.invalidate()
    lights.update(modules.cupola.center,frame,1000+pane*42)
    field.adjust(lights)
    node.adjust(lights)
    const v=new Float32Array(72)
    field.incident(modules.cupola.center,v)
    for(const room of [field,node]){
      const matches=room.header.sources.flatMap((s,i)=>s.kind==='pane'&&room.colors[i].y>0?[s.index]:[])
      assert.deepEqual(matches,pane<0?[]:[pane])
    }
    return v[1]
  }
  const dark=measure(-1)
  for(let i=0;i<7;i++)assert.ok(measure(i)>dark+.0001)
  assert.equal(measure(-1),dark)
})

test('visible emitters project the actual moving body in the receiver direction',async()=>{
  const bytes=readFileSync(new URL('../public/models/crew/flight.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Untextured'}
  })
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  const rig=new CrewRig(scene),profile=new Profile(),room=modules.kibo
  rig.place(room.world(0,.464,-.82),room.rotation)
  profile.crew(rig)
  const lights=new CabinLighting(new Scene())
  lights.update(profile.center,frame,40)
  const v=volume(room.id)
  v.adjust(lights)
  const view=new PerspectiveCamera(65,1.65,.02,50)
  view.position.copy(room.world(.51,.17,1.57))
  view.lookAt(profile.center)
  view.updateMatrixWorld()
  const shadow=new CrewShadow()
  let draws=0
  const renderer={
    getRenderTarget(){return null},getClearColor(){},getClearAlpha(){return 1},
    setRenderTarget(){},setClearColor(){},clear(){},
    render(scene:Scene){assert.ok(scene.children.length>=5);draws++},
  } as unknown as WebGLRenderer
  shadow.capture(renderer,view,rig,profile,{active:[v]} as OccupantLight)
  const u=shadow.uniforms
  assert.ok(draws>=2&&draws<=4)
  assert.equal(draws,u.uSources.value)
  const center=profile.midpoint(new Vector3()).applyMatrix4(view.matrixWorldInverse)
  for(let i=0;i<draws;i++){
    const lamp=u.uPlace.value[i],cone=u.uCone.value[i]
    const L=new Vector3(lamp.x,lamp.y,lamp.z).sub(center).normalize()
    const projected=L.dot(new Vector3(cone.x,cone.y,cone.z))
    assert.ok(projected>.1,'diffuser must illuminate the astronaut')
    assert.ok(Math.abs(projected-cone.w)<.0001)
    const aligned=center.clone().applyMatrix4(u.uProject.value[i])
    assert.ok(Math.hypot(aligned.x,aligned.y)<1.e-6)
    assert.ok(aligned.z>=-1&&aligned.z<=1)
    assert.ok(u.uPower.value[i].x>0)
  }
})
