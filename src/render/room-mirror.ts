import type {MeshStandardMaterial} from 'three'
import type {FineLight} from './fine-light'

const source=`
uniform sampler2D uMirror;
uniform mat4 uMirrorFromEye;
uniform vec4 uMirrorLens;
float mirrorDepth(vec2 uv,int level){
  ivec2 size=textureSize(uMirror,level);
  return texelFetch(uMirror,clamp(ivec2(uv*vec2(size)),ivec2(0),size-1),level).a;
}
// Follow the reflected ray through the last frame. Returns the colour it
// meets and how much of the baked reflection that colour replaces.
vec4 roomMirror(vec3 eyeP,vec3 N,vec3 V,float rough,float brightest){
  float gloss=1.-smoothstep(.52,.86,rough);
  if(uMirrorLens.z<=0.||gloss<=0.)return vec4(0.);
  mat3 turn=mat3(uMirrorFromEye);
  vec3 R=turn*reflect(-V,N);
  float outward=1.-smoothstep(.55,.95,R.z);
  if(outward<=0.)return vec4(0.);
  vec3 P=(uMirrorFromEye*vec4(eyeP,1.)).xyz+turn*N*(.004+.0016*length(eyeP));
  if(P.z>-.03)return vec4(0.);
  // Whatever faces the camera's own side of the room is out of the frame.
  float limit=R.z>0.?min(7.5,(-P.z-.06)/R.z):7.5;
  if(limit<.02)return vec4(0.);
  vec3 Q=P+R*limit;
  // Distance is linear in 1/z along a line on the screen.
  vec2 a=.5-.5*P.xy/(P.z*uMirrorLens.xy),b=.5-.5*Q.xy/(Q.z*uMirrorLens.xy);
  if(any(greaterThan(abs(a-.5),vec2(.5))))return vec4(0.);
  // Clip the walk to the previous viewport. Jittering a handful of
  // steps all the way to the near plane makes a polished rail sparkle
  // as neighbouring pixels alternate between a hit and the room probe.
  vec2 bounds=abs(step(vec2(0.),b-a)-a)/max(abs(b-a),vec2(.00001));
  float span=min(1.,min(bounds.x,bounds.y));
  float ka=-1./P.z,kb=-1./Q.z;
  // Issue two independent reads at a time. Accept the first depth
  // crossing within a thin slab, widening it for steep rays.
  float before=0.,hit=-1.,previous=-P.z;
  for(int i=0;i<6;i++){
    vec2 t=(float(i*2)+vec2(.83,1.83))/12.;
    vec2 scan=t*t*span;
    vec2 depth=vec2(textureLod(uMirror,mix(a,b,scan.x),1.).a,
                    textureLod(uMirror,mix(a,b,scan.y),1.).a);
    vec2 z=1./(ka+(kb-ka)*scan);
    vec2 gap=z-depth;
    vec2 change=abs(z-vec2(previous,z.x));
    vec2 halfWidth=.035+.01*z+.65*change;
    bvec2 ok=lessThan(abs(gap-halfWidth),halfWidth);
    if(ok.x){hit=scan.x;break;}
    if(ok.y){hit=scan.y;before=scan.x;break;}
    before=scan.y;
    previous=z.y;
  }
  if(hit<0.)return vec4(0.);
  // Quarter the bracket twice at full resolution, then bisect it.
  // This keeps 1/32 step precision in three rounds of texture reads.
  for(int i=0;i<2;i++){
    float stepSize=(hit-before)/4.;
    vec3 scan=before+stepSize*vec3(1.,2.,3.);
    vec3 depth=vec3(textureLod(uMirror,mix(a,b,scan.x),0.).a,
                    textureLod(uMirror,mix(a,b,scan.y),0.).a,
                    textureLod(uMirror,mix(a,b,scan.z),0.).a);
    vec3 residual=1.-(ka+(kb-ka)*scan)*depth;
    if(residual.x>0.)hit=scan.x;
    else if(residual.y>0.)hit=scan.y;
    else if(residual.z>0.)hit=scan.z;
    before=hit-stepSize;
  }
  float mid=.5*(before+hit);
  if((ka+(kb-ka)*mid)*textureLod(uMirror,mix(a,b,mid),0.).a<1.)hit=mid;
  vec2 uv=mix(a,b,hit);
  float z=1./mix(ka,kb,hit);
  float error=abs(z-mirrorDepth(uv,0))/(.038+.018*z);
  if(error>=1.)return vec4(0.);
  vec3 found=vec3((uv*2.-1.)*uMirrorLens.xy,-1.)*z;
  // The blur of a satin finish grows with distance to the reflected part.
  float travel=distance(found,P);
  float cone=1.1*rough*rough*travel/(z*uMirrorLens.y);
  float level=clamp(log2(max(1.,cone*float(textureSize(uMirror,0).y))),0.,6.);
  vec2 edge=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.09),1.-uv);
  float seen=edge.x*edge.y*outward*(1.-smoothstep(5.6,7.5,travel));
  seen*=smoothstep(.015,.086,travel)*(1.-smoothstep(.18,1.,error));
  // A rough lobe that straddles an unrelated foreground surface cannot
  // safely replace the probe. Use the depth filtered over that same cone.
  vec4 sampleHit=textureLod(uMirror,uv,level);
  seen*=1.-smoothstep(.018,.11,abs(sampleHit.a-z)/z);
  vec3 color=sampleHit.rgb;
  float peak=max(color.r,max(color.g,color.b));
  color*=min(peak,brightest)/max(peak,.0001);
  return vec4(color,seen*gloss*(1.-.48*smoothstep(.14,.62,rough)));
}
`

// A reflection probe stores the room from its centre, without the crew,
// open doors or loose equipment. Prefer what is on screen, and keep the
// probe wherever the reflected ray leaves the picture.
export function mirrorRoom(material:MeshStandardMaterial,fine:Pick<FineLight,'mirror'|'reflection'>){
  // Transparent covers leave the depth of the instrument behind them.
  // Use their box-projected room reflection and the actual panel glints.
  if(!material.depthWrite)return
  const setup=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey.bind(material)
  const {mirror,reflection}=fine
  mirror.add(material)
  material.customProgramCacheKey=()=>key()+(mirror.on?' room mirror':'')
  material.onBeforeCompile=(shader,renderer)=>{
    setup(shader,renderer)
    // Three keeps one set of uniforms for all versions of a material. A
    // later version for another target must still carry these.
    Object.assign(shader.uniforms,reflection)
    if(!mirror.on)return
    // Racks, lockers and floor panels wear a clear lacquer. It mirrors the
    // room at a slant while the pigment below stays matte.
    const lacquer=['paint','anodized','polymer','print'].includes(material.name)
    shader.fragmentShader=source+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      #if defined( RE_IndirectSpecular )
        ${lacquer?`
          vec3 sheet=normalize(mix(nonPerturbedNormal,normal,.31));
          float slant=1.-clamp(dot(sheet,geometryViewDir),0.,1.);
          vec4 lacquerSeen=roomMirror(geometryPosition,sheet,geometryViewDir,clamp(.61*material.roughness,.14,.43),1.4);
          float lacquerShare=.04+.96*slant*slant*slant*slant*slant;
        `:`
          // Area lights already draw the lamps' own highlights.
          vec3 polished=normalize(mix(nonPerturbedNormal,geometryNormal,.39));
          vec4 roomSeen=roomMirror(geometryPosition,polished,geometryViewDir,material.roughness,1.05);
          radiance=mix(radiance,roomSeen.rgb,roomSeen.a);
        `}
      #endif
    `)
    // After the cabin has set its own diffuse and occlusion terms.
    if(lacquer)shader.fragmentShader=shader.fragmentShader.replace('vec3 outgoingLight =',`
      float lacquered=lacquerShare*lacquerSeen.a;
      totalDiffuse*=1.-lacquered;
      totalSpecular=mix(totalSpecular,lacquerSeen.rgb,lacquered);
      vec3 outgoingLight =`)
  }
}
