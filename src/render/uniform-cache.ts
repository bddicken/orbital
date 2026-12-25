// Three compares a single uniform with the value its program already
// holds, but sends every array again each time a material is bound. The
// exterior shares its light tables between some two hundred programs, so
// a frame carried a quarter of a megabyte of values that had not changed,
// and the driver rebuilt each program's uniform block for them. Drop a
// vector or matrix array that repeats what its location last received.
type Values=Float32Array|Int32Array
type Sender=(location:WebGLUniformLocation|null,...rest:unknown[])=>void
const vectors=['uniform1fv','uniform2fv','uniform3fv','uniform4fv','uniform1iv','uniform2iv','uniform3iv','uniform4iv'] as const
const matrices=['uniformMatrix2fv','uniformMatrix3fv','uniformMatrix4fv'] as const
const components=['uniform1f','uniform2f','uniform3f','uniform4f','uniform1i','uniform2i','uniform3i','uniform4i',
  'uniform1ui','uniform2ui','uniform3ui','uniform4ui'] as const

export function cacheUniformArrays(gl:WebGL2RenderingContext){
  // A location belongs to one program and is collected with it.
  const held=new WeakMap<WebGLUniformLocation,Values>()
  const repeated=(location:WebGLUniformLocation,data:ArrayLike<number>,integer:boolean)=>{
    const prior=held.get(location),n=data.length
    if(prior&&prior.length===n){
      let i=0
      // Compare what the GPU would receive: a plain array holds doubles.
      if(data instanceof Float32Array||integer)for(;i<n&&prior[i]===data[i];i++);
      else for(;i<n&&prior[i]===Math.fround(data[i]);i++);
      if(i===n)return true
      prior.set(data)
    }else held.set(location,integer?Int32Array.from(data):Float32Array.from(data))
    return false
  }
  const target=gl as unknown as Record<string,Sender>
  for(const name of vectors){
    const send=target[name].bind(gl),integer=name.endsWith('iv')
    target[name]=(location,...rest)=>{
      const data=rest[0] as ArrayLike<number>|undefined
      // Offsets select part of a larger array. Leave those alone.
      if(!location||rest.length!==1||!data||typeof data.length!=='number'){
        if(location)held.delete(location)
        send(location,...rest)
      }else if(!repeated(location,data,integer))send(location,data)
    }
  }
  // The same location can also be written one component at a time.
  for(const name of components){
    const send=target[name]?.bind(gl)
    if(!send)continue
    target[name]=(location,...rest)=>{
      if(location)held.delete(location)
      send(location,...rest)
    }
  }
  for(const name of matrices){
    const send=target[name].bind(gl)
    target[name]=(location,...rest)=>{
      const data=rest[1] as ArrayLike<number>|undefined
      if(!location||rest.length!==2||rest[0]||!data||typeof data.length!=='number'){
        if(location)held.delete(location)
        send(location,...rest)
      }else if(!repeated(location,data,false))send(location,false,data)
    }
  }
}
