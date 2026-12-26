import {CatmullRomCurve3, Color, Matrix4, Vector3} from 'three'
import {Build, TAU, V, Z, palette as p,type Paint, type XYZ} from './mesh'

// Fabric ventilation sleeves follow a non-rotating frame. The cloth is
// gathered between the turns of a wire spring, so it billows and creases
// in every bay and the folds crowd together on the inside of a bend.
export function duct(b:Build,points:XYZ[],width=.076,color:Paint=0xd7d6ce,pitch=.034){
  const curve=new CatmullRomCurve3(points.map(V))
  const bands=Math.ceil(curve.getLength()/pitch),per=3,n=width>.05?20:14
  const steps=bands*per
  const frame=curve.computeFrenetFrames(steps,false)
  const center=frame.tangents.map((_,i)=>curve.getPointAt(i/steps))
  const slack=Math.min(.0055,width*.075),wire=new Color(color).multiplyScalar(.84)
  const rows=center.map((at,i)=>{
    const a=frame.normals[i],d=frame.binormals[i],band=Math.floor(i/per),k=i%per
    return Array.from({length:n},(_,j):XYZ=>{
      const q=TAU*j/n
      // Creases run along the sleeve and die out at each turn of wire.
      const fold=k===0?0:Math.sin(q*5+band*2.4+k)*.55+Math.sin(q*8-band*1.7)*.45
      const r=width+.001-slack*(k===0?1.5:.72-fold*.72)
      return at.clone().addScaledVector(a,Math.cos(q)*r).addScaledVector(d,Math.sin(q)*r).toArray()
    })
  })
  b.loft(rows,row=>row%per===per-1?wire:color,'soft')
  for(const t of [0,1]){
    // Open mouth: a rolled collar, the dark inside and a coarse mesh.
    const i=t*steps,out=t?1:-1,dir=frame.tangents[i].clone().multiplyScalar(out)
    b.local(new Matrix4().makeBasis(frame.normals[i],frame.binormals[i].clone().multiplyScalar(t?1:-1),dir).setPosition(center[i]),()=>{
      const ring=(r:number,z:number)=>Array.from({length:24},(_,j):XYZ=>[r*Math.cos(TAU*j/24),r*Math.sin(TAU*j/24),z])
      const lip=Math.min(.006,width*.1)
      b.loft([ring(width+lip*.4,-.024),ring(width+lip,-.022),ring(width+lip,.016),ring(width+lip*.6,.0205),ring(width-lip*.2,.0205),ring(width-lip*.5,.016),ring(width-lip*.5,-.012)],p.alum,'metal')
      b.loft([ring(width-lip*.5,-.012),ring(.0001,-.0122)],0x1b1d1d,'rubber')
      b.loft([ring(width+lip,-.0125),ring(width+lip*1.45,-.0115),ring(width+lip*1.45,-.0035),ring(width+lip,-.0025)],p.dark,'rubber')
      // Extend both families of wires inside the rolled lip. Stopping
      // at the nominal opening left a loose screen in each hose end.
      const mesh=width>.05?3:1
      for(let j=-mesh;j<=mesh;j++){
        const u=j*width/(mesh+.6),v=Math.sqrt(Math.max(0,(width-lip*.18)**2-u*u))
        b.rod([u,-v,.0125],[u,v,.0125],.0011,p.silver,'metal',4)
        b.rod([-v,u,.0142],[v,u,.0142],.0011,p.silver,'metal',4)
      }
    })
  }
}


export {bag} from './cargo-bag'

// A flat tie-down web lies across the soft parcels before the ratchet
// pulls both ends back to the attachment points on the stowage rack.
export function ratchet(b:Build,path:XYZ[],width:number,color:Paint,horizontal=false,clasp=.3){
  const curve=new CatmullRomCurve3(path.map(V))
  const count=Math.max(13,Math.ceil(curve.getLength()*20))
  const points=Array.from({length:count+1},(_,i)=>curve.getPointAt(i/count))
  const transverse=horizontal?new Vector3(0,1,0):new Vector3(1,0,0)
  // Weave the pale selvedge into the strap. A second, narrower sheet
  // on the same plane flickers along its whole length at grazing angles.
  const section=[[-.5,-.0008],[-.47,0],[.41,0],[.48,0],[.5,-.0008],[.47,-.0016],[-.47,-.0016]]
  const strap=points.map((center,i)=>{
    const n=transverse.clone().cross(curve.getTangentAt(i/count)).multiplyScalar(horizontal?-1:1).normalize()
    return section.map(([s,z])=>center.clone().addScaledVector(transverse,s*width).addScaledVector(n,z).toArray())
  })
  if(horizontal)strap.reverse()
  b.loft(strap,(_,j)=>j===2?0xd4d0bb:color,'soft')
  for(const t of [0,1]){
    const pt=curve.getPointAt(t)
    b.box(pt.toArray(),[width*1.55,width*1.55,.036],p.alum,'metal',.008)
    b.disc(pt.addScaledVector(Z,.02).toArray(),width*.29,.012,p.bolt,'metal',6)
  }
  if(!clasp)return
  const pt=curve.getPointAt(clasp)
  const tangent=curve.getTangentAt(clasp)
  const normal=transverse.clone().cross(tangent).multiplyScalar(horizontal?-1:1).normalize()
  b.face(pt.toArray(),normal,tangent,()=>{
    b.box([0,0,.006],[width*1.64,.071,.018],p.silver,'metal',.005)
    b.box([0,0,.016],[width*1.159,.05,.006],p.dark,'rubber')
    b.box([0,0,.022],[width,.051,.006],color,'soft')
    b.rod([-width*.63,.005,.028],[width*.63,.005,.028],.007,p.gray,'metal',8)
  })
}

// In a cargo bay the stacks on two adjacent walls meet at 90 degrees.
// The outer bags are squeezed towards their own rack as they approach
// the corner. Leave a continuous aisle for the lights, grips and cables.
// Apply the same deformation to the restraints, seams and tags. Transform
// the normals by the inverse transpose so the light follows the cloth.
export function stowage(b:Build,draw:()=>void){
  // The small parts of each bag live in the bays and move with its cloth.
  const all=()=>[...b.batches.values(),...Array.from(b.bays.values(),bay=>[...bay.batches.values()]).flat()]
  const from=new Map(all().map(a=>[a,a.positions.length]))
  const up=new Vector3(0,1,0).transformDirection(b.matrix)
  const inward=new Vector3(0,0,1).transformDirection(b.matrix)
  if(Math.abs(up.z)>.0001||Math.abs(inward.z)>.0001)throw Error('Stowage frame is not transverse')
  draw()
  const p=new Vector3(),n=new Vector3()
  const margin=.221,clear=.104
  for(const batch of all()){
    const {positions,normals}=batch
    for(let i=from.get(batch)??0;i<positions.length;i+=3){
      p.fromArray(positions,i)
      const limit=-p.dot(inward)-clear
      const edge=limit-margin
      const t=p.dot(up),s=Math.sign(t)
      if(Math.abs(t)<=edge)continue
      const u=(Math.abs(t)-edge)/margin
      const f=1/Math.sqrt(1+u*u)
      const compressed=s*(edge+margin*u*f)
      p.addScaledVector(up,compressed-t).toArray(positions,i)
      const slope=f*f*f
      const normal=n.fromArray(normals,i).dot(up)
      const correction=normal*(1-slope)
      n.multiplyScalar(slope).addScaledVector(up,correction).addScaledVector(inward,s*correction)
        .normalize().toArray(normals,i)
    }
  }
}
