import assert from 'node:assert/strict'
import {test} from 'node:test'
import {FloatType,PerspectiveCamera,Scene,UnsignedIntType,Vector3,type WebGLRenderer} from 'three'
import {ViewDepth} from '../src/render/view-depth'

function graphics(supported:boolean){
  const log:string[]=[]
  const depth={reversed:false,setReversed(on:boolean){this.reversed=on;log.push(on?'reversed':'ordinary')},getReversed:()=>true}
  const gl={
    getExtension:(name:string)=>supported&&name==='EXT_clip_control'?{}:null,
    polygonOffset:(factor:number,units:number)=>{log.push('offset '+factor+' '+units)},
  }
  const renderer={
    domElement:new EventTarget(),state:{buffers:{depth}},getContext:()=>gl,
    shadowMap:{render(){log.push('sun '+depth.reversed)}},
    render(_scene:Scene,camera:PerspectiveCamera){
      log.push('draw '+depth.reversed+' '+camera.reversedDepth)
      gl.polygonOffset(-1,-1)
      this.shadowMap.render()
      if(camera===view)this.render(_scene,other)
    },
  }
  const view=new PerspectiveCamera(73,1.6,.046,800),other=new PerspectiveCamera(60,1,.1,50)
  const range=new ViewDepth(renderer as unknown as WebGLRenderer,view)
  return {renderer,range,view,other,log,depth}
}
test('only the main lens draws with a reversed range, also around nested shadow and mirror passes',()=>{
  const {renderer,range,view,other,log,depth}=graphics(true)
  assert.equal(range.type,FloatType)
  assert.deepEqual(range.planes,[800,.046])
  renderer.render(new Scene(),view)
  assert.deepEqual(log.filter(s=>/draw|sun/.test(s)),['draw true true','sun false','draw false false','sun false'])
  // The offset pulls a marking toward the lens under either range.
  assert.deepEqual(log.filter(s=>s.startsWith('offset')).slice(1,3),['offset 1 1','offset -1 -1'])
  assert.equal(depth.reversed,false)
  let cleared=false
  range.clear(()=>{cleared=depth.reversed})
  assert.ok(cleared&&!depth.reversed)
  assert.equal(depth.getReversed(),false)
  assert.equal(other.reversedDepth,false)
})
test('neighbouring sheets of a truss blanket keep separate depths across the station',()=>{
  const {view}=graphics(true),point=new Vector3()
  const at=(z:number)=>Math.fround(point.set(0,0,-z).project(view).z)
  for(const range of [1,10,40,90,160])assert.ok(at(range)>at(range+.0005),'at '+range+' m')
  assert.ok(at(view.near)<=1+1e-6&&at(view.far)>=-1e-6)
})
test('a browser without clip control keeps the ordinary range',()=>{
  const {renderer,range,view,log}=graphics(false)
  renderer.render(new Scene(),view)
  assert.equal(view.reversedDepth,false)
  assert.equal(range.type,UnsignedIntType)
  assert.deepEqual(range.planes,[.046,800])
  assert.ok(log.every(s=>!s.startsWith('reversed')))
})
