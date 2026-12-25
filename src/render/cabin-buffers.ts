import {Mesh,type BufferGeometry,type Object3D} from 'three'

// An upload can wait through a turn or a graphics change. Its original
// rack or fitting may leave the scene before the driver sees the batch.
// A context reset also fires "dispose", but those geometries stay live.
const retired=new WeakSet<BufferGeometry>()
export function retireGeometry(geometry:BufferGeometry){
  retired.add(geometry)
  geometry.dispose()
}
export const retiredGeometry=(geometry:BufferGeometry)=>retired.has(geometry)

// WebKit can retain the backing stores of many unloaded rooms before
// collecting their small JS wrappers. Return large owned buffers now.
// Older engines can collect them normally.
export function releaseBuffer(buffer:ArrayBufferLike){
  if(buffer.byteLength<16384||!(buffer instanceof ArrayBuffer))return
  if('transfer' in buffer&&typeof buffer.transfer==='function'){
    try{buffer.transfer(0)}catch{/* An engine-owned buffer cannot be detached. */}
  }
}

export function geometryBuffers(root:Object3D){
  const buffers=new Set<ArrayBufferLike>()
  root.traverse(o=>{
    if(!(o instanceof Mesh))return
    const g=o.geometry
    if(g.index)buffers.add(g.index.array.buffer)
    for(const key in g.attributes)buffers.add(g.attributes[key].array.buffer)
  })
  return buffers
}

export function releaseBuffers(buffers:Set<ArrayBufferLike>,retained?:Object3D){
  // Meshopt can pack indices for a door and the fixed racks together.
  if(retained)for(const buffer of geometryBuffers(retained))buffers.delete(buffer)
  for(const buffer of buffers)releaseBuffer(buffer)
}
