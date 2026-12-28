uniform sampler2D uWristView;
uniform vec3 uWristCenter,uWristX,uWristY;
uniform float uWristAmount,uWristGain,uWristCoat;

vec3 wristReflection(vec3 n,vec3 direct,vec3 ambient){
  vec3 eye=normalize(vViewPosition);
  vec3 offset=cameraPosition-uWristCenter-vViewPosition*mat3(viewMatrix);
  vec2 uv=.5+vec2(dot(offset,uWristX),dot(offset,uWristY));
  vec4 local=texture2D(uWristView,uv);
  vec3 planet=earthRadiance(n,.09)*uWristGain;
  vec3 reflection=mix(ambient+planet,local.rgb+(1.-local.a)*planet,uWristAmount);
  // The EMU's polished chrome reflects about half the incident light
  // at 45 degrees. The little framed mirrors use a brighter backing.
  float mu=clamp(dot(n,eye),0.,1.);
  vec3 coat=mix(uWristCoat*vec3(.973,1.,1.01),vec3(.977),pow(1.-mu,5.));
  return coat*reflection+min(vec3(32.),direct)+.028*ambient;
}
