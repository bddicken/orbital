// Convert the NASA/JSC IGOAL assembly to metres. Flatten static parts into material
// batches, but keep one transform for each of the 8 BGA and 2 SARJ hinges.
import { NodeIO, Accessor } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP, KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { compactPrimitive, joinPrimitives, meshopt, prune, dedup, transformPrimitive, weldPrimitive } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import draco3d from 'draco3dgltf'
import sharp from 'sharp'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {separateRails} from './handrails.mjs'
import {components} from './islands.mjs'
import {cleanSurfaces} from './surface-indices.ts'
import {drumWrap} from './rollout.mjs'
import {rolloutFrames,solarWings} from './solar-wings.mjs'
import {packStationUVs} from './station-texcoords.mjs'
import {textureSeams} from './texture-seams.ts'
import {cablePath,keepCables} from './worksites/loom.mjs'
import {grappleLayout} from './worksites/grapple-mounts.mjs'
import {PayloadMaps} from './exterior/payload-maps.mjs'
import {poisk} from './exterior/printing/poisk.mjs'
import {fitPlacards} from './worksites/placards.mjs'
import {measurePorts,portLayout} from './worksites/ports.mjs'
import {removeRebuiltParts} from './worksites/replace.mjs'
import {separateLayers} from './station-layers.mjs'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
})
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])
const doc=await io.read('.work/raw/igoal-git.glb')
const root=doc.getRoot()
for(const ext of root.listExtensionsUsed()) if(ext instanceof KHRDracoMeshCompression)ext.dispose()
const scene=root.listScenes()[0]
const assembly=scene.listChildren()[0]
// Nominal LVLH. +X forward, +Y zenith, +Z starboard. Source units are inches.
assembly.setScale([.0254,-.0254,-.0254])
const payloads=new PayloadMaps()
const parts=new Map()
const pivot=new Map()
const candidates=[],cartRails=[]
const rawMeshes=root.listMeshes()
const rawNodes=root.listNodes()
if(rawNodes.length!==588||rawNodes[534].getName()!=='USLab_Details_Antennas')
  throw Error('Station part identifiers need to be checked against this IGOAL revision')
// Keep the independently posed joints, including the two optical axes
// at the ends of the pressurised module. The replacements in worksites
// use these same frames for the visible geometry, picking and collision.
const kiboFrames={
  176:'JEM_EF_Details_AftTilt',177:'JEM_EF_Details_AftPan',
  179:'JEM_EF_Details_ForwardTilt',180:'JEM_EF_Details_ForwardPan',
  197:'SFA_WR',198:'SFA_WY',199:'SFA_WP',200:'SFA_EP',201:'SFA_SP',202:'SFA_SR',
  210:'JEM_PM_Details_Camera_Aft_Tilt',211:'JEM_PM_Details_Camera_Aft_Pan',
  212:'JEM_PM_Details_Camera_Fwd_Tilt',213:'JEM_PM_Details_Camera_Fwd_Pan',
  221:'JEM_ELP_PAN',222:'JEM_ELP_TILT',225:'JEM_WR_CAM_PAN',227:'JEM_WR_CAM_TILT',
  230:'JEM_WR_ROT',231:'JEM_WRY',233:'JEM_WRP',235:'JEM_ELP',237:'JEM_SHP',239:'JEM_SHY',
}
const poses={}
for(const [id,name] of Object.entries(kiboFrames)){
  const node=rawNodes[id]
  if(!node.getMesh()||node.getName()!==name)throw Error('Unexpected Kibo assembly '+id)
  poses[id]=node.getWorldMatrix()
}
fs.writeFileSync('.work/kibo-poses.json',JSON.stringify(poses))
for (const [nodeId,node] of rawNodes.entries()){
  if (!node.getMesh())continue
  if(nodeId in kiboFrames)continue
  // The seven lids move independently of the crew volume. Their
  // frames and closed poses are generated in exterior/cupola.ts.
  if(nodeId>=21&&nodeId<=27){
    if(node.getName()!=='Cupola_Shutter'+(nodeId-20))throw Error('Unexpected shutter node')
    continue
  }
  let joint=node
  while(joint!==assembly&&!/ALPHA_ROT|BETA_ROT|TRRJ_GAMMA_ROT|^Cupola$|^SSRMS_Base$/.test(joint.getName()))joint=joint.getParentNode()
  // Regenerate both LEEs, the booms and all seven articulating links
  // from the IGOAL joint frames in build-exterior. Keep Dextre in place.
  if(joint.getName()==='SSRMS_Base')continue
  const group=joint===assembly?'habitat':joint.getName()
  if(!parts.has(group)) {
    parts.set(group,new Map())
    pivot.set(group,joint.getWorldTranslation())
  }
  const batches=parts.get(group)
  for (const p of node.getMesh().listPrimitives()) {
    for (const attr of p.listSemantics()) if(!['POSITION','NORMAL','TEXCOORD_0'].includes(attr)) p.setAttribute(attr,null)
    compactPrimitive(p)
    transformPrimitive(p,node.getWorldMatrix())
    fitPlacards(p,nodeId)
    measurePorts(p,nodeId)
    if(nodeId===544&&p.getMaterial()?.getName()==='ELC_Base'){
      const pos=p.getAttribute('POSITION').getArray()
      const wires=[...components(p)].slice(0,4).map(c=>cablePath(c.vertices,pos,true))
      if(wires.some((w,i)=>w?.points.length!==[33,30,29,33][i]))throw Error('Unexpected lab harness')
      fs.writeFileSync('.work/lab-harness.json',JSON.stringify(wires))
    }
    if(nodeId===545&&p.getMaterial()?.getName()==='MLI.Generic'){
      const line=[...components(p)][12]
      const run=cablePath(line.vertices,p.getAttribute('POSITION').getArray())
      if(run?.points.length!==131)throw Error('Unexpected Destiny line')
      fs.writeFileSync('.work/destiny-line.json',JSON.stringify(run))
    }
    if(removeRebuiltParts(p,nodeId))continue
    payloads.measure(p,group)

    // Tuck the long aft blanket edges against P1/S1 at the corner
    // beams. In the source the blanket passes over the handrails.
    // Leaving that bulge under the grips would put the handles in
    // the sweep of the rotating radiators. Keep the central cutouts
    // and inner edge of both narrow returns in their original planes.
    if((nodeId===506||nodeId===528)&&p.getMaterial()?.getName()==='MLI.Generic'){
      const xyz=p.getAttribute('POSITION').getArray()
      let sections=0
      for(const {lo,hi,vertices} of components(p)){
        if(hi[2]-lo[2]<13||lo[0]>-.16||hi[0]>.10)continue
        sections++
        for(const i of new Set(vertices)){
          if(xyz[3*i]<-.125&&Math.abs(xyz[3*i+1])>2)xyz[3*i]+=.052
        }
      }
      if(sections!==3)throw Error('Unexpected truss blanket at '+nodeId)
    }
    // The stock crew lock is a sealed low-resolution drum. Retain its
    // fittings and rail groups but replace the shell with an open bore,
    // separate blankets and a moving D-shaped cover.
    if(p.getMaterial()?.getName()==='Airlock'){
      const positions=p.getAttribute('POSITION').getArray()
      const index=p.getIndices()
      const idx=index.getArray(),keep=[]
      // The inside wall of the long tray beside Quest protrudes into
      // the crew volume in the low-detail assembly. Recess its back plate
      // between the pressure shell and the debris shield, keeping its cap.
      const tray=i=>Math.abs(positions[3*i+1]+4.85)>.55&&
        Math.abs(positions[3*i+1]+4.85)<.586&&positions[3*i+2]>4.93&&positions[3*i+2]<7.185&&
        (Math.abs(positions[3*i]+3.634)<.008||Math.abs(positions[3*i]+3.43)<.008)
      const plate=new Set()
      for(let i=0;i<positions.length/3;i++)if(tray(i)){
        plate.add(i)
        if(positions[3*i]<-3.6)positions[3*i]+=.058
      }
      const drum=i=>!plate.has(i)&&positions[3*i+2]>4.75&&Math.abs(positions[3*i]+4.45)<1.121&&
        Math.abs(positions[3*i+1]+4.85)<1.128
      for(let j=0;j<idx.length;j+=3){
        if(drum(idx[j])&&drum(idx[j+1])&&drum(idx[j+2]))continue
        keep.push(idx[j],idx[j+1],idx[j+2])
      }
      console.log('Replaced', (idx.length-keep.length)/3,'crew lock faces')
      p.setIndices(index.clone().setArray(new Uint32Array(keep)))
      compactPrimitive(p)
    }
    if (/^[PS]1_Radiator$/.test(node.getName()) && p.getMaterial()?.getName()==='Truss'){
      // Keep the complete beam, rotary joint and launch boxes. Each
      // radiator's single slab and two zigzag strips are replaced by
      // hinged panels with separate manifolds and linkages.
      const faces=[]
      let panels=0
      for(const piece of components(p)){
        if(piece.lo[0]<-6)panels++
        else for(const index of piece.vertices)faces.push(index)
      }
      // The tenth piece on S1 is the detached portion of the face
      // sheet on panel 7 of the inboard radiator.
      if(panels!==(nodeId===517?10:9))throw Error('Unexpected radiator part count on '+nodeId+': '+panels)
      p.setIndices(p.getIndices().clone().setArray(new Uint32Array(faces)))
      compactPrimitive(p)
    }
    if(group.endsWith('TRRJ_GAMMA_ROT')){
      // Leave clearance at the beam tips. In the source assembly, four
      // coarse corner/blanket caps sweep inside P3, S3 and an antenna at
      // some gamma angles. Ease the last 56 cm inward by at most 5 cm.
      const [_,cy,cz]=pivot.get(group)
      const v=p.getAttribute('POSITION').getArray()
      for(let i=0;i<v.length;i+=3){
        if(v[i]<=-1.31)continue
        const y=v[i+1]-cy,z=v[i+2]-cz,r=Math.hypot(y,z)
        if(r<=5)continue
        const inset=.05*Math.min(1,(r-5)/.56,(v[i]+1.31)/.32)
        v[i+1]-=y*inset/r
        v[i+2]-=z*inset/r
      }
    }
    // Retain the launch structure and all original PVR handrails.
    // The panels, hinge plates and scissor mechanisms are replaced
    // together. Their original primitives vary across truss segments.
    const pieces={361:50,362:38,390:52,394:35,477:50,478:35,495:85}
    if(nodeId in pieces&&p.getMaterial()?.getName()==='Truss'){
      const faces=[]
      let removed=0
      for(const piece of components(p)){
        const {lo,hi}=piece
        if(lo[1]<-3.2&&hi[1]<-2.15&&lo[0]>-.56&&hi[0]<.56)removed++
        else for(const index of piece.vertices)faces.push(index)
      }
      if(removed!==pieces[nodeId])throw Error('Unexpected PVR count for '+nodeId+': '+removed)
      p.setIndices(p.getIndices().clone().setArray(new Uint32Array(faces)))
      compactPrimitive(p)
    }
    // Preserve the actual EVA rails, their feet, the CBM assembly and
    // throat below the observation deck. Replace its opaque windows
    // and their common outer casting with the new optical assembly.
    // The nadir CBM face on Node 3 is a texture on a closed end cap.
    // Open just the circular fan, so a sightline in through window 7
    // reaches the recessed collar and racks in Tranquility.
    if(nodeId===319&&p.getMaterial()?.getName()==='Node 2_3'){
      const pos=p.getAttribute('POSITION').getArray(),idx=p.getIndices().getArray()
      const fan=i=>Math.abs(pos[3*i+1]+6.7262)<.001&&Math.hypot(pos[3*i]+4.45,pos[3*i+2]+6.65)<.896
      const keep=[]
      for(let i=0;i<idx.length;i+=3){
        if(!fan(idx[i])||!fan(idx[i+1])||!fan(idx[i+2]))keep.push(idx[i],idx[i+1],idx[i+2])
      }
      if(idx.length-keep.length!==180)throw Error('Unexpected Tranquility nadir cap')
      p.setIndices(p.getIndices().clone().setArray(new Uint32Array(keep)))
      compactPrimitive(p)
    }
    if(nodeId===28&&p.getMaterial()?.getName()==='Node.Cupola'){
      const faces=[]
      let shell=0
      for(const {lo,hi,vertices} of components(p)){
        if(hi[0]-lo[0]>2.32&&lo[1]<-8.19)shell+=vertices.length/3
        else for(const index of vertices)faces.push(index)
      }
      if(shell!==1031)throw Error('Unexpected Cupola shell geometry '+shell)
      p.setIndices(p.getIndices().clone().setArray(new Uint32Array(faces)))
      compactPrimitive(p)
    }
    // The service module, laboratory and FGB wings are rebuilt in their
    // own joint frames. Keep the drive housings on the pressure shells.
    const nameRS=p.getMaterial()?.getName()
    if(nodeId===571&&nameRS==='MLM'){
      if(p.getIndices().getCount()!==384)throw Error('Unexpected FGB panel count')
      continue
    }
    if(nodeId===571&&nameRS==='Zarya'||nodeId===586&&nameRS==='Zvezda.SM'||nodeId===251&&nameRS==='MLM'){
      const faces=[]
      let removed=0
      for(const {lo,hi,vertices} of components(p)){
        const wing=nodeId===571
          ?lo[0]>-16.75&&hi[0]<-12.9&&(lo[2]>1.645||hi[2]<-1.645)
          :(lo[2]>1.5&&hi[2]>2.32||hi[2]<-1.5&&lo[2]<-2.32)&&(nodeId===586||hi[1]<-12.9)
        if(wing)removed++
        else for(const index of vertices)faces.push(index)
      }
      const expected={571:28,586:24,251:40}
      if(removed!==expected[nodeId])throw Error('Unexpected RS wing count for '+nodeId+': '+removed)
      p.setIndices(p.getIndices().clone().setArray(new Uint32Array(faces)))
      compactPrimitive(p)
    }
    // Preserve node identity through batching and vertex reordering. A
    // ray hit can then recover the exact component without an extra draw
    // call per instrument. Zero is reserved for procedural additions.
    p.setAttribute('_ELEMENT',doc.createAccessor().setBuffer(root.listBuffers()[0])
      .setType(Accessor.Type.SCALAR).setArray(new Uint16Array(p.getAttribute('POSITION').getCount()).fill(nodeId+1)))
    const mat=p.getMaterial()
    const name=node.getName()
    const detailed=/handrail|handhold|^(Airlock_Details|Columbus_Details)$/i.test(name)
    if(detailed&&p.getIndices().getCount()>=24)candidates.push({prim:p,group,node:name})
    // These two nodes group the handrails with the rest of the cart.
    // Append their eight verified spans to keep existing indices stable.
    if(nodeId===273||nodeId===275)cartRails.push({prim:p,group,node:name})
    const worksite=nodeId>=273&&nodeId<=276||nodeId>=511&&nodeId<=515||
      [538,541,545,553,557].includes(nodeId)
    const key=(detailed?'Fine/':worksite?'Worksite/':'')+(mat?.getName()??'default')+'/'+p.listSemantics().sort().join('.')
    if (!batches.has(key)) batches.set(key,[])
    batches.get(key).push(p)
  }
}
fs.writeFileSync('.work/grapple-mounts.json',JSON.stringify(grappleLayout()))
fs.writeFileSync('.work/node-ports.json',JSON.stringify(portLayout()))
const kitRails=rolloutFrames(parts,pivot)
const {spans,mounts}=separateRails(doc,parts,[...candidates,...cartRails,...kitRails])
const attachments=solarWings(doc,parts,pivot)
const prepared=[]
for(const [name,groups] of parts){
  const mesh=doc.createMesh(name)
  scene.addChild(doc.createNode(name).setMesh(mesh).setExtras({
    joint:name,pivot:pivot.get(name),spans:spans[name]||[],mounts:mounts[name],lid:attachments.get(name)?.lid,
    rollout:attachments.get(name)?.frame,
  }))
  for (const [key,list] of groups){
    const used=list.filter(p=>p.getIndices().getCount()>0)
    if(!used.length)continue
    let p=joinPrimitives(used,{skipValidation:true})
    weldPrimitive(p)
    const mat=p.getMaterial()?.getName()??''
    const big=p.getIndices().getCount()>32000
    // The mast is a lattice of very long, narrow members. Pruning even
    // small faces breaks the longerons into disconnected fragments.
    const mast=name.includes('BETA_ROT')&&mat==='Truss'
    if(big&&key!=='Grips'&&!mast){
      const fine=key.startsWith('Fine/')||key.startsWith('Worksite/')||mat==='IROSA'
      const idx=new Uint32Array(p.getIndices().getArray())
      const pos=p.getAttribute('POSITION').getArray()
      const uv=p.getAttribute('TEXCOORD_0')?.getArray()
      const norm=p.getAttribute('NORMAL').getArray()
      const attrs=new Float32Array(5*pos.length/3)
      for(let i=0;i<pos.length/3;i++){
        for(let j=0;j<3;j++)attrs[i*5+j]=norm[i*3+j]
        if(uv){attrs[i*5+3]=uv[i*2];attrs[i*5+4]=uv[i*2+1]}
      }
      const ratio=fine?.581:/ELC_Base|Truss/.test(mat)?.33:.53
      // Keep the full silhouette of disconnected fittings. Centimetre
      // errors collapse struts into spikes and punch holes in equipment
      // covers. Coarser, distance-dependent reductions are baked separately.
      const tolerance=fine?.00175:/Truss|ELC_Base/.test(mat)?.0052:.0065
      const reduce=(src,locks,target)=>MeshoptSimplifier.simplifyWithAttributes(src,pos,3,attrs,5,
        [.006,.006,.006,.07,.07],locks,Math.min(target,3*Math.floor(src.length*ratio/3)),
        tolerance,['Permissive','ErrorAbsolute'])
      const cables=keepCables(p)
      // Generic insulation is resurfaced in local metres after packing.
      const [small]=uv&&mat!=='MLI.Generic'
        ?textureSeams(pos,attrs,5,idx)(idx,cables,reduce):reduce(idx,cables,idx.length)
      console.log(name,mat,idx.length/3,'->',small.length/3)
      p.getIndices().setArray(small)
      compactPrimitive(p)
    }
    if(mat==='IROSA'){
      // Retain the spring edges and the folds that attach the tension
      // straps to the film, buried by a general 6.5 mm simplification.
      p=joinPrimitives([p,attachments.get(name).rollout],{skipValidation:true})
      weldPrimitive(p)
    }
    mesh.addPrimitive(p)
    prepared.push(p)
  }
  // Lifting one part can bring it level with a third.
  for(let round=0;round<3&&separateLayers(mesh.listPrimitives());round++);
}
for (const n of rawNodes)n.dispose()
for (const m of rawMeshes)m.dispose()
for(const mat of root.listMaterials()){
  if(mat.getName()==='EVA handrail'||mat.getName().endsWith(' blanket'))continue
  if(mat.getAlphaMode()==='BLEND')mat.setAlphaMode('MASK').setAlphaCutoff(.4)
  // The imported blue channels on hardware would otherwise make it look chrome.
  mat.setMetallicFactor(mat.getMetallicFactor() * .58)
  mat.setRoughnessFactor(.78)
  mat.setNormalScale(Math.min(1,mat.getNormalScale()))
  // Don't spend 200 MiB of video memory on 1k roughness masks for individual experiments.
  if (!/ELC_Base|Truss|USLab|Cupola|Zvezda|MLM|Zarya|PMA|Node |^MLI\./.test(mat.getName())){
    mat.setMetallicRoughnessTexture(null).setMetallicFactor(.13)
    if (!/Airlock|PMM|Columbus$|JEM_P[M|S]|BEAM/.test(mat.getName())) mat.setNormalTexture(null)
  }
}
await doc.transform(prune({keepAttributes:true}),dedup())
console.log('Triangles',prepared.reduce((a,p)=>a+p.getIndices().getCount()/3,0),'vertices',prepared.reduce((a,p)=>a+p.getAttribute('POSITION').getCount(),0))
const normals=new Set(root.listMaterials().map(m=>m.getNormalTexture()))
const roughness=new Set(root.listMaterials().map(m=>m.getMetallicRoughnessTexture()))
const previews=await payloads.build(root.listMaterials(),process.argv.includes('--stage'))
for(const tex of root.listTextures()){
  const detail=/ELC_Base|Truss|IROSA|Cupola|USLab|MLM|Zarya|Zvezda|JEM_PM|Node[12]/.test(tex.getName())
  // Preserve the original colour pixels on the pressurised modules.
  // Smooth metallic/roughness masks need less space than their markings.
  const limit=roughness.has(tex)?256:normals.has(tex)?(detail?768:512):previews.get(tex)??2048
  const image=tex.getImage()
  const src=sharp(tex.getName()==='MRM2_Diffuse'?await poisk(image):
    tex.getName()==='IROSA_Diffuse'?await drumWrap(image):image)
  const {width,height}=await src.metadata()
  const result=await src.resize({width:limit,height:limit,fit:'inside',withoutEnlargement:true})
    .webp({quality:roughness.has(tex)?80:normals.has(tex)?88:94,effort:4,smartSubsample:true}).toBuffer()
  tex.setImage(result).setMimeType('image/webp')
}
doc.createExtension(EXTTextureWebP).setRequired(true)
if(!process.argv.includes('--no-ao')){
  const aoInput=fs.openSync('.work/scene.bin','w')
  for(const p of prepared){
    const n=p.getAttribute('POSITION').getCount(),i=p.getIndices().getCount()
    for(const a of [new Int32Array([n,i]),p.getAttribute('POSITION').getArray(),p.getAttribute('NORMAL').getArray(),new Uint32Array(p.getIndices().getArray())]){
      fs.writeSync(aoInput,a)
    }
  }
  fs.closeSync(aoInput)
  if(!process.argv.includes('--reuse-ao'))execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/bake-ao.py'],{stdio:'inherit'})
  const ao=fs.readFileSync('.work/scene.ao')
  let offset=0
  for(const p of prepared){
    const n=p.getAttribute('POSITION').getCount()
    // Visibility is scalar. Triplicating it as RGB costs several MB
    // and makes a diffuse contact term look like paint in strong sunlight.
    const visibility=new Uint8Array(ao.buffer,ao.byteOffset+offset,n)
    p.setAttribute('_VISIBILITY',doc.createAccessor().setBuffer(root.listBuffers()[0])
      .setType(Accessor.Type.SCALAR).setNormalized(true).setArray(visibility))
    offset+=n
  }
  if(offset!==ao.length)throw Error('Incorrect AO buffer length')
}
await doc.transform(meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}))
// The source film contains degenerate gradients and UVs up to 909,865
// repeats away. Its blanket finish is sampled in local metres instead.
for(const p of prepared)if(p.getMaterial()?.getName()==='MLI.Generic'){
  p.getMaterial().setNormalTexture(null)
  p.setAttribute('TEXCOORD_0',null)
}
await doc.transform(prune({keepAttributes:true}))
packStationUVs(doc)
await cleanSurfaces(doc)
await io.write('.work/station.glb',doc)
if(!process.argv.includes('--stage'))fs.copyFileSync('.work/station.glb','public/models/station.glb')
