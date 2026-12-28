import type {OrbitFrame} from '../orbit'
import type {Mesh,MeshBasicMaterial,Object3D,PlaneGeometry,Vector3,WebGLRenderer,WebGLRenderTarget} from 'three'

// 0–3 are the general crew computer pages. Dedicated payload displays
// keep their own instrument controls even when other laptops cycle.
export const feed={habitat:4,furnace:5,bench:6,ryutai:7,plant:8,viewfinder:9,work:10,simvol:11,klest:12,treadmill:13} as const

export type InstrumentView={scene:Object3D;target:Pick<WebGLRenderTarget,'samples'|'depthBuffer'>}

export interface LabFeed {
  readonly monitor:Mesh<PlaneGeometry,MeshBasicMaterial>
  readonly views?:readonly InstrumentView[]
  readonly label:string
  next():string
  update(renderer:WebGLRenderer,eye:Vector3,visible:boolean,time:number,now:number,fast:boolean,orbit:OrbitFrame):void
}
