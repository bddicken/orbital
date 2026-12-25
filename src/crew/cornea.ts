import {EyeLights,ocularGloss} from '../render/eye-lights'
import {MathUtils,Matrix3,Matrix4,Vector2,type MeshStandardMaterial,type Quaternion} from 'three'

// The fitted globe carries optical coordinates in millimetres. Its front
// is convex even over the pupil. Refract the camera ray at the tear film
// before intersecting the iris, which sits behind the visible surface.
const common=`
varying vec4 vGlobe;
varying vec3 vOcularX,vOcularY,vOcularZ;
`
const lookup=`
  mat3 ocular=mat3(vOcularX,vOcularY,vOcularZ);
  vec3 viewRay=normalize(-vViewPosition)*ocular;
  vec3 dome=normalize(vNormal)*ocular;
  vec3 through=refract(viewRay,dome,.736);
  float travel=clamp((13.92-vGlobe.z)/min(-.17,through.z),0.,5.3);
  vec2 disk=(vGlobe.xy+through.xy*travel)/5.52;
  float radius=length(disk);
  vec2 ray=disk/max(.0001,radius);
  float pupil=uEye.x;
  float aa=clamp(.56*fwidth(radius),.009,.32);
  float iris=1.-smoothstep(.98-aa,1.015+aa,radius);
  float annulus=.316+.684*(radius-pupil)/(1.-pupil);
  vec2 center=vGlobe.w>0.?vec2(.292,.709):vec2(.708,.298);
  vec2 xy=ray*vec2(1.,-1.);
  vec2 gradient=vec2(1.,-1.)*disk*.1168;
  vec3 pigment=textureGrad(map,center+xy*.1168*clamp(annulus,.304,1.),
    dFdx(gradient),dFdy(gradient)).rgb;
  vec3 white=textureGrad(map,center+xy*clamp(.121*radius,.131,.229),
    dFdx(gradient),dFdy(gradient)).rgb;
  // Vary the radial fibre density without pinning highlights to the eye.
  float grain=dot(pigment,vec3(.53,.38,.09));
  vec3 brown=vec3(.712,.435,.191)*grain+pigment*vec3(.39,.82,.56);
  brown+=vec3(.013,.007,.003)*(1.-smoothstep(.33,.96,radius));
  brown*=1.-.47*smoothstep(.80,.991,radius);
  brown=mix(vec3(.0028,.0022,.0023),brown,smoothstep(pupil-aa,pupil+.018+aa,radius));

  // Resolve the lid aperture in the face frame. The shadow stays with
  // the eyelids as the iris turns behind them.
  vec3 rim=uGaze*vec3(vGlobe.x,.9953*vGlobe.y-.09685*vGlobe.z,
      .09685*vGlobe.y+.9953*vGlobe.z);
  float x=rim.x*vGlobe.w;
  float lower=-6.08+.014*(x-1.)*(x-1.);
  float upper=mix(1.35-.0203*(x-2.6)*(x-2.6),lower,clamp(uEye.y*1.27,0.,1.));
  float depth=upper-rim.y;
  float shade=.46+.54*smoothstep(-.32,3.62,depth);
  float edge=.64+.36*smoothstep(-.26,1.76,rim.y-lower);
  float corner=1.-smoothstep(-10.3,-6.4,x);
  vec3 sclera=white*mix(vec3(.73,.694,.642),vec3(.684,.348,.279),corner);
  vec3 baseEye=mix(sclera,brown,iris)*shade*edge;
  diffuseColor.rgb*=baseEye;
`
const film=`
  float blur=clamp(length(fwidth(vGlobe.xy))*.014,.0,.135);
  material.roughness=mix(.177,.091,iris)+blur;
  material.specularColor=vec3(.0228)*(.38+.62*smoothstep(-.38,1.01,depth));
  // Diffuse reflection originates deeper in the concave iris. Only the
  // specular lobe follows the convex cornea normal.
  vec3 irisNormal=normalize(ocular*vec3(-.51*disk,1.));
  vec3 ocularNormal=normalize(mix(normal,irisNormal,iris));
`

export class Cornea {
  readonly reflections=new EyeLights()
  private state=new Vector2(.31,0)
  private motion=new Matrix3()
  private turn=new Matrix4()
  constructor(material:MeshStandardMaterial){
    const setup=material.onBeforeCompile.bind(material)
    const prior=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>prior+' cornea'
    material.onBeforeCompile=(shader,renderer)=>{
      setup(shader,renderer)
      Object.assign(shader.uniforms,this.reflections.uniforms)
      shader.uniforms.uEye={value:this.state}
      shader.uniforms.uGaze={value:this.motion}
      shader.vertexShader=common+'attribute vec4 _ocular;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          vGlobe=_ocular;
          mat3 eyeAxes=mat3(modelViewMatrix)*mat3(skinMatrix);
          vOcularX=normalize(eyeAxes[0]);
          vOcularY=normalize(eyeAxes*vec3(0.,.9953,.09685));
          vOcularZ=normalize(eyeAxes*vec3(0.,-.09685,.9953));
        `)
      shader.fragmentShader=common+ocularGloss+'uniform vec2 uEye;uniform mat3 uGaze;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',lookup)
        .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+film)
        .replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          // The curved tear film reflects the same aperture that lights
          // the iris. Its narrow lower meniscus catches a fainter streak.
          vec3 V=normalize(vViewPosition);
          float wet=.49+.51*smoothstep(-.3,1.19,depth);
          vec3 sparkle=glints(normal,V,wet);
          float line=1.-smoothstep(.08,.32+fwidth(rim.y)*.37,abs(rim.y-lower-.27));
          vec3 bead=normalize(normal+.245*vOcularY);
          reflectedLight.directSpecular=mix(reflectedLight.directSpecular,.22*reflectedLight.directSpecular+sparkle,
            uCatchCount>0?1.:0.);
          reflectedLight.directSpecular+=line*(.235*glints(bead,V,wet)+.048*reflectedLight.indirectDiffuse);
        `)
    }
  }
  pose(eyes:Quaternion,closed:number){
    this.motion.setFromMatrix4(this.turn.makeRotationFromQuaternion(eyes))
    this.state.y=closed
  }
  exposure(incident:number,dt:number){
    const pupil=.257+.239/(1+6.64*Math.max(0,incident))
    const tau=pupil<this.state.x?323:1160
    const f=dt>1500||dt<0?1:1-Math.exp(-dt/tau)
    this.state.x=MathUtils.lerp(this.state.x,pupil,f)
  }
}
