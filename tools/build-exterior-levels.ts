// node --import tsx tools/build-exterior-levels.ts
// Bake alternate index buffers only. All attributes, including joint
// weights, identifiers and baked occlusion, stay in the original GLBs.
import {readFile,writeFile} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {Mesh,Vector3,Box3,BufferAttribute,BufferGeometry,Matrix4,type Object3D} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {MeshoptEncoder as encoder,MeshoptSimplifier as simplify,type SimplifierFlags} from 'meshoptimizer'
import {meshKey,minIndices,type Manifest,type Section} from '../src/render/levels'
import {fittedCuff} from '../src/crew/gauntlet'
import {junction} from '../src/station/mast-layout'
import {worf,worfPin} from '../src/station/worf'
import {socketEdge} from './exterior/jem-equipment'
import {jemPorts} from '../src/station/kibo-shutters'
import {kiboGlass} from '../src/station/window-layout'
import {opaqueRegion} from './hardware-mask'
import {surfaces} from './surface-indices'
import {textureSeams} from './texture-seams'
import {strict as assert} from 'node:assert'

type Fixture={worksite?:string;layer?:string}|undefined
type Opacity=Awaited<ReturnType<typeof opaqueRegion>>
const masks=new Map<number,Opacity>()
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
loader.register(parser=>{
  // Retain the UV scale and the cutout regions in the original atlases.
  // No browser images or external material requests are needed for baking.
  type Input={name:string;alphaMode?:string;alphaCutoff?:number;pbrMetallicRoughness?:{
    baseColorTexture?:{index:number;extensions?:{KHR_texture_transform?:{scale?:number[];offset?:number[]}}}
  }}
  masks.clear()
  const source:Input[]=parser.json.materials
  parser.json.materials=source.map((m,index)=>({
    name:m.name,extras:{index,uvScale:m.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform?.scale},
  }))
  return {name:'geometryOnly',async beforeRoot(){
    for(const [id,mat]of source.entries()){
      const map=mat.pbrMetallicRoughness?.baseColorTexture
      if(mat.alphaMode!=='MASK'||!map)continue
      const texture=parser.json.textures[map.index]
      const image=parser.json.images[texture.extensions?.EXT_texture_webp?.source??texture.source]
      const data=await parser.getDependency('bufferView',image.bufferView)
      const tr=map.extensions?.KHR_texture_transform
      masks.set(id,await opaqueRegion(new Uint8Array(data),mat.alphaCutoff??.5,tr?.offset??[0,0],tr?.scale??[1,1]))
    }
  }}
})
await Promise.all([simplify.ready,encoder.ready])
const manifest:Manifest={}
const chunks:Buffer[]=[]
let bytes=0,total=0

// A bolt can be seated in its bracket without sharing any vertices.
// Keep a spanning tree of these contacts. At each new joint protect
// one intersecting pair of triangles, leaving the rest of both parts
// free to simplify, even when they land in different spatial cells.
function keepJoints(pos:Float32Array,idx:Uint32Array,lock:Uint8Array){
  const links=simplify.generatePositionRemap(pos,3)
  function root(i:number){
    while(links[i]!==i){links[i]=links[links[i]];i=links[i]}
    return i
  }
  for(let i=0;i<idx.length;i+=3){
    const a=root(idx[i])
    links[root(idx[i+1])]=links[root(idx[i+2])]=a
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(pos,3))
  geometry.setIndex(new BufferAttribute(idx,1))
  const tree=new MeshBVH(geometry,{indirect:true,targetLeafSize:4})
  tree.bvhcast(tree,new Matrix4(),{
    intersectsTriangles(a,b,i,j){
      const x=root(idx[3*i]),y=root(idx[3*j])
      if(x===y||!a.intersectsTriangle(b,undefined,true))return false
      links[y]=x
      for(let k=0;k<3;k++)lock[idx[3*i+k]]=lock[idx[3*j+k]]=1
      return false
    },
  })
  geometry.dispose()
}

// Spatially separate disconnected assemblies. Keep welded seams together
// so two levels can never open a crack between adjoining triangles.
function clusters(pos:Float32Array,idx:Uint32Array,fixture:Fixture,dense:boolean,protect?:Uint8Array){
  // A tray or a bank of plugs can be across the module from another
  // one in the same mesh. Keep those spatial cells tighter than trusses.
  const [target,span,minimum,width]=fixture?[5700,2.6,3540,1.3]:
    dense?[9800,5.55,3600,2.3]:[18000,11,5600,3.4]
  const links=simplify.generatePositionRemap(pos,3)
  function root(i:number){
    while(links[i]!==i){links[i]=links[links[i]];i=links[i]}
    return i
  }
  for(let i=0;i<idx.length;i+=3){
    const a=root(idx[i])
    links[root(idx[i+1])]=links[root(idx[i+2])]=a
  }
  const islands=new Map<number,{box:Box3;indices:number[];center:Vector3}>()
  const p=new Vector3()
  for(let i=0;i<idx.length;i+=3){
    const k=root(idx[i])
    let part=islands.get(k)
    if(!part)islands.set(k,part={box:new Box3(),indices:[],center:new Vector3()})
    part.indices.push(i)
    for(let j=i;j<i+3;j++)part.box.expandByPoint(p.fromArray(pos,3*idx[j]))
  }
  // Three quads form each of the narrow straps between a roll-out
  // sheet and its drum. Keep both turns in the strap even at distance.
  if(protect){
    let straps=0,tabs=0
    for(const piece of islands.values()){
      const {x,y}=piece.box.getSize(p)
      const count=piece.indices.length
      // The first web on either side also turns around the inner hem.
      const strap=count===6&&x>.08&&x<.13&&y>.032&&y<.06
      const bearing=count===12&&y>.032&&Math.abs(piece.box.getCenter(p).y)>2.5
      // On the outer edge the gold tab folds under the film. Losing
      // only the short leg leaves a visible sliver above the blanket.
      const tab=count===4&&x>.023&&x<.029&&Math.abs(y-.053)<.002
      if(tab)tabs++
      if(strap)straps++
      if(strap||bearing||tab)for(const i of piece.indices)for(let j=i;j<i+3;j++)protect[idx[j]]=1
    }
    assert.equal(straps,36,'Roll-out suspension straps')
    assert.equal(tabs,192,'Folded roll-out tabs')
  }
  type Island=NonNullable<ReturnType<typeof islands.get>>
  for(const s of islands.values())s.box.getCenter(s.center)
  const groups:Uint32Array[]=[]
  // Trim batches span several modules. Prefer gaps between assemblies
  // over equal triangle counts, so adding a bank of screws doesn't
  // scatter nearby details across independently drawn cells.
  const balance=fixture?.layer==='trim'?.18:.84
  function divide(set:Island[]){
    const box=new Box3()
    let triangles=0
    for(const piece of set){box.expandByPoint(piece.center);triangles+=piece.indices.length}
    const {x,y,z}=box.getSize(p)
    const axis=x>y&&x>z?'x':y>z?'y':'z'
    const extent=Math.max(x,y,z)
    if((triangles<target&&extent<span)||triangles<minimum||extent<width||set.length===1){
      groups.push(Uint32Array.from(set.flatMap(s=>s.indices)).sort())
      return
    }
    set.sort((a,b)=>a.center[axis]-b.center[axis])
    let count=0,best=-Infinity,split=0
    for(let i=1;i<set.length;i++){
      count+=set[i-1].indices.length
      const gap=set[i].center[axis]-set[i-1].center[axis]
      const score=gap/extent-Math.abs(.5-count/triangles)*balance
      if(score>best){split=i;best=score}
    }
    divide(set.slice(0,split))
    divide(set.slice(split))
  }
  divide([...islands.values()])
  return groups
}
// The standoffs can lose most of their bevels long before we can
// afford to lose a long grip. Reduce the two separately. If a post
// collapses to a sliver, reuse just that post from the preceding level.
type Reduce=(indices:Uint32Array,tolerance:number,distant:boolean)=>[Uint32Array,number]
function railLevels(high:Uint32Array,attrs:Float32Array,reduce:Reduce){
  const bars:number[]=[],feet:number[]=[]
  const tag=(i:number)=>attrs[5*i+3]
  for(let i=0;i<high.length;i+=3){
    const target=tag(high[i])?feet:bars
    target.push(high[i],high[i+1],high[i+2])
  }
  const sourceBars=new Uint32Array(bars)
  const mounts=new Uint32Array(feet)
  let last=mounts
  return (tolerance:number,distant:boolean):[Uint32Array,number]=>{
    // Once the grips are a few pixels across, their silhouette still
    // matters more than the corners of the much larger mounting feet.
    const [shafts,deviation]:[Uint32Array,number]=tolerance<=.009?[sourceBars,0]:
      reduce(sourceBars,distant?.009:.0018,false)
    const [posts,error]=reduce(mounts,tolerance,distant)
    const counts=new Map<number,number>()
    for(let i=0;i<posts.length;i+=3){
      const id=tag(posts[i])
      counts.set(id,(counts.get(id)??0)+1)
    }
    const indices:number[]=[]
    for(const source of [posts,last])for(let i=0;i<source.length;i+=3){
      const keep=(counts.get(tag(source[i]))??0)>=6
      if(keep===(source===posts))indices.push(source[i],source[i+1],source[i+2])
    }
    last=new Uint32Array(indices)
    const result=new Uint32Array(shafts.length+last.length)
    result.set(shafts)
    result.set(last,shafts.length)
    return [result,Math.max(deviation,error)]
  }
}

// Keep the joints between separate materials closed when either side
// simplifies. The builders pack each boom or spacecraft in one local
// coordinate system, so the decoded positions must match exactly.
const v=new Vector3()
function vertexKey(geometry:BufferGeometry,i:number){
  return v.fromBufferAttribute(geometry.attributes.position,i).toArray().join(',')
}
function materialSeam(mesh:Mesh,pair?:string[]){
  const seam=new Set<string>()
  for(const other of mesh.parent!.children){
    if(!(other instanceof Mesh)||other===mesh)continue
    if(pair&&!pair.includes(other.material.name))continue
    assert.ok(other.matrixWorld.equals(mesh.matrixWorld))
    const g=other.geometry
    for(let i=0;i<g.attributes.position.count;i++)seam.add(vertexKey(g,i))
  }
  return Uint8Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>+seam.has(vertexKey(mesh.geometry,i)))
}

// The jumpers and sockets change levels independently. Hold the four
// mating faces, allowing the backshells to simplify into the plate.
function socketFaces(mesh:Mesh){
  const p=mesh.geometry.attributes.position
  return Uint8Array.from({length:p.count},(_,i)=>{
    const {x,y,z}=v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    return +(Math.abs(x-junction.x)<.0003&&
      Math.hypot(Math.abs(y)-junction.y,Math.abs(z-junction.z)-junction.pitch/2)<.017)
  })
}

// The stencil atlas is drawn at every range. Keep the triangles under
// its ink in their original planes, even when the rest of a latch or
// connector reduces to a handful of faces. Work with the decoded GLB
// so each independently quantized primitive has its actual transform.
function stencilBounds(scene:Object3D){
  const marks:Box3[]=[]
  scene.traverse(mesh=>{
    if(!(mesh instanceof Mesh)||mesh.userData.layer!=='lettering')return
    const {index,attributes:{position}}=mesh.geometry
    for(let i=0;i<index!.count;i+=3){
      const box=new Box3()
      for(let j=i;j<i+3;j++)box.expandByPoint(v.fromBufferAttribute(position,index!.getX(j)).applyMatrix4(mesh.matrixWorld))
      marks.push(box.expandByScalar(.002))
    }
  })
  return marks
}

function backing(mesh:Mesh,marks:Box3[]){
  if(!marks.length||mesh.userData.sourceElement!==undefined)return
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const world=g.boundingBox!.clone().applyMatrix4(mesh.matrixWorld),inverse=mesh.matrixWorld.clone().invert()
  const areas=marks.filter(mark=>world.intersectsBox(mark)).map(mark=>mark.clone().applyMatrix4(inverse))
  if(!areas.length)return
  const position=g.attributes.position,index=g.index!,mask=new Uint8Array(position.count),box=new Box3()
  for(let i=0;i<index.count;i+=3){
    box.makeEmpty()
    for(let j=i;j<i+3;j++)box.expandByPoint(v.fromBufferAttribute(position,index.getX(j)))
    for(const area of areas)if(area.intersectsBox(box)){
      for(let j=i;j<i+3;j++)mask[index.getX(j)]=1
      break
    }
  }
  return mask
}

// The 25 mm rails on Strela are narrower than the coarsest fitting
// tolerance. Keep the six mitres of each hoop. Every other flat has a
// handhold ending just inside the corner, on both sides of the hub.
function craneRails(mesh:Mesh){
  const spans:number[][]=mesh.userData.spans
  const ends=spans.flatMap(span=>[0,3].map(i=>new Vector3().fromArray(span,i).multiplyScalar(.001)))
  const p=mesh.geometry.attributes.position
  return Uint8Array.from({length:p.count},(_,i)=>{
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    return +ends.some(end=>end.distanceToSquared(v)<.048**2)
  })
}

// The moving knuckle has only half a millimetre of pin clearance. A
// larger silhouette error can also bring the rim into the glass.
function labSeams(mesh:Mesh){
  const p=mesh.geometry.attributes.position
  return Uint8Array.from({length:p.count},(_,i)=>{
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    const journal=Math.abs(v.z-worfPin.z)<.081&&Math.hypot(v.x-worfPin.x,v.y-worfPin.y)<.024
    const glass=mesh.userData.worksite===worf.port&&
      Math.abs(Math.hypot(v.x-worf.center.x,v.z-worf.center.z)-worf.radius)<.007
    return +(journal||glass)
  })
}

// Each of the two JEM hinge axes runs across the end face at a different
// angle. Preserve the pin and its bore in the parked and fixed meshes.
function jemSeams(mesh:Mesh,port:typeof jemPorts[number]){
  const p=mesh.geometry.attributes.position
  const {pin,axis,center}=port
  return Uint8Array.from({length:p.count},(_,i)=>{
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    const glass=mesh.userData.worksite===port.port&&
      Math.abs(Math.hypot(v.x-center.x,v.y-center.y)-kiboGlass.radius)<.008
    v.sub(pin)
    const along=v.dot(axis)
    const journal=Math.abs(along)<.05&&v.addScaledVector(axis,-along).lengthSq()<.03**2
    return +(glass||journal)
  })
}

// The dark pressure blankets carry folds and stitched patches on a
// different draw from the fittings. A nearly flat triangle can move a
// highlight quite far if its normal changes, particularly on the foil.
const blanket={
  weights:[.205,.205,.205,.248,.248,.3968],
  steps:[.004,.007,.011,.019,.031,.045],
  minimum:(t:number)=>Math.max(.0052,1.12*t),
}
const fittings={
  weights:[.087,.087,.087,.13,.13,.208,.04],
  steps:[.003,.0054,.0093,.0172,.026,.04],
  minimum:(t:number)=>Math.max(.0057,1.36*t),
}
// A long chord across the pressure shell can sit behind its own
// shadow. Keep the sections adjoining glass, insignia and solar cells
// more regularly sampled than the freestanding brackets and booms.
const capsule={
  weights:[.155,.155,.155,.238,.238,.31,.074],
  steps:[.00172,.00345,.0069,.0114,.0172],
  minimum:(t:number)=>1.79*t,
}

// Reduce root, film hardware and drum independently. Do not trade the
// narrow spans between the sheets for extra bevels on the end fittings.
const rollout={
  weights:[.034,.034,.034,.076,.076,.075],
  steps:[.0048,.008,.014,.022,.035],
  minimum:(t:number)=>1.22*t,
}

// The twisted wire pairs are only a few millimetres across. Put much
// more weight on their cross-section than on turns along the wire.
// Otherwise a long run can collapse to one edge in the inspection view.
const stabilizers={
  weights:[.44,.44,.44,.046,.046,.147],
  steps:[.00265,.0063,.012],
  minimum:(t:number)=>2*t,
}

function build(geometry:BufferGeometry,scale:number,suit:boolean,fixture:Fixture,mat:string,[sx,sy]=[1,1],shared=false,seam?:Uint8Array,wrapped=false,opaque?:Opacity,housing?:string){
  const {position:p,normal:n,uv,color}=geometry.attributes
  const orig=new Uint32Array(geometry.index!.array)
  // Small fittings need just one conservative reduction for the whole-
  // station view. Weight normals more heavily to retain their highlights.
  // The turned profiles on the carts and cable trays are dense enough
  // for an intermediate level even with less than 2 mm of deviation.
  const rail=mat==='EVA handrail',hull=mat==='craft-hull'
  const small=!rail&&!fixture&&orig.length<21000
  const hardware=['ELC_Base','JEM_EF.Payload','STP-H9','exterior-soft','craft-hull'].includes(mat)
  // Keep the small exposed fittings on both Russian modules.
  const service=mat==='Node.MRM2'||mat==='Zvezda.SM'
  // The extra distant level is restricted to small hardware. Even
  // subpixel displacements can change long solar or radiator edges.
  // The small drum arms lose their through pins before the much
  // larger blanket boxes reach their most distant level.
  const glove=mat==='glove-soft'||mat==='glove-rubber'
  // The fingertip albedo also contributes to the simplifier's cost.
  // Keep the lighter Orlan pads within 1 mm when compressed on a rail.
  const socket=fixture?.worksite==='Kibo tool sockets'
  const tolerances=mat==='glove-soft'?[.00047,.0015]:mat==='glove-rubber'?[orlan?.00022:.00036,.0034]:
    // The small guide openings and the seams in the fitted blankets
    // stay in view from Kibo's windows. Reduce them before the long
    // truss and grapple steps become safe at this viewing distance.
    fixture?.worksite==='Kibo exchange units'?[.00068,.0014,.0027,.0059,.011,.022,.026]:
    socket?[.00061,.00112,.00194,.00313,.00488,.0092,.017,.031]:
    shared?[.00069,.0019,.0048,.0092,.017,.031,.057]:
    housing?.startsWith('Roll-out ')?[.004,.0082]:
    housing?[.004,.0082,.0135]:
    rail?[.0055,.009,.015,.025]:suit?[.00124,.0034]:fixture?[.0018,.0059,.011,.022,.026]:
    small?[.008]:service?[.006,.015]:hardware?[.0052,.011,.022,.033]:[.0052,.011,.022]

  // Flat plates have almost no positional error. A simplifier can still
  // replace a face normal with a rim normal, or spread the shade from
  // under a clamp across a whole platform. Fit both direction and light.
  const ao=geometry.attributes._visibility
  const paint=color&&!fixture&&!uv&&!ao
  const truss=mat==='Truss',deck=mat==='ELC_Base',film=mat==='MLI.Generic'
  // Along the wrapped jumpers the texture uses metres, but across the
  // wire it is a folded angular coordinate. Let the section simplify
  // once smaller than a pixel without dropping an entire lead.
  const lead=housing==='Roll-out jumpers'
  const direction=lead?.016:mat==='MLM'||mat.includes('Payload')?.044:small?.065:
    truss?.087:deck?.062:film?.06:
    service||hull?.045:mat.startsWith('exterior-')?.05:.003
  const texture=lead?.003:truss||deck?.105:paint?.12:small?.076:.046
  // Rails store the mount tag in slot 3 and visibility in slot 4.
  // Never collapse a shoe into a grip that can be replaced separately.
  const weights=rail?[.0012,.0012,.0012,1,.09]:socket?[.052,.052,.052,.03,.03,.084,.122]:
    shared?[.14,.14,.14,.042,.042,.15,.27]:
    fixture?[.049,.049,.049,.046,.046,.31,.23]:[direction,direction,direction,texture,texture]
  if(paint)weights.push(.24)
  if(hull)weights.push(.027)
  if(ao&&!rail)weights.push(service||film||truss||deck?.232:.147)
  const stride=weights.length
  const pos=new Float32Array(p.count*3),attrs=new Float32Array(p.count*stride)
  const roll=mat==='IROSA'
  const laminate=mat==='exterior-laminate'
  const fabric=mat==='glove-soft'?geometry.morphAttributes.position:undefined
  const lock=shared||roll||laminate||fabric?new Uint8Array(p.count):null
  let highest=-Infinity
  for(let j=0;j<p.count;j++){
    const i=j*stride
    v.fromBufferAttribute(p,j).multiplyScalar(scale).toArray(pos,3*j)
    v.fromBufferAttribute(n,j).toArray(attrs,i)
    if(rail)attrs[i+3]=geometry.attributes._mount.getX(j)
    else if(uv){attrs[i+3]=sx*uv.getX(j);attrs[i+4]=sy*uv.getY(j)}
    else if(color){attrs[i+3]=color.getX(j);attrs[i+4]=color.getZ(j)}
    // On spacecraft and arm hardware the baked light is already
    // multiplied into RGB. Give green the largest weight.
    if(paint)attrs[i+5]=color.getY(j)
    if(hull)attrs[i+6]=color.getW(j)
    if(ao)attrs[i+(rail?4:5)]=ao.getX(j)
    // An edge that is straight in the relaxed glove can bend sharply
    // when the thumb opposes the fingers. Leave the moving cloth intact.
    if(fabric&&lock&&fabric.some(delta=>v.fromBufferAttribute(delta,j).lengthSq()>0))lock[j]=1
    // Keep a triangular section on the tension springs. Dropping the
    // entire bank opens a 4 m slit between the clamp and the blanket.
    if(laminate&&lock&&uv.getX(j)>5.5&&uv.getX(j)<7.5&&Math.round(uv.getY(j)*6)%2===0)lock[j]=1
    // Keep every bend along the twelve straps at the tray end.
    if(roll&&lock&&uv.getX(j)>.62&&uv.getY(j)>.36&&uv.getY(j)<.5)lock[j]=1
    // The longest two struts reach the beam in the final ring of
    // each thermal cover. Keep four points around its circumference.
    if(roll&&lock&&uv.getX(j)>.734&&uv.getX(j)<.74&&uv.getY(j)>.76&&uv.getY(j)<.862&&
        Math.round((uv.getY(j)-.761)*160)%4===0)lock[j]=1
    if(fixture){
      // Worksite fittings carry albedo plus visibility in vertex alpha.
      attrs[i+(shared?5:6)]=.24*color.getX(j)+.67*color.getY(j)+.09*color.getZ(j)
      attrs[i+(shared?6:5)]=color.getW(j)
    }
    if(shared&&lock){
      highest=Math.max(highest,p.getZ(j)*scale)
      // Preserve the two ends of the thin black alignment bar. Its
      // thickness becomes subpixel long before its width does.
      if(color.getX(j)<.02&&Math.abs(pos[3*j+1])>.136&&n.getZ(j)>.95)lock[j]=1
    }
  }
  if(shared&&lock)for(let j=0;j<p.count;j++){
    const depth=highest-pos[3*j+2]
    if(socket?socketEdge(pos[3*j],pos[3*j+1],depth):depth<.0006)lock[j]=1
  }
  // The short grips on the beta assembly meet their stems end to
  // end. Preserve the contact before reducing bars and feet separately.
  if(rail&&seam)keepJoints(pos,orig,seam)
  if(roll&&lock){
    keepJoints(pos,orig,lock)
    // Lock the long edges of the split tubes and fabric bindings.
    // The cross ties span just over 20 cm along the local Y axis.
    const box=new Box3()
    for(let i=0;i<orig.length;i+=3){
      box.makeEmpty()
      for(let j=i;j<i+3;j++)box.expandByPoint(v.fromArray(pos,3*orig[j]))
      const {x,y,z}=box.getSize(v)
      if(x>.43||y>.18||z>.43)lock[orig[i]]=lock[orig[i+1]]=lock[orig[i+2]]=1
    }
  }
  if(hull&&seam){
    // 1 locks boundaries with separate draws. 2 asks the simplifier
    // to preserve paint/metal/rubber transitions while still allowing
    // both ends of an edge to collapse together within this draw.
    const weld=simplify.generatePositionRemap(pos,3)
    for(let j=0;j<p.count;j++){
      const other=weld[j]
      if(color.getW(j)!==color.getW(other)){
        seam[j]||=2
        seam[other]||=2
      }
    }
  }
  const light=ao?(i:number)=>ao.getX(i):fixture?(i:number)=>color.getW(i):undefined
  // Only rigid, double-sided hardware. Suit vertices that coincide in
  // the bind pose can follow different bones once a joint bends.
  const cut=opaque&&uv?{
    solid:(a:number,b:number,c:number)=>opaque(
      Math.min(uv.getX(a),uv.getX(b),uv.getX(c)),Math.min(uv.getY(a),uv.getY(b),uv.getY(c)),
      Math.max(uv.getX(a),uv.getX(b),uv.getX(c)),Math.max(uv.getY(a),uv.getY(b),uv.getY(c))),
    match:(a:number,b:number)=>uv.getX(a)===uv.getX(b)&&uv.getY(a)===uv.getY(b),
  }:undefined
  const filter=suit||mat==='exterior-glazing'?undefined:surfaces(pos,light,cut)
  const dense=rail||mat==='ELC_Base'
  const split=roll||!shared&&!suit&&orig.length>(fixture?23100:dense?67770:102000)
  // The station atlas is still sampled on the smaller levels. UVs on
  // the generated arrays and handrails carry different physical data.
  const guard=uv&&geometry.attributes._element&&!fixture&&!rail&&!roll?textureSeams(pos,attrs,stride,orig):undefined
  const groups=split?clusters(pos,orig,fixture,dense,roll&&lock?lock:undefined):[null]
  const parts:Section[]=[]
  for(const triangles of groups){
    const pieces=groups.length>1
    const high=pieces?new Uint32Array(triangles!.length*3):orig
    const box=new Box3(),runs:number[]=[]
    if(pieces){
      let i=0
      for(const t of triangles!){
        if(runs.length&&runs[runs.length-2]+runs[runs.length-1]===t)runs[runs.length-1]+=3
        else runs.push(t,3)
        for(let j=t;j<t+3;j++){
          high[i++]=orig[j]
          box.expandByPoint(v.fromBufferAttribute(p,orig[j]))
        }
      }
    }
    const profile=roll?rollout:wrapped&&mat==='craft-soft'?blanket:wrapped&&hull?fittings:
      mat==='Hinge stabilizers'?stabilizers:
      hull&&seam&&high.some(j=>seam[j]===1)?capsule:undefined
    const flags:SimplifierFlags[]=['Permissive','ErrorAbsolute','Sparse']
    if(profile&&profile!==stabilizers){
      flags.push('PreserveFolds')
      if(profile!==blanket)flags.push('RegularizeLight')
    }
    const reduce:Reduce=(source,tolerance,distant)=>{
      if(!source.length)return [source,0]
      const simplifyPart=(indices:Uint32Array,locks:Uint8Array|null,ceiling:number):[Uint32Array,number]=>{
        const target=shared?288:Math.max(3,Math.floor(indices.length/(distant?150:36))*3)
        return simplify.simplifyWithAttributes(indices,pos,3,attrs,stride,profile?.weights??weights,
          locks,Math.min(ceiling,target),tolerance,flags)
      }
      const constraints=lock??seam??null
      return guard?guard(source,constraints,simplifyPart):simplifyPart(source,constraints,source.length)
    }
    const levels:Section['levels']=[]
    let prior=high.length
    // Resist collapsing sharp folds or jumping between atlas islands.
    // Never prune a whole disconnected bracket, handle or strut.
    const rails=rail?railLevels(high,attrs,reduce):undefined
    // Stay below the 6.3 mm radius of the leads. At larger tolerances
    // the jackets break up, even across otherwise straight spans.
    const harness=fixture?.worksite==='Destiny rigid umbilical'&&high.some(i=>uv.getX(i)>.75)
    // Trim is packed by region. Use finer steps on sections made up
    // entirely of the straps and stitches on IGOAL elements 195 and 196.
    const unitTrim=fixture?.layer==='trim'&&high.every(i=>{
      const id=geometry.attributes._element.getX(i)-1
      return id===195||id===196
    })
    const bands=unitTrim?[.00093,.00188,.00285,.0059,.011,.022,.026]:
      harness?tolerances.filter(t=>t<.0063):profile?.steps??tolerances
    for(const [step,tolerance] of bands.entries()){
      const distant=shared?tolerance>=.0048:tolerance>.022
      const [reduced,error]=rails?rails(tolerance,distant):reduce(high,tolerance,distant)
      const idx=filter?filter(reduced,Math.min(.00045,tolerance*.1)):reduced
      // Keep useful intermediate steps, especially on the rails, but
      // do not ship a near-duplicate list for every small fitting.
      // The atlas cuts set a lower bound on the cost of a distant draw.
      // Keep that last step even for a saving of a fifth.
      const final=guard&&step===bands.length-1
      if(idx.length>=prior*(roll?.9:rail?.87:wrapped||final?.81:hull?.78:tolerance===.011?.79:.75)||idx.length===0)continue
      prior=idx.length
      const data=encoder.encodeIndexBuffer(new Uint8Array(idx.buffer,idx.byteOffset,idx.byteLength),idx.length,4)
      // Even a low-error bevel can change the appearance of a curved
      // surface. Wait until the entire fitting occupies very few pixels.
      // Reserve the fine glove reduction for the 2 mm depth map and
      // distant views. The helmet camera should see the full stitching.
      const minimum=glove?(step?.0034:.0012):profile?profile.minimum(tolerance):housing?1.31*tolerance:hull?Math.max(.0068,1.24*tolerance):
        shared?0:small?(hardware?.019:.031):distant?.038:0
      levels.push({count:idx.length,error:Math.max(minimum,Math.ceil(error*1e6)/1e6),offset:bytes,bytes:data.byteLength})
      chunks.push(Buffer.from(data))
      bytes+=data.byteLength
    }
    parts.push({runs,levels,bounds:pieces?[...box.min.toArray(),...box.max.toArray()]:[]})
  }
  return parts
}
const inputs=['station','worksites']
if(process.argv.includes('--stage-hardware'))inputs.push('hardware')
if(process.argv.includes('--stage-visitors'))inputs.push('visitors')
if(process.argv.includes('--stage-truss'))inputs.push('truss')
const staging=process.argv.includes('--stage')
// Flight gear for a Russian EVA loads with that suit alone.
const orlan=process.argv.includes('--orlan')
const files=orlan?['crew/orlan','orlan-glove']:
  ['station','worksites','visitors','hardware','cooling','pvr','service','cupola','crew/emu','eva-glove','truss']
for(const file of files){
  const suit=orlan||file==='crew/emu'||file==='eva-glove'
  const root=staging&&inputs.includes(file)?'.work/':'public/models/'
  const {scene}=await loader.parseAsync(new Uint8Array(await readFile(root+file+'.glb')).buffer,'')
  scene.updateMatrixWorld()
  const marks=file==='worksites'?stencilBounds(scene):[]
  const seen=new Set<BufferGeometry>()
  scene.traverse(o=>{
    if(!(o instanceof Mesh)||o.geometry.index!.count<(suit?21000:minIndices))return
    // The narrow lattice already changes to strokes in mastView.
    // The original and roll-out mechanisms share their levels across
    // all eight gimbals. Their small fittings are culled independently.
    const part=o.userData.part??o.parent?.userData.part
    if(file==='truss'&&!['Blanket base','Blanket lid','Roll-out drum','Roll-out beam','Roll-out jumpers'].includes(part))return
    if(file==='worksites'&&o.userData.layer==='lettering')return
    const mat=o.material.name
    if(['emu-visor','exterior-ceramic','Lettering_1'].includes(mat))return
    if(mat.endsWith(' blanket')||mat==='exterior-peeled'||mat==='Truss'&&o.name.includes('BETA_ROT'))return
    // One mesh is reused at every matching grapple or tool socket mount.
    const shared=o.userData.sourceElement!==undefined
    if(shared&&seen.has(o.geometry))return
    if(shared)seen.add(o.geometry)
    // The arm lettering and the capsule's windows, ports and markings
    // replace faces in the underlying skin. Hold both sides of each seam.
    const pair=['exterior-soft','exterior-print']
    const sleeve=file==='hardware'&&['Shoulder pitch','Elbow pitch'].includes(o.parent?.userData.part)&&pair.includes(mat)
    const jem=jemPorts.find(p=>o.userData.worksite===p.port||o.userData.worksite===p.lid)
    const seam=sleeve?materialSeam(o,pair):file==='visitors'?materialSeam(o):
      jem?jemSeams(o,jem):
      o.userData.worksite?.endsWith(' Strela')?craneRails(o):
      o.userData.worksite===worf.port||o.userData.worksite===worf.lid?labSeams(o):
      mat==='EVA handrail'&&o.name.includes('BETA_ROT')?new Uint8Array(o.geometry.attributes.position.count):
      part==='Blanket base'&&mat==='exterior-metal'?socketFaces(o):backing(o,marks)
    const ship=o.parent?.userData.craft
    const wrapped=ship==='soyuz'||ship?.startsWith('progress')
    // The standalone hand retains the long sleeve. The articulated
    // suit uses the same vertices with a different set of triangles.
    const sources=mat==='glove-soft'?[o.geometry,fittedCuff(o)]:[o.geometry]
    for(const source of sources){
      const key=meshKey(source)
      assert.ok(!manifest[key],'Duplicate source '+key)
      const parts=build(source,o.matrixWorld.getMaxScaleOnAxis(),suit,file==='worksites'?o.userData:undefined,mat,
        o.material.userData.uvScale,shared,seam,wrapped,masks.get(o.material.userData.index),file==='truss'?part:undefined)
      if(parts.length===1&&!parts[0].levels.length)continue
      manifest[key]=parts
      total+=parts.length
    }
  })
}
const header=Buffer.from(JSON.stringify(manifest))
const size=Buffer.alloc(4)
size.writeUInt32LE(header.byteLength)
const packed=deflateSync(Buffer.concat([size,header,...chunks]),{level:9})
await writeFile((staging?'.work/':'public/models/')+(orlan?'orlan-levels.bin':'exterior-levels.bin'),packed)
console.log({sources:Object.keys(manifest).length,total,bytes,header:header.byteLength,packed:packed.byteLength})
