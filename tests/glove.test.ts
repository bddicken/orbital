import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Mesh,Quaternion,Vector3} from 'three'
import {gloveProfile,palmToBar} from '../src/crew/gauntlet'
import {GripFit} from '../src/station/rail-section'
import {connections} from './attachments'
import {railDistance} from './rail-contact'

const bytes=await readFile('public/models/eva-glove.glb')
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
scene.updateMatrixWorld()

// Evaluate the delivered, quantized mesh with the same morphs as flight.
// Put the centre of the shaft at the origin in all poses.
function pose(...weights:number[]){
  const points:number[]=[],indices:number[]=[],p=new Vector3()
  scene.traverse(m=>{
    if(!(m instanceof Mesh))return
    const base=points.length/3
    assert.equal(m.morphTargetInfluences!.length,weights.length)
    m.morphTargetInfluences=weights
    for(let i=0;i<m.geometry.attributes.position.count;i++){
      m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).add(palmToBar)
      points.push(p.x,p.y,p.z)
    }
    for(const i of m.geometry.index!.array)indices.push(base+i)
  })
  return {points,indices}
}

test('the tab, seams, folded cuff and pads remain attached as the glove closes',()=>{
  let printed=false
  scene.traverse(m=>{
    if(m instanceof Mesh&&m.material.name==='glove-print')printed=true
  })
  assert.ok(printed)
  for(const weights of [[0,0,0,0],[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,1,0,1]]){
    const {points,indices}=pose(...weights)
    const root=connections(points,indices)
    assert.ok(indices.every(i=>root(i)===root(indices[0])),'detached part at '+weights)
  }
})

test('the arm clearance follows the curled glove as it rolls past a panel',()=>{
  const {outline}=gloveProfile(scene)
  const {points}=pose(0,1,0,0)
  for(let i=0;i<180;i++){
    const a=i*Math.PI/90,c=Math.cos(a),s=Math.sin(a)
    const support=Math.max(...outline.map(([y,z])=>y*c+z*s))
    let actual=0
    for(let j=0;j<points.length;j+=3){
      const y=points[j+1],z=points[j+2]
      if(z<.16)actual=Math.max(actual,y*c+z*s)
    }
    assert.ok(Math.abs(actual-support)<.00065,'cuff support at '+2*i+' degrees')
  }
})

test('the closed glove seats on the lips of the standard rail at every roll angle',()=>{
  const {aperture}=gloveProfile(scene)
  const wide=new Vector3(),frame=new Quaternion()
  const fit=new GripFit({wide,width:.019,depth:.01})
  const {points,indices}=pose(0,1,0,0)
  const pressed=pose(0,1,0,1).points
  // Include the interiors of edges that cross the channel. A check of
  // the nearest vertex alone misses tilted faces between silicone ribs.
  const samples:number[]=[]
  for(let j=0;j<indices.length;j++){
    const a=indices[j]*3,b=indices[j%3===2?j-2:j+1]*3
    for(const t of [0,.25,.5,.75]){
      const at=(p:number[],k:number)=>1000*((1-t)*p[a+k]+t*p[b+k])
      const y=at(points,1),z=at(points,2)
      if(y*y+z*z<31**2)samples.push(y,z,at(pressed,1)-y,at(pressed,2)-z)
    }
  }
  for(let i=0;i<180;i++){
    const a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
    const pressure=fit.pressure(aperture,wide.set(0,c,s),frame)
    let nearest=Infinity
    for(let j=0;j<samples.length;j+=4){
      const y=samples[j]+pressure*samples[j+2],z=samples[j+1]+pressure*samples[j+3]
      const u=Math.abs(c*y+s*z),v=Math.abs(c*z-s*y)
      if(u<20&&v<11)nearest=Math.min(nearest,railDistance(u,v))
    }
    assert.ok(Math.abs(nearest)<.2,nearest+' mm at '+i+' degrees')
  }
})
