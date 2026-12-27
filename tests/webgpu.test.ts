import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {WebGLRenderer} from 'three'
import {SectionBatch} from '../src/render/section-batches'
import {DeviceClock} from '../src/render/webgpu/clock'
import {Commands} from '../src/render/webgpu/commands'
import {preprocess} from '../src/render/webgpu/preprocess'
import {compileShaders} from '../src/render/webgpu/shader'
import {Parameters} from '../src/render/webgpu/uniforms'
import {Compiler,programKey,ShaderError,Translation} from '../src/render/webgpu/compiler'

const vertex=`#version 300 es
  #define attribute in
  #define varying out
  attribute vec3 position;
  attribute vec3 unusedNormal;
  uniform mat4 modelViewMatrix;
  uniform mat3 normalMatrix;
  varying vec3 light;
  void main(){
    light=normalMatrix*position;
    gl_Position=modelViewMatrix*vec4(position,1.);
  }`
const fragment=`#version 300 es
  precision highp float;
  #define varying in
  varying vec3 light, unused;
  out vec4 color;
  uniform vec2 taps[2];
  uniform vec3 directions[2];
  uniform bool on;
  uniform int count;
  uniform sampler2D image;
  uniform sampler2D unusedMap;
  vec4 helper(){return texture(unusedMap,light.xy);}
  void main(){
    color=on?texture(image,taps[count]+light.xy):vec4(directions[0],1.);
  }`

test('shadow programs share unused side flags and preserve side-dependent shaders',()=>{
  const both='#define DOUBLE_SIDED\n',flipped='#define FLIP_SIDED\n'
  assert.equal(programKey(both+vertex,both+fragment),programKey(flipped+vertex,flipped+fragment))
  for(const flag of ['DOUBLE_SIDED','FLIP_SIDED']){
    const conditional='#ifdef '+flag+'\n#define SHADED\n#endif\n'
    assert.notEqual(programKey(both+conditional+vertex,fragment),programKey(flipped+conditional+vertex,fragment))
    assert.notEqual(programKey(vertex,both+conditional+fragment),programKey(vertex,flipped+conditional+fragment))
  }
})

test('WebGPU shader preprocessing follows nested Three material switches and macro arguments',()=>{
  const source=`
    #define LIGHTS 2
    #define VALUE(x,y) ((x)+(y))
    #if defined(GL_ES) && LIGHTS+1 == 3
      #if LIGHTS == 0
        wrong
      #elif !defined(MISSING)
        highp float gain=VALUE(LIGHTS,max(1,2));
      #else
        wrong
      #endif
    #endif
    #undef LIGHTS
    #ifdef LIGHTS
      wrong
    #endif`
  assert.equal(preprocess(source).trim(),'float gain=((2)+(max(1,2)));')
  assert.throws(()=>preprocess('#ifdef BAD\n'),/Unclosed/)
})

test('reflection drops unreachable samplers and unmatched unlit varyings',()=>{
  const shader=compileShaders(vertex,fragment)
  assert.deepEqual(shader.attributes.map(a=>a.name),['position'])
  assert.deepEqual(shader.samplers,[{name:'image',binding:1,dimension:'2d',visibility:2,compare:false}])
  assert.deepEqual(shader.uniforms.map(u=>u.name),['modelViewMatrix','normalMatrix','taps[0]','directions[0]','on','count','image'])
  assert.doesNotMatch(shader.fragment,/unused/)
  assert.match(shader.vertex,/@invariant @builtin\(position\)/)
  assert.match(shader.fragment,/@location\(0\) light:/)
})

test('multisample shadow coordinates interpolate at a covered location on both stages',()=>{
  const name='vDirectionalShadowCoord'
  const v=vertex.replace('varying vec3 light;',`centroid varying vec4 ${name}[1]; varying vec3 light;`)
    .replace('light=normalMatrix',`${name}[0]=vec4(position,1.); light=normalMatrix`)
  const f=fragment.replace('varying vec3 light,',`centroid varying vec4 ${name}[1]; varying vec3 light,`)
    .replace('taps[count]+light.xy',`taps[count]+light.xy+${name}[0].xy`)
  const {vertex:vs,fragment:fs}=compileShaders(v,f)
  for(const stage of [vs,fs]){
    assert.match(stage,/@interpolate\(perspective, centroid\) @location\(0\) vDirectionalShadowCoord:/)
    assert.equal(stage.match(/centroid/g)?.length,1)
    assert.match(stage,/@location\(1\) light:/)
  }
})

test('draw snapshots preserve matrix columns, padded arrays, integer flags and sampler units',()=>{
  const shader=compileShaders(vertex,fragment)
  const values=new Parameters(shader)
  const loc=(name:string)=>values.locations.get(name)!
  const data=(name:string,n:number)=>Array.from(values.floats.slice(loc(name).at,loc(name).at+n))
  const normal=loc('normalMatrix')
  assert.equal(normal.at,20)
  normal.write([1,2,3,4,5,6,7,8,9])
  assert.deepEqual(data('normalMatrix',12),[1,2,3,0,4,5,6,0,7,8,9,0])
  assert.equal(loc('taps'),loc('taps[0]'))
  loc('taps').write([1,2,3,4])
  loc('directions').write([1,2,3,4,5,6])
  assert.deepEqual(data('taps',8),[1,2,0,0,3,4,0,0])
  assert.deepEqual(data('directions',8),[1,2,3,0,4,5,6,0])
  loc('on').write([1])
  loc('count').write([-1])
  loc('image').write([5])
  assert.equal(values.words[loc('on').at],1)
  assert.equal(values.integers[loc('count').at],-1)
  assert.equal(values.units[0],5)
  assert.equal(values.words[0],0)
  assert.equal(values.words.byteLength%16,0)
})

test('a matrix attribute occupies four slots and shadow samplers retain comparison types',()=>{
  const pair=compileShaders(`
    in mat4 instanceMatrix;
    in vec3 position;
    struct Light { vec3 color; float intensity; };
    uniform Light lights[2];
    out vec3 coord;
    void main(){
      coord=lights[1].intensity*lights[0].color;
      gl_Position=instanceMatrix*vec4(position,1.);
    }`,`
    in vec3 coord;
    uniform sampler2DShadow shadowMap[1];
    out vec4 color;
    float shadow(sampler2DShadow tex,vec3 uv){return texture(tex,uv);}
    void main(){color=vec4(shadow(shadowMap[0],coord));}`)
  assert.deepEqual(pair.attributes.map(a=>a.location),[0,4])
  assert.equal(pair.samplers[0].compare,true)
  assert.match(pair.fragment,/textureSampleCompare/)
  const p=new Parameters(pair)
  assert.equal(p.locations.get('lights[0].intensity')?.at,7)
  assert.equal(p.locations.get('lights[1].color')?.at,8)
  assert.equal(p.locations.get('shadowMap'),p.locations.get('shadowMap[0]'))
})

test('point sprites use the quad vertex index and interpolate their local coordinates',()=>{
  const pair=compileShaders(`
    in vec3 position;
    void main(){gl_Position=vec4(position,1.);gl_PointSize=3.;}`,`
    out vec4 color;
    void main(){color=vec4(gl_PointCoord,1.,1.);}`)
  assert.equal(pair.points,true)
  assert.match(pair.vertex,/@builtin\(vertex_index\)/)
  assert.match(pair.fragment,/spriteCoord/)
})

test('a blocked shader worker still resolves every pending material, including a bad one',t=>{
  class Worker {
    postMessage(){}
    terminate(){}
  }
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:Worker})
  t.after(()=>{Reflect.deleteProperty(globalThis,'Worker')})
  const compiler=new Compiler()
  const bad=new Translation(compiler,'#ifdef BROKEN',fragment)
  const good=new Translation(compiler,vertex,fragment)
  assert.equal(bad.ready,false)
  assert.equal(good.ready,false)
  compiler.stop(true)
  assert.equal(bad.ready,true)
  assert.throws(()=>bad.shader,ShaderError)
  assert.equal(good.ready,true)
  assert.deepEqual(good.shader,compileShaders(vertex,fragment))
})

test('screen-space derivatives and fragment coordinates account for the canvas orientation',()=>{
  const pair=compileShaders('void main(){gl_Position=vec4(1.);}',`
    out vec4 color;
    void main(){color=vec4(dFdy(gl_FragCoord.y));}`)
  assert.match(pair.fragment,/pixelCoords/)
  assert.match(pair.fragment,/surfaceDy/)
  assert.match(pair.fragment,/dpdy/)
  assert.match(pair.fragment,/gpuViewport/)
})

test('cabin projection keeps explicit gradients when a sampler is passed through a GLSL helper',()=>{
  const pair=compileShaders('void main(){gl_Position=vec4(1.);}',`
    uniform sampler2D grain;
    out vec4 color;
    vec4 panel(sampler2D field,vec3 uv){
      vec3 sx=dFdx(uv),sy=dFdy(uv);
      if(uv.x>0.)return textureGrad(field,uv.yz,sx.yz,sy.yz);
      return vec4(0.);
    }
    void main(){color=panel(grain,gl_FragCoord.xyz);}`)
  assert.deepEqual(pair.samplers.map(s=>s.name),['grain'])
  assert.match(pair.fragment,/textureSampleGrad\(/)
  assert.match(pair.fragment,/surfaceDy/)
})

test('failed WebGPU submissions recover once and never queue readbacks or resubmit a finished encoder',async t=>{
  Object.defineProperty(globalThis,'GPUBufferUsage',{configurable:true,value:{UNIFORM:64,COPY_DST:8}})
  t.after(()=>{Reflect.deleteProperty(globalThis,'GPUBufferUsage')})
  const failure=new DOMException('Cannot submit','OperationError')
  let finishes=0,readbacks=0
  const device={
    limits:{minUniformBufferOffsetAlignment:256},features:new Set(),
    createBuffer:()=>({}),createCommandEncoder:()=>({finish(){finishes++;return {}}}),
    queue:{submit(){throw failure}},
  } as unknown as GPUDevice
  for(const immediate of [true,false]){
    const failures:unknown[]=[]
    const commands=new Commands(device,error=>{failures.push(error);return true})
    void commands.current
    commands.afterSubmit(()=>readbacks++)
    if(immediate)commands.submit()
    await Promise.resolve()
    assert.deepEqual(failures,[failure])
  }
  assert.equal(finishes,2)
  assert.equal(readbacks,0)
  const forced=new Commands(device,()=>false)
  void forced.current
  assert.throws(()=>forced.submit(),error=>error===failure)
  await Promise.resolve()
  assert.equal(finishes,3)
})

test('skipped refreshes consume only the previous WebGPU submission even without timestamp queries',async()=>{
  const pending:{resolve:()=>void;reject:(reason:Error)=>void}[]=[]
  const queue={onSubmittedWorkDone(){
    return new Promise<void>((resolve,reject)=>pending.push({resolve,reject}))
  }}
  const device={features:new Set(),queue}
  const clock=new DeviceClock({device} as unknown as import('../src/render/webgpu/commands').Commands)
  assert.ok(!clock.available&&!clock.finished())
  clock.mark()
  clock.mark()
  assert.equal(pending.length,1)
  assert.equal(clock.finished(),false)
  clock.mark()
  pending[0].resolve()
  await Promise.resolve()
  assert.equal(clock.finished(),false)
  clock.mark()
  pending[1].resolve()
  pending[2].resolve()
  await Promise.resolve()
  assert.ok(clock.finished()&&!clock.finished())
  clock.mark()
  pending[3].reject(new Error('Device lost'))
  await Promise.resolve()
  assert.equal(clock.finished(),false)
})

test('WebGPU resolves submitted frames before the next batch and measures through each final canvas pass',async t=>{
  Object.defineProperty(globalThis,'GPUBufferUsage',{configurable:true,value:{QUERY_RESOLVE:512,COPY_SRC:4,COPY_DST:8,MAP_READ:1}})
  Object.defineProperty(globalThis,'GPUMapMode',{configurable:true,value:{READ:1}})
  t.after(()=>{
    Reflect.deleteProperty(globalThis,'GPUBufferUsage')
    Reflect.deleteProperty(globalThis,'GPUMapMode')
  })
  const ranges:number[]=[],submitted:(()=>void)[]=[]
  let maps=0,closed=false
  const device={
    features:new Set(['timestamp-query']),
    createQuerySet:({count}:{count:number})=>new BigUint64Array(count),
    createBuffer:({size}:{size:number})=>({
      data:new ArrayBuffer(size),
      async mapAsync(){maps++},
      getMappedRange(){return this.data},
      unmap(){},
    }),
  }
  type Buffer=ReturnType<typeof device.createBuffer>
  const clock=new DeviceClock({
    device,end(){closed=true},afterSubmit(fn:()=>void){submitted.push(fn)},
    current:{
      resolveQuerySet(q:BigUint64Array,start:number,count:number,to:Buffer){
        assert.ok(closed)
        closed=false
        ranges.push(start)
        new BigUint64Array(to.data).set(q.subarray(start,start+count))
      },
      copyBufferToBuffer(from:Buffer,_a:number,to:Buffer,_b:number,size:number){
        new Uint8Array(to.data).set(new Uint8Array(from.data,0,size))
      },
    },
  } as unknown as import('../src/render/webgpu/commands').Commands)
  const draw=(ms:number)=>{
    clock.begin()
    const first=clock.writes()!
    const queries=first.querySet as unknown as BigUint64Array
    queries[first.beginningOfPassWriteIndex!]=100n
    assert.equal(clock.writes(),undefined)
    queries[clock.writes(true)!.endOfPassWriteIndex!]=200n
    queries[clock.writes(true)!.endOfPassWriteIndex!]=100n+BigInt(ms)*1000000n
    clock.finish()
    clock.end()
  }
  // An offscreen-only submission must not consume a frame slot.
  clock.begin()
  clock.writes()
  clock.finish()
  clock.end()
  for(let i=1;i<=4;i++)draw(i)
  assert.equal(ranges.length,0)
  draw(5)
  assert.deepEqual(ranges,[0])
  assert.equal(maps,0)
  assert.equal(clock.read(),undefined)
  submitted.shift()!()
  await Promise.resolve()
  assert.deepEqual([clock.read(),clock.read(),clock.read(),clock.read(),clock.read()],[1,2,3,4,undefined])
  // Three readbacks in flight must not block or overwrite a mapped buffer.
  for(let i=6;i<=16;i++)draw(i)
  clock.begin()
  assert.deepEqual(ranges,[0,64,0,64])
  assert.equal(clock.writes(true),undefined)
  clock.end()
  submitted.shift()!()
  await Promise.resolve()
  assert.equal(clock.read(),5)
  clock.begin()
  assert.equal(clock.writes(true)?.beginningOfPassWriteIndex,0)
  clock.end()
})

test('three-component light fields get W=1 while authored four-component weights survive packing',async t=>{
  // Supply only the numeric GL constants used to describe the source data.
  Object.defineProperty(globalThis,'WebGL2RenderingContext',{configurable:true,value:{
    FLOAT:5126,UNSIGNED_BYTE:5121,BYTE:5120,SHORT:5122,UNSIGNED_SHORT:5123,FLOAT_MAT4:35676,
  }})
  Object.defineProperty(globalThis,'GPUBufferUsage',{configurable:true,value:{VERTEX:32,COPY_DST:8}})
  t.after(()=>{
    Reflect.deleteProperty(globalThis,'WebGL2RenderingContext')
    Reflect.deleteProperty(globalThis,'GPUBufferUsage')
  })
  const {SourceBuffer,VertexArray}=await import('../src/render/webgpu/buffers')
  const shader=compileShaders(`
    in vec4 _irradiance;
    void main(){gl_Position=_irradiance;}`,`
    out vec4 color;
    void main(){color=vec4(1.);}`)
  const buffers:ArrayBuffer[]=[]
  let disposed=0
  const commands={serial:1,device:{
    createBuffer({size}:{size:number}){
      const data=new ArrayBuffer(size)
      buffers.push(data)
      return {size,getMappedRange:()=>data,unmap:()=>{}}
    },
  },retire(buffer?:unknown){if(buffer)disposed++}} as unknown as import('../src/render/webgpu/commands').Commands
  const source=new SourceBuffer(commands)
  source.set(new Uint8Array([8,9,10,11,12,13]))
  const setup=(data:InstanceType<typeof SourceBuffer>,n:number)=>{
    const array=new VertexArray(commands)
    array.pointer(0,data,n,5121,true,0,0)
    array.prepare(shader)
    array.streams[0].buffer()
    return array
  }
  const a=setup(source,3),b=setup(source,3)
  assert.equal(buffers.length,1)
  assert.deepEqual(Array.from(new Uint8Array(buffers[0])),[8,9,10,255,11,12,13,255])
  a.dispose()
  assert.equal(disposed,0)
  b.dispose()
  assert.equal(disposed,1)
  const explicit=new SourceBuffer(commands)
  explicit.set(new Uint8Array([8,9,10,33,11,12,13,0]))
  setup(explicit,4)
  assert.deepEqual(Array.from(new Uint8Array(buffers[1])),[8,9,10,33,11,12,13,0])
})

test('interleaved vertex streams preserve strided fields, signed normals and authored light channels',async t=>{
  const gl={FLOAT:5126,UNSIGNED_BYTE:5121,BYTE:5120,SHORT:5122,UNSIGNED_SHORT:5123,FLOAT_MAT4:35676}
  Object.defineProperty(globalThis,'WebGL2RenderingContext',{configurable:true,value:gl})
  Object.defineProperty(globalThis,'GPUBufferUsage',{configurable:true,value:{VERTEX:32,COPY_DST:8}})
  t.after(()=>{
    Reflect.deleteProperty(globalThis,'WebGL2RenderingContext')
    Reflect.deleteProperty(globalThis,'GPUBufferUsage')
  })
  const {SourceBuffer,VertexArray}=await import('../src/render/webgpu/buffers')
  const shader=compileShaders('in vec4 field;in vec4 light;void main(){gl_Position=field+light;}',
    'out vec4 color;void main(){color=vec4(1.);}')
  let data=new ArrayBuffer(0)
  const commands={serial:1,device:{
    createBuffer({size}:{size:number}){
      data=new ArrayBuffer(size)
      return {size,getMappedRange:()=>data,unmap(){}}
    },
  },retire(){}} as unknown as import('../src/render/webgpu/commands').Commands
  const light=new SourceBuffer(commands)
  light.set(new Uint8Array([4,5,6,7,8,9,10,11]))
  const layout=[
    [gl.BYTE,1,127],[gl.UNSIGNED_BYTE,1,255],[gl.SHORT,2,32767],[gl.UNSIGNED_SHORT,2,65535],[gl.FLOAT,4,0],
  ]
  for(const [type,width,one] of layout)for(const components of [1,2,3,4])for(const skip of [0,1]){
    const n=components*width,stride=width*6
    const raw=Uint8Array.from({length:2*stride+skip},(_,i)=>(i*53+137)&255).subarray(skip)
    const a=new SourceBuffer(commands),array=new VertexArray(commands)
    a.set(raw)
    array.pointer(0,a,components,type,width<4,stride,width)
    array.pointer(1,light,4,gl.UNSIGNED_BYTE,true,0,0)
    array.prepare(shader)
    array.streams[0].buffer()
    const padded=Math.ceil(n/4)*4,expected=new Uint8Array(2*(padded+4))
    for(let i=0;i<2;i++){
      const dst=i*(padded+4),src=width+i*stride
      expected.set(raw.subarray(src,src+n),dst)
      if(components===3&&width<4){
        expected[dst+n]=one&255
        if(width===2)expected[dst+n+1]=one>>8
      }
      expected.set(light.bytes.subarray(i*4,i*4+4),dst+padded)
    }
    assert.deepEqual(new Uint8Array(data),expected,'field '+[type,components,skip].join('/'))
    array.dispose()
    a.release()
  }
  light.release()
})

test('evicting a room preserves index and vertex data bound by another camera or geometry',async t=>{
  Object.defineProperty(globalThis,'WebGL2RenderingContext',{configurable:true,value:{
    FLOAT:5126,UNSIGNED_BYTE:5121,FLOAT_MAT4:35676,
  }})
  Object.defineProperty(globalThis,'GPUBufferUsage',{configurable:true,value:{INDEX:16,VERTEX:32,COPY_DST:8}})
  t.after(()=>{
    Reflect.deleteProperty(globalThis,'WebGL2RenderingContext')
    Reflect.deleteProperty(globalThis,'GPUBufferUsage')
  })
  const {SourceBuffer,VertexArray}=await import('../src/render/webgpu/buffers')
  const retired:GPUBuffer[]=[]
  const commands={serial:1,device:{
    createBuffer({size}:{size:number}){return {size,getMappedRange:()=>new ArrayBuffer(size),unmap(){}}},
  },retire(buffer?:GPUBuffer){if(buffer)retired.push(buffer)}} as unknown as import('../src/render/webgpu/commands').Commands
  const positions=new SourceBuffer(commands),elements=new SourceBuffer(commands)
  positions.set(new Float32Array(8*3))
  elements.set(new Uint16Array(36))
  const a=new VertexArray(commands),b=new VertexArray(commands)
  const shader=compileShaders('in vec3 p;void main(){gl_Position=vec4(p,1.);}',
    'out vec4 color;void main(){color=vec4(1.);}')
  for(const array of [a,b]){
    array.index=elements
    array.pointer(0,positions,3,5126,false,0,0)
    array.prepare(shader)
  }
  const index=elements.indices(5123),stream=a.streams[0].buffer()
  // Three deletes the names before releasing the evicted geometry's VAO.
  positions.release()
  elements.release()
  a.dispose()
  assert.equal(retired.length,0)
  assert.equal(b.index?.indices(5123),index)
  assert.equal(index.size,72)
  assert.equal(b.streams[0].buffer(),stream)
  // Rebinding the same attribute can rebuild the layout without dropping
  // the last reference to the backing data.
  b.index=elements
  b.pointer(0,positions,3,5126,false,0,0)
  b.prepare(shader)
  assert.equal(b.streams[0].buffer().size,8*3*4)
  b.dispose()
  assert.equal(retired.filter(buffer=>buffer===index).length,1)
  assert.equal(positions.bytes.length+elements.bytes.length,0)
})

test('two camera poses in one submission use distinct textures and reuse them on the next frame',async t=>{
  Object.defineProperty(globalThis,'WebGL2RenderingContext',{configurable:true,value:{
    TEXTURE_2D:3553,RGBA8:32856,RGBA:6408,UNSIGNED_BYTE:5121,UNPACK_ALIGNMENT:3317,
  }})
  Object.defineProperty(globalThis,'GPUTextureUsage',{configurable:true,value:{
    COPY_SRC:1,COPY_DST:2,TEXTURE_BINDING:4,RENDER_ATTACHMENT:16,
  }})
  t.after(()=>{
    Reflect.deleteProperty(globalThis,'WebGL2RenderingContext')
    Reflect.deleteProperty(globalThis,'GPUTextureUsage')
  })
  const {Texture,Textures}=await import('../src/render/webgpu/textures')
  const writes:unknown[]=[],retired:unknown[]=[]
  const commands={serial:1,device:{
    features:new Set(),createSampler(){return {}},createTexture(){return {createView(){return {}}}},
    queue:{writeTexture(dest:{texture:unknown}){writes.push(dest.texture)}},
  },retire(image?:unknown){if(image)retired.push(image)}} as unknown as import('../src/render/webgpu/commands').Commands
  const textures=new Textures(commands)
  const texture=new Texture(textures)
  textures.bind(3553,texture)
  texture.allocate(3553,1,32856,2,2)
  const pose=()=>{
    textures.upload(3553,0,0,0,0,2,2,1,6408,5121,new Uint8Array(16))
    texture.image.lastUse=commands.serial
    return texture.version
  }
  const a=pose(),b=pose()
  assert.notEqual(a,b)
  assert.notEqual(writes[0],writes[1])
  commands.serial++
  assert.equal(pose(),b)
  assert.equal(pose(),a)
  assert.deepEqual(writes.slice(2),[writes[1],writes[0]])
  assert.equal(retired.length,0)
  texture.release()
  assert.equal(retired.length,2)
})

test('WebGPU draws disjoint cabin runs with one set of bindings and the original index width',async t=>{
  Object.defineProperty(globalThis,'WebGL2RenderingContext',{configurable:true,value:{
    TRIANGLES:4,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,
  }})
  t.after(()=>{Reflect.deleteProperty(globalThis,'WebGL2RenderingContext')})
  const {WebGPUContext}=await import('../src/render/webgpu/context')
  for(const [width,type] of [[1,5121],[2,5123],[4,5125]]){
    const calls:number[][]=[]
    const pass={drawIndexed(...args:number[]){calls.push(args)}}
    const commands:{pass?:unknown}={pass}
    let binds=0,total=0
    const gl=Object.assign(Object.create(WebGPUContext.prototype),{commands,pipelines:{
      draw(){binds++;return commands.pass},
    }})
    const renderer={getContext:()=>gl,info:{update:(n:number)=>total+=n}} as unknown as WebGLRenderer
    const batch=new SectionBatch(4,width)
    batch.fill([{start:0,count:6,materialIndex:0},{start:912,count:9,materialIndex:0},{start:1500,count:18,materialIndex:0}])
    gl.drawElements(4,batch.count,type,0)
    batch.submit(renderer)
    assert.equal(binds,1)
    assert.equal(total,27)
    assert.deepEqual(calls,[[9,1,912],[18,1,1500]])
    // No draws after a render pass ends or when the first span was skipped.
    commands.pass=undefined
    batch.submit(renderer)
    gl.drawElements(4,batch.count,type,0)
    commands.pass=pass
    batch.submit(renderer)
    assert.equal(calls.length,2)
  }
})
