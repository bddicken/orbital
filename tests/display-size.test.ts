import assert from 'node:assert/strict'
import {test} from 'node:test'
import {OrthographicCamera,Vector2,WebGLRenderTarget,type WebGLRenderer} from 'three'
import {DisplaySize,pixelScale,screenSize,screenHeight,screenRatio} from '../src/render/display-size'

test('a second shadow atlas row does not change the caster detail of the first',()=>{
  const target=new WebGLRenderTarget(4096,8192)
  const renderer={getRenderTarget:()=>target} as WebGLRenderer
  const camera=new OrthographicCamera(-68,68,68,-68)
  for(const y of [0,4096]){
    target.viewport.set(0,y,4096,4096)
    assert.equal(pixelScale(renderer,camera),136/4096)
  }
})

function fixture(){
  const display=new DisplaySize()
  const canvas={width:0,height:0,style:{transform:'',transformOrigin:''}}
  const allocations:number[][]=[]
  let ratio=0
  const viewport=new Vector2()
  const renderer={
    domElement:canvas,
    setDrawingBufferSize(w:number,h:number,dpr:number){
      ratio=dpr
      canvas.width=Math.floor(w*dpr)
      canvas.height=Math.floor(h*dpr)
      allocations.push([canvas.width,canvas.height])
    },
    setViewport(x:number,y:number,w:number,h:number){
      assert.deepEqual([x,y],[0,0])
      viewport.set(w*ratio,h*ratio).round()
    },
    getPixelRatio:()=>ratio,
    getDrawingBufferSize:(target:Vector2)=>target.set(canvas.width,canvas.height),
  } as unknown as WebGLRenderer
  return {display,renderer,canvas,allocations,viewport}
}

test('Auto adjusts the visible resolution without draining the canvas between turns',()=>{
  const {display,renderer,canvas,allocations,viewport}=fixture()
  for(const ratio of [1.48,1.37,1.23,.64,.85,1.56]){
    display.resize(renderer,1440,901,ratio,1.56)
    const size=screenSize(renderer,new Vector2())
    assert.deepEqual(size.toArray(),[Math.floor(1440*ratio),Math.floor(901*ratio)])
    assert.deepEqual(viewport,size)
    assert.equal(screenHeight(renderer),size.y)
    assert.equal(screenRatio(renderer),ratio)
    assert.equal(!!canvas.style.transform,ratio<1.56)
  }
  assert.deepEqual(allocations,[[2246,1405]])
})

test('rotation, manual scaling and a return to Auto replace the allocation only when necessary',()=>{
  const {display,renderer,canvas,allocations,viewport}=fixture()
  display.resize(renderer,390,844,.94,1.13)
  display.resize(renderer,844,390,.94,1.13)
  display.resize(renderer,844,390,.64)
  display.resize(renderer,844,390,.64)
  assert.equal(canvas.style.transform,'')
  assert.equal(canvas.style.transformOrigin,'')
  assert.deepEqual(viewport.toArray(),[540,249])
  assert.equal(display.photo(renderer.domElement),renderer.domElement)
  display.resize(renderer,844,390,.72,1.13)
  assert.deepEqual(viewport.toArray(),[607,280])
  assert.deepEqual(allocations,[[440,953],[953,440],[540,249],[953,440]])
})

test('a saved frame crops the visible lower left rectangle and keeps its native pixels',t=>{
  const {display,renderer}=fixture()
  const draws:unknown[][]=[]
  const crop={width:0,height:0,getContext:()=>({drawImage:(...args:unknown[])=>draws.push(args)})}
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:{createElement:()=>crop},configurable:true})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'document',prior)
    else Reflect.deleteProperty(globalThis,'document')
  })
  display.resize(renderer,1440,900,1.25,1.5)
  const photo=display.photo(renderer.domElement)
  assert.equal(photo,crop)
  assert.deepEqual([crop.width,crop.height],[1800,1125])
  assert.deepEqual(draws,[[renderer.domElement,0,225,1800,1125,0,0,1800,1125]])
})
