import {Frustum,Matrix4,Sphere,Vector3,Vector4,type Camera} from 'three'
import {DoorViews,hatchRadius,padding} from './door-view'
import {stationWindows,windowsOf,type Aperture} from './window-layout'
import {deckWindows,modules,poiskPorts,transitAt,tunnelOwner,type Room, type RoomId} from './layout'

interface Bounds {left:number;right:number;bottom:number;top:number}
type WindowRoom='cupola'|'poisk'|'kibo'|'destiny'|'zvezda'|'nauka'
const full:Bounds={left:-1.02,right:1.02,bottom:-1.02,top:1.02}
const ports=stationWindows('kibo').map(p=>({...p,mouth:p.center.clone().addScaledVector(p.outward,-p.depth)}))
const deckOpening=.44
const poiskBore=.505
const poiskPanes=stationWindows('poisk')
const decks=(['destiny','zvezda','nauka'] as const).map(id=>{
  const room=modules[id],deck=deckWindows[id]!,height=deck.height??room.radius
  return {id,normal:room.up,radius:deck.radius,depth:deck.depth,mouth:room.world(0,-height,deck.offset),
    glass:room.world(0,-height-deck.depth,deck.offset)}
})
// A sphere spanning both Kibo bores, or the mouth of a deck window.
const portsByRoom:Partial<Record<WindowRoom,Sphere>>={
  kibo:new Sphere(ports[0].mouth.clone().lerp(ports[1].center,.5),
    Math.hypot((ports[0].mouth.distanceTo(ports[1].mouth)+ports[0].height)*.5,ports[0].depth*.5)+.05)
}
for(const {id,mouth} of decks)portsByRoom[id]=new Sphere(mouth,deckOpening+.05)
// Bound the actual inner glass, including the reflective area inside
// each deep bore. The dome axis is vertical, so the projected world-up
// in through() is parallel to each side window's height.
const dome=windowsOf('cupola').map(p=>({
  center:p.center.addScaledVector(p.outward,-p.depth).applyMatrix4(modules.cupola.transform),
  normal:p.outward.applyQuaternion(modules.cupola.rotation),
  halfWidth:Math.max(p.top,p.bottom)*.5,halfHeight:p.height*.5,
}))
const side=new Vector3(),up=new Vector3(),toEye=new Vector3()

// At grazing angles the two projected rectangles can overlap even
// when no ray clears both circular rims. Use the same allowance for
// the pressure rings as through() and leave an eye inside the bore alone.
function blocked(eye:Vector3,{center,outward,depth,height}:Aperture){
  const offset=toEye.subVectors(eye,center),d=-offset.dot(outward)
  if(d<=depth)return false
  const limit=(height*.5+padding)*(2*d-depth)
  return (offset.lengthSq()-d*d)*depth*depth>limit*limit
}
// A plane clips a convex polygon into at most one extra vertex.
// Two buffers allow every hatch to reuse the same scratch space.
const polygon=()=>Array.from({length:10},()=>new Vector4())
const one=polygon(),two=polygon()
function clip(src:Vector4[],dst:Vector4[],count:number,ax:number,ay:number,aw:number,offset=0){
  if(!count)return 0
  let out=0,a=src[count-1],fa=a.x*ax+a.y*ay+a.w*aw-offset
  for(let i=0;i<count;i++){
    const b=src[i],fb=b.x*ax+b.y*ay+b.w*aw-offset
    if((fa<0)!==(fb<0))dst[out++].lerpVectors(a,b,fa/(fa-fb))
    if(fb>=0)dst[out++].copy(b)
    a=b
    fa=fb
  }
  return out
}

// Successive hatches must overlap on the screen. Clip before dividing
// by depth so that a door crossing the eye plane cannot accidentally
// admit the entire corridor when looking sideways at a rack.
export class Sightlines {
  private doors=new DoorViews()
  private eye=new Vector3()
  private projection=new Matrix4()
  private lens=new Frustum()
  private crop=new Matrix4()
  private region=new Frustum()
  private partial=false
  private tick=0
  private hatches=new Map<RoomId,{frame:number;volume:Frustum;rect:Vector4;region:Frustum}>()
  // A section behind a hatch can only appear within the near rim of
  // the opening. Leave extra room for pressure seals and raised hardware.
  private restrict(id:RoomId,b:Bounds){
    const left=Math.max(-1,b.left-.09),right=Math.min(1,b.right+.09)
    const top=Math.min(1,b.top+.09),bottom=Math.max(-1,b.bottom-.09)
    const width=right-left,height=top-bottom
    if(width>=2&&height>=2)return
    let entry=this.hatches.get(id)
    if(!entry){
      entry={frame:0,volume:new Frustum(),rect:new Vector4(),region:new Frustum()}
      this.hatches.set(id,entry)
    }
    entry.frame=this.tick
    entry.rect.set(left,bottom,right,top)
    this.narrow(entry.volume,left,bottom,right,top)
  }
  // A small scissor limits the pixel work of a moving crew member.
  // Use the same region to skip rack vertices outside the repair area.
  scissor(rect:Vector4,w:number,h:number){
    this.partial=true
    const x0=2*(rect.x-2)/w-1,y0=2*(rect.y-2)/h-1
    const x1=2*(rect.x+rect.z+2)/w-1,y1=2*(rect.y+rect.w+2)/h-1
    this.narrow(this.region,x0,y0,x1,y1)
    // A partial update can cover an entire wall. Rooms beyond that wall
    // still only contribute pixels inside the hatch.
    for(const {frame,rect:b,region} of this.hatches.values()){
      if(frame!==this.tick)continue
      const l=Math.max(x0,b.x),r=Math.min(x1,b.z),bottom=Math.max(y0,b.y),top=Math.min(y1,b.w)
      if(r>l&&top>bottom)this.narrow(region,l,bottom,r,top)
      else region.planes[0].constant=-Infinity
    }
  }
  private narrow(volume:Frustum,left:number,bottom:number,right:number,top:number){
    const width=right-left,height=top-bottom
    this.crop.set(2/width,0,0,-(left+right)/width,
      0,2/height,0,-(top+bottom)/height,0,0,1,0,0,0,0,1)
    volume.setFromProjectionMatrix(this.crop.multiply(this.projection),undefined,this.reversed)
  }
  // Three also culls sections from the Sun, visor and window cameras.
  // Only restrict the main view that produced the hatch rectangles.
  section(id:RoomId,view:Frustum){
    const entry=this.hatches.get(id)
    const clip=entry?.frame===this.tick?(this.partial?entry.region:entry.volume):
      this.partial?this.region:undefined
    if(!clip&&(!this.doors.needed(id)||!this.visible.has(id)))return view
    for(let i=0;i<6;i++)if(!this.lens.planes[i].equals(view.planes[i]))return view
    return this.doors.view(id,this.eye,clip??view)
  }
  private through(bounds:Bounds,center:Vector3,normal:Vector3,halfWidth:number,halfHeight=halfWidth){
    if(Math.abs(normal.y)<.95)up.set(0,1,0)
    else up.set(0,0,1)
    side.crossVectors(up,normal).normalize()
    up.crossVectors(normal,side)
    const r=halfWidth+padding,h=halfHeight+padding
    for(let i=0;i<4;i++){
      const s=i===1||i===2?r:-r,t=i<2?-h:h
      one[i].set(center.x+side.x*s+up.x*t,center.y+side.y*s+up.y*t,center.z+side.z*s+up.z*t,1)
        .applyMatrix4(this.projection)
    }
    let n=clip(one,two,4,0,0,1,.0001)
    n=clip(two,one,n,1,0,.01-bounds.left)
    n=clip(one,two,n,-1,0,bounds.right+.01)
    n=clip(two,one,n,0,1,.01-bounds.bottom)
    n=clip(one,two,n,0,-1,bounds.top+.01)
    if(!n)return null
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
    for(let i=0;i<n;i++){
      const point=two[i],x=point.x/point.w,y=point.y/point.w
      left=Math.min(left,x);right=Math.max(right,x)
      top=Math.max(top,y);bottom=Math.min(bottom,y)
    }
    left=Math.max(left-.01,bounds.left)
    right=Math.min(right+.01,bounds.right)
    top=Math.min(top+.01,bounds.top)
    bottom=Math.max(bottom-.01,bounds.bottom)
    return left<right&&bottom<top?{left,right,bottom,top}:null
  }
  readonly visible=new Set<RoomId>()
  private areas=new Map<RoomId,Bounds>()
  private aperture?:Bounds & {id:WindowRoom;mixed?:boolean}
  private walk(room:Room,previous:Room|undefined,area:Bounds,entrance?:Bounds){
    this.visible.add(room.id)
    this.areas.set(room.id,area)
    for(const opening of room.openings){
      const {destination,connection,center,normal}=opening
      if(destination===previous)continue
      const a=this.through(area,center,normal,hatchRadius(connection,center))
      if(!a)continue
      // Show the near cuff even if the far bulkhead is out of frame.
      const owner=tunnelOwner(connection)
      this.visible.add(owner.id)
      const far=connection.from===room?connection.b:connection.a
      const b=this.through(a,far,normal,hatchRadius(connection,far))
      // Hardware on a second hatch may protrude ahead of the plane
      // used for visibility. Restrict all following rooms to the first
      // opening, including the near sleeve of its owner.
      const aperture=entrance??(owner===destination?a:b)
      if(aperture&&(b||owner===destination))this.restrict(destination.id,aperture)
      if(b)this.walk(destination,room,b,aperture??undefined)
    }
  }
  private reversed=false
  private begin(room:Room,camera:Camera){
    this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.tick++
    this.eye.setFromMatrixPosition(camera.matrixWorld)
    this.doors.set(room,this.eye)
    this.partial=false
    this.reversed=camera.reversedDepth
    this.lens.setFromProjectionMatrix(this.projection,camera.coordinateSystem,this.reversed)
    this.visible.clear()
    this.areas.clear()
    this.aperture=undefined
  }
  // Outside the open airlock the entire cabin is seen through one
  // pressure ring. Reuse through-hatch culling without admitting Zvezda.
  fromPoisk(camera:Camera,side:number){
    this.begin(modules.poisk,camera)
    const {normal,center}=poiskPorts[side>0?1:0]
    if(toEye.subVectors(this.eye,center).dot(normal)<=0)return false
    const area=this.through(full,center,normal,poiskBore)
    if(!area)return false
    this.visible.add('poisk')
    this.restrict('poisk',area)
    return true
  }
  update(room:Room,camera:Camera,releasedPane=-1){
    this.begin(room,camera)
    const tube=transitAt(this.eye)
    if(tube){
      this.walk(tube.from,tube.to,full)
      this.walk(tube.to,tube.from,full)
    }else this.walk(room,undefined,full)
    const cap=this.areas.get('cupola')
    if(cap)for(const port of dome)this.include('cupola',this.through(cap,port.center,port.normal,port.halfWidth,port.halfHeight))
    const airlock=this.areas.get('poisk')
    // A cabin frame can be drawn while a plug is off its seat. The
    // exterior must fill the whole pressure ring, including the crescent
    // uncovered before the pane has swung clear.
    if(airlock)for(let i=0;i<poiskPorts.length;i++){
      const p=poiskPorts[i]
      if(i!==releasedPane&&blocked(this.eye,poiskPanes[i]))continue
      this.include('poisk',this.through(airlock,p.center,p.normal,i===releasedPane?poiskBore:.212))
    }
    const lab=this.areas.get('kibo')
    if(lab)for(const p of ports){
      if(blocked(this.eye,p))continue
      const radius=p.height*.5
      const near=toEye.subVectors(p.mouth,this.eye).dot(p.outward)>.025
        ?this.through(lab,p.mouth,p.outward,radius):lab
      if(near)this.include('kibo',this.through(near,p.center,p.outward,radius))
    }
    for(const {id,normal,mouth,glass,radius,depth} of decks){
      const area=this.areas.get(id)
      if(!area)continue
      // At an oblique angle the screen rectangles can overlap even
      // when the well hides the pane. Project the glass onto the mouth
      // from the eye, keeping the same clearance as through() on both.
      const eye=toEye.subVectors(this.eye,mouth),height=eye.dot(normal)
      if(height>padding){
        const {across,axis}=modules[id]
        const lateral=Math.max(Math.abs(eye.dot(across)),Math.abs(eye.dot(axis)))
        if(lateral*depth>(deckOpening+padding)*(height+depth)+(radius+padding)*height)continue
      }
      const near=this.through(area,mouth,normal,deckOpening)
      if(near)this.include(id,this.through(near,glass,normal,radius))
    }
    return this.visible
  }
  // Keep the existing hull cut priority, but include every visible aperture
  // in the scissor. Never extend the parent room's bounds in place.
  private include(id:WindowRoom,b?:Bounds|null){
    if(!b)return
    const a=this.aperture
    if(!a){this.aperture={id,...b};return}
    if(a.id!==id)a.mixed=true
    a.left=Math.min(a.left,b.left)
    a.right=Math.max(a.right,b.right)
    a.bottom=Math.min(a.bottom,b.bottom)
    a.top=Math.max(a.top,b.top)
  }
  get window(){return this.aperture?.id}
  get singlePort(){
    const a=this.aperture
    return a&&!a.mixed?portsByRoom[a.id]:undefined
  }
  get windowFraction(){
    const a=this.aperture
    return a?Math.min(1,(a.right-a.left)*(a.top-a.bottom)*.25):0
  }
  // WebGLRenderer scales logical pixels by the current (fractional) DPR.
  // Round outwards and leave a margin for antialiased edges and derivatives.
  windowRect(width:number,height:number,rect:Vector4){
    const a=this.aperture
    if(!a||width<=0||height<=0)return 0
    const x=Math.max(0,Math.floor((1+a.left)*width*.5)-3)
    const y=Math.max(0,Math.floor((1+a.bottom)*height*.5)-3)
    const w=Math.min(width,Math.ceil((1+a.right)*width*.5)+3)-x
    const h=Math.min(height,Math.ceil((1+a.top)*height*.5)+3)-y
    if(w<=0||h<=0)return 0
    rect.set(x,y,w,h)
    return w*h/(width*height)
  }
}
