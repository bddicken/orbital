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
function completeManifest(parts,pivots){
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
}

function strip(p,pivot,rolled,panels,hardware,tabs,lid){
  let lattice=0
  const keep=[]
  let changed=false
  for(const piece of components(p,pivot)){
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
    }else if(rolled&&hardware.replace(p,piece)){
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

function flexible(pivot,sheet){
  const {lo,hi}=sheet
  const rows=32,columns=6
  const along=sign(pivot[0]),sunward=-sign(pivot[2])
  const points=[],normals=[],uv=[],faces=[]
  const tilt=Math.atan2(hi[2]-lo[2]-.003,hi[0]-lo[0])
  const midZ=(hi[2]+lo[2])*.5
  const seed=lo[1]*34+lo[0]*152
  const normal=[-along*sin(tilt),0,sunward*cos(tilt)]
  for(let i=0;i<=rows;i++){
    const u=i/rows
    for(let j=0;j<=columns;j++){
      const v=j/columns
      const slack=sin(Math.PI*u)*(.008+.014*sin(v*Math.PI))
      const bulge=.019*sin(v*Math.PI)*cos(i*.23)
      const ripple=.0021*sin(i*3.38+seed+v)
      const z=midZ+(u-.5)*(hi[0]-lo[0])*Math.tan(tilt)-slack+bulge+ripple
      const x=lo[0]+(hi[0]-lo[0])*u
      const y=lo[1]+(hi[1]-lo[1])*v
      points.push(pivot[0]+along*x,pivot[1]+y,pivot[2]+sunward*z)
      normals.push(...normal)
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
  completeManifest(parts,pivots)
  const original=doc.createMaterial('Silicon blanket').setDoubleSided(true)
    .setBaseColorFactor([.028,.036,.079,1]).setRoughnessFactor(.47).setMetallicFactor(.17)
  const rollout=doc.createMaterial('Roll-out blanket').setDoubleSided(true)
    .setBaseColorFactor([.018,.024,.05,1]).setRoughnessFactor(.39).setMetallicFactor(.18)
  const attachments=new Map()
  let count=0,repairs=0
  for(const [joint,batches] of parts){
    if(!joint.includes('BETA_ROT'))continue
    const pivot=pivots.get(joint),hardware=solarHardware(doc,pivot)
    const lid=[]
    count++
    for(const [match,mat,rolled] of [['Truss/',original,false],['IROSA/',rollout,true]]){
      const panels=[],tabs=[]
      for(const [key,list] of batches){
        if(!key.startsWith(match))continue
        for(const p of list)strip(p,pivot,rolled,panels,hardware,tabs,lid)
      }
      if(panels.length!==2)throw Error('Unexpected blanket count at '+joint+' '+match+' '+panels.length)
      batches.set(mat.getName(),panels.map(sheet=>{
        if(rolled)return mesh(doc,mat,flexible(pivot,sheet))
        const repair=joint==='PORT_BETA_ROT_4B'&&sheet.hi[1]<0
        const surface=accordion(sheet,pivot,tabs,repair?repairColumns:undefined)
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
        return mesh(doc,mat,surface)
      }))
      if(rolled)attachments.set(joint,{rollout:hardware.build(panels,6),lid:lidPosition(lid)})
    }
  }
  if(count!==8||repairs!==1)throw Error('Expected eight articulated wings with one repaired blanket')
  console.log('Fitted',count,'pairs of original and roll-out blankets')
  return attachments
}
