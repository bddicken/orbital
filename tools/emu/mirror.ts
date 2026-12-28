import {ExtrudeGeometry,MathUtils,Matrix4,Path,Shape,ShapeGeometry} from 'three'
import {Z,V,type Build,type XYZ} from '../interior/mesh'

// EVA Tools and Equipment Reference Book, M-13 and M-14. The chrome
// plate has two long slots for the ends of the covered expansion band.
// The band is worn over the glove, beyond the arm's wrist disconnect.
const half=.0762/2,high=.0556/2
const angle=2.016,z=.0796
const outward=V([Math.cos(angle),Math.sin(angle),.161]).normalize()
const center:XYZ=[.079*Math.cos(angle),.079*Math.sin(angle)-.002,z]
const fabric=0xe6e1d7,edge=0xc5c2b6
const across=Z.clone().cross(outward).normalize(),along=outward.clone().cross(across)

// Flatten the cuff under the rigid plate, letting the gathers return
// immediately beyond the steel. Preserve the rolled lip at the bearing.
export function cuffSeat(point:XYZ):XYZ{
  const v=V(point),d=v.clone().sub(V(center))
  const x=Math.abs(d.dot(across)),y=Math.abs(d.dot(along))
  const seat=(1-MathUtils.smoothstep(x,half+.001,half+.012))*(1-MathUtils.smoothstep(y,high+.001,high+.01))
  return v.addScaledVector(outward,-Math.max(0,d.dot(outward)+.0017)*seat).toArray()
}

function plate(){
  const x=half,y=high,r=.003
  const p=new Shape().moveTo(-x+r,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
    .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y)
    .lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
    .lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y)
  for(const s of [-1,1]){
    const a=s*.032-.0017,b=s*.032+.0017,h=.0093
    p.holes.push(new Path().moveTo(a,-h).lineTo(a,h).lineTo(b,h).lineTo(b,-h).closePath())
  }
  return p
}

export function wristMirror(b:Build,shell:(t:number,a:number)=>XYZ){
  // The straps and plate form a separate accessory. Only the right
  // glove carries it. Keep the left cuff clear below the checklist.
  b.face(center,outward,Z,()=>{
    const shape=plate()
    const steel=new ExtrudeGeometry(shape,{depth:.0008,bevelEnabled:false,curveSegments:5})
    // Replace the front face itself. Its perimeter must meet the
    // metal sidewalls, including inside the slots, after quantization.
    const shell:number[]=[]
    for(let i=0;i<steel.attributes.normal.count;i+=3){
      if(steel.attributes.normal.getZ(i)<.5)shell.push(i,i+1,i+2)
    }
    steel.setIndex(shell)
    b.piece(steel,new Matrix4().makeTranslation(0,0,-.0008),0x97918a,'braid')
    b.piece(new ShapeGeometry(shape,5),new Matrix4(),0xc8b7a6,'optical')
    for(const side of [-1,1]){
      b.box([side*.034,0,-.00127],[.0098,.016,.00163],edge,'braid')
      const tab:XYZ[]=[[.031,-.004],[.031,.0006],[.032,.002],[.036,.0025],
        [.04,.0018],[.044,-.0007],[.049,-.007],[.05,-.014],[.049,-.021]]
        .map(([x,h])=>[x*side,0,h] as XYZ)
      const folds=tab.map(([x,,h],i)=>Array.from({length:16},(_,j):XYZ=>{
        const a=j*Math.PI/8
        return [x,Math.cos(a)*.00875,h+.0012*Math.sin(a)+.0004*Math.sin(2*i+4*a)]
      }))
      b.loft(folds,(i,j)=>j===0||j===8?edge:i===2?0xdad6cd:fabric,'braid')
      for(const y of [-.0071,.0071]){
        b.cable(tab.slice(2,8).map(([x,,h])=>[x,y,h+.001]),.00045,edge,'braid',10,5)
      }
    }
  })
  // Carry the fabric sleeve around the curved underside of the cuff.
  const strap=Array.from({length:83},(_,i)=>{
    const a=angle+.608+(Math.PI*2-1.216)*i/82
    return Array.from({length:16},(_,j):XYZ=>{
      const v=j*Math.PI/8
      const [x,y,w]=shell(.66+.069*Math.cos(v),a)
      const r=.0022+.0014*Math.sin(v)+.00048*Math.cos(i*2.37+v)
      return [x+r*Math.cos(a),y+r*Math.sin(a),w]
    })
  })
  b.loft(strap,(i,j)=>j===0||j===8?edge:i%13===0?0xe1ddd5:fabric,'braid')
}
