import {
  Box3, BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  Matrix3, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry,
  TubeGeometry, Vector2, Vector3,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {stitching} from './weave'
import type {XYZ} from '../../src/station/layout'
import type {WorkSite} from '../../src/crew/station'
import type {Motion} from '../../src/station/mechanisms'
export type {XYZ}
export type Finish='metal'|'anodized'|'spun'|'netting'|'machined'|'paint'|'soft'|'rubber'|'polymer'|'grip'|'lamp'|'print'|'braid'|'tracer'|'leaf'|'fruit'|'growLight'|'instrumentGlass'|'hardware'|'optical'|'film'|'laminate'|'oil'|'screen'|'window'|'visor'|'ceramic'|'core'|'peeled'|'pvr'|'service'|'shield'|'mullion'|'glazing'
  |'taut'|'tape'|'tautTape'|'tread'|'impeller'
export type Rect=[number,number,number,number]
export type Paint=number|string|Color
export const V=(a:XYZ)=>new Vector3(...a)
export const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1)
export const TAU=2*Math.PI
export const palette={
  white:0xe3e1d7, cream:0xd3cdbc, silver:0xbabfc1, gray:0x818b93, dark:0x424a50, black:0x191d21,
  blue:0x226289, navy:0x163859, bolt:0x647178, rubber:0x282726,alum:0xafb2b1, gold:0xd59a39,
  red:0xb13322, padded:0xd9d6c6, green:0x8aa59a,
}
export class Random{
  constructor(public seed:number){}
  f(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
  range(min:number,max:number){return min+(max-min)*this.f()}
  pick<T>(array:T[]):T{return array[Math.floor(this.f()*array.length)]}
  chance(p:number){return this.f()<p}
}

const identity=new Matrix4()
const position=new Vector3(),normal=new Vector3(),uv=new Vector2(),nm=new Matrix3(),world=new Matrix4()
const box=new BoxGeometry(), plane=new PlaneGeometry(), ball=new SphereGeometry(1,16,12)
const cylinders=new Map<number,BufferGeometry>()
const softBox=new Map<string,BufferGeometry>()
export class Batch {
  positions:number[]=[]
  normals:number[]=[]
  colors:number[]=[]
  uv:number[]=[]
  indices:number[]=[]
  /** Where each part added to this batch begins. */
  readonly pieces:{vertex:number;index:number}[]=[]
  private panels:{first:number;count:number;size:[number,number]}[]=[]
  private charts:{first:number;count:number;id:number;at:ArrayLike<number>}[]=[]
  constructor(public finish:Finish){}
  weave(){
    if(!this.panels.length)return
    const data=new Uint8Array(this.positions.length/3*4)
    for(const {first,count,size} of this.panels){
      // Each element is the material point in the cut sheet and its
      // physical dimensions. Square-root coding retains narrow straps.
      const w=Math.round(Math.sqrt(size[0]) * 160)
      const h=Math.round(Math.sqrt(size[1]) * 160)
      if(w>255||h>255)throw Error('Fabric panel out of range')
      for(let i=first;i<first+count;i++){
        data[4*i]=Math.round(this.uv[2*i]*255)
        data[4*i+1]=Math.round(this.uv[2*i+1]*255)
        data[4*i+2]=w
        data[4*i+3]=h
      }
    }
    return data
  }
  // Sheet number and position within it for each point on a curved
  // lining. The light solver samples these surfaces on their own grid.
  // The attribute also keeps the two sides of a seam apart in the weld.
  lining(){
    if(!this.charts.length)return
    const data=new Float32Array(this.positions.length)
    for(const {first,count,id,at} of this.charts)for(let i=0;i<count;i++){
      data[3*(first+i)]=id
      data[3*(first+i)+1]=at[2*i]
      data[3*(first+i)+2]=at[2*i+1]
    }
    return data
  }
  push(g:BufferGeometry,m:Matrix4,shade:Paint,rect?:Rect){
    const base=this.positions.length/3
    this.pieces.push({vertex:base,index:this.indices.length})
    const color=new Color(shade),tint=g.getAttribute('color')
    nm.getNormalMatrix(m)
    // A turned surface has the travel of its tool as material coordinates,
    // apart from its place on the light map.
    const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),tex=g.getAttribute('feed')??g.getAttribute('uv')
    if(this.finish==='soft'&&g.userData.sewn)this.panels.push({first:base,count:pos.count,size:g.userData.sewn})
    if(g.userData.chart)this.charts.push({first:base,count:pos.count,id:g.userData.chart,at:g.getAttribute('uv').array})
    for(let i=0;i<pos.count;i++){
      position.fromBufferAttribute(pos,i).applyMatrix4(m)
      normal.fromBufferAttribute(norm,i).applyNormalMatrix(nm)
      this.positions.push(position.x,position.y,position.z)
      this.normals.push(normal.x,normal.y,normal.z)
      if(tint)this.colors.push(tint.getX(i)*color.r,tint.getY(i)*color.g,tint.getZ(i)*color.b)
      else this.colors.push(color.r,color.g,color.b)
      if(tex)uv.set(tex.getX(i),tex.getY(i))
      else uv.set(0,0)
      if(rect)this.uv.push(rect[0]+uv.x*rect[2],rect[1]+(1-uv.y)*rect[3])
      else if(this.finish==='lamp'&&!g.userData.emitter)this.uv.push(0,0)
      else this.uv.push(uv.x,uv.y)
    }
    if(g.index){
      for(let i=0;i<g.index.count;i++)this.indices.push(g.index.getX(i)+base)
    }else for(let i=0;i<pos.count;i++)this.indices.push(i+base)
  }
  quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3,paint:Paint,rect?:Rect){
    const base=this.positions.length/3
    this.pieces.push({vertex:base,index:this.indices.length})
    const color=new Color(paint)
    const n=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
    for(const p of [a,b,c,d]){
      this.positions.push(p.x,p.y,p.z)
      this.normals.push(n.x,n.y,n.z)
      this.colors.push(color.r,color.g,color.b)
    }
    const [u,v,w,h]=rect??[0,0,1,1]
    this.uv.push(u,v+h,u+w,v+h,u+w,v,u,v)
    this.indices.push(base,base+1,base+2,base,base+2,base+3)
  }
}
export interface Lamp {
  slide?:{name:string;shift:XYZ}
  controls?:{at:XYZ;normal:XYZ;up:XYZ}
  at:XYZ
  power:number
  rgb:XYZ
  independent?:boolean
  // Half axes in room coordinates, in metres. U cross V points out of
  // the diffuser. Small instrument lamps can omit both vectors.
  u?:XYZ
  v?:XYZ
}
export interface WorkEmitter {
  at:XYZ
  normal:XYZ
  up:XYZ
  width:number
  height:number
  channel:10
  work:{power:0|1|2;white:XYZ}
}

export class Build {
  constructor(private singlePiece=false){}
  readonly batches=new Map<Finish,Batch>()
  shell?:{center:XYZ;radius:number}
  readonly moving:{mesh:Build;motion:Motion;receivers?:[XYZ,XYZ]}[]=[]
  part(spec:Motion,draw:(b:Build)=>void,receivers?:[XYZ,XYZ]){
    const mesh=new Build(true)
    mesh.matrix=this.matrix.clone()
    draw(mesh)
    const motion:Motion={...spec,pivot:this.point(spec.pivot).toArray(),
      axis:V(spec.axis).transformDirection(this.matrix).toArray(),
      shift:this.point(spec.shift).sub(this.point([0,0,0])).toArray()}
    if(spec.blower)motion.blower={
      origin:this.point(spec.blower.origin).toArray(),
      normal:V(spec.blower.normal).transformDirection(this.matrix).toArray(),
    }
    if(spec.indicators){
      motion.indicators=spec.indicators.map(lamp=>({...lamp,at:this.point(lamp.at).toArray()}))
    }
    if(spec.travel){
      const zero=this.point([0,0,0])
      const shift=new Vector3()
      motion.travel=spec.travel.map(({start,end,delta})=>{
        if(!(start>=0&&end>start&&end<=1))throw Error('Invalid stroke '+spec.name)
        const offset=this.point(delta).sub(zero)
        shift.add(offset)
        return {start,end,delta:offset.toArray()}
      })
      // Also export the end pose for the static light solver.
      motion.shift=shift.toArray()
    }
    if(spec.carrier||spec.hoses){
      const route=<T extends {fixed:XYZ;moving:XYZ}>(c:T)=>({
        ...c,fixed:this.point(c.fixed).toArray(),moving:this.point(c.moving).toArray(),
      })
      if(spec.carrier)motion.carrier=route(spec.carrier)
      if(spec.hoses)motion.hoses=spec.hoses.map(route)
    }
    for(const lamp of mesh.lamps){
      if(!lamp.independent||motion.angle||motion.behind||motion.travel)
        throw Error('Unsupported moving light on '+motion.name)
      this.lamps.push({...lamp,slide:{name:motion.name,shift:motion.shift}})
    }
    // A raised lid can shade surfaces well outside its projected bounds.
    // Keep this region in the solver input only, in cabin coordinates.
    if(receivers){
      const box=new Box3(V(receivers[0]),V(receivers[1])).applyMatrix4(this.matrix)
      receivers=[box.min.toArray(),box.max.toArray()]
    }
    this.moving.push({mesh,motion,receivers})
  }
  // Full enclosures and projecting parts stay with the room for every
  // setting and for collision tests. The much smaller details are grouped
  // by wall and bay, so nearby fittings can be streamed and culled together.
  readonly bays=new Map<string,Build>()
  // Small fittings stream separately, but load fitting and cloth
  // deformation need the positions of both sets of triangles.
  allBatches(){
    return [this,...this.bays.values()].flatMap(part=>[...part.batches.values()])
  }
  readonly assemblies:{name:string;at:XYZ;size:[number,number];bay:string}[]=[]
  // For a small enclosure, several visible walls can share one draw
  // per finish. Larger rooms still cull their bays independently.
  private sharedBay?:string|((at:XYZ)=>string)
  groupFittings(name:string|((at:XYZ)=>string),draw:()=>void){
    const previous=this.sharedBay
    this.sharedBay=name
    try{draw()}finally{this.sharedBay=previous}
  }
  private bay?:string
  private extra=false
  fitting(name:string,at:XYZ,width:number,height:number,run:()=>void){
    if(width<=0||height<=0)throw Error('Invalid size for '+name+' ('+width+' by '+height+')')
    const previous=this.bay
    const normal=Z.clone().transformDirection(this.matrix)
    const pos=this.point(at).toArray()
    const axis=normal.toArray().map(Math.abs)
    const index=axis.indexOf(Math.max(...axis))
    const wall='XYZ'[index]+(normal.getComponent(index)>0?'+':'-')
    this.bay=typeof this.sharedBay==='function'?this.sharedBay(pos):this.sharedBay??wall+' '+(index===2?0:Math.round(pos[2]/2.08))
    this.assemblies.push({name,at:pos,size:[width,height],bay:this.bay})
    this.at(at,run)
    this.bay=previous
  }
  /** Whether the parts drawn now belong to an assembly. */
  get mounted(){return this.bay!==undefined}
  detail(run:()=>void){
    if(this.singlePiece)return run()
    if(!this.bay)throw Error('Small fittings require a parent assembly')
    const previous=this.extra
    this.extra=true
    run()
    this.extra=previous
  }
  // Save actual contact points while building the hardware, including
  // recessed controls and hinged keyboards, in the operator's frame.
  desk?:WorkSite
  station(person:WorkSite['person']){
    if(this.desk)throw Error('Duplicate workstation for '+person)
    this.desk={person,frame:this.matrix.toArray(),contacts:{}}
  }
  mark(name:string,point:XYZ){
    const site=this.desk
    if(!site||name in site.contacts)throw Error('Invalid station contact '+name)
    const local=new Matrix4().fromArray(site.frame).invert()
    site.contacts[name]=this.point(point).applyMatrix4(local).toArray()
  }
  readonly lamps:Lamp[]=[]
  // Small, permanently lit indicators are resolved at instrument scale
  // in the light bake. They never compete with the overhead light pool.
  readonly signals:{at:XYZ;normal:XYZ;r:number;rgb:XYZ}[]=[]
  signal(at:XYZ,r:number,color:Paint){
    if(this.singlePiece||this.extra)return
    const normal=Z.clone().transformDirection(this.matrix).toArray()
    const tint=new Color(color)
    this.signals.push({at:this.point(at).toArray(),normal,r,rgb:[tint.r,tint.g,tint.b]})
  }
  readonly work:WorkEmitter[]=[]
  readonly displays:{at:XYZ;normal:XYZ;up:XYZ;width:number;height:number;channel:number;monitor?:number}[]=[]
  readonly tanks:{at:XYZ;normal:XYZ;up:XYZ}[]=[]
  tank(at:XYZ){
    const normal=Z.clone().transformDirection(this.matrix).toArray()
    const up=Y.clone().transformDirection(this.matrix).toArray()
    this.tanks.push({at:this.point(at).toArray(),normal,up})
  }
  readonly buttons:{at:XYZ;normal:XYZ;up:XYZ;width:number;height:number;mode:'monitor'|'camera'|'zoom';key:number}[]=[]
  button(at:XYZ,width:number,height:number,mode:'monitor'|'camera'|'zoom',key:number){
    const normal=Z.clone().transformDirection(this.matrix).toArray()
    const up=Y.clone().transformDirection(this.matrix).toArray()
    this.buttons.push({at:this.point(at).toArray(),normal,up,width,height,mode,key})
  }
  display(at:XYZ,width:number,height:number,channel:number,monitor?:number){
    const normal=Z.clone().transformDirection(this.matrix).toArray()
    const up=Y.clone().transformDirection(this.matrix).toArray()
    this.displays.push({at:this.point(at).toArray(),normal,up,width,height,channel,monitor})
  }
  matrix=identity
  batch(finish:Finish):Batch{
    if(this.extra){
      if(!this.bays.has(this.bay!))this.bays.set(this.bay!,new Build())
      return this.bays.get(this.bay!)!.batch(finish)
    }
    if(!this.batches.has(finish))this.batches.set(finish,new Batch(finish))
    return this.batches.get(finish)!
  }
  local(m:Matrix4,fn:()=>void){
    const prior=this.matrix
    this.matrix=prior.clone().multiply(m)
    fn()
    this.matrix=prior
  }
  at(point:XYZ,fn:()=>void,rot:XYZ=[0,0,0]){
    this.local(new Matrix4().makeRotationFromEuler(new Euler(...rot)).setPosition(...point),fn)
  }
  face(origin:XYZ,inward:Vector3,vertical:Vector3,fn:()=>void){
    const x=vertical.clone().cross(inward).normalize()
    const y=inward.clone().cross(x).normalize()
    this.local(new Matrix4().makeBasis(x,y,inward).setPosition(...origin),fn)
  }
  point(p:XYZ){return V(p).applyMatrix4(this.matrix)}
  light(at:XYZ,power:number,rgb:XYZ=[1,.97,.93],independent?:boolean){
    this.lamps.push({at:this.point(at).toArray(),power,rgb,independent})
  }
  diffuser(at:XYZ,width:number,height:number,power:number,rgb:XYZ,independent?:boolean){
    const center=this.point(at)
    const axis=(x:number,y:number):XYZ=>this.point([at[0]+x,at[1]+y,at[2]]).sub(center).toArray()
    const lamp:Lamp={at:center.toArray(),power,rgb,independent,u:axis(width*.5,0),v:axis(0,height*.5)}
    this.lamps.push(lamp)
    return lamp
  }
  piece(g:BufferGeometry,m:Matrix4,c:Paint,f:Finish='paint',rect?:Rect){
    this.batch(f).push(g,world.multiplyMatrices(this.matrix,m),c,rect)
  }
  box(p:XYZ,size:XYZ,c:Paint,f:Finish='paint',round=0){
    if(round>0) {
      // Buckles on different strap widths can differ by less than
      // 0.1 mm. Rounding here made their shape depend on build order.
      const key=[...size,round].join()
      if(!softBox.has(key))softBox.set(key,new RoundedBoxGeometry(...size,1,round))
      this.piece(softBox.get(key)!,new Matrix4().makeTranslation(...p),c,f)
    }else this.piece(box,new Matrix4().makeScale(...size).setPosition(...p),c,f)
  }
  decal(p:XYZ,w:number,h:number,rect:Rect,c:Paint=0xffffff,f:Finish='print'){
    this.piece(plane,new Matrix4().makeScale(w,h,1).setPosition(...p),c,f,rect)
  }
  sphere(p:XYZ,r:XYZ,c:Paint,f:Finish='paint'){
    this.piece(ball,new Matrix4().makeScale(...r).setPosition(...p),c,f)
  }
  rod(a:XYZ,b:XYZ,r:number,c:Paint,f:Finish='metal',sides=10){
    if(!cylinders.has(sides))cylinders.set(sides,new CylinderGeometry(1,1,1,sides))
    const mid=V(a).lerp(V(b),.5)
    const axis=V(b).sub(V(a)),span=axis.length()
    if(span<1e-6)return
    const rot=new Quaternion().setFromUnitVectors(Y,axis.normalize())
    const g=cylinders.get(sides)!
    this.piece(g,new Matrix4().compose(mid,rot,new Vector3(r,span,r)),c,f)
    if(f==='machined'){
      const out=this.batch(f).uv
      const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),tex=g.getAttribute('uv')
      // Face and barrel occupy disjoint ranges of the UV attribute.
      // Metres survive merging, so feed marks follow each individual axis.
      for(let i=0,offset=out.length-pos.count*2;i<pos.count;i++,offset+=2){
        if(Math.abs(norm.getY(i))>.91){
          out[offset]=.62+r*pos.getX(i)
          out[offset+1]=.5+r*pos.getZ(i)
        }else{
          out[offset]=.05+.1*tex.getX(i)
          out[offset+1]=.5+span*pos.getY(i)
        }
      }
    }
  }
  disc(p:XYZ,r:number,h:number,c:Paint,f:Finish='metal',sides=24){
    this.rod([p[0],p[1],p[2]-h*.5],[p[0],p[1],p[2]+h*.5],r,c,f,sides)
  }
  hoop(p:XYZ,r:number,t:number,c:Paint,f:Finish='metal',sides=32){
    this.piece(new TorusGeometry(r,t,7,sides),new Matrix4().makeTranslation(...p),c,f)
  }
  cable(path:XYZ[],r:number,c:Paint,f:Finish='rubber',segments=15,sides=6){
    const curve=new CatmullRomCurve3(path.map(V))
    this.piece(new TubeGeometry(curve,segments,r,sides,false),identity,c,f)
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,color:Paint,f:Finish='paint',rect?:Rect){
    this.batch(f).quad(this.point(a),this.point(b),this.point(c),this.point(d),color,rect)
  }
  // A shared grid keeps the normals continuous across the seam and
  // across coloured bands on a curved textile. Split the indices after
  // computing normals so each colour still enters the same material batch.
  // A cell without paint contributes to the normals but leaves its
  // place for a separately stitched panel sharing the same edges.
  loft(rows:XYZ[][],shade:Paint|((row:number,col:number)=>Paint|undefined),f:Finish|((color:Paint)=>Finish)='soft',uv?:number[],end?:Paint,start?:Paint){
    const n=rows[0].length
    const mesh=new BufferGeometry()
    mesh.setAttribute('position',new Float32BufferAttribute(rows.flat(2),3))
    if(uv)mesh.setAttribute('uv',new Float32BufferAttribute(uv,2))
    const faces:number[]=[]
    const colors=new Map<Paint,number[]>()
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const first=i*n+j,next=i*n+(j+1)%n
      const quad=[first,next,next+n,first,next+n,first+n]
      faces.push(...quad)
      const paint=typeof shade==='function'?shade(i,j):shade
      if(paint===undefined)continue
      if(!colors.has(paint))colors.set(paint,[])
      colors.get(paint)!.push(...quad)
    }
    // Close a convex end with the same normals as the adjacent side.
    const cap=(paint:Paint,base:number,reverse:boolean)=>{
      if(!colors.has(paint))colors.set(paint,[])
      for(let j=1;j<n-1;j++){
        const a=base+j+(reverse?1:0),c=base+j+(reverse?0:1)
        faces.push(base,a,c)
        colors.get(paint)!.push(base,a,c)
      }
    }
    if(end!==undefined)cap(end,n*(rows.length-1),false)
    if(start!==undefined)cap(start,0,true)
    mesh.setIndex(faces)
    mesh.computeVertexNormals()
    for(const [paint,indices] of colors){
      mesh.setIndex(indices)
      this.piece(mesh,identity,paint,typeof f==='function'?f(paint):f)
    }
    mesh.dispose()
  }
  // A large curved wall or liner built from closed rings. Vertex light
  // smears any small shadow into the shape of the triangles, so give each
  // sheet its own patch of the light map. The rings share one set of
  // smooth normals. Cuts are the first column of every sheet, and a
  // stitched sheet also carries the material coordinates of its cloth.
  // An open lining is a single sheet between its first and last column.
  // Feed is the position of the lathe tool at each row of a turned part.
  private sheets=0
  // Narrow strips on fittings keep the same weave without taking
  // space in the wall light map. Their vertices already carry light.
  lining(rows:XYZ[][],shade:Paint|((row:number,col:number)=>Paint),f:Finish='soft',{cuts=[0],stitched=false,open=false,vertexLit=false,feed}:{cuts?:number[];stitched?:boolean;open?:boolean;vertexLit?:boolean;feed?:number[]}={}){
    if(!vertexLit&&(this.singlePiece||this.extra))throw Error('A lining belongs to the fixed cabin structure')
    const n=rows[0].length
    if(open&&cuts.length>1)throw Error('An open lining has no seams')
    const shape=new BufferGeometry()
    shape.setAttribute('position',new Float32BufferAttribute(rows.flat(2),3))
    const faces:number[]=[]
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<(open?n-1:n);j++){
      const a=i*n+j,b=i*n+(j+1)%n
      faces.push(a,b,b+n,a,b+n,a+n)
    }
    shape.setIndex(faces)
    shape.computeVertexNormals()
    const at=shape.getAttribute('position'),facing=shape.getAttribute('normal')
    // Place each row and column by the length of the material. Rows
    // may crowd together at a hem without stretching the light or weave.
    const measure=(count:number,step:(i:number)=>number)=>{
      const out=[0]
      for(let i=0;i<count;i++)out.push(out[i]+step(i))
      return out.map(x=>x/out[count])
    }
    const mean=(count:number,distance:(i:number)=>number)=>{
      let total=0
      for(let i=0;i<count;i++)total+=distance(i)
      return total/count
    }
    const gap=(i:number,j:number,k:number,l:number)=>Math.hypot(...rows[i][j%n].map((x,axis)=>x-rows[k][l%n][axis]))
    const v=measure(rows.length-1,i=>mean(n,j=>gap(i,j,i+1,j)))
    for(const [k,first] of cuts.entries()){
      const last=cuts[k+1]??cuts[0]+(open?n-1:n)
      const width=last-first,stride=width+1
      if(width<1)throw Error('Empty sheet in a curved lining')
      const u=measure(width,j=>mean(rows.length,i=>gap(i,first+j,i,first+j+1)))
      const positions:number[]=[],normals:number[]=[],tex:number[]=[],tool:number[]=[]
      const sheet=new BufferGeometry()
      const colors=new Map<Paint,number[]>()
      for(let i=0;i<rows.length;i++)for(let j=0;j<=width;j++){
        const src=i*n+(first+j)%n
        positions.push(at.getX(src),at.getY(src),at.getZ(src))
        normals.push(facing.getX(src),facing.getY(src),facing.getZ(src))
        tex.push(u[j],v[i])
        if(feed)tool.push(.1,feed[i])
        if(i===rows.length-1||j===width)continue
        const paint=typeof shade==='function'?shade(i,(first+j)%n):shade
        const a=i*stride+j
        if(!colors.has(paint))colors.set(paint,[])
        colors.get(paint)!.push(a,a+1,a+1+stride,a,a+1+stride,a+stride)
      }
      sheet.setAttribute('position',new Float32BufferAttribute(positions,3))
      sheet.setAttribute('normal',new Float32BufferAttribute(normals,3))
      sheet.setAttribute('uv',new Float32BufferAttribute(tex,2))
      if(feed)sheet.setAttribute('feed',new Float32BufferAttribute(tool,2))
      if(stitched)stitching(sheet,width,rows.length-1)
      if(!vertexLit)sheet.userData.chart=++this.sheets
      for(const [paint,indices] of colors){
        sheet.setIndex(indices)
        this.piece(sheet,identity,paint,f)
      }
      sheet.dispose()
    }
    shape.dispose()
  }
  strip(a:XYZ[],b:XYZ[],c:Paint,f:Finish='paint'){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.quad(a[i],a[j],b[j],b[i],c,f)
    }
  }
}
export function square(w:number,h:number,z:number,k=0):XYZ[]{
  return [[w-k,h,z],[-w+k,h,z],[-w,h-k,z],[-w,-h+k,z],[-w+k,-h,z],[w-k,-h,z],[w,-h+k,z],[w,h-k,z]]
}
// Insert evenly spaced points on each side of a ring. A finer lining
// then meets the original ring exactly, without a crack between chords.
export function subdivide(ring:XYZ[],count:number):XYZ[]{
  return ring.flatMap((a,i)=>{
    const b=ring[(i+1)%ring.length]
    return Array.from({length:count},(_,k):XYZ=>{
      const t=k/count
      return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
    })
  })
}
// A radial parameterization matches up the octagonal frames, circular seals
// and square wall outlines without any triangles across the open aperture.
/** Angles for a ring with straight sides, most of them round the corners. */
export const cornered=[0,1,2,3].flatMap(q=>[...Array.from({length:6},(_,i)=>-28+i*56/6),...Array.from({length:14},(_,i)=>28+i*34/14)]
  .map(a=>(a+90*q)*TAU/360))
export function outline(w:number,h:number,z:number,curve:number,segments=48,dx=0,dy=0):XYZ[]{
  const out:XYZ[]=[]
  for(let i=0;i<segments;i++){
    const x=Math.cos(i*TAU/segments),y=Math.sin(i*TAU/segments)
    const t=curve>=.999?1:1/Math.max(Math.abs(x),Math.abs(y),(Math.abs(x)+Math.abs(y))/(2-curve))
    out.push([dx+x*w*t,dy+y*h*t,z])
  }
  return out
}
