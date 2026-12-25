// Periodic turbulence and cell fields. The weather mask sets the coverage,
// this texture only supplies detail smaller than the satellite pixels.
import {writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {floes} from './floes.mjs'
let seed=232718
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const table=Float32Array.from({length:1024*1024},rand)
const lerp=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
function value(x,y,n){
  x*=n;y*=n
  const a=Math.floor(x),b=Math.floor(y)
  const x0=a&(n-1),x1=(a+1)&(n-1),y0=(b&(n-1))*1024,y1=((b+1)&(n-1))*1024
  const u=smooth(x-a),v=smooth(y-b)
  return lerp(lerp(table[x0+y0],table[x1+y0],u),lerp(table[x0+y1],table[x1+y1],u),v)
}
function cells(x,y,n){
  x*=n;y*=n
  const a=Math.floor(x),b=Math.floor(y)
  let dist=10,second=10
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
    const idx=(i&(n-1))+1024*(j&(n-1))
    const dx=i+table[idx]-x,dy=j+table[idx+512]-y
    const d=dx*dx+dy*dy
    if(d<dist){second=dist;dist=d}else if(d<second)second=d
  }
  return [Math.sqrt(dist),Math.sqrt(second)]
}
function fbm(x,y,n){
  let z=0,a=.48
  for(;n<=1024;n*=2){z+=(value(x,y,n)-.5)*a;a*=.6}
  return z
}
const size=1024
const data=Buffer.alloc(size*size*4)
const ice=floes(size,value,cells,rand)
const pack=x=>Math.round(Math.min(1,Math.max(0,x))*255)
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const p=(j*size+i)*4
 const u=i/size,v=j/size
 const a=fbm(u,v,8),b=fbm(u+.27,v+.13,8)
 const x=u+.07*a,y=v+.07*b
 const [d,d2]=cells(x,y,32)
 const f=fbm(x,y,16)
 const billows=fbm(x+.1,y-.19,64)
 const cell=1-d
 data[p]=pack(.5+1.45*f+.72*b+.15*billows)
 data[p+1]=pack(.2+.57*cell+.7*billows+.25*(d2-d))
 data[p+2]=pack(.5+1.65*billows+.31*(value(u,v,512)-.5))
 data[p+3]=ice[j*size+i]
}
const small=Buffer.alloc(size*size)
for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2)for(let c=0;c<4;c++){
  const p=(y*size+x)*4+c
  small[(y*size+2*x)+c]=Math.round((data[p]+data[p+4]+data[p+4*size]+data[p+4*size+4])/4)
}
await writeFile('public/earth/turbulence.bin',deflateSync(data))
await writeFile('public/earth/small/turbulence.bin',deflateSync(small))
