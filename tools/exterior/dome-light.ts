import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Scene,Vector3} from 'three'
import {pitch,ProbeVolume} from '../../src/render/probe-volume'
import {modules} from '../../src/station/layout'
import {CabinLighting} from '../../src/station/lighting'
import type {Batch} from '../interior/mesh'
import type {Observatory} from './cupola'

// Evaluate the same diffuse lobes that light a moving astronaut. The EVA
// model only needs the response to white cabin lights at their reference
// setting. Orbit, camera and suit views then share a two-byte vertex field.
export function domeLight(dome:Observatory){
  const lamps=new CabinLighting(new Scene())
  lamps.transport.setScalar(1)
  const volumes=['cupola','tranquility'].map(id=>{
    const volume=new ProbeVolume(inflateSync(readFileSync('public/interior/light/'+id+'.volume')))
    volume.adjust(lamps)
    return volume
  })
  const p=new Vector3(),n=new Vector3(),terms=new Float32Array(28)
  function irradiance(){
    p.addScaledVector(n,.058).divideScalar(pitch)
    const x=Math.floor(p.x),y=Math.floor(p.y),z=Math.floor(p.z)
    const u=p.x-x,v=p.y-y,w=p.z-z
    const basis=[1,n.x,n.y,n.z,n.x*n.y,n.y*n.z,n.z*n.x,n.x*n.x-n.y*n.y,3*n.z*n.z-1]
    let energy=0,weight=0
    for(let k=0;k<8;k++){
      terms.fill(0)
      for(const volume of volumes){
        const i=volume.lookup(x+(k&1),y+(k>>1&1),z+(k>>2))
        if(i>=0)volume.gather(i,terms)
      }
      const f=(k&1?u:1-u)*(k&2?v:1-v)*(k&4?w:1-w)
      weight+=terms[27]*f
      for(let i=0;i<9;i++){
        const light=.213*terms[3*i]+.715*terms[3*i+1]+.072*terms[3*i+2]
        energy+=light*basis[i]*f*(i<4?1:.976)
      }
    }
    return Math.max(0,energy)/Math.max(weight,.05)
  }
  return (data:Batch)=>{
    const count=dome.interior.get(data)
    if(!count)return
    const field=new Uint8Array(2*data.positions.length/3)
    const pixels=dome.pixels.get(data)
    for(let i=0;i<count;i++){
      p.fromArray(data.positions,3*i).applyMatrix4(modules.cupola.transform)
      n.fromArray(data.normals,3*i).applyQuaternion(modules.cupola.rotation)
      field[2*i]=Math.round(255*Math.sqrt(Math.min(1,.5*irradiance())))
      if(pixels?.has(i))field[2*i+1]=255
    }
    return field
  }
}
