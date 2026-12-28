import {CatmullRomCurve3,Matrix4,QuadraticBezierCurve3,Vector3} from 'three'
import {Build,TAU,type XYZ} from '../interior/mesh'
import {patch,idTag} from './insignia'
import {armDimensions,type Garment} from './assembly'
import {
  O,white,thread,foam,nylon,ivory,alu,steel,teflon,
  edge,panel,rivet,gauss,lerp,smoothstep,
} from './textile'

const {sin,cos,PI}=Math

/** The TMG cover spans the shoulder and elbow joints. Lay out one piece
 * along a curve with a diagonal compression fan on the inside of the
 * pre-bent elbow. Use that same parameterization for the sewn insignia. */
function sleeve(b:Build,s:number){
  const {shoulder,elbow,wrist}=armDimensions(s)
  // A curve passing through the elbow pivot doubles back on the inside
  // of a pressurized sleeve. Bridge the two tangents with a broad bend,
  // allowing the folded fabric to turn without crossing the inner wall.
  const upper=shoulder.clone().lerp(elbow,.596)
  const lower=elbow.clone().lerp(wrist,.425)
  const bend=new QuadraticBezierCurve3(upper,elbow,lower)
  const capPath=new CatmullRomCurve3([
    new Vector3(.214*s,1.444,-.003),
    new Vector3(.248*s,1.396,-.003),
    shoulder,
    shoulder.clone().lerp(elbow,.308),upper,elbow,
  ])
  const axis=new Vector3(),radial=new Vector3(),cross=new Vector3(),p=new Vector3()
  let t0=-1
  const atlas=(t:number,a:number,lift=0):XYZ=>{
    if(t!==t0){
      if(t<.48){
        capPath.getPoint(t/.6,p)
        capPath.getTangent(t/.6,axis)
      }else if(t<.77){
        bend.getPoint((t-.48)/.29,p)
        bend.getTangent((t-.48)/.29,axis)
      }else{
        p.lerpVectors(lower,wrist,(t-.77)/.23)
        axis.subVectors(wrist,lower).normalize()
      }
      radial.set(1,0,0).addScaledVector(axis,-axis.x).normalize()
      cross.crossVectors(axis,radial).normalize()
      t0=t
    }
    const elbow=gauss((t-.619)/.103)
    const outer=gauss((t-.345)/.177)
    const cap=smoothstep(t,0,.167)
    const cuff=smoothstep(t,.843,1)
    const sizing=1-smoothstep(t,.399,.452)
    const silk=.193*sin(4*a+27*t)+.104*cos(9*a+15*t)
    const blend=1-.33*smoothstep(t,.385,.43)
    const u=t+.018*sin(2*a+8*t)+.0081*cos(5*a+4*t)+.012*cos(9*t-a)
    const q=.5+.5*sin(u*114+1.84*cos(4*a+22*t)+.448*cos(u*151))
    // Short folds are deepest in the crook. Tension over the outside
    // of the joint draws the wrinkles into longer, shallower creases.
    const stretch=elbow*(.5+.5*sin(a))
    const fold=(.00272*sin(u*91)+.00173*cos(57*t-a*6)+.00211*sin(12*a-43*t)-.0063*q**2)
      *(.464+.512*smoothstep(t,.354,.543)+.59*elbow+.48*sin(a*4+t*19)**2)*(1-.45*stretch)
    const bulge=lerp(.0926,.127,sizing)+.012*outer-.008*elbow+.028*stretch
      -.021*cuff-.06*(1-cap)
    const r=bulge+lift+cap*(fold+.0063*silk+.0019*cos(8*a+11*t))*(1-.671*cuff)
    const y=r*sin(a)*(1+.047*blend)
    const x=r*cos(a)
    const along=cap*(.0031*cos(4*a-7*t)+.0011*sin(26*t+7*a))
    return [p.x+radial.x*x+cross.x*y+axis.x*along,
      p.y+radial.y*x+cross.y*y+axis.y*along,p.z+radial.z*x+cross.z*y+axis.z*along]
  }
  const n=160,m=50
  const seams=[.394,.417,.644,.795,.985].map(t=>Math.round(t*n))
  b.loft(Array.from({length:n+1},(_,i)=>
    Array.from({length:m},(_,j)=>atlas(i/n,TAU*j/m))),(i,j)=>{
    if(seams.includes(i))return thread
    if(i<8||i>seams[0]&&i<seams[1])return foam
    if(j===10||j===35)return ivory
    return white
  })
  b.sphere([.219*s,1.427,-.002],[.058,.031,.071],white,'soft')
  for(const t of [.386,.422,.671,.862,.946]){
    edge(b,u=>atlas(Math.round(t*n)/n,TAU*u,.00151),m,t===.422?.0037:.00258,t===.422?ivory:thread)
  }
  // Follow the same vertices as the loft. Chords spanning several
  // folds would alternately float off and disappear into the cuff.
  for(const a of [TAU*.2,TAU*.7]){
    for(const [start,end] of [[20,64],[68,151]]){
      const points=Array.from({length:end-start+1},(_,k)=>atlas((start+k)/n,a,.00135))
      b.cable(points,.00193,thread,'soft',Math.ceil(points.length*1.19),5)
    }
  }
  // Pocket flap and contoured mission patch. A U.S. flag sits on the
  // left shoulder and the circular mission crest is on the right.
  const angle=s<0?PI+.824:-.824
  const mark=s<0?'flag':'mission'
  const start=s<0?.134:.104,end=s<0?.303:.34
  const surface=(u:number,v:number,lift:number)=>atlas(
    lerp(end,start,v),angle+(.5-u)*(s<0?1.075:.914),lift)
  panel(b,18,21,(u,v)=>surface(1.172*u-.086,1.183*v-.091,.00392),foam)
  for(const j of [0,1]){
    edge(b,t=>surface(1.17*j-.085,1.175*t-.087,.00461),19,.0016,thread)
    edge(b,t=>surface(1.17*t-.085,1.175*j-.087,.00461),19,.0016,thread)
  }
  panel(b,23,24,(u,v)=>surface(u,v,.0068),0xffffff,'print',patch(mark))
  // Two webbing darts and the release ring at the inside of the elbow.
  for(const a of [angle-.58,angle+.55]){
    panel(b,5,13,(u,v)=>atlas(.438+.121*v,a+u*.132,.0042*sin(v*PI)),ivory)
  }
}

function wrist(b:Build,s:number){
  const {elbow,wrist}=armDimensions(s)
  const toward=elbow.clone().sub(wrist).normalize()
  const across=new Vector3(1,0,0)
  const normal=new Vector3().crossVectors(toward,across).normalize()
  across.crossVectors(normal,toward).normalize()
  const basis=new Matrix4().makeBasis(across,normal,toward).setPosition(wrist)
  b.local(basis,()=>{
    b.sphere([0,0,.011],[.0748,.0753,.06],ivory,'soft')
    b.disc([0,0,.018],.076,.018,thread,'soft')
    b.hoop([0,0,.017],.075,.00271,teflon,'soft',35)
    if(s<0){
      // A small, tethered wrist checklist on the left forearm. The map
      // faces its wearer. Its metal backing is visible from the side.
      b.at([-.036,.086,.144],()=>{
        b.box(O,[.119,.017,.151],0x262629,'rubber',.005)
        b.box([0,.01,0],[.113,.009,.147],steel,'metal',.003)
        b.box([0,.019,0],[.108,.016,.139],0xc07524,'soft',.005)
        b.at([0,.029,0],()=>{
          b.box(O,[.09,.119,.004],white,'soft')
          b.decal([0,.013,.003],.08,.081,patch('station'))
          b.decal([0,-.041,.003],.076,.019,idTag('EV 1   •   13'))
          for(let i=-3;i<4;i++){
            b.hoop([i*.011,.059,.003],.0063,.001,alu,'metal',9)
          }
        },[-PI/2,0,0])
        for(const v of [-.062,.062])rivet(b,[.049,.018,v],.003)
      },[.04,.113,.32])
      for(const t of [.092,.202])b.hoop([0,0,t],.092,.0049,nylon,'soft',44)
    }else{
      // Tethered glove mirror and a hook for a small tool.
      b.at([.074,.048,.148],()=>{
        b.box(O,[.051,.029,.075],ivory,'soft',.011)
        b.rod([0,.009,0],[0,.034,0],.021,alu,'metal')
        b.at([0,.032,0],()=>{
          b.disc(O,.035,.013,steel,'metal')
          b.disc([0,0,.008],.032,.004,0x454a4c,'metal')
          b.hoop([0,0,.011],.032,.002,alu,'metal',28)
        },[-1.09,.04,.107])
      },[0,0,-.967])
      b.cable([[.054,.064,.094],[.087,.064,.059],[.097,.022,.076],
        [.081,.006,.118]],.0038,steel,'metal',16)
    }
  })
}

export function sleeves(out:Garment,cut=sleeve,cuff=wrist,bearing:'Elbow'|'Wrist'='Elbow'){
  for(const s of [-1,1]){
    const id=s===1?'R':'L'
    const shoulder='Shoulder'+id,elbow='Elbow'+id,w='Wrist'+id
    const pose=armDimensions(s)
    const along=pose.elbow.clone().sub(pose.shoulder)
    const under=pose.wrist.clone().sub(pose.elbow)
    const axis=under.clone().normalize().add(along.clone().normalize()).normalize()
    const approach=under.clone().normalize()
    const delta=new Vector3()
    out.add(v=>{
      const a=delta.subVectors(v,pose.elbow).dot(axis)
      if(a<-.109){
        const x=v.x*s+.113*(v.y-1.24)
        return ['HUT',shoulder,smoothstep(x,.14,.291)]
      }
      if(a<.113)return [shoulder,elbow,smoothstep(a,-.111,.113)]
      const b=delta.subVectors(v,pose.wrist).dot(approach)
      return [elbow,w,.88*smoothstep(b,-.116,.008)]
    },b=>cut(b,s))
    out.add(bearing+id,b=>cuff(b,s))
  }
}
