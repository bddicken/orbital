import {Build,TAU,type XYZ,type Finish,type Paint} from '../interior/mesh'
import {armInsignia} from './graphics'

const {canada,badge}=armInsignia()
export {badge}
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

// The two opposing prints are panels in the sleeve. Generate their edges
// and the surrounding insulation on one grid, so even oblique views have
// exactly one surface to sample. The stiffer panels pull the folds taut.
export function sleeve(b:Build,profile:number[][],seed:number){
  const z0=1.527,len=.974,r=.193,arc=.238/r,start=z0-len/2,end=z0+len/2
  const across=12,half=24,along=20
  const first=profile.filter(([z])=>z<start-.04)
  const seam=first.length+1
  const rows=[...first,[start-.015,r],
    ...Array.from({length:along+1},(_,i)=>[start+len*i/along,r]),
    [end+.015,r],...profile.filter(([z])=>z>end+.04)]
  const uv:number[]=[]
  const points=rows.map(([z,radius,k=1],i)=>Array.from({length:2*half},(_,j)=>{
    const col=j%half,dir=j<half?1:-1
    const u=(i-seam)/along,v=col/across
    const a=Math.PI*(j<half?.532:1.532)-arc*.5+
      (col<=across?arc*v:arc+(Math.PI-arc)*(col-across)/(half-across))
    const printed=u>=0&&u<=1&&v<=1
    if(printed)uv.push(canada[0]+(.5+(u-.5)*dir)*canada[2],canada[1]+(.5+(v-.5)*dir)*canada[3])
    else uv.push(0,0)
    const tension=printed?.26:k
    return ring(a,radius+(printed?.002:0)+tension*wrinkle(a,z,seed),z+tension*.004*Math.sin(a*4+seed))
  }))
  b.loft(points,(i,j)=>i>=seam&&i<seam+along&&j%half<across?0xffffff:cover,
    shade=>shade===cover?'soft':'print',uv)
}
