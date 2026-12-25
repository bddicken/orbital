vec3 throughFilm(vec3 n,vec3 transmit){
  #if NUM_DIR_LIGHTS > 0
    float back=max(0.,-dot(n,directionalLights[0].direction));
    float visible=1.;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      visible=solarVisibility;
    #endif
    return back*transmit*directionalLights[0].color*visible;
  #else
    return vec3(0.);
  #endif
}
