import {Matrix4,Vector2,Vector3} from 'three'
import {Build,type Batch,palette as p,TAU,V,Z,type Paint,type XYZ} from '../mesh'
import {metal as m} from './mechanical'

// Walk the exposed boundary of a cross section under tension, from
// one anchor to the other. A parcel can bulge out past either end.
function envelope(vertices:Vector2[],length:number,rise:number){
  const start=new Vector2(),end=new Vector2(length,rise)
  vertices.push(start,end)
  vertices.sort((a,b)=>a.x-b.x||a.y-b.y)
  const chain=(points:Vector2[])=>{
    const out:Vector2[]=[]
    for(const c of points){
      while(out.length>1){
        const a=out[out.length-2],b=out[out.length-1]
        if((b.x-a.x)*(c.y-a.y)<(b.y-a.y)*(c.x-a.x))break
        out.pop()
      }
      out.push(c)
    }
    out.pop()
    return out
  }
  const hull=chain(vertices).concat(chain(vertices.reverse()))
  const i=hull.indexOf(start),j=hull.indexOf(end)
  return i<j?hull.slice(i,j+1):hull.slice(i).concat(hull.slice(0,j+1))
}

// Mark the start of a load in the fixed rack. Each subsequent restraint
// rides over the loaded bags, their fittings and any earlier restraints.
// Only the finished webbing travels with the exported room.
export class Restraints {
  private from:Map<Batch,number>
  constructor(private b:Build){
    this.from=new Map(b.allBatches().map(batch=>[batch,batch.indices.length]))
  }

  // Transform newly added triangles once, even when their indices are
  // shared. A net uses the vertices, a strap also needs the edge cuts.
  sample(vertex:(p:Vector3)=>void,frame=new Matrix4(),edge?:(a:Vector3,c:Vector3)=>void){
    const local=this.b.matrix.clone().multiply(frame).invert()
    for(const batch of this.b.allBatches()){
      const {positions,indices}=batch,start=this.from.get(batch)??0
      if(start===indices.length)continue
      const points=new Map<number,Vector3>()
      const point=(i:number)=>{
        if(!points.has(i)){
          const v=new Vector3().fromArray(positions,3*i).applyMatrix4(local)
          vertex(v)
          points.set(i,v)
        }
        return points.get(i)!
      }
      for(let i=start;i<indices.length;i+=3){
        const a=point(indices[i]),b=point(indices[i+1]),c=point(indices[i+2])
        if(edge){edge(a,b);edge(b,c);edge(c,a)}
      }
    }
  }

  path(first:XYZ,last:XYZ,halfWidth:number,clearance:number){
    const origin=V(first),along=V(last).sub(origin).setZ(0)
    const length=along.length(),rise=last[2]-first[2]
    along.normalize()
    const across=along.clone().cross(Z)
    const frame=new Matrix4().makeBasis(along,Z,across).setPosition(origin)
    const vertices:Vector2[]=[]
    const add=(x:number,y:number)=>{
      if(y+clearance<=x*rise/length)return
      for(const side of [-1,1]){
        const u=x+side*clearance
        if(y+clearance>u*rise/length)vertices.push(new Vector2(u,y+clearance))
      }
    }
    // Clip the triangles to the strip covered by the webbing. Wide
    // triangles can span it even if none of their corners are inside.
    this.sample(p=>{if(Math.abs(p.z)<=halfWidth)add(p.x,p.y)},frame,(a,c)=>{
      for(const z of [-halfWidth,halfWidth]){
        if((a.z-z)*(c.z-z)>=0)continue
        const t=(z-a.z)/(c.z-a.z)
        add(a.x+(c.x-a.x)*t,a.y+(c.y-a.y)*t)
      }
    })
    return envelope(vertices,length,rise).map(p=>new Vector3(p.x,p.y,0).applyMatrix4(frame).toArray())
  }

  strap(a:XYZ,c:XYZ,width:number,color:Paint,clasp=.3,loop=false){
    const path=this.path(a,c,width*(clasp?.83:.5)+.002,loop?.011:.006)
    ratchet(this.b,path,width,color,clasp,loop)
  }

  cord(a:XYZ,c:XYZ,r=.0042,color:Paint=0x1f2124,loop=false){
    lashing(this.b,this.path(a,c,r+.002,loop?.011:r+.003),r,color,loop)
  }
}

// Keep the taut spans straight and sample every bend, including the
// short turn where the strap doubles back round a corner of the load.
function sweep(b:Build,path:XYZ[],section:number[][],loop:boolean,draw:(rows:XYZ[][])=>void){
  const across=V(path.at(-1)!).sub(V(path[0])).cross(Z).normalize()
  const points=[V(path[0])]
  const distance=[0]
  for(const pt of path.slice(1)){
    const a=points.at(-1)!,c=V(pt)
    const length=a.distanceTo(c)
    if(length<.0002)continue
    const n=Math.ceil(length/.092)
    for(let i=1;i<=n;i++){
      points.push(a.clone().lerp(c,i/n))
      distance.push(distance.at(-1)!+length/n)
    }
  }
  // Oversize bags have their own continuous belts. Fold each one
  // behind the bag and join the ends with matching section normals.
  if(loop){
    const a=points.at(-1)!,c=points[0],n=Math.ceil(a.distanceTo(c)/.1)
    for(let i=1;i<=n;i++)points.push(a.clone().lerp(c,i/n))
  }
  const tangent=(i:number)=>points[i].clone().sub(points[i-1]).normalize()
  const normal=(v:Vector3)=>across.clone().cross(v).normalize()
  draw(points.map((center,i)=>{
    const last=points.length-1
    const axis=i===0||i===last?
      loop?tangent(last).add(tangent(1)):tangent(i===0?1:last):
      tangent(i).add(tangent(i+1))
    const up=normal(axis)
    return section.map(([x,z])=>center.clone().addScaledVector(across,x).addScaledVector(up,z).toArray())
  }))
  return (t:number,fn:()=>void)=>{
    const d=distance.at(-1)!*t,i=distance.findIndex(s=>s>=d)
    const dir=tangent(i)
    const pt=points[i].clone().addScaledVector(dir,d-distance[i])
    b.face(pt.toArray(),normal(dir),dir,fn)
  }
}

function lashing(b:Build,path:XYZ[],r:number,color:Paint,loop=false){
  const ring=Array.from({length:7},(_,i)=>[r*Math.sin(i*TAU/7),r*Math.cos(i*TAU/7)])
  sweep(b,path,ring,loop,rows=>b.loft(rows,color,'rubber'))
  if(!loop)cordHooks(b,path,r)
}

function cordHooks(b:Build,path:XYZ[],r:number){
  const axis=V(path.at(-1)!).sub(V(path[0])).cross(Z).normalize()
  for(const [end,next] of [[path[0],path[1]],[path.at(-1)!,path.at(-2)!]]){
    // Bend across the tangent even if the end is normal to the rack.
    const along=V(next).sub(V(end)).normalize(),side=along.clone().cross(axis).normalize()
    const at=(t:number,lift=0)=>V(end).addScaledVector(along,t).addScaledVector(side,lift).toArray()
    b.rod(at(.004),at(.034),r*1.75,m.iron,'metal',7)
    b.cable([at(.006),at(-.01),at(-.016,.007),at(-.011,.015),at(-.002,.012)],.0021,m.nickel,'metal',7,5)
  }
}

function ratchet(b:Build,path:XYZ[],width:number,color:Paint,clasp=.3,loop=false){
  // Weave the pale selvedge into the strap. A second, narrower sheet
  // on the same plane flickers along its whole length at grazing angles.
  const section=[[-.5,-.0008],[-.47,0],[.41,0],[.48,0],[.5,-.0008],[.47,-.0016],[-.47,-.0016]]
  const place=sweep(b,path,section.map(([x,z])=>[width*x,z]),loop,
    rows=>b.loft(rows,(_,j)=>j===2?0xd4d0bb:color,'soft'))
  if(!loop)for(const pt of [path[0],path.at(-1)!]){
    b.box(pt,[width*1.55,width*1.55,.036],p.alum,'metal',.008)
    b.disc(V(pt).addScaledVector(Z,.02).toArray(),width*.29,.012,p.bolt,'metal',6)
  }
  if(!clasp)return
  place(clasp,()=>{
    b.box([0,0,.006],[width*1.64,.071,.018],p.silver,'metal',.005)
    b.box([0,0,.016],[width*1.159,.05,.006],p.dark,'rubber')
    b.box([0,0,.022],[width,.051,.006],color,'soft')
    b.rod([-width*.63,.005,.028],[width*.63,.005,.028],.007,p.gray,'metal',8)
  })
}
