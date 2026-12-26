import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import type {Build,Finish,Paint,XYZ} from '../mesh'

// Letters built from single strokes on a grid four units wide and six
// high. Sewn, painted and handwritten lettering all use the same runs, so
// a name on a patch or a number on a bag has real relief and stays sharp.
const strokes:Record<string,string>={
  A:'00 26 40|12 32',B:'00 06 36 45 44 33 03|33 42 41 30 00',C:'45 36 16 05 01 10 30 41',D:'00 06 26 44 42 20 00',
  E:'46 06 00 40|03 33',F:'46 06 00|03 33',G:'45 36 16 05 01 10 30 41 43 23',H:'00 06|40 46|03 43',I:'20 26',
  J:'46 41 30 10 01',K:'00 06|46 03 40',L:'06 00 40',M:'00 06 23 46 40',N:'00 06 40 46',O:'10 01 05 16 36 45 41 30 10',
  P:'00 06 36 45 44 33 03',Q:'10 01 05 16 36 45 41 30 10|22 40',R:'00 06 36 45 44 33 03|23 40',
  S:'45 36 16 05 04 13 33 42 41 30 10 01',T:'06 46|26 20',U:'06 01 10 30 41 46',V:'06 20 46',W:'06 10 24 30 46',
  X:'00 46|06 40',Y:'06 23 46|23 20',Z:'06 46 00 40',0:'10 01 05 16 36 45 41 30 10',1:'15 26 20|10 30',
  2:'05 16 36 45 44 00 40',3:'05 16 36 45 44 33 42 41 30 10 01|33 13',4:'30 36 02 42',5:'46 06 04 34 43 41 30 10 01',
  6:'45 36 16 05 01 10 30 41 42 33 13 02',7:'06 46 10',8:'13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33',
  9:'01 10 30 41 45 36 16 05 04 13 33 44','-':'13 33','.':'20 21','/':'00 46',':':'21 22|24 25',"'":'25 26',
  '+':'13 33|22 24','?':'05 16 36 45 44 23 22|20 21','!':'26 22|20 21',',':'21 10','&':'40 05 16 25 24 02 01 10 20 42',
}
export type Trace=[number,number][]
/** Strokes of a line of text, one unit high, starting at the origin. */
export function script(text:string,slant=0):{runs:Trace[];width:number}{
  const runs:Trace[]=[]
  let x=0
  for(const c of text.toUpperCase()){
    const glyph=strokes[c]
    if(!glyph&&c!==' ')throw Error('No stroke for '+c)
    const narrow=c==='I'||c==='.'||c==="'"||c===':'||c==='!'
    for(const run of glyph?.split('|')??[])runs.push(run.split(' ').map(([u,v])=>
      [x+(+u-(narrow?1.5:0))/6+slant*+v/6,+v/6]))
    x+=(c===' '?3.2:narrow?2.6:5.7)/6
  }
  return {runs,width:Math.max(0,x-.28)}
}

// A row of satin stitch or a bead of ink. The two faces meet along a low
// ridge, which catches the light on one side like the real thread does.
export function sew(b:Build,runs:Trace[],place:(x:number,y:number)=>XYZ,width:number,lift:number,color:Paint,finish:Finish='soft'){
  const pos:number[]=[],index:number[]=[]
  // Printed lettering is flat. Only thread and thick ink need the ridge.
  const flat=lift<=.0002,step=flat?2:3
  for(const run of runs){
    const pts=run.map(([x,y])=>place(x,y))
    const base=pos.length/3
    for(let i=0;i<pts.length;i++){
      const a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)],p=pts[i]
      const dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1
      // Mitre the joint between two strokes, but not past a sharp corner.
      let k=width*.5
      if(i&&i<pts.length-1){
        const u=[p[0]-a[0],p[1]-a[1]],v=[c[0]-p[0],c[1]-p[1]]
        const cos=(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1)
        k/=Math.max(.62,Math.sqrt(Math.max(0,(1+cos)/2)))
      }
      const nx=-dy/l*k,ny=dx/l*k
      if(flat)pos.push(p[0]+nx,p[1]+ny,p[2]+lift,p[0]-nx,p[1]-ny,p[2]+lift)
      else pos.push(p[0]+nx,p[1]+ny,p[2],p[0],p[1],p[2]+lift,p[0]-nx,p[1]-ny,p[2])
      if(!i)continue
      const n=base+step*i
      if(flat)index.push(n-2,n-1,n+1,n-2,n+1,n)
      else index.push(n-3,n-2,n+1,n-3,n+1,n,n-2,n-1,n+2,n-2,n+2,n+1)
    }
  }
  if(!index.length)return
  // Wind every facet towards the viewer.
  for(let i=0;i<index.length;i+=3){
    const [a,d,e]=index.slice(i,i+3).map(k=>3*k)
    if((pos[d]-pos[a])*(pos[e+1]-pos[a+1])-(pos[d+1]-pos[a+1])*(pos[e]-pos[a])<0)
      [index[i+1],index[i+2]]=[index[i+2],index[i+1]]
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(pos,3))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  b.piece(mesh,new Matrix4(),color,finish)
  mesh.dispose()
}

export interface Hand {weight?:number;lift?:number;finish?:Finish;slant?:number;align?:'left'|'centre';over?:(x:number,y:number)=>number}
/** A straight line of raised lettering, `h` tall. It can follow a curved
 * surface given as heights above `p`. Returns its width. */
export function write(b:Build,p:XYZ,h:number,text:string,color:Paint,
  {weight=.15,lift=.0004,finish='paint',slant=0,align='centre',over}:Hand={}){
  const {runs,width}=script(text,slant)
  const x=align==='left'?0:-width*h/2
  sew(b,runs,(u,v)=>{
    const X=p[0]+x+u*h,Y=p[1]+v*h-h/2
    return [X,Y,p[2]+(over?.(X,Y)??0)]
  },h*weight,lift,color,finish)
  return width*h
}
/** Lettering around a circle. A negative radius reads along the bottom. */
export function arch(b:Build,z:number,r:number,h:number,text:string,color:Paint,
  {weight=.17,lift=.00045,finish='soft',middle=Math.PI/2}:Hand&{middle?:number}={}){
  const {runs,width}=script(text),R=Math.abs(r),top=r>0
  sew(b,runs,(u,v)=>{
    const s=(u-width/2)*h,a=top?middle-s/R:-middle+s/R,d=top?R+(v-.5)*h:R-(v-.5)*h
    return [d*Math.cos(a),d*Math.sin(a),z]
  },h*weight,lift,color,finish)
}
