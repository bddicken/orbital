import {CatmullRomCurve3,Matrix4,Vector3} from 'three'
import {Build,TAU,V,Y,Z,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend} from './markings'

const sleeve=0xebe7db,web=0xb79d65,red=0x9d3027

// The loose end is parked next to the inboard hatch, above the gold rail.
// The socket faces the incoming line. Its foot follows the pressure wall.
function receiver(b:Build,p:Vector3,r:number,s:number){
  const x=p.x,y=p.y-.049,z=p.z
  const foot=new Vector3(s*Math.sqrt(r*r-y*y),y,z)
  const normal=new Vector3(-foot.x,-y,0).normalize()
  b.face(foot.toArray(),normal,Z,()=>{
    cover(b,[0,0,.013],.094,.13,.018,m.aluminum,'metal',.012)
    for(const i of [-1,1])for(const j of [-1,1])screw(b,.035*i,.053*j,.013,.004)
  })
  b.box([(x+foot.x)/2,y,z],[Math.abs(x-foot.x),.046,.057],m.nickel,'metal')
  b.box([x,y,z],[.105,.063,.105],m.tungsten,'metal',.008)
  b.face([x,y,z],V([-s,0,0]),Y,()=>{
    cover(b,[0,0,.055],.084,.044,.012,m.shell,'metal',.003)
    legend(b,[0,0,.0558],.073,.019,s<0?'SCU  1':'SCU  2')
    for(const k of [-1,1])screw(b,k*.031,-.015,.055,.003)
  })
  b.at(p.toArray(),()=>{
    for(const [a,d,rad,shade] of [[-.026,-.009,.051,m.aluminum],[-.01,.018,.044,m.iron],
        [.014,.032,.041,m.nickel],[.031,.061,.035,sleeve]]){
      b.rod([0,a,0],[0,d,0],rad,shade,shade===sleeve?'soft':'metal',20)
    }
    for(const t of [-1,1]){
      b.box([0,-.001,t*.049],[.021,.068,.011],m.silver,'metal')
      b.rod([-.014,-.019,t*.052],[.014,-.019,t*.052],.006,m.gun,'metal',9)
    }
  })
}

function restraint(b:Build,p:Vector3,tangent:Vector3,inward:Vector3,r:number){
  const normal=new Vector3(-p.x,-p.y,0).normalize()
  const length=r-Math.hypot(p.x,p.y)
  const foot=p.clone().addScaledVector(normal,-length)
  b.face(foot.toArray(),normal,Z,()=>{
    cover(b,[0,0,.011],.067,.057,.015,m.nickel,'metal',.007)
    for(const s of [-1,1]){
      screw(b,.025*s,0,.011,.004)
      b.box([.016*s,0,.018],[.008,.025,.026],m.tungsten,'metal')
    }
    b.rod([-.022,0,.026],[.022,0,.026],.0044,m.silver,'metal',8)
    b.box([0,0,(length+.005)*.5],[.023,.006,length-.04],web,'soft')
  })
  // Use the same frame as the cloth tube. The buckle remains on the
  // aisle side as the strap turns around the cabin.
  const across=inward.clone().cross(tangent)
  b.local(new Matrix4().makeBasis(tangent,across,inward).setPosition(p),()=>{
    b.rod([-.017,0,0],[.017,0,0],.0345,web,'soft',18)
    for(const s of [-1,1]){
      b.rod([s*.016,0,0],[s*.019,0,0],.035,0xd2bb88,'soft',18)
      b.box([s*.017,0,.034],[.004,.031,.006],m.nickel,'metal')
      b.rod([-.017,s*.014,.034],[.017,s*.014,.034],.0024,m.silver,'metal',7)
    }
    b.rod([-.019,0,.036],[.019,0,.036],.0031,m.iron,'metal',8)
    b.box([0,.017,.037],[.025,.021,.003],web,'soft')
  })
}

// Stowed suit umbilicals, based on ISS063-E-034981. The striped seams
// are part of the tube surface, including each wrinkle of the jacket.
export function umbilical(b:Build,s:number,start:XYZ,r:number){
  const points:XYZ[]=[start,[s*.494,start[1],start[2]],[s*.631,-.361,.471],
    [s*.738,-.179,.443],[s*.727,.079,.386],[s*.603,.339,.348]]
  if(s>0)points.push([.5,.496,.216],[.447,.529,-.104],[.514,.446,-.307])
  else points.push([-.417,.537,.319],[-.257,.63,.064],[-.289,.606,-.292],[-.492,.475,-.461])
  points.push([s*.662,.31,-.482],[s*.702,.119,-.512],[s*.702,-.045,-.512])
  const curve=new CatmullRomCurve3(points.map(V)),length=curve.getLength()
  const steps=Math.ceil(length/.016),sectors=20
  const rows:XYZ[][]=[]
  // Seat the bands between the luminaires and the row of tether eyes.
  const ties=s>0?[.12,.272,.451,.746,.837,.951]:[.12,.272,.451,.624,.807,.954]
  const stops=new Set(ties.map(t=>Math.round(t*steps)))
  for(let i=0;i<=steps;i++){
    const t=i/steps,centre=curve.getPointAt(t),axis=curve.getTangentAt(t)
    const inward=new Vector3(-centre.x,-centre.y,0).projectOnPlane(axis).normalize()
    const across=axis.clone().cross(inward)
    const phase=length*t*104
    rows.push(Array.from({length:sectors},(_,j):XYZ=>{
      const a=(j-1.5)*TAU/sectors+.145*Math.sin(t*18)+.042*Math.sin(t*66)
      const rad=.031+.00164*Math.sin(phase+1.6*Math.sin(3*a))+.00078*Math.sin(5*a+phase*.27)
      return centre.clone().addScaledVector(inward,rad*Math.cos(a)).addScaledVector(across,rad*Math.sin(a)).toArray()
    }))
    if(stops.has(i))restraint(b,centre,axis,inward,r)
  }
  b.loft(rows,(_,j)=>s>0&&[0,2,10,12].includes(j)?red:sleeve)
  receiver(b,curve.getPointAt(1),r,s)
}
