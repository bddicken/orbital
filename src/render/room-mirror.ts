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
  // Whatever faces the camera's own side of the room is out of the frame.
  float limit=R.z>0.?min(7.5,(-P.z-.06)/R.z):7.5;
  if(limit<.02)return vec4(0.);
  vec3 Q=P+R*limit;
  // Distance is linear in 1/z along a line on the screen.
  vec2 a=.5-.5*P.xy/(P.z*uMirrorLens.xy),b=.5-.5*Q.xy/(Q.z*uMirrorLens.xy);
  float ka=-1./P.z,kb=-1./Q.z;
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float before=0.,s=0.,hit=-1.,previous=-P.z;
  for(int i=0;i<11;i++){
    float t=(float(i)+.35+.65*jitter)/11.;
    s=t*t;
    vec2 uv=mix(a,b,s);
    if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
    // The coarse walk reads a smaller copy. The search below it checks
    // the hit against the full one.
    float z=1./mix(ka,kb,s),gap=z-mirrorDepth(uv,1);
    if(gap>0.&&gap<.07+.02*z+1.3*abs(z-previous)){hit=s;break;}
    before=s;
    previous=z;
  }
  if(hit<0.)return vec4(0.);
  for(int i=0;i<5;i++){
    float mid=.5*(before+hit);
    float gap=1./mix(ka,kb,mid)-mirrorDepth(mix(a,b,mid),0);
    if(gap>0.)hit=mid;
    else before=mid;
  }
  vec2 uv=mix(a,b,hit);
  float z=1./mix(ka,kb,hit);
  if(abs(z-mirrorDepth(uv,0))>.05+.024*z)return vec4(0.);
  vec3 found=vec3((uv*2.-1.)*uMirrorLens.xy,-1.)*z;
  // The blur of a satin finish grows with distance to the reflected part.
  float cone=1.1*rough*rough*distance(found,P)/(z*uMirrorLens.y);
  float level=clamp(log2(max(1.,cone*float(textureSize(uMirror,0).y))),0.,6.);
  vec2 edge=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.09),1.-uv);
  float seen=edge.x*edge.y*outward*(1.-smoothstep(5.6,7.5,distance(found,P)));
  vec3 color=textureLod(uMirror,uv,level).rgb;
  float peak=max(color.r,max(color.g,color.b));
  color*=min(peak,brightest)/max(peak,.0001);
  return vec4(color,seen*gloss);
}
`

// A reflection probe stores the room from its centre, without the crew,
// open doors or loose equipment. Prefer what is on screen, and keep the
// probe wherever the reflected ray leaves the picture.
export function mirrorRoom(material:MeshStandardMaterial,fine:Pick<FineLight,'mirror'|'reflection'>){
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
          vec3 sheet=normalize(mix(nonPerturbedNormal,normal,.45));
          float slant=1.-clamp(dot(sheet,geometryViewDir),0.,1.);
          vec4 lacquerSeen=roomMirror(geometryPosition,sheet,geometryViewDir,clamp(.36*material.roughness,.08,.28),2.4);
          float lacquerShare=.085+.915*slant*slant*slant*slant;
        `:`
          // Area lights already draw the lamps' own highlights.
          vec4 roomSeen=roomMirror(geometryPosition,geometryNormal,geometryViewDir,material.roughness,1.05);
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
