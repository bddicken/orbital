import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {CrewRig} from '../src/crew/rig'
import {CrewStation,type Specialist,type WorkSite} from '../src/crew/station'
import {Operator} from '../src/crew/operator'
import {modules} from '../src/station/layout'
import type {Interior} from '../src/station/interior'

export async function crewModel(name:Specialist|'flight',compact=false){
  const path=`../public/models/crew/${name}${compact?'-compact':''}.glb`
  const data=await readFile(new URL(path,import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(p=>{
    p.json.materials=p.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Untextured'}
  })
  return (await loader.parseAsync(new Uint8Array(data).buffer,'')).scene
}

export async function stationOperators(interior:Interior,compact=false){
  const jobs:Operator[]=[]
  for(const [id,group] of interior.cabins){
    const desk=group.userData.desk as WorkSite|undefined
    if(!desk)continue
    const rig=new CrewRig(await crewModel(desk.person,compact))
    const job=new Operator(rig,new CrewStation(modules[id],desk))
    job.update(0)
    jobs.push(job)
  }
  return jobs
}
