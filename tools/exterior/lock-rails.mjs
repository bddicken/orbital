// Axial handrails on the replacement crew lock. The IGOAL assembly gives
// their azimuths and spans but its sealed drum has a different radius.
// Both the station and the separate hardware file use these bearing planes.
export const bearing=.914
export const lockRails=[
  // x, y and the two axial ends in mm relative to questOrigin.
  [3,950,-145,353],
  [-738,579,-232,440],
  [-717,-604,-232,440],
  [686,-683,825,1060],
  [686,683,825,1060],
  [-680,683,825,1060],
  [-680,-683,825,1060],
].map(([x,y,a,b])=>({angle:Math.atan2(x,-y),start:a/1000,end:b/1000,eye:x===3}))

// The four inboard eye brackets run up the short neck between the
// flange and the hatch bay. Their rail centres are also in millimetres.
export const collarRails=[[3,-950],[3,950],[-725,-611],[-725,611]].map(([x,y])=>
  ({angle:Math.atan2(x,-y),start:-1.364,end:-.866,eye:true}))

export function lockSeats(r){
  if(Math.abs(r.axis.z)<.999)return
  const x=r.mid.x+4.45,y=r.mid.y+4.85,z=r.mid.z-6.406
  const radius=Math.hypot(x,y)
  if(radius<.93||radius>.98)return
  for(const rail of z<-.662?collarRails:lockRails){
    if(Math.abs(z-(rail.start+rail.end)/2)>.002)continue
    if(Math.abs(x/radius-Math.sin(rail.angle))>.002||Math.abs(y/radius+Math.cos(rail.angle))>.002)continue
    // Through-eye shoes have a fixed height. Pedestal bases are flared
    // to the specified depth by fitSupports, as for the blanket wells.
    const height=rail.eye?.059:.074
    const lift=bearing+height-radius
    return {lift,depth:[radius-bearing+.003,radius-bearing+.003]}
  }
}
