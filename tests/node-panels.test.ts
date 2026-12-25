import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {DoubleSide,InstancedMesh,Matrix4,Mesh,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {adapterMarks} from '../src/station/adapter-panels'
import {nodeFittings} from '../src/station/node-fittings'
import {nodePanels,panelTable,reserved,unityPanels} from '../src/station/node-panels'
import {ShieldHardware} from '../src/station/shield-hardware'

test('panel lookups preserve both faces of the nadir seam and nearby alignment targets',()=>{
  const side=panelTable(false).image.data!
  const unity=panelTable(true).image.data!
  for(const {row,x,w,tag} of nodePanels){
    const address=4*(1024*row+x)
    assert.equal(side[address],x)
    assert.equal(side[address+1],w)
    assert.equal(side[address+2],tag)
    assert.equal(side[address+3]&63,reserved(2,tag))
    assert.equal(side[address+3]>>6,reserved(3,tag))
    assert.equal(side[address+4*w-3],w)
  }
  for(const {row,x,w} of unityPanels){
    const y=unity[4*(1024*row+x)+3]
    assert.ok(y===-1||y>.15&&y<.85)
    assert.equal(unity[4*(1024*row+x+w-1)],x)
  }
  for(const row of [0,1])assert.equal(side[4*(1024*row+51)+2],side[4*(1024*row+973)+2])
  // The left point of the diamond and the small nearby circular
  // target must be available in the same lookup cell.
  const i=Math.floor(766/16)*64+Math.floor(299/16)
  const markers=[0,1].map(k=>unity[4*((k+1)*4096+i)])
  assert.ok(markers.includes(316)&&markers.includes(289))
})

async function station(){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'geometryOnly'}
  })
  const bytes=await readFile('public/models/station.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  scene.updateMatrixWorld(true)
  const meshes:Mesh[]=[]
  scene.traverse(o=>{if(o instanceof Mesh&&o.material.name==='Node 2_3')meshes.push(o)})
  assert.equal(meshes.length,1)
  return {scene,shell:meshes[0]}
}

test('each exposed retaining wire lands on both bearing planes and clears reserved sites',async()=>{
  const {scene,shell}=await station()
  const seats=nodeFittings(shell,false,[])
  assert.equal(seats.filter(s=>s.kind==='wire').length,304)
  assert.equal(seats.filter(s=>s.kind==='stud').length,159)
  const ray=new Raycaster(),n=new Vector3(),p=new Vector3()
  assert.ok(!Array.isArray(shell.material))
  shell.material.side=DoubleSide
  ray.far=.012
  const stamp=new Set<string>()
  for(const {matrix,kind,center} of seats){
    assert.ok(matrix.determinant()>.79&&matrix.determinant()<1.25)
    const id=center.toArray().map(x=>Math.round(x*1000)).join()
    assert.ok(!stamp.has(id))
    stamp.add(id)
    n.set(0,0,1).transformDirection(matrix)
    for(const x of kind==='wire'?[0,.105]:[0]){
      p.set(x,0,0).applyMatrix4(matrix)
      ray.set(p.addScaledVector(n,.006),n.clone().negate())
      assert.ok(ray.intersectObject(shell,false).some(h=>Math.abs(h.distance-.006)<.0001),id)
    }
  }

  const hardware=new ShieldHardware()
  hardware.install(scene)
  const matrix=new Matrix4()
  for(const kind of ['wire','stud']){
    const pair=[' close',' distant'].map(s=>scene.getObjectByName(kind+s) as InstancedMesh)
    assert.ok(pair[0].geometry.index!.count>pair[1].geometry.index!.count)
    const example=seats.find(s=>s.kind===kind)!
    n.set(0,0,1).transformDirection(example.matrix)
    for(const [d,expected] of [[.37,0],[2.3,1],[5.6,-1],[1,0]]){
      hardware.update(p.copy(example.center).addScaledVector(n,d))
      for(const [k,mesh] of pair.entries()){
        assert.equal(mesh.count>0,mesh.visible)
        let count=0
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix)
          if(p.setFromMatrixPosition(matrix).distanceTo(example.center)<.0001)count++
        }
        assert.equal(count,k===expected?1:0)
      }
    }
  }
  hardware.update(new Vector3(0,10,100))
  for(const kind of ['wire','stud'])for(const level of [' close',' distant']){
    const mesh=scene.getObjectByName(kind+level) as InstancedMesh
    assert.equal(mesh.count,0)
    assert.ok(!mesh.visible)
    assert.deepEqual(mesh.instanceMatrix.updateRanges,[])
  }
})

test('adapter targets, tape patches and rotated IDs stay intact across cell boundaries',()=>{
  const data=adapterMarks().image.data!
  const marks=new Map<string,number[]>()
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue
    const x=(i/4%128)*8+(data[i]-128)/2
    const y=Math.floor(i/512)*8+(data[i+1]-128)/2
    marks.set([x,y].join(),[x,y,data[i+2]/2,data[i+3]])
  }
  const counts=new Array(8).fill(0)
  for(const [x,y,r,k] of marks.values()){
    counts[k]++
    const label=k>=3&&k<=6,w=label?(k<5?22:7):r,h=label?(k<5?7:22):r
    for(let u=x-w+.25;u<x+w;u+=.5)for(let v=y-h+.25;v<y+h;v+=.5){
      if(u>=1024||v>=1024||u<0||v<0)continue
      if((k===1||k===7)&&Math.hypot(u-x,v-y)>r)continue
      const a=Math.floor(u/8),b=Math.floor(v/8),i=4*(b*128+a)
      assert.equal(data[i+3],k)
      assert.equal(a*8+(data[i]-128)/2,x)
      assert.equal(b*8+(data[i+1]-128)/2,y)
    }
  }
  assert.deepEqual(counts,[0,29,36,8,2,3,1,1])
})
