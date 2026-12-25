import {Matrix4} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build,type Paint,type XYZ} from '../mesh'
import {label} from '../atlas'

const identity=new Matrix4()

// An individual square of sewn insulation. The pinched perimeter is
// shared with the hem. Labels and closure tabs follow the fabric.
export function quilting(b:Build,w:number,h:number,puff:number,color:Paint,seed:number,name?:string){
  const a=seed*1.348,bias=seed*.831
  const point=(u:number,v:number,rise=0):XYZ=>{
    const x=u*2-1,y=v*2-1
    const anchor=Math.max(0,(1-x**4)*(1-y**4))**.47
    const loose=Math.exp(-22*(.65-y)**2-11*(x+.14)**2)
    const folds=Math.sin(15*y+4.16*x+a+.74*Math.sin(x*8))*.071+
      Math.cos(19*x-4.33*y+bias)*.046+Math.sin(24*x+18*y+a)*.042
    const crease=.116*Math.exp(-60*(.672-x-.27*y)**2)*Math.cos(7*y+bias)
    const depth=puff*(.127+anchor*(.77+crease-.211*loose+folds*(.31+x*x+y*y)))
    return [x*w*.495+.0018*Math.sin(a+6*v)*x*x,y*h*.496+.00142*Math.cos(bias+5*u)*y*y,depth+rise]
  }
  const count=18
  const face=new ParametricGeometry((u,v,p)=>p.set(...point(u,v)),count,count)
  b.piece(face,identity,color,'soft')
  face.dispose()
  const ring:XYZ[]=[]
  for(let i=0;i<count;i++)ring.push(point(i/count,0))
  for(let i=0;i<count;i++)ring.push(point(1,i/count))
  for(let i=0;i<count;i++)ring.push(point(1-i/count,1))
  for(let i=0;i<count;i++)ring.push(point(0,1-i/count))
  b.strip(ring.map(([x,y])=>[x,y,-.0015]),ring,color,'soft')
  b.cable([...ring,ring[0]],.00164,0xa78f60,'soft',count*4,5)
  const textile=(left:number,base:number,width:number,height:number,text?:string)=>{
    const print=text?label(text,'#c7ad7c','#41321d',102,36):undefined
    const n=6,m=3
    const p=(u:number,v:number)=>point(left+width*u/n,base+height*v/m,.0021)
    for(let j=0;j<n;j++)for(let k=0;k<m;k++)
      b.quad(p(j,k),p(j+1,k),p(j+1,k+1),p(j,k+1),print?0xffffff:0xdecfaf,print?'print':'soft',
        print?[print[0]+print[2]*j/n,print[1]+print[3]*(1-(k+1)/m),print[2]/n,print[3]/m]:undefined)
  }
  if(name)textile(.345,.445,.305,.088,name)
  for(const u of [.081,.648])textile(u,.075,.291,.114)
}
