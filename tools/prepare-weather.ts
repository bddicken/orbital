import sharp from 'sharp'
import {deflateSync} from 'node:zlib'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {bundledTime,nx,ny,thermalUrl} from '../src/weather/source'
import {downloadForecast,downloadHaze} from '../src/weather/forecast'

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
const [west,east,levels,haze]=await Promise.all([
  thermal(false),thermal(true),source(stamp+'-gfs-v3.bin',()=>downloadForecast(bundledTime)),
  source(stamp+'-gefs.bin',()=>downloadHaze(bundledTime)),
])
if(levels.length!==nx*ny*8)throw Error('Incomplete GFS image')
if(haze.length!==nx*ny)throw Error('Incomplete GEFS image')
// Store the same eight bytes per point as the worker. Planar rows of
// differences compress well and keep each channel independent of alpha.
const rows=Buffer.alloc(levels.length)
for(let c=0;c<8;c++)for(let i=0;i<nx*ny;i++){
  const at=(c>=4?nx*ny*4:0)+4*i+(c%4)
  rows[c*nx*ny+i]=levels[at]-(i%nx?levels[at-4]:0)
}
await writeFile(dest+'forecast.bin',deflateSync(rows,{level:9}))
for(let i=haze.length-1;i>=0;i--)if(i%nx)haze[i]-=haze[i-1]
await writeFile(dest+'aerosol.bin',deflateSync(haze,{level:9}))
const img=await sharp({create:{width:2*size,height:size,channels:3,background:'black'}})
  .composite([{input:west,left:0,top:0},{input:east,left:size,top:0}]).removeAlpha().png().toBuffer()
await sharp(img).greyscale().jpeg({quality:95}).toFile(dest+'thermal.jpg')
await sharp(img).resize(size).greyscale().jpeg({quality:93}).toFile(dest+'small/thermal.jpg')
console.log('IR 10.8 μm + GFS + GEFS',new Date(bundledTime).toISOString())

