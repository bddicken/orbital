import {MeshStandardMaterial,type MeshBasicMaterial,type Texture} from 'three'
import {displayDirect} from './cabin-direct'
import type {WindowGlints} from './window-glints'
import type {CabinReflections} from './cabin-reflections'

// Keep the display feed separate from the front polarizer. The light
// meter sees only the feed. The player sees both the emitted image and
// the room reflected in the lightly etched protective face.
export class DisplayGlass {
  private cache=new Map<WindowGlints|undefined,WeakMap<MeshBasicMaterial,MeshStandardMaterial>>()
  constructor(private reflections:CabinReflections,private surface?:Texture){}
  finish(feed:MeshBasicMaterial,room?:WindowGlints){
    let cache=this.cache.get(room)
    if(!cache)this.cache.set(room,cache=new WeakMap())
    const known=cache.get(feed)
    if(known)return known
    const glass=new MeshStandardMaterial({roughness:.237,map:feed.map})
    glass.color=feed.color
    glass.name='Display cover'
    const grain=this.surface
    const program=feed.customProgramCacheKey()
    glass.customProgramCacheKey=()=>'polarized LCD '+program+(grain?' matte':'')
    glass.onBeforeCompile=(shader,renderer)=>{
      // The video HUD, thermal imager and science feeds supply their
      // own GLSL. Keep their temporary names local to the map stage.
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '{\n#include <map_fragment>\n}')
      feed.onBeforeCompile(shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',displayDirect)
      if(grain)shader.uniforms.uHaze={value:grain}
      shader.vertexShader='varying vec2 vPanel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vPanel=position.xy+.5;
      `)
      shader.fragmentShader='varying vec2 vPanel;\n'+(grain?'uniform sampler2D uHaze;\n':'')+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 picture=diffuseColor.rgb;
          diffuseColor.rgb=vec3(.005,.008,.01);
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          ${grain?`
          vec2 filmUV=vPanel*vec2(.74,.49);
          vec3 trace=texture2D(uHaze,filmUV).rgb;
          float smear=dot(trace,vec3(.299,.587,.114))-.5;
          roughnessFactor=clamp(roughnessFactor+smear*.61,.143,.417);
          `:''}
        `).replace('#include <opaque_fragment>',`
          float cosine=max(0.,dot(normal,normalize(vViewPosition)));
          vec2 loc=2.*vPanel-1.;
          // Transmission falls off at oblique angles. Suppress the
          // subpixel mask once it is too small to resolve.
          vec2 grid=vPanel*vec2(1024.,768.);
          vec2 filterLCD=1.-smoothstep(vec2(.184),vec2(.49),fwidth(grid));
          vec2 row=filterLCD*cos(grid*6.2831853);
          float panelTransmission=(1.-.017*dot(loc,loc))*(1.-dot(row,vec2(.053,.075)));
          panelTransmission*=smoothstep(-.073,.293,cosine)*(.754+.246*cosine);
          vec3 lcdTransmission=picture*panelTransmission;
          vec3 spec=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
          vec3 diffuseGlass=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
          outgoingLight=lcdTransmission+.54*spec+.51*diffuseGlass;
          #include <opaque_fragment>
        `)
    }
    this.reflections.apply(glass)
    room?.apply(glass,true)
    cache.set(feed,glass)
    return glass
  }
}
