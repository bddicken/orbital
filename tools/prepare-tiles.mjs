// One GPU atlas page contains full-size daytime imagery and a half-size
// mip and lights in the right column. Deep-ocean pages use the base map.
import sharp from 'sharp'
import fs from 'node:fs'
const raw='.work/raw/tiles', dest='public/earth/tiles'
fs.mkdirSync(dest,{recursive:true})
const catalog=dest+'/../pages.json'
const existing=fs.existsSync(catalog)?new Set(JSON.parse(fs.readFileSync(catalog,'utf8'))):undefined
sharp.cache(false)
sharp.concurrency(2)
const n=1350, size=21600
async function convert(code){
  console.log('Processing',code)
  const a=await sharp(raw+'/plain-'+code+'.jpg',{limitInputPixels:false}).removeAlpha().raw().toBuffer()
  const b=await sharp(raw+'/night-'+code+'.jpg',{limitInputPixels:false}).greyscale().raw().toBuffer()
  const batch=[]
  for(let row=0;row<16;row++)for(let col=0;col<16;col++){
    const x='ABCD'.indexOf(code[0])*16+col
    const y=(+code[1]-1)*16+row
    if(y<4||y>27)continue
    const path=dest+'/'+x+'-'+y+'.webp'
    if(fs.existsSync(path))continue
    const rgb=Buffer.allocUnsafe(n*n*3), night=Buffer.allocUnsafe(n*n)
    for(let j=0;j<n;j++){
      const p=(row*n+j)*size+col*n
      a.copy(rgb,j*n*3,p*3,(p+n)*3)
      b.copy(night,j*n,p,p+n)
    }
    let count=0
    for(let i=0;i<n*n;i+=7) if(rgb[3*i]>13||rgb[3*i+1]>25||night[i]>8)count++
    if(existing?!existing.has(x+'-'+y):count<35)continue
    const generate=async()=>{
      const mip=await sharp(rgb,{raw:{width:n,height:n,channels:3}}).resize(n/2).raw().toBuffer()
      const lights=await sharp(night,{raw:{width:n,height:n,channels:1}}).resize(n/2).greyscale().linear(1.35,0).raw().toBuffer()
      const atlas=Buffer.allocUnsafe(n*n*4.5)
      for(let i=0;i<n;i++){
        let o=i*n*4.5
        rgb.copy(atlas,o,i*n*3,(i+1)*n*3)
        o+=n*3
        if(i<n/2)mip.copy(atlas,o,i*n*1.5,(i+1)*n*1.5)
        else for(let j=0;j<n/2;j++)atlas.fill(lights[(i-n/2)*n/2+j],o+3*j,o+3*j+3)
      }
      await sharp(atlas,{raw:{width:1.5*n,height:n,channels:3}}).webp({quality:88,effort:3,smartSubsample:true}).toFile(path)
    }
    batch.push(generate())
    if(batch.length>=5) {await Promise.all(batch);batch.length=0}
  }
  await Promise.all(batch)
}
for(const y of [1,2])for(const x of 'ABCD')await convert(x+y)
const keys=fs.readdirSync(dest).filter(k=>k.endsWith('webp')).map(k=>k.split('.')[0])
fs.writeFileSync('public/earth/pages.json',JSON.stringify(keys))
console.log('Atlas pages:',keys.length)
