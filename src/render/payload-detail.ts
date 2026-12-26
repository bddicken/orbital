import {screenSize} from './display-size'
import {Box3,Frustum,Matrix4,Ray,ShaderChunk,Vector2,Vector3,
  type Camera,type MeshStandardMaterial,type Texture,type WebGLRenderer} from 'three'
import {cabinTexture} from './cabin-texture'
import {auxiliaryView} from './feed-target'

// Authoritative bounds and URLs travel with the geometry in station.glb.
// The same image can be used by several materials with different UV
// transforms, and by payloads far apart on the station.
interface Refinement {url:string;small?:string;size:number;boxes:number[][]}
interface Binding {material:MeshStandardMaterial;base:Texture;active?:Texture}
interface Instrument {box:Box3;scale:number}

function releasePixels(map:Texture|undefined){
  const image=map?.image as ImageBitmap|undefined
  image?.close?.()
}
interface Image {
  url:string;small?:string;cost:number;bindings:Binding[];parts:Instrument[]
  score:number;active:number;failed:boolean;wanted:number
  blend:{value:number};progress:number
}

export class PayloadDetail {
  private images=new Map<string,Image>()
  private candidates:Image[]=[]
  private frustum=new Frustum()
  private clip=new Matrix4()
  private aim=new Ray()
  private hit=new Vector3()
  private resolution=new Vector2()
  private loading=false
  private frame=0
  private last=0
  private fading=false
  private ready?:{item:Image;map:Texture;cost:number}
  constructor(private limited:boolean){}

  add(material:MeshStandardMaterial){
    const data=material.userData.closeup as Refinement|undefined
    const base=material.map
    if(!data||!base)return
    const url=this.limited&&data.small||data.url
    let item=this.images.get(url)
    if(!item){
      const side=this.limited?Math.min(1024,data.size):data.size
      item={url,small:data.small,cost:(side/1024)**2,bindings:[],parts:[],score:0,active:0,failed:false,wanted:0,
        blend:{value:1},progress:0}
      this.images.set(url,item)
    }
    item.bindings.push({material,base})
    // A large decal must not change in a single frame when an async
    // decode finishes. Only payload shaders need the second sampler,
    // and only the transition reads both images. Keep both in linear RGB.
    const prepare=material.onBeforeCompile
    const key=material.customProgramCacheKey()
    const weight=item.blend
    material.customProgramCacheKey=()=>key+' instrument detail'
    material.onBeforeCompile=(shader,renderer)=>{
      prepare.call(material,shader,renderer)
      shader.uniforms.uInstrumentBase={value:base}
      shader.uniforms.uInstrumentMix=weight
      const layer=ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;',`
        if(uInstrumentMix<1.){
          sampledDiffuseColor=mix(texture2D(uInstrumentBase,vMapUv),sampledDiffuseColor,uInstrumentMix);
        }
        diffuseColor*=sampledDiffuseColor;`)
      shader.fragmentShader='uniform sampler2D uInstrumentBase;\nuniform float uInstrumentMix;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',layer)
    }
    for(const values of data.boxes){
      const box=new Box3(new Vector3().fromArray(values),new Vector3().fromArray(values,3))
      const span=box.getSize(new Vector3())
      item.parts.push({box,scale:Math.max(span.x,span.y,span.z)/base.width})
    }
  }

  // A few frames of prefetch leave time for decoding as the camera moves.
  // Rank in projected pixels with hysteresis to keep adjacent experiments
  // from displacing each other on every slight change in view direction.
  private select(camera:Camera,focalPixels:number,projection:Matrix4){
    this.aim.origin.setFromMatrixPosition(camera.matrixWorld)
    camera.getWorldDirection(this.aim.direction)
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(projection,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    const candidates=this.candidates
    candidates.length=0
    for(const item of this.images.values()){
      item.wanted=0
      if(item.failed)continue
      let score=0
      for(const {box,scale} of item.parts){
        const d=box.distanceToPoint(this.aim.origin)
        const range=Math.min(13,Math.max(3,1.32*focalPixels*scale))
        if(d>range*(item.active?1.34:1))continue
        if(this.frustum.intersectsBox(box)){
          const aimed=this.aim.intersectBox(box,this.hit)
          const focus=aimed?1.48:1
          score=Math.max(score,focus*Math.sqrt(range)/(.42+d))
        }else if(item.active){
          // Retain nearby maps behind the viewer only while space permits.
          score=Math.max(score,.1/(1+d))
        }
      }
      if(score>0){
        item.score=score*(item.active?1.22:1)
        candidates.push(item)
      }
    }
    candidates.sort((a,b)=>b.score-a.score)
    // One unit is a 1024² RGBA8 image incl. mip chain, or 5 1/3 MiB.
    let left=this.capacity
    for(const item of candidates){
      if(!left)break
      // A pair of neighbouring 2K experiments can share the allowance
      // using the smaller variant for the lower-ranked one.
      item.wanted=item.cost<=left?item.cost:1
      left-=item.wanted
    }
  }

  private get capacity(){return this.limited?2:6}

  private advance(step:number){
    let left=this.capacity
    this.fading=false
    for(const item of this.images.values()){
      if(!item.active)continue
      const leaving=item.active>item.wanted
      item.progress=leaving?Math.max(0,item.progress-step):Math.min(1,item.progress+step)
      const x=item.progress
      if(leaving&&!x){
        const previous=item.bindings[0].active
        for(const binding of item.bindings){
          binding.material.map=binding.base
          binding.active!.dispose()
          binding.active=undefined
        }
        releasePixels(previous)
        item.blend.value=1
        item.active=0
      }else{
        item.blend.value=x*x*(3-2*x)
        left-=item.active
        if(leaving||x<1)this.fading=true
      }
    }
    return left
  }

  view(renderer:WebGLRenderer,camera:Camera,now=performance.now(),projection=camera.projectionMatrix){
    const target=renderer.getRenderTarget()
    if(auxiliaryView(camera,target)||camera.projectionMatrix.elements[15]===1)return
    const elapsed=Math.min(40,Math.max(0,now-this.last))
    this.last=now
    const select=this.ready||this.frame++%5===0
    if(!select&&!this.fading)return
    if(select){
      const height=target?.height??screenSize(renderer,this.resolution).y
      this.select(camera,.5*height*camera.projectionMatrix.elements[5],projection)
    }
    const left=this.advance(elapsed/150)
    if(!select)return
    if(this.ready){
      // Recheck visibility and budget after I/O. An obsolete response
      // must never replace a texture chosen for a newer camera position.
      const {item,map,cost}=this.ready
      // A fading image counts against the budget through its last
      // draw. Keep the decoded replacement on the CPU until it fits.
      if(item.wanted===cost&&cost-item.active>left)return
      this.ready=undefined
      // All bindings share the same decoded pixels. Close them once
      // when the last binding has switched or the request went stale.
      if(item.wanted===cost){
        const previous=item.bindings[0].active
        for(const binding of item.bindings){
          binding.active?.dispose()
          // Keep wrap, colour space, filtering and KHR_texture_transform.
          const detailed=binding.base.clone()
          detailed.source=map.source
          detailed.flipY=false
          detailed.needsUpdate=true
          renderer.initTexture(detailed)
          binding.material.map=binding.active=detailed
        }
        if(!item.active){
          item.blend.value=0
          item.progress=0
          this.fading=true
        }
        releasePixels(previous)
        item.active=cost
      }else releasePixels(map)
      map.dispose()
    }
    for(const item of this.candidates){
      if(!item.active)continue
      for(const {active,base} of item.bindings){
        if(active!.anisotropy!==base.anisotropy){
          active!.anisotropy=base.anisotropy
          active!.needsUpdate=true
        }
      }
    }
    if(this.loading)return
    const item=this.candidates.find(m=>m.wanted>m.active)
    if(!item)return
    this.loading=true
    const cost=item.wanted
    const file=cost<item.cost?item.small:item.url
    cabinTexture('./models/near/'+file).then(map=>{
      if(map.image.width!==1024*Math.sqrt(cost)||map.image.height!==map.image.width){
        item.failed=true
        releasePixels(map)
        map.dispose()
      }else this.ready={item,map,cost}
    }).catch(()=>{item.failed=true}).finally(()=>{this.loading=false})
  }
}
