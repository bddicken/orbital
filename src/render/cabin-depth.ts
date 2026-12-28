import {
  BoxGeometry,DoubleSide,Group,InstancedMesh,LessEqualDepth,Material,Mesh,MeshDepthMaterial,type Camera,type GeometryGroup,type MeshStandardMaterial,
  type BufferGeometry,type Scene,type WebGLRenderer,
} from 'three'
import {batchSections,SectionBatch} from './section-batches'

// A rack and its small fittings often share a material. Mark the vertex
// streams instead, shared by every draw range and reduction of the fitting.
const fittings=new WeakSet<BufferGeometry['attributes']>()
export function markFitting(geometry:BufferGeometry){
  fittings.add(geometry.attributes)
}

// Fill depth from the already culled opaque draw list before shading the
// racks. Submitting a second scene would walk it twice and resolve the
// multisampled HDR target twice. Keep the existing draw order for colour.
export class CabinDepth {
  private readonly depth=new MeshDepthMaterial({side:DoubleSide,colorWrite:false})
  private camera?:Camera
  private webgpu=false
  /** Cumulative depth-only triangles, including disjoint section runs. */
  prefilled=0
  /** For linking in advance. */
  readonly parts=new Group()
  constructor(){
    const box=new BoxGeometry()
    this.parts.add(new Mesh(box,this.depth),new InstancedMesh(box,this.depth,1))
  }

  include(surface:MeshStandardMaterial){
    if(surface.side!==DoubleSide||!surface.depthWrite||!surface.depthTest||surface.depthFunc!==LessEqualDepth)return
    if(surface.transparent||surface.alphaTest||surface.alphaHash||surface.alphaToCoverage)return
    if(surface.wireframe||surface.displacementMap||surface.polygonOffset||surface.clippingPlanes?.length)return
    if(surface.onBeforeRender!==Material.prototype.onBeforeRender)return
    // Plant vertices move in the airflow shader.
    if(surface.name==='leaf'||surface.name==='fruit')return
    surface.onBeforeRender=this.start
  }

  draw(renderer:WebGLRenderer,scene:Scene,camera:Camera,enabled:boolean,webgpu=false){
    this.camera=enabled?camera:undefined
    this.webgpu=webgpu
    const previous=batchSections(true)
    try{renderer.render(scene,camera)}
    finally{batchSections(previous);this.camera=undefined}
  }

  // The first participating material sees the final list, including each
  // visible index span chosen by cabinSections. No work in shadow cameras,
  // visor captures or any other render outside the main view.
  private readonly start=(renderer:WebGLRenderer,scene:Scene,camera:Camera)=>{
    if(this.camera!==camera)return
    this.camera=undefined
    const before=renderer.info.render.triangles
    for(const {object,geometry,material,group} of renderer.renderLists.get(scene,0).opaque){
      if(!geometry||material.onBeforeRender!==this.start||!object.layers.test(camera.layers))continue
      // Sparse hardware hides little of the cabin. WebGPU gains from
      // drawing it once, with depth writes in the ordinary colour pass.
      // Keep label edges in both passes and the full prepass on WebGL.
      if(this.webgpu&&material.name!=='print'&&fittings.has(geometry.attributes))continue
      object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld)
      // This is the geometry's draw range or null. @types/three currently
      // types the render list field as a scene graph Group.
      renderer.renderBufferDirect(camera,scene,geometry,this.depth,object,group as unknown as GeometryGroup)
      if(group instanceof SectionBatch)group.submit(renderer)
    }
    this.prefilled+=renderer.info.render.triangles-before
  }
}
