// Convert the HYG v4.1 bright-star subset into an independent catalogue
// asset, CC BY-SA 4.0. See public/data/stars.txt for source and field order.
import {readFileSync,writeFileSync} from 'node:fs'

const file=readFileSync('.work/raw/hygdata_v41.csv','utf8')
const stars=[]
const csv=line=>Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^",]*)/g),m=>m[1].replace(/^"|"$/g,''))
const [header,...rows]=file.trimEnd().split(/\r?\n/)
const keys=csv(header)
const get=Object.fromEntries(keys.map((key,i)=>[key,i]))
for(const line of rows){
  const a=csv(line)
  if(a.length!==keys.length)throw Error('CSV field mismatch')
  const mag=Number(a[get.mag])
  if(+a[get.id]===0||!a[get.mag]||mag>7.25)continue
  const ra=Number(a[get.rarad]),dec=Number(a[get.decrad])
  const b=a[get.ci]?Number(a[get.ci]):.41
  // Propagate proper motions to epoch 2026.98 with the catalog's
  // tangent-plane convention for pmra (dRA/dt times cos declination).
  const east=Number(a[get.pmrarad])*26.98,north=Number(a[get.pmdecrad])*26.98
  const x=Math.cos(ra)*Math.cos(dec)-east*Math.sin(ra)-north*Math.cos(ra)*Math.sin(dec)
  const y=Math.sin(ra)*Math.cos(dec)+east*Math.cos(ra)-north*Math.sin(ra)*Math.sin(dec)
  const z=Math.sin(dec)+north*Math.cos(dec)
  const len=Math.hypot(x,y,z)
  const star=[x/len,y/len,z/len,mag,b]
  if(!star.every(Number.isFinite))throw Error('Bad star '+a[get.id])
  stars.push(star)
}
stars.sort((a,b)=>a[3]-b[3])
if(stars.length<10000||stars.length>45000||stars[0][3]!==-1.44)throw Error('Check catalog version')
console.log(stars.length,'stars to V = 7.25')
writeFileSync('public/data/stars.bin',new Float32Array(stars.flat()))
