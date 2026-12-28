uniform mat3 uToWorld;
uniform vec3 uEye;
attribute vec3 source;
attribute vec4 pulse;
varying vec3 vRay,vSource;
varying vec4 vPulse;

// Project a small bounding square for this cloud only. Work in km on
// the scaled ellipsoid used by the atmospheric and cloud ray marchers.
const vec3 polarScale=vec3(1.,1.,1.00336409);
void main(){
  mat3 camera=mat3(viewMatrix)*uToWorld;
  vec3 center=camera*((source-uEye)/polarScale);
  vec3 view=center+position*(3.9*pulse.x+12.);
  vRay=(transpose(camera)*view)*polarScale;
  vSource=source;
  vPulse=pulse;
  gl_Position=projectionMatrix*vec4(view,1.);
  gl_Position.z=0.;
}
