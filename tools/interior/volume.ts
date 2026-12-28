import fs from 'node:fs'
import {Box3,MathUtils,Vector3} from 'three'
import {casa,tunnelDistance,tunnelOwner,type Room} from '../../src/station/layout'

// A station-wide lattice keeps the sampling phase fixed as a person
// passes through a hatch, even if the next room has a different up axis.
const pitch=.2
export function volumeGrid(folder:string,room:Room,displays:number,panes:number){
  const r=room.id==='harmony'?2.04:Math.max(room.radius,1.4)
  const bounds=new Box3(new Vector3(-r,-r,-room.length/2),new Vector3(r,r,room.length/2))
  if(room.id==='columbus')bounds.max.y=casa.back
  bounds.applyMatrix4(room.transform)
  for(const {connection:h} of room.openings){
    bounds.expandByPoint(h.a).expandByPoint(h.b)
  }
  bounds.expandByScalar(.31)
  const lo=bounds.min.divideScalar(pitch).floor(),hi=bounds.max.divideScalar(pitch).ceil()
  const p=new Vector3(),sample=new Vector3(),offset=new Vector3()
  const entries:number[]=[]
  for(let z=lo.z;z<=hi.z;z++)for(let y=lo.y;y<=hi.y;y++)for(let x=lo.x;x<=hi.x;x++){
    p.set(x,y,z).multiplyScalar(pitch)
    let gain=room.distance(p)<.115?1:0
    sample.copy(p)
    for(const {connection:h,normal,center} of room.openings){
      const t=offset.subVectors(p,center).dot(normal)
      if(t<-.22||t>h.length+.22)continue
      const axial=Math.max(0,-t,t-h.length)
      if(tunnelDistance(p,h,-.122)>Math.max(.122+axial,0))continue
      // Feather the overlap onto the two faces. A room without the
      // tunnel mesh contributes radiance from its side of the seal.
      const owns=tunnelOwner(h)===room
      const a=owns?h.length*.28-.19:-.19,b=owns?h.length+.19:h.length*.72+.19
      gain=1-MathUtils.smoothstep(t,a,b)
      const limit=owns?h.length-.016:-.016
      if(t>limit){
        sample.addScaledVector(normal,limit-t)
        // PMA-1 changes height on the way to Zarya. Keep the same
        // transverse offset from its centreline at the far seal.
        const slide=offset.subVectors(h.b,h.a).addScaledVector(h.direction,-h.length)
        const sign=h.from===room?1:-1
        const distance=MathUtils.clamp(t,0,h.length)-MathUtils.clamp(limit,0,h.length)
        sample.addScaledVector(slide,-sign*distance/h.length)
      }
      break
    }
    if(gain<.001)continue
    const q=sample.applyMatrix4(room.inverse)
    entries.push(x,y,z,q.x,q.y,q.z,gain)
  }
  const grid={pitch,world:room.transform.toArray(),displays,panes,entries}
  fs.writeFileSync(folder+room.id+'.grid',JSON.stringify(grid))
}
