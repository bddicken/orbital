import type {Commands} from './commands'
import type {Sampler} from './shader'

const gl=WebGL2RenderingContext
const formats:Record<number,GPUTextureFormat>={
  [gl.RED]:'r8unorm',[gl.R8]:'r8unorm',[gl.RG8]:'rg8unorm',[gl.RGBA]:'rgba8unorm',[gl.RGBA8]:'rgba8unorm',
  [gl.SRGB8_ALPHA8]:'rgba8unorm-srgb',[gl.RGBA16F]:'rgba16float',[gl.RG16F]:'rg16float',[gl.R16F]:'r16float',
  [gl.RGBA32F]:'rgba32float',[gl.R32F]:'r32float',[gl.RG32F]:'rg32float',
  [gl.DEPTH_COMPONENT16]:'depth16unorm',[gl.DEPTH_COMPONENT24]:'depth32float',[gl.DEPTH_COMPONENT32F]:'depth32float',
}
export const formatFor=(code:number)=>{
  const format=formats[code]
  if(!format)throw Error('Unknown texture format '+code)
  return format
}
const address=(mode:number):GPUAddressMode=>mode===gl.REPEAT?'repeat':mode===gl.MIRRORED_REPEAT?'mirror-repeat':'clamp-to-edge'
export const compares:GPUCompareFunction[]=['never','less','equal','less-equal','greater','not-equal','greater-equal','always']
export const unitTarget=(target:number)=>target>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&target<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z?gl.TEXTURE_CUBE_MAP:target
export const faceOf=(target:number)=>unitTarget(target)===gl.TEXTURE_CUBE_MAP?target-gl.TEXTURE_CUBE_MAP_POSITIVE_X:0
const byDimension:Partial<Record<GPUTextureViewDimension,number>>={'2d':gl.TEXTURE_2D,'3d':gl.TEXTURE_3D,'2d-array':gl.TEXTURE_2D_ARRAY,'cube':gl.TEXTURE_CUBE_MAP}
const dimOf=(target:number):GPUTextureViewDimension=>target===gl.TEXTURE_CUBE_MAP?'cube':
  target===gl.TEXTURE_2D_ARRAY?'2d-array':target===gl.TEXTURE_3D?'3d':'2d'
let version=1

export class ImageSurface {
  readonly texture:GPUTexture
  readonly view:GPUTextureView
  private slices=new Map<number,GPUTextureView>()
  readonly depth:boolean
  lastUse=0
  constructor(device:GPUDevice,readonly format:GPUTextureFormat,readonly width:number,readonly height:number,
    readonly dimension:GPUTextureViewDimension='2d',readonly layers=1,readonly levels=1,readonly samples=1){
    this.depth=format.startsWith('depth')
    const volume=dimension==='3d'
    const usage=GPUTextureUsage.TEXTURE_BINDING|(volume?0:GPUTextureUsage.RENDER_ATTACHMENT)|
      (samples===1?GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC:0)
    this.texture=device.createTexture({label:width+'×'+height+' '+dimension+' '+format,
      dimension:volume?'3d':'2d',size:[width,height,layers],format,mipLevelCount:levels,sampleCount:samples,usage})
    this.view=this.texture.createView({dimension})
  }
  slice(layer:number,mip=0){
    if(this.dimension==='2d'&&this.levels===1)return this.view
    const key=layer*32+mip
    let view=this.slices.get(key)
    if(!view){
      view=this.texture.createView({dimension:'2d',baseArrayLayer:layer,arrayLayerCount:1,baseMipLevel:mip,mipLevelCount:1})
      this.slices.set(key,view)
    }
    return view
  }
}

// Render to each mip in turn, preserving the simulator's texture row order.
export class Blitter {
  private pipelines=new Map<string,GPURenderPipeline>()
  private sampler:GPUSampler
  private groups=new WeakMap<GPUTextureView,GPUBindGroup>()
  constructor(private commands:Commands){
    this.sampler=commands.device.createSampler({minFilter:'linear',magFilter:'linear'})
  }
  private pipeline(format:GPUTextureFormat){
    let pipeline=this.pipelines.get(format)
    if(!pipeline){
      const {device}=this.commands
      const module=device.createShaderModule({label:'Blit',code:`
        struct Vertex { @builtin(position) pos:vec4f, @location(0) uv:vec2f }
        @vertex fn vertex(@builtin(vertex_index) i:u32)->Vertex{
          let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
          return Vertex(vec4f(p*2.-1.,0.,1.),vec2f(p.x,1.-p.y));
        }
        @group(0) @binding(0) var image:texture_2d<f32>;
        @group(0) @binding(1) var bilinear:sampler;
        @fragment fn fragment(v:Vertex)->@location(0) vec4f {
          return textureSampleLevel(image,bilinear,v.uv,0.);
        }`})
      pipeline=device.createRenderPipeline({label:'Mip filter',layout:'auto',
        vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'fragment',targets:[{format}]}})
      this.pipelines.set(format,pipeline)
    }
    return pipeline
  }
  private draw(from:GPUTextureView,to:GPUTextureView,format:GPUTextureFormat){
    const pipeline=this.pipeline(format),{commands}=this
    let group=this.groups.get(from)
    if(!group){
      group=commands.device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
        {binding:0,resource:from},{binding:1,resource:this.sampler}]})
      this.groups.set(from,group)
    }
    commands.end()
    const pass=commands.current.beginRenderPass({timestampWrites:commands.clock.writes(),colorAttachments:[{view:to,loadOp:'clear',storeOp:'store'}]})
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,group)
    pass.draw(3)
    pass.end()
  }
  mipmaps(target:ImageSurface){
    for(let layer=0;layer<target.layers;layer++)for(let level=1;level<target.levels;level++){
      this.draw(target.slice(layer,level-1),target.slice(layer,level),target.format)
    }
    target.lastUse=this.commands.serial
  }
}

export class Texture {
  private surface?:ImageSurface
  private resolved?:ImageSurface
  private spare?:{image:ImageSurface;version:number}
  private format:GPUTextureFormat='rgba8unorm'
  private width=1
  private height=1
  private layers=1
  private levels=1
  dimension:GPUTextureViewDimension='2d'
  private params=new Map<number,number>()
  private state?:GPUSampler
  version=version++
  constructor(private textures:Textures){}
  allocate(target:number,levels:number,format:number,w:number,h:number,d=1){
    const dimension=dimOf(unitTarget(target)),layers=dimension==='cube'?6:d
    const count=Math.max(1,Math.floor(levels))
    const kind=formatFor(format)
    if(this.format===kind&&this.dimension===dimension&&this.width===w&&this.height===h&&
      this.layers===layers&&this.levels===count)return
    this.release()
    this.dimension=dimension
    this.width=w
    this.height=h
    this.layers=layers
    this.levels=count
    this.format=kind
  }
  // Multisample resolves can be bound directly. They belong to the
  // renderbuffer and are retired with it, never copied back through JS.
  alias(image:ImageSurface){
    if(this.resolved===image)return
    this.resolved=image
    this.version=version++
  }
  get image(){
    return this.resolved??(this.surface??=new ImageSurface(this.textures.commands.device,this.format,
      this.width,this.height,this.dimension,this.layers,this.levels))
  }
  // The same skeleton can be posed for two cameras in one submission.
  // A queue write happens before the whole submission, so don't overwrite
  // the texture used by the first pose. Rotate complete replacements and
  // keep the render pass open instead of resolving and reloading MSAA.
  replace(){
    if(this.resolved){
      // An alias belongs to the renderbuffer, never the upload pool.
      this.release()
      return this.image
    }
    const previous={image:this.surface!,version:this.version}
    const {commands}=this.textures
    if(this.spare?.image.lastUse===commands.serial){
      commands.retire(this.spare.image.texture)
      this.spare=undefined
    }
    this.surface=this.spare?.image
    this.version=this.spare?.version??version++
    this.spare=previous
    return this.image
  }
  release(){
    this.textures.commands.retire(this.spare?.image.texture)
    this.spare=undefined
    this.textures.commands.retire(this.surface?.texture)
    this.surface=this.resolved=undefined
    this.state=undefined
    this.version=version++
  }
  parameter(name:number,value:number){
    if(this.params.get(name)===value)return
    this.params.set(name,value)
    if(this.spare)this.spare.version=version++
    this.state=undefined
    this.version=version++
  }
  mipLevels(w:number,h:number){
    const min=this.params.get(gl.TEXTURE_MIN_FILTER)
    if(!min||min===gl.LINEAR||min===gl.NEAREST)return 1
    return Math.min(1+(this.params.get(gl.TEXTURE_MAX_LEVEL)??32),1+Math.floor(Math.log2(Math.max(w,h))))
  }
  get sampler(){
    if(this.state)return this.state
    const get=(p:number,fallback:number)=>this.params.get(p)??fallback
    const min=get(gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR)
    const linear=min===gl.LINEAR||min===gl.LINEAR_MIPMAP_LINEAR||min===gl.LINEAR_MIPMAP_NEAREST
    const mag=get(gl.TEXTURE_MAG_FILTER,gl.LINEAR)===gl.LINEAR
    const mip=min===gl.LINEAR_MIPMAP_LINEAR||min===gl.NEAREST_MIPMAP_LINEAR
    const aniso=linear&&mag&&mip?Math.min(16,Math.max(1,get(0x84fe,1))):1
    const compare=get(gl.TEXTURE_COMPARE_MODE,0)===gl.COMPARE_REF_TO_TEXTURE?
      compares[get(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)-gl.NEVER]:undefined
    const desc:GPUSamplerDescriptor={
      addressModeU:address(get(gl.TEXTURE_WRAP_S,gl.REPEAT)),addressModeV:address(get(gl.TEXTURE_WRAP_T,gl.REPEAT)),
      addressModeW:address(get(gl.TEXTURE_WRAP_R,gl.REPEAT)),compare,maxAnisotropy:aniso,
      minFilter:linear?'linear':'nearest',magFilter:mag?'linear':'nearest',mipmapFilter:mip?'linear':'nearest',
      lodMaxClamp:min===gl.NEAREST||min===gl.LINEAR?0:Math.min(32,get(gl.TEXTURE_MAX_LEVEL,32)),
    }
    return this.state=this.textures.sampler(desc)
  }
}

export type Pixels=ArrayBufferView|GPUCopyExternalImageSource
export class Textures {
  private units:Map<number,Texture>[]=[]
  private current=0
  private params=new Map<number,number>()
  private samplers=new Map<string,GPUSampler>()
  private empty=new Map<string,Texture>()
  readonly blitter:Blitter
  readonly floatFilter:boolean
  constructor(readonly commands:Commands){
    this.floatFilter=commands.device.features.has('float32-filterable')
    this.blitter=new Blitter(commands)
  }
  sampler(desc:GPUSamplerDescriptor){
    const key=JSON.stringify(desc)
    let s=this.samplers.get(key)
    if(!s){
      s=this.commands.device.createSampler(desc)
      this.samplers.set(key,s)
    }
    return s
  }
  select(slot:number){this.current=slot-gl.TEXTURE0}
  bind(target:number,texture:Texture|null){
    const unit=this.units[this.current]??=new Map()
    if(texture)unit.set(target,texture)
    else unit.delete(target)
  }
  bound(target:number){
    const t=this.units[this.current]?.get(unitTarget(target))
    if(!t)throw Error('No texture bound for upload '+target)
    return t
  }
  get(slot:number,uniform:Sampler){
    const target=byDimension[uniform.dimension]!
    const texture=this.units[slot]?.get(target)
    if(texture&&texture.dimension===uniform.dimension&&(!uniform.compare||texture.image.depth))return texture
    // A null uniform in a not-yet-loaded room still needs a valid binding.
    const key=uniform.dimension+uniform.compare
    let fallback=this.empty.get(key)
    if(!fallback){
      fallback=new Texture(this)
      fallback.allocate(target,1,uniform.compare?gl.DEPTH_COMPONENT16:gl.RGBA8,1,1)
      if(uniform.compare)fallback.parameter(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
      this.empty.set(key,fallback)
    }
    return fallback
  }
  setPixelStore(name:number,value:number){this.params.set(name,+value)}
  pixelStore(name:number){return this.params.get(name)??(name===gl.UNPACK_ALIGNMENT?4:0)}
  upload(target:number,mip:number,x:number,y:number,z:number,w:number,h:number,d:number,
    format:number,type:number,pixels:Pixels|null,first=0){
    if(!pixels||!w||!h||!d)return
    const texture=this.bound(target)
    let image=texture.image
    const {commands}=this
    if(image.lastUse===commands.serial){
      if(!x&&!y&&!mip&&target===gl.TEXTURE_2D&&image.levels===1&&w===image.width&&h===image.height&&!image.depth)
        image=texture.replace()
      else commands.submit()
    }
    const queue=commands.device.queue
    const origin={x,y,z:z+faceOf(target)},size=[w,h,d] as const
    const flip=!!this.pixelStore(gl.UNPACK_FLIP_Y_WEBGL)
    const skipX=this.pixelStore(gl.UNPACK_SKIP_PIXELS),skipY=this.pixelStore(gl.UNPACK_SKIP_ROWS)
    if(!ArrayBuffer.isView(pixels)){
      const bitmap=typeof ImageBitmap!=='undefined'&&pixels instanceof ImageBitmap
      queue.copyExternalImageToTexture({source:pixels,origin:[skipX,skipY],flipY:flip&&!bitmap},
        {texture:image.texture,mipLevel:mip,origin,premultipliedAlpha:!!this.pixelStore(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL)},size)
      return
    }
    const components=format===gl.RED||format===gl.DEPTH_COMPONENT?1:format===gl.RG?2:4
    const unit=type===gl.UNSIGNED_BYTE?1:type===gl.FLOAT||type===gl.UNSIGNED_INT?4:2
    const alignment=this.pixelStore(gl.UNPACK_ALIGNMENT)
    const pixel=components*unit
    const pitch=Math.ceil((this.pixelStore(gl.UNPACK_ROW_LENGTH)||w)*pixel/alignment)*alignment
    const rows=this.pixelStore(gl.UNPACK_IMAGE_HEIGHT)||h
    const offset=pixels.byteOffset+first*unit+skipX*pixel+pitch*(skipY+rows*this.pixelStore(gl.UNPACK_SKIP_IMAGES))
    const dest={texture:image.texture,mipLevel:mip,origin}
    if(flip){
      const line=w*pixel,bytes=new Uint8Array(line*h*d)
      for(let k=0;k<d;k++)for(let j=0;j<h;j++){
        bytes.set(new Uint8Array(pixels.buffer,offset+pitch*(k*rows+h-j-1),line),(k*h+j)*line)
      }
      queue.writeTexture(dest,bytes,{bytesPerRow:line,rowsPerImage:h},size)
    }else{
      queue.writeTexture(dest,pixels.buffer,{offset,bytesPerRow:pitch,rowsPerImage:rows},size)
    }
  }
}
