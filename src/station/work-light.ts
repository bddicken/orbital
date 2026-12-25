import {
  BoxGeometry,Color,CylinderGeometry,Group,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,
  Vector3,type Raycaster,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {ConsoleLocation} from './workstations'
import type {ScreenLight} from '../render/screen-meter'
import type {Hull} from '../flight/collision'

const rim=new BoxGeometry(.171,.111,.041)
const battery=new BoxGeometry(.089,.05,.033)
const rubber=new CylinderGeometry(.008,.0084,.004,24)
const top=new Vector3(),right=new Vector3(),front=new Vector3()
const axes=new Matrix4()
const dark=new Color(.003,.006,.005)
const keyColor=new Color(.048,.218,.121)

// A portable quartz-textured diffuser in its own housing. The small
// bright centres are viewed through a scattering sheet behind each rib.
// Derivative filtering removes the pattern in room-scale views.
function diffuser(source:ScreenLight,w:number,h:number){
  const glass=new MeshStandardMaterial({color:0xd8d8d1,roughness:.456,metalness:.02})
  glass.name='Frosted lens'
  glass.onBeforeCompile=shader=>{
    shader.uniforms.uPanelOutput={value:source.emitted}
    shader.vertexShader='varying vec3 vLens;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLens=position/vec3(${w},${h},.0064);
    `)
    shader.fragmentShader='uniform vec3 uPanelOutput; varying vec3 vLens;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        vec2 p=vLens.xy;
        vec2 bulbs=p*vec2(10.,6.);
        vec2 pitch=abs(fwidth(bulbs));
        vec2 delta=fract(bulbs)-.5;
        float response=exp(-6.6*dot(delta,delta))-.415;
        float lamp=1.+.384*response*(1.-smoothstep(.21,.78,max(pitch.x,pitch.y)));
        float frost=1.+.058*sin(p.x*872.)*(1.-smoothstep(.007,.011,fwidth(p.x)));
        float edge=smoothstep(.0,.072,.5-max(abs(p.x),abs(p.y)));
        totalEmissiveRadiance=uPanelOutput*(.48*lamp*frost*(.3+.7*edge));
      `)
  }
  const panel=new Mesh(new RoundedBoxGeometry(w,h,.0064,3,.0031),glass)
  panel.position.z=-.00364
  panel.receiveShadow=true
  return panel
}

export class WorkLight {
  readonly housing=new Group()
  readonly face:Mesh
  private button=new Mesh(rubber,new MeshStandardMaterial({color:0x372f27,roughness:.65}))
  private body=new Mesh(rim,new MeshBasicMaterial())
  private pack=new Mesh(battery,this.body.material)
  private pressed=-Infinity

  constructor(where:ConsoleLocation,private source:ScreenLight){
    if(!where.work)throw Error('Missing work lamp')
    front.fromArray(where.normal)
    top.fromArray(where.up)
    right.crossVectors(top,front)
    this.housing.position.fromArray(where.at)
    this.housing.quaternion.setFromRotationMatrix(axes.makeBasis(right,top,front))
    this.housing.name='Work light'
    this.face=diffuser(source,where.width,where.height)
    this.button.position.set(-.056,.013,-.0446)
    this.button.rotation.x=-Math.PI*.5
    this.body.position.z=-.019
    this.pack.position.set(.014,0,-.052)
    // Selection volumes follow the physical switch and the whole case.
    this.pack.visible=this.body.visible=false
    this.housing.add(this.face,this.button,this.body,this.pack)
    this.update(0)
  }
  update(now:number){
    const live=this.source.emitted
    this.button.material.emissive.copy(dark).lerp(keyColor,Math.min(1,live.y*.09))
    const u=Math.max(0,Math.min(1,(now-this.pressed)/186))
    this.button.position.z=-.0446+.0017*Math.sin(Math.PI*u)
  }
  toggle(now=performance.now()){
    this.pressed=now
    return this.source.cycle()
  }
  hit(ray:Raycaster,hull?:Hull){
    const contact=ray.intersectObjects([this.body,this.pack],false)[0]
    return !!contact&&!hull?.raycast(ray.ray.origin,ray.ray.direction,contact.distance-.006)
  }
}
