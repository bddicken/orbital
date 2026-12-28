import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {Euler,Frustum,Group,Matrix4,Mesh,MeshDepthMaterial,PerspectiveCamera,Quaternion,Scene,Texture,Vector2,Vector3,
  type Material,type WebGLRenderer} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Spacewalker} from '../src/crew/emu'
import {Gauntlet} from '../src/crew/gauntlet'
import {Pilot} from '../src/flight/pilot'
import {ExteriorLevels} from '../src/render/levels'
import {trimSuit} from '../src/render/suit-visibility'

for(const orlan of [false,true])test((orlan?'Orlan':'EMU')+' clips only suit triangles outside the view, including elbow and knee seams',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'untextured'}
  })
  const load=async(id:string)=>{
    const file=await readFile('public/models/'+id+'.glb')
    return (await loader.parseAsync(new Uint8Array(file).buffer,'')).scene
  }
  const [model,glove]=await Promise.all([load(orlan?'crew/orlan':'crew/emu'),load(orlan?'orlan-glove':'eva-glove')])
  const body=new Spacewalker(model,[-1,1].map(sign=>{
    const g=new Group().add(glove.clone())
    g.scale.x=sign
    return new Gauntlet(g,new Texture(),()=>{})
  }),orlan)
  const levels=new ExteriorLevels()
  levels.read(new Uint8Array(inflateSync(await readFile(orlan?'public/models/orlan-levels.bin':'public/models/exterior-levels.bin'))).buffer)
  levels.install(model)
  const camera=new PerspectiveCamera(73,1.6,.04,800),scene=new Scene().add(model)
  body.helmetView(true)
  const suit=new Set<Mesh>(body.meshes.filter(m=>m.layers.test(camera.layers)))
  const parts:Mesh[]=[...body.meshes]
  for(const arm of body.arms)arm.glove.root.traverse(m=>{if(m instanceof Mesh)parts.push(m)})
  for(const m of parts)trimSuit(m)
  const pilot=new Pilot(),depth=new MeshDepthMaterial(),group=new Group()
  pilot.exit(orlan?'poisk':'quest')
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>new Vector2(4096,4096)} as unknown as WebGLRenderer
  const frustum=new Frustum(),v=new Vector3(),clip=new Matrix4()
  const fractions:number[]=[]
  const turn=new Quaternion().setFromEuler(new Euler(.014,0,.01))
  for(const [j,[pitch,roll,aspect]] of [[0,0,1.6],[-.65,.17,.52],[-1.25,-.4,1.89],[.73,.23,1],[0,-.35,2.4]].entries()){
    for(let i=0;i<24;i++){
      if(j)pilot.attitude.multiply(turn)
      body.update(pilot,1/60)
    }
    if(j===2){
      body.bones.KneeL.rotateX(.76)
      body.bones.ElbowR.rotateX(-.58)
      model.updateMatrixWorld(true)
    }
    camera.position.copy(pilot.position)
    camera.quaternion.copy(pilot.attitude)
    camera.rotateX(pitch)
    camera.rotateZ(roll)
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    let kept=0,total=0
    for(const m of parts){
      if(m.morphTargetInfluences)m.morphTargetInfluences=[
        [0,0,0,0],[1,0,0,0],[0,.5,.5,-1],[0,1,0,1],[0,0,1,0],
      ][j]
      const g=m.geometry,all=g.index!,normal=g.drawRange
      const args=[renderer,scene,camera,g,m.material as Material,group] as const
      m.onBeforeRender(...args)
      assert.equal(g.index,all)
      const {start,count}=g.drawRange
      assert.ok(start>=0&&count>=0&&start+count<=all.count)
      if(suit.has(m)){
        kept+=count
        total+=all.count
      }
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(m.matrixWorld))
      // Independently skin the actual vertices. No rejected triangle
      // may straddle the frustum even if all three corners are outside.
      const outside=new Uint8Array(g.attributes.position.count)
      for(let k=0;k<outside.length;k++){
        m.getVertexPosition(k,v)
        for(let p=0;p<6;p++)if(frustum.planes[p].distanceToPoint(v)<0)outside[k]|=1<<p
      }
      for(let k=0;k<all.count;k+=3){
        if(k>=start&&k<start+count)continue
        if(!(outside[all.getX(k)]&outside[all.getX(k+1)]&outside[all.getX(k+2)]))
          assert.fail(m.name+' dropped triangle '+k/3+' in pose '+j)
      }
      m.onAfterRender(...args)
      assert.equal(g.drawRange,normal)
      const shadow=[renderer,scene,camera,g,depth,group] as const
      m.onBeforeRender(...shadow)
      assert.equal(g.drawRange,normal)
      m.onAfterRender(...shadow)
      assert.equal(g.index,all)
    }
    fractions.push(kept/total)
  }
  assert.ok(fractions[0]<.45,'helmet view should skip the lower body')
  assert.ok(fractions[2]>.58,'looking down should bring the lower suit into view')
})
