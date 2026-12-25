import { createCanvas } from '@napi-rs/canvas'
import sharp from 'sharp'
import {buildHullPrint} from './build-hull-print.ts'

// Identification stencils in the style of the panel tags visible on
// STS-112 and STS-118. Numbers are local to the reconstructed grid.
const width=256,height=48,cols=8,rows=64
const atlas=createCanvas(width*cols,height*rows)
const ctx=atlas.getContext('2d')
for(let row=0;row<62;row++)for(let col=0;col<cols;col++){
  ctx.save()
  ctx.translate(col*width,row*height)
  if(row>=44){
    const index=(row-44)*cols+col
    const module=1+Math.floor(index/48),key=index%48
    const face=key<32?1+Math.floor(key/16):3+Math.floor((key-32)/4)
    const id=key<32?key%16+1:(key-32)%4+1
    // The cylinder uses 26 of Unity's cells and 40 on the other two
    // nodes. Store the eight sectors of each cone in the unused rows.
    const cone=key>=(module===1?32:40)
    // Harmony and Tranquility share their end-cone cells between ends.
    const faceID=cone?(module>1?'EC':key<40?'AC':'FC'):('C'+face)
    const label='NOD'+module+'/'+faceID+'-'+String(cone?key%8+1:id).padStart(2,'0')
    ctx.fillStyle=module===1?'#d6c59f':'#e6e4dc'
    ctx.fillRect(0,0,width,height)
    ctx.strokeStyle='#272624'
    ctx.lineWidth=1.9
    ctx.strokeRect(3,3,width-6,height-6)
    ctx.fillStyle='#161515'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='bold 43px sans-serif'
    ctx.translate(width/2,height/2+1)
    ctx.scale(235/ctx.measureText(label).width,1)
    ctx.fillText(label,0,0)
    ctx.restore()
    continue
  }
  ctx.fillStyle='#cec2a8'
  ctx.fillRect(0,0,width,height)
  const id=row<10?'LAB':row<22?'JPM':row<32?'A/L':'COL'
  const local=row-(row<10?0:row<22?10:row<32?22:32)
  const label=id+' / C'+(col+1)+'-'+String(local+1).padStart(2,'0')
  const pass=ctx.createLinearGradient(0,0,width,height)
  pass.addColorStop(0,'#c6b798')
  pass.addColorStop(.13,'#e7dec0')
  pass.addColorStop(.42,'#dbcdad')
  pass.addColorStop(.8,'#d5c5a7')
  pass.addColorStop(1,'#b69a72')
  ctx.fillStyle=pass
  ctx.fillRect(2,2,width-4,height-4)
  ctx.strokeStyle='#8b7f67'
  ctx.lineWidth=1.3
  ctx.strokeRect(4,4,width-8,height-8)
  ctx.fillStyle='#201d1a'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 42px sans-serif'
  ctx.translate(width/2,height/2+2)
  ctx.scale(222/ctx.measureText(label).width,1)
  ctx.fillText(label,0,0)
  ctx.restore()
}
// The four fastener numbers can fill the field of view on approach.
ctx.fillStyle='#e8e6dd'
ctx.fillRect(0,62*height,width*cols,2*height)
ctx.fillStyle='#161515'
ctx.textAlign='center'
ctx.textBaseline='middle'
ctx.font='bold 78px sans-serif'
for(let col=0;col<4;col++)ctx.fillText(String(1+col),width*(col+.5),63*height+1)
// Use the unused half of the last two rows for the large PMA covers.
for(let col=4;col<7;col++){
  ctx.save()
  ctx.translate((col+.5)*width,63*height)
  ctx.lineWidth=3
  ctx.strokeStyle='#353538'
  ctx.strokeRect(-width*.5+7,-height+6,width-14,2*height-12)
  ctx.font='bold 80px sans-serif'
  ctx.fillText('PMA-'+(col-3),0,3,width-41)
  ctx.restore()
}
const labels=atlas.toBuffer('image/png')
await sharp(labels).webp({quality:95,effort:5}).toFile(
  (process.argv.includes('--stage')?'.work':'public/models')+'/panel-labels.webp')
await buildHullPrint(labels)
