import {readFile} from 'node:fs/promises'
import {Group} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import type {RoomId} from '../src/station/layout'

export function cabinAssets(root:URL){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  async function load(path:string){
    const bytes=await readFile(new URL(path,root))
    const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
    return scene
  }
  return {
    distant:()=>load('cabins.glb'),
    keepsake:(model:string)=>load('keepsakes/'+model+'.glb'),
    room:(id:RoomId)=>load('rooms/'+id+'.glb'),
    detail:(id:RoomId)=>load('detail/'+id+'.glb'),
    async all(){
      const layout=await this.distant(),scene=new Group()
      for(const item of layout.children){
        const room=await this.room(item.userData.id)
        scene.add(...room.children)
      }
      return scene
    },
  }
}
