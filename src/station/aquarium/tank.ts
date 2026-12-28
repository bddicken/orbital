import {
  BoxGeometry,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,
  Group,InstancedMesh,Matrix4,Mesh,PerspectiveCamera,ShaderMaterial,Vector3,
} from 'three'
import type {XYZ} from '../layout'
import {Medaka} from './medaka'

export interface TankAnchor {
  at:XYZ
  normal:XYZ
  up:XYZ
}

// The onboard cameras look into opposite sides of two sealed cells.
// Dimensions here are millimetres. The end plates and rails are opaque,
// the face towards the camera stays clear.
function lining(sign:number){
  const p:number[]=[],n:number[]=[],c:number[]=[],indices:number[]=[],finish:number[]=[]
  const color=new Color(),box=new BoxGeometry()
  const vertex=(x:number,y:number,z:number,a:number,b:number,d:number,shine:number)=>{
    p.push(x,y,z)
    n.push(a,b,d)
    c.push(color.r,color.g,color.b)
    finish.push(shine)
  }
  function plate(at:XYZ,size:XYZ,dye:number,shine=.32){
    const offset=p.length/3
    const {position,normal}=box.attributes
    color.set(dye)
    for(let i=0;i<position.count;i++){
      vertex(position.getX(i)*size[0]+at[0],position.getY(i)*size[1]+at[1],position.getZ(i)*size[2]+at[2],
        normal.getX(i),normal.getY(i),normal.getZ(i),shine)
    }
    for(const idx of box.index!.array)indices.push(offset+idx)
  }
  // Sharp edges at the steps, smoothly interpolated highlights around
  // the collars. Height is measured into the cell from its mounting face.
  function turned([x,y,z]:XYZ,face:'rear'|'top'|'end'|'base',
    section:[number,number][],dye:number,shine:number,count=24){
    color.set(dye)
    for(let j=1;j<section.length;j++){
      const [a,h]=section[j-1],[b,k]=section[j]
      const length=Math.hypot(b-a,k-h),radial=(k-h)/length,axial=(a-b)/length
      const start=p.length/3
      for(let i=0;i<count;i++){
        const t=2*Math.PI*i/count,u=Math.cos(t),v=Math.sin(t)
        for(let step=j-1;step<=j;step++){
          const [r,d]=section[step]
          if(face==='top')vertex(x+r*u,y-d,z+r*v,radial*u,-axial,radial*v,shine)
          else if(face==='base')vertex(x+r*u,y+d,z-r*v,radial*u,axial,-radial*v,shine)
          else if(face==='end')vertex(x-sign*d,y+r*v,z+sign*r*u,-sign*axial,radial*v,sign*radial*u,shine)
          else vertex(x+r*u,y+r*v,z+d,radial*u,radial*v,axial,shine)
        }
        const m=start+2*i,o=start+2*((i+1)%count)
        if(a)indices.push(m,o,m+1)
        if(b)indices.push(m+1,o,o+1)
      }
    }
  }

  // The dark divider stands behind the water connections. Clear
  // acrylic rails in the two lower corners catch the upper lights.
  plate([0,0,-36.65],[154,73,3.3],0x070805,.005)
  plate([0,-35.7,0],[154,1.4,72],0x373a33,.82)
  plate([0,35.8,0],[154,1.6,72],0xadae9e,.37)
  for(const s of [-1,1]){
    plate([76.2*s,0,0],[2.4,75,75],sign*s>0?0x4f514c:0x555750,.39)
    plate([62*s,0,-33.2],[12,69,4.2],0x33352f,.77)
    plate([55.9*s,0,-31.1],[1.3,69,1.5],0x52534b,.87)
    for(const y of [-20,18])plate([67*s,y,-30.8],[21,1.5,1.04],0x6e7065,.68)
    for(const k of [-1,1]){
      plate([74.66*s,0,27*k],[1.2,70,5],0x343731,.21)
      plate([74.04*s,0,27*k-2],[.31,70,.54],0xa0a498,.8)
      plate([0,34.6*s,32.3*k],[151,2,5.6],0x55584f,.6)
      plate([0,33.7*s,30.1*k],[151,1,.91],0xbebdb2,.92)
      plate([71.5*k,34.75*s,0],[6,2,70],0x6e736b,.46)
    }
    // Glazed edge and gasket just inside the front window rim.
    plate([0,36.4*s,36.65],[148,3,2.1],0x696e63,.92)
    plate([0,36.2*s,38.8],[148,3.5,2.28],0x41443b,.67)
    plate([0,36.36*s,40.89],[148,3.53,2],0x8b8c81,.94)
    for(const x of [38,51,64]){
      plate([x*s,-34.6,0],[2.2,1.1,57],0x30322e,.52)
      plate([(x-.9)*s,-34.05,0],[.45,.24,57],0x8b9186,.86)
    }
    for(const z of [21,27]){
      plate([0,-34.6,z*s],[73,1,2.6],0x686a5e,.55)
      plate([0,-34,z*s+.98],[73,.48,.59],0xacb0a1,.81)
    }
  }
  // Twin seats under the transparent lower plate and a shallow
  // collar on the outside end. Both cameras face the divider.
  for(const s of [-1,1]){
    const boss:XYZ=[12*s,-35,7.5]
    turned(boss,'base',[[10.6,-.1],[10.5,.67],[9.7,1.02],[8.9,1.02],[8.5,.49],[0,.49]],0x6f7365,.74,20)
    plate([31.5*s,-34.4,0],[5.2,1.52,42],0x242724,.53)
    plate([29*s,-34.25,0],[.72,1.59,42],0x6d7063,.92)
  }
  plate([0,-34.43,-12],[55,.97,10.6],0x64655c,.6)
  plate([0,-33.94,-7.2],[55,.43,.65],0x898b80,.86)
  plate([0,-34,6],[1.46,.56,25],0x929281,.92)
  const end:XYZ=[75*sign,-19,-14]
  turned(end,'end',[[8.7,-.2],[8.7,.74],[7.5,1.72],[6.2,1.72],[5.3,1.26],[0,1.23]],0x84867a,.98,20)
  // Return connection visible just below the circular cover.
  const rear:XYZ=[7*sign,24,-35]
  turned(rear,'rear',[[12.6,0],[12.6,.55],[11.5,1.75],[10.4,1.75],[9.7,.6],[8.9,.69]],0x6d6e65,.94,24)
  turned(rear,'rear',[[9.1,.2],[8.8,.78],[7.7,1.03],[0,.95]],0x22231f,.44)
  plate([0,-30.3,-33.5],[142,9.4,3.7],0x353630,.5)
  plate([0,-25.6,-31.5],[139,1.5,2.2],0x625f50,.87)
  plate([-37.5*sign,-18.6,-33.1],[44,16,4],0x343631,.31)
  plate([-37.5*sign,-10.6,-30.9],[43,.9,1.7],0x757a72,.78)
  plate([-37.5*sign,-18.5,-30.4],[12,14,1.5],0x5e6156,.45)
  for(const x of [-50,-25]){
    const at:XYZ=[x*sign,-18.6,-31.1]
    turned(at,'rear',[[6.1,-.2],[6.1,.7],[5.4,1.3],[4.7,1.3],[4.3,.9],[4.3,.3]],0x86887d,.92,20)
    turned(at,'rear',[[4.45,.2],[4.17,.84],[0,.84]],0x595a54,.64,16)
  }
  for(const x of [-51,-27,0,25,50]){
    turned([x*sign,-29,-31.74],'rear',[[2.3,0],[2.2,.73],[1.1,.88],[.8,.32],[0,.32]],0x97978e,.91,10)
  }

  // Recessed circular fitting and concentric seals in the lamp cover.
  const port:XYZ=[sign*24,35,3]
  turned(port,'top',[[21,-.3],[20.7,1.1],[19.5,2.3],[18.5,2.3],[18.4,1.86],[17.6,1.86],[17.5,2.4],[16.4,2.3],[15.4,1.5],[15.4,0]],0x878980,.96,32)
  turned(port,'top',[[15.55,0],[15.55,.96],[14.2,1.36],[13.65,1.36],[13.4,.75]],0x434638,.95,30)
  turned(port,'top',[[13.6,0],[13.6,.54],[12.3,.83],[0,.83]],0x0a0c0a,.15,28)
  turned([sign*26,34,9],'top',[[1.12,-.4],[1.12,.32],[.56,.56],[.46,.02],[0,.02]],0x77796f,.78,12)

  // Five by four openings in the tray opposite the circular fitting.
  // The partitions cast alternating strips of shadow on the inserts.
  const ivory=0xc5c0a6
  const at=(x:number)=>sign*(x-26)
  plate([at(0),33.1,1],[44.4,4.05,37.4],ivory,.23)
  for(const i of [1,2,3,4,5,6]){
    const x=at((i-3.5)*8.6)
    plate([x,30.31,1],[1.21,1.92,36.6],0x727363,.37)
    if(i<6){
      const center=at((i-3)*8.6)
      turned([center,30.6,19.12],'rear',[[.68,0],[.68,.63],[0,.63]],0x494740,.74,8)
    }
  }
  for(let j=0;j<5;j++)plate([at(0),30.62,1+(j-2)*9],[44.4,1.42,1.06],0x777766,.46)
  for(const [x,z] of [[1,0],[1,1],[0,1],[1,2],[0,2]]){
    turned([at(x*8.6),31.1,(1.5-z)*9+1.2],'top',[[3.54,0],[3.5,.54],[0,.54]],0x20211d,.28,16)
  }
  plate([at(0),32.06,19.04],[44.4,5.54,1.3],0x83816e,.44)
  plate([at(-6),34.1,28.2],[2.8,1.49,11.4],0xb17d23,.21)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(p,3))
  geometry.setAttribute('normal',new Float32BufferAttribute(n,3))
  geometry.setAttribute('color',new Float32BufferAttribute(c,3))
  geometry.setAttribute('finish',new Float32BufferAttribute(finish,1))
  geometry.setIndex(indices)
  return geometry
}

const vertexShader=`
attribute float finish;
varying vec3 localEye;
varying vec3 point;
varying vec3 axis;
varying vec3 tint;
varying float polish;
void main(){
  point=position;
  axis=normal;
  tint=color;
  polish=finish;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  localEye=(-mv.xyz*mat3(modelViewMatrix));
  gl_Position=projectionMatrix*mv;
}`
const fragmentShader=`
varying vec3 localEye;
varying vec3 point;
varying vec3 axis;
varying vec3 tint;
varying float polish;
uniform vec3 centers[5];
uniform vec3 headings[5];
uniform float handed;

// The diffuser runs along the top of the enclosure. Its narrow
// reflections spread across the acrylic, but stay sharp on the collars.
float strip(vec3 p,vec3 r,float gloss){
  vec2 hit=p.xz+r.xz*((35.-p.y)/max(.03,r.y));
  float width=mix(11.,1.8,gloss);
  float line=abs(abs(hit.y)-23.)/width;
  float led=exp(-line*line)*(1.-smoothstep(52.,68.,abs(hit.x)));
  return led*smoothstep(.02,.27,r.y);
}
void main(){
  vec3 n=normalize(axis);
  vec3 eye=normalize(localEye);
  vec3 travel=reflect(-eye,n);
  vec3 gap=abs(abs(point)-vec3(75.,35.,35.));
  float joint=min(min(max(gap.x,gap.y),max(gap.x,gap.z)),max(gap.z,gap.y));
  float ao=1.-.73*exp(-joint*.21);
  float high=smoothstep(2.,35.,point.y);
  float latch=abs(length(point.yz+vec2(19.,14.))-7.6);
  float edge=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
  vec3 L=normalize(vec3(-handed*12.,37.,24.)-point*vec3(.34,.74,.78));
  float direct=max(0.,dot(n,L));
  vec3 beam=vec3(1.,.965,.817);
  float diffuser=exp(-.05*abs(25.-point.z));
  vec3 result=tint*(vec3(.052,.052,.063)+beam*(.31*direct+.12*high+.23*diffuser*high));
  float glint=pow(max(0.,dot(travel,L)),mix(14.,86.,polish));
  // Highlights from the acrylic front window sweep around the
  // turned connections and graze the sides of the enclosure.
  vec3 hinge=normalize(vec3(-handed*.71,.36,1.));
  float glimmer=pow(max(0.,dot(hinge,travel)),69.);
  float crossbar=exp(-28.*abs(travel.y-.45))*smoothstep(-.3,.64,travel.z);
  result+=beam*polish*polish*(.51*glimmer+.63*crossbar);
  float led=strip(point,travel,polish);
  result+=beam*(.025+polish*polish)*(glint*1.1+led*(.029+.24*polish));
  result+=vec3(.035,.038,.041)*edge*(polish+.25);
  // The top frame picks up the light of the strips through its edges.
  // The dark insert absorbs the light at the centre of the fitting.
  if(point.y>24.){
    float rim=abs(length(point.xz-vec2(24.*handed,3.))-18.);
    float inlet=(.051+1.49*diffuser)*exp(-.98*rim);
    float flare=exp(-.019*pow(abs(point.x*handed-8.),2.))*smoothstep(5.,16.,point.z);
    float cut=step(0.,-point.x*handed);
    float q=sin(.121*point.x+.55)*sin(.42*point.z);
    result+=beam*(inlet*polish+.89*diffuser*tint*(.9+.1*q)+.74*flare*polish);
    if(point.y<32.&&cut>.5&&abs(point.z)<20.){
      float inset=smoothstep(30.04,31.02,point.y);
      result*=.48+inset*.64;
      result+=tint*beam*inset*(.99+.33*q)*max(0.,-n.y);
    }
  }
  if(point.y< -33.){
    vec2 cell=abs(point.xz);
    float floorLight=exp(-.0013*cell.x*cell.x-.0018*cell.y*cell.y);
    float edgeLight=exp(-.5*abs(point.z-21.));
    float line=exp(-.46*abs(cell.x-41.))*exp(-.05*cell.y);
    // Where the polished base reflects the rear rail, the water
    // connections break the reflected strip into two dim echoes.
    vec2 back=point.xy+travel.xy*((point.z+31.)/max(.1,-travel.z));
    float socket=abs(length(vec2(abs(back.x*handed+37.5)-12.5,back.y+18.6))-5.6);
    float highlight=.14*exp(-abs(back.y+25.6))+.073*exp(-.53*socket);
    float rim=abs(length(vec2(cell.x-12.,point.z-7.5))-9.7);
    result+=beam*polish*(.06*edgeLight+.079*line+.16*exp(-1.6*rim)*floorLight+highlight);
    result+=beam*floorLight*vec3(.105,.096,.071);
    result+=beam*led*edge*.22;
  }
  if(abs(point.x)>52.){
    float rail=exp(-.053*pow(abs(abs(point.x)-60.),2.));
    float seam=exp(-.29*abs(abs(point.z)-24.));
    float end=smoothstep(71.,74.,point.x*handed)*exp(-1.4*latch);
    float edgeLight=pow(max(0.,dot(travel,normalize(vec3(-.6*handed,.65,.65)))),28.);
    result+=beam*polish*(rail*(.014+.28*high*diffuser)+.024*seam+.62*end*(.12+edgeLight));
  }
  // Broad shadow from the moving fish. Project their longitudinal
  // axes onto each surface, with a wider penumbra away from the body.
  for(int i=0;i<5;i++){
    vec3 delta=centers[i]-point;
    float t=clamp(dot(delta,headings[i]),-8.,8.);
    vec3 v=delta-t*headings[i];
    float h=max(0.,dot(v,L));
    vec3 across=v-h*L;
    float radius=3.5+.39*h;
    float blocked=exp(-dot(across,across)/(radius*radius));
    float contact=exp(-dot(v,v)*.008);
    ao*=max(.07,1.-.47*contact-.62*blocked/(1.+.059*h));
  }
  float fleck=fract(52.982*fract(dot(point,vec3(6.768,.5632,1.74))));
  result*=.945+.11*fleck;
  gl_FragColor=vec4(result*ao+vec3(.0011,.0013,.0014),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
// Use a 4:3 camera frame. A 10 mm reference at the centre of the
// tank spans 44 pixels in the full resolution feed.
export const sensor={width:640,height:480,scale:44}
// Matches the CCD mounting centre in tools/interior/fittings/aquatic.ts.
const lens=108
const fov=360/Math.PI*Math.atan(sensor.height*5/(sensor.scale*lens))
const spin=new Matrix4()
const axis=new Vector3(),up=new Vector3(),horizon=new Vector3()

export class Tank{
  readonly root=new Group()
  readonly camera=new PerspectiveCamera(fov,sensor.width/sensor.height,.004,.21)
  readonly school:Medaka
  constructor(parent:Group,anchor:TankAnchor,index:number){
    const body=this.root
    body.position.set(...anchor.at)
    axis.set(...anchor.normal)
    up.set(...anchor.up)
    body.quaternion.setFromRotationMatrix(spin.makeBasis(horizon.crossVectors(up,axis),up,axis))
    body.name='Aquarium '+(index+1)
    body.scale.setScalar(.001)
    const school=this.school=new Medaka(index?32098:29843)
    const uniforms={
      centers:{value:school.group.fish.map(f=>f.position)},
      headings:{value:school.group.fish.map(f=>f.forward)},
      handed:{value:index?-1:1},
    }
    const shell=new Mesh(lining(index?-1:1),new ShaderMaterial({
      vertexShader,fragmentShader,uniforms,vertexColors:true,side:DoubleSide,
    }))
    shell.name='Filter and feeder'
    // The polished base and lamp cover pick up very faint moving
    // reflections. Clip each mirrored ray to its finite reflecting
    // rectangle, and reuse the live school's instance and pose buffers.
    const mirror=school.mesh.material.clone()
    mirror.uniforms.side={value:1}
    mirror.depthTest=false
    mirror.depthWrite=false
    mirror.defines={REFLECTED:1}
    mirror.uniforms.lens={value:lens}
    mirror.uniforms.handed=uniforms.handed
    for(const side of [-1,1]){
      const m=side===1?mirror:mirror.clone()
      m.uniforms.side.value=side
      const image=new InstancedMesh(school.mesh.geometry,m,school.mesh.count)
      image.instanceMatrix=school.mesh.instanceMatrix
      image.scale.y=-1
      image.position.y=side*70
      image.frustumCulled=false
      image.layers.set(2)
      image.renderOrder=-3
      body.add(image)
    }
    this.camera.layers.enable(2)
    school.mesh.renderOrder=-2
    body.add(shell,school.mesh)
    parent.add(body)
  }
  aim(){
    const body=this.root,camera=this.camera
    body.updateWorldMatrix(true,false)
    body.getWorldQuaternion(camera.quaternion)
    camera.position.set(0,0,lens).applyMatrix4(body.matrixWorld)
    camera.updateMatrixWorld()
    return camera
  }
}
