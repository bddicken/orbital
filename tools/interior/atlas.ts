import type {Primitive} from '@gltf-transform/core'
import {createCanvas, type Canvas, type SKRSContext2D} from '@napi-rs/canvas'
import {Random,type Rect} from './mesh'
import sharp from 'sharp'
const size=4096
const atlas=createCanvas(size,size)
const g=atlas.getContext('2d')
const tiles=new Map<string,Rect>()
const rand=new Random(58272)
// Use an integer tile ID in U while building geometry. The fractional
// part is local to the graphic. This lets the packer sort by height once
// it knows every label, instead of consuming a large shelf per small tag.
interface Card {
  id:string
  index:number
  w:number
  h:number
  source:Canvas
}
const cards:Card[]=[]
export function tile(id:string,w:number,h:number,draw:(g:SKRSContext2D)=>void):Rect{
  const existing=tiles.get(id)
  if(existing)return existing
  const index=cards.length
  // Draw in registration order. The procedural artwork shares a seeded
  // generator and must remain independent of its position on the atlas.
  const source=createCanvas(w,h)
  draw(source.getContext('2d'))
  cards.push({id,index,w,h,source})
  const rect:Rect=[index+.125,.125,.75,.75]
  tiles.set(id,rect)
  return rect
}
const mapping:Rect[]=[]
// Keep every maximal free rectangle and put each tile where it leaves the
// shortest gap. Thousands of small labels fit in the space that rows of
// equal height would waste beside and above them.
interface Free {x:number;y:number;w:number;h:number}
interface Spot extends Free {card:Card}
function arrange(scale:number){
  let free:Free[]=[{x:0,y:0,w:size,h:size}],height=0
  const spots:Spot[]=[]
  // Small labels keep every pixel. Pages, cards and signs can give some.
  const fit=(card:Card)=>{
    const k=Math.min(card.w,card.h)<56?1:scale
    return {card,w:Math.round(card.w*k),h:Math.round(card.h*k)}
  }
  for(const {card,w,h} of cards.map(fit).sort((a,b)=>b.h-a.h||b.w-a.w)){
    const W=w+4,H=h+4
    let best:Free|undefined,score=Infinity
    // Fill from the top, so a spare strip stays at the bottom edge.
    for(const f of free)if(f.w>=W&&f.h>=H){
      const s=(f.y+H)*4+Math.min(f.w-W,f.h-H)
      if(s<score){best=f;score=s}
    }
    if(!best)return
    const {x,y}=best,next:Free[]=[]
    height=Math.max(height,y+H)
    spots.push({card,x,y,w,h})
    for(const f of free){
      if(x>=f.x+f.w||x+W<=f.x||y>=f.y+f.h||y+H<=f.y){next.push(f);continue}
      if(x>f.x)next.push({x:f.x,y:f.y,w:x-f.x,h:f.h})
      if(x+W<f.x+f.w)next.push({x:x+W,y:f.y,w:f.x+f.w-x-W,h:f.h})
      if(y>f.y)next.push({x:f.x,y:f.y,w:f.w,h:y-f.y})
      if(y+H<f.y+f.h)next.push({x:f.x,y:y+H,w:f.w,h:f.y+f.h-y-H})
    }
    const inside=(a:Free,b:Free)=>a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h
    free=next.filter((a,i)=>a.w>12&&a.h>12&&!next.some((b,j)=>i!==j&&inside(a,b)&&(!inside(b,a)||j<i)))
  }
  return {spots,height}
}
function pack(primitives:Primitive[]){
  // The sheet is shared by the whole station. When it is full, the larger
  // tiles lose a little resolution together instead of failing the build.
  let scale=1,plan=arrange(scale)
  while(!plan){
    scale-=.03
    if(scale<.6)throw Error('Atlas out of space for '+cards.length+' tiles')
    plan=arrange(scale)
  }
  g.imageSmoothingQuality='high'
  for(const {card:{index,source:c},x,y,w,h} of plan.spots){
    g.drawImage(c,x,y,w+4,h+4)
    g.drawImage(c,x+2,y+2,w,h)
    mapping[index]=[(x+2.5)/size,(y+2.5)/size,(w-1)/size,(h-1)/size]
  }
  mapLabels(primitives)
  console.log('Atlas',tiles.size,'entries,',plan.height,'rows'+(scale<1?', large tiles at '+Math.round(scale*100)+' percent':''))
}

export function mapLabels(primitives:Primitive[]){
  for(const p of primitives){
    if(!['print','laminate','screen'].includes(p.getMaterial()!.getName()))continue
    const uv=p.getAttribute('TEXCOORD_0')!.getArray()!
    for(let i=0;i<uv.length;i+=2){
      const index=Math.floor(uv[i])
      const [x,y,w,h]=mapping[index]
      uv[i]=x+(uv[i]-index-.125)/.75*w
      uv[i+1]=y+(uv[i+1]-.125)/.75*h
    }
  }
}
export function label(text:string,bg='#eae9e1',fg='#1c2830',w=256,h=48){
  return tile('label'+text+bg+fg+w+h,w,h,c=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.strokeStyle='#00000028';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)
    c.fillStyle=fg;c.font='bold '+Math.floor(h*.64)+'px Helvetica, sans-serif';c.textAlign='center'
    c.fillText(text,w/2,h*.742,w-12)
  })
}
function print(c:SKRSContext2D,text:string,x:number,y:number,h:number,w:number,color='#212329'){
  c.fillStyle=color;c.font='bold '+h+'px Helvetica, sans-serif';c.fillText(text,x,y,w)
}
function barcode(c:SKRSContext2D,x:number,y:number,w:number,h:number){
  c.fillStyle='#f9f9f6';c.fillRect(x,y,w,h)
  c.fillStyle='#101215'
  for(let i=4;i<w-4;){
    const s=rand.pick([1,1,2,3])
    c.fillRect(x+i,y+3,s,h*.58)
    i+=s+rand.pick([1,2,3])
  }
  print(c,'S/N  '+Math.floor(rand.range(1000000,9999999)),x+4,y+h-3,h*.22,w-8)
}
export function storage(i:number){
  return tile('storage'+i,256,160,c=>{
    c.fillStyle='#f4f3ea';c.fillRect(0,0,256,160)
    c.fillStyle=['#376c97','#dfaa36','#477958','#a83e30'][i%4];c.fillRect(0,0,256,35)
    print(c,'CARGO TRANSFER BAG',13,25,17,227,'#ffffff')
    print(c,'CTB  '+(i+11)+'   /   '+['SPARES','FOOD','CREW','SCIENCE'][i%4],13,61,19,228)
    print(c,'RETURN  •  STOWAGE',13,79,12,210)
    barcode(c,8,87,240,65)
  })
}
export function patch(i:number){
  return tile('patch'+i,128,128,c=>{
    c.fillStyle='#1d2433';c.fillRect(0,0,128,128)
    const hue=rand.pick(['#d49434','#548abb','#b44638','#ecead1','#82a68a'])
    c.lineWidth=6;c.strokeStyle=hue;c.beginPath();c.arc(64,64,56,0,6.29);c.stroke()
    c.fillStyle='#a9cfe7'
    for(let j=0;j<26;j++)c.fillRect(rand.range(20,107),rand.range(26,87),1.5,1.5)
    c.strokeStyle='#e3e6e8';c.lineWidth=2;c.beginPath();c.ellipse(64,67,49,16,i*.23,0,6.29);c.stroke()
    c.fillStyle=hue;c.beginPath();c.moveTo(31,83);c.lineTo(95,40);c.lineTo(80,65);c.fill()
    print(c,''+(56+i),38,89,54,66,'#f6f6e9')
    print(c,'EXPEDITION',30,32,11,76,'#ffffff')
  })
}
export async function saveAtlas(primitives:Primitive[],out='public/interior/'){
  pack(primitives)
  await sharp(atlas.toBuffer('image/png')).webp({quality:94,smartSubsample:true,effort:5}).toFile(out+'equipment.webp')
  await sharp(out+'equipment.webp').resize(2048).webp({quality:93}).toFile(out+'equipment-small.webp')
}

export function listCard(id:number){
  return tile('listcard'+id,188,260,c=>{
    const r=new Random(1239+id)
    const title=['СХЕМА  СИСТЕМЫ','ЭКИПАЖ • СМ','СВЯЗЬ / СЕАНС','ЭКСПЕРИМЕНТ','ОРБИТА • МКС','ПРИБОРЫ','STOWAGE','FLIGHT NOTES'][id]
    c.fillStyle=['#f7f2e3','#e9ece7','#e8dfce','#fbf9ee'][id%4]
    c.fillRect(0,0,188,260)
    print(c,title,13,21,13,163)
    c.strokeStyle='#5b6164';c.lineWidth=2;c.beginPath();c.moveTo(12,28);c.lineTo(176,28);c.stroke()
    const tint=r.pick(['#4c7666','#365775','#6e4b44'])
    c.strokeStyle='#747774';c.lineWidth=.7
    for(let i=0;i<16;i++){
      const y=37+i*13
      if(i%5===0){
        c.fillStyle=tint;c.fillRect(13,y,7,6)
        print(c,(18+i)+'.'+(11+id),24,y+6,8,26,tint)
      }
      const start=i%5===0?54:24
      for(let col=start;col<168;){
        const width=r.range(3,14)
        c.fillStyle=r.pick(['#4e5459','#656767','#676964'])
        c.fillRect(col,y+1,Math.min(172-col,width),r.range(2.3,4))
        col+=width+r.range(1.5,4)
      }
      if(i%5===4){c.beginPath();c.moveTo(12,y+9);c.lineTo(175,y+9);c.stroke()}
    }
    print(c,(id<6?'МКС':'ISS')+'     '+(22+id)+'  /  41',112,255,8,62)
    c.strokeStyle='#793b2c'
    for(let j=0;j<3;j++){
      c.beginPath();c.ellipse(r.range(39,154),43+Math.floor(r.range(0,14))*13,17,6,-.11,0,Math.PI*2);c.stroke()
    }
  })
}

export function mealCard(i:number){
  const names=['MANGO DRINK','COFFEE','RICE WITH VEGETABLES','TORTILLAS','CHICKEN FAJITAS','MIXED NUTS','APPLE SLICES','PEACHES']
  return tile('meal'+i,177,106,c=>{
    c.fillStyle=i%3===2?'#e7e0ca':'#e9e7da';c.fillRect(0,0,177,106)
    print(c,names[i%names.length],6,19,15,162)
    c.fillStyle='#313330';c.fillRect(6,23,165,1)
    print(c,i<2?'BEVERAGE     /     SINGLE SERVING':'SPACE FOOD SYSTEMS',6,35,9,164)
    print(c,['REHYDRATABLE','HOT','HEAT BEFORE SERVING','READY TO EAT'][i%4],6,47,9,154)
    print(c,'LOT  '+(7051+i*21)+'                  '+(21+i*8)+' G',7,61,9,162)
    barcode(c,7,66,110,32)
    c.fillStyle=i%2?'#ab492e':'#175575';c.fillRect(136,69,33,28)
    print(c,'F'+(i+1),139,89,17,26,'#f2ece3')
  })
}


export function kiboCurtain(){
  return tile('Kibo noren',600,114,c=>{
    c.fillStyle='#144573'
    c.fillRect(0,0,600,114)
    // Painted hiragana きぼう on three separate sections of indigo
    // cloth. Explicit paths keep the atlas independent of installed fonts.
    c.strokeStyle='#efefe9'
    c.lineWidth=10
    c.lineJoin='round'
    c.lineCap='butt'
    const stroke=(draw:()=>void)=>{c.beginPath();draw();c.stroke()}
    stroke(()=>{
      c.moveTo(68,30);c.quadraticCurveTo(104,31,132,23)
      c.moveTo(64,51);c.quadraticCurveTo(99,54,138,42)
      c.moveTo(92,10);c.bezierCurveTo(95,31,109,58,124,73)
      c.moveTo(126,72);c.bezierCurveTo(89,59,72,69,74,81)
      c.bezierCurveTo(74,96,107,96,126,90)
    })
    stroke(()=>{
      c.moveTo(272,17);c.bezierCurveTo(266,42,262,65,268,92)
      c.lineTo(278,70)
      c.moveTo(289,27);c.quadraticCurveTo(313,28,334,24)
      c.moveTo(285,50);c.quadraticCurveTo(315,51,341,44)
      c.moveTo(318,28);c.lineTo(322,82)
      c.bezierCurveTo(322,102,284,95,288,80)
      c.bezierCurveTo(293,66,324,73,342,88)
    })
    c.lineWidth=6
    stroke(()=>{c.moveTo(328,8);c.lineTo(336,21);c.moveTo(339,6);c.lineTo(347,19)})
    c.lineWidth=10
    stroke(()=>{
      c.moveTo(481,17);c.quadraticCurveTo(501,25,522,26)
      c.moveTo(465,52);c.bezierCurveTo(499,41,528,32,527,60)
      c.bezierCurveTo(526,82,506,93,482,96)
    })
    const yarn=new Random(74291)
    for(let i=0;i<60000;i++){
      c.fillStyle=yarn.chance(.53)?'#07000718':'#ffffff11'
      c.fillRect(yarn.range(0,600),yarn.range(0,114),yarn.chance(.1)?7:1,1)
    }
    c.strokeStyle='#6f8d9a80'
    c.lineWidth=.8
    for(let i=0;i<3;i++)c.strokeRect(2+200*i,3,196,108)
  })
}
