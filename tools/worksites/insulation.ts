import {readFileSync} from 'node:fs'
import {Box3,Vector3} from 'three'
import {V,Worksite,steel,silver,aluminum,charcoal,champagne,type XYZ,type Fixture} from './machine'
import {cradle,clip} from './clamps'
import {launchPins} from './launch-pins'

type Opening={index:number;side:number;axis:XYZ;normal:XYZ;center:XYZ;other?:XYZ;edge:XYZ[]}
type Fabric={wells:Opening[];openings:XYZ[][]}

// Fold the blanket over its cut edge. A single rectangular trim around
// the axis of the shaft would miss both the offset and the slant of the
// fabric at several of the openings. Use the measured corner heights.
function rim(b:Fixture,box:Box3,points:Vector3[]){
  const pad=(border:number,height:number):XYZ[]=>{
    const d=box.min.x-border,r=box.max.x+border,l=box.min.y-border,t=box.max.y+border
    const w=.006+border*.5
    return [[r-w,t],[d+w,t],[d,t-w],[d,l+w],[d+w,l],[r-w,l],[r,l+w],[r,t-w]].map(([x,y])=>{
      if(height<0){
        let s=0,z=0
        for(const p of points){
          const q=1/(.000003+(x-p.x)**2+(y-p.y)**2)
          s+=q
          z+=(p.z-box.max.z)*q
        }
        return [x,y,height+z/s]
      }
      return [x,y,height]
    })
  }
  const edge=pad(.011,-.0045),fold=pad(.008,.0032),inside=pad(.003,.0044)
  b.strip(edge,fold,0xc5c3b8,'soft')
  b.strip(fold,inside,0xdad8cb,'soft')
  b.strip(inside,pad(-.0015,.001),0xadaea9,'soft')
}

// Turned mounting flange, including the shoulder behind the post.
function washer(b:Fixture,x:number){
  b.turn([x,0,0],[[.017,.001],[.03,.001],[.03,.003],[.028,.004],[0,.004]],steel,20)
  b.detail(()=>b.disc([x,0,.004],.0278,.0012,silver,'metal',20))
}

function pocket(b:Fixture,h:Opening){
  const axis=V(h.axis),out=V(h.normal).negate(),up=out.clone().cross(axis).normalize()
  const center=V(h.center).addScaledVector(axis,h.side?-.003:.003)
  const points=h.edge.map(p=>{
    const v=V(p).sub(center)
    return new Vector3(v.dot(axis),v.dot(up),v.dot(out))
  })
  const box=new Box3().setFromPoints(points),mid=box.getCenter(new Vector3())
  center.addScaledVector(out,box.max.z)
  b.face(center.toArray(),out,up,()=>{
    rim(b,box,points)
    // Some of the short rails have one continuous opening for both feet.
    const w=box.max.x-box.min.x,height=box.max.y-box.min.y
    b.panel([mid.x,mid.y,-.003],[w+.004,height+.004,.009],0xbdbba9,.005,.0015,'anodized')
    const mounts=[0]
    if(h.other)mounts.push(V(h.other).distanceTo(V(h.center))-.006)
    for(const x of mounts)washer(b,x)
    b.detail(()=>{
      for(const s of [-1,1])for(const j of [-1,1]){
        const x=mid.x+(w*.5-.009)*s,y=mid.y+(height*.5-.009)*j
        if(mounts.every(u=>(x-u)**2+y*y>.036**2))b.bolt(x,y,.0015,.0044)
      }
    })
  })
}

// These smaller openings contain recessed attachment points or the
// penetrations of a strut. Fit the rectangle to the original outline,
// excluding the large equipment bays and the ends of the truss.
function access(edge:XYZ[]){
  const corners=edge.map(V)
  const center=corners.reduce((v,p)=>v.add(p),new Vector3()).divideScalar(corners.length)
  const p=corners.map(v=>v.sub(center))
  const out=new Vector3()
  for(const u of p)for(const v of p){
    const n=u.clone().cross(v)
    if(n.lengthSq()>out.lengthSq())out.copy(n)
  }
  out.normalize()
  if(out.dot(new Vector3(center.x,center.y,0))<0)out.negate()
  let best=Infinity,match
  for(const a of p)for(const c of p){
    const up=a.clone().sub(c).projectOnPlane(out)
    if(up.lengthSq()<.05**2)continue
    up.normalize()
    const across=up.clone().cross(out)
    const points=p.map(v=>new Vector3(v.dot(across),v.dot(up),v.dot(out)))
    const box=new Box3().setFromPoints(points)
    const size=box.getSize(new Vector3())
    if(size.x*size.y>=best||size.x<size.y-.0001)continue
    best=size.x*size.y
    match={box,up,points,size}
  }
  if(!match||match.size.x>.218||match.size.y<.056||match.size.z>.05)return
  const {box,up,points,size}=match
  const middle=box.getCenter(new Vector3())
  // Hardware already passes through these openings. Only make the
  // backing plate and hem, leaving the fitting exposed above them.
  const passage=[
    [-1.6,-.97,1.50],[-1.6,-.97,-1.51],[-1.41,-.63,-4.63],[-1.40,.10,-4.62],
    [-1.13,.52,5.05],[.37,-1.99,1.03],[.38,-1.98,-1.04],[.97,-1.41,.41],
    [1.43,-1.01,5.73],[.43,1.88,6.55],
  ].some(v=>center.distanceToSquared(new Vector3(...v))<.05**2)
  const install=(b:Fixture)=>b.face(center.clone().addScaledVector(out,box.max.z).toArray(),out,up,()=>{
    rim(b,box,points)
    b.at([middle.x,middle.y,0],()=>{
      b.panel([0,0,-.004],[size.x+.006,size.y+.006,.011],0xb2b1a8,.006,.0011,'anodized')
      b.detail(()=>b.corners([0,0,.0015],size.x-.016,size.y-.016,.0041))
      if(passage)return
      const r=Math.min(.036,size.y*.36)
      b.turn([0,0,0],[[r*.6,.001],[r,.001],[r,.005],[r-.002,.007],
        [r*.76,.007],[r*.72,.005],[0,.005]],steel,24,'anodized')
      b.detail(()=>{
        b.disc([0,0,.0053],r*.7,.001,charcoal,'metal',24)
        b.disc([0,0,.008],r*.58,.005,champagne,'metal',20)
        b.panel([0,0,.012],[r*1.32,r*.24,.004],aluminum,.002,.00085,'metal')
        b.bolt(0,0,.014,.0042)
      })
    })
  })
  return {center,install}
}

export function insulation(){
  const sites=new Map<number,Worksite>()
  const section=(z:number)=>{
    const zone=Math.floor((z+7)/4)
    if(!sites.has(zone))sites.set(zone,new Worksite('S0 insulation '+zone))
    return sites.get(zone)!
  }
  const {wells,openings}:Fabric=JSON.parse(readFileSync('.work/rail-wells.json','utf8'))
  for(const h of wells)section(h.center[2]).add(515,b=>pocket(b,h))
  for(const edge of openings){
    const part=access(edge)
    if(part)section(part.center.z).add(515,part.install)
  }
  for(const s of [-1,1])launchPins(section(s*4.096),s)
  section(4.102).add(514,cradle)
  const paths=JSON.parse(readFileSync('.work/rail-paths.json','utf8')).habitat
  for(const [i,side] of [[859,0],[875,1]]){
    const h=wells.find(w=>w.index===i)!
    const axis=V(h.axis).multiplyScalar(side?-1:1)
    const base=new Vector3().fromArray(paths[i],side*3).multiplyScalar(.001)
    section(base.z).add(514,b=>clip(b,base,axis,V(h.normal).negate()))
  }
  return [...sites.values()]
}
