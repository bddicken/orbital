// Multilayer insulation sewn into a cover for a box. The body is one closed
// skin with rolled edges, so no face can part from its neighbour. Quilting
// draws the cloth in along the seams and loose creases run between them.
import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import type {Finish} from '../interior/mesh'
import {V,aluminum,brass,silver,steel,type Fixture,type XYZ} from './machine'

export const cloth=0xdcd9cf
export interface Opening {axis:number;sign:number;u:[number,number];v:[number,number]}
export interface Cut {
  size:XYZ;taut?:boolean;round?:number;puff?:number;crease?:number;seed?:number;color?:number;step?:number
  // Seam positions along each axis, from the centre.
  seams?:number[][]
  open?:Opening[]
  // Pull the finished box into the shape of the equipment under it.
  warp?:(p:Vector3)=>void
}
// Tape lies on the cloth. It has its own finish so the occlusion bake can
// leave it out instead of drawing a dark line under every seam.
export const tapeFinish:Finish='tape'
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const ease=(t:number)=>{const x=Math.min(1,Math.max(0,t));return x*x*(3-2*x)}
function hash(x:number,y:number,z:number){
  const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453
  return s-Math.floor(s)
}
function noise(x:number,y:number,z:number){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  const u=ease(x-i),v=ease(y-j),w=ease(z-k)
  const row=(b:number,c:number)=>mix(hash(i,j+b,k+c),hash(i+1,j+b,k+c),u)
  return mix(mix(row(0,0),row(1,0),v),mix(row(0,1),row(1,1),v),w)
}

export class Blanket {
  private half:number[]
  private r:number
  private seams:number[][]
  constructor(readonly cut:Cut){
    this.half=cut.size.map(x=>x*.5)
    this.r=cut.round??.022
    this.seams=cut.seams??[[],[],[]]
  }
  private drawn(p:Vector3,axis:number,sign:number,smooth=false){
    const {half,r,cut}=this,a=p.toArray()
    const core=a.map((x,k)=>Math.min(half[k]-r,Math.max(r-half[k],x)))
    const out=new Vector3(a[0]-core[0],a[1]-core[1],a[2]-core[2]).normalize()
    const u=(axis+1)%3,v=(axis+2)%3
    const inside=[u,v].map(k=>half[k]-r-Math.abs(a[k]))
    const fade=ease(Math.min(...inside)/.06)
    const tight=[u,v].map((k,i)=>{
      let d=Math.max(0,inside[i])
      for(const s of this.seams[k])d=Math.min(d,Math.abs(a[k]-s))
      return 1-Math.exp(-d/.038)
    })
    const s=cut.seed??0
    const n=noise(a[0]*4.1+s,a[1]*4.1+axis*7,a[2]*4.1+s*3)+.45*noise(a[0]*9.3+s,a[1]*9.3,a[2]*9.3+axis)
    const fold=Math.pow(1-Math.abs(2*(n/1.45)-1),2.6)
    const drop=(cut.puff??.011)*(tight[0]*tight[1]-1)-(cut.crease??.009)*(1-fold)*tight[0]*tight[1]*.8
    const q=new Vector3(...core as XYZ).addScaledVector(out,r)
    q.setComponent(axis,q.getComponent(axis)+(smooth?0:sign*drop*fade))
    cut.warp?.(q)
    return q
  }
  private flat(axis:number,sign:number,u:number,v:number){
    const p=new Vector3()
    p.setComponent(axis,sign*this.half[axis])
    p.setComponent((axis+1)%3,u)
    p.setComponent((axis+2)%3,v)
    return p
  }
  // A point on the cloth and its outward normal. U and V are the next two
  // axes in cyclic order. The smooth envelope just clears every fold.
  at(axis:number,sign:number,u:number,v:number,lift=0,smooth=false){
    const p=this.drawn(this.flat(axis,sign,u,v),axis,sign,smooth),e=.012
    const step=(du:number,dv:number)=>this.drawn(this.flat(axis,sign,u+du,v+dv),axis,sign,smooth)
    const normal=step(e,0).sub(step(-e,0)).cross(step(0,e).sub(step(0,-e))).normalize().multiplyScalar(sign)
    return {p:p.addScaledVector(normal,lift),normal}
  }
  on(b:Fixture,axis:number,sign:number,u:number,v:number,run:()=>void,lift=0){
    this.mount(b,this.at(axis,sign,u,v,lift),run)
  }
  // Rigid equipment rests on the envelope and never cuts through a fold.
  seat(b:Fixture,axis:number,sign:number,u:number,v:number,run:()=>void){
    this.mount(b,this.at(axis,sign,u,v,0,true),run)
  }
  private mount(b:Fixture,{p,normal}:{p:Vector3;normal:Vector3},run:()=>void){
    b.face(p.toArray(),normal,Math.abs(normal.z)>.8?new Vector3(1,0,0):new Vector3(0,0,1),run)
  }
  private lines(axis:number){
    const {half,r,cut}=this,h=half[axis],step=cut.step??.085
    const stops=new Set<number>([-h,-h+r*.42,-h+r,h-r,h-r*.42,h])
    for(const s of this.seams[axis])stops.add(s)
    for(const o of cut.open??[]){
      if((o.axis+1)%3===axis)o.u.forEach(x=>stops.add(x))
      if((o.axis+2)%3===axis)o.v.forEach(x=>stops.add(x))
    }
    const list=[...stops].sort((a,b)=>a-b),all=[list[0]]
    for(let i=1;i<list.length;i++){
      const n=Math.max(1,Math.round((list[i]-list[i-1])/step))
      for(let k=1;k<=n;k++)all.push(mix(list[i-1],list[i],k/n))
    }
    return all
  }
  draw(b:Fixture){
    const xyz:number[]=[],tint:number[]=[],index:number[]=[],known=new Map<string,number>()
    const {cut}=this,seed=cut.seed??0
    const grid=[0,1,2].map(k=>this.lines(k))
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const uu=grid[(axis+1)%3],vv=grid[(axis+2)%3]
      const id=(i:number,j:number)=>{
        const raw=this.flat(axis,sign,uu[i],vv[j])
        const key=raw.toArray().map(x=>Math.round(x*1e5)).join()
        const old=known.get(key)
        if(old!==undefined)return old
        const n=xyz.length/3,p=this.drawn(raw,axis,sign)
        xyz.push(...p.toArray())
        // Atomic oxygen and handling leave the cloth unevenly tan.
        const age=.06*(noise(raw.x*2.3+seed,raw.y*2.3,raw.z*2.3)-.5)+.035*(noise(raw.x*7+seed,raw.y*7,raw.z*7)-.5)
        tint.push(1+age,1+age*1.1-.004,1+age*1.5-.012)
        known.set(key,n)
        return n
      }
      const holes=(cut.open??[]).filter(o=>o.axis===axis&&o.sign===sign)
      for(let i=1;i<uu.length;i++)for(let j=1;j<vv.length;j++){
        const u=(uu[i]+uu[i-1])*.5,v=(vv[j]+vv[j-1])*.5
        if(holes.some(o=>u>o.u[0]&&u<o.u[1]&&v>o.v[0]&&v<o.v[1]))continue
        const a=id(i-1,j-1),c=id(i,j-1),d=id(i,j),e=id(i-1,j)
        if(sign>0)index.push(a,c,d,a,d,e)
        else index.push(a,d,c,a,e,d)
      }
    }
    const mesh=new BufferGeometry()
    mesh.setAttribute('position',new Float32BufferAttribute(xyz,3))
    mesh.setAttribute('color',new Float32BufferAttribute(tint,3))
    mesh.setIndex(index)
    mesh.computeVertexNormals()
    b.piece(mesh,new Matrix4(),cut.color??cloth,cut.taut?'taut':'soft')
  }
  // Tape sewn over a seam, following the drawn cloth.
  tape(b:Fixture,axis:number,sign:number,along:'u'|'v',at:number,from:number,to:number,width=.024,color=0xe6e4dc,lift=.0022){
    const n=Math.max(1,Math.round((to-from)/.07)),left:XYZ[]=[],right:XYZ[]=[]
    for(let i=0;i<=n;i++){
      const s=mix(from,to,i/n)
      const [a,c]=[-1,1].map(k=>along==='u'?this.at(axis,sign,s,at+k*width*.5,lift):this.at(axis,sign,at+k*width*.5,s,lift))
      left.push(a.p.toArray());right.push(c.p.toArray())
    }
    for(let i=1;i<=n;i++){
      const q:[XYZ,XYZ,XYZ,XYZ]=[left[i-1],left[i],right[i],right[i-1]]
      if((along==='u')!==(sign>0))q.reverse()
      b.quad(...q,color,this.cut.taut?'tautTape':tapeFinish)
    }
  }
  // Seam tapes over every quilted line of one face, and the lacing buttons
  // that hold the layers together.
  finish(b:Fixture,axis:number,sign:number,{skip=()=>false,studs=.2}:{skip?:(u:number,v:number)=>boolean;studs?:number}={}){
    const u=(axis+1)%3,v=(axis+2)%3,edge=(k:number)=>this.half[k]-this.r
    b.detail(()=>{
      const runs=(along:'u'|'v',fixed:number,limit:number)=>{
        // Interrupt the tape where equipment sits on the cloth.
        const n=Math.ceil(2*limit/.07);let start:number|undefined
        for(let i=0;i<=n+1;i++){
          const s=-limit+2*limit*i/n
          const hidden=i>n||(along==='u'?skip(s,fixed):skip(fixed,s))
          if(!hidden&&start===undefined)start=s
          if(hidden&&start!==undefined){
            const end=s-2*limit/n
            if(end-start>.05)this.tape(b,axis,sign,along,fixed,start,end)
            start=undefined
          }
        }
      }
      for(const s of this.seams[v])runs('u',s,edge(u))
      for(const s of this.seams[u])runs('v',s,edge(v))
      const stud=(x:number,y:number)=>{
        if(!skip(x,y))this.on(b,axis,sign,x,y,()=>{
          b.turn([0,0,0],[[.0098,-.001],[.008,.0032],[0,.0012]],silver,7)
        })
      }
      const border=.034
      for(const [k,put] of [[u,(s:number,e:number)=>stud(s,e)],[v,(s:number,e:number)=>stud(e,s)]] as const){
        const limit=edge(k)-border,other=edge(k===u?v:u)-border,n=Math.max(1,Math.round(2*limit/studs))
        for(let i=0;i<=n;i++)for(const e of [-1,1])if(k===u||i>0&&i<n)put(-limit+2*limit*i/n,e*other)
      }
    })
  }
}

// Shape a cover to eight measured corners. The first index bit runs along X.
export function fitted(corners:XYZ[],cut:Omit<Cut,'size'>){
  const at=(i:number)=>V(corners[i])
  const size=[1,2,4].map(bit=>[0,1,2,3,4,5,6,7].filter(i=>!(i&bit)).reduce((s,i)=>s+at(i).distanceTo(at(i|bit)),0)/4) as XYZ
  return new Blanket({...cut,size,warp:p=>{
    const t=p.toArray().map((x,k)=>x/size[k]+.5)
    p.set(0,0,0)
    for(let i=0;i<8;i++)p.addScaledVector(at(i),(i&1?t[0]:1-t[0])*(i&2?t[1]:1-t[1])*(i&4?t[2]:1-t[2]))
  }})
}

// A flat braided bond from a stud on the cloth to bare structure.
export function strap(b:Fixture,path:XYZ[]){
  b.detail(()=>{
    b.cable(path,.0032,0xa89a72,'braid',14,6)
    for(const p of [path[0],path[path.length-1]])b.sphere(p,[.009,.009,.006],brass,'metal')
  })
}

// Parallel wires in saddle clamps along a surface. Out is the direction away
// from the wall behind them.
export function harness(b:Fixture,path:XYZ[],out:Vector3,wires=[0xdedbd1,0xcbc5b3,0xb9b3a2],r=.0065){
  const across=(i:number)=>{
    const a=V(path[Math.max(0,i-1)]),c=V(path[Math.min(path.length-1,i+1)])
    return c.sub(a).normalize().cross(out).normalize()
  }
  for(const [k,color] of wires.entries()){
    const d=(k-(wires.length-1)/2)*r*2.15
    b.tube(path.map((p,i)=>V(p).addScaledVector(across(i),d).toArray()),r,color,.05,'soft',7)
  }
  b.detail(()=>{
    for(let i=1;i<path.length;i++){
      const a=V(path[i-1]),c=V(path[i]),l=a.distanceTo(c)
      if(l<.12)continue
      const n=Math.max(1,Math.round(l/.24)),along=c.clone().sub(a).normalize()
      for(let k=0;k<n;k++){
        const p=a.clone().lerp(c,(k+.5)/n)
        b.face(p.toArray(),out,along,()=>{
          b.box([0,0,r*.2],[r*2.3*wires.length+.004,.014,r*2.5],0x3b3d40,'rubber',.002)
          b.box([0,0,r*1.25],[r*2.3*wires.length+.008,.009,.0016],aluminum,'metal')
          for(const s of [-1,1])b.disc([s*(r*1.15*wires.length+.008),0,-r*.1],.0055,r*2,steel,'metal',6)
        })
      }
    }
  })
}
