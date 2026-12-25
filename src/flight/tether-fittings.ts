import {Group,Matrix4,Vector3} from 'three'
import type {Tether} from './tether'

const along=new Vector3(),start=new Vector3(),toward=new Vector3(),axle=new Vector3()
const x=new Vector3(),z=new Vector3(),m=new Matrix4()
const down=new Vector3(0,-1,0),back=new Vector3(0,0,1)
const hookLength=.168,waistLength=.096,reelLength=.19

function align(o:Group,base:Vector3,y:Vector3,reference:Vector3){
  x.crossVectors(y,reference)
  if(x.lengthSq()<.013)x.crossVectors(y,Math.abs(y.y)<.73?down:back)
  x.normalize()
  z.crossVectors(x,y).normalize()
  o.position.copy(base)
  o.quaternion.setFromRotationMatrix(m.makeBasis(x,y,z))
}

// Find a point on the flexible span at the end of each rigid fitting.
// Use straight-line distances so the mesh ends meet the swaged sockets
// even on a fairly tight curve. The full path stays intact for physics.
function socket(points:Vector3[],index:number,step:number,d:number,out:Vector3){
  const base=points[index]
  let i=index
  while(i+step>0&&i+step<points.length-1&&points[i+step].distanceToSquared(base)<d*d)i+=step
  along.subVectors(points[i],base)
  start.subVectors(points[i+step],points[i])
  const a=start.lengthSq(),b=along.dot(start),c=along.lengthSq()-d*d
  const u=a<1e-12?0:Math.min(1,(Math.sqrt(Math.max(0,b*b-a*c))-b)/a)
  out.copy(points[i]).addScaledVector(start,u)
  return i
}

export class TetherFittings {
  readonly object=new Group()
  private bracket=new Group()
  private station=new Group()
  private waist=new Group()
  private reel=new Group()
  first=0
  last=0
  readonly from=new Vector3()
  readonly to=new Vector3()
  private ready=false

  install(parts:Group){
    for(const [name,group] of [['Station hook',this.station],['Ring',this.bracket],
      ['Waist hook',this.waist],['Reel',this.reel]] as const){
      const part=parts.children.find(child=>child.userData.part===name)
      if(!part)throw new Error('Missing safety tether part '+name)
      group.add(part)
      this.object.add(group)
    }
    this.ready=true
  }

  fit(points:Vector3[],tether:Tether){
    const end=points.length-1
    const anchor=points[end],pivot=points[end-1]
    const visible=this.object.visible=this.ready&&tether.count>=2&&pivot.distanceToSquared(points[0])>.312**2
    if(!visible){
      this.first=0
      this.last=end
      this.from.copy(points[0])
      this.to.copy(anchor)
      return
    }
    const length=toward.subVectors(pivot,anchor).length()
    toward.normalize()
    const stand=tether.onRail?0:Math.min(.049,length*.241)
    axle.copy(tether.onRail?tether.bar:Math.abs(toward.y)<.84?down:back)
    this.bracket.visible=!tether.onRail
    align(this.bracket,anchor,toward,axle)
    align(this.station,start.copy(anchor).addScaledVector(toward,stand),toward,axle)
    this.station.scale.y=Math.max(.52,(length-stand)/hookLength)
    axle.set(0,0,1).applyQuaternion(this.station.quaternion)

    this.last=socket(points,end-1,-1,reelLength,this.to)
    toward.subVectors(this.to,pivot).normalize()
    align(this.reel,pivot,toward,axle)
    this.first=socket(points,0,1,waistLength,this.from)
    toward.subVectors(this.from,points[0]).normalize()
    align(this.waist,points[0],toward,back)
  }
}
