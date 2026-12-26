import {CatmullRomCurve3} from 'three'
import {Build,TAU,V,type XYZ,type Paint} from '../mesh'
import {line} from './lines'
import {metal as m} from './mechanical'

// Spiral textile insulation follows the centreline past the bends.
// Each narrow ridge is the lapped edge of the preceding turn. Retain
// a simple round sleeve when the player is far from this rack.
export function wrap(b:Build,path:XYZ[],r:number,tint:Paint=m.ceramic,serial?:string){
  line(b,path,r,{jacket:'fabric',color:tint,tags:serial?[[.384,serial]]:[],ties:[.724],tie:0xd5d3c9})
  b.detail(()=>{
    const guide=new CatmullRomCurve3(path.map(V))
    const pitch=Math.min(.022,1.16*r),distance=guide.getLength()
    const laps=(distance-.009)/pitch
    if(laps<.75)return
    const n=Math.ceil(13*laps)
    const {normals,binormals}=guide.computeFrenetFrames(n,false)
    const rows:XYZ[][]=[]
    for(let i=0;i<=n;i++){
      const t=i/n
      const point=guide.getPointAt(t)
      const angle=TAU*laps*t
      const ray=normals[i].multiplyScalar(Math.cos(angle)).addScaledVector(binormals[i],Math.sin(angle))
      const tangent=guide.getTangentAt(t)
      const height=.00144+.0006*Math.sin(angle*1.82)+.00029*Math.cos(angle*.312)
      const thickness=(k:number,s:number)=>point.clone().addScaledVector(ray,r+k)
        .addScaledVector(tangent,s*pitch).toArray()
      const edge=thickness(height,0)
      rows.push([thickness(-.001,-.29),edge,thickness(height*.82,.089),thickness(-.001,.147)])
    }
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],u=rows[i]
      for(let k=0;k<3;k++)b.quad(a[k],u[k],u[k+1],a[k+1],k===2?0xc0bdad:tint,'soft')
    }
  })
}

// Formed blanket retained under the machined lid frame, with a
// separately rolled edge and crease fields running out from the hem.
export function blackout(b:Build,sign:number){
  const width=.371,height=.517
  const tan=0xc1a577,edge=0xa68e61
  const point=(u:number,v:number):XYZ=>{
    const drape=Math.pow(Math.max(0,(1-u*u)*(1-v*v)),.63)
    // Folding for launch leaves one soft crease each way.
    const fold=-.0034*Math.exp(-(((u-.12*sign)*9)**2))-.0028*Math.exp(-(((v+.18)*11)**2))
    const crease=fold+.0036*Math.sin(5.2*u+3.1*v+sign)*Math.cos(3.7*v)+.0022*Math.sin(17*u-6*v)+.00138*Math.cos(23*v+8*u)+
      .0013*Math.sin(41*u+13*v)*(Math.abs(v)**3)+.00073*Math.sin(u*47+v*27)
    return [width*u*.5,height*v*.5,.0069+.006*drape+crease*(.33+.67*drape)]
  }
  b.at([sign*.212,0,.04],()=>{
    b.box([0,0,-.013],[.37,.535,.027],0xa99265,'soft',.005)
    const nx=24,ny=28
    const rows:XYZ[][]=[]
    for(let j=0;j<=ny;j++){
      const v=2*j/ny-1
      const front=Array.from({length:nx+1},(_,i)=>point(2*i/nx-1,v))
      rows.push([...front,[width*.5,front[0][1],-.005],[-width*.5,front[0][1],-.005]])
    }
    b.loft(rows,(i,j)=>i===0||i===ny-1||j===0||j>=nx-1?edge:tan)
    for(const s of [-1,1]){
      const a=rows[s<0?0:ny]
      for(let i=0;i<nx;i++){
        const u=a[i],v=a[i+1]
        b.quad([u[0],u[1],-.004],u,v,[v[0],v[1],-.004],edge,'soft')
      }
      b.cable(rows.map(row=>row[s<0?0:nx]),.00224,tan,'soft',ny,5)
      b.cable(a.slice(0,nx+1),.00236,tan,'soft',nx,5)
    }
  },[0,0,sign<0?.014:-.026])
}
