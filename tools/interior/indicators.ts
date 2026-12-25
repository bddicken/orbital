import {BufferGeometry, Float32BufferAttribute, Matrix4} from 'three'
import {Build, TAU, type Paint, type XYZ} from './mesh'

// A flanged miniature indicator with a pressed-in lens. The centre sits
// 1.65 mm above the collar. The two rings have different curvatures so
// a highlight travels around the shoulder at oblique viewing angles.
const matrix=new Matrix4()
const lenses=new Map<number,BufferGeometry>()
export type Signal='steady'|'max'|'min'|'general'|'sleep'|'alert'
const signals:Signal[]=['steady','max','min','general','sleep','alert']

function dome(kind:number){
  if(lenses.has(kind))return lenses.get(kind)!
  const g=new BufferGeometry()
  const points:number[]=[],normals:number[]=[],uv:number[]=[],faces:number[]=[]
  const n=12
  // X carries the class and the local horizontal coordinate. Keep
  // a guard band inside each interval for UV quantisation.
  const add=(a:number,r:number,h:number,t:number)=>{
    const c=Math.cos(a),s=Math.sin(a)
    points.push(c*r,s*r,h)
    normals.push(c*Math.sin(t),s*Math.sin(t),Math.cos(t))
    uv.push((kind+.5+.46*r*c)*.1,.5+.46*r*s)
  }
  add(0,0,1,0)
  for(const [r,h,t] of [[.66,.828,.329],[.93,.564,.885],[1,0,1.441]]){
    const base=points.length/3
    for(let i=0;i<n;i++){
      add(TAU*i/n,r,h,t)
      const a=base+i,b=base+(i+1)%n
      if(base===1)faces.push(0,a,b)
      else faces.push(a-n,a,b,b,b-n,a-n)
    }
  }
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('normal',new Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.userData.emitter=true
  g.setIndex(faces)
  lenses.set(kind,g)
  return g
}

export function indicator(b:Build,at:XYZ,r:number,color:Paint,lit=true,signal:Signal='steady'){
  const [x,y,z]=at
  // The mounting nut, rubber seal and optical crown remain in the
  // normal room mesh. Only the crown is self-luminous.
  b.disc([x,y,z+.00105],r*1.37,.00237,0x565957,'metal',10)
  b.disc([x,y,z+.00231],r*1.132,.00087,0x171918,'rubber',12)
  if(lit&&signal==='steady')b.signal([x,y,z+.00472],r*.91,color)
  matrix.makeScale(r*.91,r*.91,.00198).setPosition(x,y,z+.00262)
  b.piece(dome(signals.indexOf(signal)+1),matrix,lit?color:0x333b38,lit?'lamp':'metal')
}
