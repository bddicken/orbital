varying vec3 vView;
varying vec2 screenUV;
uniform mat3 uCamera;
uniform vec2 uAngle,uShift;
void main(){
  screenUV=position.xy*.5+.5;
  vView=uCamera*vec3(position.xy*uAngle+uShift,-1.);
  gl_Position=vec4(position.xy,1.,1.);
}
