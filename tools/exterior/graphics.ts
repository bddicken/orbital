import {createCanvas} from '@napi-rs/canvas'
import sharp from 'sharp'
import type {Rect} from '../interior/mesh'
const size=2048
const pixels=createCanvas(size,size)
const ctx=pixels.getContext('2d')
const codes=new Map<string,Rect>()
let x=0,y=0

export function label(text:string,paper='#d4c6a3',ink='#2b231b'):Rect{
  const key=[text,paper,ink].join(' / ')
  if(codes.has(key))return codes.get(key)!
  const w=4*Math.min(173,Math.max(27,Math.round(text.length*10.45))),h=64
  if(x+w+8>size){x=0;y+=h+10}
  if(y+72>size-480)throw Error('Exterior label sheet is full')
  ctx.fillStyle=paper
  ctx.fillRect(x,y,w+8,h+8)
  ctx.fillStyle=ink
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 61px Helvetica, sans-serif'
  ctx.save()
  ctx.translate(x+4+w/2,y+h/2+7)
  ctx.scale((w-19)/ctx.measureText(text).width,1)
  ctx.fillText(text,0,0)
  ctx.restore()
  const rect:Rect=[(x+4)/size,(y+4)/size,w/size,h/size]
  codes.set(key,rect)
  x+=w+9
  return rect
}

export async function saveExteriorLabels(directory:string){
  reelLabel()
  for(let i=1;i<=4;i++)releaseMark(i)
  await sharp(pixels.toBuffer('image/png')).webp({quality:96,smartSubsample:true})
    .toFile(directory+'/markings.webp')
}

// Like the reel, these occupy fixed positions in the atlas so the arm,
// tether and roll-out assemblies can be regenerated independently.
export function releaseMark(index:number):Rect{
  const x=16+(index-1)*144,y=1584
  ctx.save()
  ctx.fillStyle='#ebe9e3'
  ctx.fillRect(x,y,136,136)
  ctx.fillStyle='#28262c'
  ctx.font='bold 74px Helvetica, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  ctx.fillText('R'+index,x+68,y+94)
  ctx.restore()
  return [(x+7)/size,(y+7)/size,122/size,122/size]
}

// Fixed patch beside the two arm emblems. A partial build of the arm
// and a partial build of the reel must produce the same UV coordinates.
export function reelLabel():Rect{
  const x=1590,y=1736
  ctx.save()
  ctx.fillStyle='#e2dfd4'
  ctx.fillRect(x,y,345,304)
  ctx.fillStyle='#1b1b21'
  ctx.font='209px Helvetica,sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  ctx.fillText('2·3',x+172,y+208)
  ctx.font='bold 18px Helvetica,sans-serif'
  ctx.fillText('SAFETY TETHER',x+172,y+245)
  ctx.font='15px monospace'
  ctx.fillText('EVA     85 FT',x+172,y+268)
  ctx.restore()
  return [(x+5)/size,(y+5)/size,335/size,294/size]
}

// Print directly on the gently creased insulation. Keep the lettering
// sharp around the circumference by allocating the long faces a separate row.
export function armInsignia(){
  const y=size-310
  ctx.save()
  ctx.translate(8,y)
  ctx.fillStyle='#e4e3da'
  ctx.fillRect(-8,-8,1128,303)
  ctx.fillStyle='#161617'
  ctx.font='293px Times New Roman,serif'
  ctx.textBaseline='alphabetic'
  ctx.textAlign='left'
  ctx.save()
  ctx.translate(14,248)
  ctx.scale(1053/ctx.measureText('Canada').width,1)
  ctx.fillText('Canada',0,0)
  ctx.restore()
  ctx.fillStyle='#9f211d'
  for(const x of [910,1026])ctx.fillRect(x,39,38,79)
  ctx.save()
  ctx.translate(987,79)
  ctx.beginPath()
  const side=[[0,-34],[7,-21],[13,-25],[10,-5],[19,-14],[21,-10],[30,-12],[27,-1],[31,1],[16,14],[17,21],[2,19],[2,32]]
  for(const [x,y] of side)ctx.lineTo(x,y)
  for(const [x,y] of side.toReversed())ctx.lineTo(-x,y)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.translate(1300,144)
  ctx.fillStyle='#d1bc96'
  ctx.fillRect(-151,-151,302,302)
  ctx.strokeStyle=ctx.fillStyle='#342c21'
  ctx.lineWidth=11
  ctx.beginPath()
  ctx.arc(0,0,126,0,Math.PI*2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-88,28)
  ctx.bezierCurveTo(34,-149,147,-17,43,43)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-102,48)
  ctx.lineTo(0,-18)
  ctx.lineTo(97,48)
  ctx.lineTo(0,10)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-6,-61,14,0,Math.PI*2)
  ctx.fill()
  ctx.font='bold 33px Helvetica,sans-serif'
  ctx.textAlign='center'
  ctx.fillText('CSA ASC',0,72)
  ctx.restore()
  return {canada:[8/size,y/size,1102/size,285/size] as Rect,
    badge:[1165/size,(y+1)/size,286/size,286/size] as Rect}
}
