import {DataTexture,Group,LinearFilter,MathUtils,Mesh,Vector3,Vector4,type Object3D,type SpotLight,type Vector2} from 'three'
import type {Hull} from '../flight/collision'
import type {ArrayDrive} from '../station/arrays'
import type {Canadarm} from '../station/canadarm'
import {shutterIndices,type Shutters} from '../station/cupola'
import type {RoomId} from '../station/layout'
import type {Radiators} from '../station/thermal'
import {receivesSun,stationWindows} from '../station/window-layout'
import {discAxes,type ApparentDisc} from './solar'
import {sunMaskLayer,type SunMask} from './sun-mask'
import {outerRayBias,windowBlockers,windowCut} from './window-clip'

const side=128
const half=side/2
interface Hardware {
  arrays:Pick<ArrayDrive,'shadowTravel'>
  radiators:Pick<Radiators,'angles'>
  arm:Pick<Canadarm,'feet'|'swivel'>
}
// Four symmetric points match the second moments of the sunlit
// disc. Interleave four more at a shadow edge. Offset their origins
// around the texel with a quarter turn.
const pattern=Array.from({length:8},(_,i)=>{
  const a=(i+(i<4?.25:.75))*Math.PI/2
  return {x:Math.cos(a),y:Math.sin(a),dir:new Vector3(),u:0,v:0}
})
const up=new Vector3(),across=new Vector3()
const horizontal=new Vector3(),vertical=new Vector3(),base=new Vector3(),point=new Vector3(),start=new Vector3()

// The Sun mask already intersects both ends of the bore in the shadow
// camera's plane. Find the span of each convex opening on a scanline.
function span(outline:Vector2[],y:number,pitch:number){
  let left=Infinity,right=-Infinity
  for(let j=0,i=outline.length-1;j<outline.length;i=j++){
    const a=outline[i],b=outline[j]
    if((a.y>y)===(b.y>y))continue
    const x=a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)
    left=Math.min(left,x)
    right=Math.max(right,x)
  }
  return [half+left/pitch,half+right/pitch]
}

// Only a few dozen texels of the spot cover a window. Trace the fixed
// structure and articulated arrays there, then project that transmission
// with the light. The existing high-resolution shadow pass still handles
// the shutters, frame, crew and hardware on the cabin side.
export class WindowShadows {
  readonly transmission=new Float32Array(7).fill(1)
  private pixels=new Uint8Array(side*side*4).fill(255)
  readonly map=new DataTexture(this.pixels,side,side)
  id?:RoomId
  revision=0
  private direction=new Vector3()
  private travel=0
  private gamma={P1:0,S1:0}
  private feet=new Vector3()
  private swivel=0
  private covers:Hull['surfaces']=[]
  readonly kiboLids=new Group()
  private kiboCasters=new Map<Mesh,Mesh>()
  private openings=shutterIndices.map(()=>({
    area:0,count:0,rays:[] as Vector4[],
  }))
  get includesLids(){return this.covers.length>0}
  constructor(private station:Object3D,private hull:Hull,private hardware?:Hardware){
    this.map.minFilter=this.map.magFilter=LinearFilter
    this.map.needsUpdate=true
  }
  // The arrays and radiators can slew faster than the Sun, and the arm
  // can be piloted outside while the orbit is paused. Allow roughly a
  // tenth of the solar diameter before refreshing a distant silhouette.
  get moved(){
    if(!this.id||!this.hardware)return false
    const {arm,arrays,radiators}=this.hardware
    return arrays.shadowTravel-this.travel>.001||
      Math.abs(radiators.angles.P1-this.gamma.P1)>.001||Math.abs(radiators.angles.S1-this.gamma.S1)>.001||
      this.feet.distanceToSquared(arm.feet)>.012**2||Math.abs(this.swivel-arm.swivel)>.02
  }
  update(id:RoomId,mask:SunMask,beam:SpotLight,sun:ApparentDisc,exit=-1){
    this.revision++
    this.transmission.fill(1)
    this.covers.length=0
    this.kiboLids.visible=false
    if(!receivesSun(id)||!mask.apertures.length){
      if(this.id){
        this.pixels.fill(255)
        this.map.needsUpdate=true
        this.id=undefined
      }
      return
    }
    this.id=id
    if(this.hardware){
      const {arm,arrays,radiators}=this.hardware
      this.travel=arrays.shadowTravel
      Object.assign(this.gamma,radiators.angles)
      this.feet.copy(arm.feet)
      this.swivel=arm.swivel
    }
    this.pixels.fill(255)
    this.map.needsUpdate=true
    this.station.updateMatrixWorld(true)
    this.hull.update()
    if(id==='cupola'||id==='kibo'){
      for(const part of this.hull.surfaces){
        const {shutterCover,worksite,jemPane}=part.mesh.userData
        if(!shutterCover)continue
        if(id==='kibo'?jemPane!==undefined:!worksite)this.covers.push(part)
      }
      for(const port of this.openings)port.count=port.area=0
    }
    const {direction}=sun
    this.direction.copy(direction)
    const panes=stationWindows(id)
    const cut=windowCut(id)[0],near=cut?outerRayBias:undefined
    const pitch=2*mask.position.distanceTo(beam.position)*Math.tan(beam.angle)/side
    across.set(1,0,0).applyQuaternion(mask.quaternion)
    up.set(0,1,0).applyQuaternion(mask.quaternion)
    beam.shadow.camera.up.copy(up)
    discAxes(direction,horizontal,vertical)
    for(const s of pattern){
      s.dir.copy(direction).addScaledVector(horizontal,.677*s.x*sun.radiusX).addScaledVector(vertical,.677*s.y*sun.radiusY).normalize()
      start.copy(horizontal).multiplyScalar(-s.y).addScaledVector(vertical,s.x).multiplyScalar(.408)
      s.u=start.dot(across)
      s.v=start.dot(up)
    }
    base.subVectors(mask.position,beam.position)
    across.multiplyScalar(pitch)
    up.multiplyScalar(pitch)
    for(const {pane,outline} of mask.apertures){
      const {center,outward:n}=panes[pane]
      if(direction.dot(n)<=.001)continue
      const offset=cut?Math.max(0,-cut.distanceToPoint(center)):0
      const gap=point.subVectors(beam.position,center).dot(n)
      // The cabin shadow camera follows the plug in real time. Baking
      // the moving outer cap into this stationary map at first lift
      // would leave its silhouette across the opening until the Sun moves.
      const moving=id==='poisk'&&exit===pane
      const candidates=windowBlockers(this.hull,id,center,direction,1.27)
        .filter(({mesh})=>!mesh.userData.shutterCover&&!(moving&&mesh.userData.poiskSide===(pane?1:-1)))
      const port=this.includesLids?this.openings[pane]:undefined
      if(!candidates.length&&!port)continue
      // At grazing incidence a few texels cover the whole bore.
      // Double the lid samples there to keep a moving edge smooth.
      const lidSamples=direction.dot(n)<.58?4:2
      let low=Infinity,high=-Infinity
      for(const p of outline){
        low=Math.min(low,p.y)
        high=Math.max(high,p.y)
      }
      let clear=0,area=0
      const bottom=half+low/pitch,top=half+high/pitch
      // Pad the rim for bilinear filtering, but distribute the samples
      // only across the part of a texel actually inside the opening.
      for(let y=Math.max(0,Math.floor(bottom-.6));y<Math.min(side,Math.ceil(top+.6));y++){
        const ya=MathUtils.clamp(y,bottom,top),yb=MathUtils.clamp(y+1,bottom,top),dy=yb-ya
        const v=MathUtils.clamp(((ya+yb)*.5-half)*pitch,low+1e-8,high-1e-8)
        const [left,right]=span(outline,v,pitch)
        for(let x=Math.max(0,Math.floor(left-.6));x<Math.min(side,Math.ceil(right+.6));x++){
          const xa=MathUtils.clamp(x,left,right),xb=MathUtils.clamp(x+1,left,right),dx=xb-xa
          point.copy(base).addScaledVector(across,(xa+xb)*.5-half).addScaledVector(up,(ya+yb)*.5-half)
          let light=0,samples=4
          const coverage=dy*dx
          // Invert the spot projection onto the sloping pane. From
          // there, follow the solar disc in parallel across the hull cut.
          for(let j=0;j<samples;j++){
            const s=pattern[j]
            start.copy(point).addScaledVector(across,s.u*dx).addScaledVector(up,s.v*dy)
            start.multiplyScalar(-gap/start.dot(n)).add(beam.position).addScaledVector(s.dir,offset/s.dir.dot(n))
            if(!this.hull.blocksLight(start,s.dir,candidates,near))light++
            if(j===3&&light>0&&light<4)samples=pattern.length
          }
          const intensity=light/samples
          if(port&&coverage>0&&light){
            for(let j=0;j<lidSamples;j++){
              const ray=port.rays[port.count]??=new Vector4()
              port.count++
              const sx=(j&1)?.25:-.25
              const sy=lidSamples===4?((j&2)?.25:-.25):sx
              start.copy(point).addScaledVector(across,sx*dx).addScaledVector(up,sy*dy)
              start.multiplyScalar(-gap/start.dot(n)).add(beam.position)
              ray.set(start.x,start.y,start.z,coverage*intensity/lidSamples)
            }
          }
          const i=(y*side+x)*4
          this.pixels[i]=this.pixels[i+1]=this.pixels[i+2]=Math.round(255*intensity)
          area+=coverage
          clear+=coverage*intensity
        }
      }
      if(area>0)this.transmission[pane]=clear/area
      if(port)port.area=area
    }
  }
  // The shadow map resolves the moving lids directly. For the first
  // bounce, test just the rays that made it past the station against
  // the lids. A lid can shade a neighbouring pane even when fully open.
  shutters({lids,open}:Shutters,recast:boolean){
    if(!this.includesLids)return
    if(!recast){
      lids.updateWorldMatrix(true,true)
      this.hull.update()
    }
    this.shade(open)
  }
  // The exterior has its own depth buffer. Place just Kibo's two
  // solid lids into the cabin shadow camera, using the same posed meshes
  // as the first-bounce rays. The window frames stay in the fixed map.
  kibo(open:readonly number[],recast:boolean){
    if(!this.includesLids)return
    if(!recast)this.hull.update()
    for(const {mesh} of this.covers){
      let clone=this.kiboCasters.get(mesh)
      if(!clone){
        clone=new Mesh(mesh.geometry,mesh.material)
        clone.layers.set(sunMaskLayer)
        clone.matrixAutoUpdate=false
        clone.castShadow=true
        this.kiboLids.add(clone)
        this.kiboCasters.set(mesh,clone)
      }
      clone.matrix.copy(mesh.matrixWorld)
      clone.matrixWorldNeedsUpdate=true
    }
    this.shade(open)
  }
  private shade(open:readonly number[]){
    for(let i=0;i<open.length;i++){
      const {rays,count,area}=this.openings[i]
      let clear=0
      if(open[i]>.0001)for(let j=0;j<count;j++){
        const r=rays[j]
        if(!this.hull.blocksLight(start.set(r.x,r.y,r.z),this.direction,this.covers))clear+=r.w
      }
      this.transmission[i]=area>0?clear/area:0
    }
  }
}
