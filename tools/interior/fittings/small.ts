import {BufferGeometry,Float32BufferAttribute,Matrix4,TorusGeometry} from 'three'
import {Build,TAU,type Finish,type Paint,type XYZ} from '../mesh'
import {metal as m} from './mechanical'

// Heads, holes and stitches by the hundred. Only the side that faces the
// cabin is modelled, for a fifth of the triangles of a closed solid.
const shapes=new Map<string,BufferGeometry>()
function dish(sides:number,rim:number){
  const key=sides+' '+rim,known=shapes.get(key)
  if(known)return known
  const p:number[]=[],n:number[]=[],f:number[]=[]
  const ring=(r:number,z:number,out:number)=>{
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides,l=Math.hypot(out,1)
      p.push(r*Math.cos(a),r*Math.sin(a),z)
      n.push(out*Math.cos(a)/l,out*Math.sin(a)/l,1/l)
    }
  }
  if(rim){
    ring(1,0,2.4);ring(rim,1,.35)
    for(let i=0;i<sides;i++){const j=(i+1)%sides;f.push(i,j,sides+j,i,sides+j,sides+i)}
  }else ring(1,0,0)
  const base=rim?sides:0
  for(let i=1;i<sides-1;i++)f.push(base,base+i,base+i+1)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('normal',new Float32BufferAttribute(n,3))
  g.setIndex(f)
  shapes.set(key,g)
  return g
}
/** A flat round mark, such as a punched hole or a recess. */
export function spot(b:Build,p:XYZ,r:number,color:Paint=m.black,finish:Finish='rubber',sides=8){
  b.piece(dish(sides,0),new Matrix4().makeScale(r,r,1).setPosition(...p),color,finish)
}
/** A button, rivet or cap with a rounded edge. */
export function stud(b:Build,p:XYZ,r:number,h:number,color:Paint=m.nickel,finish:Finish='metal',sides=9,rim=.76){
  b.piece(dish(sides,rim),new Matrix4().makeScale(r,r,h).setPosition(...p),color,finish)
}
/** Slotted screw head standing on a surface at the given height. */
export function head(b:Build,x:number,y:number,z:number,r=.004,angle=.6,color:Paint=m.nickel){
  stud(b,[x,y,z],r,r*.42,color,'metal',7)
  const c=Math.cos(angle)*r*.7,s=Math.sin(angle)*r*.7,w=.17,t=z+r*.42+.0003
  b.quad([x-c+s*w,y-s-c*w,t],[x+c+s*w,y+s-c*w,t],[x+c-s*w,y+s+c*w,t],[x-c-s*w,y-s+c*w,t],m.gun,'metal')
}
/** Flush screw, for the rows that are only seen from an arm's length. */
export function pin(b:Build,x:number,y:number,z:number,r=.0036,angle=.6){
  spot(b,[x,y,z+.0004],r,m.nickel,'metal',7)
  b.at([x,y,z+.0008],()=>dash(b,0,0,0,r*1.35,r*.3,m.gun,'metal'),[0,0,angle])
}
/** One stitch or painted dash. */
export function dash(b:Build,x:number,y:number,z:number,w:number,h:number,color:Paint,finish:Finish='soft'){
  b.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color,finish)
}
/** Thin wire ring. */
export function wire(b:Build,p:XYZ,r:number,t:number,color:Paint=m.silver,finish:Finish='metal',sides=28,round=4){
  const key='wire'+[r,t,sides,round].join()
  if(!shapes.has(key))shapes.set(key,new TorusGeometry(r,t,round,sides))
  b.piece(shapes.get(key)!,new Matrix4().makeTranslation(...p),color,finish)
}
// A raised block with bevelled edges and no hidden back.
export function cap(b:Build,p:XYZ,w:number,h:number,d:number,color:Paint,finish:Finish='paint',bevel=.0014){
  const x=w/2,y=h/2,[u,v,z]=p,k=Math.min(bevel,x*.4,y*.4),t=z+d
  const lo:XYZ[]=[[u-x,v-y,z],[u+x,v-y,z],[u+x,v+y,z],[u-x,v+y,z]]
  const hi:XYZ[]=[[u-x+k,v-y+k,t],[u+x-k,v-y+k,t],[u+x-k,v+y-k,t],[u-x+k,v+y-k,t]]
  for(let i=0;i<4;i++){const j=(i+1)%4;b.quad(lo[i],lo[j],hi[j],hi[i],color,finish)}
  b.quad(hi[0],hi[1],hi[2],hi[3],color,finish)
}
