import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {DirectionalLight,Mesh,Vector3,WebGLRenderTarget} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Canadarm} from '../src/station/canadarm'
import {ArmShadow} from '../src/station/arm-shadow'
import {articulation} from '../src/flight/robotics'

test('an arm refresh covers both poses, preserves the solar grid and yields to a full or window cast',async()=>{
  const arm=new Canadarm(),sun=new DirectionalLight(),shadow=sun.shadow
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const data=await readFile('public/models/hardware.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(data).buffer,'')
  arm.install(scene)
  arm.mount.traverse(o=>{if(o instanceof Mesh)o.castShadow=true})
  Object.assign(shadow.camera,{left:-68,right:68,bottom:-68,top:68,near:20,far:205})
  shadow.camera.updateProjectionMatrix()
  const patch=new ArmShadow(sun,arm)
  patch.install()
  shadow.autoUpdate=false
  const points=()=>{
    const corners:Vector3[]=[]
    arm.mount.traverse(o=>{
      if(!(o instanceof Mesh))return
      const {min,max}=o.geometry.boundingBox!
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])
        corners.push(new Vector3(x,y,z).applyMatrix4(o.matrixWorld))
    })
    return corners
  }
  function cast(partial:boolean,complete=true){
    sun.updateMatrixWorld()
    assert.equal(patch.view(complete),partial)
    assert.ok(shadow.needsUpdate)
    shadow.updateMatrices(sun)
    shadow.needsUpdate=false
    assert.equal(shadow.map!.scissorTest,partial||shadow.getFrameExtents().y>1)
  }
  for(const [size,rows,row] of [[2048,1,0],[4096,1,0],[4096,2,1],[4096,2,0]]){
    shadow.getFrameExtents().y=rows
    shadow.getViewport(0).y=row
    const map=shadow.map=new WebGLRenderTarget(size,size*rows)
    sun.position.set(.1,1,.431).setLength(110)
    shadow.needsUpdate=true
    cast(false)
    assert.deepEqual(map.viewport.toArray(),[0,row*size,size,size])
    assert.deepEqual(map.scissor,map.viewport)
    assert.ok(!patch.view(true)&&!shadow.needsUpdate)
    const grid=shadow.matrix.clone()
    sun.position.x+=.018
    for(let i=1;i<=24;i++){
      const old=points()
      arm.pose(articulation(i*5/24))
      cast(true)
      assert.ok(grid.equals(shadow.matrix))
      const {x,y,z:w,w:h}=map.scissor
      assert.ok(w*h<.05*size**2)
      assert.ok(y>=row*size&&y+h<=(row+1)*size)
      for(const point of [...old,...points()]){
        assert.ok(shadow.getFrustum().containsPoint(point))
        point.applyMatrix4(grid).multiplyScalar(size)
        point.y+=row*size
        assert.ok(point.x>=x&&point.x<=x+w&&point.y>=y&&point.y<=y+h)
      }
    }
    arm.turnTo(arm.swivel+.1)
    cast(true)
    arm.pose(articulation(0))
    shadow.needsUpdate=true
    cast(false)
    assert.ok(!grid.equals(shadow.matrix))
    arm.turnTo(arm.swivel-.1)
    cast(false,false)
    map.dispose()
  }
})
