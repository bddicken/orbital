// The bars between the cell strings are 7 to 10 mm wide. From about ten
// metres they are thinner than a pixel, and multisampling turns them into
// rows of sparks that run along the wing as the camera moves. Draw them
// into the glass instead, where the exact area under each pixel is known,
// and drop the solid bars once the drawn ones are complete.
float mullionsPainted(){
  // Width of a pixel in metres at this distance.
  float pixel=vViewPosition.z*abs(dFdx(vViewPosition.x/vViewPosition.z));
  return smoothstep(.0026,.0044,pixel);
}
