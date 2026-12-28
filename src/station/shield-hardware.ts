import {
  Box3,BufferAttribute,BufferGeometry,Color,DynamicDrawUsage,InstancedMesh,Matrix4,
  Mesh,MeshStandardMaterial,Quaternion,Vector2,Vector3,Vector4,type Object3D,
} from 'three'
import {pressureFittings} from './pressure-plates'
import {nodeFittings,type NodeSeat} from './node-fittings'
import {retainer} from './retainer'
import {updateInstances} from '../render/instances'

// Transform the shell UVs into the physical panels painted by plate-finish.
// Use the very same transforms in the fragment shader and on the CPU.
export const shields=new Map([
  ['USLab',{section:1,tile:new Vector4(.0073,.0095,12.678,10.148)}],
  ['JEM_PM',{section:2,tile:new Vector4(.00382,.03892,12.176,12.61)}],
  ['Airlock',{section:3,tile:new Vector4(.391,.406,13.664,10.042)}],
  ['Columbus',{section:4,tile:new Vector4(.008,.0003,12.053,12.013)}],
])
// Centre coordinates and radii in the nominal 1135 by 1364 mm tile.
const patterns=[
  [[478,623,19],[413,623,9],[0,518,7]],
  [[366,213,14],[334,213,11],[366,245,11],[398,213,11],[366,181,11],[479,585,10]],
  [[503,598,22],[461,598,12],[503,554,12],[413,477,16],[340,477,12],[413,411,12]],
].map(rows=>{
  const points:number[][]=[]
  for(const [x,y,r] of rows)for(const i of x?[-1,1]:[1])for(const j of [-1,1])
    points.push([.5+i*x/1135,.5+j*y/1364,r/1000])
  return points
})

// Keep the hex recess even when the washer is only a few pixels across.
function fastener(fine:boolean){
  const pos:number[]=[],idx:number[]=[],rgb:number[]=[]
  const n=fine?24:12,step=Math.PI*2/n
  function strip(r:number,z:number,end:number,h:number,color:number,socket=false){
    const base=pos.length/3,shade=new Color(color)
    for(let i=0;i<n;i++){
      const angle=step*i,x=Math.cos(angle),y=Math.sin(angle)
      const k=1/Math.max(Math.abs(x),.5*Math.abs(x)+.8660254*Math.abs(y))
      const b=end*(socket?k:1)
      pos.push(x*r,y*r,z,x*b,y*b,h)
      rgb.push(shade.r,shade.g,shade.b,shade.r,shade.g,shade.b)
      const s=base+i*2,t=base+((i+1)%n)*2
      idx.push(s,t,s+1,s+1,t,t+1)
    }
  }
  strip(1.084,-.102,1.084,.024,0x655f52)
  if(fine){
    strip(1.084,.024,1.009,.056,0x878479)
    strip(1.009,.056,.977,.114,0xb5b4ae)
    strip(.977,.114,.934,.136,0xdddcd4)
    strip(.934,.136,.742,.136,0xb5b2a7)
    strip(.742,.136,.681,.113,0x746d64)
    strip(.681,.113,.681,.208,0x998f7e)
    strip(.681,.208,.614,.273,0xcac9bf)
  }else{
    strip(1.084,.024,.934,.136,0xb1aea4)
    strip(.934,.136,.681,.136,0xaaa89e)
    strip(.681,.136,.614,.273,0xbcb7aa)
  }
  strip(.614,.273,.355,.289,0xd5d1c9,true)
  // Separate walls give crisp internal corners. Subdividing the flats
  // by the lathe resolution both softened them and left degenerate faces
  // at the floor of each recess.
  function wall(r:number,z:number,end:number,h:number,tint:number){
    const color=new Color(tint)
    for(let i=0;i<6;i++){
      const a=pos.length/3
      for(let j=0;j<2;j++){
        const angle=(i+j+.5)*Math.PI/3
        const x=Math.cos(angle)/.8660254,y=Math.sin(angle)/.8660254
        pos.push(x*r,y*r,z)
        rgb.push(color.r,color.g,color.b)
        if(!j||end){
          pos.push(x*end,y*end,h)
          rgb.push(color.r,color.g,color.b)
        }
      }
      idx.push(a,a+2,a+1)
      if(end)idx.push(a+1,a+2,a+3)
    }
  }
  wall(.355,.289,.302,.235,0x948d82)
  wall(.302,.235,.301,.072,0x55535a)
  wall(.301,.072,0,.072,0x201e1c)
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

interface Seat extends NodeSeat {batch?:InstancedMesh}
interface Family {near:InstancedMesh;far?:InstancedMesh}
interface Area {bounds:Box3;seats:Seat[];range:number;active:boolean}
const margin=.311
function positions(mesh:Mesh,section:number,tile:Vector4){
  const {index,attributes:{position,normal,uv}}=mesh.geometry
  const seats:Seat[]=[]
  if(!index||!uv)return seats
  const pattern=patterns[Math.min(section-1,2)]
  const a=new Vector3(),u=new Vector3(),v=new Vector3(),w=new Vector3(),n=new Vector3()
  const p=new Vector2(),b=new Vector2(),c=new Vector2()
  const turn=new Matrix4(),key=new Set<number>()
  const read=(i:number,q:Vector2)=>q.set((uv.getX(i)-tile.x)*tile.z,(uv.getY(i)-tile.y)*tile.w)
  const place=(i:number,q:Vector3)=>q.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
  for(let j=0;j<index.count;j+=3){
    const i=index.getX(j),s=index.getX(j+1),t=index.getX(j+2)
    read(i,p);read(s,b).sub(p);read(t,c).sub(p)
    const det=b.cross(c)
    if(Math.abs(det)<1e-7)continue
    place(i,a);place(s,u).sub(a);place(t,v).sub(a)
    w.copy(u)
    u.multiplyScalar(c.y).addScaledVector(v,-b.y).divideScalar(det)
    v.multiplyScalar(b.x).addScaledVector(w,-c.x).divideScalar(det)
    // Reject hatches, module ends and small fittings sharing this atlas.
    const width=u.length(),height=v.length()
    if(width<.9||width>1.58||height<.94||height>1.92||Math.abs(u.dot(v))>.136)continue
    n.crossVectors(v,u).normalize()
    if(n.dot(w.fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld))<.91)continue
    const x1=Math.floor(p.x+Math.min(0,b.x,c.x)),x2=Math.floor(p.x+Math.max(0,b.x,c.x))
    const y1=Math.floor(p.y+Math.min(0,b.y,c.y)),y2=Math.floor(p.y+Math.max(0,b.y,c.y))
    for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)for(const [fx,fy,r] of pattern){
      const sx=x+fx,sy=y+fy
      const dx=sx-p.x,dy=sy-p.y
      const ab=(dx*c.y-dy*c.x)/det,ac=(dy*b.x-dx*b.y)/det
      if(ab<-.000001||ac<-.000001||ab+ac>1.000001)continue
      const tx=sx/tile.z+tile.x,ty=sy/tile.w+tile.y
      if(section===1){
        if(tx>=.568)continue
        // The rectangular optical targets mask the corner sockets.
        if(y===9&&(x===2||x===3)&&((fy>.675&&fx<.396)||(x===3&&fx>.547&&fy>.08)))continue
      }
      if(section===2&&(ty>=.704||Math.hypot(tx-.5,ty-.16)<.078))continue
      if(section===3&&(tx<=.386||tx>=.766||ty<=.402||ty>=.611))continue
      if(section===4&&tx>=.376)continue
      const center=a.clone().addScaledVector(u,dx).addScaledVector(v,dy)
      const id=(Math.round(center.x*500)*32768+Math.round(center.y*500))*32768+Math.round(center.z*500)
      if(key.has(id))continue
      key.add(id)
      const frame=new Matrix4().makeBasis(u,v,n).setPosition(center)
      frame.scale(w.set(r/1.135,-r/1.364,r))
      frame.multiply(turn.makeRotationZ(Math.sin(id%547)*.48))
      seats.push({center,matrix:frame,range:Math.min(2.24,132*r)})
    }
  }
  return seats
}

// Tooling on the fixed truss is authored in station coordinates. It
// shares one socket profile and the same spatial index as the shields.
function socket(row:number[]):Seat{
  const [x,y,z,i,j,k,r]=row.map(q=>q*.0001)
  const center=new Vector3(x,y,z)
  const turn=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),new Vector3(i,j,k).normalize())
  const matrix=new Matrix4().compose(center,turn,new Vector3(r,r,r))
  return {center,matrix,range:Math.min(4.25,367*r),detail:r*118}
}

export class ShieldHardware {
  constructor(readonly material=new MeshStandardMaterial({name:'Shield sockets',vertexColors:true,roughness:.344,metalness:.75})){}
  private moving=new Map<Object3D,ShieldHardware>()
  private localEye=new Vector3()
  private areas:Area[]=[]
  private families=new Map<Seat['kind'],Family>()
  private last=new Vector3(Infinity,0,0)
  private scale=0
  install(root:Object3D,retainers=true){
    root.updateMatrixWorld(true)
    const cells=new Map<string,Area>()
    const counts=new Map<Seat['kind'],{all:number;far:number}>()
    root.traverse(node=>{
      const fittings:number[][]|undefined=node.userData.fittings
      if(fittings&&(node.userData.joint||node.userData.poiskSide)&&node.parent&&node.parent!==root){
        if(!this.moving.has(node.parent))this.moving.set(node.parent,new ShieldHardware(this.material))
        return
      }
      // A part with several finishes (Quest) carries one shared array
      // of sockets on the glTF group above the individual meshes.
      let seats:Seat[]
      if(fittings)seats=fittings.map(socket)
      else{
        if(!(node instanceof Mesh))return
        const map=shields.get(node.material.name)
        const unity=node.material.name==='Node 1'
        const port=node.material.name==='Node 2_3'&&retainers
        const plate=node.material.name==='PMM'||node.material.name==='JEM_PS'
        if(!map&&!unity&&!port&&!plate)return
        seats=plate?pressureFittings(node):map?positions(node,map.section,map.tile):
          nodeFittings(node,unity,patterns[0],node.material.map?.repeat.x)
      }
      for(const seat of seats){
        const key=seat.center.toArray().map(p=>Math.floor(p/2.5)).join('/')
        let cell=cells.get(key)
        if(!cell){
          cell={bounds:new Box3(),seats:[],range:0,active:false}
          cells.set(key,cell)
        }
        cell.seats.push(seat)
        cell.bounds.expandByPoint(seat.center)
        cell.range=Math.max(cell.range,seat.range+margin)
        if(!counts.has(seat.kind))counts.set(seat.kind,{all:0,far:0})
        const count=counts.get(seat.kind)!
        count.all++
        if(seat.detail)count.far++
      }
    })
    for(const [pivot,hardware] of this.moving)hardware.install(pivot)
    this.areas=[...cells.values()]
    const batch=(kind:Seat['kind'],capacity:number,fine:boolean)=>{
      const shape=kind?retainer(kind==='wire',fine):fastener(fine)
      const parts=new InstancedMesh(shape,this.material,capacity)
      parts.name=(kind??'socket')+(fine?' close':' distant')
      if(kind)parts.castShadow=true
      parts.instanceMatrix.setUsage(DynamicDrawUsage)
      parts.count=0
      parts.visible=false
      parts.receiveShadow=true
      root.add(parts)
      return parts
    }
    for(const [kind,{all,far}] of counts){
      this.families.set(kind,{near:batch(kind,all,true),far:far?batch(kind,far,false):undefined})
    }
  }
  update(eye:Vector3,scale=1){
    // A parked observer can still have a radiator swing past.
    for(const [pivot,hardware] of this.moving)hardware.update(pivot.worldToLocal(this.localEye.copy(eye)),scale)
    if(!this.families.size||eye.distanceToSquared(this.last)<.101**2&&Math.abs(scale-this.scale)<.018)return
    this.last.copy(eye)
    this.scale=scale
    const inverseArea=1/(scale*scale)
    let changed=false
    for(const cell of this.areas){
      if(!cell.active&&cell.bounds.distanceToPoint(eye)>cell.range*scale)continue
      cell.active=false
      for(const seat of cell.seats){
        const reach=seat.range+(seat.batch?margin:0)
        const distance=eye.distanceToSquared(seat.center)*inverseArea
        // The small fittings have a longer visible range relative to
        // their diameter. Allow a little hysteresis at both boundaries.
        const {near,far}=this.families.get(seat.kind)!
        const close=seat.detail?seat.detail+(seat.batch===near ? .17 : 0):Infinity
        const batch=distance>=reach*reach?undefined:distance<close*close?near:far
        if(batch!==seat.batch){seat.batch=batch;changed=true}
        if(batch)cell.active=true
      }
    }
    if(!changed)return
    for(const {near,far} of this.families.values()){
      near.count=0
      if(far)far.count=0
    }
    for(const cell of this.areas)if(cell.active){
      for(const {batch,matrix} of cell.seats)if(batch)batch.setMatrixAt(batch.count++,matrix)
    }
    for(const {near,far} of this.families.values()){
      updateInstances(near)
      if(far)updateInstances(far)
    }
  }
}
