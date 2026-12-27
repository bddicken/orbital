import {
  HalfFloatType,Mesh,NearestFilter,OrthographicCamera,PlaneGeometry,RedFormat,Scene,ShaderChunk,ShaderMaterial,Vector3,WebGLRenderTarget,
  type DirectionalLight,type Texture,type WebGLRenderer,
} from 'three'
import {ShaderVariant} from './shader-variant'
import type {ApparentDisc} from './solar'

// Mean angular radius of the Sun from Earth orbit, in radians.
export const solarRadius=.004654
const size=2048

// The node modules already read sixteen textures, the most WebGL allows.
// Karis's fit to the same split-sum table frees one for the blocker map.
const table=/textureLod\( dfgLUT, vec2\( (\S+), (\S+) \), 0\.0 \)\.rg/
const fit=`
  vec2 surfaceEnergy(float rough,float cosine){
    vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
    float a=min(r.x*r.x,exp2(-9.28*cosine))*r.x+r.y;
    return vec2(-1.04,1.04)*a+r.zw;
  }
`
export function withoutTable(chunk:string){
  if(!table.test(chunk))throw Error('Missing split-sum lookup')
  return chunk.replace('uniform sampler2D dfgLUT;',fit).replace(table,'surfaceEnergy($1,$2)')
}
export const discPhysical=withoutTable(ShaderChunk.lights_physical_pars_fragment)

// The Sun is half a degree across, so a shadow edge widens by a
// centimetre for every metre behind the part that casts it. The hardware
// comparison sampler returns no distances. Keep a smaller plain copy of
// the station's shadow map to find how far away the blockers are.
// Half floats keep both rows within the original allocation. Their
// rounding changes the penumbra radius by at most 0.22 mm. The actual
// visibility comparisons still use the original depth precision.
export class SolarDisc {
  readonly variant=new ShaderVariant()
  private target=new WebGLRenderTarget(1,1,{
    format:RedFormat,type:HalfFloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter,
  })
  readonly blockers={value:this.target.texture as Texture}
  // Radius in map units per unit of depth. The first two maps both
  // measure blocker distance with the station-wide camera.
  private scale=new Vector3()
  readonly spread={value:new Vector3()}
  readonly shape={value:new Vector3(1,0,1)}
  private right=new Vector3()
  private up=new Vector3()
  private previous=new Vector3()
  private stale=true
  private source={value:null as Texture|null}
  private ratio={value:1}
  private view=new OrthographicCamera(-1,1,1,-1,.1,2)
  private scene=new Scene()
  /** The blocker map has its own shader in addition to the receivers. */
  get part(){return this.scene}
  constructor(private light:DirectionalLight,closeWidth:number,walker:OrthographicCamera){
    const {camera}=light.shadow
    const depth=camera.far-camera.near
    this.scale.set(depth/(camera.right-camera.left),depth/closeWidth,(walker.far-walker.near)/(walker.right-walker.left))
    this.spread.value.copy(this.scale).multiplyScalar(solarRadius)
    const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`uniform highp sampler2D uDepth; uniform int uRatio;
        void main(){
          ivec2 p=ivec2(gl_FragCoord.xy)*uRatio;
          float z=texelFetch(uDepth,p,0).r;
          // A handrail may cover only one texel of the full map.
          if(uRatio==2){
            z=min(z,texelFetch(uDepth,p+ivec2(1,0),0).r);
            z=min(z,texelFetch(uDepth,p+ivec2(0,1),0).r);
            z=min(z,texelFetch(uDepth,p+ivec2(1,1),0).r);
          }
          gl_FragColor=vec4(z);
        }`,
      uniforms:{uDepth:this.source,uRatio:this.ratio},depthTest:false,depthWrite:false,toneMapped:false,
    }))
    quad.frustumCulled=false
    this.scene.add(quad)
  }
  enable(on:boolean){
    if(!this.variant.enable(on))return
    this.stale=true
    this.target.dispose()
    this.target.setSize(on?size:1,on?size*2:1)
  }
  /** The shadow map is about to be drawn again. */
  invalidate(){this.stale=true}
  reset(){
    this.target.dispose()
    this.stale=true
  }
  // Project local vertical onto the shadow map. The ellipse compresses
  // along that axis, regardless of how the map turns to track the Sun.
  orient({direction,radiusX,radiusY}:ApparentDisc){
    this.spread.value.copy(this.scale).multiplyScalar(radiusX)
    this.right.crossVectors(this.light.shadow.camera.up,direction).normalize()
    this.up.crossVectors(direction,this.right)
    const x=this.right.y,y=this.up.y
    const k=(radiusY/radiusX-1)/Math.max(1.e-8,x*x+y*y)
    this.shape.value.set(1+k*x*x,k*x*y,1+k*y*y)
  }
  // The depth texture belongs to the last actual shadow draw. During a
  // time jump, a change of map orientation or a handoff to the Moon it
  // no longer describes the blockers in front of the current source.
  // Use the ordinary shadow filter until the matching map is available.
  update(renderer:WebGLRenderer,source:ApparentDisc){
    if(!this.variant.on)return
    this.orient(source)
    const {map,camera}=this.light.shadow,depth=map?.depthTexture
    const aligned=depth&&this.light.intensity>0&&
      this.previous.setFromMatrixColumn(camera.matrixWorld,2).dot(source.direction)>.999998&&
      this.previous.setFromMatrixColumn(camera.matrixWorld,0).dot(this.right)>.999998
    if(!aligned){this.spread.value.x=0;return}
    if(!this.stale)return
    const gl=renderer.getContext() as WebGL2RenderingContext
    const handle=(renderer.properties.get(depth) as {__webglTexture?:WebGLTexture}).__webglTexture
    if(!handle||gl.isContextLost()){this.spread.value.x=0;return}
    const set=(mode:number,filter:number)=>{
      renderer.state.bindTexture(gl.TEXTURE_2D,handle)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,mode)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
      renderer.state.unbindTexture()
    }
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    this.source.value=depth
    this.ratio.value=Math.max(1,Math.round(map.width/size))
    try{
      set(gl.NONE,gl.NEAREST)
      // gl_FragCoord includes the viewport origin. Copy only the row
      // just rendered, leaving its predecessor and blocker depths intact.
      this.target.viewport.set(0,this.light.shadow.getViewport(0).y*size,size,size)
      renderer.setRenderTarget(this.target)
      renderer.render(this.scene,this.view)
      this.stale=false
    }finally{
      set(gl.COMPARE_REF_TO_TEXTURE,gl.LINEAR)
      this.source.value=null
      renderer.setRenderTarget(old,face,mip)
    }
  }
}
