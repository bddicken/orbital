import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {Build,TAU,type XYZ,type Paint,type Finish} from '../mesh'
import {metal as m,screw} from './mechanical'

// Turned cross section, listed from the outside housing at the back,
// around the lip and down the bore. The open bore remains in all LODs.
export function turned(b:Build,at:XYZ,sections:number[][],color:Paint,finish:Finish='metal',n=32){
  // Split the corners of the profile, but share normals around each
  // circumference. The barrel then reflects the room continuously and
  // the bevel and the machined face each keep their own highlights.
  const pos:number[]=[],normal:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<sections.length;i++){
    const a=sections[i],c=sections[(i+1)%sections.length]
    const dr=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dr,dz)
    if(length<1e-8)continue
    const side=Math.abs(dz)>Math.abs(dr)
    const base=pos.length/3
    for(let k=0;k<n;k++){
      const x=Math.cos(TAU*k/n),y=Math.sin(TAU*k/n)
      for(const [r,z] of [a,c]){
        pos.push(x*r,y*r,z)
        normal.push(dz*x/length,dz*y/length,-dr/length)
        if(finish==='spun')uv.push(.5+x*r*.016,.25+.5*(side?z:r))
        else if(finish==='machined')uv.push(side?.114+x*r*.016:.62+x*r,.5+(side?z:y*r))
      }
      const j=base+2*k,next=base+2*((k+1)%n)
      indices.push(j,next,next+1,j,next+1,j+1)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new Float32BufferAttribute(normal,3))
  if(uv.length)geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  b.piece(geometry,new Matrix4().makeTranslation(...at),color,finish)
  geometry.dispose()
}

export function annulus(b:Build,at:XYZ,outer:number,inner:number,h:number,color:Paint=m.aluminum,
  finish:Finish='metal',n=32){
  const cut=Math.min((outer-inner)*.224,h*.278,.00245)
  turned(b,at,[[outer,-h],[outer,-cut],[outer-cut,0],[inner+cut,0],[inner,-cut],[inner,-h]],color,finish,n)
}

export function ringBolts(b:Build,at:XYZ,r:number,n:number,size=.0047,offset=.5){
  b.detail(()=>{
    for(let i=0;i<n;i++){
      const a=TAU*(i+offset)/n
      screw(b,at[0]+r*Math.cos(a),at[1]+r*Math.sin(a),at[2],size)
    }
  })
}
