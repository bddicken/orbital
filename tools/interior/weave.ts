import {Vector3,type BufferGeometry} from 'three'

// Measure along the centre lines of the curved mesh, in metres.
// Straight-line corner distances underestimate slack in a loaded bag.
export function stitching(mesh:BufferGeometry,columns:number,rows:number){
  const points=mesh.getAttribute('position')
  if(points.count!==(columns+1)*(rows+1))throw Error('Sewn sheet topology mismatch')
  const previous=new Vector3(),current=new Vector3()
  function seam(first:number,stride:number,count:number){
    let length=0
    previous.fromBufferAttribute(points,first)
    for(let i=1;i<=count;i++){
      current.fromBufferAttribute(points,first+i*stride)
      length+=current.distanceTo(previous)
      previous.copy(current)
    }
    return length
  }
  mesh.userData.sewn=[seam(Math.floor(rows/2)*(columns+1),1,columns),
    seam(Math.floor(columns/2),columns+1,rows)]
}
