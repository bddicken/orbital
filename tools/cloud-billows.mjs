// Normalize small-scale contrast in three MODIS cloud samples and close
// the boundaries with overlapping scans. Remove the original large-scale
// weather and illumination before using the fields as density variations.
import sharp from 'sharp'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const sources=[
  ['87000/87456/pacificocean_tmo_2016032_lrg.jpg',339,2700,2335],
  ['43000/43795/clperu_amo_2010107_lrg.jpg',2517,2142,2824],
  ['85000/85943/PacificOcean_amo_2015141_lrg.jpg',240,307,438],
]
const source='.work/raw/'
await mkdir(source,{recursive:true})
const width=1792,overlap=192,n=width+overlap
const packed=Buffer.alloc(3*width*width)
const clip=x=>Math.min(1,Math.max(0,x))
const ramp=x=>.5-.5*Math.cos(Math.PI*clip(x))
const base='https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/'

function integral(data,squared=false){
  const values=new Float64Array((n+1)**2)
  for(let y=0;y<n;y++){
    let sum=0
    for(let x=0;x<n;x++){
      const i=y*n+x,v=data[i]
      sum+=squared?v*v:v
      const j=y*(n+1)+x+1
      values[j+n+1]=sum+values[j]
    }
  }
  return (x,y,r)=>{
    const x0=Math.max(0,x-r),x1=Math.min(n,x+r+1)
    const y0=Math.max(0,y-r),y1=Math.min(n,y+r+1)
    return (values[y1*(n+1)+x1]-values[y1*(n+1)+x0]-values[y0*(n+1)+x1]+values[y0*(n+1)+x0])/((x1-x0)*(y1-y0))
  }
}
for(const [k,[resource,left,top,size]] of sources.entries()){
  const path=source+'cloud-'+resource.split('/')[1]+'.jpg'
  const bytes=await readFile(path).catch(async()=>{
    const response=await fetch(base+resource)
    if(!response.ok)throw Error('Missing MODIS image '+resource)
    const data=Buffer.from(await response.arrayBuffer())
    await writeFile(path,data)
    return data
  })
  const pixels=await sharp(bytes).extract({left,top,width:size,height:size}).resize(n,n)
    .greyscale().raw().toBuffer()
  const mean=integral(pixels),square=integral(pixels,true)
  const radius=k===2?174:128
  const out=new Float32Array(width*width),power=new Float32Array(width*width)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=(y%width)*width+x%width
    const weight=ramp(Math.min(x,n-1-x)/overlap)*ramp(Math.min(y,n-1-y)/overlap)
    const base=mean(x,y,radius)
    const variance=Math.max(0,square(x,y,radius)-base*base)
    const detail=pixels[y*n+x]-base
    const mid=pixels[y*n+x]-mean(x,y,19)
    const v=(detail+.447*mid)/Math.sqrt(variance+169)
    out[j]+=weight*v
    power[j]+=weight*weight
  }
  for(let j=0;j<width*width;j++){
    packed[3*j+k]=Math.round(255*clip(.5+.218*out[j]/Math.sqrt(power[j])))
  }
}
await mkdir('public/earth/small',{recursive:true})
for(const size of [width,width/2]){
  const folder='public/earth/'+(size===width?'':'small/')
  const data=await sharp(packed,{raw:{width,height:width,channels:3}})
    .resize(size).webp({nearLossless:true,quality:59,effort:4}).toBuffer()
  await writeFile(folder+'billows.webp',data)
  console.log('Cloud detail',size,data.length)
}

