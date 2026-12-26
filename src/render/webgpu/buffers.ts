import type {Commands} from './commands'
import type {ShaderPair} from './shader'

const gl=WebGL2RenderingContext
const align=(n:number)=>Math.ceil(n/4)*4
const layoutIds=new Map<string,number>()

// Three keeps the source arrays on its BufferAttributes. Hold views rather
// than making a second copy. The first draw supplies the layout that tells
// us which packed WebGPU representation the buffer needs.
export class SourceBuffer {
  bytes=new Uint8Array(0) as Uint8Array
  // Deleting a GL buffer releases its name. An existing vertex array
  // can still draw with it, even after another geometry sharing the
  // attribute has been evicted. Count the name and each VAO binding.
  private references=1
  version=0
  index?:GPUBuffer
  indexVersion=-1
  readonly users=new Set<Stream>()
  constructor(private commands:Commands){}
  set(source:ArrayBufferView|number){
    this.bytes=typeof source==='number'?new Uint8Array(source):new Uint8Array(source.buffer,source.byteOffset,source.byteLength)
    this.version++
    if(this.index&&this.index.size<align(this.bytes.byteLength)){
      this.commands.retire(this.index)
      this.index=undefined
    }
  }
  sub(offset:number,view:ArrayBufferView,first=0,length=0){
    const unit='BYTES_PER_ELEMENT' in view?Number(view.BYTES_PER_ELEMENT):1
    const start=first*unit
    if(this.bytes.buffer!==view.buffer||this.bytes.byteOffset+offset!==view.byteOffset+start){
      this.bytes.set(new Uint8Array(view.buffer,view.byteOffset+start,length?length*unit:view.byteLength-start),offset)
    }
    this.version++
  }
  indices(type:number){
    if(this.index&&this.indexVersion===this.version)return this.index
    const bytes=type===gl.UNSIGNED_BYTE?Uint16Array.from(this.bytes):this.bytes
    if(this.index)this.commands.retire(this.index)
    const gpu=this.commands.device.createBuffer({label:'Indices',mappedAtCreation:true,
      size:Math.max(4,align(bytes.byteLength)),usage:GPUBufferUsage.INDEX})
    new Uint8Array(gpu.getMappedRange()).set(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength))
    gpu.unmap()
    this.indexVersion=this.version
    return this.index=gpu
  }
  retain(){this.references++}
  release(){
    if(--this.references!==0)return
    this.commands.retire(this.index)
    this.index=undefined
    for(const s of this.users)s.destroy()
    this.users.clear()
    this.bytes=new Uint8Array(0)
  }
}

interface Input {
  source:SourceBuffer
  components:number
  type:number
  normalized:boolean
  stride:number
  offset:number
  divisor:number
}
interface Field extends Input{
  loc:number
  width:number
  output:number
  format:GPUVertexFormat
  convert:boolean
  version:number
}

function field(input:Input,loc:number,output:number):Field{
  const {type,normalized,components}=input
  const width=type===gl.FLOAT?4:type===gl.SHORT||type===gl.UNSIGNED_SHORT?2:1
  const convert=!normalized&&type!==gl.FLOAT
  const size=width===4||convert?components:components<=2?2:4
  const base=width===4||convert?'float32':
    (type===gl.BYTE||type===gl.SHORT?'snorm':'unorm')+width*8
  const format=(base+(size===1?'':'x'+size)) as GPUVertexFormat
  return {...input,loc,width,output,format,convert,version:-1,stride:input.stride||width*components}
}

// Interleaving keeps even the skinned, instanced and lightmapped meshes
// within WebGPU's portable limit of eight vertex buffers. Layouts with
// normalized triples need an explicit fourth component. GL supplies 1
// for a missing W. In particular, _irradiance.w selects the closed or
// open lightmap on surfaces that can move.
class Stream {
  private gpu?:GPUBuffer
  readonly layout:GPUVertexBufferLayout
  private touched=0
  private references=1
  constructor(private commands:Commands,private fields:Field[],private stride:number,instance:boolean,constant:boolean){
    this.layout={arrayStride:constant?0:stride,stepMode:instance?'instance':'vertex',
      attributes:fields.map(f=>({shaderLocation:f.loc,offset:f.output,format:f.format}))}
    for(const f of fields)f.source.users.add(this)
  }
  // Geometry shared by shadows, reflections and the main camera often
  // has identical inputs. Pack and upload it once across those VAOs.
  static acquire(commands:Commands,fields:Field[],stride:number,instance:boolean,constant:boolean){
    for(const stream of fields[0].source.users){
      if(stream.fields.length!==fields.length||stream.layout.stepMode!==(instance?'instance':'vertex'))continue
      if(fields.every((field,i)=>{
        const other=stream.fields[i]
        return field.source===other.source&&field.type===other.type&&field.components===other.components&&
          field.normalized===other.normalized&&field.loc===other.loc&&field.stride===other.stride&&
          field.offset===other.offset&&field.divisor===other.divisor
      })){
        stream.references++
        return stream
      }
    }
    return new Stream(commands,fields,stride,instance,constant)
  }
  buffer(){
    const {fields,commands,stride}=this
    if(this.gpu&&!this.changed()){
      this.touched=commands.serial
      return this.gpu
    }
    // All enabled inputs on a stream have the same vertex/instance count.
    const f=fields[0]
    const count=Math.floor((f.source.bytes.length-f.offset-f.width*f.components)/f.stride)+1
    const size=Math.max(4,stride*count)
    const reuse=this.gpu&&this.gpu.size===size&&this.touched!==commands.serial
    if(!reuse){
      commands.retire(this.gpu)
      this.gpu=commands.device.createBuffer({label:'Vertex stream',size,mappedAtCreation:true,
        usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST})
    }
    const bytes=new Uint8Array(reuse?new ArrayBuffer(size):this.gpu!.getMappedRange())
    // The large rack meshes have hundreds of thousands of vertices.
    // Copy aligned attributes a word at a time and keep a tight loop for
    // packed triples. Normalized triples need the encoded value of one
    // in their fourth lane, including signed normals and short positions.
    const floats=new Float32Array(bytes.buffer)
    for(const f of fields){
      const {source,output,width,offset,components,stride:step}=f
      const input=source.bytes
      f.version=source.version
      if(f.convert){
        const values=width===1?input:new Uint16Array(input.buffer,input.byteOffset,input.byteLength/2)
        for(let i=0,src=offset/width,dst=output/4;i<count;i++,src+=step/width,dst+=stride/4){
          for(let j=0;j<components;j++)floats[dst+j]=values[src+j]
        }
      }else if(step===stride&&stride===components*width&&offset===0&&output===0){
        bytes.set(input)
      }else if(((components*width|step|offset|input.byteOffset)&3)===0){
        const values=new Uint32Array(input.buffer,input.byteOffset,Math.floor(input.byteLength/4))
        const words=new Uint32Array(bytes.buffer)
        const n=components*width/4
        for(let i=0,src=offset/4,dst=output/4;i<count;i++,src+=step/4,dst+=stride/4){
          words[dst]=values[src]
          if(n>=2)words[dst+1]=values[src+1]
          if(n>=3)words[dst+2]=values[src+2]
          if(n===4)words[dst+3]=values[src+3]
        }
      }else if(components===3&&width===1){
        const one=f.type===gl.BYTE?127:255
        for(let i=0,src=offset,dst=output;i<count;i++,src+=step,dst+=stride){
          bytes[dst]=input[src]
          bytes[dst+1]=input[src+1]
          bytes[dst+2]=input[src+2]
          bytes[dst+3]=one
        }
      }else if(components===3&&width===2&&((input.byteOffset|offset|step)&1)===0){
        const values=new Uint16Array(input.buffer,input.byteOffset,Math.floor(input.byteLength/2))
        const shorts=new Uint16Array(bytes.buffer)
        const one=f.type===gl.SHORT?32767:65535
        for(let i=0,src=offset/2,dst=output/2;i<count;i++,src+=step/2,dst+=stride/2){
          shorts[dst]=values[src]
          shorts[dst+1]=values[src+1]
          shorts[dst+2]=values[src+2]
          shorts[dst+3]=one
        }
      }else if(components===2&&width===1){
        for(let i=0,src=offset,dst=output;i<count;i++,src+=step,dst+=stride){
          bytes[dst]=input[src]
          bytes[dst+1]=input[src+1]
        }
      }else{
        const n=components*width
        const pad=components===3&&width<4
        const one=f.type===gl.BYTE||f.type===gl.SHORT?127:255
        for(let i=0,src=offset,dst=output;i<count;i++,src+=step,dst+=stride){
          for(let j=0;j<n;j++)bytes[dst+j]=input[src+j]
          if(pad){
            if(width===2)bytes[dst+n]=255
            bytes[dst+n+width-1]=one
          }
        }
      }
    }
    if(reuse)commands.device.queue.writeBuffer(this.gpu!,0,bytes)
    else this.gpu!.unmap()
    this.touched=commands.serial
    return this.gpu!
  }
  private changed(){
    for(const f of this.fields)if(f.version!==f.source.version)return true
    return false
  }
  release(){if(--this.references===0)this.destroy()}
  destroy(){
    this.commands.retire(this.gpu)
    this.gpu=undefined
    for(const f of this.fields)f.source.users.delete(this)
  }
}

export class VertexArray {
  private elements?:SourceBuffer
  get index(){return this.elements}
  set index(source:SourceBuffer|undefined){
    if(this.elements===source)return
    this.elements?.release()
    this.elements=source
    source?.retain()
  }
  readonly inputs:Input[]=[]
  readonly streams:Stream[]=[]
  layouts:GPUVertexBufferLayout[]=[]
  key=0
  private readonly divisors:number[]=[]
  private linked?:ShaderPair
  constructor(private commands:Commands){}
  pointer(loc:number,source:SourceBuffer,components:number,type:number,normalized:boolean,stride:number,offset:number){
    this.linked=undefined
    const prior=this.inputs[loc]?.source
    if(prior!==source){
      prior?.release()
      source.retain()
    }
    this.inputs[loc]={source,components,type,normalized,stride,offset,divisor:this.divisors[loc]??0}
  }
  divisor(loc:number,n:number){
    this.linked=undefined
    this.divisors[loc]=n
    if(this.inputs[loc])this.inputs[loc].divisor=n
  }
  constant(loc:number,value:ArrayLike<number>){
    const source=new SourceBuffer(this.commands)
    const data=new Float32Array([0,0,0,1])
    data.set(value)
    source.set(data)
    this.pointer(loc,source,4,gl.FLOAT,false,0,0)
    source.release()
    this.inputs[loc].divisor=-1
  }
  prepare(shader:ShaderPair){
    if(this.linked===shader)return
    this.releaseStreams()
    for(let divisor=-1;divisor<=1;divisor++){
      const fields:Field[]=[]
      let stride=0
      for(const a of shader.attributes){
        for(let i=0;i<(a.type===gl.FLOAT_MAT4?4:1);i++){
          const loc=a.location+i
          if(!this.inputs[loc])this.constant(loc,[0,0,0,1])
          const input=this.inputs[loc]
          if(input.divisor!==divisor)continue
          const f=field(input,loc,stride)
          fields.push(f)
          stride+=align((f.convert?4:f.width)*input.components)
        }
      }
      if(fields.length)this.streams.push(Stream.acquire(this.commands,fields,stride,divisor===1||shader.points,divisor<0))
    }
    this.layouts=this.streams.map(s=>s.layout)
    const layout=JSON.stringify(this.layouts)
    this.key=layoutIds.get(layout)??layoutIds.size+1
    layoutIds.set(layout,this.key)
    this.linked=shader
  }
  private releaseStreams(){
    for(const s of this.streams)s.release()
    this.streams.length=0
    this.linked=undefined
  }
  dispose(){
    this.releaseStreams()
    this.index=undefined
    for(const input of this.inputs)input?.source.release()
    this.inputs.length=0
  }
}
