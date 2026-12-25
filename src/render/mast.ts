import {screenSize} from './display-size'
import {
  BufferAttribute,BufferGeometry,Color,MathUtils,Matrix4,Mesh,MeshDepthMaterial,
  MeshStandardMaterial,Vector2,Vector3,type Group,type Object3D,
} from 'three'
import {bay,bays,faceHalf,battenBow,battenHalf,diagonal,tapered,wireRadius} from '../station/mast-layout'
import type {LocalShadow} from './local-shadow'

const size=new Vector2(),eye=new Vector3(),inverse=new Matrix4()

// Centre lines of the 32 bays in tools/exterior/mast.ts, once for all
// eight wings. Positive and negative half widths mark the two edges of
// a strip. The normal attribute carries its longitudinal direction.
function members(){
  const p:number[]=[],v:number[]=[],rgb:number[]=[],width:number[]=[],index:number[]=[]
  const dir=new Vector3(),c=new Color(),x=new Vector3(1,0,0)
  const h=faceHalf
  for(let side=0;side<4;side++){
    const at=(s:number,y:number,z=h)=>new Vector3(s,y,z).applyAxisAngle(x,side*Math.PI/2)
    const rod=(a:Vector3,b:Vector3,r:number,color:number)=>{
      const i=width.length
      dir.subVectors(b,a).normalize()
      c.setHex(color)
      for(const q of [a,b,b,a]){
        p.push(q.x,q.y,q.z)
        v.push(dir.x,dir.y,dir.z)
        rgb.push(c.r,c.g,c.b)
      }
      width.push(-r,-r,r,r)
      index.push(i,i+1,i+2,i,i+2,i+3)
    }
    for(let i=0;i<=bays;i++){
      const s=i*bay
      rod(at(s,-h),at(s,h),.0102,0xd2b987)
      if(i===bays)break
      rod(at(s,-h),at(s+bay,-h),tapered(i)?.0071:.00635,0x9fa8b3)
      const mid=s+bay*.5
      for(const j of [-1,1]){
        rod(at(mid,j*h),at(mid,0,h+battenBow),battenHalf,0xc68543)
        for(const k of [-1,1]){
          const {x0,x1,y,z}=diagonal(s,j,k)
          rod(at(x0,y,z),at(x1,-y,z),wireRadius,0xbcc2bd)
        }
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(p),3))
  g.setAttribute('normal',new BufferAttribute(new Float32Array(v),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
  g.setAttribute('halfWidth',new BufferAttribute(new Float32Array(width),1))
  g.setIndex(index)
  return g
}

function filament(sun:Vector3,scale:{value:number}){
  const m=new MeshStandardMaterial({name:'FAST mast wires',metalness:.29,roughness:.61,
    transparent:true,vertexColors:true,depthWrite:false})
  m.customProgramCacheKey=()=>m.name
  m.onBeforeCompile=shader=>{
    shader.uniforms.uMastScale=scale
    shader.uniforms.uMastSun={value:sun}
    shader.vertexShader=`attribute float halfWidth;
      uniform float uMastScale;
      uniform vec3 uMastSun;
      varying vec2 vStroke;
    `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      vec3 viewCenter=(modelViewMatrix*vec4(position,1.)).xyz;
      vec3 axis=mat3(modelViewMatrix)*normal;
      float z=max(.01,-viewCenter.z);
      vec2 along=z*axis.xy+viewCenter.xy*axis.z;
      vec2 across=vec2(-along.y,along.x)*inversesqrt(max(1.e-12,dot(along,along)));
      float pixel=z*uMastScale;
      float edge=halfWidth+sign(halfWidth)*pixel;
      // Carry screen distances without perspective interpolation.
      vStroke=vec2(edge,abs(halfWidth))/uMastScale;
      vec3 toward=normalize(uMastSun)*mat3(modelMatrix);
      vec3 rim=-normalize(viewCenter)*mat3(modelViewMatrix)+.36*toward;
      vec3 objectNormal=normalize(rim-normal*dot(normal,rim));
    `).replace('#include <begin_vertex>',`
      vec3 transformed=position+(vec3(across*edge,0.)*mat3(modelViewMatrix));
    `)
    shader.fragmentShader='varying vec2 vStroke;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 s=abs(vStroke)*gl_FragCoord.w;
      float coverage=smoothstep(-.812,.812,s.x+s.y)-smoothstep(-.812,.812,s.x-s.y);
      if(coverage<=.0001)discard;
      diffuseColor.a*=coverage;
    `)
  }
  return m
}

// Fade the solid bars into filtered strips when their width approaches
// one pixel. The physical lattice always supplies the depth maps and BVH.
export function mastView(source:Group,sun:Vector3,shadows:Pick<LocalShadow,'receive'>){
  const geometry=members(),scale={value:0}
  const material=filament(sun,scale)
  shadows.receive(material)
  // The close-up hinge details share the source metal material.
  source.children.find(o=>o.userData.part==='FAST mast')!.traverse(o=>{
    if(o instanceof Mesh)o.material=o.material.clone()
  })
  return (base:Group,lattice:Object3D)=>{
    const strips=new Mesh(geometry,material)
    strips.name='Distant mast'
    strips.receiveShadow=true
    const range=(mesh:Mesh,far:boolean)=>{
      const {geometry:g}=mesh,full=g.drawRange.count
      mesh.onBeforeRender=(renderer,_scene,camera,_geometry,mat)=>{
        if(mat instanceof MeshDepthMaterial){
          if(far)g.drawRange.count=0
          return
        }
        const height=renderer.getRenderTarget()?.height??screenSize(renderer,size).y
        scale.value=2/(height*camera.projectionMatrix.elements[5])
        eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(base.matrixWorld).invert())
        eye.x-=MathUtils.clamp(eye.x,0,bays*bay)
        const footprint=scale.value*(eye.length()-.52)
        const t=MathUtils.smoothstep(footprint,.0048,.0178)
        mat.opacity=far?t:1-t
        if(mat.opacity<=.0001)g.drawRange.count=0
      }
      mesh.onAfterRender=()=>{g.drawRange.count=full}
    }
    range(strips,true)
    lattice.traverse(o=>{
      if(!(o instanceof Mesh))return
      o.material.transparent=true
      o.material.forceSinglePass=true
      o.renderOrder=1
      range(o,false)
    })
    base.add(strips)
  }
}
