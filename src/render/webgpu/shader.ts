import {translate} from 'naga-wasm'
import {preprocess} from './preprocess'

// Input names and GL enumerants are the reflection contract with Three's
// material / uniform setters. The actual storage is one WGSL uniform block.
const types:Record<string,number>={
  float:0x1406,int:0x1404,vec2:0x8b50,vec3:0x8b51,vec4:0x8b52,ivec2:0x8b53,ivec3:0x8b54,ivec4:0x8b55,
  bool:0x8b56,mat2:0x8b5a,mat3:0x8b5b,mat4:0x8b5c,sampler2D:0x8b5e,sampler3D:0x8b5f,
  samplerCube:0x8b60,sampler2DShadow:0x8b62,sampler2DArray:0x8dc1,sampler2DArrayShadow:0x8dc4,
}
export interface Uniform {
  name:string
  type:number
  size:number
  // Offset and stride count 32-bit elements, not bytes.
  offset:number
  stride:number
  width:number
  columns:number
  integer:boolean
}
export interface Sampler {
  name:string
  binding:number
  dimension:GPUTextureViewDimension
  compare:boolean
  visibility:number
}
export interface Attribute {
  name:string
  type:number
  size:number
  location:number
}
export interface ShaderPair {
  vertex:string
  fragment:string
  uniforms:Uniform[]
  attributes:Attribute[]
  samplers:Sampler[]
  words:number
  points:boolean
}

type Variable={name:string;type:string;length:number;visibility:number}
const align=(n:number,a:number)=>Math.ceil(n/a)*a
const typeOf=(name:string)=>{
  if(!types[name])throw Error('Unknown shader input '+name)
  return types[name]
}

function variables(fields:string,type:string,visibility:number):Variable[]{
  return fields.split(',').map(part=>{
    const field=/^\s*(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*$/.exec(part)
    if(!field)throw Error('Invalid shader input '+part)
    return {name:field[1],type,length:Number(field[2]??0),visibility}
  })
}

// WebGPU requires explicitly typed texture and sampler bindings. This also
// handles Three's shared functions taking a shadow sampler as a parameter.
function separateSamplers(source:string,shared:Map<string,string>){
  const names=new Map(shared)
  source=source.replace(/\b(sampler\w+)\s+(\w+)\b/g,(_,type:string,name:string)=>{
    names.set(name,type)
    return textureType(type)+' tx'+name+', '+samplerType(type)+' sp'+name
  })
  if(!names.size)return source
  const args=new RegExp('\\b(\\w+)\\s*\\(\\s*('+[...names.keys()].join('|')+')(?:\\s*\\[\\s*0\\s*\\])?\\s*(?=[,)])','g')
  return source.replace(args,(_,fn:string,name:string)=>{
    const pair='tx'+name+',sp'+name
    return fn+'('+(/^(?:texture|texelFetch)/.test(fn)?names.get(name)+'('+pair+')':pair)
  })
}
const textureType=(type:string)=>type.replace('sampler','texture').replace('Shadow','')
const samplerType=(type:string)=>type.endsWith('Shadow')?'samplerShadow':'sampler'

// Shader chunks declare whole libraries. Restrict reflection to the
// functions this variant calls, as a GL linker would. In particular the
// custom station reflections replace the built-in environment lookup.
function reachable(source:string){
  const signature=/\b\w+\s+(\w+)\s*\([^;{}]*\)\s*\{/g
  const functions=new Map<string,string[]>()
  const parts:{name:string;start:number;end:number}[]=[]
  for(let m;(m=signature.exec(source));){
    const name=m[1],start=m.index
    let end=signature.lastIndex,depth=1
    for(;end<source.length&&depth;end++){
      if(source[end]==='{')depth++
      if(source[end]==='}')depth--
    }
    parts.push({name,start,end})
    const bodies=functions.get(name)??[]
    bodies.push(source.slice(signature.lastIndex,end))
    functions.set(name,bodies)
    signature.lastIndex=end
  }
  const keep=new Set(['main'])
  for(const name of keep){
    for(const body of functions.get(name)??[]){
      for(const m of body.matchAll(/\b(\w+)\s*\(/g))if(functions.has(m[1]))keep.add(m[1])
    }
  }
  let out='',i=0
  for(const {name,start,end} of parts)if(!keep.has(name)){
    out+=source.slice(i,start)
    i=end
  }
  return out+source.slice(i)
}

function prepare(input:string){
  return reachable(preprocess(input))
    .replace(/\bconst\s+in\s+/g,'in ')
    .replace(/\bgl_(Vertex|Instance)ID\b/g,'int(gl_$1Index)')
    // These are single-light varyings. WebGPU needs individual locations.
    .replace(/\b(vDirectionalShadowCoord|vSpotLightCoord)\s*\[\s*[01]\s*\]/g,'$1')
    .replace(/\binvariant\s+gl_Position\s*;/g,'')
}

const simpleDeclaration=/\b(\w+)\s+(\w+(?:\s*\[\s*\d+\s*\])?(?:\s*,\s*\w+(?:\s*\[\s*\d+\s*\])?)+)\s*;/g
const attributeDeclaration=/(?:layout\s*\(\s*location\s*=\s*\d+\s*\)\s*)?\b(?:(flat|smooth|centroid)\s+)?(in|out)\s+(\w+)\s+((?:\w+(?:\s*,\s*\w+)*)\s*);/g
const dimension=(type:string):GPUTextureViewDimension=>type.includes('Array')?'2d-array':
  type.includes('Cube')?'cube':type.includes('3D')?'3d':'2d'

export function compileShaders(vertex:string,fragment:string):ShaderPair{
  const attributes:Attribute[]=[],uniforms:Uniform[]=[],samplers:Sampler[]=[]
  const varyings=new Map<string,number>(),inputs=new Map<string,Variable>()
  const structures=new Map<string,string>()
  const points=fragment.includes('gl_PointCoord')
  const stages=[prepare(vertex),prepare(fragment)]
  for(let i=0;i<2;i++){
    const source=stages[i]
    for(const m of source.matchAll(/\bstruct\s+(\w+)\s*\{([^}]+)\}\s*;/g))structures.set(m[1],m[2])
    const candidates:Variable[]=[]
    const body=source.replace(/\buniform\s+(\w+)\s+([^;]+);/g,(_,type:string,fields:string)=>{
      candidates.push(...variables(fields,type,1<<i))
      return ''
    })
    const used=new Set(body.match(/\b[A-Za-z_]\w*/g))
    for(const input of candidates){
      if(!used.has(input.name))continue
      const prior=inputs.get(input.name)
      if(prior)prior.visibility|=input.visibility
      else inputs.set(input.name,input)
    }
    stages[i]=body
  }

  // The prefix carries viewport size for sprites, clip scale, and
  // the height of the canvas (zero for an offscreen target).
  let offset=4,block='vec4 gpuViewport;\n',prefix='',bindings=''
  const shared=new Map<string,string>(),included=new Set<string>()
  const names=new Map<string,string>()
  const arrays=new Map<string,string>()
  function allocate(type:string,name:string,length:number){
    const columns=type.startsWith('mat')?Number(type.at(-1)):1
    const width=type.includes('vec')?Number(type.at(-1)):columns
    const integer=type.startsWith('i')||type==='bool'
    const stride=length||columns>1?columns*4:width
    offset=align(offset,length||width>=3?4:width)
    uniforms.push({type:typeOf(type),name:name+(length?'[0]':''),size:length||1,offset,stride,width,columns,integer})
    offset+=stride*(length||1)
  }
  for(const {name,type,length,visibility} of inputs.values()){
    if(type.startsWith('sampler')){
      if(length>1)throw Error('Unsupported sampler array '+name)
      const binding=samplers.length*2+1
      // Negative offsets identify a texture unit rather than a data slot.
      uniforms.push({name:name+(length?'[0]':''),type:typeOf(type),size:1,offset:-samplers.length-1,
        stride:1,width:1,columns:1,integer:true})
      shared.set(name,type)
      samplers.push({name,binding,dimension:dimension(type),compare:type.endsWith('Shadow'),visibility})
      bindings+='layout(set=0,binding='+binding+') uniform '+textureType(type)+' tx'+name+';\n'
      bindings+='layout(set=0,binding='+(binding+1)+') uniform '+samplerType(type)+' sp'+name+';\n'
      continue
    }
    const struct=structures.get(type)
    if(struct){
      if(!included.has(type)){
        included.add(type)
        prefix+='struct '+type+' {'+struct+'};\n'
      }
      for(let j=0;j<(length||1);j++){
        offset=align(offset,4)
        for(const m of struct.matchAll(/\b(\w+)\s+(\w+)\s*;/g))allocate(m[1],name+(length?'['+j+']':'')+'.'+m[2],0)
        offset=align(offset,4)
      }
    }else allocate(type,name,length)
    // Bool is not host-shareable. Arrays of small scalars/vectors require
    // a 16-byte stride even when the individual value is narrower.
    if(type==='bool'){
      names.set(name,'(flag_'+name+'!=0)')
      block+='int flag_'+name+';\n'
    }else if(length&&/^(?:float|int|i?vec2)$/.test(type)){
      arrays.set(name,type.endsWith('2')?'xy':'x')
      block+=(type.startsWith('i')?'ivec4':'vec4')+' packed_'+name+'['+length+'];\n'
    }else block+=type+' '+name+(length?'['+length+']':'')+';\n'
  }
  prefix+='layout(std140,set=0,binding=0) uniform DrawData {\n'+block+'};\n'+bindings
  function stageCode(vert:boolean){
    let source=stages[vert?0:1].replace(/\bstruct\s+(\w+)\s*\{[^}]+\}\s*;/g,(s,name)=>included.has(name)?'':s)
    if(names.size)source=source.replace(/\b[A-Za-z_]\w*/g,id=>names.get(id)??id)
    for(const [name,swizzle] of arrays)source=source.replace(new RegExp('\\b'+name+'\\s*\\[([^\\]]+)\\]','g'),'packed_'+name+'[$1].'+swizzle)
    source=separateSamplers(source,shared)
    let init='',attrIndex=0
    if(points){
      if(vert)source='out vec2 spriteCoord;float spritePixels;\n'+source.replace(/\bgl_PointSize\b/g,'spritePixels')
      else source='in vec2 spriteCoord;\n'+source.replace(/\bgl_PointCoord\b/g,'spriteCoord')
    }
    const centroids:string[]=[]
    const used=new Set(source.replace(attributeDeclaration,'').match(/\b[A-Za-z_]\w*/g))
    source=source.replace(attributeDeclaration,(_,qual:string,io:string,type:string,fields:string)=>fields.split(',').map(n=>{
      const name=n.trim()
      let location:number
      // A GLSL linker drops unused fragment inputs (e.g. vNormal for
      // unlit materials). WebGPU validates every declared location.
      if(io==='in'&&!used.has(name))return ''
      if(vert&&io==='in'){
        location=attrIndex
        attributes.push({name,location,size:1,type:typeOf(type)})
        attrIndex+=type==='mat4'?4:1
        if(type==='mat4'){
          const cols=[0,1,2,3].map(i=>name+'Col'+i)
          init+=name+'=mat4('+cols.join(',')+');\n'
          return 'mat4 '+name+';\n'+cols.map((col,i)=>'layout(location='+(location+i)+') in vec4 '+col+';').join('\n')
        }
      }else if(!vert&&io==='out')location=0
      else{
        if(!varyings.has(name))varyings.set(name,varyings.size)
        location=varyings.get(name)!
        if(qual==='centroid')centroids.push('@location('+location+') '+name+':')
      }
      return 'layout(location='+location+') '+(qual?qual+' ':'')+io+' '+type+' '+name+';'
    }).join('\n'))
    // Naga's GLSL reader treats later declarators as arrays when the first
    // has an array suffix. Keep each declaration independent.
    source=source.replace(simpleDeclaration,(_,type:string,tail:string)=>tail.split(',').map(v=>type+' '+v.trim()+';').join('\n'))
    if(source.includes('modf('))source='float splitFloat(float a,out float b){b=trunc(a);return a-b;}\n'+source.replace(/\bmodf\(/g,'splitFloat(')
    if(vert){
      source=source.replace(/\bvoid\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,'void vertexMain(){')
      const sprite=points?`
        spriteCoord=vec2(float(int(gl_VertexIndex)&1),float((int(gl_VertexIndex)>>1)&1));
        gl_Position.xy+=(2.*spriteCoord-1.)*spritePixels*gl_Position.w/gpuViewport.xy;`:''
      // Texture row zero represents the bottom of a GL target. For
      // direct presentation keep the native top-down canvas instead.
      source+=`\nvoid main(){
        ${init}vertexMain();${sprite}
        gl_Position.y*=gpuViewport.w>0.?1.:-1.;
        gl_Position.z=dot(gl_Position.zw,vec2(gpuViewport.z,1.-gpuViewport.z));
      }`
    }else{
      // Preserve window coordinates and derivative signs for screen-space
      // lighting, normal maps and dithering on either kind of surface.
      if(source.includes('gl_FragCoord')){
        source=`vec4 pixelCoords(){
          vec4 p=gl_FragCoord;
          if(gpuViewport.w>0.)p.y=gpuViewport.w-p.y;
          return p;
        }
`+source.replace(/\bgl_FragCoord\b/g,'pixelCoords()')
      }
      if(source.includes('dFdy')){
        const overloads=['float','vec2','vec3','vec4'].map(t=>
          t+' surfaceDy('+t+' x){return dFdy(x)*(gpuViewport.w>0.?-1.:1.);}'
        ).join('\n')
        source=overloads+'\n'+source.replace(/\bdFdy\b/g,'surfaceDy')
      }
    }
    let wgsl=translate({from:'glsl',to:'wgsl',source:'#version 450\n'+prefix+source,parseOptions:{stage:vert?'vertex':'fragment'}})
    // Naga drops the GLSL centroid qualifier. Restore it at both ends
    // of the varying, leaving same-numbered attributes and targets alone.
    for(const field of centroids)wgsl=wgsl.replace(field,'@interpolate(perspective, centroid) '+field)
    for(const type of included)wgsl=wgsl.replace('struct '+type+' {','struct '+type+' {\n    @align(16)')
    if(vert)wgsl=wgsl.replaceAll('@builtin(position)','@invariant @builtin(position)')
    return 'diagnostic(off, derivative_uniformity);\n'+wgsl
  }
  return {vertex:stageCode(true),fragment:stageCode(false),uniforms,samplers,attributes,words:align(offset,4),points}
}
