import {Build,TAU,type XYZ,type Finish,type Paint,type Rect} from '../interior/mesh'
import {armInsignia} from './graphics'

export const {canada,badge}=armInsignia()
export const cover=0xd7d4c8,hem=0xc6c2b5,cloth=0xe3e0d7
export const black=0x211f1e,bronze=0x997341,ti=0xaaa395,ink=0x443c34
export const ring=(a:number,r:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

export function film(b:Build,profile:number[][],paint:Paint,finish:Finish='metal',sides=32){
  const circle=([z,r]:number[])=>Array.from({length:sides},(_,j)=>ring(j*TAU/sides,r,z))
  for(let i=1;i<profile.length;i++)b.strip(circle(profile[i-1]),circle(profile[i]),paint,finish)
}

// Crinkles come from tension in the blanket, not a changing bump map.
// A pair of diagonal waves models the compression around tie-down seams.
export function wrinkle(a:number,z:number,seed:number){
  const t=z*19.24+seed
  const m=2*a+1.5*Math.sin(3*a+seed)
  const fold=.5+.5*Math.sin(6*a+t+Math.sin(5*a-.23*t))
  return .0034*Math.cos(4*a+seed-.48*t)+.0032*Math.sin(m-1.6*t)
    +.0016*Math.sin(11*a-.32*t+Math.cos(14*a+t))-.0049*fold**8
}

export function blanket(b:Build,profile:number[][],color:Paint,seed=0,n=32){
  const rows=profile.map(([z,r,k=1])=>Array.from({length:n},(_,j)=>{
    const a=j*TAU/n
    return ring(a,r+k*wrinkle(a,z,seed),z+k*.004*Math.sin(a*4+seed))
  }))
  b.loft(rows,color)
}

export function stitches(b:Build,from:number,to:number,angle:number,r:number,seed:number){
  const s=(z:number)=>angle+.021*Math.sin(z*5.2+seed)+.012*Math.cos(z*2+3*seed)
  const line=(k:number,h:number,z:number)=>{
    const a=s(z)+k/r
    return ring(a,r+h+wrinkle(a,z,seed),z)
  }
  const count=Math.ceil((to-from)/.061)
  for(let j=0;j<count;j++){
    const z=from+(to-from)*j/count,e=from+(to-from)*(j+1)/count
    for(const [l,h,x,y,c] of [[-.019,.001,.015,.005,hem],[.015,.005,.017,.001,ink],[.012,.005,.016,.0055,cloth]]){
      b.quad(line(l,h,z),line(x,y,z),line(x,y,e),line(l,h,e),c,'soft')
    }
  }
}

// A curved screen-printed applique. The crest sits proud of the insulation
// and turns down at its margins so that the edges do not float at grazing angles.
export function insignia(b:Build,mark:Rect,z:number,a:number,dir:number,r:number,seed:number){
  const len=.974,w=.238
  const at=(u:number,v:number,h:number)=>{
    const angle=a+dir*v*w/r,y=z+dir*u*len
    return ring(angle,r+h+.0018*Math.sin(y*21.3+1.8*angle+seed),y)
  }
  const n=13,m=10
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const u=i/n-.5,v=j/m-.5,x=u+1/n,y=v+1/m
    const pt=(u:number,v:number)=>at(u,v,.0125)
    b.quad(pt(u,y),pt(x,y),pt(x,v),pt(u,v),0xffffff,'print',
      [mark[0]+i*mark[2]/n,mark[1]+j*mark[3]/m,mark[2]/n,mark[3]/m])
    if(i===0||i===n-1) {
      const k=i===0?u:x
      b.quad(pt(k,v),pt(k,y),at(1.023*k,y,-.006),at(1.023*k,v,-.006),cover,'soft')
    }
    if(j===0||j===m-1) {
      const k=j===0?v:y
      b.quad(pt(u,k),pt(x,k),at(x,1.107*k,-.006),at(u,1.107*k,-.006),cover,'soft')
    }
  }
}

