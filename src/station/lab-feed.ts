import type {OrbitFrame} from '../orbit'
import type {Mesh,MeshBasicMaterial,PlaneGeometry,Vector3,WebGLRenderer} from 'three'

// 0–3 are the general crew computer pages. Dedicated payload displays
// keep their own instrument controls even when other laptops cycle.
export const feed={habitat:4,furnace:5,bench:6,ryutai:7,plant:8,viewfinder:9,work:10,simvol:11,klest:12} as const

export interface LabFeed {
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly label:string
  next():string
  update(renderer:WebGLRenderer,eye:Vector3,visible:boolean,time:number,now:number,fast:boolean,orbit:OrbitFrame):void
}
