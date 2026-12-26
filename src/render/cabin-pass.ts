import {DoubleSide,Group,Mesh,PlaneGeometry,ShaderMaterial,Vector3,type Texture} from 'three'
import type {RoomId} from '../station/layout'
import type {CabinLighting} from '../station/lighting'
import {cabinTone} from './cabin-response'

// A crossing can reach the hatch before the reflective finishes, local
// lights and live instruments have compiled. Use the real collision
// surfaces, their baked diffuse light and the equipment atlas meanwhile.
// One program serves every room and shares the original vertex buffers.
export class CabinPass {
  private plain:ShaderMaterial
  private marked:ShaderMaterial
  private panel:ShaderMaterial
  private lamp:ShaderMaterial
  private sky={value:Array.from({length:7},()=>new Vector3())}
  constructor(atlas:Texture,private lighting:CabinLighting){
    // The distant mesh already stores lit colour. With no irradiance
    // buffer its default gives unit flux before the live cabin tint.
    const neutral=Math.sqrt((1-.024)/7.43)
    const material=(print:boolean,gain:number)=>{
      const m=new ShaderMaterial({
        name:'CabinPass',side:DoubleSide,
        uniforms:{uAtlas:{value:atlas},uTint:{value:lighting.transport},uCabinShadows:lighting.response.shadows,uSky:this.sky,
          uPrint:{value:print},uGain:{value:gain}},
        vertexShader:`
          attribute vec3 color;
          attribute vec3 _irradiance;
          attribute vec3 _powered;
          attribute vec4 _sky;
          attribute vec3 _sky_1;
          uniform vec3 uSky[7];
          uniform vec3 uTint;
          uniform float uGain;
          varying vec3 vLight;
          varying vec2 vLabel;
          void main(){
            vec3 flux=(vec3(.024)+7.43*_irradiance*_irradiance)*mix(uTint,vec3(1.),_powered);
            vec4 s=_sky*_sky;
            vec3 t=_sky_1*_sky_1;
            vec3 daylight=uSky[0]*s.x+uSky[1]*s.y+uSky[2]*s.z+uSky[3]*s.w+
              uSky[4]*t.x+uSky[5]*t.y+uSky[6]*t.z;
            vLight=color*(uGain>0.?vec3(uGain):flux+1.55*daylight);
            vLabel=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }
        `,
        fragmentShader:`
          varying vec3 vLight;
          varying vec2 vLabel;
          uniform sampler2D uAtlas;
          uniform bool uPrint;
          uniform float uCabinShadows;
          void main(){
            gl_FragColor=vec4(vLight,1.);
            if(uPrint)gl_FragColor.rgb*=texture2D(uAtlas,vLabel).rgb;
            ${cabinTone}
            #include <colorspace_fragment>
          }
        `,
      })
      Object.assign(m.defaultAttributeValues,{_irradiance:[neutral,neutral,neutral],_powered:[0,0,0],_sky:[0,0,0,0],_sky_1:[0,0,0]})
      return m
    }
    this.plain=material(false,0)
    this.marked=material(true,0)
    this.panel=material(true,1.09)
    this.lamp=material(false,2.3)
  }
  distant(key:string){
    return key==='print'?this.marked:this.plain
  }
  sample(){
    // The scene compiler also visits hidden meshes. Match the real
    // position and normal attributes so a hatch never links a variant.
    const sample=new Mesh(new PlaneGeometry(),this.plain)
    sample.visible=false
    return sample
  }
  build(root:Group,id:RoomId){
    const group=new Group()
    const weights=this.lighting.daylight.weights(id==='tranquility'?'cupola':id)
    const sky=Array.from({length:7},(_,i)=>weights?.[i]??new Vector3())
    group.name=root.name+' transit'
    for(const child of root.children)child.traverseVisible(o=>{
      if(!(o instanceof Mesh)||Array.isArray(o.material)||o.material.transparent||
        !o.geometry.hasAttribute('color')||o.userData.control)return
      const key=o.material.name
      const m=key==='lamp'||key==='growLight'?this.lamp:key==='screen'?this.panel:
        key==='print'||key==='laminate'?this.marked:this.plain
      const draw=new Mesh(o.geometry,m)
      // Door and shutter animations still own the original transforms.
      draw.matrixAutoUpdate=false
      draw.matrixWorldAutoUpdate=false
      draw.matrixWorld=o.matrixWorld
      draw.onBeforeRender=()=>{
        if(this.sky.value===sky)return
        this.sky.value=sky
        m.uniformsNeedUpdate=true
      }
      group.add(draw)
    })
    return group
  }
}
