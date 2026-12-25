// A repeating height field for woven insulation and scrim. R is folded
// cloth, G is the fabric weave, B contains microscratches and broad wear.
import sharp from 'sharp'
const size=512,raw={width:size,height:size,channels:3}
const bytes=new Uint8Array(size*size*3)
let seed=36781
const rand=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
const table=Float32Array.from({length:size**2},rand)
const blend=t=>t*t*(3-2*t)
function field(x,y,fx,fy=fx){
  const i=Math.floor(x*fx),j=Math.floor(y*fy)
  const f=blend(x*fx-i),g=blend(y*fy-j)
  const i0=i&(fx-1),i1=(i+1)&(fx-1),j0=(j&(fy-1))*size,j1=((j+1)&(fy-1))*size
  return (table[i0+j0]*(1-f)+table[i1+j0]*f)*(1-g)+(table[i0+j1]*(1-f)+table[i1+j1]*f)*g-.5
}
function cloth(x,y){
  return .54*field(x,y,4,8)+.24*field(x,y,8,16)+.18*field(x,y,16,32)+.06*field(x,y,32,32)+.02*field(x,y,128,64)
}
function ridge(t){return Math.pow(Math.max(0,1-Math.abs(t)),3)}
const sat=val=>Math.round(255*Math.min(1,Math.max(0,val)))
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size
  const s=u+.129*cloth(u+.31,v+.07),t=v+.076*cloth(u-.01,v+.41)
  const crease=cloth(s,t),mask=field(u,v,4)
  const wrinkles=ridge(crease*5.91)
  const dent=ridge(8*cloth(s+.05,t+.01))
  const warp=(x%4)-1.5,weft=(y%4)-1.5
  const thread=Math.max(0,1-.49*((x^y)&4?warp*warp:weft*weft))
  const wear=.31*field(u,v,4)+.18*field(u,v,16)+.14*field(u,v,32)+.14*field(u,v,128)
  const rub=Math.max(0,field(s,t,64,8)-.33)*1.77
  const i=(x+size*y)*3
  bytes[i]=sat(.484+.56*crease+.27*wrinkles*(.65+mask)-.29*dent*(.64-mask)+field(s,t,64,64)*.074+field(s,t,128)*.039)
  bytes[i+1]=sat(.23+.553*thread+.29*(rand()-.5)+.12*field(s,t,128))
  bytes[i+2]=sat(.49+wear+.27*(rand()-.5)+.09*field(s,t,256,32)-rub)
}
for(let i=0;i<284;i++){
  const a=rand()*size,b=rand()*size,theta=rand()*6.28
  const len=rand()**2*77+3,tint=rand()-.52
  for(let j=0;j<len;j++){
    const x=Math.floor(a+j*Math.cos(theta))&(size-1)
    const y=Math.floor(b+j*Math.sin(theta))&(size-1)
    const k=3*(x+size*y)+2
    bytes[k]=sat(bytes[k]/255+.58*tint*Math.sin(j/len*Math.PI))
  }
}
await sharp(bytes,{raw}).png().toFile('public/interior/fabrics.png')
