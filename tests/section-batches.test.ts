import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  BufferAttribute,BufferGeometry,DoubleSide,Frustum,Mesh,MeshStandardMaterial,PerspectiveCamera,Scene,
  type GeometryGroup,type Group,type WebGLRenderer,
} from 'three'
import {CabinDepth} from '../src/render/cabin-depth'
import {cabinSections} from '../src/render/cabin-sections'

function view(...indices:number[]){
  const frustum=new Frustum()
  frustum.intersectsBox=box=>indices.includes(Math.round(box.min.x*10))
  return frustum
}

for(const ArrayType of [Uint16Array,Uint32Array])test('disjoint cabin runs share state in depth, shadow and colour with '+ArrayType.name,()=>{
  const depth=new CabinDepth(),camera=new PerspectiveCamera(),scene=new Scene()
  const m=new MeshStandardMaterial({side:DoubleSide}),source=new BufferGeometry()
  source.setAttribute('position',new BufferAttribute(new Float32Array(9),3))
  const spans:GeometryGroup[]=[]
  let size=0
  source.userData.sections=[]
  for(let i=0;i<7;i++){
    const count=1800+i*3,x=Math.round(i*32767/10)
    source.userData.sections.push(count,x,0,0,x+10,10,10)
    spans.push({start:size,count,materialIndex:0})
    size+=count
  }
  source.setIndex(new BufferAttribute(new ArrayType(size),1))
  const rack=new Mesh(source,m)
  scene.add(rack)
  cabinSections(rack)
  depth.include(m)
  const image=rack.children[0] as Mesh,g=image.geometry
  const main=view(0,2,4,6),sun=view(1,3,5)
  const width=ArrayType.BYTES_PER_ELEMENT
  const calls:number[][]=[],stats:number[]=[]
  let multi=true,batches=0
  const gl={
    TRIANGLES:4,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,
    drawElements(mode:number,count:number,type:number,offset:number){
      assert.equal(mode,4)
      assert.equal(type,width===2?5123:5125)
      calls.push([offset/width,count])
    },
    multiDrawElementsWEBGL(mode:number,counts:Int32Array,c:number,type:number,offsets:Int32Array,o:number,n:number){
      batches++
      for(let i=0;i<n;i++)gl.drawElements(mode,counts[c+i],type,offsets[o+i])
    },
  }
  const render={triangles:0}
  function first({start,count}:GeometryGroup){
    calls.push([start,count])
    render.triangles+=count/3
  }
  const opaque:{object:Mesh;geometry:BufferGeometry;material:MeshStandardMaterial;group:GeometryGroup}[]=[]
  const renderer={
    getContext:()=>gl,extensions:{has:()=>multi,get:()=>gl},
    info:{render,update:(count:number)=>{stats.push(count);render.triangles+=count/3}},
    renderLists:{get:()=>({opaque})},
    renderBufferDirect(...args:unknown[]){first(args[5] as GeometryGroup)},
    render(){
      assert.ok(image.intersectsFrustum(main))
      assert.equal(g.groups.length,1)
      const colour=g.groups[0]
      opaque[0]={object:image,geometry:g,material:m,group:colour}
      assert.ok(image.intersectsFrustum(sun))
      assert.equal(g.groups.length,1)
      const shadow=g.groups[0]
      first(shadow)
      image.onAfterShadow(renderer,scene,camera,camera,g,m,shadow as unknown as Group)
      m.onBeforeRender(renderer,scene,camera,g,image,colour as unknown as Group)
      first(colour)
      image.onAfterRender(renderer,scene,camera,g,m,colour as unknown as Group)
    },
  } as unknown as WebGLRenderer

  for(multi of [true,false]){
    batches=calls.length=stats.length=0
    const before=depth.prefilled
    depth.draw(renderer,scene,camera,true)
    assert.equal(depth.prefilled-before,[0,2,4,6].reduce((n,i)=>n+spans[i].count/3,0))
    const order=[1,3,5,0,2,4,6,0,2,4,6]
    assert.deepEqual(calls,order.map(i=>[spans[i].start,spans[i].count]))
    assert.equal(batches,multi?3:0)
    assert.equal(stats.length,multi?3:8)
    assert.equal(stats.reduce((a,b)=>a+b),[3,5,2,4,6,2,4,6].reduce((n,i)=>n+spans[i].count,0))
    assert.ok(image.intersectsFrustum(main))
    assert.deepEqual(g.groups,[spans[0],spans[2],spans[4],spans[6]])
    assert.equal(image.intersectsFrustum(view()),false)
    assert.equal(g.groups.length,0)
  }
})
