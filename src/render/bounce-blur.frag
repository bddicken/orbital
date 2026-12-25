// Average the rotated slices along one axis without crossing an edge.
uniform sampler2D uImage;
uniform vec2 uAlong;
void main(){
  float z=textureLod(uSurface,vUV,0.).a;
  float ahead=textureLod(uSurface,vUV+uAlong,0.).a,behind=textureLod(uSurface,vUV-uAlong,0.).a;
  // Follow a plane that recedes from the eye.
  float grade=abs(ahead-z)<abs(z-behind)?ahead-z:z-behind;
  vec4 sum=textureLod(uImage,vUV,0.);
  float total=1.;
  for(int i=-4;i<=4;i++){
    if(i==0)continue;
    vec2 uv=vUV+uAlong*float(i);
    float near=textureLod(uSurface,uv,0.).a;
    float w=exp2(-.085*float(i*i))*(1.-smoothstep(.006,.022,abs(near-z-grade*float(i))/z));
    sum+=w*textureLod(uImage,uv,0.);
    total+=w;
  }
  gl_FragColor=sum/total;
}
