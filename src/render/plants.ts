import {DoubleSide,MeshStandardMaterial} from 'three'

// Midrib, arching side veins and the soft creases between them have
// the same local coordinates as the folded blades of the leaf mesh.
const veins=`
  float u=vLeaf.x*2.-1., y=vLeaf.y, x=abs(u);
  float a=max(.004,fwidth(u));
  float vein=1.-smoothstep(.013,.036+a,x);
  vein*=1.-smoothstep(.05,.34,a);
  float branch=y*6.7-1.35*x+.62*x*x+.054*u+.1*sin(y*11.);
  float stepWidth=max(.006,fwidth(branch));
  float ribs=1.-smoothstep(.016,.045+.72*stepWidth,abs(fract(branch+.5)-.5));
  ribs*=(1.-smoothstep(.063,.34,stepWidth))*smoothstep(.012,.12,x)*(1.-smoothstep(.48,.976,x));
  float crimp=sin(6.2831853*branch)*(.42+.58*cos(4.7*u+1.7));
  float trough=(.7*crimp+.36*sin(39.*u-24.*y))*sin(y*3.14159);
  float relief=.00046*vein+.00017*ribs+.000137*trough;
  float mottle=sin(66.*u+47.*y+1.51*cos(91.*y))+cos(143.*y-41.*u);
  mottle*=1.-smoothstep(.011,.065,a);
  diffuseColor.rgb*=1.+.021*mottle+.046*trough;
  diffuseColor.rgb+=diffuseColor.rgb*vec3(1.35,.636,.16)*(vein+.76*ribs);
  if(!gl_FrontFacing)diffuseColor.rgb*=vec3(1.28,1.176,1.04);
  roughnessFactor=clamp(.407+.044*trough+.028*mottle+.032*vein,.31,.59);
`

// Periodic along the circumference, with aperiodic puckering along
// the fruit. Dampen small creases at the two poles and in distant views.
const cuticle=`
  float fleck(vec2 p,float period){
    vec3 n=fract(vec3(mod(p.x,period),p.y,p.y+.3125)*vec3(.1031,.10611,.11827));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  float mottling(vec2 s,float period){
    vec2 u=s*period,i=floor(u),t=fract(u);
    t=t*t*(3.-2.*t);
    return mix(mix(fleck(i,period),fleck(i+vec2(1.,0.),period),t.x),
               mix(fleck(i+vec2(0.,1.),period),fleck(i+1.,period),t.x),t.y)-.5;
  }
`
const wax=`
  vec2 s=vec2(vLeaf.x,vLeaf.y*1.31+.043*sin(12.56637*vLeaf.x+vLeaf.y*3.71));
  float broad=mottling(s,7.);
  float scale=max(fwidth(s.x),fwidth(s.y));
  float visible=1.-smoothstep(.007,.033,scale);
  vec2 uvFine=s+vec2(.037*broad,.021*broad+.014*sin(s.x*31.41593));
  float micro=(mottling(uvFine,23.)+.35*mottling(uvFine,53.))*visible;
  float attenuation=smoothstep(.006,.073,vLeaf.y)*(1.-smoothstep(.79,1.,vLeaf.y));
  float relief=(.000276*micro+.00089*broad)*attenuation;
  diffuseColor.rgb*=.982+.065*micro+.102*broad;
  roughnessFactor=.397+.095*broad+.078*micro;
`

const contour=`
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 rx=cross(dy,normal),ry=cross(normal,dx);
  float jac=dot(dx,rx);
  normal=normalize(normal-sign(jac)*(dFdx(relief)*rx+dFdy(relief)*ry)/max(abs(jac),1.e-10));
`

export function plantMaterial(leaf:boolean,clock:{value:number},limited:boolean){
  const m=new MeshStandardMaterial({
    vertexColors:true,roughness:leaf?.409:.339,metalness:.008,side:DoubleSide,
  })
  m.name=leaf?'leaf':'fruit'
  m.customProgramCacheKey=()=>m.name+(limited?' simple':' detailed')
  m.onBeforeCompile=shader=>{
    const declare='varying vec2 vLeaf;\n'
    shader.uniforms.flowTime=clock
    // Forced air inside the growth chamber. The base stays attached
    // to its petiole. Only the free tip moves by a few millimetres.
    const airflow=leaf?`
      vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
      float phase=dot(p,vec3(7.2,11.86,23.62));
      float f=flowTime;
      float air=.68*sin(4.86*f+phase+.59*sin(f))+.27*sin(9.32*f+phase*1.22);
      float gust=.625+.346*sin(phase*.87-1.12*f);
      transformed+=objectNormal*(.00257*air*uv.y*uv.y*gust/max(.0001,length(modelMatrix[0].xyz)));
    `:''
    shader.vertexShader=declare+'uniform float flowTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLeaf=uv;
      ${airflow}
    `)
    const finish=leaf?veins:wax
    shader.fragmentShader=declare+(leaf?'':cuticle)+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${finish}
      ${limited?'':contour}
    `)
  }
  return m
}
