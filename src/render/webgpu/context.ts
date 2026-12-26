import {SourceBuffer,VertexArray} from './buffers'
import {Commands} from './commands'
import {ShaderError} from './compiler'
import {Pipelines,Program,type Stage} from './pipeline'
import {Target,Targets,RenderBuffer,type Color} from './targets'
import {Texture,Textures,faceOf,type Pixels} from './textures'
import type {Location} from './uniforms'

const gl=WebGL2RenderingContext

// Three r188 compiles materials, sorts objects, culls and updates uniforms
// in WebGLRenderer. Keep that front end (including onBeforeCompile and
// ShaderMaterial) and consume its commands here. This is the subset used by
// the simulator, not a general WebGL polyfill. No GL context is created.
export class WebGPUContext {
  private readonly commands:Commands
  private readonly textures:Textures
  private readonly targets:Targets
  private readonly pipelines:Pipelines
  private readonly defaults:VertexArray
  private vao:VertexArray
  private indexedPass?:GPURenderPassEncoder
  private buffers=new Map<number,SourceBuffer|null>()
  private renderbuffer?:RenderBuffer
  private color:Color=[0,0,0,0]
  private depth=1
  private copies:Promise<void>[]=[]
  private enabled=new Set<number>()
  lost=false
  onFailure?:(reason:string)=>void
  // Canvas acquisition and queue operations can throw synchronously
  // without emitting uncapturederror, even after configure() succeeded.
  recover(error:unknown){
    if(!this.onFailure)return false
    const deviceError=error instanceof DOMException&&(error.name==='InvalidStateError'||error.name==='OperationError')
    const pipelineError=typeof GPUPipelineError!=='undefined'&&error instanceof GPUPipelineError
    if(!deviceError&&!pipelineError&&!(error instanceof ShaderError))return false
    this.onFailure(error.message)
    return true
  }
  stop(){this.lost=true;this.pipelines.compiler.stop()}
  constructor(readonly canvas:HTMLCanvasElement,readonly device:GPUDevice,context:GPUCanvasContext,private name:string){
    this.commands=new Commands(device,error=>this.recover(error))
    this.textures=new Textures(this.commands)
    this.targets=new Targets(this.textures,canvas,context)
    this.pipelines=new Pipelines(this.textures,this.targets)
    this.vao=this.defaults=new VertexArray(this.commands)
  }
  get clock(){return this.commands.clock}
  prepare(draw:()=>void,mainOnly=false,screen=false){return this.pipelines.prepare(draw,mainOnly,screen)}
  present(){this.targets.present()}
  get drawingBufferWidth(){return this.canvas.width}
  get drawingBufferHeight(){return this.canvas.height}
  getContextAttributes(){return {antialias:true,alpha:false,depth:true,stencil:false,premultipliedAlpha:true}}
  isContextLost(){return this.lost}
  getExtension(name:string){
    switch(name){
      case 'KHR_parallel_shader_compile':return {COMPLETION_STATUS_KHR:0x91b1}
      case 'EXT_color_buffer_float':
      case 'EXT_color_buffer_half_float':return {}
      case 'OES_texture_float_linear':return this.textures.floatFilter?{}:null
      case 'EXT_texture_filter_anisotropic':return {TEXTURE_MAX_ANISOTROPY_EXT:0x84fe,MAX_TEXTURE_MAX_ANISOTROPY_EXT:0x84ff}
      case 'WEBGL_debug_renderer_info':return {UNMASKED_RENDERER_WEBGL:0x9246}
      case 'EXT_clip_control':return {LOWER_LEFT_EXT:0x8ca1,NEGATIVE_ONE_TO_ONE_EXT:0x935e,ZERO_TO_ONE_EXT:0x935f,
        clipControlEXT:(_origin:number,mode:number)=>{this.pipelines.state.zeroToOne=mode===0x935f}}
      default:return null
    }
  }
  getParameter(p:number){
    const limits=this.device.limits
    switch(p){
      case gl.MAX_TEXTURE_IMAGE_UNITS:
      case gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS:return limits.maxSamplersPerShaderStage
      case gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS:return 2*limits.maxSamplersPerShaderStage
      case gl.MAX_TEXTURE_SIZE:
      case gl.MAX_CUBE_MAP_TEXTURE_SIZE:return limits.maxTextureDimension2D
      case gl.MAX_VERTEX_ATTRIBS:return limits.maxVertexAttributes
      case gl.MAX_VERTEX_UNIFORM_VECTORS:
      case gl.MAX_FRAGMENT_UNIFORM_VECTORS:return limits.maxUniformBufferBindingSize/16
      case gl.MAX_VARYING_VECTORS:return limits.maxInterStageShaderVariables
      case gl.MAX_SAMPLES:
      case gl.SAMPLES:return 4
      case gl.VERSION:return 'WebGL 2.0 (WebGPU command backend)'
      case gl.VIEWPORT:return new Int32Array(this.targets.viewport)
      case gl.SCISSOR_BOX:return new Int32Array(this.targets.scissor)
      case 0x9246:return this.name
      case 0x84ff:return 16
      default:return this.textures.pixelStore(p)
    }
  }
  getInternalformatParameter(){return new Int32Array([4])}
  getShaderPrecisionFormat(){return {precision:23,rangeMin:127,rangeMax:127}}
  getError(){return gl.NO_ERROR}

  createShader(type:number):Stage{return {type,source:''}}
  shaderSource(stage:Stage,source:string){stage.source=source}
  // Stages are compiled together at link time to agree on I/O locations.
  compileShader(){}
  deleteShader(){}
  getShaderParameter(stage:Stage,p:number){return p===gl.SHADER_TYPE?stage.type:true}
  getShaderInfoLog(){return ''}
  createProgram(){return new Program()}
  attachShader(program:Program,stage:Stage){
    if(stage.type===gl.VERTEX_SHADER)program.vertex=stage
    else program.fragment=stage
  }
  bindAttribLocation(){} // Attribute locations are explicit in WGSL.
  linkProgram(program:Program){this.pipelines.link(program)}
  useProgram(program:Program){this.pipelines.program=program}
  deleteProgram(){}
  getProgramParameter(program:Program,p:number){
    if(p===0x91b1)return program.compiled.translation.ready
    if(p===gl.ACTIVE_UNIFORMS)return program.shader.uniforms.length
    if(p===gl.ACTIVE_ATTRIBUTES)return program.shader.attributes.length
    return p===gl.LINK_STATUS||p===gl.VALIDATE_STATUS
  }
  getProgramInfoLog(){return ''}
  getActiveAttrib(program:Program,index:number){return program.shader.attributes[index]}
  getActiveUniform(program:Program,index:number){return program.shader.uniforms[index]}
  getAttribLocation(program:Program,name:string){return program.shader.attributes.find(a=>a.name===name)?.location??-1}
  getUniformLocation(program:Program,name:string){return program.values.locations.get(name)??null}
  uniform1f(l:Location,a:number){l.data[l.at]=a}
  uniform2f(l:Location,a:number,b:number){l.data[l.at]=a;l.data[l.at+1]=b}
  uniform3f(l:Location,a:number,b:number,c:number){l.data[l.at]=a;l.data[l.at+1]=b;l.data[l.at+2]=c}
  uniform4f(l:Location,a:number,b:number,c:number,d:number){l.data[l.at]=a;l.data[l.at+1]=b;l.data[l.at+2]=c;l.data[l.at+3]=d}
  uniform1i=this.uniform1f
  uniform2i=this.uniform2f
  uniform3i=this.uniform3f
  uniform4i=this.uniform4f
  uniform1fv(l:Location,v:ArrayLike<number>){l.write(v)}
  uniform2fv=this.uniform1fv
  uniform3fv=this.uniform1fv
  uniform4fv=this.uniform1fv
  uniform1iv=this.uniform1fv
  uniform2iv=this.uniform1fv
  uniform3iv=this.uniform1fv
  uniform4iv=this.uniform1fv
  uniformMatrix3fv(l:Location,_transpose:boolean,v:ArrayLike<number>){l.write(v)}
  uniformMatrix4fv=this.uniformMatrix3fv

  createBuffer(){return new SourceBuffer(this.commands)}
  bindBuffer(target:number,buffer:SourceBuffer|null){
    if(target===gl.ELEMENT_ARRAY_BUFFER)this.vao.index=buffer??undefined
    else this.buffers.set(target,buffer)
  }
  private buffer(target:number){
    const value=target===gl.ELEMENT_ARRAY_BUFFER?this.vao.index:this.buffers.get(target)
    if(!value)throw Error('No buffer bound to '+target)
    return value
  }
  bufferData(target:number,data:ArrayBufferView|number){this.buffer(target).set(data)}
  bufferSubData(target:number,offset:number,data:ArrayBufferView,start?:number,count?:number){
    this.buffer(target).sub(offset,data,start,count)
  }
  getBufferSubData(target:number,start:number,view:ArrayBufferView){
    new Uint8Array(view.buffer,view.byteOffset,view.byteLength).set(this.buffer(target).bytes.subarray(start,start+view.byteLength))
  }
  deleteBuffer(buffer:SourceBuffer){buffer.release()}
  createVertexArray(){return new VertexArray(this.commands)}
  bindVertexArray(vao:VertexArray|null){this.vao=vao??this.defaults}
  deleteVertexArray(vao:VertexArray){vao.dispose()}
  vertexAttrib2fv(loc:number,data:ArrayLike<number>){this.vao.constant(loc,data)}
  vertexAttrib3fv=this.vertexAttrib2fv
  vertexAttrib4fv=this.vertexAttrib2fv
  enableVertexAttribArray(){}
  disableVertexAttribArray(){}
  vertexAttribPointer(loc:number,n:number,type:number,norm:boolean,stride:number,offset:number){
    this.vao.pointer(loc,this.buffer(gl.ARRAY_BUFFER),n,type,norm,stride,offset)
  }
  vertexAttribDivisor(loc:number,n:number){this.vao.divisor(loc,n)}
  drawElements(mode:number,count:number,type:number,offset:number,instances=1){
    this.indexedPass=this.pipelines.draw(this.vao,mode,offset,count,instances,type)
  }
  // SectionBatch always follows its first draw immediately. A culled
  // viewport or pipeline warm-up leaves no draw to continue.
  drawSections(counts:Int32Array,offsets:Int32Array,n:number,width:number){
    const pass=this.indexedPass
    if(!pass||pass!==this.commands.pass)return
    for(let i=0;i<n;i++)pass.drawIndexed(counts[i],1,offsets[i]/width)
  }
  drawElementsInstanced=this.drawElements
  drawArrays(mode:number,start:number,count:number,instances=1){this.pipelines.draw(this.vao,mode,start,count,instances)}
  drawArraysInstanced=this.drawArrays

  createTexture(){return new Texture(this.textures)}
  activeTexture(unit:number){this.textures.select(unit)}
  bindTexture(target:number,texture:Texture|null){this.textures.bind(target,texture)}
  deleteTexture(texture:Texture){texture?.release()}
  pixelStorei(name:number,value:number){this.textures.setPixelStore(name,value)}
  texParameteri(target:number,key:number,value:number){this.textures.bound(target).parameter(key,value)}
  texParameterf=this.texParameteri
  texStorage2D(target:number,levels:number,internal:number,w:number,h:number,d=1){
    this.textures.bound(target).allocate(target,levels,internal,w,h,d)
  }
  texStorage3D=this.texStorage2D
  texImage2D(target:number,mip:number,internal:number,w:number,h:number,_border:number,format:number,type:number,data:Pixels|null){
    const texture=this.textures.bound(target)
    if(!mip)texture.allocate(target,texture.mipLevels(w,h),internal,w,h)
    this.textures.upload(target,mip,0,0,0,w,h,1,format,type,data)
  }
  texImage3D(target:number,mip:number,internal:number,w:number,h:number,d:number,_border:number,format:number,type:number,data:Pixels|null){
    if(!mip)this.texStorage3D(target,1,internal,w,h,d)
    this.textures.upload(target,mip,0,0,0,w,h,d,format,type,data)
  }
  texSubImage2D(target:number,mip:number,x:number,y:number,w:number,h:number,
    format:number|HTMLImageElement|HTMLCanvasElement|ImageBitmap,type?:number,data?:Pixels,offset?:number){
    if(typeof format!=='number')this.textures.upload(target,mip,x,y,0,format.width,format.height,1,w,h,format)
    else this.textures.upload(target,mip,x,y,0,w,h,1,format,type!,data!,offset)
  }
  texSubImage3D(target:number,mip:number,x:number,y:number,z:number,w:number,h:number,d:number,
    format:number,type:number,data:Pixels,offset?:number){
    this.textures.upload(target,mip,x,y,z,w,h,d,format,type,data,offset)
  }
  generateMipmap(target:number){this.textures.blitter.mipmaps(this.textures.bound(target).image)}
  copyTexSubImage2D(target:number,mip:number,x:number,y:number,sx:number,sy:number,w:number,h:number){
    this.targets.copyInto(this.textures.bound(target),faceOf(target),mip,x,y,sx,sy,w,h)
  }

  createFramebuffer(){return new Target()}
  bindFramebuffer(type:number,target:Target|null){this.targets.bind(type,target)}
  deleteFramebuffer(){}
  checkFramebufferStatus(){return gl.FRAMEBUFFER_COMPLETE}
  drawBuffers(){} // The simulator uses a single color attachment.
  framebufferTexture2D(type:number,attachment:number,target:number,texture:Texture|null,mip:number){
    this.targets.attach(type,attachment,texture,faceOf(target),mip)
  }
  framebufferRenderbuffer(type:number,attachment:number,_target:number,buffer:RenderBuffer|null){
    this.targets.attach(type,attachment,buffer)
  }
  createRenderbuffer(){return new RenderBuffer(this.commands)}
  bindRenderbuffer(_type:number,value:RenderBuffer){this.renderbuffer=value}
  deleteRenderbuffer(buffer:RenderBuffer){buffer?.release()}
  renderbufferStorage(_type:number,format:number,w:number,h:number){this.renderbuffer!.allocate(1,format,w,h)}
  renderbufferStorageMultisample(_type:number,n:number,format:number,w:number,h:number){this.renderbuffer!.allocate(n,format,w,h)}
  blitFramebuffer(_x:number,_y:number,_w:number,_h:number,_a:number,_b:number,_c:number,_d:number,mask:number){
    this.commands.end()
    this.targets.read.resolveInto(this.targets.draw,mask)
  }

  private capability(cap:number,on:boolean){
    const state=this.pipelines.state
    if(on)this.enabled.add(cap)
    else this.enabled.delete(cap)
    switch(cap){
      case gl.BLEND:state.blend=on;break
      case gl.CULL_FACE:state.cull=on;break
      case gl.DEPTH_TEST:state.depth=on;break
      case gl.SCISSOR_TEST:this.targets.setScissor(on);break
      case gl.POLYGON_OFFSET_FILL:state.bias=on;break
      case gl.SAMPLE_ALPHA_TO_COVERAGE:state.coverage=on;break
    }
  }
  enable(cap:number){this.capability(cap,true)}
  disable(cap:number){this.capability(cap,false)}
  isEnabled(cap:number){return this.enabled.has(cap)}
  viewport(x:number,y:number,w:number,h:number){this.targets.setRect(this.targets.viewport,x,y,w,h)}
  scissor(x:number,y:number,w:number,h:number){this.targets.setRect(this.targets.scissor,x,y,w,h)}
  depthFunc(value:number){this.pipelines.state.comparison=value}
  depthMask(value:boolean){this.pipelines.state.depthWrite=value}
  colorMask(r:boolean,g:boolean,b:boolean,a:boolean){this.pipelines.state.mask=+r+2*+g+4*+b+8*+a}
  frontFace(value:number){this.pipelines.state.front=value}
  cullFace(value:number){this.pipelines.state.side=value}
  polygonOffset(slope:number,units:number){
    this.pipelines.state.slope=slope
    this.pipelines.state.units=units
  }
  blendEquation(value:number){if(value!==gl.FUNC_ADD)throw Error('Unsupported blend operation '+value)}
  blendEquationSeparate(color:number,alpha:number){this.blendEquation(color);this.blendEquation(alpha)}
  blendFunc(src:number,dst:number){this.blendFuncSeparate(src,dst,src,dst)}
  blendColor(){} // No simulator material uses a constant blend factor.
  blendFuncSeparate(src:number,dst:number,srcAlpha:number,dstAlpha:number){
    const state=this.pipelines.state
    state.src=src;state.dst=dst;state.srcAlpha=srcAlpha;state.dstAlpha=dstAlpha
  }
  clearColor(r:number,g:number,b:number,a:number){this.color=[r,g,b,a]}
  clearDepth(depth:number){this.depth=depth}
  clearStencil(){}
  stencilMask(){}
  clear(mask:number){
    const state=this.pipelines.state
    this.targets.clear((mask&gl.COLOR_BUFFER_BIT)&&state.mask?this.color:undefined,
      (mask&gl.DEPTH_BUFFER_BIT)&&state.depthWrite?this.depth:undefined)
  }

  pixels(x:number,y:number,w:number,h:number,destination:Uint8Array){
    return this.targets.pixels(x,y,w,h,destination)
  }
  readPixels(x:number,y:number,w:number,h:number,format:number,type:number,offset:number){
    if(format!==gl.RGBA||type!==gl.UNSIGNED_BYTE||typeof offset!=='number')throw Error('Expected asynchronous RGBA8 readback')
    const output=this.buffer(gl.PIXEL_PACK_BUFFER).bytes.subarray(offset)
    this.copies.push(this.pixels(x,y,w,h,output))
  }
  fenceSync(){
    this.commands.submit()
    const fence={status:gl.TIMEOUT_EXPIRED as number}
    Promise.all([this.device.queue.onSubmittedWorkDone(),...this.copies]).then(
      ()=>fence.status=gl.CONDITION_SATISFIED,()=>fence.status=gl.WAIT_FAILED)
    this.copies=[]
    return fence
  }
  clientWaitSync(fence:{status:number}){return fence.status}
  deleteSync(){}
  flush(){this.commands.submit()}
}

// Only copy enum constants. No native WebGL methods or prototype chain.
for(const name of Object.getOwnPropertyNames(gl)){
  const value=gl[name as keyof typeof gl]
  if(typeof value==='number')Object.defineProperty(WebGPUContext.prototype,name,{value})
}
