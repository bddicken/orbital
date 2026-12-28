uniform sampler2D uBand0,uBand1,uBand2;
uniform vec4 uProject0,uProject1,uProject2;
uniform vec2 uObserver;
uniform float uTexelKm;

vec2 relativeUV(vec3 p){
  vec2 v=lonLat(p)-uObserver;
  v.x-=floor(v.x+.5);
  return v;
}
vec4 columnAt(vec2 v,float lod){
  vec2 d=abs(v)*vec2(1.,.5);
  float extent=max(d.x,d.y);
  if(extent<.00695)
    return textureLod(uBand0,uProject0.xy+uProject0.zw*v,max(0.,lod));
  if(extent>.0346)
    return textureLod(uBand2,uProject2.xy+uProject2.zw*v,max(0.,lod-3.322));
  vec4 m=textureLod(uBand1,uProject1.xy+uProject1.zw*v,max(0.,lod-1.737));
  if(extent<.0104){
    vec4 n=textureLod(uBand0,uProject0.xy+uProject0.zw*v,max(0.,lod));
    return mix(n,m,smoothstep(.00695,.0104,extent));
  }
  if(extent>.025){
    vec4 f=textureLod(uBand2,uProject2.xy+uProject2.zw*v,max(0.,lod-3.322));
    return mix(m,f,smoothstep(.025,.0346,extent));
  }
  return m;
}
mat3 tangentFrame(vec3 n){
  float r=max(.16,length(n.xy));
  vec3 east=vec3(-n.y,n.x,0.)/r;
  vec3 south=cross(east,n);
  return transpose(mat3(east/(40075.*r),south/20037.5,n));
}
float deckTop(vec4 q){return .965+q.r*1.924;}
float coreBottom(vec4 q){
  float top=q.g*17.;
  return max(1.42,top*(.861-.61*q.b)-.72);
}
float density(vec4 q,float h) {
  float low=q.r*(1.-smoothstep(deckTop(q)-.643,deckTop(q)+.56,h));
  float top=q.g*17.;
  float a=.71+.078*top;
  float mid=q.b*(1.-smoothstep(top-a,top+a,h));
  mid*=smoothstep(coreBottom(q)-.87,coreBottom(q)+.576,h);
  return low*1.68+mid*1.09;
}
