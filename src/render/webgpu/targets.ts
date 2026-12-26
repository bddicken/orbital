import {ImageSurface,Texture,formatFor,type Textures} from './textures'
import type {Commands} from './commands'

const gl=WebGL2RenderingContext
export type Rect=[number,number,number,number]
export type Color=[number,number,number,number]

export class RenderBuffer {
  image!:ImageSurface
  resolve?:ImageSurface
  constructor(private commands:Commands){}
  allocate(samples:number,format:number,width:number,height:number,display?:GPUTextureFormat){
    this.release()
    const kind=display??formatFor(format)
    this.image=new ImageSurface(this.commands.device,kind,width,height,'2d',1,1,samples>1?4:1)
    if(!display&&!this.image.depth&&samples>1)this.resolve=new ImageSurface(this.commands.device,kind,width,height)
  }
  release(){
    this.commands.retire(this.image?.texture)
    this.commands.retire(this.resolve?.texture)
    this.resolve=undefined
  }
}

export class Target {
  constructor(readonly canvas=false){}
  color?:Texture|RenderBuffer
  depth?:Texture|RenderBuffer
  layer=0
  mip=0
  get width(){return Math.max(1,(this.color??this.depth)!.image.width>>this.mip)}
  get height(){return Math.max(1,(this.color??this.depth)!.image.height>>this.mip)}
  get colorRead(){return this.color instanceof RenderBuffer&&this.color.resolve||this.color!.image}
  resolveInto(to:Target,mask:number){
    if((mask&gl.COLOR_BUFFER_BIT)&&to.color instanceof Texture)to.color.alias(this.colorRead)
    if((mask&gl.DEPTH_BUFFER_BIT)&&to.depth instanceof Texture&&this.depth)to.depth.alias(this.depth.image)
  }
}

function clip(rect:Rect,w:number,h:number):Rect{
  const x=Math.max(0,rect[0]),y=Math.max(0,rect[1])
  return [x,y,Math.max(0,Math.min(w,rect[0]+rect[2])-x),Math.max(0,Math.min(h,rect[1]+rect[3])-y)]
}

export class Targets {
  private screen=new Target(true)
  private screenClear?:{color:Color;depth:number}
  private drawn=false
  private partial=new Map<string,GPURenderPipeline>()
  private drawTarget:Target=this.screen
  private readTarget:Target=this.screen
  readonly viewport:Rect
  readonly scissor:Rect
  scissorTest=false
  private rectChanged=true
  private active?:GPURenderPassEncoder
  private commands:Commands
  readonly format=navigator.gpu.getPreferredCanvasFormat()
  constructor(textures:Textures,private canvas:HTMLCanvasElement,private context:GPUCanvasContext){
    this.commands=textures.commands
    context.configure({device:this.commands.device,format:this.format,alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
    this.viewport=[0,0,canvas.width,canvas.height]
    this.scissor=[...this.viewport]
    this.screen.color=new RenderBuffer(this.commands)
    this.screen.depth=new RenderBuffer(this.commands)
  }
  private checkScreen(){
    const {width,height}=this.canvas,color=this.screen.color as RenderBuffer
    if(color.image&&color.image.width===width&&color.image.height===height)return
    this.commands.end()
    color.allocate(4,gl.RGBA8,width,height,this.format)
    ;(this.screen.depth as RenderBuffer).allocate(4,gl.DEPTH_COMPONENT32F,width,height)
  }
  get draw(){
    if(this.drawTarget===this.screen)this.checkScreen()
    return this.drawTarget
  }
  get read(){
    if(this.readTarget===this.screen)this.checkScreen()
    return this.readTarget
  }
  bind(type:number,target:Target|null){
    const next=target??this.screen
    if(type!==gl.DRAW_FRAMEBUFFER)this.readTarget=next
    if(type!==gl.READ_FRAMEBUFFER&&this.drawTarget!==next){
      this.commands.end()
      this.drawTarget=next
    }
  }
  attach(type:number,attachment:number,image:RenderBuffer|Texture|null,layer=0,mip=0){
    const target=type===gl.READ_FRAMEBUFFER?this.read:this.draw
    if(target===this.drawTarget)this.commands.end()
    if(attachment===gl.COLOR_ATTACHMENT0){
      target.color=image??undefined
      target.layer=layer
      target.mip=mip
    }else if(attachment===gl.DEPTH_ATTACHMENT)target.depth=image??undefined
    else throw Error('Unsupported render attachment '+attachment)
  }
  setRect(rect:Rect,x:number,y:number,w:number,h:number){
    rect[0]=Math.trunc(x);rect[1]=Math.trunc(y);rect[2]=Math.trunc(w);rect[3]=Math.trunc(h)
    this.rectChanged=true
  }
  setScissor(on:boolean){this.scissorTest=on;this.rectChanged=true}
  private begin(color?:Color,depth?:number,target=this.draw){
    const {commands}=this
    commands.end()
    const {color:surface,depth:z,layer,mip}=target
    if(target.canvas){
      this.drawn=true
      if(this.screenClear){
        color??=this.screenClear.color
        depth??=this.screenClear.depth
        this.screenClear=undefined
      }
    }
    const attachments:GPURenderPassColorAttachment[]=[]
    if(surface){
      surface.image.lastUse=commands.serial
      const resolve=surface instanceof RenderBuffer?surface.resolve:undefined
      if(resolve)resolve.lastUse=commands.serial
      // Let the render pass itself resolve into the swapchain. The
      // multisampled attachment still holds the background when another
      // draw returns to the canvas later in the frame.
      const resolveTarget=target.canvas?this.context.getCurrentTexture().createView():resolve?.view
      attachments.push({view:surface.image.slice(layer,mip),resolveTarget,
        loadOp:color?'clear':'load',clearValue:color,storeOp:'store'})
    }
    if(z)z.image.lastUse=commands.serial
    const pass=commands.current.beginRenderPass({
      colorAttachments:attachments,timestampWrites:commands.clock.writes(target.canvas),
      depthStencilAttachment:z?{view:z.image.slice(0),depthClearValue:depth,
        depthLoadOp:depth===undefined?'load':'clear',depthStoreOp:'store'}:undefined,
    })
    return commands.pass=pass
  }
  pass(){
    const pass=this.commands.pass??this.begin()
    if(this.rectChanged||pass!==this.active){
      this.active=pass
      const {width:w,height:h,canvas}=this.draw
      const [x,y,width,height]=clip(this.viewport,w,h)
      const sc=this.scissorTest?clip(this.scissor,w,h):[0,0,w,h]
      if(!width||!height||!sc[2]||!sc[3]){this.rectChanged=true;return}
      pass.setViewport(x,canvas?h-y-height:y,width,height,0,1)
      pass.setScissorRect(sc[0],canvas?h-sc[1]-sc[3]:sc[1],sc[2],sc[3])
      this.rectChanged=false
    }
    return pass
  }
  clear(color:Color|undefined,depth:number|undefined){
    const {width:w,height:h}=this.draw
    if(this.scissorTest){
      const rect=clip(this.scissor,w,h)
      if(!rect[2]||!rect[3])return
      if(rect[2]!==w||rect[3]!==h){
        this.clearRegion(rect,color,depth)
        return
      }
    }
    // Earth tiles and reflection maps can be updated after the screen
    // clear, before the first sky draw. Fold that clear into the first
    // real pass so a target switch doesn't resolve an empty MSAA frame.
    if(this.drawTarget.canvas&&color&&depth!==undefined){
      this.commands.end()
      this.screenClear={color:[...color],depth}
    }else this.begin(color,depth)
  }
  // A loadOp clear always covers the entire attachment. Mirrors, the
  // cabin region cache and the shadow atlas also clear smaller rectangles.
  private clearRegion(rect:Rect,color?:Color,depth?:number){
    const target=this.draw,{commands}=this,{device}=commands
    const c=target.color!.image,z=target.depth?.image
    const key=[c.format,c.samples,z?.format,!!color,depth!==undefined].join('/')
    let pipeline=this.partial.get(key)
    if(!pipeline){
      const module=device.createShaderModule({label:'Region clear',code:`
        struct Values { color:vec4f, depth:vec4f }
        @group(0) @binding(0) var<uniform> values:Values;
        @vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
          return vec4f(vec2f(f32((i<<1u)&2u),f32(i&2u))*2.-1.,values.depth.x,1.);
        }
        @fragment fn fragment()->@location(0) vec4f { return values.color; }`})
      pipeline=device.createRenderPipeline({label:'Region clear',layout:'auto',
        vertex:{module,entryPoint:'vertex'},fragment:{module,entryPoint:'fragment',targets:[{format:c.format,writeMask:color?15:0}]},
        depthStencil:z?{format:z.format,depthWriteEnabled:depth!==undefined,depthCompare:'always'}:undefined,
        multisample:{count:c.samples}})
      this.partial.set(key,pipeline)
    }
    const values=new Float32Array(8)
    if(color)values.set(color)
    if(depth!==undefined)values[4]=depth
    const offset=commands.snapshot(new Uint32Array(values.buffer))
    const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:[{binding:0,resource:{buffer:commands.arena,offset,size:32}}]})
    const pass=this.begin()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,group)
    if(target.canvas)rect[1]=target.height-rect[1]-rect[3]
    pass.setScissorRect(...rect)
    pass.draw(3)
    this.rectChanged=true
  }
  present(){
    if(this.screenClear)this.begin(undefined,undefined,this.screen)
    if(this.drawn){
      this.commands.end()
      this.commands.clock.finish()
      this.drawn=false
    }
    this.commands.submit()
  }
  copyInto(destination:Texture,layer:number,level:number,x:number,y:number,sx:number,sy:number,w:number,h:number){
    const source=this.read
    const {commands}=this
    commands.end()
    commands.current.copyTextureToTexture(
      {texture:source.colorRead.texture,mipLevel:source.mip,origin:[sx,sy,source.layer]},
      {texture:destination.image.texture,mipLevel:level,origin:[x,y,layer]},[w,h,1])
    destination.image.lastUse=commands.serial
  }
  // The light meter reads a small RGBA8 rectangle asynchronously. Retain
  // the GL row order and remove WebGPU's 256-byte copy padding.
  async pixels(x:number,y:number,width:number,height:number,destination:Uint8Array){
    const {commands,read}=this
    if(read.canvas&&this.screenClear)this.begin(undefined,undefined,read)
    const pitch=Math.ceil(width*4/256)*256
    const buffer=commands.device.createBuffer({label:'Meter readback',size:height*pitch,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
    commands.end()
    const texture=read.canvas?this.context.getCurrentTexture():read.colorRead.texture
    commands.current.copyTextureToBuffer({texture,origin:[x,read.canvas?read.height-y-height:y,read.layer],mipLevel:read.mip},
      {buffer,bytesPerRow:pitch},[width,height,1])
    commands.submit()
    try{
      await buffer.mapAsync(GPUMapMode.READ)
      const data=new Uint8Array(buffer.getMappedRange())
      for(let row=0;row<height;row++){
        const first=(read.canvas?height-1-row:row)*pitch
        destination.set(data.subarray(first,first+width*4),row*width*4)
      }
      if(read.canvas&&this.format==='bgra8unorm')for(let i=0;i<width*height*4;i+=4){
        const red=destination[i]
        destination[i]=destination[i+2]
        destination[i+2]=red
      }
    }finally{buffer.destroy()}
  }
}
