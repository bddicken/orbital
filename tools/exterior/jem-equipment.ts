// Bearing planes on the eight robot-replaceable units in IGOAL element
// 196. Their handholds stay in element 181 when the covers are replaced.
// Local +X crosses the sockets, +Y points away from their targets and
// +Z comes out of the top of the insulation.
import {Matrix4,Vector3} from 'three'

export const units=[
  [12.9568,-5.5766,-17.8533,0],[12.9568,-5.5766,-17.2868,0],
  [11.9616,-5.5764,-13.9442,0],[11.9616,-5.5764,-14.503,0],
  [11.9618,-5.5766,-15.056,2],[11.9618,-5.5766,-15.6158,2],
  [10.8709,-5.5766,-17.4421,1],[10.9581,-5.5766,-16.6152,2],
].map(([x,y,z,q])=>new Matrix4().makeRotationX(-Math.PI/2)
  .multiply(new Matrix4().makeRotationZ(q*Math.PI/2)).setPosition(x,y,z))
const local=units.map(pose=>pose.clone().invert())

// The handle on the transverse unit is off centre in both directions.
// Use the actual shaft ends for the rings sewn into each cover. Each
// standoff sits 3 mm inboard of its end, as in the runtime rail profile.
export function handleSeats(a:Vector3,b:Vector3){
  const axis=b.clone().sub(a)
  if(Math.abs(axis.length()-.235)>.003)return
  axis.normalize()
  for(const [i,frame] of local.entries()){
    const p=a.clone().applyMatrix4(frame)
    if(Math.abs(p.x)>.018||Math.abs(Math.abs(p.y)-.118)>.018||Math.abs(p.z-.077)>.003)continue
    const q=b.clone().applyMatrix4(frame)
    if(Math.abs(q.x)>.018||Math.abs(q.y+p.y)>.03||Math.abs(q.z-.077)>.003)continue
    axis.transformDirection(frame)
    const feet=[p.addScaledVector(axis,.003),q.addScaledVector(axis,-.003)]
    // fitSupports subtracts 3 mm for bedding. Sink each insulating
    // washer just below the reinforcement, leaving the flared shoe clear.
    return {unit:i,feet,depth:feet.map(f=>f.z+.0046),lift:0}
  }
}

// Position relative to the top of the socket, after GLB quantization.
// Keep the shoulders and the centre of each bridge while letting the
// remaining arc simplify. The base needs only a twelve-sided outline,
// the locating pin four points around its rim.
export function socketEdge(x:number,y:number,depth:number){
  if(depth<.0006){
    const sector=2*Math.PI/3
    const turns=(Math.atan2(y,x)+Math.PI/2)/sector
    const a=Math.abs(turns-Math.round(turns))*sector
    return a<.001||Math.abs(a-.156)<.003||a>.484
  }
  if(Math.abs(depth-.054)<.0003&&Math.hypot(x,y)>.0759){
    const turns=6*Math.atan2(y,x)/Math.PI
    return Math.abs(turns-Math.round(turns))<.002
  }
  return Math.abs(depth-.024)<.0003&&Math.min(Math.abs(x),Math.abs(y))<.0003&&Math.max(Math.abs(x),Math.abs(y))<.008
}
