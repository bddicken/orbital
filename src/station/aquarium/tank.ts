import {
  BoxGeometry,BufferGeometry,Color,CylinderGeometry,DoubleSide,Float32BufferAttribute,
  Group,InstancedMesh,Matrix4,Mesh,PerspectiveCamera,ShaderMaterial,TorusGeometry,Vector3,
} from 'three'
import type {XYZ} from '../layout'
import {Medaka} from './medaka'

export interface TankAnchor {
  at:XYZ
  normal:XYZ
  up:XYZ
}

// Build the actual fittings inside both observation cells in mm. The
// cameras can resolve parts that are subpixel from the cabin aisle.
function lining(sign:number){
  const p:number[]=[],n:number[]=[],c:number[]=[],indices:number[]=[]
  const color=new Color(),v=new Vector3()
  const box=new BoxGeometry(),cylinder=new CylinderGeometry(1,1,1,32)
  const seal=new TorusGeometry(12,.94,8,36).rotateX(Math.PI/2)
  function part(shape:BufferGeometry,at:XYZ,size:XYZ,dye:number){
    const offset=p.length/3
    const {position,normal}=shape.attributes
    color.set(dye)
    for(let i=0;i<position.count;i++){
      p.push(position.getX(i)*size[0]+at[0],position.getY(i)*size[1]+at[1],
        position.getZ(i)*size[2]+at[2])
      v.set(normal.getX(i)/size[0],normal.getY(i)/size[1],normal.getZ(i)/size[2]).normalize()
      n.push(v.x,v.y,v.z)
      c.push(color.r,color.g,color.b)
    }
    for(const idx of shape.index!.array)indices.push(offset+idx)
  }
  const plate=(a:XYZ,s:XYZ,dye:number)=>part(box,a,s,dye)
  // Dark centre partition, outlet end and the clamped rims of the
  // acrylic end plates. Its clear viewing face is open to the CCD.
  plate([0,0,-36.65],[154,73,3.3],0x1b2a30)
  plate([0,-35.7,0],[154,1.4,72],0x84918e)
  plate([0,35.8,0],[154,1.6,72],0xaaa898)
  for(const x of [-62,-55,-48,43,50,57]){
    plate([x*sign,-34.7,0],[1.83,.89,57],0x555f5f)
    plate([x*sign-.87,-34.32,0],[.44,.17,57],0xbdbfaf)
  }
  for(const z of [-25,-18,18,25]){
    plate([0,-34.6,z],[76,.61,1.76],0xa6ab9e)
    plate([0,-34.5,z-1],[77,.62,.42],0x556869)
  }
  plate([0,-24.8,-34],[145,20,2],0x525e62)
  plate([0,28.6,-34],[145,12,2],0x344143)
  for(const s of [-1,1]){
    const end=sign*s>0
    plate([76.2*s,0,0],[2.4,75,75],end?0x70878b:0x95a6ab)
    for(const z of [-29.2,29.2]){
      plate([74.55*s,0,z],[1,70,4],0x3b4847)
      plate([73.98*s,0,z-.5],[.27,70,1],0xe8e9e3)
      plate([66.5*s,0,-34],[5,70,2.9],0x727e7f)
    }
    for(const k of [-1,1]){
      plate([0,s*34.5,32.6*k],[151,2.3,4.8],0x93a3a1)
      plate([0,s*33.76,30.6*k],[151,1.2,.86],0xe0e6e8)
      plate([71.2*k,34.69*s,0],[5.1,2,70],0xa7aaa3)
      plate([69.56*k,34.1*s,0],[.8,1.94,70],0x4e585a)
    }
  }
  cylinder.rotateX(Math.PI/2)
  for(const x of [-48,-24,32,56]){
    for(const [r,z,t] of [[5,-32.9,0x242c2c],[4.62,-32.4,0xbdbdb1],[3.51,-31.72,0x889493]]){
      part(cylinder,[x*sign,-23,z],[r,r,.85],t)
    }
    const width=x===-48||x===32?.55:3.81
    plate([x*sign,-23,-31.25],[width,4.36-width,.15],0x202525)
  }
  cylinder.rotateX(-Math.PI/2)
  for(const [r,y,t] of [[15.4,34.6,0x757676],[13.6,33.86,0xd0ccbe],[11.97,33.2,0x282829],[9.7,32.8,0x0a1619]]){
    part(cylinder,[32*sign,y,0],[r,.89,r],t)
  }
  part(seal,[32*sign,33.16,0],[1,1,1],0x444338)
  // Suspended feeder plate with actual open square cells.
  const white=0xd7d8cd
  for(let i=0;i<8;i++)plate([sign*(-54+i*7.7),32,1],[2.16,5.2,30.95],white)
  for(let i=0;i<5;i++)plate([-27.1*sign,32,1+(i-2)*7.4],[56,5.06,1.83],white)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(p,3))
  geometry.setAttribute('normal',new Float32BufferAttribute(n,3))
  geometry.setAttribute('color',new Float32BufferAttribute(c,3))
  geometry.setIndex(indices)
  return geometry
}

const vertexShader=`
varying vec3 localEye;
varying vec3 point;
varying vec3 axis;
varying vec3 tint;
void main(){
  point=position;
  axis=normal;
  tint=color;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  localEye=(-mv.xyz*mat3(modelViewMatrix));
  gl_Position=projectionMatrix*mv;
}`
const fragmentShader=`
varying vec3 localEye;
varying vec3 point;
varying vec3 axis;
varying vec3 tint;
uniform vec3 centers[5];
void main(){
  vec3 n=normalize(axis);
  vec3 eye=normalize(localEye);
  vec3 travel=reflect(-eye,n);
  vec3 delta=abs(abs(point)-vec3(75.,35.,35.));
  float joint=min(min(max(delta.x,delta.y),max(delta.x,delta.z)),max(delta.z,delta.y));
  float occlusion=1.-.65*exp(-joint*.28);
  float direct=.27+max(0.,dot(n,normalize(vec3(.04,.88,.4))))*.72;
  float edge=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
  float lum=.27+.67*pow(clamp((point.y+35.)/70.,0.,1.),3.);
  vec3 result=tint*(.15+direct*.69+lum*.25);
  float shine=pow(max(0.,dot(travel,normalize(vec3(.02,.9,.36)))),32.);
  float beam=exp(-abs(travel.x+.3)*42.)+exp(-abs(travel.x-.3)*42.);
  result+=vec3(.82,.97,1.)*(.34*shine+.039*beam+edge*.127);
  float stain=fract(52.982*.71*fract(dot(point,vec3(6.768,.5632,1.74))));
  result*=.979+.042*stain;
  // LED strips running the length of the illuminated observation cell.
  float glint=abs(abs(travel.y)-.193);
  float top=smoothstep(-17.,32.,point.y);
  float lamp=exp(-glint*77.)*.63+exp(-glint*12.)*.37;
  result+=vec3(.981,.934,.732)*lamp*top*(.31+edge);
  result+=vec3(.163,.233,.247)*pow(edge,2.)*max(0.,travel.y)*3.;
  if(abs(point.y)>33.9&&abs(axis.y)>.5){
    result*=.75+.34*cos(point.z*.157);
    float light=exp(-abs(abs(point.z)-19.)*.38);
    result+=vec3(1.,.992,.92)*light*.52;
  }
  if(point.z< -31.17&&point.z> -33.9){
    result*=.56+smoothstep(-24.,-21.,point.y)*.55;
    result+=vec3(.22,.23,.24)*exp(-abs(point.y+20.1)*1.3)*(.55+.45*sin(point.x*.21));
  }
  for(int i=0;i<5;i++){
    vec3 p=(centers[i]-point)*vec3(.062,.113,.091);
    result*=1.-.52*exp(-dot(p,p)*.31);
  }
  gl_FragColor=vec4(result*occlusion+vec3(.004,.009,.011),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const lens=108
const spin=new Matrix4()
const axis=new Vector3(),up=new Vector3(),horizon=new Vector3()

export class Tank{
  readonly root=new Group()
  readonly camera=new PerspectiveCamera(44.8,1.66,.004,.21)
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
    const uniforms={centers:{value:school.group.fish.map(f=>f.position)}}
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
