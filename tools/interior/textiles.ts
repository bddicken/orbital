import {CatmullRomCurve3, Color, Matrix4, Vector3} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build, Random, TAU, V, Z, palette as p,type Paint, type Rect, type XYZ} from './mesh'
import {stitching} from './weave'
import {storage} from './atlas'

const identity=new Matrix4()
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
      const mesh=width>.05?3:1
      for(let j=-mesh;j<=mesh;j++){
        const u=j*width/(mesh+.6),v=Math.sqrt(Math.max(0,(width-lip)**2-u*u))
        b.rod([u,-v,.0125],[u,v,.0125],.0011,p.silver,'metal',4)
        b.rod([-v,u,.0142],[v,u,.0142],.0011,p.silver,'metal',4)
      }
    })
  }
}


// A curved rectangular patch with the same UV convention as Build.decal.
// Used for a woven label or piece of webbing laid over an uneven bag.
function textile(b:Build,point:(u:number,v:number)=>XYZ,n:number,m:number,paint:Paint,print?:[number,number,number,number]){
  const panel=new ParametricGeometry((u,v,out)=>out.set(...point(u,v)),n,m)
  if(!print)stitching(panel,n,m)
  b.piece(panel,identity,paint,print?'print':'soft',print)
}
export function bag(b:Build,r:Random,center:XYZ,w:number,h:number,d:number,rotation=0,tag?:Rect){
  const cloth=r.pick([0xe1e1dc,0xe9e5da,0xefede5,0xd4cfc2,0xece6d7])
  const index=Math.floor(r.f()*12)
  const tab=r.chance(.35)?r.pick([0x4586ba,0xbed293,0xe0be62]):0
  const s=new Random(r.seed)
  const a=s.range(0,TAU),c=s.range(0,TAU)
  const fullness=s.range(.84,1.29)
  const webbing=s.pick([0xd7d4cc,0xb8b5a9,0xd9d7c6,0xe4e4dd,0xb7b5ad])
  const across=s.chance(.265)
  const labelOffset=s.range(-.08,.14)
  b.at(center,()=>{
    const small=Math.min(w,h)
    // Coordinates cover [-1, 1] in each dimension. The tight bands sit
    // in two shallow troughs while the loose cloth bellies out between.
    const skin=(x:number,y:number,lift=0):XYZ=>{
      const xx=x*x,yy=y*y
      const edge=Math.max(xx,yy)
      const press=Math.exp(-((Math.abs(across?y:x)-.637)**2)*219)
      const slack=(1-xx*xx)*(1-yy*yy)
      const wrinkle=(.0033*Math.sin(11*x+4*y+a)+.003*Math.sin(15*y-4*x+c)+
        .0029*Math.sin(21*y+5*x+a+2*Math.cos(8*x)))*(.24+.76*edge)
      const depth=d*(.813+.103*slack)+.016*fullness*Math.sin(Math.PI*(1-edge)*.68)+wrinkle-
        Math.min(.014,d*.087)*press*slack
      return [x*w*.467*(1-.062*yy*yy)+.006*Math.sin(3*y+a)*xx,
        y*h*.46*(1-.065*xx*xx)+.0045*Math.sin(4*x+c)*yy,depth+lift]
    }
    const columns=18,rows=14
    const surface=new ParametricGeometry((u,v,p)=>p.set(...skin(u*2-1,v*2-1)),columns,rows)
    stitching(surface,columns,rows)
    b.piece(surface,identity,cloth,'soft')
    // The outer seam follows the face exactly. Folds go around the
    // corners and into a varying depth gusset and flat rear panel.
    const border:XYZ[]=[]
    for(const sign of [1,-1]){
      for(let i=0;i<columns;i++)border.push(skin(sign*(2*i/columns-1),-sign))
      for(let i=0;i<rows;i++)border.push(skin(sign,sign*(2*i/rows-1)))
    }
    const gusset=[border]
    for(const [j,depth] of [.68,.4,.105,-.04].entries()){
      const next=border.map(([x,y,z],i):XYZ=>{
        const fold=(.007*Math.cos(a+1.576*i+2*j)+.003*Math.cos(i*.61+c-j))*(1-j*.13)
        const scale=[1.039,1.056,1.033,.956][j]
        return [x*scale+fold,y*scale+fold*.63,d*depth+fold*.42+(z-d*.813)*.23]
      })
      gusset.push(next)
    }
    b.loft(gusset.reverse(),cloth)
    b.box([0,0,-.025*d],[w*.846,h*.83,.038*d],cloth,'soft')
    // Two rows of stitching either side of the inset coil zipper.
    const trim=(size:number)=>{
      const run:XYZ[]=[]
      for(const sign of [1,-1]){
        for(let i=0;i<12;i++)run.push(skin(sign*size*(i/6-1),-sign*size,.005))
        for(let i=0;i<10;i++)run.push(skin(sign*size,sign*size*(i/5-1),.005))
      }
      return run
    }
    b.strip(trim(.951),trim(.893),0xbfbcb0,'soft')
    b.strip(trim(.929).map(([x,y,z])=>[x,y,z+.001]),trim(.91).map(([x,y,z])=>[x,y,z+.001]),0x716e65,'rubber')
    const zip=s.chance(.5)?1:-1
    const slider=skin(.874*zip,.918,.012)
    b.box(slider,[.026,.016,.011],p.bolt,'metal')
    const [x,y,z]=slider
    b.cable([slider,[x+.003,y-.015,z+.015],[x-.018,y-.039,z+.021],[x-.026,y-.037,z+.017],[x-.012,y-.011,z+.009],slider],.0027,p.dark,'rubber',8,5)
    for(const side of [-1,1]){
      const strap=(u:number,v:number,lift=.009)=>across?skin(2*u-1,side*.637+(v-.5)*.155,lift):skin(side*.637+(u-.5)*.15,2*v-1,lift)
      textile(b,strap,across?16:3,across?3:14,webbing)
      const end=s.chance(.5)?.78:.194
      const [x,y,z]=strap(across?end:.5,across?.5:end,.019)
      const size=Math.min(small*.119,.048)
      b.at([x,y,z],()=>{
        b.box([0,0,0],[size,.039,.011],p.silver,'metal')
        b.box([0,0,.005],[size*.739,.02,.01],0x4a4942,'rubber')
        b.box([0,0,.011],[size*.56,.016,.003],webbing,'soft')
      },[.15*side*end,.117*side,across?Math.PI/2:0])
    }
    const wid=Math.min(w*.449,h*.52,.236)
    const sideLen=wid/(w*.467),top=wid*.627/(h*.46)
    // A compliant document pocket with a laminated inventory tag.
    const patch=(u:number,v:number,scale=1,z=.013)=>skin((u-.5)*sideLen*scale,labelOffset+(v-.5)*top*scale,z)
    textile(b,(u,v)=>patch(u,v,1.104,.009),6,4,0xaea99f)
    textile(b,(u,v)=>patch(u,v),6,4,0xfffefa,tag??storage(index))
    const edge=across?-.413:-.608
    const strap=s.pick([0xdad6c7,p.padded,0xcccac1,webbing])
    textile(b,(u,v)=>skin((u-.5)*.804,edge+.059*Math.sin(u*Math.PI*1.5)+(v-.5)*.137,.014+.034*Math.sin(u*Math.PI)**.68),12,3,strap)
    if(tab)textile(b,(u,v)=>skin((u-.5)*.454,.732+(v-.5)*.082,.006),6,1,tab)
  },[0,0,rotation])
}

// A flat tie-down web lies across the soft parcels before the ratchet
// pulls both ends back to the attachment points on the stowage rack.
export function ratchet(b:Build,path:XYZ[],width:number,color:Paint,horizontal=false,clasp=.3){
  const curve=new CatmullRomCurve3(path.map(V))
  const count=Math.max(13,Math.ceil(curve.getLength()*14))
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
  const from=new Map([...b.batches].map(([key,a])=>[key,a.positions.length]))
  const up=new Vector3(0,1,0).transformDirection(b.matrix)
  const inward=new Vector3(0,0,1).transformDirection(b.matrix)
  if(Math.abs(up.z)>.0001||Math.abs(inward.z)>.0001)throw Error('Stowage frame is not transverse')
  draw()
  const p=new Vector3(),n=new Vector3()
  const margin=.221,clear=.104
  for(const [key,{positions,normals}] of b.batches){
    for(let i=from.get(key)??0;i<positions.length;i+=3){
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
