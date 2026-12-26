import type {Primitive} from '@gltf-transform/core'
import type {Transform} from '@gltf-transform/extensions'
import sharp from 'sharp'

// The lattice openings are cut out of otherwise solid plates in several
// atlases. A coincident triangle sampling a cutout cannot cover a solid
// one. Test a conservative rectangle including the bilinear filter rim.
export async function opaqueRegion(image:Uint8Array,cutoff:number,offset:number[],scale:number[]){
  const {data,info:{width:w,height:h}}=await sharp(image).ensureAlpha().extractChannel(3).raw().toBuffer({resolveWithObject:true})
  const stride=w+1,holes=new Uint32Array(stride*(h+1))
  for(let y=0;y<h;y++){
    let row=0
    for(let x=0;x<w;x++){
      if(data[x+w*y]<cutoff*255)row++
      holes[(y+1)*stride+x+1]=row+holes[y*stride+x+1]
    }
  }
  if(!holes[holes.length-1])return
  return (u:number,v:number,s:number,t:number)=>{
    const left=Math.floor((offset[0]+u*scale[0])*w)-1,right=Math.ceil((offset[0]+s*scale[0])*w)+1
    const top=Math.floor((offset[1]+v*scale[1])*h)-1,bottom=Math.ceil((offset[1]+t*scale[1])*h)+1
    const x=left-w*Math.floor(left/w),x1=x+right-left
    const y=top-h*Math.floor(top/h),y1=y+bottom-top
    if(x1>w||y1>h)return false
    return holes[stride*y1+x1]-holes[stride*y+x1]===holes[stride*y1+x]-holes[stride*y+x]
  }
}

export async function mask(p:Primitive){
  const mat=p.getMaterial(),uv=p.getAttribute('TEXCOORD_0')
  if(mat?.getAlphaMode()!=='MASK'||!uv)return
  const tex=mat.getBaseColorTexture()?.getImage()
  if(!tex)return
  const tr=mat.getBaseColorTextureInfo()?.getExtension<Transform>('KHR_texture_transform')
  const opaque=await opaqueRegion(tex,mat.getAlphaCutoff(),tr?.getOffset()??[0,0],tr?.getScale()??[1,1])
  if(!opaque)return
  const a:number[]=[],b:number[]=[],c:number[]=[]
  const solid=(x:number,y:number,z:number)=>{
    uv.getElement(x,a);uv.getElement(y,b);uv.getElement(z,c)
    return opaque(Math.min(a[0],b[0],c[0]),Math.min(a[1],b[1],c[1]),Math.max(a[0],b[0],c[0]),Math.max(a[1],b[1],c[1]))
  }
  const match=(i:number,j:number)=>{
    uv.getElement(i,a)
    uv.getElement(j,b)
    return a[0]===b[0]&&a[1]===b[1]
  }
  return {solid,match}
}
