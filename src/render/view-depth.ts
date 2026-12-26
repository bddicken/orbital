import {FloatType,UnsignedIntType,type PerspectiveCamera,type WebGLRenderer} from 'three'

// A conventional depth buffer spends almost all of its values on the first
// few centimetres in front of the lens. With the near plane at 46 mm, two
// sheets of insulation 2 mm apart shared one value from about 40 m, and
// the blankets, truss skins and arm markings flickered as the view moved.
//
// Reverse the range for the main view: 1 at the near plane, 0 at the far
// plane. The floating-point values then crowd toward zero exactly where
// the projection runs out of them, and the steps stay well below a tenth
// of a millimetre over the length of the station.
//
// Three can reverse every camera it draws, including shadow maps, mirrors
// and instrument screens. Those have their own ranges, comparisons and
// biases, tuned to close subjects. Leave them alone and change over only
// while the visitor's own lens or its pipeline warm-up is drawing.
export class ViewDepth {
  static reverse(camera:PerspectiveCamera){
    // Projection, culling and sorting read this flag from the camera.
    ;(camera as unknown as {_reversedDepth:boolean})._reversedDepth=true
    camera.updateProjectionMatrix()
  }
  readonly reversed:boolean
  private on=false
  private offset:[number,number]=[0,0]
  constructor(private renderer:WebGLRenderer,private camera:PerspectiveCamera){
    const gl=renderer.getContext() as WebGL2RenderingContext
    this.reversed=!!gl.getExtension('EXT_clip_control')
    if(!this.reversed)return
    ViewDepth.reverse(camera)
    const offset=gl.polygonOffset.bind(gl)
    gl.polygonOffset=(factor,units)=>{
      this.offset=[factor,units]
      offset(this.on?-factor:factor,this.on?-units:units)
    }
    const render=renderer.render
    renderer.render=(scene,lens)=>{
      const before=this.on
      this.use(lens.reversedDepth)
      try{render.call(renderer,scene,lens)}
      finally{this.use(before)}
    }
    this.install()
    // Three has built a new state tracker by the time this runs.
    renderer.domElement.addEventListener('webglcontextrestored',()=>this.install())
  }
  private install(){
    this.on=false
    const {state,shadowMap}=this.renderer
    // Three reads this to choose shader variants and shadow comparisons.
    // Both stay those of the ordinary range.
    state.buffers.depth.getReversed=()=>false
    // The Sun's map is drawn from within the main view.
    const cast=shadowMap.render
    shadowMap.render=(...args)=>{
      const before=this.on
      this.use(false)
      try{cast.apply(shadowMap,args)}
      finally{this.use(before)}
    }
  }
  private use(on:boolean){
    if(!this.reversed||on===this.on)return
    this.on=on
    this.renderer.state.buffers.depth.setReversed(on)
    // Three only sends an offset that differs from the last one.
    this.renderer.getContext().polygonOffset(...this.offset)
  }
  /** Clear a target that the main view is about to draw into. */
  clear(run:()=>void){
    const before=this.on
    this.use(true)
    try{run()}
    finally{this.use(before)}
  }
  /** Depth values with enough room at the far end of a reversed range. */
  get type(){return this.reversed?FloatType:UnsignedIntType}
  /** The near and far planes as `(near*far)/(far*(1-d)+near*d)` reads
   * them. Exchanged, the same expression decodes a reversed depth. */
  get planes():[number,number]{
    const {near,far}=this.camera
    return this.reversed?[far,near]:[near,far]
  }
}
