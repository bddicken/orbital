import {type Document,type Primitive} from '@gltf-transform/core'
import fs from 'node:fs'
import sharp from 'sharp'

// Both resolutions share UVs. At half width the three-texel padding is
// enough for bilinear filtering and a limited first-mipmap contribution.
// A work lamp has a separate field at half linear resolution. Fold it
// into two strips below the main atlas with a guard band at the join.
// This stays within the R8 budget and uses the same sampler and UVs.
async function packLamp(file:string,output:string,lamp:string){
  const {data:base,info:{width:w,height:h}}=await sharp(file).greyscale().raw().toBuffer({resolveWithObject:true})
  const {data:src,info}=await sharp(lamp).greyscale().raw().toBuffer({resolveWithObject:true})
  if(info.width!==w||info.height!==h||w%4||h%4)throw Error('Work lamp UV mismatch')
  const height=h+h/4+16
  const pixels=Buffer.alloc(w*height)
  base.copy(pixels)
  for(let side=0;side<2;side++){
    for(let row=-8;row<h/4+8;row++){
      const y=Math.max(0,Math.min(h-2,side*h/2+row*2))
      let j=(row+h+8)*w+side*w/2
      for(let x=0;x<w;x+=2){
        const i=y*w+x
        const e=src[i]**2+src[i+1]**2+src[i+w]**2+src[i+w+1]**2
        pixels[j++]=Math.round(Math.sqrt(.25*e))
      }
    }
  }
  await sharp(pixels,{raw:{width:w,height,channels:1}}).webp({lossless:true,effort:5}).toFile(output)
  return h/height
}

export async function copyIllumination(folder:string,out:string,id:string,work=false){
  fs.copyFileSync(folder+id+'.light.webp',out+id+'.webp')
  const path=out+id+'-surfaces.webp'
  const source=folder+id+'.illumination.webp'
  const scale=work?await packLamp(source,path,folder+id+'.work.webp'):1
  if(!work)fs.copyFileSync(source,path)
  const map=sharp(path)
  const {width,height}=await map.metadata()
  if(!width||!height||width%2||height%2)throw Error('Invalid cabin light map '+id)
  await map.resize(width/2,height/2,{kernel:'linear'}).webp({lossless:true,effort:5}).toFile(out+id+'-compact.webp')
  return scale
}

// At the edge where an uncharted fillet shares a vertex with a
// mapped wall or panel, give the untextured triangle its
// own copy. No position changes and no additional triangles are needed.
function surfaceUV(doc:Document,p:Primitive,uv:Float32Array,faces:Uint8Array){
  const indices=p.getIndices()!
  const count=uv.length/2
  const original=indices.getArray()!
  const split=new Map<number,number>()
  const next=new Uint32Array(original)
  for(let i=0;i<original.length;i+=3){
    if(faces[i/3])continue
    for(let j=i;j<i+3;j++){
      const src=original[j]
      if(!uv[src*2])continue
      if(!split.has(src))split.set(src,count+split.size)
      next[j]=split.get(src)!
    }
  }
  if(faces.includes(2)){
    // In the runtime a fourth light component carries progress through
    // the two maps. A VEC3 vertex gets the same 1.0 default from WebGL.
    const energy=p.getAttribute('_IRRADIANCE'),open=p.getAttribute('COLOR_1')
    if(!energy||!open)throw Error('Animated patch has no second light sample')
    const raw=energy.getArray()!
    const rgba=new Uint8Array(count*4)
    for(let i=0;i<count;i++){
      rgba[4*i]=raw[3*i]
      rgba[4*i+1]=raw[3*i+1]
      rgba[4*i+2]=raw[3*i+2]
      rgba[4*i+3]=255
    }
    for(let i=0;i<faces.length;i++)if(faces[i]===2)for(let j=0;j<3;j++){
      const v=original[3*i+j]
      if(!(uv[2*v]>0&&uv[2*v]<.5))throw Error('Moving patch UV outside the first half')
      if(open.getElementSize()===4&&!open.getArray()![4*v+3])throw Error('Missing cover binding')
    }
    energy.setType('VEC4').setArray(rgba)
  }
  if(split.size){
    indices.setArray(next)
    for(const attr of p.listAttributes()){
      const width=attr.getElementSize(),source=attr.getArray()!
      if(!(source instanceof Float32Array||source instanceof Uint8Array))throw Error('Unexpected cabin data type')
      const values=source instanceof Uint8Array?new Uint8Array((count+split.size)*width):
        new Float32Array((count+split.size)*width)
      values.set(source)
      for(const [from,to] of split){
        for(let k=0;k<width;k++)values[width*to+k]=source[width*from+k]
      }
      attr.setArray(values)
    }
  }
  // A vertex near a moving lid can carry a second irradiance sample
  // even on a fixed wall. Only paired charts have a matching tile half
  // an atlas away. Leave the uncharted copies free to use both samples.
  const open=p.getAttribute('COLOR_1')
  if(faces.includes(2)&&open?.getElementSize()===4){
    const up=open.getArray()!
    for(let i=0;i<faces.length;i++)if(faces[i]&&faces[i]!==2){
      for(let j=0;j<3;j++)up[4*original[3*i+j]+3]=0
    }
  }
  const tex=new Float32Array((count+split.size)*2)
  tex.set(uv)
  p.setAttribute('TEXCOORD_1',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
    .setType('VEC2').setArray(tex))
}

export function illumination(folder:string,room:string,scale=1){
  const coordinates=fs.readFileSync(folder+room+'.uv')
  const mapped=fs.readFileSync(folder+room+'.faces')
  const pages=new Float32Array(coordinates.buffer,coordinates.byteOffset,coordinates.byteLength/4)
  if(scale!==1)for(let i=1;i<pages.length;i+=2)pages[i]*=scale
  let face=0,point=0
  return {
    apply(doc:Document,p:Primitive,mappedSurface=true){
      const last=face+p.getIndices()!.getCount()/3
      const end=point+2*p.getAttribute('POSITION')!.getCount()
      const mask=mapped.subarray(face,last)
      if(mappedSurface&&mask.some(v=>v!==0))surfaceUV(doc,p,pages.subarray(point,end),mask)
      face=last
      point=end
    },
    check(){
      if(face!==mapped.length||point!==pages.length)throw Error('Light-map size mismatch '+room)
    },
  }
}
