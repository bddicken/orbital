import type {Color,MeshBasicMaterial,Vector3} from 'three'

// Indicator lenses and large, frosted panels share a draw. In UVs,
// the first decimal place of U identifies the optic, zero is a legacy bulb.
export function fixtureOptics(material:MeshBasicMaterial,lamps:Color,emitter:Vector3,controls:Vector3,clock:Int32Array){
  material.color.setScalar(1)
  material.customProgramCacheKey=()=>'cabin emitter optics'
  material.onBeforeCompile=shader=>{
    shader.uniforms.lampLight={value:lamps}
    shader.uniforms.lampPosition={value:emitter}
    shader.uniforms.lampSignals={value:controls}
    shader.uniforms.panelClock={value:clock}
    const vary='varying vec2 vOptic; varying vec3 vEye,vCrown;\n'
    shader.vertexShader='uniform int panelClock[9];\n'+vary+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vEye=-mvPosition.xyz;
      vCrown=normalMatrix*normal;
      vOptic=uv;
      // The eighth optic interval encodes a digit index. Each bar
      // carries its segment number in V, constant across both triangles.
      if(uv.x>=.8&&uv.x<.9){
        int digit=clamp(int((uv.x-.8)*90.),0,8);
        int bitIndex=clamp(int(uv.y*7.),0,6);
        vOptic.y=float((panelClock[digit]>>bitIndex)&1);
      }
    `)
    shader.fragmentShader=vary+`
      uniform vec3 lampLight,lampPosition,lampSignals;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float type=floor(10.*vOptic.x);
      if(type<.5){
        float area=smoothstep(.265,.475,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
        diffuseColor.rgb*=mix(vec3(1.985),lampLight,area);
      }else if(type==8.){
        diffuseColor.rgb*=mix(.006+.003*lampLight.g,1.9,vOptic.y);
      }else{
        vec3 N=normalize(vCrown);
        vec3 V=normalize(vEye);
        float facing=abs(dot(N,V));
        vec2 local=(vec2(fract(10.*vOptic.x),vOptic.y)-.5)/.46;
        if(type<6.5){
          // The badge at the centre is seen through curved coloured
          // resin. Treat the glint as reflected light, even when off.
          float energized=type<1.5?1.:float(type==lampSignals.x||type==lampSignals.y);
          float live=smoothstep(.024,.154,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)))*energized;
          vec3 offset=(viewMatrix*vec4(lampPosition,1.)).xyz+vEye;
          vec3 incident=offset*inversesqrt(max(1.e-7,dot(offset,offset)));
          float angle=max(0.,dot(reflect(-V,N),incident));
          float d2=dot(local,local);
          float beam=.43+.93*exp(-2.8*d2)+1.28*exp(-18.*d2);
          vec3 body=diffuseColor.rgb*(.088+.131*lampLight.g);
          vec3 lit=diffuseColor.rgb*(beam*(1.21+.66*facing));
          vec3 tint=mix(vec3(.086,.11,.098),body,energized);
          diffuseColor.rgb=mix(tint*(.047+.038*lampLight.g),lit,live);
          diffuseColor.rgb+=lampLight*(.154*pow(angle,94.)+.016*pow(angle,7.)+
            .022*pow(1.-facing,3.));
        }else{
          // Frosted polycarbonate. The perimeter sits over the dark
          // bezel. Transmitted light rolls off around the curved lip.
          vec2 edge=(1.-abs(local))*vec2(3.43,1.);
          float margin=min(edge.x,edge.y);
          float rim=smoothstep(.012,.26,margin);
          float spread=.906+.094*cos(3.14*local.x);
          float gain=mix(.29,1.,rim)*spread*(.74+.26*facing);
          // A direct view through the diffuser is much brighter than a
          // reflection in a plastic indicator. Keep this energy in HDR
          // until the lens has scattered its share over the surround.
          diffuseColor.rgb*=lampLight*(1.68*gain)+vec3(.007,.01,.014);
        }
      }
    `)
  }
}
