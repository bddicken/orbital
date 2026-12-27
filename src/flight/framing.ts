import {MathUtils,Matrix4,Mesh,Vector3,type Object3D,type PerspectiveCamera} from 'three'

// Fit the actual silhouette, including open hatches, antennae and array
// tips. A sphere around the span leaves the fuselage unnecessarily small.
// Only run this on selection or resize, before the user takes control.
export function frameModel(model:Object3D,at:Vector3,offset:Vector3,camera:PerspectiveCamera){
  const half=Math.tan(camera.fov*Math.PI/360)/camera.zoom
  const sx=.864*half*camera.aspect,sy=.832*half
  const view=new Matrix4().lookAt(offset,new Vector3(),new Vector3(0,1,0)).setPosition(at).invert()
  const p=new Vector3(),local=new Matrix4()
  const span=(roll:number)=>({roll,s:Math.sin(roll),c:Math.cos(roll),left:Infinity,right:-Infinity,bottom:Infinity,top:-Infinity})
  // Rolling a wide array to follow the long dimension of a phone can
  // keep the camera several metres closer. Prefer the station upright.
  const options=(camera.aspect<.93?[0,45,-45,60,-60,90]:[0]).map(a=>span(a*Math.PI/180))
  model.traverse(part=>{
    if(!(part instanceof Mesh))return
    const position=part.geometry.attributes.position
    local.multiplyMatrices(view,part.matrixWorld)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(local)
      for(const frame of options){
        const x=frame.c*p.x+frame.s*p.y,y=frame.c*p.y-frame.s*p.x
        // At distance d the right boundary is x₀ + sx (d - z).
        // Store the extrema at zero distance and solve both intervals.
        frame.left=Math.min(frame.left,x-sx*p.z)
        frame.right=Math.max(frame.right,x+sx*p.z)
        frame.bottom=Math.min(frame.bottom,y-sy*p.z)
        frame.top=Math.max(frame.top,y+sy*p.z)
      }
    }
  })
  const range=(f:ReturnType<typeof span>)=>Math.max(offset.length(),
    (f.right-f.left)/(2*sx),(f.top-f.bottom)/(2*sy))
  const upright=options[0]
  let best=upright
  for(const frame of options)if(range(frame)<range(best)*.99)best=frame
  if(range(best)>.89*range(upright))best=upright
  const distance=range(best)
  // Keep the point of interest unless the near wing or the open nose
  // needs more space than the opposite side of the vehicle.
  const x=MathUtils.clamp(0,best.right-sx*distance,best.left+sx*distance)
  const y=MathUtils.clamp(0,best.top-sy*distance,best.bottom+sy*distance)
  const target=new Vector3(best.c*x-best.s*y,best.s*x+best.c*y,0).applyMatrix4(view.invert())
  return {target,distance,roll:best.roll}
}
