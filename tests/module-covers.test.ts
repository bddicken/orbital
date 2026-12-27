import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import sharp from 'sharp'
import {Mesh,Triangle,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {coolingHulls,coolingSheets} from '../src/station/cooling-sheets'

test('the curved cooling sheets stay on complete triangles of the packed station',async()=>{
  const data=await readFile('public/models/station.glb')
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const transforms=new Map<string,{scale?:number[],offset?:number[]}>()
  loader.register(parser=>{
    for(const m of parser.json.materials){
      const tx=m.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform
      if(tx)transforms.set(m.name,tx)
    }
    parser.json.materials=parser.json.materials.map(({name}:{name:string})=>({name}))
    return {name:'Charts'}
  })
  const {scene}=await loader.parseAsync(new Uint8Array(data).buffer,'')
  scene.updateMatrixWorld(true)
  const checked=new Set<string>()
  scene.traverse(mesh=>{
    if(!(mesh instanceof Mesh)||!coolingHulls[mesh.material.name])return
    const name=mesh.material.name
    const {index,attributes:{position,uv,_element}}=mesh.geometry
    const {uCoolElement,uCoolCount,uCoolFaces,uCoolSpan}=coolingSheets(name)
    const {scale=[1,1],offset=[0,0]}=transforms.get(name)??{}
    const sum=new Float64Array(uCoolCount.value)
    const vertices=new Int16Array(position.count).fill(-1)
    const side=new Uint8Array(position.count)
    // Test the shipped coordinates, including compression's UV transform.
    // Each side of a Rassvet panel unfolds onto its own 15-texel margin.
    for(let j=0;j<position.count;j++){
      if(_element.getX(j)!==uCoolElement.value)continue
      const x=1024*(offset[0]+scale[0]*uv.getX(j)),y=1024*(offset[1]+scale[1]*uv.getY(j))
      for(let i=0;i<uCoolCount.value;i++){
        const [a,b,c,d]=uCoolFaces.value.subarray(i*4,i*4+4)
        const outside=Math.max(a-x,b-y,x-c,y-d)
        if(outside>(name==='Node.MLM1'?15.8:.4))continue
        assert.equal(vertices[j],-1,'overlapping panel charts')
        vertices[j]=i
        if(outside>.4)side[j]=1
      }
    }
    const point=(j:number)=>new Vector3().fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld)
    for(let j=0;j<index!.count;j+=3){
      const a=index!.getX(j),b=index!.getX(j+1),c=index!.getX(j+2)
      const which=vertices[a]
      assert.equal(which,vertices[b],name+' has a split chart')
      assert.equal(which,vertices[c],name+' has a split chart')
      if(which<0||side[a]||side[b]||side[c])continue
      sum[which]+=new Triangle(point(a),point(b),point(c)).getArea()
    }
    if(!sum.some(n=>n>0))return
    checked.add(name)
    for(const [i,area] of sum.entries()){
      const count=name==='Zarya'?1:name==='MLM'?2:6
      const expected=count*Math.abs(uCoolSpan.value[2*i])*uCoolSpan.value[2*i+1]
      assert.ok(Math.abs(area-expected)<expected*.012,`${name} panel ${i} has area ${area}, expected ${expected}`)
    }
  })
  assert.deepEqual(checked,new Set(['Zarya','MLM','Node.MLM1']))
})

test('the blanket texture wraps without a step or a preferred lighting direction',async()=>{
  const {data,info:{width,height,channels}}=await sharp('public/models/insulation.webp').raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([width,height,channels],[1024,1024,3])
  for(let c=0;c<3;c++){
    let mean=0,x=0,y=0,wrapX=0,wrapY=0
    for(let v=0;v<height;v++)for(let u=0;u<width;u++){
      const i=(v*width+u)*channels+c
      mean+=data[i]
      // A fold may straddle an edge. Compare the join with the steps
      // immediately to either side of it, within the same fold.
      if(u===0)wrapX+=Math.abs(data[i]-data[i+(width-1)*channels])
      else if(u===1||u===width-1)x+=Math.abs(data[i]-data[i-channels])
      if(v===0)wrapY+=Math.abs(data[i]-data[i+(height-1)*width*channels])
      else if(v===1||v===height-1)y+=Math.abs(data[i]-data[i-width*channels])
    }
    assert.ok(Math.abs(2*wrapX/x-1)<.2&&Math.abs(2*wrapY/y-1)<.2)
    assert.ok(Math.abs(mean/(width*height*255)-(c===2?.524:.5))<.002)
  }
})
