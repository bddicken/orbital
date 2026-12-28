import {Matrix4,Vector3} from 'three'
import {Build,type Batch,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {band,buckle,front,ochre} from './zarya-panel'

// Height of whatever is stowed on a wall, taken from the geometry built since
// it was created. Webs and nets are then pulled tight over the real contents.
const skirt=.011
export class Relief {
  private from:Map<Batch,number>
  private grid?:Float32Array
  private nx:number
  private ny:number
  constructor(private b:Build,private w:number,private h:number,private cell=.0125){
    this.from=new Map(b.allBatches().map(a=>[a,a.indices.length]))
    this.nx=Math.ceil(w/cell);this.ny=Math.ceil(h/cell)
  }
  /** Take in anything added since the last measurement. */
  measure(){
    const {b,w,h,cell,nx,ny}=this
    this.grid??=new Float32Array(nx*ny).fill(front)
    const inverse=new Matrix4().copy(b.matrix).invert(),v=[new Vector3(),new Vector3(),new Vector3()]
    for(const batch of b.allBatches()){
      const {positions:p,indices:t}=batch
      for(let i=this.from.get(batch)??0;i<t.length;i+=3){
        for(let k=0;k<3;k++)v[k].fromArray(p,3*t[i+k]).applyMatrix4(inverse)
        const [a,c,e]=v,d=(c.x-a.x)*(e.y-a.y)-(e.x-a.x)*(c.y-a.y)
        const i0=Math.max(0,Math.floor((Math.min(a.x,c.x,e.x)+w/2)/cell)),i1=Math.min(nx-1,Math.floor((Math.max(a.x,c.x,e.x)+w/2)/cell))
        const j0=Math.max(0,Math.floor((Math.min(a.y,c.y,e.y)+h/2)/cell)),j1=Math.min(ny-1,Math.floor((Math.max(a.y,c.y,e.y)+h/2)/cell))
        // Edge-on handles and small catches can fall between all the
        // pixel centres. Include their vertices in the local height.
        for(const p of v){
          const x=Math.floor((p.x+w/2)/cell),y=Math.floor((p.y+h/2)/cell)
          if(x>=0&&y>=0&&x<nx&&y<ny)this.grid[y*nx+x]=Math.max(this.grid[y*nx+x],p.z)
        }
        if(Math.abs(d)<1e-9)continue
        for(let y=j0;y<=j1;y++)for(let x=i0;x<=i1;x++){
          const px=(x+.5)*cell-w/2,py=(y+.5)*cell-h/2
          const f=((px-a.x)*(e.y-a.y)-(e.x-a.x)*(py-a.y))/d,g=((c.x-a.x)*(py-a.y)-(px-a.x)*(c.y-a.y))/d
          if(f<-.05||g<-.05||f+g>1.05)continue
          this.grid[y*nx+x]=Math.max(this.grid[y*nx+x],a.z+f*(c.z-a.z)+g*(e.z-a.z))
        }
      }
      this.from.set(batch,t.length)
    }
  }
  at=(x:number,y:number)=>{
    const i=Math.floor((x+this.w/2)/this.cell),j=Math.floor((y+this.h/2)/this.cell)
    return i<0||j<0||i>=this.nx||j>=this.ny?front:this.grid![j*this.nx+i]
  }
  // The taut line between two anchors: the upper hull of the section below.
  over(x0:number,y0:number,x1:number,y1:number,half:number,step:number):XYZ[]{
    this.measure()
    const long=Math.hypot(x1-x0,y1-y0),u=(x1-x0)/long,v=(y1-y0)/long,count=Math.ceil(long/this.cell)
    const hull:[number,number][]=[]
    for(let i=0;i<=count;i++){
      const s=long*i/count
      let z=front+.011
      // Clearance is kept along the slope too: the side of a bag is nearly
      // upright, where a gap in height alone would leave the web inside it.
      if(i&&i<count)for(const k of [-1,-.5,0,.5,1])for(const e of [-1,-.6,0,.6,1]){
        const q=s+e*skirt
        if(q>0&&q<long)z=Math.max(z,this.at(x0+u*q-v*k*half,y0+v*q+u*k*half)+.0045-skirt*(1-Math.sqrt(1-e*e)))
      }
      while(hull.length>1){
        const [a,b]=hull.slice(-2)
        if((b[0]-a[0])*(z-a[1])-(s-a[0])*(b[1]-a[1])>=0)hull.pop();else break
      }
      hull.push([s,z])
    }
    // Even steps along the web itself, so it bends closely over a round drum.
    const reach=[0]
    for(let i=1;i<hull.length;i++)reach.push(reach[i-1]+Math.hypot(hull[i][0]-hull[i-1][0],hull[i][1]-hull[i-1][1]))
    const path:XYZ[]=[],n=Math.ceil(reach.at(-1)!/step)
    for(let i=0,k=0;i<=n;i++){
      const d=reach.at(-1)!*i/n
      while(k<hull.length-2&&reach[k+1]<d)k++
      const [a,c]=[hull[k],hull[k+1]],f=(d-reach[k])/(reach[k+1]-reach[k]),s=a[0]+(c[0]-a[0])*f
      path.push([x0+u*s,y0+v*s,a[1]+(c[1]-a[1])*f])
    }
    return path
  }
}
const vertical=(x0:number,y0:number,x1:number,y1:number)=>Math.abs(y1-y0)>Math.abs(x1-x0)
export function lash(b:Build,r:Relief,x0:number,y0:number,x1:number,y1:number,tint:Paint=ochre,width=.028){
  const full=r.over(x0,y0,x1,y1,width*.55,.02)
  // Long free spans need no intermediate points.
  const path=full.filter((p,i)=>!i||i===full.length-1||i%8===0||(()=>{
    const a=full[i-1],c=full[i+1];return Math.hypot(...p.map((v,k)=>v-(a[k]+c[k])/2))>.00022
  })()),n=path.length-1
  const angle=Math.atan2(y1-y0,x1-x0)
  band(b,path,width,tint,vertical(x0,y0,x1,y1)?[1,0,0]:[0,1,0],n,'soft',true)
  // The endpoints are on the steel bars. The rivet plates sit behind
  // them, even when the load turns the web straight up off the wall.
  const dx=.017*Math.cos(angle),dy=.017*Math.sin(angle)
  buckle(b,[x0-dx,y0-dy,front],width,angle)
  buckle(b,[x1+dx,y1+dy,front],width,angle+Math.PI)
  // Cam buckle where the free end was pulled through.
  const k=Math.round(full.length*.36),p=full[k],q=full[k+1]
  b.at([p[0],p[1],p[2]+.004],()=>b.at([0,0,0],()=>{
    b.box([0,0,-.005],[.039,width*1.22,.004],m.iron,'metal')
    for(const s of [-1,1])b.box([0,s*width*.588,0],[.039,.004,.013],m.nickel,'metal')
    b.rod([.009,-width*.73,.003],[.009,width*.73,.003],.0035,m.silver,'metal',8)
    cover(b,[-.001,0,.007],.026,width*1.09,.005,m.nickel,'metal',.002)
    b.detail(()=>{
      for(const x of [-.011,-.008,-.005,-.002])b.box([x,0,.0072],[.0014,width*.85,.0011],m.tungsten,'metal')
    })
  },[0,-Math.atan2(q[2]-p[2],Math.hypot(q[0]-p[0],q[1]-p[1])),0]),[0,0,angle])
  const tail=full.slice(k-4,k+1).map(([x,y,z],i):XYZ=>[x,y,z+.0024+(i?0:.004)])
  tail.push([(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2+.0046])
  band(b,tail,width*.94,tint,vertical(x0,y0,x1,y1)?[1,0,0]:[0,1,0],tail.length-1,'soft',true)
}
export function cord(b:Build,r:Relief,x0:number,y0:number,x1:number,y1:number,tint:Paint=0xd9d4c4,rad=.0032){
  const path=r.over(x0,y0,x1,y1,.004,.045)
  b.cable(path.map(([x,y,z]):XYZ=>[x,y,z+rad*.4]),rad,tint,'soft',path.length+3,6)
  // Each end is whipped around a wire hook in a riveted eye.
  for(const [p,q] of [[path[0],path[1]],[path.at(-1)!,path.at(-2)!]]){
    const l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),d=q.map((v,k)=>(v-p[k])/l),on=(t:number):XYZ=>[p[0]+d[0]*t,p[1]+d[1]*t,p[2]+rad*.4+d[2]*t]
    b.rod(on(.002),on(.026),rad*1.6,m.gun,'metal',8)
    b.box([p[0]-d[0]*.018,p[1]-d[1]*.018,front+.002],[.026,.026,.004],m.nickel,'metal')
    b.cable([on(.004),[p[0]-d[0]*.012,p[1]-d[1]*.012,front+.014],[p[0]-d[0]*.024,p[1]-d[1]*.024,front+.012],[p[0]-d[0]*.026,p[1]-d[1]*.026,front+.003]],.0022,m.silver,'metal',8,6)
  }
}
