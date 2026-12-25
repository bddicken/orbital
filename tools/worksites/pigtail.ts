import {CatmullRomCurve3,TubeGeometry,Matrix4,type Vector3} from 'three'
import {type Fixture,V,X,Z,steel,seal,champagne} from './machine'
import type {Port} from './receptacles'

// The original samples are spaced much closer at tight elbows. Sampling
// this curve at uniform arc lengths would put the entire bend in one span.
class CableRun extends CatmullRomCurve3 {
  override getPointAt(u:number,out?:Vector3){return this.getPoint(u,out)}
  override getTangentAt(u:number,out?:Vector3){return this.getTangent(u,out)}
}

// Preserve the surveyed routes all the way to their opposite terminations.
// Only move the first bend enough to leave the new backshell along its
// axis. The short WETA jumpers splice back into the longer trunk.
export function pigtail(b:Fixture,p:Port,h:number){
  if(!p.lead)throw Error('Missing cable on '+p.id+'/'+p.i)
  const {points,radius:r}=p.lead
  const n=V(p.axis),seat=V(p.point)
  const path=points.map(V)
  if(seat.distanceToSquared(path[0])>seat.distanceToSquared(path[path.length-1]))path.reverse()
  const length=r*2.72
  const start=seat.clone().addScaledVector(n,h+length-.004)
  // The original top of each post is at a different height. Skip
  // buried sections, and turn the line smoothly at the cable gland.
  const i=path.findIndex(q=>q.clone().sub(start).dot(n)>r*2.52)
  if(i<0)throw Error('Cable too short for backshell')
  const curve=new CableRun([start,start.clone().addScaledVector(n,1.16*r),...path.slice(i)])
  const count=2*(curve.points.length-1)
  const tube=new TubeGeometry(curve,count,r,12,false)
  b.piece(tube,new Matrix4(),p.id===307&&p.i!==86?0x918d83:0xdad8d0,'soft')
  b.face(seat.addScaledVector(n,h).toArray(),n,p.id===317?Z:X,()=>{
    b.turn([0,0,0],[[r*1.85,-.002],[r*2,.001],[r*2,.004],[r*1.46,length*.82],[r*1.24,length],[0,length]],
      0x545456,16,'rubber')
    b.detail(()=>{
      for(const y of [.32,.61])b.disc([0,0,length*y],r*(2.34-.94*y),.0018,seal,'rubber',16)
      b.disc([0,0,.002],r*2.24,.002,steel,'metal',16)
    })
  })
  b.detail(()=>{
    const bands=p.id!==307?[.042,.214,.408,.628,.794,.968]:p.i===86?[.119,.216,.338,.597,.779,.939]:[.55]
    const frame=curve.computeFrenetFrames(count,false)
    for(const u of bands){
      const at=curve.getPointAt(u),t=curve.getTangentAt(u)
      b.face(at.toArray(),t,frame.normals[Math.round(count*u)],()=>{
        const w=Math.min(r*.85,.0042)
        b.turn([0,0,0],[[r*.78,-w],[r+.00077,-w],[r+.00077,w],[r*.8,w]],champagne,12,'braid')
      })
    }
  })
}
