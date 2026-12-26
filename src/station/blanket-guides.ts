import {
  Box3,BufferAttribute,BufferGeometry,Color,DoubleSide,DynamicDrawUsage,InstancedMesh,
  Matrix4,Mesh,MeshStandardMaterial,Vector3,type Group,
} from 'three'
import {updateInstances} from '../render/instances'
import type {ArrayDrive} from './arrays'

// On the back of each accordion blanket three guidewires pass through
// grommets on alternate hinges. Model the punched tab, lip and cable
// together so a close view needs just one draw per visible wing.
const height=.015
function guide(){
  const pos:number[]=[],rgb:number[]=[],idx:number[]=[]
  function strip(start:number,r1:number,end:number,r2:number,tint:number,tab1=false,tab2=false){
    const n=16,base=pos.length/3,color=new Color(tint)
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,y=Math.cos(a),z=Math.sin(a)
      const edge=Math.min(.009/Math.max(1e-6,Math.abs(y)),z<0?-height/z:.007/z)
      const inner=tab1?edge:r1,outer=tab2?edge:r2
      pos.push(start,y*inner,z*inner,end,y*outer,z*outer)
      rgb.push(color.r,color.g,color.b,color.r,color.g,color.b)
      const k=base+2*i,m=base+2*((i+1)%n)
      idx.push(k,m,m+1,k,m+1,k+1)
    }
  }
  // The through-hole is clear around the wire, even at grazing angles.
  strip(0,.00108,1,.00108,0xa9a99b)
  strip(.0014,0,-.0014,0,0x686056,true,true)
  for(const s of [-1,1]){
    strip(-s*.0014,0,-s*.0014,.0055,0xd2cdbe,true)
    strip(-s*.0014,.0055,-s*.0021,.0047,0xacaea7)
    strip(-s*.0021,.0047,-s*.0021,.0027,0xe1dfd1)
    strip(-s*.0021,.0027,-s*.0014,.00216,0x918d7d)
  }
  strip(-.0014,.00216,.0014,.00216,0x50483b)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  geometry.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  return geometry
}

interface Section {center:Vector3;frame:Matrix4;active?:boolean}
const p=new Vector3(),x=new Vector3(),y=new Vector3(),z=new Vector3()
const eye=new Vector3(),inverse=new Matrix4()
const reach=6.5

// Recover the hinge line in the beta joint's metric frame. Read the
// compressed positions and UVs, independent of meshopt vertex order.
// Both ends of every wire segment share the same deformed contact.
function spans(group:Group,mesh:Mesh){
  const {uv,position,normal}=mesh.geometry.attributes
  if(!uv||!normal)return []
  const local=new Matrix4().copy(group.matrixWorld).invert().multiply(mesh.matrixWorld)
  const back=new Vector3().fromBufferAttribute(normal,0).transformDirection(local).negate()
  const rows=Array.from({length:86},()=>new Map<number,Vector3>())
  for(let i=0;i<position.count;i++){
    const u=Math.round(uv.getX(i)*84),v=Math.round(uv.getY(i)*10)
    if(u%2||v>1&&v<9&&v!==5)continue
    p.fromBufferAttribute(position,i).applyMatrix4(local)
    rows[(p.y<0?0:43)+u/2].set(v,p.clone())
  }
  const pieces:Section[]=[]
  for(const side of [0,43])for(const col of [0,5,10]){
    let previous:Vector3|undefined
    for(let i=0;i<=42;i++){
      const row=rows[side+i],start=row.get(col),next=row.get(col===5?5:col===0?1:9)
      if(!start||!next)return []
      const point=start.clone().lerp(next,.45).addScaledVector(back,height)
      if(previous){
        x.subVectors(point,previous)
        y.crossVectors(back,x).normalize()
        z.crossVectors(x,y).normalize()
        const frame=new Matrix4().makeBasis(x,y,z).setPosition(previous)
        pieces.push({center:previous.clone().lerp(point,.5),frame})
      }
      previous=point
    }
  }
  return pieces
}

export class BlanketGuides {
  readonly material=new MeshStandardMaterial({name:'Guidewire',side:DoubleSide,vertexColors:true,metalness:.58,roughness:.381})
  private banks:{mesh:InstancedMesh;bounds:Box3;pieces:Section[];last:Vector3;scale:number;back:number}[]=[]
  install(arrays:ArrayDrive){
    const geometry=guide()
    for(const {group} of arrays.betas){
      let sheet:Mesh|undefined
      group.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Silicon blanket')sheet=o})
      if(!sheet)continue
      group.updateWorldMatrix(true,true)
      const pieces=spans(group,sheet)
      if(!pieces.length)continue
      const mesh=new InstancedMesh(geometry,this.material,pieces.length)
      mesh.name='Solar blanket guidewires'
      mesh.visible=false
      mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      group.add(mesh)
      const bounds=new Box3().setFromPoints(pieces.map(s=>s.center))
      this.banks.push({mesh,bounds,pieces,last:new Vector3(Infinity,0,0),scale:0,back:Math.sign(group.position.z)})
    }
  }
  update(world:Vector3,scale=1){
    const near=(reach*scale)**2,far=((reach+.64)*scale)**2
    for(const bank of this.banks){
      const {mesh,bounds,pieces,last,back}=bank
      eye.copy(world).applyMatrix4(inverse.copy(mesh.matrixWorld).invert())
      if(eye.distanceToSquared(last)<.12**2&&Math.abs(scale-bank.scale)<.018)continue
      last.copy(eye)
      bank.scale=scale
      // All wires are behind the opaque sheets from the cell side.
      // Leave a margin for the small corrugations and edge-on views.
      const close=back*eye.z>-.29&&bounds.distanceToPoint(eye)<(reach+.64)*scale
      if(!close&&!mesh.count)continue
      let changed=false
      for(const piece of pieces){
        const active=close&&eye.distanceToSquared(piece.center)<(piece.active?far:near)
        if(active!==piece.active){piece.active=active;changed=true}
      }
      if(!changed)continue
      mesh.count=0
      for(const {active,frame} of pieces)if(active)mesh.setMatrixAt(mesh.count++,frame)
      updateInstances(mesh)
    }
  }
}
