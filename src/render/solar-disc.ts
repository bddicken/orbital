import {
  FloatType,Mesh,NearestFilter,OrthographicCamera,PlaneGeometry,RedFormat,Scene,ShaderChunk,ShaderMaterial,Vector2,WebGLRenderTarget,
  type DirectionalLight,type Texture,type WebGLRenderer,
} from 'three'
import {ShaderVariant} from './shader-variant'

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
export class SolarDisc {
  readonly variant=new ShaderVariant()
  private target=new WebGLRenderTarget(1,1,{
    format:RedFormat,type:FloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter,
  })
  readonly blockers={value:this.target.texture as Texture}
  // Widths in map units for each unit of depth: the whole station's map,
  // then the close-up map around the observer.
  readonly spread={value:new Vector2()}
  private stale=true
  private source={value:null as Texture|null}
  private ratio={value:1}
  private view=new OrthographicCamera(-1,1,1,-1,.1,2)
  private scene=new Scene()
  constructor(private light:DirectionalLight,closeWidth:number){
    const {camera}=light.shadow
    const depth=camera.far-camera.near
    this.spread.value.set(solarRadius*depth/(camera.right-camera.left),solarRadius*depth/closeWidth)
    const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`uniform highp sampler2D uDepth; uniform int uRatio;
        void main(){gl_FragColor=vec4(texelFetch(uDepth,ivec2(gl_FragCoord.xy)*uRatio,0).r);}`,
      uniforms:{uDepth:this.source,uRatio:this.ratio},depthTest:false,depthWrite:false,toneMapped:false,
    }))
    quad.frustumCulled=false
    this.scene.add(quad)
  }
  enable(on:boolean){
    if(!this.variant.enable(on))return
    this.stale=true
    this.target.dispose()
    this.target.setSize(on?size:1,on?size:1)
  }
  /** The shadow map is about to be drawn again. */
  invalidate(){this.stale=true}
  reset(){
    this.target.dispose()
    this.stale=true
  }
  // Call between renders. The copy is one frame behind a moving Sun,
  // which shifts a blocker by less than its own texel.
  update(renderer:WebGLRenderer){
    const {map}=this.light.shadow,depth=map?.depthTexture
    if(!this.variant.on||!this.stale||!map||!depth)return
    const gl=renderer.getContext() as WebGL2RenderingContext
    const handle=(renderer.properties.get(depth) as {__webglTexture?:WebGLTexture}).__webglTexture
    if(!handle||gl.isContextLost())return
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
