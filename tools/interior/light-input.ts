import {writeSync} from 'node:fs'

export const selfLit=(key:string)=>key==='lamp'||key==='growLight'||key==='screen'
export const transparent=(key:string)=>key==='netting'||key==='window'||key==='instrumentGlass'||key==='optical'||key==='film'||key==='oil'

// Binary records read by radiance.read(). Use the same reflectance and
// transparency for the room bake and for the surfaces beyond the hatch.
export function surface(stream:number,colors:number,key:string,positions:ArrayLike<number>,normals:ArrayLike<number>,
  indices:ArrayLike<number>,albedo:ArrayLike<number>){
  // Each blade receives light, but a still shadow of the rotor baked
  // inside the duct would persist while running at full speed.
  const receivesOnly=key==='print'||key==='laminate'||key==='impeller'
  const kind=selfLit(key)?1:receivesOnly?2:['metal','machined','braid'].includes(key)?3:0
  writeSync(colors,new Int32Array([albedo.length,kind]))
  writeSync(colors,new Float32Array(albedo))
  writeSync(stream,new Int32Array([positions.length/3,indices.length]))
  writeSync(stream,positions instanceof Float32Array?positions:new Float32Array(positions))
  writeSync(stream,normals instanceof Float32Array?normals:new Float32Array(normals))
  writeSync(stream,new Uint32Array(indices))
}
