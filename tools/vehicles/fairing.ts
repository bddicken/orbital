import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {TAU,type Build,type Finish,type Paint,type Rect,type XYZ} from '../interior/mesh'
import {polar} from './shell'

// Points on the skin are given by azimuth, distance from the docking
// ring, and signed relief. A cutout returns the actual perimeter of the
// missing faces, so a reveal can share every edge with the pressure shell.
export type Outline=XYZ[]
type Relief=number|{z:number}
type Insert={color:Paint;edge:(a:number,z:number)=>number}
const identity=new Matrix4()

export class Fairing {
  private cells=new Set<number>()
  readonly step:number
  constructor(private b:Build,private columns:number,private rows:number[],
    readonly radius:(angle:number,z:number)=>number,private options:{refine?:(a:number)=>boolean;inside?:boolean;cloth?:boolean;faceZ?:(r:number)=>number}={}){
    this.step=TAU/columns
  }
  relief(row:number,d:Relief){
    if(typeof d==='number')return d
    if(!this.options.faceZ)throw Error('A fixed Z only applies on a forward bulkhead')
    return this.options.faceZ(row)-d.z
  }
  planar(axis:number,z:number,slope:number,u:number,v:number,depth:Relief):XYZ{
    // On a forward bulkhead the rows measure radius, and the relief
    // points along -Z. Keep circular apertures round in that plane.
    if(this.options.faceZ){
      const r=Math.hypot(u,z+v)
      return [axis+Math.atan2(u,z+v),r,this.relief(r,depth)]
    }
    const dz=v/Math.hypot(1,slope),distance=this.radius(axis,z)+this.relief(z,depth)+slope*dz
    const a=axis+Math.atan2(u,distance),t=z+dz
    return [a,t,Math.hypot(distance,u)-this.radius(a,t)]
  }
  private cell(i:number,j:number){
    return j*this.columns+(i+this.columns)%this.columns
  }
  private mark(left:number,right:number,from:number,to:number){
    const start=this.rows.indexOf(from),end=this.rows.indexOf(to)
    if(start<0||end<=start)throw Error('Missing station on the hull')
    for(let j=start;j<end;j++)for(let i=left;i<right;i++){
      const key=this.cell(i,j)
      if(this.cells.has(key))throw Error('Overlapping fairing features at '+i+', '+this.rows[j])
      this.cells.add(key)
    }
    return this.rows.slice(start,end+1)
  }
  private samples(left:number,right:number){
    const out:number[]=[]
    for(let i=left;i<right;i++){
      out.push(i)
      if(this.options.refine?.((i+.5)*this.step))out.push(i+.5)
    }
    out.push(right)
    return out
  }
  cut(left:number,right:number,from:number,to:number){
    return this.boundary(left,right,this.mark(left,right,from,to))
  }
  private boundary(left:number,right:number,z:number[]){
    const edge:Outline=[],from=z[0],to=z.at(-1)!
    const x=this.samples(left,right)
    for(let i=0;i<x.length-1;i++)edge.push([x[i]*this.step,from,0])
    for(let j=0;j<z.length-1;j++)edge.push([right*this.step,z[j],0])
    for(let i=x.length-1;i>0;i--)edge.push([x[i]*this.step,to,0])
    for(let j=z.length-1;j>0;j--)edge.push([left*this.step,z[j],0])
    return edge
  }
  // Paint replaces the corresponding faces. Match the skin's position
  // and slope on either side of the change in UV coordinates.
  print(left:number,right:number,from:number,to:number,ink:Rect,color:Paint=0xffffff){
    this.panel(left,right,this.mark(left,right,from,to),color,'print',ink)
  }
  // Raised panels meet in a shared valley. No cylinder underneath
  // the plates, and no free edges where two materials come together.
  tile(left:number,right:number,from:number,to:number,rise:number,bevel:number,color:Paint,ink?:Rect){
    const rows=this.mark(left,right,from,to)
    const edge=this.boundary(left,right,rows)
    const inset=([a,t]:XYZ):XYZ=>[
      a+(a===left*this.step?bevel:a===right*this.step?-bevel:0)/this.radius(a,t),
      t+(t===from?bevel:t===to?-bevel:0),rise]
    // On the blanket a tile is a sewn patch. Its hem descends to
    // the next panel, with no extra layer underneath the print.
    if(this.options.cloth){
      this.strip(edge,edge.map(inset),ink?0xada797:0x4a4543,'soft')
      this.panel(left,right,rows,color,ink?'print':'soft',ink,inset)
    }else{
      this.strip(edge,edge.map(inset),this.options.inside?0x393b3c:ink?0xb3b1a7:0xb9bab8,'metal')
      this.panel(left,right,rows,color,this.options.inside?'soft':ink?'hardware':'paint',ink,inset)
    }
  }
  // Fold the adjoining edges together between two full meridians.
  // Only the ridge is raised. The cloth beside it shares the same
  // end and side vertices with the rest of the blanket.
  seam(column:number,color:Paint,from=this.rows[0],to=this.rows.at(-1)!){
    const left=column-1,right=column+1,axis=column*this.step
    const rows=this.mark(left,right,from,to)
    const edge=this.boundary(left,right,rows)
    const fold=([a,z]:XYZ):XYZ=>[
      axis+Math.sign(a-axis)*.005,
      z+(z===from?.027:z===to?-.027:0),a===axis?.005:-.002]
    this.strip(edge,edge.map(fold),color,'soft',true)
    this.panel(left,right,rows,0x6c594d,'soft',undefined,fold)
  }
  cover(color:Paint,metal?:Insert){
    this.panel(0,this.columns,this.rows,color,this.options.cloth?'soft':'paint',undefined,undefined,metal)
  }
  // Join a turned ring to an end row of the hull, including any extra
  // samples at the shoulders. Each edge belongs to both surfaces.
  joinRing(z:number,r:number,count:number,color:Paint,finish:Finish){
    if(count>this.columns)throw Error('The ring has more segments than the hull')
    const start:Outline=Array.from({length:count},(_,i)=>{
      const a=TAU*i/count
      return [a,z,r-this.radius(a,z)]
    })
    const x=this.samples(0,this.columns).slice(0,-1)
    const rear=z>this.rows.at(-1)!
    if(!rear&&z>=this.rows[0])throw Error('Ring inside hull')
    const row=rear?this.rows.at(-1)!:this.rows[0]
    const end:Outline=x.map(i=>[i*this.step,row,0])
    const anchors=x.map(i=>Math.round(i*count/this.columns)%count)
    if(rear)this.strip(start.reverse(),end.reverse(),color,finish,false,anchors.reverse().map(i=>count-1-i))
    else this.strip(start,end,color,finish,false,anchors)
  }
  private panel(left:number,right:number,rows:number[],color:Paint,finish:Finish,ink?:Rect,inset?:(v:XYZ)=>XYZ,metal?:Insert){
    const points:Outline=[],uv:number[]=[],indices:number[]=[]
    const x=this.samples(left,right),n=x.length,radii:number[]=[]
    for(const [j,z] of rows.entries())for(const [col,i] of x.entries()){
      const k=points.length
      const p:XYZ=[i*this.step,z,0]
      points.push(inset?inset(p):p)
      radii.push(this.radius(i*this.step,z))
      if(ink)uv.push((right-i)/(right-left),(rows.at(-1)!-z)/(rows.at(-1)!-rows[0]))
      if(j&&i>left&&(ink||inset||!this.cells.has(this.cell(Math.floor(x[col-1]),j-1)))){
        // Triangulate along the rise of the arch. A fixed diagonal
        // cuts across the ridge on one side, leaving a sawtooth edge.
        if(Math.abs(radii[k]-radii[k-n-1])<Math.abs(radii[k-1]-radii[k-n]))
          indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
        else indices.push(k-n-1,k-n,k-1,k-1,k-n,k)
      }
    }
    if(metal)this.inlay(points,indices,color,metal)
    else this.surface(points,indices,color,finish,true,ink,uv)
  }
  // Split the existing facets at a curved material boundary. Both
  // finishes share the same edge and the same analytic surface normal.
  private inlay(points:Outline,indices:number[],color:Paint,metal:Insert){
    const field=points.map(([a,z])=>metal.edge(a,z))
    const paint:number[]=[],insert:number[]=[]
    for(let i=0;i<indices.length;i+=3){
      const [a,b,c]=[indices[i],indices[i+1],indices[i+2]]
      const x=field[a]>=0,y=field[b]>=0,z=field[c]>=0
      if(x===y&&x===z){
        (x?insert:paint).push(a,b,c)
        continue
      }
      // The isolated corner forms a triangle, leaving one quad.
      const [p,q,r]=x===y?[c,a,b]:x===z?[b,c,a]:[a,b,c]
      const cut=(k:number)=>{
        const t=field[p]/(field[p]-field[k])
        if(t<.001)return p
        if(t>.999)return k
        const [u,v]=points[p],[s,h]=points[k]
        return points.push([u+t*(s-u),v+t*(h-v),0])-1
      }
      const j=cut(q),k=cut(r),single=field[p]>=0?insert:paint
      const rest=single===insert?paint:insert
      if(p!==j&&p!==k)single.push(p,j,k)
      if(q!==j)rest.push(j,q,r)
      if(k!==r&&j!==k)rest.push(j,r,k)
    }
    for(const [faces,shade,finish] of [[paint,color,'paint'],[insert,metal.color,'metal']] as const){
      const vertices:Outline=[],map=new Map<number,number>()
      const facesInPart=faces.map(i=>{
        if(!map.has(i))map.set(i,vertices.push(points[i])-1)
        return map.get(i)!
      })
      this.surface(vertices,facesInPart,shade,finish,true)
    }
  }
  private surface(points:Outline,indices:number[],color:Paint,finish:Finish,smooth=false,ink?:Rect,uv?:number[]){
    const g=new BufferGeometry(),positions:number[]=[],normals:number[]=[]
    const h=.0001,side=this.options.inside?-1:1
    for(const [a,z,d] of points){
      const forward=this.options.faceZ
      if(forward){
        positions.push(...polar(z,a,forward(z)-d))
        if(smooth){
          const slope=(forward(z+h)-forward(z-h))/(2*h)
          normals.push(side*slope*Math.cos(a),side*slope*Math.sin(a),-side)
        }
        continue
      }
      const r=this.radius(a,z)+d
      positions.push(...polar(r,a,z))
      if(smooth){
        const slope=(this.radius(a+h,z)-this.radius(a-h,z))/(2*h*r)
        const rise=(this.radius(a,z+h)-this.radius(a,z-h))/(2*h)
        normals.push(side*(Math.cos(a)+slope*Math.sin(a)),side*(Math.sin(a)-slope*Math.cos(a)),-side*rise)
      }
    }
    g.setAttribute('position',new Float32BufferAttribute(positions,3))
    if(ink&&uv)g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(side<0?indices.reverse():indices)
    if(smooth)g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    else g.computeVertexNormals()
    this.b.piece(g,identity,color,finish,ink)
  }
  strip(from:Outline,to:Outline,color:Paint,finish:Finish='paint',smooth=false,anchors?:number[]){
    const n=from.length,index:number[]=[]
    for(let i=0;i<to.length;i++){
      const j=(i+1)%to.length
      const a=anchors?.[i]??i,b=anchors?.[j]??j
      if(a!==b)index.push(a,b,n+i)
      index.push(n+i,b,n+j)
    }
    this.surface([...from,...to],index,color,finish,smooth)
    return to
  }
  close(edge:Outline,center:XYZ,color:Paint,finish:Finish='paint',smooth=false,label?:{rect:Rect;width:number;height:number}){
    const n=edge.length,index:number[]=[]
    for(let i=0;i<n;i++)index.push(i,(i+1)%n,n)
    const points=[...edge,center]
    const uv=label&&points.flatMap(([a,z,d])=>[
      .5-Math.sin(a-center[0])*(this.radius(a,z)+d)/label.width,.5-(z-center[1])/label.height])
    this.surface(points,index,color,finish,smooth,label?.rect,uv)
  }
}

// Build concentric profiles along each ray from the centre of the cut.
// The same construction gives a round bore or a soft-cornered hatch.
// Heights are measured along the shell radius, with negative depths
// inside the ship. No uninterrupted cylinder runs behind the glass.
export class Opening {
  private r:number
  private outer:Outline
  constructor(private body:Fairing,private frame:Outline,private axis:number,private z:number,
    private power=2,private tilt=0){
    this.r=body.radius(axis,z)
    this.outer=frame
  }
  get edge(){return this.outer}
  // Keep the angular steps small even when only two long edges of a
  // hull panel pass the bore. New directions start at existing vertices
  // on the coarser outside perimeter.
  private rays:[number,number][]=[]
  private angles(w:number,h:number){
    const {axis,z,r,power,tilt}=this,c=Math.cos(tilt),s=Math.sin(tilt)
    const angle=this.frame.map(([a,t])=>{
      const x=(a-axis)*r,y=t-z
      return Math.atan2((c*y-s*x)/h,(c*x+s*y)/w)
    })
    const anchors:number[]=[]
    for(let i=0;i<angle.length;i++){
      const next=(i+1)%angle.length
      const gap=(angle[next]-angle[i]+Math.PI*2)%(Math.PI*2)
      const n=Math.ceil(gap/(w<.02?.96:power===2?.237:.125))
      for(let j=0;j<n;j++){
        const t=angle[i]+gap*j/n,x=Math.cos(t),y=Math.sin(t)
        const scale=Math.pow(Math.abs(x)**power+Math.abs(y)**power,-1/power)
        this.rays.push([scale*x,scale*y])
        anchors.push(2*j<=n?i:next)
      }
    }
    return anchors
  }
  // A rigid circular flange sits in a tangent plane even on a steep
  // shoulder. Convert back to shell coordinates to connect its reveal.
  private slope?:number
  plane(slope=0){this.slope=slope;return this}
  rim(w:number,h:number,depth:Relief,color:Paint,finish:Finish='paint',smooth=false){
    const {axis,z,r,tilt}=this,c=Math.cos(tilt),s=Math.sin(tilt)
    let anchors=this.rays.length?undefined:this.angles(w,h)
    const ring:Outline=this.rays.map(([x,y])=>{
      const u=w*c*x-h*s*y,v=h*c*y+w*s*x
      if(this.slope===undefined)return [axis+u/r,z+v,this.body.relief(z+v,depth)]
      return this.body.planar(axis,z,this.slope,u,v,depth)
    })
    // A long chord from the offset latch to the jamb would flatten
    // the middle of the curved hatch. Keep the sag below 2 mm.
    if(smooth&&anchors){
      const points=ring.map((_,i)=>this.outer[anchors![i]])
      const span=Math.max(...ring.map(([a],i)=>Math.abs(a-points[i][0])))
      const count=Math.ceil(span/.088)
      for(let i=1;i<count;i++){
        const t=i/count
        const step:Outline=ring.map(([a,z,d],j)=>{
          const [x,y,h]=points[j]
          return [x+(a-x)*t,y+(z-y)*t,h+(d-h)*t]
        })
        this.outer=this.body.strip(this.outer,step,color,finish,true,anchors)
        anchors=undefined
      }
    }
    this.outer=this.body.strip(this.outer,ring,color,finish,smooth,anchors)
  }
  print(depth:number,w:number,h:number,rect:Rect){
    this.body.close(this.outer,[this.axis,this.z,depth],0xffffff,'print',false,{rect,width:w,height:h/Math.hypot(1,this.slope??0)})
  }
  close(depth:Relief,color:Paint,finish:Finish='paint',smooth=false){
    this.body.close(this.outer,[this.axis,this.z,this.body.relief(this.z,depth)],color,finish,smooth)
  }
}
