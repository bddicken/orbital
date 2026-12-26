import type {ShellOcclusion} from './shell-occlusion'
import {BufferGeometry,InstancedMesh,Mesh,Sphere,type BufferAttribute,type Frustum,type Vector3} from 'three'

export interface Reduction {error:number;index:BufferAttribute}

// A small drop in resolution should not switch a part back and forth
// between levels. Only the main view advances the remembered level.
export function reduction(levels:readonly {error:number}[],pixel:number,last:number,budget:number){
  for(let i=levels.length-1;i>0;i--){
    if(levels[i].error<=pixel*(last>=i?.62:budget))return i
  }
  return 0
}

const sphere=new Sphere()

// A family of identical fixed parts. Keep the original mesh at every
// mount for contact, but submit at most one draw per visible resolution.
// The Sun uses a separate stable batch, independent of the viewer.
export class Repeated {
  private groups:{draw:InstancedMesh;slots:Int32Array;dirty:boolean}[]=[]
  private last:Uint8Array
  constructor(private mounts:Mesh[],private levels:Reduction[],casterLayer:number){
    const ref=mounts[0],g=ref.geometry,parent=ref.parent!
    this.last=new Uint8Array(mounts.length)
    if(!g.boundingSphere)g.computeBoundingSphere()
    for(const m of mounts){
      m.updateMatrix()
      m.layers.disableAll()
    }
    const batch=(level:Reduction)=>{
      const view=new BufferGeometry()
      view.attributes={...g.attributes}
      view.index=level.index
      view.boundingBox=g.boundingBox
      view.boundingSphere=g.boundingSphere
      const draw=new InstancedMesh(view,ref.material,mounts.length)
      draw.name=ref.userData.worksite
      draw.userData.worksite=ref.userData.worksite
      draw.userData.layer='solid'
      draw.matrixAutoUpdate=false
      parent.add(draw)
      return draw
    }
    for(const level of levels){
      const draw=batch(level)
      draw.receiveShadow=ref.receiveShadow
      // Individual instances are culled below for every camera, even
      // for the much narrower close shadow and visor views.
      draw.frustumCulled=false
      draw.visible=false
      this.groups.push({draw,slots:new Int32Array(mounts.length).fill(-1),dirty:false})
    }
    if(ref.castShadow){
      // Under five millimetres of error in the station shadow map.
      const caster=batch(levels[reduction(levels,.005,0,1)])
      caster.castShadow=true
      caster.layers.set(casterLayer)
      mounts.forEach((m,i)=>caster.setMatrixAt(i,m.matrix))
      caster.instanceMatrix.needsUpdate=true
      caster.computeBoundingSphere()
    }
  }
  view(frustum:Frustum,eye:Vector3,step:number,fixed:boolean,main:boolean,budget:number,cover?:ShellOcclusion){
    for(const g of this.groups)g.draw.count=0
    const local=this.mounts[0].geometry.boundingSphere!
    for(let i=0;i<this.mounts.length;i++){
      const m=this.mounts[i]
      if(!m.visible||!frustum.intersectsSphere(sphere.copy(local).applyMatrix4(m.matrixWorld))||cover?.outside(sphere))continue
      const footprint=fixed?step:step*Math.max(0,sphere.distanceToPoint(eye))
      const tier=reduction(this.levels,footprint,main?this.last[i]:0,budget)
      if(main)this.last[i]=tier
      const g=this.groups[tier],k=g.draw.count++
      if(g.slots[k]!==i){
        g.slots[k]=i
        g.draw.setMatrixAt(k,m.matrix)
        g.dirty=true
      }
    }
    for(const g of this.groups){
      const m=g.draw
      m.visible=m.count>0
      if(!g.dirty)continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0,16*m.count)
      m.instanceMatrix.needsUpdate=true
      g.dirty=false
    }
  }
}
