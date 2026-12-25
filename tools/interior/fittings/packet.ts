import {Build,type XYZ} from '../mesh'
import {label} from '../atlas'

// Project the actual contents to a coarse grid and fit two sheets over
// them. The welded perimeter is constrained, and the tension in each
// sheet can bridge small gaps between tools or folds in the contents.
export function packet(b:Build,w:number,h:number,title:string,fill:(model:Build)=>void,seed=1){
  const object=new Build(true)
  fill(object)
  const nx=Math.ceil(w/.008),ny=Math.ceil(h/.008),stride=nx+1
  const size=stride*(ny+1),step=Math.min(w/nx,h/ny)
  const front=new Float32Array(size).fill(.00055),back=front.slice()
  const touch=(x:number,y:number,z:number)=>{
    const i=Math.floor(nx*(x/w+.5)),j=Math.floor(ny*(y/h+.5))
    if(i<1||i>=nx-1||j<1||j>=ny-1)throw Error('Packet too small for '+title+' at '+[x,y])
    for(const k of [j*stride+i,j*stride+i+1,(j+1)*stride+i,(j+1)*stride+i+1]){
      front[k]=Math.max(front[k],z+.0021)
      back[k]=Math.max(back[k],-z+.0021)
    }
  }
  for(const {positions:p,indices} of object.batches.values()){
    // Also sample wide faces whose vertices miss the grid cells below.
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j]*3,c=indices[j+1]*3,d=indices[j+2]*3
      const dist=(i:number,k:number)=>Math.hypot(p[i]-p[k],p[i+1]-p[k+1])
      const n=Math.max(1,Math.ceil(Math.max(dist(a,c),dist(a,d),dist(c,d))/step*1.3))
      const sample=(k:number,u:number,v:number)=>p[a+k]+u*(p[c+k]-p[a+k])+v*(p[d+k]-p[a+k])
      for(let ix=0;ix<=n;ix++)for(let iy=0;iy<=n-ix;iy++)
        touch(sample(0,ix/n,iy/n),sample(1,ix/n,iy/n),sample(2,ix/n,iy/n))
    }
  }
  fill(b)
  function tension(limits:Float32Array,side:number){
    const z=limits.slice()
    for(let pass=0;pass<62;pass++){
      for(let i=1;i<nx;i++)for(let j=1;j<ny;j++){
        const k=j*stride+i
        const near=(z[k+1]+z[k-1])*.235+(z[k+stride]+z[k-stride])*.265
        z[k]=Math.max(limits[k],near+.000069)
      }
    }
    const rows:XYZ[][]=[]
    for(let j=0;j<=ny;j++){
      const row:XYZ[]=[]
      for(let i=0;i<=nx;i++){
        const u=i/nx,v=j/ny,k=j*stride+i
        const edge=Math.sin(Math.PI*v)*Math.sin(Math.PI*u)
        const drag=.0018*Math.cos(14*v+2*u+seed)+.0019*Math.sin(11*u+5*v)
        const crease=Math.sin(43*v-17*u+Math.sin(21*u)+side)*
          Math.sin(27*u+11*v+Math.cos(v*19))+.38*Math.sin(73*u+33*v)
        const folds=.0032*crease+.00225*Math.sin(82*v-57*u+seed)
        const pinned=.0014*Math.sin(8*u)*Math.cos(13*v)+drag
        row.push([w*(u-.5)+drag*(1-edge),h*(v-.5)+.0016*Math.cos(v+u*17)*(1-edge),
          Math.max(limits[k]-.00081,z[k]+folds*(edge**.51+.47)+side*pinned*(1-edge))*side])
      }
      rows.push(row)
    }
    return rows
  }
  const face=tension(front,1),rear=tension(back,-1)
  b.loft(face.map((row,j)=>[...row,...rear[j].toReversed()]),0xdae4e5,'film')
  for(const j of [0,ny]){
    for(let i=0;i<nx;i++)b.quad(face[j][i],face[j][i+1],rear[j][i+1],rear[j][i],0xdfe7e9,'film')
    b.cable(face[j],.00094,0xdde3df,'film',nx,5)
  }
  for(const i of [0,nx]){
    b.cable(face.map(row=>row[i]),.00115,0xbcbcc0,'film',ny,5)
    b.cable(face.map(row=>row[i===0?1:nx-1]),.00068,0xcdd7d9,'film',ny,5)
  }
  const flap=(t:number,y:number):XYZ=>{
    const [x,a,z]=face[ny][t]
    return [x,a+y,z+y*.275+.0013*Math.cos(11*x/w+seed)*y/.022]
  }
  const edge=face[ny].map((_,i)=>flap(i,.024))
  for(let i=0;i<nx;i++)b.quad(face[ny][i],face[ny][i+1],edge[i+1],edge[i],0xf0eeee,'film')
  for(const [j,color] of [0xb05d7b,0x5189a0,0xd1d4cb].entries()){
    b.cable(edge.map((_,i)=>flap(i,.0036+.0037*j)),j===1?.0016:.00124,color,'rubber',nx,6)
  }
  const graphic=label(title,'#eeeae2','#202126',244,36)
  const left=Math.round(.17*nx),a=Math.round(ny*.56)
  const length=nx-2*left,depth=Math.max(2,Math.round(length*.154))
  const paper=(i:number,j:number):XYZ=>{
    const [x,y,z]=face[a+j][left+i]
    return [x,y,z+.00131]
  }
  for(let i=0;i<length;i++)for(let j=0;j<depth;j++)
    b.quad(paper(i,j),paper(i+1,j),paper(i+1,j+1),paper(i,j+1),0xffffff,'print',
      [graphic[0]+graphic[2]*i/length,graphic[1]+graphic[3]*(1-(j+1)/depth),graphic[2]/length,graphic[3]/depth])
}
