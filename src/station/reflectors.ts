import {InstancedMesh,LatheGeometry,Matrix4,MeshStandardMaterial,Vector2,Vector3} from 'three'
import {workLamps} from '../render/work-lights'

// Retain the stanchions, housings, face plates and guards from IGOAL.
// The reflector centres come from the lens artwork on each cover.
export function reflectors(){
  const profile=[
    [1,-.044],[1,.014],[.977,.046],[.917,.052],[.889,.014],
    [.871,.011],[.815,.04],[.577,.072],[.285,.096],[0,.1],
  ].map(([r,h])=>new Vector2(r,h))
  const geometry=new LatheGeometry(profile,48).rotateX(Math.PI*.5)
  const material=new MeshStandardMaterial({metalness:.79,roughness:.27})
  material.name='EVA floodlight reflectors'
  material.customProgramCacheKey=()=>material.name
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vLampLens;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLampLens=vec3(position.xy,step(1.5,float(gl_InstanceID)));
    `)
    shader.fragmentShader='varying vec3 vLampLens;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float r=length(vLampLens.xy);
        float pixel=min(.31,length(fwidth(vLampLens.xy)));
        float lens=1.-smoothstep(.858-pixel,.858+pixel,r);
        float reflector=.5+.5*cos(42.*r);
        float ridges=(1.-smoothstep(.026,.11,pixel))*reflector;
        float filament=1.-smoothstep(.048,.072+pixel,abs(vLampLens.x)*.82+abs(vLampLens.y)*.3);
        vec2 grid=vLampLens.xy*2.73;
        vec2 wire=abs(fract(grid)-.5);
        float cage=(1.-smoothstep(.12,.385,pixel))*
          (1.-smoothstep(.017-.99*pixel,.047+.99*pixel,min(wire.x,wire.y)));
        float glaze=lens*(1.-.91*cage);
        vec3 bowl=mix(vec3(.425,.337,.209),vec3(.528,.569,.582),vLampLens.z);
        bowl*=.64+.35*ridges+.19*filament;
        diffuseColor.rgb=mix(vec3(.136,.129,.117),bowl,glaze);
      `)
      .replace('#include <emissivemap_fragment>',`
        float face=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec3 bulb=mix(vec3(1.,.841,.626),vec3(.898,.953,1.),vLampLens.z);
        float power=(1.91+1.33*ridges+5.1*filament+2.84*exp(-r*r*4.4))*(.17+.83*face);
        totalEmissiveRadiance+=bulb*glaze*power*uWorkPower;
      `)
  }
  const lamps=new InstancedMesh(geometry,material,4)
  const matrix=new Matrix4(),across=new Vector3(),vertical=new Vector3(),pos=new Vector3()
  for(const [i,{center,forward,axis,radius}] of workLamps.entries()){
    across.copy(axis).projectOnPlane(forward).normalize()
    vertical.crossVectors(forward,across)
    for(let j=0;j<2;j++){
      pos.copy(center).addScaledVector(axis,j-.5).addScaledVector(forward,.0029)
      matrix.makeBasis(across,vertical,forward).scale(new Vector3(radius,radius,radius)).setPosition(pos)
      lamps.setMatrixAt(2*i+j,matrix)
    }
  }
  lamps.receiveShadow=true
  return lamps
}
