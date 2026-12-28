import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import type {Specialist} from '../../src/crew/station'

export async function crewModel(name:Specialist|'flight',compact=false){
  const path=`../../public/models/crew/${name}${compact?'-compact':''}.glb`
  const data=await readFile(new URL(path,import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(p=>{
    p.json.materials=p.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Untextured'}
  })
  return (await loader.parseAsync(new Uint8Array(data).buffer,'')).scene
}
