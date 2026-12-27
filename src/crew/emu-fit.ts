import {Euler,Quaternion,Vector3} from 'three'
import type {Pilot} from '../flight/pilot'
import type {RailGrip} from '../flight/handrails'
import {wristToBar} from './gauntlet'

// All coordinates here are measured from the helmet eye, in the axes of
// the rigid upper torso. The legs and arms make their own finer adjustments.
const sections=[
  [0,-.646,.137,0,-.238,.129,.237,1],
  [0,-.336,-.067,0,-.54,-.126,.191,1],
  [-.16,-.005,.4,-.16,-.718,.4,.196,1],
  [.16,-.005,.4,.16,-.718,.4,.196,1],
  [.293,-.273,.111,.341,-.477,.038,.141,.72],
  [-.293,-.273,.111,-.341,-.477,.038,.141,.72],
  [-.222,-.267,.106,.222,-.267,.106,.149,.63],
  [-.183,-.723,.166,-.184,-1.031,.013,.144,.39],
  [.183,-.723,.166,.184,-1.031,-.023,.144,.39],
  [0,-1.019,.064,0,-1.424,.11,.148,.16],
] as const

// Favor pitching away from hardware, then using roll. With the feet
// free, banking the whole suit can keep a shoulder close to the rail.
const choices=[
  [0,0,0],[-.151,0,0],[.146,0,0],[0,.174,0],[0,-.174,0],
  [0,0,.204],[0,0,-.204],[-.32,0,0],[.318,0,0],
  [.051,.34,0],[.051,-.34,0],[-.149,.237,.239],[-.149,-.237,-.239],
  [-.081,0,.438],[-.081,0,-.438],[.237,.237,0],[.237,-.237,0],
  [-.178,.422,0],[-.178,-.422,0],[-.506,0,0],[.5,0,0],
  [.358,.418,0],[.358,-.418,0],[-.363,0,.469],[-.363,0,-.469],
  [.163,0,.664],[.163,0,-.664],[0,.603,0],[0,-.603,0],
  [-.775,0,0],[.774,0,0],[-.205,0,.829],[-.205,0,-.829],
  [-.33,.539,.547],[-.33,-.539,-.547],[.428,.421,.544],[.428,-.421,-.544],
  [.483,.638,0],[.483,-.638,0],[.608,.427,.22],[.608,-.427,-.22],
  [.576,-.039,.893],[.576,.039,-.893],[0,.79,0],[0,-.79,0],
  [-.024,0,1.147],[-.024,0,-1.147],[-.991,0,0],[.971,0,0],
  [.122,0,1.476],[.122,0,-1.476],[.067,0,1.757],[.067,0,-1.757],
  [-.338,.287,1.18],[-.338,-.287,-1.18],[.418,.302,1.04],[.418,-.302,-1.04],
  [.175,-.382,1.227],[.175,.382,-1.227],[.547,0,1.524],[.547,0,-1.524],
].map(([x,y,z])=>({rotation:new Quaternion().setFromEuler(new Euler(x,y,z,'ZXY')),
  cost:.091*(x*x+y*y*1.13+z*z*.78)}))
const pointA=new Vector3(),pointB=new Vector3(),offset=new Vector3(),palm=new Vector3()
const candidate=new Quaternion(),best=new Quaternion()
const projected=wristToBar.length()

// Rolling the gauntlet on a bar traces a circle about its axis. Distance
// from the shoulder to that circle is the shortest possible arm extension.
function stretch(eye:Vector3,pose:Quaternion,grip:RailGrip){
  let excess=0
  for(let s=-1;s<=1;s+=2){
    if(!grip.twoHands&&grip.side!==s)continue
    grip.hand(s,palm)
    offset.set(s*.264,-.279,.111).applyQuaternion(pose).add(eye).sub(palm)
    const axis=grip.handAxis(s),along=offset.dot(axis)
    const normal=offset.addScaledVector(axis,-along).length()-projected
    excess=Math.max(excess,Math.sqrt(along*along+normal*normal)-.654)
  }
  return excess
}

export class SuitFit {
  private pose=new Quaternion()
  private eye=new Vector3()
  private grip?:RailGrip
  private axis=new Vector3()
  private desired=new Quaternion()
  private correction=new Quaternion()
  private until=0

  place(pilot:Pilot,target:Quaternion,facing:Quaternion,t:number,first:boolean){
    const {position:eye,grip,hull}=pilot
    const follow=!first&&this.grip===grip&&t<this.until+.091&&this.eye.distanceToSquared(eye)<.132**2
      &&facing.angleTo(this.desired)<.228
    if(follow&&this.until>t&&this.eye.distanceToSquared(eye)<.041**2
        &&(grip?this.axis.distanceToSquared(grip.axis)<.011**2:facing.angleTo(this.desired)<.074)){
      if(grip)target.copy(this.pose)
      else target.multiplyQuaternions(facing,this.correction)
      return
    }
    // On a catch or release, try the existing posture as well. A narrow
    // bar can produce a very different local tangent from the panel behind
    // it. Prefer a small change that still leaves the rail within reach.
    const transition=!first&&this.grip!==grip&&this.eye.distanceToSquared(eye)<.137**2
    let cost=Infinity
    const test=(penalty:number)=>{
      let score=penalty
      if(follow)score+=.148*this.pose.angleTo(candidate)**2
      if(transition)score+=.162*this.pose.angleTo(candidate)**2
      score+=.072*facing.angleTo(candidate)**2
      if(score>=cost)return
      if(grip){
        score+=stretch(eye,candidate,grip)*149
        if(score>=cost)return
      }
      for(const [ax,ay,az,bx,by,bz,r,weight] of sections){
        pointA.set(ax,ay,az).applyQuaternion(candidate).add(eye)
        pointB.set(bx,by,bz).applyQuaternion(candidate).add(eye)
        if(hull.obstruction(pointA,pointB,r)){
          score+=weight
          if(score>=cost)return
        }
      }
      best.copy(candidate)
      cost=score
    }
    if(follow||transition){
      if(grip)candidate.copy(this.pose)
      else candidate.multiplyQuaternions(facing,this.correction)
      test(.074*candidate.angleTo(facing)**2)
    }
    // Start with the tangent-plane solution. Near handrails the closest
    // surface can be a very thin pole. If its plane rejects all useful
    // postures, search around the requested attitude as well.
    for(let i=0;i<2;i++){
      if(i&&(cost<.158||facing.angleTo(target)<.077))break
      for(const correction of choices){
        if(cost<.001)break
        if(correction.cost>=cost)continue
        candidate.multiplyQuaternions(i?facing:target,correction.rotation)
        test(correction.cost+i*.004)
      }
    }
    this.grip=grip
    this.until=t+(grip?.414:.105)
    this.eye.copy(eye)
    if(grip)this.axis.copy(grip.axis)
    this.desired.copy(facing)
    this.correction.copy(facing).invert().multiply(best)
    this.pose.copy(best)
    target.copy(best)
  }
}
