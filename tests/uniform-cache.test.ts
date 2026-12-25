import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cacheUniformArrays} from '../src/render/uniform-cache'

function context(){
  const sent:unknown[][]=[]
  const gl:Record<string,(...args:unknown[])=>void>={}
  for(const name of ['uniform1fv','uniform2fv','uniform3fv','uniform4fv','uniform1iv','uniform2iv','uniform3iv','uniform4iv',
    'uniformMatrix2fv','uniformMatrix3fv','uniformMatrix4fv','uniform3f','uniform1i'])gl[name]=(...args)=>{sent.push([name,...args])}
  cacheUniformArrays(gl as unknown as WebGL2RenderingContext)
  return {gl,sent}
}
const location=()=>({}) as WebGLUniformLocation

test('an array that repeats what its location holds is not sent again',()=>{
  const {gl,sent}=context()
  const a=location(),b=location()
  const table=new Float32Array(192).fill(.25)
  gl.uniform4fv(a,table)
  gl.uniform4fv(a,table)
  gl.uniform4fv(a,table.slice())
  assert.equal(sent.length,1)
  // Every program keeps its own copy.
  gl.uniform4fv(b,table)
  assert.equal(sent.length,2)
  table[77]=.5
  gl.uniform4fv(a,table)
  gl.uniform4fv(a,table)
  assert.equal(sent.length,3)
  assert.equal(sent[2][2],table)
  // The caller may reuse and overwrite its scratch array.
  table[77]=.25
  gl.uniform4fv(a,table)
  assert.equal(sent.length,4)
})

test('matrices, integers and plain arrays are compared as the GPU stores them',()=>{
  const {gl,sent}=context()
  const m=location(),i=location(),v=location()
  const identity=[1,0,0,0,1,0,0,0,1]
  gl.uniformMatrix3fv(m,false,identity)
  gl.uniformMatrix3fv(m,false,new Float32Array(identity))
  assert.equal(sent.length,1)
  gl.uniform1iv(i,[3,4])
  gl.uniform1iv(i,new Int32Array([3,4]))
  gl.uniform1iv(i,[3,5])
  assert.equal(sent.length,3)
  // 0.1 is not exact in single precision. It still repeats itself.
  gl.uniform3fv(v,[.1,.2,.3])
  gl.uniform3fv(v,[.1,.2,.3])
  assert.equal(sent.length,4)
  gl.uniform3fv(v,[.1,.2,.30000001])
  assert.equal(sent.length,4,'the same single-precision value')
  gl.uniform3fv(v,[.1,.2,.31])
  assert.equal(sent.length,5)
  gl.uniform3fv(v,[NaN,0,0])
  gl.uniform3fv(v,[NaN,0,0])
  assert.equal(sent.length,7,'never assume an undefined value was stored')
})

test('a change of length, an offset or a transposed matrix always goes through',()=>{
  const {gl,sent}=context()
  const a=location()
  gl.uniform1fv(a,[1,2])
  gl.uniform1fv(a,[1,2,3])
  gl.uniform1fv(a,[1,2,3])
  assert.equal(sent.length,2)
  gl.uniform1fv(a,[9,1,2,3],1,3)
  assert.equal(sent.length,3)
  // Its contents are unknown after a partial upload.
  gl.uniform1fv(a,[1,2,3])
  assert.equal(sent.length,4)
  gl.uniformMatrix2fv(a,true,[1,2,3,4])
  gl.uniformMatrix2fv(a,true,[1,2,3,4])
  assert.equal(sent.length,6)
  gl.uniform1fv(null,[1])
  gl.uniform1fv(null,[1])
  assert.equal(sent.length,8)
})

test('a value written by components is not mistaken for the array before it',()=>{
  const {gl,sent}=context()
  const a=location()
  gl.uniform3fv(a,[1,2,3])
  gl.uniform3f(a,4,5,6)
  gl.uniform3fv(a,[1,2,3])
  assert.deepEqual(sent.map(call=>call[0]),['uniform3fv','uniform3f','uniform3fv'])
})
