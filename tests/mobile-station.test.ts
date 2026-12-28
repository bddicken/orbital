import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import revisions from '../src/render/mobile-assets.json'
import {checkJemWindows} from './jem-window'
import {checkJemStraps} from './jem-equipment'
import {checkLabWindow} from './lab-window'
import {checkLabHarness} from './lab-harness'
import {Mesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {decodeModel} from '../src/render/cabin-decode'
import {meshKey,type Manifest} from '../src/render/levels'

const folder='public/models/'
function header(file:Buffer){
  const end=20+file.readUInt32LE(12)
  const json=JSON.parse(file.subarray(20,end).toString())
  return {json,buffer:file.subarray(end+8)}
}

test('every cacheable mobile asset is versioned by its contents',async()=>{
  for(const [file,revision] of Object.entries(revisions)){
    const content=await readFile(folder+'mobile/'+file)
    assert.equal(createHash('sha256').update(content).digest('hex').slice(0,12),revision,file)
  }
})

test('compact models retain station attachments, original signs and valid section indices',async()=>{
  const bytes=inflateSync(await readFile(folder+'mobile/exterior-levels.bin'))
  const end=4+bytes.readUInt32LE()
  const manifest:Manifest=JSON.parse(bytes.subarray(4,end).toString())
  const indices=bytes.subarray(end)
  const originals=await readFile(folder+'mobile/full.bin')
  let cursor=0
  for(const name of ['station','worksites']){
    const [source,mobile]=await Promise.all(['','mobile/'].map(path=>readFile(folder+path+name+'.glb')))
    const {json,buffer}=header(source)
    assert.ok(mobile.length<source.length*.8)
    const {header:scene,output}=await decodeModel({file:new Blob([new Uint8Array(mobile)])})
    const compact=JSON.parse(scene!)
    assert.deepEqual(compact.nodes,json.nodes)
    assert.equal(compact.materials.length,json.materials.length)
    for(const [i,image] of compact.images.entries()){
      const view=json.bufferViews[json.images[i].bufferView]
      const start=view.byteOffset??0,original=buffer.subarray(start,start+view.byteLength)
      const embedded=Buffer.from(output[image.bufferView])
      if(image.extras?.full){
        const [offset,length]=image.extras.full
        assert.equal(offset,cursor)
        cursor+=length
        assert.ok(originals.subarray(offset,cursor).equals(original))
        assert.ok(embedded.length<original.length)
      }else assert.ok(embedded.equals(original))
    }
    // Bind the worker's decoded views through the same GLTFLoader hook as
    // the browser, without requesting HTML images in the node test runner.
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser=>{
      parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
      return {name:'testViews',loadBufferView:i=>Promise.resolve(output[i].buffer)}
    })
    const model=await loader.parseAsync(scene!,'')
    if(name==='worksites'){
      model.scene.updateMatrixWorld(true)
      const parts=model.scene.children.filter((m):m is Mesh=>m instanceof Mesh)
      checkLabWindow(parts)
      checkJemWindows(parts)
      checkJemStraps(parts)
      checkLabHarness(parts.find(m=>m.userData.worksite==='Destiny rigid umbilical'&&m.userData.layer==='solid')!)
    }
    const seen=new Set()
    let sections=0
    model.scene.traverse(mesh=>{
      if(!(mesh instanceof Mesh)||seen.has(mesh.geometry))return
      const g=mesh.geometry
      seen.add(g)
      const parts=manifest[meshKey(g)]
      if(!parts)return
      sections+=parts.length
      let count=0
      for(const part of parts){
        count+=part.runs.length?part.runs.reduce((n,v,i)=>n+(i%2?v:0),0):g.index.count
        for(const {offset,bytes,count} of part.levels){
          const decoded=new Uint32Array(count)
          MeshoptDecoder.decodeIndexBuffer(new Uint8Array(decoded.buffer),count,4,indices.subarray(offset,offset+bytes))
          assert.ok(decoded.every(vertex=>vertex<g.attributes.position.count))
        }
      }
      assert.equal(count,g.index.count)
    })
    assert.ok(sections>250,'Rebuild the mobile section table for '+name)
  }
  assert.equal(cursor,originals.length)
})
