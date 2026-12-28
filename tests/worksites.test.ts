import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {inflateSync} from 'node:zlib'
import {Group,InstancedMesh,Matrix3,Matrix4,Mesh,PerspectiveCamera,Scene,Vector2,Vector3,type Material,type WebGLRenderer} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {ExteriorLevels} from '../src/render/levels'
import {checkJemSun,checkJemWindows} from './jem-window'
import {checkJemStraps} from './jem-equipment'
import {checkLabWindow} from './lab-window'
import {Hull} from '../src/flight/collision'
import {ShieldHardware} from '../src/station/shield-hardware'

async function load(){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(parser=>{
    parser.json.materials=parser.json.materials.map((m:{name:string})=>({name:m.name}))
    return {name:'untextured'}
  })
  const file=await readFile('public/models/worksites.glb')
  const {scene}=await loader.parseAsync(new Uint8Array(file).buffer,'')
  scene.updateMatrixWorld(true)
  const parts:Mesh[]=[]
  scene.traverse(o=>{if(o instanceof Mesh)parts.push(o)})
  const solids=parts.filter(m=>m.userData.layer==='solid')
  const hull=new Hull()
  await hull.prepare(solids)
  return {scene,parts,solids,hull}
}
const worksites=load()

test('the Destiny shutter clears its pin and seats over the entire optical port',async()=>{
  checkLabWindow((await worksites).solids)
})

test('the two Kibo lids seat across the whole port and rotate clear of their drives',async()=>{
  checkJemWindows((await worksites).solids)
})

test('Kibo’s end shields meet the fairing and leave the perimeter sockets hollow',async()=>{
  const {hull}=await worksites
  const inboard=new Vector3(0,0,1)
  const height=(x:number,y:number)=>{
    const hit=hull.contact(new Vector3(10.956-x,-4.85+y,-12.467),inboard,.31)
    assert.equal(hit?.element,240)
    return -hit!.point.z-12.167
  }
  // Flat shield, tapered nose, raised centre and the transverse latch.
  assert.ok(Math.abs(height(1.72,.57)-.005)<.0002)
  assert.ok(Math.abs(height(-1.742,-.53)-.21)<.0002)
  const slope=height(-1.88,-.05)
  assert.ok(slope>.10&&slope<.15)
  assert.ok(Math.abs(height(1.77,-.39)-.135)<.0004)
  for(const [x,y] of [[2.0252,.67762],[-2.12356,-.16713],[-1.72887,-1.2561],[2.10627,-.35247]]){
    assert.ok(Math.abs(height(x,y)-.0175)<.0002)
    for(const side of [-1,1])assert.ok(Math.abs(height(x+side*.03,y)-.063)<.0002)
  }
})

test('Kibo projects its moving shutters without retracing the stationary hull',async()=>{
  await checkJemSun((await worksites).solids)
})

test('Kibo has an open capture funnel, three separate snares and six unobstructed camera lenses',async()=>{
  const {hull}=await worksites
  const axis=new Vector3(0,1,0)
  const depth=(x:number,z:number)=>{
    const hit=hull.contact(new Vector3(11.689+x,-5.04,-15.4727+z),axis,.73)
    assert.equal(hit?.element,230)
    return hit!.point.y+4.825
  }
  assert.ok(Math.abs(depth(.161,0))<.0003)
  assert.ok(Math.abs(depth(0,0)-.4465)<.0003)
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3
    const d=depth(.067*Math.sin(a),-.067*Math.cos(a))
    assert.ok(Math.abs(d-(.2254+i*.006))<.0004)
  }
  // The insulation on the side-mounted electronics must not come
  // through the bore behind the snares.
  for(const y of [-4.55,-4.42])for(let i=0;i<72;i++){
    const a=i*Math.PI/36,center=new Vector3(11.689,y,-15.4727)
    const wall=hull.raycast(center,new Vector3(Math.cos(a),0,Math.sin(a)),.14)
    assert.ok(wall&&Math.abs(wall.distanceTo(center)-.135)<.00065)
  }
  // These sight lines are independent of the generator's joint transforms.
  // A ray at the centre should get 12.5 mm further than one at the baffle.
  for(const [id,p,n] of [
    [176,[10.00456,-5.36658,-18.46626],[.69967,-.10720,.70638]],
    [179,[13.93592,-5.36658,-18.44879],[-.58625,-.10720,.80301]],
    [210,[8.4395,-4.1881,-12.7791],[.4179,-.1219,-.9003]],
    [212,[13.4476,-4.1881,-12.7578],[-.6102,-.1219,-.7828]],
    [222,[11.6898,-.0314,-13.2305],[-.0005,-.8578,-.514]],
    [227,[11.6887,-4.074,-15.7615],[0,-1,.0002]],
  ] as const){
    const out=new Vector3(...n).normalize(),side=new Vector3(1,0,0).cross(out).normalize()
    for(const [r,height] of [[0,.0035],[.04,.016]]){
      const at=new Vector3(...p).addScaledVector(side,r)
      const hit=hull.contact(at.clone().addScaledVector(out,.26),out.clone().negate(),.27)
      assert.equal(hit?.element,id)
      assert.ok(Math.abs(at.distanceTo(hit!.point)-height)<.00035,'camera '+id+' at '+r)
    }
  }
})

test('Poisk’s two elevated cross hairs stand clear of the plates and all three bays in the hoop are open',async()=>{
  const {hull}=await worksites
  const down=new Vector3(0,-1,0)
  for(const [x,z,y,top] of [[-21.9881,0,.2265,.8835],[-22.7341,-.4455,.7409,1.0659]]){
    const centre=hull.contact(new Vector3(x,top+.1,z),down,.125)
    assert.equal(centre?.element,264)
    assert.ok(Math.abs(centre!.point.y-top)<.0002)
    for(const k of [-1,1]){
      const side=hull.contact(new Vector3(x-.045,y+.15,z+k*.063),down,.18)
      assert.equal(side?.element,264)
      assert.ok(Math.abs(side!.point.y-y)<.0002)
    }
  }
  const centre=new Vector3(-22.4709,-1.5757,-.4322)
  const axis=new Vector3(.814,-.4103,-.4112).normalize(),inward=axis.clone().negate()
  const up=new Vector3(.2539,.8895,-.3799).normalize()
  for(let i=0;i<3;i++){
    const along=up.clone().applyAxisAngle(axis,i*2*Math.PI/3)
    const mid=along.clone().applyAxisAngle(axis,.67)
    const ray=(radial:Vector3,r:number)=>hull.contact(
      centre.clone().addScaledVector(axis,.18).addScaledVector(radial,r),inward,.29)
    assert.equal(ray(along,.166)?.element,266)
    assert.equal(ray(mid,.251)?.element,266)
    assert.ok(!ray(mid,.166),'obstructed bay '+i)
  }
})

test('worksite stencils sit just above their backing in close and orbital views',async()=>{
  const {parts}=await worksites
  const ink=parts.filter(m=>m.userData.layer==='lettering')
  assert.ok(ink.length>0&&ink.length<=6)
  const surfaces=parts.filter(m=>m.userData.layer!=='lettering'&&m.userData.sourceElement===undefined)
  const trim=surfaces.filter(m=>m.userData.layer==='trim')
  assert.ok(trim.length>0&&trim.length<=8)
  for(const m of [...ink,...trim]){
    // The GLB stores signed normalized positions. Splitting by location
    // keeps the rounding interval smaller than the stencil clearance.
    assert.ok(m.matrixWorld.getMaxScaleOnAxis()/32767<.0003)
  }

  // Bind the same reduced indices that a distant render selects, on
  // copies so that the other tests still use the collision geometry.
  const world=new Scene(),levels=new ExteriorLevels(),camera=new PerspectiveCamera(70,1,.1,2000)
  const renderer={getRenderTarget:()=>null,getDrawingBufferSize:()=>new Vector2(900,900)} as unknown as WebGLRenderer
  levels.read(new Uint8Array(inflateSync(await readFile('public/models/exterior-levels.bin'))).buffer)
  camera.position.z=750
  camera.updateMatrixWorld()
  const distant=surfaces.map(m=>{
    const copy=new Mesh(m.geometry.clone(),m.material)
    copy.applyMatrix4(m.matrixWorld)
    world.add(copy)
    return copy
  })
  levels.install(world)
  world.updateMatrixWorld()
  levels.view(renderer,camera,false)
  const group=new Group()
  for(const m of distant){
    assert.ok(camera.layers.test(m.layers))
    m.onBeforeRender(renderer,world,camera,m.geometry,m.material as Material,group)
  }
  const count=(list:Mesh[])=>list.reduce((n,m)=>n+m.geometry.index!.count,0)
  assert.ok(count(distant)<.5*count(surfaces),'expected the reduced orbital geometry')

  const matrix=new Matrix3()
  const corners=[new Vector3(),new Vector3(),new Vector3()]
  const normal=new Vector3(),point=new Vector3(),center=new Vector3(),direction=new Vector3()
  for(const meshes of [surfaces,distant]){
    const hull=new Hull()
    await hull.prepare(meshes)
    for(const label of ink){
      const {attributes,index}=label.geometry
      matrix.getNormalMatrix(label.matrixWorld)
      for(let j=0;j<index!.count;j+=3){
        normal.fromBufferAttribute(attributes.normal,index!.getX(j)).applyNormalMatrix(matrix)
        direction.copy(normal).negate()
        center.setScalar(0)
        for(const [k,p] of corners.entries()){
          center.add(p.fromBufferAttribute(attributes.position,index!.getX(j+k)).applyMatrix4(label.matrixWorld))
        }
        center.multiplyScalar(1/3)
        for(const corner of [...corners,center]){
          point.copy(corner).lerp(center,.04).addScaledVector(normal,.006)
          const hit=hull.contact(point,direction,.01,0)
          assert.ok(hit,'missing surface behind stencil '+j/3)
          const gap=hit.point.distanceTo(point)-.006
          assert.ok(gap>.00025&&gap<.0013,'stencil '+j/3+' clearance '+gap)
        }
      }
    }
    hull.release()
  }
})

test('the collision surfaces on the carts and S0 carry their source element IDs',async()=>{
  const {hull}=await worksites
  const at=(point:Vector3,normal:Vector3,element:number,tolerance=.00025)=>{
    const hit=hull.contact(point.clone().addScaledVector(normal,.034),normal.clone().negate(),.065)
    assert.equal(hit?.element,element,'at '+point.toArray())
    assert.ok(hit!.point.distanceTo(point)<tolerance,'at '+point.toArray()+' got '+hit!.point.toArray())
  }
  const mount=new Vector3(-1.4458,.09765,-4.9961)
  const a=33*Math.PI/180,n=new Vector3(-Math.cos(a),0,-Math.sin(a)),x=new Vector3(n.z,0,-n.x)
  at(mount.clone().addScaledVector(n,.2679),n,512)
  at(mount.clone().addScaledVector(x,.135).addScaledVector(n,.069),n,513)
  at(mount.clone().add(new Vector3(0,.177,0)),n,514)
  at(mount.clone().addScaledVector(x,.266).addScaledVector(n,.1042),n,514)
  const forward=new Vector3(1,0,0)
  for(const [i,base,dz] of [[0,1.9474,0],[1,1.9484,-6.3711]]){
    // A ray through the open centre of restraint B reaches the cargo
    // plate. A second ray 126 mm to one side lands on the raised rim.
    at(new Vector3(base+.004,-.03,-1.6409+dz),forward,274+2*i)
    at(new Vector3(base+.1059,.096,-1.6409+dz),forward,274+2*i)
    at(new Vector3(2.983,-.2563+i*.006,i?-7.6602:-2.7484),forward,273+2*i)
  }
  at(new Vector3(1.5103,-1.90805,1.3946),forward,515)
})

test('all three banks on the laboratory and the eight forward covers accept contact at their actual height',async()=>{
  const {hull}=await worksites
  function touch(x:number,axis:Vector3,r:number){
    const center=new Vector3(x,-4.85,0)
    const from=center.clone().addScaledVector(axis,r+.03)
    const hit=hull.contact(from,axis.clone().negate(),.047)
    assert.equal(hit?.element,538)
    assert.ok(Math.abs(hit!.point.distanceTo(center)-r)<.00025)
  }
  for(const row of [
    [-.4144,-.5046,-.5941,-.682,-.7683,-.8547,-.9387,-1.0212],
    [.4149,.5028,.5899,.6755,.7603,.8443,.926,1.0077,1.0863],
  ])for(const [i,z] of row.entries()){
    const s=z/2.244
    // At a connected plug the centre ray runs into the cable. Probe
    // a point on the metal shoulder just outside the sleeve instead.
    const axis=new Vector3(0,Math.sqrt(1-s*s),s)
    if([0,1,2,5].includes(i)){
      const from=new Vector3(-1.672+.03,-4.85,0).addScaledVector(axis,2.205+.124)
      const hit=hull.contact(from,axis.clone().negate(),.042)
      assert.equal(hit?.element,538)
    }else touch(-1.672,axis,2.205+([3,4,7].includes(i)?.158:i===8?.124:.143)+.006)
  }
  for(const z of [-.1802,-.0604,.0602,.18]){
    const s=z/2.244
    touch(-1.647,new Vector3(0,Math.sqrt(1-s*s),s),2.205+.2725)
  }
  for(const y of [.2076,.2986,.3873,.4768,.5655,.6534,.7382,.8245]){
    const c=y/2.244
    touch(5.748,new Vector3(0,c,-Math.sqrt(1-c*c)),2.198+.072)
  }
})

test('the Destiny line has two seated elbows and five clamps with the original contact ID',async()=>{
  const {hull}=await worksites
  // Probe the back of each foot in the compressed mesh. The small
  // overlap lets the foot meet the host plate even after quantization.
  for(const [x,y,z,i,j,k,depth] of [
    [-3.492,-2.24543,-1.205,0,-1,0,.0025],
    [-1.115,-6.75765,1.115,.0002,-.8606,.5094,.0025],
    [-2.72029,-2.16293,-.36,-.6947,-.7193,.0006,.002],
    [-2.72174,-2.16155,.373,-.6946,-.7194,-.0008,.002],
    [-2.91293,-3.15353,1.43876,0,.7414,.671,.002],
    [-1.753,-4.5129,2.31476,0,0,1,.002],
    [-1.58386,-6.74004,1.14491,.0002,-.8606,.5094,.002],
  ]){
    const normal=new Vector3(i,j,k).normalize()
    const center=new Vector3(x,y,z)
    const hit=hull.contact(center.clone().addScaledVector(normal,-.012),normal,.015,.0001)
    assert.equal(hit?.element,545,'mount at '+center.toArray())
    assert.ok(hit!.point.distanceTo(center.addScaledVector(normal,-depth))<.00022)
  }
})

test('S0 panel shells, pin rims and the bottoms of the four bores are real contact surfaces',async()=>{
  const {hull}=await worksites
  const axis=new Vector3(.630107,-.776508,0).normalize(),up=new Vector3(-axis.y,axis.x,0)
  const line=new Vector3(0,0,-1)
  const faces=[[-.679,1],[-.599,1],[-.499,1.18],[-.407,.8],[-.324,1],[-.25,1],
    [.159,.86],[.24,.85],[.317,1],[.406,.95],[.493,1.2],[.594,1],[.69,1]]
  for(const side of [-1,1]){
    for(const [offset,size] of faces){
      const origin=new Vector3(.614643,-1.905302,side===1?3.31555:-3.29214)
        .addScaledVector(line,offset*side).addScaledVector(up,-.006).addScaledVector(axis,.061)
      const hit=hull.contact(origin.clone().addScaledVector(up,.042),up.clone().negate(),.032,.0001)
      assert.equal(hit?.element,512)
      assert.ok(Math.abs(hit!.point.distanceTo(origin)-(.027*size+.002))<.00025)
    }
    for(const sign of [-1,1])for(const [x,z] of [[.036,.209],[0,.061]]){
      const p=new Vector3(x,sign*2.51,side*4.09582)
      const hit=hull.contact(p,new Vector3(0,-sign,0),.226)
      assert.equal(hit?.element,512)
      assert.ok(Math.abs(hit!.point.y-sign*(2.27165+z))<.0003)
    }
  }
})

test('socket washers meet a physical surface and switch detail without duplication',async()=>{
  const {scene,parts,solids}=await worksites
  const mounting=new Hull()
  await mounting.prepare(parts.filter(m=>m.userData.layer!=='lettering'))
  const seen=new Set<string>()
  const p=new Vector3(),n=new Vector3()
  for(const m of solids){
    for(const row of m.userData.fittings as number[][]){
      assert.equal(row.length,7)
      const key=row.slice(0,3).join()
      assert.ok(!seen.has(key),'duplicate seat at '+key)
      seen.add(key)
      const [x,y,z,i,j,k,r]=row.map(q=>q*.0001)
      p.set(x,y,z)
      n.set(i,j,k)
      assert.ok(Math.abs(n.length()-1)<.0001&&r>0)
      // The washer overlaps its support by 0.102 radii. Allow a
      // tenth of a millimetre for GLB and instance quantization.
      const span=.102*r+.0001
      const hit=mounting.contact(p.clone().addScaledVector(n,span),n.negate(),2*span,.000001)
      assert.ok(hit,'unsupported seat at '+key)
    }
  }
  assert.ok(seen.size>1500)
  const hardware=new ShieldHardware()
  hardware.install(scene)
  const batches=scene.children.filter(o=>o instanceof InstancedMesh)
  assert.equal(batches.length,2)
  const [near,far]=batches
  assert.ok(far.geometry.index!.count<near.geometry.index!.count*.4)
  const matrix=new Matrix4()
  for(const mesh of batches){
    assert.equal(mesh.instanceMatrix.count,seen.size)
    const normals=mesh.geometry.attributes.normal
    for(let i=0;i<normals.count;i++)assert.ok(n.fromBufferAttribute(normals,i).length()>.999)
  }
  for(const eye of [[-1.98,1.58,-7.58],[3.21,.735,-2.27],[-3.08,-2.099,1.28]]){
    hardware.update(p.fromArray(eye))
    const visible=new Set<string>()
    for(const mesh of batches){
      assert.equal(mesh.visible,mesh.count>0)
      if(mesh.visible)assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:mesh.count*16}])
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        const key=n.setFromMatrixPosition(matrix).toArray().map(q=>Math.round(10000*q)).join()
        assert.ok(seen.has(key)&&!visible.has(key))
        visible.add(key)
      }
    }
    assert.ok(visible.size>30&&visible.size<seen.size)
  }
  const seat=solids.flatMap(m=>m.userData.fittings as number[][])[0].map(q=>q*.0001)
  const center=new Vector3().fromArray(seat),out=new Vector3().fromArray(seat,3)
  for(const [distance,scale,level] of [[84,1,0],[216,1,1],[216,2,0],[216,1,1],[88,1,0]]){
    hardware.update(p.copy(center).addScaledVector(out,distance*seat[6]),scale)
    for(const [j,mesh] of batches.entries()){
      let found=0
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        if(n.setFromMatrixPosition(matrix).distanceTo(center)<1e-5)found++
      }
      assert.equal(found,j===level?1:0)
    }
  }
  hardware.update(p.set(56,32,125))
  for(const mesh of batches)assert.ok(!mesh.visible&&mesh.count===0)
})

test('machined surfaces retain normals, per-vertex visibility and finish after compression',async()=>{
  const {parts}=await worksites
  const n=new Vector3()
  for(const m of parts){
    const {normal,color,uv,position,_element}=m.geometry.attributes
    assert.equal(normal.count,position.count)
    assert.equal(uv.count,position.count)
    let dark=1,bright=0
    for(let i=0;i<position.count;i++){
      assert.ok(Number.isFinite(n.fromBufferAttribute(position,i).lengthSq()))
      assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.01)
      if(_element)assert.ok(_element.getX(i)>0)
      else assert.ok(Number.isInteger(m.userData.sourceElement))
      assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1)
      if(m.userData.layer==='lettering')continue
      const a=color.getW(i)
      dark=Math.min(dark,a)
      bright=Math.max(bright,a)
    }
    if(m.userData.layer!=='lettering')assert.ok(dark>.25&&dark<.65&&bright>.8,m.name)
  }
})


test('shared grapple pins keep their own contact IDs, including the two radiator beams',async()=>{
  const {solids,hull}=await worksites
  const mounts=solids.filter(m=>m.userData.worksite?.endsWith(' grapple'))
  assert.equal(mounts.length,46)
  assert.equal(new Set(mounts.map(m=>m.geometry)).size,2)
  // Two different plates on Tranquility, both PMA-2 grips and one
  // on each radiator. Approach the head along the measured shaft.
  for(const [id,x,y,z,i,j,k] of [
    [319,-2.190887,-5.130416,-4.003298,.992663,-.120904,-.001174],
    [319,-4.442004,-2.694166,-6.637514,-.007433,.999955,.005869],
    [335,13.976654,-6.366232,-1.055844,-.514013,-.703016,-.491486],
    [335,13.868143,-5.942513,1.247784,.030676,-.560492,.827592],
    [498,-1.168394,-1.980105,-14.037305,-.449768,-.893145,-.000441],
    [518,-1.168352,1.980018,14.037309,-.449886,.893086,.000441],
  ]){
    const axis=new Vector3(i,j,k).normalize()
    const tip=new Vector3(x,y,z).addScaledVector(axis,.2679)
    const touch=hull.contact(tip.clone().addScaledVector(axis,.042),axis.negate(),.06)
    assert.equal(touch?.element,id)
    assert.ok(touch!.point.distanceTo(tip)<.00013)
  }
})

test('all eight Kibo covers have intact retaining bands',async()=>{
  checkJemStraps((await worksites).solids)
})

test('each tool socket on Kibo’s exposed facility has a recessed pin and an open crown',async()=>{
  const {solids,hull}=await worksites
  const sockets=solids.filter(m=>m.userData.worksite==='Kibo tool sockets')
  assert.equal(sockets.length,16)
  assert.equal(new Set(sockets.map(m=>m.geometry)).size,1)
  const down=new Vector3(0,-1,0)
  for(const m of sockets){
    const at=new Vector3().setFromMatrixPosition(m.matrixWorld)
    // Nominal zenith face of the ORUs, independent of the origin shift
    // used by the GLB's normalised position accessor.
    at.y=-5.5765
    for(const [radius,level] of [[.005,.034],[.035,.026],[.061,.058]]){
      const direction=new Vector3(0,radius>.055?-1:1,0).transformDirection(m.matrixWorld)
      const start=at.clone().addScaledVector(direction,radius).addScaledVector(down,-.127)
      const hit=hull.contact(start,down,.13)
      assert.equal(hit?.element,195)
      assert.equal(hit!.mesh,m)
      assert.ok(Math.abs(hit!.point.y-at.y-level)<.002)
    }
  }
})

test('the node end rings have physical sockets, recessed caps and sixteen insulated leads',async()=>{
  const {solids,hull}=await worksites
  for(const [name,seats] of [['Unity',376],['Harmony',278],['Tranquility',112]] as const){
    const part=solids.find(m=>m.userData.worksite===name+' rings')
    assert.equal(part?.userData.fittings.length,seats)
  }
  for(const [id,x,y,z,i,j,k,height] of [
    [296,-2.99142,-2.85359,.97384,0,.89877,.43842,.032],
    [296,-2.99142,-6.55759,1.43257,0,-.7661,.64272,.032],
    [307,6.83018,-2.742,-.05511,-1,0,0,.013],
    [307,12.42581,-5.26265,2.19403,0,-.18484,.98277,.032],
    [317,-4.83269,-2.66046,-8.11334,-.17409,.98473,0,.032],
    [317,-6.48743,-5.76446,-2.74452,-.91426,-.40512,0,.032],
  ]){
    const axis=new Vector3(i,j,k).normalize()
    const cap=new Vector3(x,y,z).addScaledVector(axis,height)
    const hit=hull.contact(cap.clone().addScaledVector(axis,.066),axis.negate(),.08)
    assert.equal(hit?.element,id)
    assert.ok(hit!.point.distanceTo(cap)<.00022)
  }
  for(const sign of [-1,1])for(let j=0;j<8;j++){
    const angle=sign*(31.3+3.23*j+1.9*Math.floor(j/2))*Math.PI/180
    const radial=new Vector3(0,-Math.cos(angle),Math.sin(angle))
    const foot=new Vector3(-7.9692,-4.8245,.0008).addScaledVector(radial,1.231)
    // Look at the shoulder of the gland from the wider side.
    const origin=foot.add(new Vector3(-.085,0,0)).addScaledVector(radial,.019)
    const gland=hull.contact(origin,new Vector3(1,0,0),.082,.001)
    assert.equal(gland?.element,320)
  }
})

test('berthing covers keep the blanket, four shield faces and four hinge axles at separate contact depths',async()=>{
  const {hull}=await worksites
  for(const [id,x,y,z,sign] of [
    [311,10.961288,-6.881394,-.004307,-1],
    [318,-4.444,-2.823141,-6.64573,1],
  ]){
    const axis=new Vector3(0,-sign,0)
    for(let i=0;i<4;i++){
      const angle=(i+.5)*Math.PI/2
      for(const [radius,height,tolerance] of [[.447,.003,.016],[.707,.0536,.001],[.965,.1,.0004]]){
        const p=new Vector3(x+radius*Math.cos(angle),y+sign*.149,z+radius*Math.sin(angle))
        const hit=hull.contact(p,axis,.17)
        assert.equal(hit?.element,id)
        assert.ok(Math.abs((hit!.point.y-y)*sign-height)<tolerance,id+' at '+p.toArray())
      }
    }
  }
})

test('the zenith face of Z1 has open bores, relieved channels and a raised berthing ring',async()=>{
  const {solids,hull}=await worksites
  assert.equal(solids.filter(m=>/^Z1 /.test(m.userData.worksite)).length,4)
  const down=new Vector3(0,-1,0),aft=new Vector3(-1,0,0)
  const top=(x:number,z:number)=>hull.contact(new Vector3(x,.8,z),down,.4)
  for(const z of [-1.067,1.067])for(const x of [-3.574,-5.478]){
    const cup=top(x,z)
    assert.equal(cup?.element,558)
    assert.ok(Math.abs(cup!.point.y-.547)<.0004,'blocked bore at '+x+' '+z)
    const rim=top(x,z+Math.sign(z)*.1095)
    assert.ok(Math.abs(rim!.point.y-.7025)<.0004,'missing flange at '+x+' '+z)
  }
  // The flange on a beam, then its hollow centre.
  assert.ok(Math.abs(top(-4.756,.75)!.point.y-.697)<.0005)
  const floor=top(-4.823,.75)
  assert.ok(!floor||floor.point.y<.57)
  for(let i=0;i<8;i++){
    const t=(i+.35)*Math.PI/4
    const hit=hull.contact(new Vector3(-3.18,-.4795+.95*Math.cos(t),.0015+.95*Math.sin(t)),aft,.13)
    assert.equal(hit?.element,558)
    assert.ok(Math.abs(hit!.point.x+3.251)<.0004)
  }
})
