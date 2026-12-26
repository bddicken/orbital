import {createCanvas} from '@napi-rs/canvas'
import {Color} from 'three'
import {Build,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'

// Labels set letter by letter from one shared alphabet. A finished tile
// per label would fill the atlas, which has little room left, and the
// same few dozen letters serve every plate at a finer resolution.
const cell=34,size=26,face='bold '+size+'px Helvetica, sans-serif'
const ruler=createCanvas(8,8).getContext('2d')
ruler.font=face
const advances=new Map<string,number>()
const advance=(c:string)=>{
  if(!advances.has(c))advances.set(c,Math.max(6,Math.ceil(ruler.measureText(c).width)))
  return advances.get(c)!
}
type Ink='dark'|'light'
function glyph(c:string,ink:Ink){
  const w=advance(c)
  return tile('Glyph '+ink+' '+c,w,cell,g=>{
    g.fillStyle=ink==='dark'?'#ffffff':'#24282a'
    g.fillRect(0,0,w,cell)
    g.fillStyle=ink==='dark'?'#191b1d':'#e9e7dd'
    g.font=face
    g.fillText(c,0,26)
  })
}
export type Surface=(x:number,y:number)=>XYZ

// One line of text, centred or from the left, on a flat or curved face.
export function write(b:Build,text:string,at:Surface,w:number,height:number,paper:Paint=0xffffff,ink:Ink='dark',left=false){
  const total=[...text].reduce((n,c)=>n+advance(c),0),rise=height/size,run=Math.min(rise,w/total)
  let x=left?-w/2:-total*run/2
  for(const c of text){
    const step=advance(c)*run
    if(c!==' '){
      const low=-9*rise-.5*(cell-32)*rise-6.5*rise,high=low+cell*rise
      b.quad(at(x,low),at(x+step,low),at(x+step,high),at(x,high),paper,'print',glyph(c,ink))
    }
    x+=step
  }
}

// Blank paper from the same alphabet, for rules, ticks and bands.
export const spot=(ink:Ink='dark')=>glyph(' ',ink)

// A plain printed plate, in the same material as the letters on it.
export function blank(b:Build,p:XYZ,w:number,h:number,paper:Paint=0xffffff,ink:Ink='dark'){
  const [x,y,z]=p
  b.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],paper,'print',glyph(' ',ink))
}
export function plaque(b:Build,p:XYZ,w:number,h:number,text:string,paper:Paint='#dcdcd4',ink:Ink='dark'){
  const [x,y,z]=p
  blank(b,p,w,h,paper,ink)
  write(b,text,(u,v)=>[x+u,y+v,z+.00032],w*.95,h*.68,paper,ink)
}

// Which letters suit a plate. Dark plates share one near-black and light
// ones take any tint. Coloured lettering needs a tile of its own.
export function inkFor(paper:string,letters:string):Ink|undefined{
  const read=(c:string)=>new Color(c).getHSL({h:0,s:0,l:0},'srgb')
  const plate=read(paper),ink=read(letters)
  if(ink.s>.3&&ink.l>.16&&ink.l<.8)return
  return plate.l>.5?'dark':plate.l<.27&&plate.s<.35?'light':undefined
}
