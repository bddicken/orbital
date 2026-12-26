import {BufferGeometry,Float32BufferAttribute,LatheGeometry,Matrix4,Vector2,Vector3,CylinderGeometry} from 'three'
import {createCanvas,loadImage,type SKRSContext2D} from '@napi-rs/canvas'
import sharp from 'sharp'
import {roscosmos,rkk} from '../exterior/printing/insignia'
import {type Build,type Paint,type Finish,type Rect,type XYZ,Random,TAU,palette as p} from '../interior/mesh'

const size=2048,gutter=32
const atlas=createCanvas(size,size),ctx=atlas.getContext('2d')
const texels=new Map<string,Rect>()
const random=new Random(7315)
const packed:{left:number;right:number;bottom:number}[]=[]

function tile(id:string,w:number,h:number,fn:(c:SKRSContext2D)=>void){
  if(texels.has(id))return texels.get(id)!
  const width=w+2*gutter,height=h+2*gutter
  // Pack small insignia under the agency badge and flag. The large
  // solar tiles no longer force the entire row to their height.
  let left=-1,top=size
  for(const x of [0,...packed.map(p=>p.right)]){
    if(x+width>size)continue
    let y=0
    for(const p of packed)if(p.right>x&&p.left<x+width)y=Math.max(y,p.bottom)
    if(y<top||(y===top&&x<left)){left=x;top=y}
  }
  if(left<0||top+height>size)throw Error('No room for '+id)
  packed.push({left,right:left+width,bottom:top+height})
  const image=createCanvas(w,h),c=image.getContext('2d')
  fn(c)
  // Extrude the outer texel on every side. At distance the filter can
  // cover dozens of texels, especially along a curved flag or wing.
  const x=left+gutter,y=top+gutter
  const bands=(n:number)=>[[0,1,-gutter,gutter],[0,n,0,n],[n-1,1,n,gutter]]
  ctx.imageSmoothingEnabled=false
  for(const [u,sw,dx,dw] of bands(w))for(const [v,sh,dy,dh] of bands(h))
    ctx.drawImage(image,u,v,sw,sh,x+dx,y+dy,dw,dh)
  const rect:Rect=[(x+.5)/size,(y+.5)/size,(w-1)/size,(h-1)/size]
  texels.set(id,rect)
  return rect
}
export function plaque(text:string,color='#26396a',bg='#ecebe6'){
  return tile('label'+text,288,96,c=>{
    c.fillStyle=bg;c.fillRect(0,0,288,96)
    c.font='bold 56px Arial, sans-serif';c.textAlign='center'
    c.fillStyle=color;c.fillText(text,144,69,265)
  })
}
export async function nasaBadge(){
  const image=await loadImage(await sharp('tools/exterior/printing/nasa.svg',{density:360}).png().toBuffer())
  return tile('nasa',216,216,c=>{
    c.fillStyle='#fff'
    c.fillRect(0,0,216,216)
    c.drawImage(image,2,19,212,177)
  })
}
export function flag(us=false){
  return tile(us?'US':'RU',190,100,c=>{
    c.fillStyle='#edebe4';c.fillRect(0,0,190,100)
    if(us){
      c.fillStyle='#a02e38'
      for(let i=0;i<13;i+=2)c.fillRect(0,i*100/13,190,100/13)
      c.fillStyle='#283762';c.fillRect(0,0,76,700/13)
      c.fillStyle='#eee'
      for(let j=0;j<9;j++)for(let i=0;i<6-j%2;i++){
        c.beginPath()
        c.arc((1+2*i+j%2)*76/12,(j+1)*70/13,1.74,0,TAU)
        c.fill()
      }
    }else{
      c.fillStyle='#184478';c.fillRect(0,33,190,34)
      c.fillStyle='#a12b28';c.fillRect(0,67,190,33)
    }
  })
}
export function trunkCells(fin=false){
  const width=fin?316:288
  return tile(fin?'fin':'panel',width,704,c=>{
    c.fillStyle='#939596';c.fillRect(0,0,width,704)
    const nx=fin?7:4,ny=fin?25:14
    const w=(width-12)/nx,h=690/ny
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      // Leave an uncovered stair-step along each fin's diagonal.
      if(fin&&i+.72>1.1+.34*j)continue
      const x=6+w*i,y=7+h*j
      c.fillStyle=random.pick(['#142035','#1f2944','#242c45','#20233b','#182437'])
      c.beginPath()
      for(const [a,b] of [[3,1],[w-4,1],[w-1,4],[w-1,h-4],[w-4,h-1],[4,h-1],[1,h-4],[1,4]])c.lineTo(x+a,y+b)
      c.closePath()
      c.fill()
      c.fillStyle='#dddccd60'
      for(let k=0;k<2;k++)c.fillRect(x+(.25+.5*k)*w,y,.95,h)
      c.fillStyle='#ffffff12'
      for(let k=0;k<10;k++)c.fillRect(x+1,y+(k+.5)*h/10,w-2,.9)
    }
    c.strokeStyle='#484f5c';c.lineWidth=3;c.strokeRect(2,2,width-4,700)
  })
}
// Opposite faces of the four-leaf Russian arrays share a single
// membrane. Cell boundaries on one face line up with the rear lattice.
export function wingSheet(reverse=false){
  const w=360,h=704
  return tile(reverse?'backing':'cells',w,h,c=>{
    const rng=new Random(17656)
    c.fillStyle=reverse?'#b49f71':'#a09989'
    c.fillRect(0,0,w,h)
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const x=i*90+3,y=j*352+6
      c.fillStyle=reverse?'#766348':'#59535b'
      c.fillRect(x,y,84,340)
      for(let u=0;u<4;u++)for(let v=0;v<14;v++){
        const left=x+1+u*20.8,top=y+1+v*24.2
        c.fillStyle=reverse?rng.pick(['#715c42','#655543','#79664f','#6b5744']):
          rng.pick(['#181d30','#23223b','#2b283a','#252135'])
        c.fillRect(left,top,19.9,23.5)
        c.fillStyle=reverse?'#eee3be46':'#b6b5c55c'
        c.fillRect(left+9,top,.95,23.5)
        for(let k=0;k<4;k++)c.fillRect(left,top+3.5+k*5,20,.63)
      }
    }
    if(reverse){
      c.fillStyle='#dac08c'
      for(const y of [2,h-22])for(let x=1;x<w;x+=45)c.fillRect(x,y,43,20)
      c.fillStyle='#bab7aa'
      for(let i=0;i<=4;i++)c.fillRect(i*90-2,0,4,h)
    }
  })
}

// The red stencils are tall, narrow capitals which extend almost to
// the sewn edge. Fit their ink bounds, ignoring the font's descenders.
export function nameTape(cargo:boolean){
  const label=cargo?'ПРОГРЕСС':'СОЮЗ',w=cargo?400:288
  return tile(label,w,100,c=>{
    c.fillStyle='#e7e1d5'
    c.fillRect(0,0,w,100)
    c.font='bold 100px Arial, sans-serif'
    const m=c.measureText(label)
    c.translate(13,14)
    c.scale((w-26)/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),72/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
    c.fillStyle=c.strokeStyle='#992523'
    c.lineWidth=3
    c.fillText(label,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
    c.strokeText(label,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
  })
}

export function agency(brand:'roscosmos'|'rkk'){
  return tile(brand,192,128,c=>{
    c.fillStyle='#e9e4d9'
    c.fillRect(0,0,192,128)
    c.scale(1.92,1.28)
    if(brand==='rkk')rkk(c)
    else roscosmos(c)
  })
}

export const gores=10
export function ultraflex(gold:boolean) {
  const width=948,half=width*.5
  return tile('array'+gold,width,width,c=>{
    c.translate(half,half)
    c.fillStyle=gold?'#74411e':'#b9bbc1'
    c.fillRect(-half,-half,width,width)
    const angle=TAU/gores
    c.rotate(angle*.5)
    for(let k=0;k<gores;k++){
      c.rotate(angle)
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(half*Math.cos(angle*.5),-half*Math.sin(angle*.5))
      c.lineTo(half*Math.cos(angle*.5),half*Math.sin(angle*.5))
      c.closePath()
      c.fillStyle=gold?random.pick(['#dda440','#d7a351','#dda152','#d29b4b']):'#494f69'
      c.fill()
      for(let j=0;j<23;j++){
        const x=58+j*16.8,h=x*Math.tan(angle*.5)-5,columns=Math.floor(2*h/19)
        for(let i=0;i<columns;i++){
          const y=(i-.5*columns)*19
          const pad=(j===19||j===5)&&i===Math.floor(columns*.5)
          c.fillStyle=pad?'#ced6dc':gold?random.pick(['#ad7026','#b1772e','#a96823','#976227']):random.pick(['#16192e','#1c1f3a','#191628','#242236'])
          c.fillRect(x,y,15.3,17.5)
          c.fillStyle=gold?'#ffe8ac5c':'#999fcaaa'
          c.fillRect(x,y,15.3,.9)
          c.fillRect(x+7.4,y,.8,17.5)
        }
      }
      c.rotate(angle*.5)
      c.fillStyle=gold?'#d5a757':'#ad8964'
      c.fillRect(37,-3,half-41,6)
      c.rotate(-angle*.5)
    }
  })
}
export async function saveHardware(file:string){
  await sharp(atlas.toBuffer('image/png')).webp({quality:94,effort:5}).toFile(file)
}
export const polar=(r:number,theta:number,z:number):XYZ=>[Math.cos(theta)*r,Math.sin(theta)*r,z]
export type Profile=[number,number][]
// Fit a decal, strip, or raised cover to the lathed hull. The z stations
// in the section are shared with the shell so nothing cuts the corner of
// a shoulder. Width is measured at the centre of the patch.
export function radiusAt(profile:Profile,z:number){
  for(let i=1;i<profile.length;i++){
    const [end,r]=profile[i],[start,s]=profile[i-1]
    if(z<=end)return s+(r-s)*Math.max(0,(z-start)/(end-start))
  }
  return profile[profile.length-1][1]
}
export function skin(b:Build,profile:Profile,a:number,z:number,width:number,length:number,
    lift:number,color:Paint,finish:Finish='paint',rect?:Rect,bevel=0){
  const from=z-length*.5,to=z+length*.5,r=radiusAt(profile,z)
  const columns=Math.max(1,Math.ceil(width/(r*.052)))
  const x=Array.from({length:columns+1},(_,i)=>(i/columns-.5)*(width-2*bevel))
  const y=[from+bevel,...profile.map(p=>p[0]).filter(k=>k>from+bevel&&k<to-bevel),to-bevel]
  if(bevel){
    x.unshift(-width*.5);x.push(width*.5)
    y.unshift(from);y.push(to)
  }
  const positions:number[]=[],uv:number[]=[],index:number[]=[]
  for(const [j,t] of y.entries())for(const [i,s] of x.entries()){
    const edge=!i||!j||i===x.length-1||j===y.length-1
    const height=lift-(edge?bevel:0)
    positions.push(...polar(radiusAt(profile,t)+height,a-s/r,t))
    uv.push(.5+s/width,(to-t)/length)
    if(i&&j){
      const k=j*x.length+i,n=k-x.length
      index.push(k-1,k,n,n,n-1,k-1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  b.piece(g,new Matrix4(),color,finish,rect)
}
// Positive Z runs out of the station's docking ring toward the engine.
export function radial(b:Build,r:number,a:number,z:number,fn:()=>void,lean=0){
  const n=new Vector3(Math.cos(a)*Math.cos(lean),Math.sin(a)*Math.cos(lean),-Math.sin(lean))
  b.face(polar(r,a,z),n,new Vector3(0,0,-1),fn)
}
export function shell(b:Build,profile:Profile,color:Paint,finish:Finish='paint',count=64,wrinkle=0,ties=0) {
  const g=new LatheGeometry(profile.map(([z,r])=>new Vector2(r,z)),count)
  g.rotateX(Math.PI/2)
  if(wrinkle>0){
    const pos=g.getAttribute('position')
    for(let i=0;i<count;i++)for(let j=1;j<profile.length-1;j++){
      const k=i*profile.length+j
      // Gather the insulation between restraints without driving the
      // cover through a band. The first lathe meridian lies on -Y.
      const angle=TAU*(i/count-.25)
      const freedom=ties?Math.sin(.5*ties*angle)**2:1
      const dr=1+random.range(-wrinkle,wrinkle)*freedom
      pos.setXYZ(k,pos.getX(k)*dr,pos.getY(k)*dr,pos.getZ(k))
      if(!i)pos.setXYZ(count*profile.length+j,pos.getX(k),pos.getY(k),pos.getZ(k))
    }
    g.computeVertexNormals()
    // Match the normals on the duplicated UV seam as well as its positions.
    const normal=g.getAttribute('normal')
    for(let i=0;i<profile.length;i++){
      const k=count*profile.length+i
      const n=new Vector3().fromBufferAttribute(normal,i).add(new Vector3().fromBufferAttribute(normal,k)).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
      normal.setXYZ(k,n.x,n.y,n.z)
    }
  }
  b.piece(g,new Matrix4(),color,finish)
}
export function strap(b:Build,profile:Profile,angle:number,color:Paint){
  const start=profile[0][0],end=profile[profile.length-1][0]
  skin(b,profile,angle,(start+end)*.5,.034,end-start,.013,color,'soft',undefined,.006)
}
export function discSolar(b:Build,r:number,rect:Rect) {
  // Both sides share ten fold lines and shallow valleys. Give each
  // triangular facet its own normal so highlights follow the folds.
  const pos:number[]=[],uv:number[]=[]
  for(let k=0;k<gores;k++){
    const angle=TAU/gores
    const mid=polar(r*Math.cos(angle*.5),angle*(k+.5),-.017)
    const edge=[polar(r,angle*k,0),mid,polar(r,angle*(k+1),0)]
    for(let j=0;j<2;j++)for(const p of [[0,0,0],edge[j],edge[j+1]]){
      pos.push(...p)
      uv.push(.5+.5*p[0]/r,.5-.5*p[1]/r)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  b.piece(g,new Matrix4(),0xffffff,'hardware',rect)
}
export function thruster(b:Build,scale=1) {
  b.disc([0,0,.026*scale],.125*scale,.061*scale,p.gray,'metal',14)
  const g=new CylinderGeometry(.105,.068,.15,22,1,true).rotateX(Math.PI/2)
  b.piece(g,new Matrix4().makeScale(scale,scale,scale).setPosition(0,0,.114*scale),0x595759,'metal')
  b.disc([0,0,.13*scale],.091*scale,.007*scale,0x0a0a0a,'rubber')
  b.hoop([0,0,.185*scale],.105*scale,.007*scale,p.silver,'metal',20)
}
export function port(b:Build,at:XYZ,r:number){
  b.disc(at,r,.036,p.gray,'metal',24)
  b.hoop([at[0],at[1],at[2]+.02],r*.86,r*.12,p.alum,'metal',30)
  b.disc([at[0],at[1],at[2]+.023],r*.78,.016,0x091526,'visor',32)
}
