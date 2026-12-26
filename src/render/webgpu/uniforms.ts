import type {ShaderPair,Uniform} from './shader'

// The GL front end keeps one mutable value per linked program. Matrices
// arrive column-major. Keep the padding required by WGSL when writing vec3
// arrays and mat3 columns, and preserve integer bits in the same byte range.
export class Parameters {
  readonly floats:Float32Array<ArrayBuffer>
  readonly integers:Int32Array<ArrayBuffer>
  readonly words:Uint32Array<ArrayBuffer>
  readonly units:Int32Array
  readonly locations=new Map<string,Location>()
  constructor(readonly shader:ShaderPair){
    this.floats=new Float32Array(shader.words)
    this.integers=new Int32Array(this.floats.buffer)
    this.words=new Uint32Array(this.floats.buffer)
    this.units=new Int32Array(shader.samplers.length)
    for(const uniform of shader.uniforms){
      const loc=new Location(this,uniform)
      this.locations.set(uniform.name,loc)
      if(uniform.name.endsWith('[0]'))this.locations.set(uniform.name.slice(0,-3),loc)
    }
  }
}

export class Location {
  readonly data:Float32Array|Int32Array
  readonly at:number
  constructor(values:Parameters,readonly spec:Uniform){
    if(spec.offset<0){
      this.data=values.units
      this.at=-spec.offset-1
    }else{
      this.data=spec.integer?values.integers:values.floats
      this.at=spec.offset
    }
  }
  write(input:ArrayLike<number>){
    const {spec:{width,columns,size,stride},data,at}=this
    if(stride===width*columns&&input.length<=width*columns*size){
      data.set(input,at)
      return
    }
    let read=0
    for(let i=0;i<size&&read<input.length;i++){
      for(let j=0;j<columns;j++){
        const start=at+i*stride+j*4
        for(let k=0;k<width;k++)data[start+k]=input[read++]
      }
    }
  }
}
