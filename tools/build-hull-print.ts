import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import sharp from 'sharp'
import { insignia, stencils, type Printer } from './exterior/printing/insignia.ts'

// Pack only printed portions of maps. One insignia can appear on many
// pieces of equipment, including differently sized and rotated UV islands.
export async function buildHullPrint(labels:Buffer){
  const width=3136,pad=12,samples=3
  const tiles:{id:string,w:number,h:number,png:Buffer}[]=[]
  const add:Printer=(id,w,h,color,paint)=>{
    const canvas=createCanvas(w*samples,h*samples)
    const c=canvas.getContext('2d')
    c.scale(w*samples/100,h*samples/100)
    c.fillStyle=color
    c.fillRect(0,0,100,100)
    paint(c)
    tiles.push({id,w,h,png:canvas.toBuffer('image/png')})
  }
  await insignia(add)
  stencils(add)

  // Place each tile on the lowest available run. Blocks of four avoid
  // sharing chroma blocks. Extrude the edges for anisotropy and mipmaps.
  const top=new Uint16Array(width/4)
  top.fill(3072+pad,0,(2048+pad)/4)
  const layers:sharp.OverlayOptions[]=[{input:labels,left:0,top:0}]
  const rects:Record<string,number[]>={}
  for(const {id,w,h,png} of tiles.sort((a,b)=>b.h-a.h||b.w-a.w)){
    if(rects[id]||w%4||h%4||w+pad*2>width)throw Error('Invalid print '+id)
    const span=(w+pad*2)/4
    let y=Infinity,x=0
    for(let i=0;i<=top.length-span;i++){
      const base=Math.max(...top.subarray(i,i+span))
      if(base<y){x=i;y=base}
    }
    top.fill(y+h+pad*2,x,x+span)
    const input=await sharp(png).resize(w,h)
      .extend({top:pad,left:pad,bottom:pad,right:pad,extendWith:'copy'}).png().toBuffer()
    layers.push({input,left:4*x,top:y})
    rects[id]=[4*x+pad,y+pad,w,h]
  }
  const height=Math.ceil(Math.max(...top)/64)*64
  const source=await sharp({create:{width,height,channels:3,background:'#cccac4'}})
    .composite(layers).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const stage=process.argv.includes('--stage')
  const encode=async (suffix:string,side:number)=>{
    const image=await sharp(source.data,{raw:source.info}).resize(side)
      .webp({quality:95,effort:5,smartSubsample:true}).toBuffer()
    const rev=createHash('sha256').update(image).digest('hex').slice(0,10)
    const name='hull-print'+suffix+'.webp'
    writeFileSync((stage?'.work':'public/models')+'/'+name,image)
    console.log({name,side,rev,tiles:tiles.length,bytes:image.length})
    return {url:'./models/'+name+'?rev='+rev,width:side,height:height*side/width}
  }
  const full=await encode('',width)
  const small=await encode('-small',width*3/4)
  writeFileSync((stage?'.work':'src/station')+'/hull-print.json',JSON.stringify({width,height,full,small,rects})+'\n')
}
