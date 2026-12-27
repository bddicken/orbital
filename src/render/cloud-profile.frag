varying vec2 coords;
uniform vec4 uOrigin;
uniform vec2 uSampling;
uniform sampler2D uCloud,uLayers,uConvection,uBillows,uNoise,uRelief;
float sat(float x){return clamp(x,0.,1.);}

void main(){
  vec2 uv=uOrigin.xy+uOrigin.zw*coords;
  uv.x=fract(uv.x);
  float latitude=abs(uv.y-.5)*180.;
  float lod=uSampling.y;
  vec4 model=textureLod(uLayers,uv,.36);
  float surfaceK=205.+model.a*127.5;
  // EUMETView IR10.8 is a display product. Estimate the clear-sky gray
  // value from GFS skin temperature. This empirical fit is not a calibrated
  // retrieval of brightness temperature or cloud-top pressure.
  float clear=clamp(106.+(275.-surfaceK)*1.37,34.,184.);
  float ir=255.*textureLod(uCloud,uv,max(0.,lod-2.15)).r;
  float mean=255.*textureLod(uCloud,uv,2.28+min(lod,0.)*.095).r;
  float valid=(1.-smoothstep(232.,251.,ir))*(1.-smoothstep(62.,73.,latitude));
  float diff=clamp((ir-clear)*valid,-26.,145.);
  float edges=clamp((ir-mean)*valid*.042,-.49,.674);
  float body=smoothstep(3.,35.,diff);
  float cold=smoothstep(19.,91.,diff);

  // Longitude repeats on integer cycles. Rotate and distort a second,
  // smaller scale of the MODIS samples to avoid aligning the cell walls.
  vec3 region=textureLod(uNoise,uv*vec2(7.,3.5),2.5).rgb-.5;
  vec3 cell=textureLod(uNoise,uv*vec2(43.,21.5),1.25).rgb-.5;
  vec2 q=uv*vec2(73.,36.5)+region.xy*.109+cell.yz*.016;
  vec3 large=textureLod(uBillows,q,max(0.,lod+1.35)).rgb-.5;
  vec2 r=vec2(213.*uv.x+132.*uv.y,132.*uv.x-213.*uv.y)+region.yx*.22+cell.xz*.047;
  vec3 small=textureLod(uBillows,r,max(0.,lod+3.09)).rgb-.5;
  float micro=small.r*.55+small.g*.37+cell.b*.24;
  float air=smoothstep(282.,303.,surfaceK);
  float field=mix(large.g,large.r,sat(.76*air+.27+region.r));
  float relief=field*.65+micro*.66+cell.g*.27;
  float oceanLid=.70*model.r+.084*model.g+.17*body+.19*edges+.066;
  // Wind-blown low decks and marine cells sit between 0.6 and 3 km.
  float low=smoothstep(.251,1.011,oceanLid+relief*.96+edges*.22);
  low*=smoothstep(.044,.224,oceanLid+.06+micro*.18);
  // Even under overcast the top is not a plane. Keep room for turbulent
  // variations in the UNORM field instead of saturating whole decks.
  low*=.807+.266*relief+.114*micro+.05*body-.112*smoothstep(.54,.92,model.b);
  // The volume above the deck is allowed to become a deep convective
  // column when both the brightness and model show high, thick clouds.
  float precip=max(.87*model.g,.35*model.b+.22*model.r*model.b);
  float upper=max(.712*cold+.261*body,precip*.66+.308*body);
  float rolls=large.r*.61+large.g*.297+micro*.466+cell.x*.24;
  float puffs=rolls*.783+edges*.294;
  float density=smoothstep(.245,.954,upper+puffs)*(.818+.27*puffs+.174*micro);
  density*=smoothstep(.112,.363,upper);
  float inferred=max(0.,diff)*.095;
  float nominal=2.35+model.g*2.15+model.b*3.91;
  float h=mix(nominal,max(3.08,inferred+1.12),.66+.32*cold);
  h+=puffs*(3.21+2.33*air)+region.g*1.13+micro*.68;
  // Height from the infrared anomaly is relative to local terrain.
  // Lift low decks over a plateau and merge them with the mid-level field.
  float terrain=max(0.,(textureLod(uRelief,uv,.0).r*255.-20.)/235.);
  float base=pow(.2+2.8*terrain,2.)-.04;
  float mountain=smoothstep(.53,2.21,base);
  h+=base*.82;
  h=mix(h,base+2.,mountain*low*(1.-density));
  // The infrared image locates active cells. The coincident forecast
  // constrains the pressure altitude and depth of a rising column.
  // Decode the heights after filtering so clear neighbours fade cover.
  vec4 cellData=textureLod(uConvection,uv,.0);
  float cover=cellData.r*cellData.r;
  float top=20.*cellData.g/max(.004,cellData.r);
  float bottom=max(base,8.*cellData.b/max(.004,cellData.r));
  float tropopause=20.*cellData.a;
  float tower=smoothstep(.048,.438,cover)*smoothstep(2.8,8.6,top-bottom);
  tower*=smoothstep(9.,63.,diff)*valid;
  float lid=tower*smoothstep(.52,.87,top/max(6.,tropopause));
  // Outflow spreads near the stable layer. The coldest parts of the
  // cloud keep a narrow opaque updraft and can rise above the anvil.
  float core=smoothstep(-.015,.365,.72*puffs+.334*edges+.41*micro+.123*model.g);
  float dome=smoothstep(.11,.37,puffs*.77+edges*.283+micro*.27);
  float sheet=min(tropopause,max(top,h-.426)+.58)+.68*rolls+.39*micro;
  h=mix(h,top+.67+2.87*puffs+.69*micro,.712*tower);
  h=mix(h,sheet+1.81*dome,lid);
  float coreMass=sat((.861-(bottom+.72)/max(2.,h))/.61);
  float column=mix(.291+.086*body+.156*rolls,coreMass,core);
  density=mix(density,column,lid);
  low=max(low,core*tower*(1.-smoothstep(1.2,3.,bottom))*.844);
  h=clamp(h,2.58,16.32);
  density=max(density,.83*low*mountain);
  low*=1.-mountain;
  // Thin high ice, independent of the low deck. Broad fronts transition
  // into optically thin streaks, then break up in the clear air beyond.
  float ice=large.b*.94+small.b*.474+cell.x*.325;
  float veil=sat(.733*model.b+.217*body+.304*cold-.066);
  veil*=sat(.428+ice+.346*edges+.288*body);
  veil*=smoothstep(.048,.349,model.b+.514*body+.333*ice);
  veil=max(veil,lid*(.63+.24*ice));
  gl_FragColor=vec4(low,h/17.,density,veil);
}

