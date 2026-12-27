import {rollout as solarHardware} from './rollout.mjs'
import {Accessor} from '@gltf-transform/core'
import {compactPrimitive} from '@gltf-transform/functions'

import {components} from './islands.mjs'
import {accordion} from './accordion.mjs'
import {repairColumns,stabilize} from './array-repair.ts'

const {sign,cos,sin}=Math

// The NASA assembly has the first six IROSAs. For the October and
// November 2026 additions, use a kit on the same side of the truss with
// the same boom direction. Carry the hardware into the receiving BGA
// frame (including its small Y offset), then rebuild the membranes.
export function rolloutFrames(parts,pivots){
  for(const [original,newJoint] of [
    ['PORT_BETA_ROT_4B','PORT_BETA_ROT_2A'],
    ['STBD_BETA_ROT_1A','STBD_BETA_ROT_3B'],
  ]){
    const target=parts.get(newJoint)
    const shift=pivots.get(newJoint).map((p,i)=>p-pivots.get(original)[i])
    for(const [key,primitives] of parts.get(original)){
      if(!key.startsWith('IROSA/'))continue
      if(target.has(key))throw Error('An updated source model already contains '+newJoint)
      const copies=primitives.map(p=>{
        const q=p.clone()
        for(const name of p.listSemantics()){
          const a=p.getAttribute(name)
          const array=a.getArray().slice()
          if(name==='POSITION')for(let i=0;i<array.length;i++)array[i]+=shift[i%3]
          q.setAttribute(name,a.clone().setArray(array))
        }
        const index=p.getIndices()
        return q.setIndices(index.clone().setArray(index.getArray().slice()))
      })
      target.set(key,copies)
    }
  }
  // Do this before rail extraction so the last two wings carry the
  // same moving grips and support profiles as their donor assemblies.
  const rails=[]
  for(const [group,batches] of parts)for(const [key,primitives] of batches){
    if(!key.startsWith('IROSA/'))continue
    for(const prim of primitives)rails.push({group,node:'IROSA',prim})
  }
  return rails
}

// Replace both skirts, the folded-box mechanisms and the slotted
// outriggers with their deployed counterparts. The two barrel skins
// in the source coincide. Keep the separate rail and drive assemblies.
function motorCover(lo,hi,insulated){
  const x=(lo[0]+hi[0])*.5,y=Math.abs(lo[1]+hi[1])*.5,z=(lo[2]+hi[2])*.5
  if(y>.48||z>-.48)return false
  if(insulated)return x>.5&&x<.66&&z<-.7
  const dx=hi[0]-lo[0],dz=hi[2]-lo[2]
  // The two flat cable ends and the original boxes are on all eight
  // wings. Only some include the internal cleats or the last elbow.
  return x>-.176&&x<-.149&&y>.12&&dx<.006&&z<-.65||
    x>.245&&x<.318&&y>.14&&y<.23&&dz>.29&&dz<.35||
    x>.84&&x<.89&&y>.2&&y<.26&&dz>.29&&dz<.35||
    x>.36&&x<.45&&y>.27&&y<.35&&z<-.7&&dx>.13&&dx<.16
}

function removeBase(batches,joint,pivot){
  let box=0,barrel=0,cover=0,gimbal=0
  for(const [key,list] of batches){
    if(!key.startsWith('Truss/')&&!key.startsWith('MLI.Generic/'))continue
    for(const p of list){
      const keep=[]
      for(const {lo,hi,vertices} of components(p,pivot)){
        // Replace the mounting platform and both electronics housings.
        // Keep the bearing, shaft and the two measured handrail groups.
        const x=(lo[0]+hi[0])*.5
        if(x> -1.16&&x< -1.09&&lo[0]> -1.3&&hi[0]< -.931&&Math.abs(lo[1]+hi[1])<1.64)gimbal++
        else if(lo[0]>-.96&&hi[0]<1.27&&hi[1]-lo[1]>1.15&&hi[2]-lo[2]>1.13)barrel++
        else if(lo[0]>.85&&hi[0]<1.7&&Math.abs(lo[1]+hi[1])>1.64)box++
        else if(motorCover(lo,hi,key.startsWith('MLI.')))cover++
        else for(const i of vertices)keep.push(i)
      }
      if(keep.length!==p.getIndices().getCount()){
        p.setIndices(p.getIndices().clone().setArray(new Uint32Array(keep)))
        compactPrimitive(p)
      }
    }
  }
  // The upper lug on 3A is a separate piece. The two release pins
  // are present in only five of the source assemblies.
  const sparse=/(4A|2B|3B)$/.test(joint)
  if(gimbal!==(sparse?7:joint.endsWith('3A')?10:9))
    throw Error('Unexpected gimbal housing on '+joint+': '+gimbal+' parts')
  // 4A carries three additional faces of the same latches.
  if(box!==(joint.endsWith('4A')?122:119)||barrel!==7||cover!==(sparse?4:8))
    throw Error('Unexpected blanket base on '+joint+': '+box+' parts, '+barrel+' skins, '+cover+' cover parts')
}

function strip(p,pivot,rolled,panels,hardware,tabs,lid){
  let lattice=0
  const keep=[]
  let changed=false
  // The mounting kit is a separate source node. Identify it by the
  // full-width support beam, including on the two donor assemblies.
  const pieces=[...components(p,pivot)]
  const kit=rolled&&pieces.some(({lo,hi,vertices})=>vertices.length===399*3&&hi[1]-lo[1]>1.55&&hi[1]-lo[1]<1.58)
  for(const piece of pieces){
    const {lo,hi,vertices}=piece
    const span=hi[0]-lo[0],width=hi[1]-lo[1],height=hi[2]-lo[2]
    const cloth=rolled?span>18&&span<18.8&&width>2&&width<2.45:
      span>31&&height<.035&&width>4&&width<4.8
    // Everything between the deployment housing and the tip plate
    // inside this bore belongs to the old support mast. The folding
    // truss replaces those spars, including the fragments at its ends.
    const mast=!rolled&&lo[0]>.88&&hi[0]<33.68&&hi[0]>1.4&&
      lo[1]>-.52&&hi[1]<.52&&lo[2]>-.651&&hi[2]<.36
    if(!rolled&&lo[0]>33.52){
      // The lid of the blanket box travels with the tip of the mast.
      // Keep the independent handrail assemblies. Replace the faceted
      // cap, wedges, solid beams, stiffeners and crossbar as a unit.
      changed=true
      // The 1A miscellaneous fittings (node 466) also include a second
      // copy of the two centre saddles and four bars, offset by 2 cm.
      // The selectable rails come from the separate handrail node.
      if(p.getAttribute('_ELEMENT').getScalar(vertices[0])===467&&
          Math.abs(Math.abs((hi[1]+lo[1])*.5)-3.39)<.15&&width<.31)continue
      if(hi[0]>33.93||height>1.31||width>5.03)throw Error('Unexpected mast tip hardware')
      lid.push(piece)
    }else if(mast){
      changed=true
      lattice+=vertices.length/3
    }else if(!rolled&&span>.21&&span<.25&&width>.04&&width<.055&&height<.015&&
      Math.abs(lo[1])>5.4&&Math.abs(hi[1])>5.4){
      changed=true
      tabs.push(piece)
    }else if(rolled&&hardware.replace(p,piece,keep,kit)){
      changed=true
    }else if(cloth){
      changed=true
      panels.push(piece)
    }else for(const i of vertices)keep.push(i)
  }
  if(lattice&&(lattice<3700||lattice>4400))throw Error('Unexpected mast topology: '+lattice)
  if(changed){
    p.setIndices(p.getIndices().clone().setArray(new Uint32Array(keep)))
    compactPrimitive(p)
  }
}

function lidPosition(lid){
  const beams=lid.filter(({lo,hi})=>hi[1]-lo[1]>5&&hi[0]-lo[0]>.21)
  if(beams.length!==2||lid.length<9||lid.length>10)throw Error('Unexpected blanket box geometry')
  // Keep the slight cant in each 34 m deployment. Measure at the
  // outer surface of the paired beams, midway between the handrails.
  const center=d=>beams.reduce((a,b)=>a+(b.lo[d]+b.hi[d])*.25,0)
  return [Math.round((center(0)+.110)*1000),Math.round(center(1)*1000)]
}

const rollColumns=3*4
function flexible(pivot,sheet,id){
  const {lo,hi}=sheet
  const rows=32,columns=rollColumns
  const along=sign(pivot[0]),sunward=-sign(pivot[2])
  const points=[],normals=[],uv=[],faces=[]
  const tilt=Math.atan2(hi[2]-lo[2]-.003,hi[0]-lo[0])
  const midZ=(hi[2]+lo[2])*.5
  const seed=(11*id*.2171%1)*6
  const width=hi[1]-lo[1],step=(hi[0]-lo[0])/(rows*cos(tilt))
  // Leave the two clamped ends flat. The long wave carries the
  // normal of the backing, including its change along the boom.
  const backing=(i,v)=>sin(Math.PI*i/rows)*(-.011+(.009*cos(.21*i+seed)-.011)*sin(v*Math.PI)
    +.0018*sin(i*1.57+v*7+seed))
  for(let i=0;i<=rows;i++){
    const u=i/rows
    // Four chords per column. The shader resolves the continuous
    // transverse slope and the bends of the individual cover slides.
    const curl=(.1+.019*sin(i*.502+seed))*Math.min(i,rows-i,1)
    for(let j=0;j<=columns;j++){
      const v=j/columns,t=j%4/4
      const h=backing(i,v)+curl*width/6*t*(1-t)
      const x=lo[0]+(hi[0]-lo[0])*u-h*sin(tilt)
      const y=lo[1]+width*v
      const z=midZ+(u-.5)*(hi[0]-lo[0])*Math.tan(tilt)+h*cos(tilt)
      points.push(pivot[0]+along*x,pivot[1]+y,pivot[2]+sunward*z)
      const a=(backing(i+.5,v)-backing(i-.5,v))/step
      const b=(backing(i,v+.005)-backing(i,v-.005))/(.01*width)
      const n=Math.hypot(1,a,b)
      normals.push(-along*(sin(tilt)+a*cos(tilt))/n,-b/n,sunward*(cos(tilt)-a*sin(tilt))/n)
      uv.push(u,v)
      if(i&&j){
        const d=points.length/3-1,c=d-1,b=d-columns-1,a=b-1
        if(sunward===along)faces.push(a,c,b, b,c,d)
        else faces.push(a,b,c, b,d,c)
      }
    }
  }
  sheet.points=points
  return {points,normals,uv,faces}
}

// One double-sided membrane replaces the coincident faces of the
// source model. Small folds on both sides share the same silhouette.
function mesh(doc,material,{points,normals,uv,faces}){
  const buffer=doc.getRoot().listBuffers()[0]
  const attr=(type,array)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
  return doc.createPrimitive().setMaterial(material)
    .setIndices(attr(Accessor.Type.SCALAR,new Uint32Array(faces)))
    .setAttribute('POSITION',attr(Accessor.Type.VEC3,new Float32Array(points)))
    .setAttribute('NORMAL',attr(Accessor.Type.VEC3,new Float32Array(normals)))
    .setAttribute('TEXCOORD_0',attr(Accessor.Type.VEC2,new Float32Array(uv)))
}

export function solarWings(doc,parts,pivots){
  const original=doc.createMaterial('Silicon blanket').setDoubleSided(true)
    .setBaseColorFactor([.028,.036,.079,1]).setRoughnessFactor(.47).setMetallicFactor(.17)
  const rollout=doc.createMaterial('Roll-out blanket').setDoubleSided(true)
    .setBaseColorFactor([.018,.024,.05,1]).setRoughnessFactor(.39).setMetallicFactor(.18)
  const attachments=new Map()
  let count=0,repairs=0
  for(const [joint,batches] of parts){
    if(!joint.includes('BETA_ROT'))continue
    const pivot=pivots.get(joint),hardware=solarHardware(doc,pivot)
    const wing=(Number(joint.at(-2))-1)*2+Number(joint.endsWith('B'))
    const lid=[]
    removeBase(batches,joint,pivot)
    count++
    for(const [match,mat,rolled] of [['Truss/',original,false],['IROSA/',rollout,true]]){
      const panels=[],tabs=[]
      for(const [key,list] of batches){
        if(!key.startsWith(match))continue
        for(const p of list)strip(p,pivot,rolled,panels,hardware,tabs,lid)
      }
      if(panels.length!==2)throw Error('Unexpected blanket count at '+joint+' '+match+' '+panels.length)
      batches.set(mat.getName(),panels.map(sheet=>{
        // Give each of the 32 sheets a permanent coating pattern. The
        // compressed positions are relative to a moving assembly, and
        // the same material is shared by every wing of a type.
        const id=4*wing+2*Number(rolled)+Number(sheet.lo[1]>0)
        const membrane=surface=>{
          const count=surface.points.length/3
          return mesh(doc,mat,surface).setAttribute('_SHEET',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
            .setType(Accessor.Type.SCALAR).setArray(new Uint8Array(count).fill(id)))
        }
        if(rolled)return membrane(flexible(pivot,sheet,id))
        const repair=joint==='PORT_BETA_ROT_4B'&&sheet.hi[1]<0
        const surface=accordion(sheet,pivot,tabs,lidPosition(lid),repair?repairColumns:undefined)
        if(repair){
          const {positions:points,normals,uv,indices:faces,colors}=stabilize(surface)
          const straps=doc.createMaterial('Hinge stabilizers').setDoubleSided(true).setMetallicFactor(.31)
          const clips=mesh(doc,straps,{points,normals,uv,faces})
          const color=doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
            .setType(Accessor.Type.VEC3).setArray(new Float32Array(colors))
          clips.setAttribute('COLOR_0',color).setAttribute('TEXCOORD_0',null)
          batches.set(straps.getName(),[clips])
          repairs++
        }
        return membrane(surface)
      }))
      if(rolled){
        const end=lidPosition(lid)
        attachments.set(joint,{rollout:hardware.build(panels,rollColumns,end),frame:hardware.layout(),lid:end})
      }
    }
  }
  if(count!==8||repairs!==1)throw Error('Expected eight articulated wings with one repaired blanket')
  console.log('Fitted',count,'pairs of original and roll-out blankets')
  return attachments
}
