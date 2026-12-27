import {DoubleSide,Group,Mesh,PlaneGeometry,ShaderMaterial,Vector3,type Object3D,type Texture} from 'three'
import type {RoomId} from '../station/layout'
import type {CabinLighting} from '../station/lighting'
import {overheadResponse} from './cabin-response'
import {eyeTone} from './eye-response'

// A crossing can reach the hatch before the reflective finishes, local
// lights and live instruments have compiled. Use the real collision
// surfaces, their baked diffuse light and the equipment atlas meanwhile.
// One program serves every room and shares the original vertex buffers.
export class CabinPass {
  private plain:ShaderMaterial
  private marked:ShaderMaterial
  private panel:ShaderMaterial
  private sky={value:Array.from({length:7},()=>new Vector3())}
  constructor(atlas:Texture,private lighting:CabinLighting){
    // The distant mesh already stores lit colour. With no irradiance
    // buffer its default gives unit flux before the live cabin tint.
    const neutral=Math.sqrt((1-.024)/7.43)
    const material=(print:boolean,gain:number)=>{
      const m=new ShaderMaterial({
        name:'CabinPass',side:DoubleSide,
        uniforms:{uAtlas:{value:atlas},uTint:{value:lighting.transport},uEyeShadows:lighting.response.shadows,uSky:this.sky,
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
          ${overheadResponse}
          void main(){
            vec3 incoming=_irradiance*_irradiance;
            vec3 overhead=overheadLight(uTint,4.*dot(incoming,vec3(.213,.715,.072)));
            vec3 flux=(vec3(.024)+7.43*incoming)*mix(overhead,vec3(1.),_powered);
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
          uniform float uEyeShadows;
          void main(){
            gl_FragColor=vec4(vLight,1.);
            if(uPrint)gl_FragColor.rgb*=texture2D(uAtlas,vLabel).rgb;
            ${eyeTone}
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
  private surface(o:Mesh,shells=false){
    if(Array.isArray(o.material)||o.material.transparent||
      !o.geometry.hasAttribute('color')||o.userData.control)return
    if(shells)return o.material===this.plain?this.plain:o.material===this.marked?this.marked:undefined
    const key=o.material.name
    // The unlit emitter materials already work without a lightmap or
    // reflection probe. Keep their live switches and independent power.
    return key==='lamp'||key==='growLight'?o.material:key==='screen'?this.panel:
      key==='print'||key==='laminate'?this.marked:this.plain
  }
  // WebGPU also specializes the program for the vertex layout. A shell
  // has no normals, while a transit view can have packed sunlight,
  // powered fixtures and floating-point instrument geometry. Warm the
  // smallest real mesh of each kind without building the whole view.
  samples(root:Object3D,shells:boolean){
    const variants=new Map<string,Mesh>()
    root.traverse(o=>{
      if(!(o instanceof Mesh))return
      const material=this.surface(o,shells)
      if(!material)return
      const g=o.geometry
      const layout=['position','normal','color','uv','_irradiance','_powered','_sky','_sky_1'].map(name=>{
        const field=g.getAttribute(name)
        return field?field.array.constructor.name+field.itemSize+field.normalized:''
      }).join('/')
      const key=material.id+'/'+layout
      const prior=variants.get(key)
      if(!prior)variants.set(key,new Mesh(g,material))
      else if(g.getAttribute('position').count<prior.geometry.getAttribute('position').count)prior.geometry=g
    })
    const group=new Group()
    for(const sample of variants.values())group.add(sample)
    return group
  }
  build(root:Group,id:RoomId){
    const group=new Group()
    const weights=this.lighting.daylight.weights(id==='tranquility'?'cupola':id)
    const sky=Array.from({length:7},(_,i)=>weights?.[i]??new Vector3())
    group.name=root.name+' transit'
    for(const child of root.children)child.traverseVisible(o=>{
      if(!(o instanceof Mesh))return
      const m=this.surface(o)
      if(!m)return
      const draw=new Mesh(o.geometry,m)
      // Door and shutter animations still own the original transforms.
      draw.matrixAutoUpdate=false
      draw.matrixWorldAutoUpdate=false
      draw.matrixWorld=o.matrixWorld
      if(m instanceof ShaderMaterial)draw.onBeforeRender=()=>{
        if(this.sky.value===sky)return
        this.sky.value=sky
        m.uniformsNeedUpdate=true
      }
      group.add(draw)
    })
    return group
  }
}
