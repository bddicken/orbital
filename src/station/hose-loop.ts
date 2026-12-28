import {BufferGeometry,Color,DynamicDrawUsage,Float32BufferAttribute,Mesh,MeshStandardMaterial,Vector3} from 'three'
import {ChainPath} from './cable-carrier'
import type {Mechanism,Motion} from './mechanisms'
import type {KeepsakeLight} from '../render/keepsake-light'

const bootScale=1.082

// Measure the ferrule boots and tape along the hose, so they travel
// with the rubber as it rolls over the bend. Only the end fittings
// need sub-millimetre spacing.
function jacket(path:ChainPath,index:number){
  const rings:{s:number;scale:number;shade?:number}[]=[]
  const sample=(s:number,scale=1,shade?:number)=>rings.push({s,scale,shade})
  for(const end of [false,true]){
    const ring=(s:number,scale:number,shade?:number)=>sample(end?path.length-s:s,scale,shade)
    const boot=0x28272a
    ring(0,1,boot)
    ring(.015,1,boot)
    for(let j=0;j<3;j++){
      ring(.018+j*.007,bootScale,0x47454a)
      ring(.022+j*.007,1,boot)
    }
    ring(.041,1,boot)
    ring(.042,1)
    const offset=end?.079+.007*index:.104+.012*index
    const tape=index===1?0x487dad:0xe3ddce
    for(const [start,w] of [[offset,end?.017:.023],[offset-.008,.004]]){
      ring(start-.0005,1)
      ring(start,1.025,tape)
      ring(start+w,1.025,tape)
      ring(start+w+.0005,1)
    }
  }
  rings.sort((a,b)=>a.s-b.s)
  // Fill only gaps longer than the usual sampling interval. The tape
  // edges retain their short bevels even when a band crosses the apex.
  return rings.flatMap((ring,i)=>{
    const gap=(rings[i+1]?.s??path.length)-ring.s
    const steps=Math.max(1,Math.round(gap/path.pitch))
    return Array.from({length:steps},(_,j)=>({...ring,s:ring.s+gap*j/steps}))
  })
}

export function hoseLoop(part:Mechanism,hoses:NonNullable<Motion['hoses']>,light:KeepsakeLight,clock:{value:number}){
  const sides=8
  let count=0
  const paths=hoses.map((hose,index)=>{
    const path=new ChainPath(hose,part.shift)
    const rings=jacket(path,index)
    const base=count
    count+=rings.length*sides
    return {path,base,hose,rings}
  })
  const points=new Float32BufferAttribute(count*3,3).setUsage(DynamicDrawUsage)
  const normals=new Float32BufferAttribute(count*3,3).setUsage(DynamicDrawUsage)
  const colors=new Float32BufferAttribute(count*3,3)
  const indices:number[]=[],color=new Color()
  const circle=Array.from({length:sides},(_,k)=>{
    const angle=k*2*Math.PI/sides
    return {x:Math.cos(angle),y:Math.sin(angle)}
  })
  for(const {base,hose,path,rings} of paths)for(let j=0;j<rings.length;j++){
    const start=base+j*sides
    const {s,shade}=rings[j]
    color.setHex(shade??hose.color).multiplyScalar(Math.min(1,.45+5.5*Math.min(s,path.length-s)))
    for(let k=0;k<sides;k++){
      colors.setXYZ(start+k,color.r,color.g,color.b)
      if(j===rings.length-1)continue
      const a=start+k,b=start+(k+1)%sides
      indices.push(a,b,a+sides,b,b+sides,a+sides)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',points)
  geometry.setAttribute('normal',normals)
  geometry.setAttribute('color',colors)
  geometry.setIndex(indices)
  const material=light.apply(new MeshStandardMaterial({vertexColors:true,roughness:.41}))
  const mesh=new Mesh(geometry,material)
  mesh.name=part.motion.name+' hoses'
  mesh.userData.deforming=true
  const point=new Vector3(),tangent=new Vector3(),side=new Vector3(),normal=new Vector3()
  mesh.onBeforeRender=()=>{
    point.copy(geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld)
    light.update(point,part.id,clock.value*1000)
  }
  part.hoseClearance=(eye,t)=>{
    let gap=Infinity
    for(const {path,hose} of paths)gap=Math.min(gap,path.distance(eye,t)-hose.radius*bootScale)
    return gap
  }
  part.onLight(t=>{
    for(const {base,hose,path,rings} of paths)for(let j=0;j<rings.length;j++){
      const radius=hose.radius*rings[j].scale
      path.point(rings[j].s,t,point,tangent)
      side.crossVectors(path.up,tangent)
      for(let k=0;k<sides;k++){
        const {x,y}=circle[k],index=base+j*sides+k
        normal.copy(side).multiplyScalar(x).addScaledVector(path.up,y)
        points.setXYZ(index,point.x+radius*normal.x,point.y+radius*normal.y,point.z+radius*normal.z)
        normals.setXYZ(index,normal.x,normal.y,normal.z)
      }
    }
    points.needsUpdate=normals.needsUpdate=true
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  })
  return mesh
}
