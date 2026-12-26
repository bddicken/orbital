import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix3,PerspectiveCamera,ShaderMaterial,Vector2,Vector4,type WebGLRenderer,type WebGLRenderTarget} from 'three'
import {Orbit} from '../src/orbit'
import {SkyCache,type HeldPaint} from '../src/render/sky-cache'

// Count what each frame shades of the planet: the rows of a cached image,
// or the whole screen when the cache is bypassed.
function fixture(width=1600,height=900){
  let target:WebGLRenderTarget|null=null
  const frames:{rows:number;whole:boolean;direct:boolean;shown:boolean}[]=[]
  const scissor=new Vector4(),clip={on:false,rect:new Vector4()}
  let on=false
  const renderer={
    capabilities:{maxTextureSize:8192},
    domElement:{addEventListener(){}},
    getScissorTest:()=>clip.on,
    getScissor:(out:Vector4)=>out.copy(clip.rect),
    getPixelRatio:()=>1,
    getDrawingBufferSize:(out:Vector2)=>out.set(width,height),
    getRenderTarget:()=>target,
    setRenderTarget(next:WebGLRenderTarget|null){
      target=next
      on=!!next?.scissorTest
      if(next)scissor.copy(next.scissor)
    },
    // The reprojection of the saved image to the screen.
    render(){
      assert.equal(target,null)
      frames.at(-1)!.shown=true
    },
  }
  const camera=new PerspectiveCamera(40,width/height,.1,100)
  const pose=new Matrix3(),angle=new Vector2()
  const uniforms=SkyCache.uniforms(pose,angle) as Record<string,{value:any}>
  const cache=new SkyCache(renderer as unknown as WebGLRenderer,new ShaderMaterial({uniforms}))
  const orbit=new Orbit()
  let when=Date.parse('2026-12-24T06:13:00Z'),now=0
  const held:{frame:number;pose:Matrix3}[]=[]
  function draw(yaw:number,options:{advance?:number;key?:string;fade?:string}={}){
    when+=options.advance??16
    now+=16.7
    camera.rotation.set(0,yaw,0)
    camera.updateMatrixWorld(true)
    pose.setFromMatrix4(camera.matrixWorld)
    const a=Math.tan(camera.fov*Math.PI/360)
    angle.set(a*camera.aspect,a)
    const index=frames.length
    frames.push({rows:0,whole:false,direct:false,shown:false})
    const paint=()=>{frames[index].direct=true}
    const hold=():HeldPaint=>{
      const started=index
      return (_lens,_shift,_angle,painted)=>{
        assert.ok(target,'a cached image is painted off screen')
        const rows=on?scissor.w:target!.height
        frames.at(-1)!.rows+=rows
        frames.at(-1)!.whole||=rows>=target!.height
        held.push({frame:started,pose:painted.clone()})
      }
    }
    cache.draw(orbit.frame(when),camera,pose,angle,{key:options.key??'live',fade:options.fade??'',now},paint,hold)
    return frames[index]
  }
  return {draw,frames,held,clip,camera,uniforms}
}

test('a still view takes one exact sample and then shades nothing more of the planet',()=>{
  const f=fixture()
  // The first frame has no previous pose to compare with.
  assert.ok(f.draw(0,{advance:0}).direct)
  assert.ok(f.draw(0,{advance:0}).whole)
  for(let i=0;i<30;i++){
    const frame=f.draw(0,{advance:0})
    assert.deepEqual([frame.rows,frame.direct,frame.shown],[0,false,true])
  }
})

test('a steady pan repaints ahead of need, never more than a band in one frame',()=>{
  const f=fixture()
  f.draw(0)
  f.draw(0)
  const start=f.frames.length
  // About 21 pixels a frame, as when dragging the station overview.
  for(let i=1;i<=240;i++)f.draw(i*.0085)
  const moving=f.frames.slice(start+2)
  const full=1047
  assert.ok(moving.every(frame=>frame.shown&&!frame.direct))
  assert.equal(moving.filter(frame=>frame.whole).length,0,'a pan must never fall back to a whole image')
  assert.ok(moving.every(frame=>frame.rows<=Math.ceil(full/3)),'at most a third of the image per frame')
  // The work of each replacement is spread over the frames before it.
  const rows=moving.reduce((sum,frame)=>sum+frame.rows,0)
  assert.ok(rows/moving.length<=Math.ceil(full/3)&&rows>full*10)
  // Each image is one consistent view, aimed where the turn is heading.
  const images=new Map<number,Matrix3[]>()
  for(const band of f.held)images.set(band.frame,[...(images.get(band.frame)??[]),band.pose])
  for(const [,poses] of images)assert.ok(poses.every(pose=>pose.equals(poses[0])))
})

test('with the clock running, a fixed view is refreshed in bands as the ground moves',()=>{
  const f=fixture()
  f.draw(0)
  f.draw(0)
  const start=f.frames.length
  for(let i=0;i<180;i++)f.draw(0)
  const steady=f.frames.slice(start)
  assert.equal(steady.filter(frame=>frame.whole||frame.direct).length,0)
  assert.ok(steady.some(frame=>frame.rows))
  assert.ok(steady.every(frame=>frame.rows<=349))
})

test('a change of exposure or weather replaces the image at once, a fade does not',()=>{
  const f=fixture()
  f.draw(0,{advance:0})
  f.draw(0,{advance:0})
  assert.ok(f.draw(0,{advance:0,key:'clear sky'}).whole)
  assert.equal(f.draw(0,{advance:0,key:'clear sky'}).rows,0)
  // Terrain fading in while the orbit is paused.
  for(let i=0;i<12;i++){
    const frame=f.draw(0,{advance:0,key:'clear sky',fade:String(i)})
    assert.ok(!frame.whole&&frame.rows<=349)
  }
  assert.ok(f.frames.slice(-12).some(frame=>frame.rows))
})

test('a quick turn, a zoom and a time lapse still draw the planet directly',()=>{
  const f=fixture()
  f.draw(0)
  f.draw(0)
  assert.ok(f.draw(.2).direct)
  f.draw(.2)
  f.draw(.2)
  assert.ok(f.draw(.2,{advance:400}).direct)
  f.draw(.2)
  f.camera.fov=30
  f.camera.updateProjectionMatrix()
  assert.ok(f.draw(.2).direct)
})

test('a small port is repainted whole, inside its own rectangle',()=>{
  const f=fixture()
  f.clip.on=true
  f.clip.rect.set(700,400,200,120)
  f.draw(0)
  const first=f.draw(0)
  assert.ok(first.rows>0&&first.rows<400&&!first.direct)
  for(let i=1;i<=60;i++){
    const frame=f.draw(i*.004)
    assert.ok(frame.rows<400&&!frame.direct)
  }
})

test('each image of the ground fades in over the frames the last one was shown',()=>{
  const f=fixture()
  f.draw(0)
  f.draw(0)
  for(let i=0;i<60;i++)f.draw(0)
  const steps:number[]=[]
  for(let i=0;i<60;i++){
    f.draw(0)
    steps.push(f.uniforms.uBlend.value)
  }
  assert.ok(steps.some(x=>x<.3)&&steps.every(x=>x>0&&x<=1))
  for(let i=1;i<steps.length;i++)if(steps[i]>steps[i-1])assert.ok(steps[i]-steps[i-1]<.3)
  // A new exposure has nothing to fade from.
  f.draw(0,{key:'other'})
  assert.equal(f.uniforms.uBlend.value,1)
})
