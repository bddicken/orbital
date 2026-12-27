import {Matrix3,Vector4,type MeshStandardMaterial} from 'three'
import {modules} from '../station/layout'
import {windowsOf} from '../station/window-layout'
import type {Daylight} from '../station/daylight'
import {SkyReflections} from './sky-reflections'

// A single panoramic probe cannot describe a window that moves in the
// reflection as the eye moves. Intersect the reflected ray with both
// sides of the barrel. Widen the footprint in proportion to the width
// of the GGX lobe at the aperture, conserving the apparent solid angle.
function projection(count:number){
  return `
    #define CABIN_GLINT
    uniform sampler2D uSkyReflection;
    uniform mat3 uCabinAxes;
    vec3 reflectedRoom(vec3 viewDir,vec3 n,float roughness,mat4 view){
      vec3 ray=reflect(-viewDir,n);
      ray=normalize(mix(ray,n,pow4(roughness)));
      vec3 dir=localReflection(uCabinAxes*transpose(mat3(view))*ray);
      vec2 uv=vec2(atan(dir.z,dir.x)*.159154943,asin(clamp(dir.y,-1.,1.))*.318309886)+.5;
      float lod=clamp(2.*log2(max(1.,roughness/.179)),0.,5.);
      return textureLod(uSkyReflection,uv,lod).rgb;
    }
    uniform vec4 lightPlane[${count}],lightNormal[${count}],lightUp[${count}];
    uniform vec3 uViewLight[${count}];
    float boreMargin(vec2 p,float h,vec2 widths){
      if(widths.x<0.)return h-length(p);
      float horizontal=mix(widths.x,widths.y,clamp(.5+.5*p.y/h,0.,1.))-abs(p.x);
      return min(horizontal,h-abs(p.y));
    }
    vec3 windowGlints(vec3 eyeRay,vec3 n,float roughness,mat4 view,vec3 eye){
      mat3 toWorld=transpose(mat3(view));
      vec3 at=eye-toWorld*eyeRay;
      vec3 ray=toWorld*reflect(-normalize(eyeRay),n);
      vec3 sum=vec3(0.);
      for(int i=0;i<${count};i++){
        vec3 axis=lightNormal[i].xyz;
        float cosine=dot(axis,ray);
        if(cosine<.032||uViewLight[i].y<.0001)continue;
        vec3 p=at-lightPlane[i].xyz;
        float reach=-dot(p,axis)/cosine;
        if(reach<=0.)continue;
        float h=lightNormal[i].w;
        float spread=max(.002,reach*roughness*roughness*1.43);
        vec3 d=p+ray*reach;
        vec3 up=lightUp[i].xyz;
        vec2 widths=vec2(lightUp[i].w,lightPlane[i].w);
        float depth=length(up);
        up/=depth;
        vec3 side=cross(up,axis);
        vec2 outer=vec2(dot(d,side),dot(d,up));
        vec2 inner=outer-vec2(dot(ray,side),dot(ray,up))*(depth/cosine);
        float margin=min(boreMargin(outer,h,widths),boreMargin(inner,h,widths));
        float aperture=cosine*h*(abs(widths.x)+widths.y)*.5;
        float power=aperture/(aperture+spread*spread);
        sum+=smoothstep(-spread,spread,margin)*power*uViewLight[i];
      }
      return sum;
    }
  `
}

export class WindowGlints {
  readonly reflected:SkyReflections
  private axes=new Matrix3()
  private planes:Vector4[]=[]
  private normal:Vector4[]=[]
  private vertical:Vector4[]=[]
  constructor(private field:Daylight){
    const room=modules[field.id]
    this.axes.setFromMatrix4(room.inverse)
    this.reflected=new SkyReflections(field.id,field.weights)
    for(const p of windowsOf(field.id)){
      const c=p.center.applyMatrix4(room.transform)
      const n=p.outward.applyQuaternion(room.rotation)
      const v=p.up.applyQuaternion(room.rotation).multiplyScalar(p.depth)
      this.planes.push(new Vector4(c.x,c.y,c.z,p.top/2))
      this.normal.push(new Vector4(n.x,n.y,n.z,p.height/2))
      this.vertical.push(new Vector4(v.x,v.y,v.z,(p.round?-.5:.5)*p.bottom))
    }
  }
  apply(mat:MeshStandardMaterial,display=false){
    // The underlying lamp program can change while the set of
    // reflected windows stays the same, even without screen effects.
    const setup=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey.bind(mat)
    const count=this.planes.length
    mat.customProgramCacheKey=()=>key()+' projected windows '+count
    mat.onBeforeCompile=(shader,renderer)=>{
      setup(shader,renderer)
      shader.uniforms.uSkyReflection=this.reflected.sampler
      shader.uniforms.uCabinAxes={value:this.axes}
      shader.uniforms.lightPlane={value:this.planes}
      shader.uniforms.lightNormal={value:this.normal}
      shader.uniforms.lightUp={value:this.vertical}
      shader.uniforms.uViewLight={value:this.field.weights}
      shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_common_pars_fragment>',
        '#include <envmap_common_pars_fragment>\n'+projection(count)).replace('#include <opaque_fragment>',`
        {
          vec3 reflectedSky=windowGlints(vViewPosition,normal,material.roughness,viewMatrix,cameraPosition);
          vec3 f=EnvironmentBRDF(normal,geometryViewDir,material.specularColorBlended,
            material.specularF90,material.roughness);
          vec3 returned=reflectedRoom(geometryViewDir,normal,material.roughness,viewMatrix);
          outgoingLight+=returned*f*${display?'.71':'(.12+.88*cabinAccess)'};
          outgoingLight+=reflectedSky*f*${display?'.68':'(1.31*smoothstep(.00025,.038,vDaylight.y))'};
        }
        #include <opaque_fragment>
      `)
    }
  }
}
