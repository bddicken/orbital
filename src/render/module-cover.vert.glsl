attribute float _element;
uniform float uCoolElement;
uniform int uCoolCount;
uniform vec4 uCoolFaces[COOL_CAPACITY];
uniform vec2 uCoolSpan[COOL_CAPACITY];
flat varying float vCoverId;
varying vec3 vCoverPosition;
varying vec4 vSheet;

// vMapUv already includes the packing transform from mesh compression.
// Include the four contiguous sides of Rassvet's six narrow panels in
// the same frame so their outer edges stay on the face boundary.
vec4 coolingChart(vec2 coord){
  if(_element!=uCoolElement)return vec4(0.);
  vec2 p=coord*1024.;
  float pad=_element==263.?15.8:.4;
  for(int i=0;i<COOL_CAPACITY;i++){
    if(i>=uCoolCount)break;
    vec4 box=uCoolFaces[i];
    if(any(lessThan(p,box.xy-pad))||any(greaterThan(p,box.zw+pad)))continue;
    vec2 span=uCoolSpan[i];
    vec2 f=(p-box.xy)/(box.zw-box.xy)-.5;
    return vec4((span.x<0.?f.yx:f)*abs(span),.5*abs(span));
  }
  return vec4(0.);
}
