import {Vector2,type Camera,type WebGLRenderer} from 'three'

// On some drivers changing the canvas dimensions drains every in-flight
// frame. Resize the viewport inside an existing buffer during automatic
// resolution changes. A manual setting still uses the exact buffer size.
const active=new WeakMap<WebGLRenderer,DisplaySize>()
export function screenSize(renderer:WebGLRenderer,target:Vector2){
  const view=active.get(renderer)
  return view?target.copy(view.size):renderer.getDrawingBufferSize(target)
}
export function screenHeight(renderer:WebGLRenderer){
  return active.get(renderer)?.size.y??renderer.domElement.height
}
export function screenRatio(renderer:WebGLRenderer){
  return active.get(renderer)?.scale??renderer.getPixelRatio()
}

// Metres per pixel one metre from a perspective lens, or throughout
// an orthographic view. Three inverts the vertical field of cube faces.
// This flips the picture, but a texel still covers a positive area.
const size=new Vector2()
export function pixelScale(renderer:WebGLRenderer,camera:Camera){
  // Each shadow view occupies one tile. The second row is an older cast,
  // so it adds no resolution to the current camera.
  const target=renderer.getRenderTarget()
  const height=target?.viewport?.w??target?.height??screenSize(renderer,size).y
  return 2/(height*Math.abs(camera.projectionMatrix.elements[5]))
}

// The original close-up ranges were tuned for a 1,110-pixel high
// spacewalk view at 73 degrees (750 px focal length). Keep that minimum
// and extend them as details grow on screen. Use the allocated height
// so an adaptive-resolution step cannot swap hardware mid-pan.
export function fittingScale(renderer:WebGLRenderer,camera:Camera){
  const focal=.5*renderer.domElement.height*Math.abs(camera.projectionMatrix.elements[5])
  return Math.min(4,Math.max(1,focal/750))
}

export class DisplaySize {
  scale=1
  readonly size=new Vector2()
  private width=0
  private height=0
  private allocation=0
  resize(renderer:WebGLRenderer,width:number,height:number,scale:number,limit=scale){
    const canvas=renderer.domElement
    this.scale=scale
    const ratio=Math.max(scale,limit,1/width,1/height)
    if(width!==this.width||height!==this.height||ratio!==this.allocation){
      renderer.setDrawingBufferSize(width,height,ratio)
      this.width=width
      this.height=height
      this.allocation=ratio
    }
    const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale))
    this.size.set(w,h)
    renderer.setViewport(0,0,w/ratio,h/ratio)
    if(w===canvas.width&&h===canvas.height){
      active.delete(renderer)
      canvas.style.transform=canvas.style.transformOrigin=''
    }else{
      active.set(renderer,this)
      // WebGL starts in the lower left. Keep the compositor's linear
      // filter inside the last texel at the right and top edges.
      // Controls still use the same client coordinates.
      canvas.style.transformOrigin='left bottom'
      canvas.style.transform='scale('+canvas.width/(w-.5)+','+canvas.height/(h-.5)+')'
    }
  }
  photo(source:HTMLCanvasElement){
    const {x:w,y:h}=this.size
    if(w===source.width&&h===source.height)return source
    const crop=document.createElement('canvas')
    crop.width=w
    crop.height=h
    const context=crop.getContext('2d')
    if(!context)return
    context.drawImage(source,0,source.height-h,w,h,0,0,w,h)
    return crop
  }
}
