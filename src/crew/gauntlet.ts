import {
  BufferGeometry,Group,Mesh,MeshStandardMaterial,Vector3,
  type Texture,type Quaternion,type Object3D,
} from 'three'
import {fabricSurface} from '../render/surfaces'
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

// Cross-section of the curled glove and cuff relative to the bar,
// projected along the handrail. Coordinates are in metres.
const legacyOutline=[
 [-.053,.03],[-.052,.027],[-.019,-.054],[-.015,-.058],[-.004,-.063],[.016,-.064],[.032,-.063],
 [.046,-.056],[.048,-.054],[.058,-.04],[.112,.119],[.116,.147],[-.033,.159],
]

export function gloveProfile(model:Object3D){
  let aperture:number[]=[],outline=legacyOutline
  model.traverse(o=>{
    const data=o.userData
    if(Array.isArray(data.aperture)){
      aperture=data.aperture
      if(Array.isArray(data.outline))outline=data.outline
    }
  })
  return {aperture,outline}
}

// Cut in the glove's own frame, before attaching it to either wrist.
// The detail baker uses this same index list to identify the worn cuff.
export function fittedCuff(mesh:Mesh){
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
  return geometry
}

export class Gauntlet {
  readonly root=new Group()
  readonly aperture:number[]
  readonly outline:number[][]
  private morphs:number[][]=[]
  constructor(model:Object3D,cloth:Texture,finish:(m:MeshStandardMaterial)=>void){
    const profile=gloveProfile(model)
    this.aperture=profile.aperture
    this.outline=profile.outline
    const hand=model.clone()
    hand.position.set(0,0,0)
    hand.quaternion.identity()
    hand.visible=true
    hand.updateMatrixWorld(true)
    hand.traverse(o=>{
      if(!(o instanceof Mesh))return
      const mat:MeshStandardMaterial=o.material=o.material.clone()
      if(mat.name==='glove-soft'){
        o.geometry=fittedCuff(o)
        fabricSurface(mat,cloth,'pressure')
      }
      o.frustumCulled=false
      o.receiveShadow=true
      finish(mat)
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
