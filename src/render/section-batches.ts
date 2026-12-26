import type {BufferAttribute,Frustum,GeometryGroup,Mesh,WebGLRenderer} from 'three'
import type {WebGPUContext} from './webgpu/context'

// Only group draws in the cabin render. Other consumers (picking,
// instrument previews and pipeline warmup) can use ordinary groups.
let enabled=false
export function batchSections(value:boolean){
  const previous=enabled
  enabled=value
  return previous
}

// Three sets up the shader, uniforms, VAO and index buffer for the
// first span. The rest are the same mesh, material and transform.
// Submit them immediately after it, in the original order, without
// changing any renderer state. Offsets in WebGL are bytes, not indices.
export class SectionBatch implements GeometryGroup {
  start=0
  count=0
  materialIndex=0
  private offsets:Int32Array
  private counts:Int32Array
  private n=0
  private total=0
  constructor(capacity:number,private width:number){
    this.offsets=new Int32Array(capacity-1)
    this.counts=new Int32Array(capacity-1)
  }
  fill(groups:GeometryGroup[]){
    this.start=groups[0].start
    this.count=groups[0].count
    this.n=groups.length-1
    this.total=0
    for(let i=1;i<groups.length;i++){
      const part=groups[i]
      this.offsets[i-1]=part.start*this.width
      this.counts[i-1]=part.count
      this.total+=part.count
    }
    groups.length=1
    groups[0]=this
  }
  submit(renderer:WebGLRenderer){
    const gl=renderer.getContext() as WebGL2RenderingContext & Partial<Pick<WebGPUContext,'drawSections'>>
    // WebGPU can append all the other ranges to the current pass with
    // the same index buffer, vertex streams, textures and uniform offset.
    if(gl.drawSections){
      gl.drawSections(this.counts,this.offsets,this.n,this.width)
      renderer.info.update(this.total,gl.TRIANGLES,1)
      return
    }
    const type=this.width===2?gl.UNSIGNED_SHORT:this.width===4?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE
    // Query Three's own cache, which is renewed on context restoration.
    const extensions=renderer.extensions
    if(this.n>1&&extensions.has('WEBGL_multi_draw')){
      const ext=extensions.get('WEBGL_multi_draw') as WEBGL_multi_draw
      ext.multiDrawElementsWEBGL(gl.TRIANGLES,this.counts,0,type,this.offsets,0,this.n)
      renderer.info.update(this.total,gl.TRIANGLES,1)
    }else for(let i=0;i<this.n;i++){
      gl.drawElements(gl.TRIANGLES,this.counts[i],type,this.offsets[i])
      renderer.info.update(this.counts[i],gl.TRIANGLES,1)
    }
  }
}

function after(renderer:WebGLRenderer,_scene:unknown,_camera:unknown,_geometry:unknown,_material:unknown,group:unknown){
  if(group instanceof SectionBatch)group.submit(renderer)
}
function shadow(renderer:WebGLRenderer,_object:unknown,_camera:unknown,_light:unknown,_geometry:unknown,_material:unknown,group:unknown){
  if(group instanceof SectionBatch)group.submit(renderer)
}

export function sectionBatches(mesh:Mesh,index:BufferAttribute,capacity:number){
  // A shadow traversal can run between creation and consumption of
  // the main camera list. Keep their scratch space separate.
  const views=new WeakMap<Frustum,SectionBatch>()
  const width=index.array.BYTES_PER_ELEMENT
  mesh.onAfterRender=after
  mesh.onAfterShadow=shadow
  return (groups:GeometryGroup[],view:Frustum)=>{
    if(!enabled||groups.length<2)return
    let entry=views.get(view)
    if(!entry){
      entry=new SectionBatch(capacity,width)
      views.set(view,entry)
    }
    entry.fill(groups)
  }
}
