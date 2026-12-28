import {LatheGeometry,Matrix4,Vector2,Vector3} from 'three'
import {createCanvas,type SKRSContext2D} from '@napi-rs/canvas'
import sharp from 'sharp'
import {roscosmos,rkk} from '../exterior/printing/insignia'
import {type Build,type Paint,type Finish,type Rect,type XYZ,Random,TAU} from '../interior/mesh'

const size=2048,gutter=32
const atlas=createCanvas(size,size),ctx=atlas.getContext('2d')
const texels=new Map<string,Rect>()
// Keep Dragon paint and the Russian cloth independent of the fan pattern.
const random=new Random(2665504573)
const packed:{left:number;right:number;bottom:number}[]=[]

export function tile(id:string,w:number,h:number,fn:(c:SKRSContext2D)=>void){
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
// The two faces line up through the same thin sheet. The spacing of
// the ribbons and transverse joints follows ISS072-E-838106. Preserve
// the separate strips of metal and film at the ends of the strings.
export function wingSheet(reverse=false){
  const w=360,h=704
  return tile(reverse?'backing':'cells',w,h,c=>{
    const random=new Random(17656)
    const metal=reverse?'#cec2ac':'#b3afa3'
    const strip=(x:number,y:number,dx:number,dy:number,color:string)=>{
      c.fillStyle=color
      c.fillRect(x,y,dx,dy)
    }
    strip(0,0,w,h,reverse?'#887244':'#645544')
    const pitch=w/16,step=h/51
    const colors=reverse?['#574939','#675541','#554c45','#5d5041','#594e44']:
      ['#152438','#242338','#18293e','#1f2840','#212134','#2f2c3b']
    for(let bank=0;bank<2;bank++){
      const y=(bank*25.5+.75)*step
      for(let i=0;i<16;i++){
        const x=i*pitch,margin=i%4===0?2.3:.6
        for(let j=0;j<24;j++){
          const top=y+j*step
          const width=pitch-margin-(i%4===3?2.3:.6)
          strip(x+margin,top,width,step-.85,random.pick(colors))
          strip(x+margin,top+step-.91,width,.66,reverse?'#c4bb9d77':'#adb4b968')
          // Tabs bridge adjacent rows in pairs and terminate on the
          // wider conductors that join every fourth column.
          for(const fraction of [.21,.79])
            strip(x+pitch*fraction-.83,top-.82,1.66,1.52,reverse?'#d5b895b0':'#d3cbb9bf')
          if(!reverse){
            strip(x+pitch*.5,top+.1,.64,step-1.5,'#bad1ec57')
            for(let k=1;k<5;k++)strip(x+margin,top+k*step/5,width,.66,'#dce6f61e')
          }
        }
        strip(x-.63,y,1.26,24*step,reverse?'#aa9b87':'#736955')
        const end=bank?h-10:0
        strip(x+1,end,pitch-2,10,reverse?'#b1975f':'#85745e')
        strip(x+1,end+4,pitch-2,1,'#504635')
      }
      for(let i=0;i<=4;i++){
        const x=i*w/4
        strip(x-2.9,y,5.8,24*step,'#493c2c')
        strip(x-1.87,y,3.74,24*step,metal)
        strip(x-1.84,y,.85,24*step,'#fff8e49c')
        for(const at of [y,y+24*step-6]){
          strip(x-6.5,at,13,6,'#d3c7b6')
          strip(x-4,at+1,8,2.9,'#6b624b')
        }
      }
    }
    strip(0,h/2-9,w,18,reverse?'#59442d':'#393837')
    for(let i=0;i<16;i++){
      const x=i*pitch
      strip(x+.9,h/2-8,pitch-1.8,16,'#99794c')
      strip(x+1.2,h/2-7,pitch-2.4,14,reverse?'#a08b67':'#665d4e')
    }
    strip(0,h/2-1.5,w,3,'#514530')
    // Keep fractional coverage of the gaps in alpha. The same filtered
    // sample supplies the glass, metal and forward scatter, even on the
    // half-size atlas. This material remains opaque in the depth pass.
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<=16;i++){
      const bus=i%4===0
      const span=bus?4.4:1.1
      strip(i*pitch-span/2,0,span,h,bus?'#000000c8':'#00000070')
    }
    for(let j=0;j<2;j++){
      const y=(j*25.5+.75)*step
      for(let k=0;k<=24;k++)strip(0,y+k*step-.8,w,.91,'#00000035')
    }
    for(const y of [0,h/2,h])strip(0,y-10,w,20,'#0000009f')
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

export async function saveHardware(file:string){
  await sharp(atlas.toBuffer('image/png')).webp({quality:94,effort:5}).toFile(file)
}
export const polar=(r:number,theta:number,z:number):XYZ=>[Math.cos(theta)*r,Math.sin(theta)*r,z]
export type Profile=[number,number][]
export function radiusAt(profile:Profile,z:number){
  for(let i=1;i<profile.length;i++){
    const [end,r]=profile[i],[start,s]=profile[i-1]
    if(z<=end)return s+(r-s)*Math.max(0,(z-start)/(end-start))
  }
  return profile[profile.length-1][1]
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
