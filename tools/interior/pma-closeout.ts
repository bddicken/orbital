import {Build,type XYZ} from './mesh'
import {terminal} from './harness'
import {facets,sheet} from './fittings/flexible'
import {dot} from './fittings/fasteners'
import {metal as m} from './fittings/mechanical'

// Padded cloth on either side of the opening. The narrow tie pulls
// a crease into the upper third of the taller cover.
export function closeout(b:Build,side:number){
  const right=side>0,w=right?.158:.214,h=right?.605:.491
  const x=right?.983:-1.011,y=right?-.419:-.475
  b.fitting('Padded closeout',[x,y,0],w,h,()=>{
    const k=right?.271:-.144
    const line=(u:number)=>.746+k*w/h*(u-.5)
    const face=(u:number,v:number):XYZ=>{
      const a=u*2-1,c=v*2-1
      const edge=(1-a**8)*(1-c**8)
      const crease=(v-line(u))*h
      const fold=Math.sin(13*u-21*v)+.84*Math.sin(21*u+38*v)+.62*Math.cos(8*u-36*v)
      const z=.042+.034*edge+.004*fold-.025*edge*Math.exp(-((crease/.024)**2))
      return [.5*w*a*(1-.04*c**8),.5*h*c*(1-.024*a**6),z]
    }
    const n=14,rows=28
    sheet(b,n,rows,face,right?0xece3cf:0xe9e6db,'canvas')
    const rim:XYZ[]=[]
    for(let i=0;i<n;i++)rim.push(face(i/n,0))
    for(let j=0;j<rows;j++)rim.push(face(1,j/rows))
    for(let i=n;i>0;i--)rim.push(face(i/n,1))
    for(let j=rows;j>0;j--)rim.push(face(0,j/rows))
    b.loft([rim.map(([x,y]):XYZ=>[x*.986,y*.977,0]),rim.map(([x,y]):XYZ=>[x*1.016,y*1.008,.024]),rim],0xded5c3)
    b.detail(()=>b.cable([...rim,rim[0]],.0029,0xcac2ad,'soft',rim.length,5))
    const felt=facets(face,n,rows,.002)
    sheet(b,26,2,(u,v)=>felt(u,line(u)+(v-.5)*.019/h),0x928f84,'canvas')
    for(const s of [-1,1]){
      const u=(s+1)/2
      const [a,c,z]=felt(u,line(u))
      b.rod([a,c,z],[a+s*.011,c+s*.011*k,.018],.0052,0x7f7e76,'soft',6)
      b.disc([a+s*.011,c+s*.011*k,.009],.009,.019,m.nickel,'metal',12)
    }
  })
  terminal(b,[side*.768,-.804,0],.017,m.nickel)
  const end=right?1.067:1.149
  terminal(b,[side*end,-.527,0],.012,m.iron)
  b.cable([[side*.768,-.804,.055],[side*.806,-.773,.087],[side*.955,-.659,.103],
    [side*(end-.029),-.538,.097],[side*end,-.527,.055]],.0043,0x4e4540,'rubber',24)
  if(right)for(const [u,v] of [[.889,-.746],[.818,-.794],[.93,-.056]])dot(b,u,v,.0014,.027,0xddc995,18)
}
