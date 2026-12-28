import {createCanvas,loadImage,type SKRSContext2D} from '@napi-rs/canvas'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import sharp from 'sharp'
import type {Rect} from '../interior/mesh'

// The wearable in the cabin and the space suit share flight insignia.
// Each square of the atlas has a little edge bleed for minification.
const size=1536
const paper=createCanvas(size,size),ctx=paper.getContext('2d')
const canvas=createCanvas(512,512)
const tags=new Map<string,Rect>()
let x=0,y=0,step=0

export function tile(id:string,w:number,h:number,draw:(c:SKRSContext2D)=>void){
  const rect=tags.get(id)
  if(rect)return rect
  if(x+w+12>size){x=0;y+=step;step=0}
  if(y+h+12>size)throw Error('EMU artwork overflow at '+id)
  const c=canvas.getContext('2d')
  c.save()
  c.clearRect(0,0,w,h)
  c.beginPath();c.rect(0,0,w,h);c.clip()
  draw(c)
  c.restore()
  ctx.drawImage(canvas,0,0,w,h,x,y,w+12,h+12)
  ctx.drawImage(canvas,0,0,w,h,x+6,y+6,w,h)
  const r:Rect=[(x+6.5)/size,(y+6.5)/size,(w-1)/size,(h-1)/size]
  x+=w+12
  step=Math.max(step,h+12)
  tags.set(id,r)
  return r
}

export function stitch(g:SKRSContext2D,w:number,h:number,edge=4){
  g.strokeStyle='#978e7d'
  g.lineWidth=1.54
  g.strokeRect(edge,edge,w-edge*2,h-edge*2)
  g.strokeStyle='#fffbeb'
  g.lineWidth=1
  g.setLineDash([5.5,3.5])
  g.strokeRect(edge,edge,w-edge*2,h-edge*2)
}

export async function drawPatches(){
  fs.mkdirSync('.work/crew',{recursive:true})
  execFileSync(process.execPath,['tools/crew/patches.mjs'])
  const source=await loadImage('.work/crew/patches.png')
  for(const [name,ox,oy,w,h] of [
    ['mission',256,256,338,338],['flag',768,256,342,202],['station',256,768,348,348],
  ] as const){
    tile(name,w,h,g=>{
      g.fillStyle='#e6e5de'
      g.fillRect(0,0,w,h)
      g.drawImage(source,ox-w/2,oy-h/2,w,h,0,0,w,h)
      stitch(g,w,h)
    })
  }

  // The rescue unit bears an original embroidered motif with silhouetted
  // thrusters and the path of a free flyer above Earth.
  tile('rescue',242,362,g=>{
    g.fillStyle='#e4e3de'
    g.fillRect(0,0,242,362)
    const ink='#162439',cream='#f3ebd9',metal='#9cb3ca',gold='#cf9c47'
    function field(hue:string,r:number,base:number){
      g.fillStyle=hue
      g.beginPath()
      g.arc(121,119,r,-Math.PI,0)
      g.lineTo(121+r,153)
      g.lineTo(121+r*.56,187)
      g.lineTo(121+r*.56,base-26)
      g.lineTo(121+r*.77,base)
      g.quadraticCurveTo(121,base+43,121-r*.77,base)
      g.lineTo(121-r*.56,base-26)
      g.lineTo(121-r*.56,187)
      g.lineTo(121-r,153)
      g.closePath()
      g.fill()
    }
    field('#594d43',115,327)
    field(cream,112,324)
    field(ink,108,317)
    g.fillStyle=cream
    g.textAlign='center'
    g.font='bold 20px Arial'
    const words='  AID FOR EVA RESCUE  '
    for(let i=0;i<words.length;i++){
      g.save();g.translate(121,119)
      g.rotate((i/(words.length-1)-.5)*Math.PI)
      g.fillText(words[i],0,-85)
      g.restore()
    }
    const disk=(x:number,y:number,r:number,color:string)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
    }
    for(let j=0;j<18;j++){
      const a=j*1.917
      disk(121+Math.cos(a)*71,119+Math.sin(a)*62,j%3===1?4:1.6,cream)
    }
    g.save();g.translate(121,102);g.rotate(-.47)
    g.fillStyle=metal;g.fillRect(-5,-29,10,58);g.fillRect(-56,-5,112,10)
    g.fillStyle=cream;g.fillRect(-9,-7,18,30)
    g.fillStyle=gold
    for(const s of [-1,1])for(const k of [31,47])g.fillRect(k*s-6,-24,12,48)
    g.restore()
    for(const s of [-1,1]){
      g.save();g.translate(121,204);g.rotate(s*.523)
      g.fillStyle=cream;g.fillRect(-10,-14,20,100)
      g.fillStyle=metal;g.fillRect(-8,-8,5,76)
      g.restore()
      g.save();g.translate(121,201);g.rotate(s*1.99)
      g.fillStyle=cream;g.fillRect(-11,6,22,108)
      g.fillStyle=metal;g.fillRect(-8,10,7,90)
      g.restore()
    }
    g.fillStyle=metal;g.fillRect(83,158,76,69)
    g.fillStyle=cream;g.fillRect(96,163,50,74)
    disk(121,157,30,cream);disk(121,157,22,ink)
    g.fillStyle=gold;g.fillRect(107,146,28,5)
    g.fillStyle=ink;g.fillRect(102,192,38,15)
    g.fillStyle='#b3393f';g.fillRect(74,283,94,6)
    g.fillStyle=cream;g.font='bold 31px Arial';g.fillText('SAFER',121,320)
  })
}

export function patch(name:'flag'|'station'|'mission'|'rescue'){return tags.get(name)!}

export function idTag(text:string,paper='#e3e1d6',ink='#292727',aspect=0){
  const ratio=aspect||Math.max(1,text.length*.636)
  const w=Math.min(452,Math.round(93*ratio)),h=Math.round(w/ratio)
  return tile([text,paper,ink,w,h].join('/'),w,h,c=>{
    c.fillStyle=paper;c.fillRect(0,0,w,h)
    c.fillStyle=ink;c.font='bold '+h+'px Arial'
    c.textBaseline='middle';c.textAlign='center'
    c.translate(w/2,h*.542)
    c.scale(w*.914/c.measureText(text).width,1)
    c.fillText(text,0,0)
  })
}

export function placard(text:string,lines:number,red=false){
  const w=274,h=154
  return tile('plate '+text,w,h,g=>{
    g.fillStyle='#e0ddd2';g.fillRect(0,0,w,h)
    g.fillStyle=red?'#88302c':'#343139';g.fillRect(8,8,w-16,38)
    g.textAlign='center';g.font='bold 25px Helvetica';g.fillStyle='#f9f4df'
    g.fillText(text,w/2,36,w-23)
    g.fillStyle='#514f50'
    for(let i=0;i<lines;i++){
      const step=(h-58)/lines
      const last=i===lines-1?66:0
      for(let j=0;j<35-last/7;j++)if((i*43+j*53)%15>1)
        g.fillRect(11+j*7,52+i*step,6,step*.62)
    }
  })
}

export async function art(id='emu'){
  const png=paper.toBuffer('image/png')
  fs.writeFileSync('.work/'+id+'-patches.png',png)
  return sharp(png).webp({quality:98,smartSubsample:true}).toBuffer()
}
