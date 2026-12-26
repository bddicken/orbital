import {Matrix4} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'

const identity=new Matrix4()
const sides=[-1,1]

// A fabric overwrap on a shallow foam or cable core. The edge binding
// and each restraining band follow the deformed cover, including the
// trough at a tie. Coordinates are referenced to the mounting surface.
export function cushion(b:Build,at:XYZ,size:XYZ,seed:number,colors:[Paint,Paint,Paint],ties:number[]=[],stitched=true){
  const [width,height,depth]=size
  const [cloth,rim,web]=colors
  const rng=new Random(seed*37273+397)
  const phase=rng.range(0,TAU),axis=rng.range(-.46,.46)
  const gathers=Array.from({length:Math.ceil(width/.09)},(_,i)=>({
    x:(i+rng.range(.12,.88))*width/Math.ceil(width/.09)-width/2,
    sign:rng.pick(sides),tilt:rng.range(-.53,.53),span:rng.range(.009,.019),
  }))
  const band=ties.map(x=>({x,width:rng.range(.022,.033),slope:rng.range(-.064,.064)}))
  const nx=Math.max(16,Math.ceil(width/.009)),ny=Math.max(9,Math.ceil(height/.012))
  function skin(u:number,v:number,lift=0):XYZ{
    const x=width*(u-.5),y=height*(v-.5),a=2*u-1,c=2*v-1
    const edge=Math.abs(c)**4,ends=Math.abs(a)**14
    const cap=1-.17*edge-.18*ends
    const uneven=Math.sin(39*x+phase+13*y)*.031+Math.sin(73*y-21*x+axis)*.027
    let compression=0,wrinkle=0
    for(const r of gathers){
      const t=(x-r.x-y*r.tilt)/r.span
      const from=(1+r.sign*c)*.5
      wrinkle+=(.093*Math.exp(-t*t*2)-.035*Math.exp(-t*t*.26))*from*from
    }
    for(const s of band){
      const dx=(x-s.x-s.slope*y)/s.width
      compression+=.159*Math.exp(-1.7*dx*dx)
    }
    const d=depth*(cap-compression+uneven+wrinkle+.012*Math.sin(117*x+44*y+phase))
    return [x-.008*ends*edge*a,y+.00245*Math.sin(x*28+phase)+.0021*edge*Math.cos(x*41+axis)-.0048*ends*edge*c,d+lift]
  }
  b.at(at,()=>{
    const face=new ParametricGeometry((u,v,target)=>target.set(...skin(u,v)),nx,ny)
    b.piece(face,identity,cloth,'soft')
    face.dispose()
    const outline:XYZ[]=[]
    for(let i=0;i<nx;i++)outline.push(skin(i/nx,0))
    for(let i=0;i<ny;i++)outline.push(skin(1,i/ny))
    for(let i=nx;i>0;i--)outline.push(skin(i/nx,1))
    for(let i=ny;i>0;i--)outline.push(skin(0,i/ny))
    const flange=outline.map(([x,y,z]):XYZ=>[x*1.004,y*1.022,z*.69])
    const rear=outline.map(([x,y]):XYZ=>[x*.994,y*.978,-.0012])
    b.strip(flange,outline,cloth,'soft')
    b.strip(rear,flange,cloth,'soft')
    b.box([0,0,.0005],[width-.013,height-.014,.003],cloth,'soft')
    for(const s of sides){
      const path=Array.from({length:nx+1},(_,i)=>skin(i/nx,s<0?.012:.988,.00056))
      b.cable(path,Math.min(.0026,depth*.095),rim,'soft',nx,6)
    }
    for(const t of band){
      const n=Math.max(8,ny)
      const strip=(s:number,i:number,lift=.0024):XYZ=>{
        const v=i/n,y=height*(v-.5)
        const x=t.x+s*t.width*.5+y*t.slope
        return skin(.5+x/width,v,lift)
      }
      for(let i=0;i<n;i++)b.quad(strip(-1,i),strip(1,i),strip(1,i+1),strip(-1,i+1),web,'soft')
      for(const i of [0,n]){
        const end=(s:number):XYZ=>{
          const [x,y]=strip(s,i)
          return [x,y+(i===0?-.005:.005),0]
        }
        b.quad(strip(-1,i),strip(1,i),end(1),end(-1),web,'soft')
        b.box([t.x,(i===0?-1:1)*(height*.5+.004),.002],[t.width,.007,.005],rim,'soft')
      }
      if(stitched)b.detail(()=>{
        for(const s of sides){
          const points=Array.from({length:n+1},(_,i)=>strip(.848*s,i,.00292))
          b.cable(points,.00064,rim,'soft',n,5)
        }
      })
    }
  })
}
