// Metres in the local frame of one face of a deployed FAST mast.
// Both the physical mesh and the distant strokes use these centre lines.
export const bay=40.5*.0254,faceHalf=15.2*.0254
export const bays=32,hingesPerBlock=4
// Coordinates in metres along a nominal deployment. The station model
// gives each wing its own small offset and angle relative to this frame.
export const lidReach=33.894,tensionEdge=1.78,guideOutlet=1.32
export const repairCenter=15.827
export const battenBow=.04445,battenHalf=.00476
export const wireRadius=.00118
export const tapered=(i:number)=>i<20||i===bays-1

export function diagonal(x:number,end:number,side:number){
  const x0=x+(end===1?bay:0)-end*.014,x1=x+bay*.5+end*.015
  const y=side*(faceHalf-.011),z=faceHalf+.012+side*.002
  return {x0,x1,y,z}
}
