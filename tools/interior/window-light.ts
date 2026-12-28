import fs from 'node:fs'
import type {Document,Primitive} from '@gltf-transform/core'
import type {RoomId} from '../../src/station/layout'
import {portFocus,portSampling,receivesSun,windowsOf} from '../../src/station/window-layout'

export function portLayout(id:RoomId){
  const focus=portFocus[id]
  if(!focus)return
  const panes=windowsOf(id).map(({center,outward,up,bottom,round})=>{
    if(!round)throw Error('Expected a round pressure pane in '+id)
    return {center:center.toArray(),outward:outward.toArray(),up:up.toArray(),radius:bottom/2}
  })
  if(!panes.length||panes.length>2||panes.some(p=>p.radius!==panes[0].radius))
    throw Error('Expected one pane or a matched pair in '+id)
  return {focus,...portSampling,panes}
}

// Divide a circular or tapered aperture into short rectangular lights.
// Their combined radiant intensity is the projected area of the opening
// for unit radiance. The solved field is scaled by the view of Earth at
// runtime. Do not mix this light into the switchable ceiling fixtures.
export function daylight(id:RoomId){
  return windowsOf(id).map(pane=>{
    const {outward,up,center,bottom,top,height,round}=pane
    const right=outward.clone().cross(up)
    const rows=round?10:7
    const boxes=[]
    for(let i=0;i<rows;i++){
      const v=(i+.5)/rows
      const w=round?bottom*Math.sqrt(1-(2*v-1)**2):bottom+(top-bottom)*v
      const count=Math.ceil(w/.105)
      for(let k=0;k<count;k++){
        const at=center.clone().addScaledVector(up,height*(v-.5))
          .addScaledVector(right,w*((k+.5)/count-.5))
        boxes.push({at:at.toArray(),u:right.clone().multiplyScalar(.5*w/count).toArray(),
          v:up.clone().multiplyScalar(.5*height/rows).toArray(),power:w/count*height/rows,rgb:[1,1,1]})
      }
    }
    const area=round?Math.PI*(bottom/2)**2:.5*height*(bottom+top)
    const total=boxes.reduce((n,b)=>n+b.power,0)
    for(const box of boxes)box.power*=area/total
    return boxes
  })
}

export function lightBores(id:RoomId){
  if(!receivesSun(id))return []
  return windowsOf(id).map(p=>({...p,
    center:p.center.toArray(),up:p.up.toArray(),outward:p.outward.toArray()}))
}

export function transmitted(folder:string,id:RoomId,n:number,output:string){
  const neighbor=id==='tranquility'
  const channels=windowsOf(neighbor?'cupola':id).length
  if(!channels)return
  const data=fs.readFileSync(folder+id+'.sky')
  if(!neighbor)fs.copyFileSync(folder+id+'.return.webp',output+'light/'+id+'-return.webp')
  if(data.byteLength!==n*channels)throw Error('Window light field size mismatch '+id)
  const reflected=receivesSun(id)?fs.readFileSync(folder+id+'.reflected'):undefined
  if(reflected){
    if(reflected.length!==3*n)throw Error('Sunlight field size mismatch '+id)
    fs.copyFileSync(folder+id+'.reflected.webp',output+'light/'+id+'-bounce.webp')
  }
  return (doc:Document,p:Primitive,offset:number,count:number)=>{
    if(reflected){
      const field=new Uint8Array(reflected.subarray(offset*3,(offset+count)*3))
      p.setAttribute('_BOUNCE',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
        .setType('VEC3').setArray(field).setNormalized(true))
    }
    const put=(from:number,cols:number)=>{
      const values=new Uint8Array(cols*count)
      if(channels===cols)values.set(data.subarray(offset*cols,(offset+count)*cols))
      else for(let i=0;i<count;i++){
        const k=(offset+i)*channels+from
        for(let j=0;j<cols;j++)values[i*cols+j]=data[k+j]
      }
      p.setAttribute(from?'_SKY_1':'_SKY',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
        .setType(cols===1?'SCALAR':cols===2?'VEC2':cols===3?'VEC3':'VEC4').setArray(values).setNormalized(true))
    }
    put(0,Math.min(4,channels))
    if(channels>4)put(4,channels-4)
  }
}

export function screenTransfer(folder:string,id:RoomId,n:number){
  const data=fs.readFileSync(folder+id+'.screens')
  if(data.length!==4*n)throw Error('Screen light field size mismatch '+id)
  return (doc:Document,p:Primitive,start:number,count:number)=>{
    const bytes=data.subarray(4*start,4*(start+count))
    if(!bytes.some(x=>x!==0))return
    p.setAttribute('_SCREENS',doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0])
      .setType('VEC4').setArray(new Uint8Array(bytes)).setNormalized(true))
  }
}
