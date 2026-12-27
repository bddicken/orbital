import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Group,Matrix4} from 'three'
import {modules} from '../../src/station/layout'
import {blanketPivot,blanketTravel,cutDepth,hatchStops,PressureHatch,questOrigin} from '../../src/station/quest'
import {Build,type Batch} from '../interior/mesh'
import {cabin} from '../interior/racks'
import {pressureAssembly,inboardHatch} from '../interior/crewlock'
import {surface,transparent} from '../interior/light-input'

// The exterior and cabin share a depth buffer only during transfer.
// Trace both together here, including the occlusion by the moving leaf.
// No prebuilt room file or extra scene lights are needed during flight.
export function lockLight(barrel:Build,cover:Build){
  const room=modules.crewlock,fixed=new Build(),plug=new Build(true)
  cabin(fixed,room)
  inboardHatch(plug,room)
  const prefix='.work/hatch',stream=fs.openSync(prefix+'.bin','w'),rgb=fs.openSync(prefix+'.rgb','w')
  const offsets=new Map<Batch,number>()
  let total=0
  function write(b:Build,receiver=false){
    const first=total
    for(const batch of b.allBatches()){
      const {finish,positions,normals,indices,colors}=batch
      if(transparent(finish))continue
      if(receiver)offsets.set(batch,total)
      surface(stream,rgb,finish,positions,normals,indices,colors)
      total+=positions.length/3
    }
    return {first,end:total}
  }
  const bore=write(barrel,true),blanket=write(cover,true)
  write(fixed)
  write(plug)
  const hatch=new PressureHatch(),parts:{first:number;end:number;node:Group}[]=[]
  pressureAssembly(room,(b,_,motion)=>{
    const node=new Group()
    hatch.mount(node,motion)
    parts.push({...write(b),node})
  })
  fs.closeSync(stream)
  fs.closeSync(rgb)
  const {x,y,z}=blanketPivot
  const poses=hatchStops.map(t=>{
    hatch.set(1,Math.min(t,1))
    hatch.door.updateMatrixWorld(true)
    const swing=new Matrix4().makeTranslation(x,y,z)
      .multiply(new Matrix4().makeRotationX(-blanketTravel*Math.max(0,t-1)))
      .multiply(new Matrix4().makeTranslation(-x,-y,-z)).premultiply(room.inverse)
    return [{...bore,matrix:room.inverse.toArray()},{...blanket,matrix:swing.toArray()},
      ...parts.map(({first,end,node})=>({first,end,matrix:node.matrixWorld.toArray()}))]
  })
  fs.writeFileSync(prefix+'.json',JSON.stringify({lamps:fixed.lamps,poses,origin:questOrigin.toArray(),cutDepth}))
  execFileSync(process.env.PYTHON||'.work/venv/bin/python',['tools/interior/quest_light.py',prefix],{stdio:'inherit'})
  const field=new Uint8Array(fs.readFileSync(prefix+'.light'))
  if(field.length!==4*blanket.end)throw Error('Incomplete Quest lamp field')
  return (batch:Batch)=>{
    const i=offsets.get(batch)
    if(i===undefined)return
    const data=field.subarray(4*i,4*(i+batch.positions.length/3))
    if(data.some(v=>v>0))return data
  }
}
