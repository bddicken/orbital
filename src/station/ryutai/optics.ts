import cell from './cell.json'

// Work in the meridian plane of the physical cell, with 15 mm as
// unit length. The overview camera sees a mirror image of the bridge.
const [a,b,c,d,e]=cell.profile
const common=`
  uniform int mode;
  const float IOR=1.40;
  const vec2 frame=vec2(4.58,3.435);
  const vec2 center=vec2(.567,.504);
  const vec2 front=vec2(.494,.52);
  const vec2 field=vec2(3.13,2.3475);
  const float tilt=.27563736;   // sin(16 degrees)
  const float axis=.961261696;
  const float offset=57./15.;
  float radiusAt(float x){
    float t=x*x;
    return 1.-(1.-t)*(${a}+t*(${b}+t*(${c}+t*(${d}+t*${e}))));
  }
`

export const backdropVertex=`
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`

export const backdropFragment=common+`
  varying vec2 coord;
  uniform sampler2D surfaceTemp;
  float line(float x,float w){return exp(-abs(x)/w);}
  float stop(float x,float d){return 1.-smoothstep(d-.005,d+.005,abs(x));}
  float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00583))));}

  vec3 overview(vec2 p){
    float y=p.y,x=p.x,h=abs(y);
    float r=radiusAt(clamp(x,-1.,1.));
    vec3 cool=vec3(.73,.929,1.17),warm=vec3(1.,.31,.15);
    float illum=.25+.75*stop(x,1.34);
    vec3 color=vec3(.034,.041,.045)+warm*(.068*y*y+.27*line(x-1.232,.155));
    color+=cool*(.79*line(y-1.28,.062)+.173*line(h-1.413,.065))*illum;
    color+=warm*(.79*line(y+1.234,.057)+.51*line(y+1.408,.032))*illum;
    // Ground barrel of the cooled piston and the hot ITO end window.
    float k=x>0.?1.:-1.;
    float z=abs(x);
    float flange=1.+.336*smoothstep(1.11,1.163,z)-.47*smoothstep(1.25,1.34,z);
    float ray=y/flange;
    if(z>=1.&&h<flange){
      float band=sin(66.*z)*.041+.039*cos(267.*z);
      float glint=.12+.83*smoothstep(.14,.43,cos(14.*z-.65*k)+.34*ray);
      glint*=.547+.453*line(z-1.152,.52);
      vec3 raw=vec3(.074,.079,.087)*(.85+band);
      raw+=cool*(1.23*line(ray+.288,.042)+.88*line(ray-.729,.035)+.43*line(ray-.085,.03));
      raw+=warm*(.331*line(ray-.952,.132)+.59*line(ray+.887,.069));
      raw+=mix(warm,cool,.31)*(.417*line(z-1.058,.037)+.608*line(z-1.196,.012));
      raw*=glint+.18*line(abs(ray)-.95,.085);
      raw+=vec3(.05,.055,.052);
      raw+=vec3(.65,.82,.91)*line(ray-.408,.017)*stop(z-1.429,.29);
      raw+=warm*(.78*line(y+.779,.147)*line(z-1.372,.281)+.441*line(x-1.61,.147));
      raw+=cool*.721*line(y+.311,.04)*line(x+1.273,.183);
      raw+=vec3(.272,.22,.135)*step(.73,glint)*line(z-1.197,.121);
      raw+=mix(warm,cool,.73)*line(z-1.339,.012)*line(abs(y)-.52,.457);
      raw*=1.-.946*smoothstep(1.5,2.149,z);
      raw+=vec3(.241,.235,.164)*stop(z-1.074,.055)*step(0.,k);
      raw+=cool*.59*line(z-1.016,.007);
      color=raw;
    }
    if(x< -1.43){
      float wire=.054+.178*y*y+.18*smoothstep(.63,1.,y);
      vec3 shadow=vec3(.039,.041,.048)+warm*.759*line(x+1.56+wire,.019);
      color=mix(color,shadow,stop(x+1.637+wire,.081)*stop(y,1.113));
    }
    // The meniscus turns the strip-light and copper reflections into
    // curved caustics, with much brighter edges at grazing incidence.
    if(z<1.&&h<r){
      float u=y/r;
      float g=sqrt(max(0.,1.-u*u));
      float beta=asin(u)-asin(u/IOR);
      float exitAngle=2.*asin(u/IOR)-asin(u);
      vec3 glass=vec3(.073,.091,.121);
      glass+=vec3(.06,.058,.039)*g;
      glass+=cool*(1.46*line(u+.396,.014)+.938*line(u-.769,.041)+.36*line(u-.645,.01));
      glass+=warm*(.53*line(exitAngle+.24,.027)+.217*line(exitAngle-.146,.033));
      glass+=vec3(.39,.55,.61)*pow(abs(cos(7.2*beta)),12.)*.27;
      glass+=cool*1.42*line(h-r+.017,.014);
      glass+=cool*.452*line(h-r+.046,.018);
      glass+=mix(cool,warm,.39)*.718*line(z-.986,.016);
      glass+=vec3(.34,.22,.166)*line(z-.895,.017)*(.22+abs(u));
      glass+=cool*1.6*line(u-.792,.125)*line(x-.17,.28);
      glass+=warm*.961*line(u+.867,.084)*line(x-.133,.531);
      color=glass*(.871+.05*x+.004*cos(300.*y));
    }
    color+=cool*.478*line(y-1.307,.066)*line(x+.113,.385);
    color+=mix(cool,warm,.54)*.312*line(h-r,.067)*stop(x,1.076);
    color+=warm*(.56*line(y+1.293,.11)*line(x+.026,.85)+.75*line(x-1.56,.21)*line(y+1.077,.53));
    color+=cool*.79*line(x+.316,.48)*line(y-1.185,.056);
    color*=.47+.53*stop(x-.159,1.794);
    color*=1.-.78*smoothstep(1.315,1.579,h);
    color+=vec3(.434,.394,.35)*.653*stop(y+1.584,.103)*line(x-.27,.52);
    color+=cool*.514*line(y-1.512,.031)*line(x-.29,.467);
    return color;
  }

  vec3 axial(vec2 p){
    // Intersect the viewing ray with both discs. The rear disc
    // is seen through the oil, at reduced apparent depth.
    float f=offset*axis/(offset*axis+tilt*p.y);
    vec2 nearPlane=vec2(p.x,p.y/axis)*f;
    float r=length(nearPlane);
    float rim=length(nearPlane*1.106+vec2(.0,.066));
    float yy=(offset*p.y+(2./IOR)*(axis*p.y+tilt*offset))/(offset*axis+tilt*p.y);
    float farRadius=length(vec2(p.x*(offset+2.*axis/IOR-tilt*yy)/offset,yy));
    float steel=.17+.83*pow(abs(dot(normalize(p+vec2(.01)),normalize(vec2(.636,.771)))),11.);
    float c=.039+.57*line(r-1.098,.035)*steel+.53*line(r-1.217,.025)*steel;
    c+=.22*line(r-1.431,.061)*steel;
    if(r<1.021){
      c=.112+.025*cos(r*5.)+.077*line(abs(p.x)-.711,.28);
      c+=.328*line(farRadius-.592,.012)+.16*line(farRadius-.61,.032);
      c+=.33*line(farRadius-.984,.017)+.116*line(farRadius-.955,.051);
      c+=.125*line(rim-.98,.015);
      c*=1.-.38*stop(farRadius,.561);
    }
    c+=steel*(1.79*line(r-1.,.013)+.384*line(r-1.,.103));
    c+=.175*line(rim-.989,.028);
    c+=.335*line(r-1.315,.036)*line(p.x-.7,.72);
    c+=.351*line(r-1.323,.018)*line(p.y+.439,.31);
    c+=.247*line(p.x+1.15,.139)*line(p.y-.851,.172);
    return vec3(c);
  }

  vec3 infrared(vec2 p){
    float x=p.x;
    float r=radiusAt(clamp(x,-1.,1.));
    float signal=texture2D(surfaceTemp,vec2(.5-.5*x,.5)).r;
    float aperture=1.-smoothstep(r-.017,r+.028,abs(p.y));
    aperture*=1.-smoothstep(.984,1.016,abs(x));
    float outside=.088+.047*x+.036*p.y+.178*line(x-.871,.66);
    float c=mix(outside,.117+.836*signal,aperture);
    c+=.22*line(x-1.07,.08)*line(abs(p.y)-.69,.31);
    return vec3(c);
  }

  void main(){
    vec2 p=(coord-center)*frame;
    p.y+=.021*p.x-.004;
    vec3 color;
    if(mode==0)color=overview(p);
    else if(mode==1)color=axial((coord-front)*field);
    else color=infrared(p*.821);
    vec2 k=coord-.5;
    float vignette=1.-.65*dot(k,k);
    float noise=grain(floor(coord*vec2(704.,480.)));
    color=max(color*vignette+(.053*noise-.021),0.);
    gl_FragColor=vec4(pow(color,vec3(2.2)),1.);
  }`

export const particleVertex=common+`
  attribute float seed;
  uniform float pixels;
  varying vec3 power;
  varying float blur;
  void main(){
    vec2 c;
    float scale;
    float energy=.66+.34*sin(seed*1.28+26.3*position.y+41.23*position.x);
    if(mode==0){
      // Side camera through a cylindrical interface. Solve Snell's law
      // for the exit height with a few bounded Newton steps. Reject
      // a ray that cannot emerge towards this camera.
      float radius=radiusAt(position.x);
      float y=position.y/radius,z=position.z/radius;
      float h=clamp(y*IOR/(1.+(IOR-1.)*z),-.997,.997);
      float diff=0.;
      for(int i=0;i<4;i++){
        float frontZ=sqrt(1.-h*h);
        float beta=asin(h)-asin(h/IOR);
        float t=tan(beta);
        diff=h-(frontZ-z)*t-y;
        float slope=1.+t*h/frontZ-(frontZ-z)*(1.+t*t)*(1./frontZ-1./sqrt(IOR*IOR-h*h));
        h=clamp(h-diff/max(.2,slope),-.995,.995);
      }
      c=center+vec2(-position.x,h*radius)/frame;
      float valid=1.-smoothstep(.006,.052,abs(diff));
      float focus=1.-smoothstep(.23,.97,abs(position.z-.11));
      vec3 hue=.53+.47*cos(seed+vec3(.12,2.12,4.17)+5.6*position.y);
      power=(hue+.16)*(.24+.48*focus)*energy*valid;
      blur=.41+.39*focus;
      scale=(4.12-1.51*focus)*pixels/frame.x;
    }else{
      // Oblique stereo camera through the flat entrance window.
      float d=(position.x+1.)/IOR;
      float projection=offset/(offset+d*axis-position.y*tilt);
      c=front+vec2(position.z,position.y*axis-d*tilt)*projection/field;
      vec2 p=(c-front)*field;
      float r=length(vec2(p.x,p.y/axis))*offset*axis/(offset*axis+tilt*p.y);
      float visible=1.-smoothstep(.957,1.017,r);
      float focus=1.-.68*abs(position.x);
      blur=.58+.329*focus;
      power=vec3(.96,1.,1.04)*(.445+.64*focus)*energy*visible;
      scale=(3.57-.89*focus)*pixels*projection/field.x;
    }
    gl_Position=vec4(c*2.-1.,0.,1.);
    gl_PointSize=max(2.,scale);
  }`

export const particleFragment=`
  varying vec3 power;
  varying float blur;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    float value=exp(-6.04*r*blur)*(1.-smoothstep(.68,1.,r));
    gl_FragColor=vec4(power*value,1.);
  }`
