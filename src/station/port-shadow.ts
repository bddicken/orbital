import {Vector3,type DirectionalLight,type Sphere} from 'three'

// Keep the usual shadow projection, texel grid and phase. Only narrow
// the list of casters when all visible rays pass through one small port.
export class PortShadow {
  port?:Sphere
  private eye=new Vector3()
  private direction=new Vector3()
  private forward=new Vector3()
  private side=new Vector3()
  private clipped?:Sphere
  private left=new Vector3()
  private right=new Vector3()
  private fullUntil=-Infinity

  constructor(private sun:DirectionalLight){
    const shadow=sun.shadow
    const update=shadow.updateMatrices.bind(shadow)
    shadow.updateMatrices=light=>{
      update(light)
      this.clipped=undefined
      const port=this.port
      if(!port)return
      // In the shadow camera every caster and receiver on the same
      // light ray coincide. Bound the port in this plane from the eye.
      const beam=this.direction.setFromMatrixColumn(shadow.camera.matrixWorld,2)
      const axis=this.forward.subVectors(port.center,this.eye).projectOnPlane(beam)
      const distance=axis.length()
      if(distance<port.radius+.65)return
      axis.normalize()
      const cosine=(port.radius+.6)/distance
      const side=this.side.crossVectors(beam,axis).multiplyScalar(Math.sqrt(1-cosine*cosine))
      this.left.copy(axis).multiplyScalar(cosine).add(side)
      this.right.copy(axis).multiplyScalar(cosine).sub(side)
      // The eye has 60 cm of play. Allow another 75 cm for receiver
      // bias and filtering. Three restores all planes at the next update.
      const planes=shadow.getFrustum().planes,r=port.radius+.75
      planes[0].set(this.left,r-this.left.dot(port.center))
      planes[1].set(this.right,r-this.right.dot(port.center))
      // A large bounding sphere can straddle both sides of the
      // wedge while sitting entirely behind its tip.
      planes[2].set(axis,r-axis.dot(port.center))
      this.clipped=port
    }
  }

  get complete(){return !this.clipped&&!this.port}

  view(eye:Vector3,now:number){
    const port=this.clipped
    if(port){
      // For every point G on the glass, n·(G-eye) must be nonnegative
      // for both boundaries. Then all points beyond G stay in the wedge.
      const toPort=this.forward.subVectors(port.center,eye)
      if(this.port!==port||this.left.dot(toPort)<port.radius||this.right.dot(toPort)<port.radius){
        this.sun.shadow.needsUpdate=true
        // Keep a full map available for interleaved instrument views.
        this.fullUntil=now+1800
      }
    }
    if(now<this.fullUntil)this.port=undefined
    this.eye.copy(eye)
  }
}
