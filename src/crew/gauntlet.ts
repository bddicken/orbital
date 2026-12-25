import {
  BufferGeometry,Group,Mesh,MeshStandardMaterial,Vector3,
  type Texture,type Quaternion,type Object3D,
} from 'three'
import {cabinSurface} from '../render/surfaces'
import type {LocalShadow} from '../render/local-shadow'
import type {HandContact} from '../flight/eva-motion'
import {palmToBar} from '../station/rail-section'

// The independent glove rig includes a long sleeve. Keep the glove
// and ring on the articulated suit and share the vertex/morph buffers.
const vertex=new Vector3(),offset=new Vector3()
const seam=.132
const seat=new Vector3(0,.003,-seam)
// Centre of the extrusion in the closed pressure glove, measured
// between the pads and the opposing thumb in the baked grip.
export {palmToBar}
export const wristToBar=palmToBar.clone().sub(seat)

export function gloveAperture(model:Object3D){
  let aperture:number[]=[]
  model.traverse(o=>{
    if(Array.isArray(o.userData.aperture))aperture=o.userData.aperture
  })
  return aperture
}

function cut(mesh:Mesh){
  const source=mesh.geometry,index=source.index!
  const p=source.attributes.position
  const include=new Uint8Array(p.count)
  for(let j=0;j<p.count;j++){
    vertex.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
    include[j]=+(vertex.z<seam+.032)
  }
  const kept:number[]=[]
  for(let k=0;k<index.count;k+=3){
    const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2)
    if(include[a]&&include[b]&&include[c])kept.push(a,b,c)
  }
  const geometry=new BufferGeometry()
  geometry.setIndex(kept)
  geometry.attributes={...source.attributes}
  geometry.morphAttributes=source.morphAttributes
  geometry.morphTargetsRelative=source.morphTargetsRelative
  mesh.geometry=geometry
}

export class Gauntlet {
  readonly root=new Group()
  readonly aperture:number[]
  private morphs:number[][]=[]
  constructor(model:Object3D,cloth:Texture,shadows:Pick<LocalShadow,'receive'>){
    this.aperture=gloveAperture(model)
    const hand=model.clone()
    hand.position.set(0,0,0)
    hand.quaternion.identity()
    hand.visible=true
    hand.updateMatrixWorld(true)
    hand.traverse(o=>{
      if(!(o instanceof Mesh))return
      const mat:MeshStandardMaterial=o.material=o.material.clone()
      if(mat.name==='glove-soft'){
        cut(o)
        cabinSurface(mat,cloth,true,undefined,true)
      }
      o.frustumCulled=false
      o.receiveShadow=true
      shadows.receive(mat,'suit')
      if(o.morphTargetInfluences)this.morphs.push(o.morphTargetInfluences)
    })
    hand.position.copy(seat)
    this.root.add(hand)
  }
  align(wrist:Vector3,rotation:Quaternion,curl:number,contact:HandContact){
    this.root.position.copy(wrist)
    this.root.quaternion.copy(rotation)
    for(const shape of this.morphs)contact.morph(shape,curl)
  }

  // Where the middle and ring fingers wrap around the selected handrail.
  contact(out:Vector3){
    return out.copy(this.root.position).sub(offset.copy(wristToBar).applyQuaternion(this.root.quaternion))
  }
}
