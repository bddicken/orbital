vec3 throughFilm(vec3 n,vec3 transmit){
  #if NUM_DIR_LIGHTS > 0
    vec3 L=directionalLights[0].direction;
    float back=max(0.,-dot(n,L));
    // The flexible backing scatters some of the light forwards. When
    // looking toward the Sun the gaps light up first, then fade to
    // amber as the observer passes the wing. For normal illumination
    // the cosine-weighted mean of this squared lobe is
    // 2 * (14 - ln(15)) / 14², so keep the integrated gain near one.
    vec3 eye=normalize(vViewPosition);
    float lobe=1./(1.+14.*max(0.,1.+dot(eye,L)));
    float scatter=.61+3.38*lobe*lobe;
    float grazing=1.-clamp(dot(eye,n),0.,1.);
    float escape=1.-.82*pow(grazing,5.);
    float visible=1.;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      visible=solarVisibility;
    #endif
    return transmit*directionalLights[0].color*(back*visible*scatter*escape);
  #else
    return vec3(0.);
  #endif
}
