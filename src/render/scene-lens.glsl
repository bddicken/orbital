// Shared by the passes that read the finished scene. Positions are in
// eye space, in metres.
varying vec2 vUV;
uniform vec2 uFov;
// Half-size radiance, with the distance along the view axis in alpha.
uniform sampler2D uSurface;
vec3 eyePoint(vec2 uv,float z){return vec3((uv*2.-1.)*uFov,-1.)*z;}
float interleaved(vec2 at){return fract(52.9829189*fract(dot(at,vec2(.06711056,.00583715))));}
