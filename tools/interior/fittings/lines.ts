import {CatmullRomCurve3,Matrix4,Vector3} from 'three'
import {Build,V,Y,Z,type Finish,type XYZ,type Paint} from '../mesh'
import {metal as m} from './mechanical'
import {legend,stock} from './markings'
import {port} from './ports'
import {Sweep} from './sweep'

type Jacket='braid'|'tracer'|'ribbed'|'fabric'|'loom'|'metal'|'insulation'
interface Spec{
  jacket?:Jacket
  tags?:[number,string][]
  ties?:number[]
  sleeves?:[number,number,Paint][]
  leads?:Paint[]
  tie?:Paint
  color?:Paint
  repeat?:number
  index?:number
}

// Keep the offset wires on the same side of the guide curve, even
// through a tight loop. The clamps and ID sleeves use this same axis.
export function line(b:Build,guide:XYZ[],r:number,spec:Spec={}){
  const curve=new CatmullRomCurve3(guide.map(V))
  const length=curve.getLength()
  const kind=spec.jacket??'insulation'
  const sweep=new Sweep(curve,r,kind==='loom')
  const finish:Finish=kind==='metal'||kind==='braid'?'metal':kind==='fabric'?'soft':'rubber'
  const tint=spec.color??(kind==='tracer'?0x25272a:kind==='metal'?m.aluminum:kind==='braid'?0x9f9c91:kind==='ribbed'?m.tungsten:m.ceramic)
  if(kind==='tracer')sweep.core(b,r,tint,'tracer',10)
  else if(kind==='braid')sweep.core(b,r,spec.color??0xb5b3ac,'braid',10)
  else sweep.core(b,kind==='loom'?.713*r:r,tint,finish,kind==='metal'?10:8)
  const collar=(t:number,w:number,rad:number,c:Paint,f:Finish,sides=10)=>{
    const p=curve.getPointAt(t),a=curve.getTangentAt(t)
    b.rod(p.clone().addScaledVector(a,-w/2).toArray(),p.addScaledVector(a,w/2).toArray(),rad,c,f,sides)
  }
  const surface=(t:number,draw:()=>void)=>{
    const pos=curve.getPointAt(t),along=curve.getTangentAt(t)
    if(along.x<0)along.negate()
    const up=new Vector3().crossVectors(Math.abs(along.z)<.932?Z:Y,along).normalize()
    const norm=along.clone().cross(up).normalize()
    b.local(new Matrix4().makeBasis(along,up,norm).setPosition(pos),draw)
  }
  if(kind==='loom'){
    // The flexible core carries the silhouette in Fast. At normal
    // viewing distance, separate, slightly twisted leads surround it.
    b.detail(()=>{
      const colors=spec.leads??[m.ceramic,m.shell,0xc6c4bc,0xebeae5,0x83877a]
      sweep.wires(b,r,colors)
    })
  }
  for(const [t,size,paint] of spec.sleeves??[]){
    const span=Math.min(size/length,.11,t,1-t)
    const pts=Array.from({length:7},(_,i)=>curve.getPointAt(t+span*(i/6-.5)))
    const shield=new Sweep(new CatmullRomCurve3(pts),r,false)
    shield.core(b,r+.00131,paint,'rubber',10)
  }
  for(const [i,t] of (spec.ties??[]).entries()){
    const w=Math.min(.015,Math.max(.0044,.83*r))
    const tint=spec.tie??(i%4===0?m.black:0x312e2b)
    collar(t,w,1.15*r+.0008,tint,'soft')
    b.detail(()=>surface(t,()=>{
      b.box([0,.397*r,r*1.113],[w+.001,r*.792,.0055],tint,'rubber')
      b.box([0,.412*r,.998*r],[w*.614,2.01*r,.0016],tint,'rubber')
    }))
  }
  if(kind==='ribbed'){
    b.detail(()=>{
      const n=Math.min(164,Math.floor(length/(spec.repeat??.0081)))
      for(let i=0;i<n;i++)collar((i+.5)/n,length/n*.521,r*1.106,0x686860,finish,10)
    })
  }
  if(kind!=='metal')for(const s of [-1,1]){
    const q=Math.min(.19,r*.821/length),t=s<0?q:1-q
    collar(t,r*1.723,r*1.115,kind==='braid'?m.aluminum:tint,finish,9)
    b.detail(()=>collar(s<0?1.96*q:1-1.96*q,.0031,r*1.191,m.nickel,'metal'))
  }
  for(const [t,caption] of spec.tags??[]){
    const span=Math.min(.072,.237*length),h=r*1.756+.004
    const outer=r*1.219+.0007
    collar(t,.814*span,outer,m.tape,'soft')
    surface(t,()=>{
      const z=outer+.0002
      b.box([0,0,z],[span,h,.00232],m.tape,'soft')
      if(caption==='serial')stock(b,[0,0,z+.0019],Math.min(.96*span,h*2.87),spec.index??0)
      else legend(b,[0,0,z+.0019],span*.93,h*.844,caption)
      b.detail(()=>b.box([0,h*.46,.66*r],[span,.00136,1.018*r],m.shell,'soft'))
    })
  }
}

// Both elbows are modelled in the rack's coordinates. The flexible
// section always starts and ends inside a matching ferrule.
export function patch(b:Build,plug:XYZ,end:XYZ,via:XYZ[],r:number,opt:Spec={},wet=false){
  const a=r*(wet?1.69:1.933),reach=wet?2.84:2.64
  const pins=[plug,end].map((p,i)=>{
    port(b,p,a,wet?'hose':'plug',i?-1:1)
    return [p[0],p[1],p[2]+a*reach] as XYZ
  })
  line(b,[pins[0],...via,pins[1]],r,opt)
}

// Angled, hard line with a removable coupling at each change of tube.
export function plumbing(b:Build,path:XYZ[],r:number,tint:Paint=m.aluminum){
  const smooth:XYZ[]=[path[0]]
  for(let i=1;i<path.length-1;i++){
    const bend=V(path[i]),a=V(path[i-1]),c=V(path[i+1])
    const rad=Math.min(2.05*r,bend.distanceTo(a)*.45,bend.distanceTo(c)*.45)
    const u=a.sub(bend).normalize(),v=c.sub(bend).normalize()
    const p=bend.clone().addScaledVector(u,rad),q=bend.clone().addScaledVector(v,rad)
    smooth.push(p.toArray(),bend.clone().addScaledVector(u,.278*rad).addScaledVector(v,.278*rad).toArray(),q.toArray())
    if(i%2===1){
      const far=p.clone().addScaledVector(u,.94*r)
      b.rod(p.toArray(),far.toArray(),1.339*r,m.nickel,'metal',6)
      b.detail(()=>b.rod(far.toArray(),far.clone().addScaledVector(u,.193*r).toArray(),r*1.316,m.silver,'metal',10))
    }
  }
  smooth.push(path[path.length-1])
  b.cable(smooth,r,tint,'metal',smooth.length*3,9)
}

// Slack service loops on a common guide. Stagger each lap in depth
// and vary its radius slightly to preserve separation from the next.
export function loops(center:XYZ,rx:number,ry:number,turns:number,pitch:number,phase=0){
  const path:XYZ[]=[]
  const count=Math.round(14*Math.abs(turns))
  for(let i=0;i<=count;i++){
    const t=i/count,a=phase+t*turns*2*Math.PI
    const radius=1+.047*Math.sin(3.5*a)-.027*Math.cos(2*a-.74)
    path.push([center[0]+radius*rx*Math.cos(a),center[1]+radius*ry*Math.sin(a),
      center[2]+Math.abs(turns)*t*pitch+.0032*Math.sin(2*a)])
  }
  return path
}
