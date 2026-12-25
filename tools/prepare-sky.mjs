import { EXRLoader } from 'three/addons/loaders/EXRLoader.js'
import { FloatType } from 'three'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const raw=key=>'.work/raw/'+key
const output=key=>'public/earth/'+key
const {data,width:w,height:h}=new EXRLoader().setDataType(FloatType).parse(readFileSync(raw('sky.exr')).buffer)
// The unresolved background is separate from the bright HYG point sources.
// Compress bright peaks to avoid drawing a second, blurred stellar disc.
const sky=Buffer.alloc(w*h*3)
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4
  const p=((h-y-1)*w+x)*3
  const scale=500/Math.sqrt(1+18*Math.max(data[i],data[i+1],data[i+2]))
  for(let c=0;c<3;c++)sky[p+c]=Math.round(scale*Math.sqrt(Math.max(0,data[i+c])))
}
await sharp(sky,{raw:{width:w,height:h,channels:3}}).resize(4096,2048).webp({quality:90}).toFile(output('sky.webp'))
if(process.argv.includes('--stars'))process.exit(0)
await sharp(raw('moon.jpg')).webp({quality:94,effort:5}).toFile(output('moon.webp'))
await sharp(raw('plain.jpg')).resize(8192).webp({quality:89,effort:4}).toFile(output('day.webp'))
await sharp(raw('night.jpg')).resize(8192).greyscale().linear(1.35,0).jpeg({quality:94}).toFile(output('night.jpg'))
await sharp(raw('day.jpg')).resize(1536).webp({quality:86}).toFile(output('map.webp'))
