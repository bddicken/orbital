import {createCanvas,loadImage} from '@napi-rs/canvas'
import sharp from 'sharp'
import type {Rect} from '../interior/mesh'

export type Mark='stencil'|'letter'|'engraved'|'warning'|'serial'|'port'|'stripe'|'hull'|'hatch'|'case'|'tank'|'badge'|'alloy'
const size=2048,depth=3072,step=128,pad=12
const texture=createCanvas(size,depth)
const pen=texture.getContext('2d')
const known=new Map<string,Rect>()
const used=new Uint16Array(depth/step)
function text(value:string,left:number,top:number,w:number,h:number,ink:string,mono=false){
  pen.save()
  pen.font=mono?'bold 92px Menlo, monospace':'bold 92px Helvetica, sans-serif'
  pen.fillStyle=ink
  pen.textAlign='center'
  pen.textBaseline='alphabetic'
  pen.translate(left+w*.5,top+h)
  pen.scale(w/pen.measureText(value).width,h/66)
  pen.fillText(value,0,0)
  pen.restore()
}

// The panel letters and geometry follow the marks in the truss atlas.
// Smaller equipment tags use reconstructed local designations.
export function marking(value:string,kind:Mark):Rect{
  const key=kind+'/'+value
  const prior=known.get(key)
  if(prior)return prior
  const w=kind==='badge'?126:kind==='stripe'?512:kind==='serial'?428:
    Math.min(650,Math.max(112,52*value.length+18))
  const h=step-2*pad
  // Let small plates use the ends of earlier rows. Each entry keeps its
  // padding on both sides, including where two plates share a mip level.
  const span=w+2*pad,row=used.findIndex(start=>start+span<=size)
  if(row<0)throw Error('Worksite label atlas full')
  const x=used[row],y=step*row
  used[row]+=span
  pen.save()
  pen.translate(x+pad,y+pad)
  const dark=kind==='engraved',light=kind==='port'
  const paper=kind==='case'?'#c1b38e':dark?'#29292b':kind==='warning'?'#d38539':light?'#d2c7a9':kind==='hull'||kind==='hatch'?'#dfdcd2':'#e3decb'
  const ink=dark?'#ebeadf':'#222121'
  pen.fillStyle=paper
  pen.fillRect(-pad,-pad,w+2*pad,step)
  if(kind==='badge'){
    // Reserve the patch here. Its vector artwork is loaded at export.
    pen.fillStyle='#bfb69e'
    pen.fillRect(-pad,-pad,w+2*pad,step)
  }else if(kind==='stripe'){
    pen.fillStyle='#cc9a48'
    pen.fillRect(0,0,w,h)
    pen.fillStyle=ink
    for(let i=-1;i<6;i++){
      pen.beginPath()
      pen.moveTo(i*w/5,0)
      pen.lineTo(i*w/5+w/10,0)
      pen.lineTo((i+1)*w/5,h)
      pen.lineTo(i*w/5+w/10,h)
      pen.fill()
    }
  }else if(kind==='serial'){
    pen.fillStyle=ink
    pen.fillRect(0,0,w,h)
    text(value,13,12,w-26,27,paper,true)
    pen.fillStyle=paper
    pen.fillRect(10,49,w-20,46)
    pen.fillStyle='#202122'
    // Fine identification bars on the lower half of each data plate.
    for(let i=17;i<w-24;){
      const code=value.charCodeAt(i%value.length)
      const band=1+((code^i)&3)
      pen.fillRect(i,53,band,38)
      i+=band+2+(code%4)
    }
  }else if(kind==='alloy'){
    pen.fillStyle='#b6b5af'
    pen.fillRect(-pad,-pad,w+2*pad,step)
    pen.font='92px Menlo, monospace'
    pen.textBaseline='alphabetic'
    pen.translate(12,h-17)
    pen.scale((w-24)/pen.measureText(value).width,(h-34)/66)
    pen.fillStyle='#46423e'
    pen.fillText(value,0,0)
  }else if(kind==='tank'){
    pen.fillStyle='#dfdcd6'
    pen.fillRect(-pad,-pad,w+2*pad,step)
    text(value,13,22,w-26,h-44,ink)
  }else if(kind==='case'){
    // Individual letters run down the two labels on the toolbox lids.
    const step=(w-30)/value.length
    for(let i=0;i<value.length;i++){
      pen.save()
      pen.translate(15+(i+.5)*step,h/2)
      pen.rotate(Math.PI/2)
      text(value[i],-23,-step*.33,46,step*.66,ink,true)
      pen.restore()
    }
  }else if(kind==='hatch'){
    text(value,14,15,w-28,h-30,'#7b392d')
  }else if(kind==='hull'){
    // Red stencil on cloth, below the arrow that gives its direction.
    const red='#6a2a22'
    text(value,w*.12,h*.52,w*.76,h*.4,red)
    pen.fillStyle=red
    pen.fillRect(w*.47,h*.2,w*.06,h*.24)
    pen.beginPath();pen.moveTo(w*.5,h*.05);pen.lineTo(w*.62,h*.23);pen.lineTo(w*.38,h*.23);pen.fill()
  }else{
    if(kind!=='letter'){
      pen.strokeStyle=ink
      pen.lineWidth=1.8
      pen.strokeRect(4,4,w-8,h-8)
    }
    if(kind==='letter')text(value,.27*w,17,.46*w,70,ink)
    else text(value,13,22,w-26,60,ink,light)
  }
  pen.restore()
  const rect:Rect=[(x+pad)/size,(y+pad)/depth,w/size,h/depth]
  known.set(key,rect)
  return rect
}

export async function saveTags(file:string){
  const badge=known.get('badge/NASA')
  if(badge){
    const logo=await loadImage(await sharp('tools/exterior/printing/nasa.svg',{density:190}).png().toBuffer())
    pen.drawImage(logo,badge[0]*size,badge[1]*depth,badge[2]*size,badge[3]*depth)
  }
  await sharp(texture.toBuffer('image/png')).webp({quality:96,effort:5,smartSubsample:true}).toFile(file)
}
