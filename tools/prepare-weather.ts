import sharp from 'sharp'
import {deflateSync} from 'node:zlib'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {bundledTime,nx,ny,thermalUrl} from '../src/weather/source'
import {forecastRun,downloadHaze} from '../src/weather/forecast'

const root='.work/weather/'
const dest='public/earth/'
await Promise.all([mkdir(root,{recursive:true}),mkdir(dest+'small/',{recursive:true})])
async function source(name:string,load:()=>Promise<Uint8Array>){
  const path=root+name
  try{return await readFile(path)}catch{
    const bytes=await load()
    await writeFile(path,bytes)
    return Buffer.from(bytes)
  }
}
const stamp=new Date(bundledTime).toISOString().slice(0,13)
const size=4096
const thermal=(east:boolean)=>source(stamp+'-'+(east?'east':'west')+'.jpg',async()=>{
  const res=await fetch(thermalUrl(east,bundledTime,size))
  if(!res.ok)throw Error('No dated thermal image')
  const bytes=new Uint8Array(await res.arrayBuffer())
  const {width,height}=await sharp(bytes).metadata()
  if(width!==size||height!==size)throw Error('Wrong thermal grid size')
  return bytes
})
const run=forecastRun(bundledTime)
const [west,east,levels,haze,convection]=await Promise.all([
  thermal(false),thermal(true),source(stamp+'-gfs-v3.bin',run.layers),
  source(stamp+'-gefs.bin',()=>downloadHaze(bundledTime)),
  source(stamp+'-convection.bin',run.convection),
])
// Store the same bytes per point as the worker. Planar rows of differences
// compress well and keep each channel independent of alpha.
async function store(name:string,pixels:Buffer,bands:number){
  if(pixels.length!==nx*ny*bands)throw Error('Incomplete '+name+' image')
  const rows=Buffer.alloc(pixels.length)
  const stride=Math.min(bands,4)
  for(let c=0;c<bands;c++)for(let i=0;i<nx*ny;i++){
    const at=(c>=4?nx*ny*4:0)+stride*i+(c%4)
    rows[c*nx*ny+i]=pixels[at]-(i%nx?pixels[at-stride]:0)
  }
  await writeFile(dest+name+'.bin',deflateSync(rows,{level:9}))
}
await store('forecast',levels,8)
await store('convection',convection,4)
await store('aerosol',haze,1)
const img=await sharp({create:{width:2*size,height:size,channels:3,background:'black'}})
  .composite([{input:west,left:0,top:0},{input:east,left:size,top:0}]).removeAlpha().png().toBuffer()
await sharp(img).greyscale().jpeg({quality:95}).toFile(dest+'thermal.jpg')
await sharp(img).resize(size).greyscale().jpeg({quality:93}).toFile(dest+'small/thermal.jpg')
console.log('IR 10.8 μm + GFS + GEFS',new Date(bundledTime).toISOString())

