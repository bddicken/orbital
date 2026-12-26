import {Compiler,programKey,Translation} from './compiler'
import {Parameters} from './uniforms'
import {compares,type Texture,type Textures} from './textures'
import type {Targets,Target} from './targets'
import type {VertexArray} from './buffers'

const gl=WebGL2RenderingContext

// Shadow comparisons remain native comparison samples. The optics passes
// also read the camera depth buffer directly. WebGPU doesn't resolve depth
// when resolving MSAA color. Take sample zero, as the GL blit does.
function cameraDepth(source:string,samples:number){
  const type=samples>1?'texture_depth_multisampled_2d':'texture_depth_2d'
  return source.replace('var txuDepth: texture_2d<f32>;','var txuDepth: '+type+';')
    .replace(/textureLoad\(txuDepth, (.+), 0i\);/g,'vec4f(textureLoad(txuDepth, $1, 0));')
    .replace(/textureSample(?:Level)?\(txuDepth, spuDepth, (\w+)(?:, 0f)?\)/g,'readCameraDepth($1)')+`
fn readCameraDepth(uv:vec2f)->vec4f {
  let size=vec2i(textureDimensions(txuDepth));
  let p=clamp(vec2i(uv*vec2f(size)),vec2i(0),size-1);
  return vec4f(textureLoad(txuDepth,p,0));
}`
}

const factors:Record<number,GPUBlendFactor>={
  [gl.ZERO]:'zero',[gl.ONE]:'one',[gl.SRC_ALPHA]:'src-alpha',[gl.ONE_MINUS_SRC_ALPHA]:'one-minus-src-alpha',
  [gl.SRC_COLOR]:'src',[gl.ONE_MINUS_SRC_COLOR]:'one-minus-src',
  [gl.DST_ALPHA]:'dst-alpha',[gl.ONE_MINUS_DST_ALPHA]:'one-minus-dst-alpha',
  [gl.DST_COLOR]:'dst',[gl.ONE_MINUS_DST_COLOR]:'one-minus-dst',
}
export class State {
  depth=false
  depthWrite=true
  comparison:number=gl.LESS
  blend=false
  src:number=gl.ONE
  dst:number=gl.ZERO
  srcAlpha:number=gl.ONE
  dstAlpha:number=gl.ZERO
  cull=false
  side:number=gl.BACK
  front:number=gl.CCW
  bias=false
  slope=0
  units=0
  mask=15
  coverage=false
  zeroToOne=false

  signature(target:Target,canvas?:GPUTextureFormat){
    const c=target.color?.image,z=target.depth?.image
    return [canvas??c?.format,!!canvas,c?.samples,z?.format,this.depth?this.comparison:0,
      +(this.depth&&this.depthWrite),this.cull?this.side:0,this.front,this.mask,+this.coverage,
      this.bias?this.slope:0,this.bias?this.units:0,
      this.blend?this.src:0,this.blend?this.dst:0,this.blend?this.srcAlpha:0,this.blend?this.dstAlpha:0].join('/')
  }
  get blending():GPUBlendState|undefined{
    if(this.blend)return {
      color:{srcFactor:factors[this.src],dstFactor:factors[this.dst]},
      alpha:{srcFactor:factors[this.srcAlpha],dstFactor:factors[this.dstAlpha]},
    }
  }
}

class Variant {
  private readonly groupLayout:GPUBindGroupLayout
  private readonly layout:GPUPipelineLayout
  private readonly fragment:GPUShaderModule
  private pipelines=new Map<string,GPURenderPipeline>()
  private pending=new Map<string,Promise<void>>()
  private groups=new Map<string,GPUBindGroup>()
  private last?:GPUBindGroup
  private versions:number[]=[]
  constructor(private program:Compiled,private textures:Textures,depthSamples:number,nearestMask:number){
    const {shader,label}=program,{device}=textures.commands
    const entries:GPUBindGroupLayoutEntry[]=[
      {binding:0,visibility:3,buffer:{hasDynamicOffset:true,minBindingSize:shader.words*4}},
    ]
    for(const [i,{binding,visibility,dimension,compare,name}] of shader.samplers.entries()){
      const depth=name==='uDepth'&&depthSamples>0
      // Skeletons, morphs and illumination tables use exact texels.
      // A float32 texture need not be filterable on these devices.
      const nearest=!!(nearestMask&(1<<i))
      entries.push({binding,visibility,texture:{viewDimension:dimension,
        sampleType:compare||depth?'depth':nearest?'unfilterable-float':'float',multisampled:depth&&depthSamples>1}},
        {binding:binding+1,visibility,sampler:{type:compare?'comparison':nearest?'non-filtering':'filtering'}})
    }
    this.groupLayout=device.createBindGroupLayout({label,entries})
    this.layout=device.createPipelineLayout({label,bindGroupLayouts:[this.groupLayout]})
    const code=depthSamples?cameraDepth(shader.fragment,depthSamples):shader.fragment
    this.fragment=device.createShaderModule({label:label+' fragment',code})
  }
  pipeline(target:Target,state:State,vao:VertexArray,warm?:Set<Promise<void>>,canvas?:GPUTextureFormat){
    const key=state.signature(target,canvas)+'/'+vao.key
    const prior=this.pipelines.get(key)
    if(prior)return prior
    const pending=this.pending.get(key)
    if(warm&&pending){warm.add(pending);return}
    const {program:{vertex,shader,label}}=this
    const color=target.color?.image,z=target.depth?.image
    const samples=color?.samples??z?.samples??1
    const {device}=this.textures.commands
    const desc:GPURenderPipelineDescriptor={label,layout:this.layout,
      vertex:{module:vertex,buffers:vao.layouts},
      fragment:{module:this.fragment,targets:color?[{format:canvas??color.format,blend:state.blending,writeMask:state.mask}]:[]},
      primitive:{topology:shader.points?'triangle-strip':'triangle-list',
        frontFace:(state.front===gl.CCW)===!!canvas?'ccw':'cw',
        cullMode:state.cull&&!shader.points?(state.side===gl.FRONT?'front':'back'):'none'},
      depthStencil:z?{format:z.format,depthWriteEnabled:state.depth&&state.depthWrite,
        depthCompare:state.depth?compares[state.comparison-gl.NEVER]:'always',
        depthBias:state.bias?Math.round(state.units):0,depthBiasSlopeScale:state.bias?state.slope:0}:undefined,
      multisample:{count:samples,alphaToCoverageEnabled:samples>1&&state.coverage},
    }
    if(warm){
      const ready=device.createRenderPipelineAsync(desc).then(pipeline=>{
        this.pipelines.set(key,pipeline)
      }).finally(()=>this.pending.delete(key))
      this.pending.set(key,ready)
      warm.add(ready)
      return
    }
    const pipeline=device.createRenderPipeline(desc)
    this.pipelines.set(key,pipeline)
    return pipeline
  }
  group(textures:Texture[]){
    let same=!!this.last
    for(let i=0;i<textures.length;i++){
      const current=textures[i].version
      if(current!==this.versions[i]){
        same=false
        this.versions[i]=current
      }
    }
    if(same)return this.last!
    const key=this.versions.join('/')
    let group=this.groups.get(key)
    if(group)return this.last=group
    const {program:{shader,label},textures:{commands}}=this
    const entries:GPUBindGroupEntry[]=[{binding:0,resource:{buffer:commands.arena,size:shader.words*4}}]
    for(let i=0;i<textures.length;i++){
      const {binding}=shader.samplers[i],texture=textures[i]
      entries.push({binding,resource:texture.image.view},{binding:binding+1,resource:texture.sampler})
    }
    group=commands.device.createBindGroup({label,layout:this.groupLayout,entries})
    // Limit retention of old views as rooms, mirrors and display sizes change.
    if(this.groups.size>=64)this.groups.delete(this.groups.keys().next().value!)
    this.groups.set(key,group)
    return this.last=group
  }
}

class Compiled {
  private module?:GPUShaderModule
  private variants=new Map<number,Variant>()
  constructor(readonly translation:Translation,readonly label:string,private textures:Textures){}
  get shader(){return this.translation.shader}
  get vertex(){
    return this.module??=this.textures.commands.device.createShaderModule({label:this.label+' vertex',code:this.shader.vertex})
  }
  variant(samples:number,nearestMask:number){
    const key=nearestMask*8+samples
    let variant=this.variants.get(key)
    if(!variant){
      variant=new Variant(this,this.textures,samples,nearestMask)
      this.variants.set(key,variant)
    }
    return variant
  }
}

export interface Stage {type:number;source:string}
export class Program {
  vertex?:Stage
  fragment?:Stage
  compiled!:Compiled
  private parameters?:Parameters
  get values(){return this.parameters??=new Parameters(this.shader)}
  readonly bound:Texture[]=[]
  get shader(){return this.compiled.shader}
}

export class Pipelines {
  readonly compiler=new Compiler()
  readonly state=new State()
  program!:Program
  private cache=new Map<string,Compiled>()
  private warm?:Set<Promise<void>>
  private mainOnly=false
  private warmScreen=false
  private lastPass?:GPURenderPassEncoder
  private lastPipeline?:GPURenderPipeline
  private lastIndex?:GPUBuffer
  private lastStreams:GPUBuffer[]=[]
  private offsets=new Uint32Array(1)
  // The simulator already draws disposable frames into tiny targets to
  // prime every vertex layout. Start compiling their pipelines in parallel
  // and upload their buffers without ever putting a wait on the GPU queue.
  async prepare(draw:()=>void,mainOnly:boolean,screen:boolean){
    const pending=this.warm=new Set<Promise<void>>()
    this.mainOnly=mainOnly
    this.warmScreen=screen
    try{draw()}
    finally{
      this.warm=undefined
      await Promise.all(pending)
    }
  }
  constructor(private textures:Textures,private targets:Targets){}
  link(program:Program){
    const vertex=program.vertex!.source,fragment=program.fragment!.source
    const label=/#define SHADER_NAME (.+)/.exec(fragment)?.[1]??'Station'
    const key=programKey(vertex,fragment)
    let compiled=this.cache.get(key)
    if(!compiled){
      compiled=new Compiled(new Translation(this.compiler,vertex,fragment),label,this.textures)
      if(this.cache.size>=512)this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(key,compiled)
    }
    program.compiled=compiled
    program.vertex=program.fragment=undefined
  }
  draw(vao:VertexArray,mode:number,first:number,count:number,instances:number,indexType?:number){
    if(!count||!instances)return
    const {program,state,targets,textures}=this,{commands}=textures
    const {values,shader,compiled,bound}=program
    if(mode!==(shader.points?gl.POINTS:gl.TRIANGLES))throw Error('Unsupported primitive '+mode)
    vao.prepare(shader)
    const v=values.floats,target=targets.draw
    v[0]=targets.viewport[2];v[1]=targets.viewport[3]
    v[2]=state.zeroToOne?1:.5;v[3]=target.canvas?target.height:0
    const warm=this.warm&&(!this.mainOnly||state.zeroToOne)?this.warm:undefined
    const offset=warm?0:commands.snapshot(values.words)
    let samples=0,nearestMask=0
    for(let i=0;i<shader.samplers.length;i++){
      const spec=shader.samplers[i]
      const texture=bound[i]=textures.get(values.units[i],spec)
      const image=texture.image
      if(!warm)image.lastUse=commands.serial
      if(spec.name==='uDepth'&&image.depth)samples=image.samples
      if(!textures.floatFilter&&!image.depth&&image.format.endsWith('32float'))nearestMask|=1<<i
    }
    const variant=compiled.variant(samples,nearestMask)
    const canvas=target.canvas||warm&&this.warmScreen?targets.format:undefined
    const pipeline=variant.pipeline(target,state,vao,warm,canvas)
    if(warm){
      for(const stream of vao.streams)stream.buffer()
      if(indexType)vao.index!.indices(indexType)
      return
    }
    const pass=targets.pass()
    if(!pass||!pipeline)return
    if(pass!==this.lastPass){
      this.lastPass=pass
      this.lastPipeline=this.lastIndex=undefined
      this.lastStreams.length=0
    }
    if(pipeline!==this.lastPipeline)pass.setPipeline(this.lastPipeline=pipeline)
    this.offsets[0]=offset
    pass.setBindGroup(0,variant.group(bound),this.offsets,0,1)
    for(let i=0;i<vao.streams.length;i++){
      const buffer=vao.streams[i].buffer()
      if(this.lastStreams[i]!==buffer)pass.setVertexBuffer(i,this.lastStreams[i]=buffer)
    }
    if(indexType){
      const large=indexType===gl.UNSIGNED_INT
      const index=vao.index!.indices(indexType)
      if(index!==this.lastIndex)pass.setIndexBuffer(this.lastIndex=index,large?'uint32':'uint16')
      pass.drawIndexed(count,instances,first/(large?4:indexType===gl.UNSIGNED_BYTE?1:2))
      return pass
    }else if(shader.points)pass.draw(4,count,0,first)
    else pass.draw(count,instances,first)
  }
}
