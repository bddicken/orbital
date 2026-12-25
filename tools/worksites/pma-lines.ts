// Unity's aft electrical harness. End positions and groupings follow the
// sixteen PMA-1 plugs in IGOAL. STS-88 views show the connector socks,
// bowed service loops and their ties. The hidden runs are approximations.
import {CubicBezierCurve3,CurvePath,type Vector3} from 'three'
import {
  type Fixture,type XYZ,V,X,tau,steel,silver,seal,brass,champagne,white,
} from './machine'
import {cableSections} from './sections'
import type {Port} from './receptacles'

const aft=X.clone().negate()
const fabric=[0xd3d2c9,0xd6d6d1,0xc6c7c4,0xdddbcf]
const hem=0xbebcaf
const rad=(angle:number)=>V([0,-Math.cos(angle),Math.sin(angle)])
const pma=V([-7.9692,-4.8245,.0008])
const separation=.013

// A folded cover on a restrained cable has excess material at the neck
// and a long lap on one side. Keep the last opening centred on the wire.
function jacket(b:Fixture,k:number,h:number,r:number){
  const cloth=fabric[k%fabric.length]
  const phase=.87*k
  const bands=[
    [.01,.029],[.023,.037],[.059,.038],[.073,.039],[.091,.036],
    [h-.062,.036],[h-.04,.038],[h-.026,.03],[h-.013,.019],[h-.005,r+.0025],[h,r+.005],
  ]
  const rows=bands.map(([z,radius],i)=>{
    const u=i/(bands.length-1),loose=Math.sin(u*Math.PI)
    const sag=.007*Math.sin(phase)*loose
    return Array.from({length:18},(_,j):XYZ=>{
      const a=tau*j/18+.18*Math.sin(phase+u*3)
      const crease=.0027*Math.sin(5*a+u*4)+.0018*Math.cos(3*a+phase+u*12)
      const pinched=j===2||j===3?.0014:0
      const rad=radius+(1.08-.78*u)*pinched+loose*(crease+.0034*Math.sin(2*a-i*2))
      return [rad*Math.cos(a)+sag,rad*Math.sin(a)+.005*loose,z+.0055*loose*Math.sin(a*2+phase+i*1.6)]
    })
  })
  b.loft(rows,(i,j)=>j===2||i===9?hem:cloth,'soft')
  b.turn([0,0,h],[[r+.0049,-.0003],[r+.0049,.002],[0,.002]],hem,16,'braid')
  b.detail(()=>{
    b.disc([0,0,h-.004],r+.0043,.004,0x8d8b7e,'braid',16)
    // Blue lacing cord, a folded tab and the two legs of the keeper.
    b.at([0,0,h-.006],()=>{
      b.panel([r+.005,0,.001],[.008,.009,.005],champagne,.001,.0006,'metal')
      b.cable([[r+.006,-.002,0],[r+.015,-.004,.002],[r+.028,0,.021],
        [r+.012,.005,.008],[r+.006,.002,0]],.00079,0x435875,'braid',12,5)
      b.rod([r+.007,-.002,0],[r+.022,-.009,-.006],.00064,0x555972,'braid',5)
    },[0,0,phase])
    const sign=k%2?1:-1
    b.face([sign*.037,0,.055],V([sign,0,0]),V([0,0,1]),()=>{
      b.panel([0,0,0],[.013,.034,.007],0xc9c5b5,.002,.0006,'soft')
      b.quad([-.005,-.016,.0036],[.005,-.016,.0036],[.005,-.012,.0036],[-.005,-.012,.0036],
        k%3===0?0x5d7291:0xa29066,'braid')
    })
  })
}

// Clip a paired gland onto the exposed end ring rather than running a
// straight tube through the cone. Each exit is normal to the flange.
function gland(b:Fixture,r:number){
  b.panel([0,0,.005],[.058,.081,.014],0x8c8d87,.008,.001,'anodized')
  b.turn([0,0,0],[[.023,.011],[.024,.019],[.021,.023],[.02,.044],[.016,.055],[0,.055]],
    0xafa997,16,'metal')
  b.detail(()=>{
    b.disc([0,0,.029],.022,.006,steel,'anodized',16)
    b.disc([0,0,.04],.0215,.005,brass,'metal',16)
    b.disc([0,0,.054],r+.0035,.004,seal,'rubber',16)
    b.corners([0,0,.012],.039,.061,.004)
  })
}

export function harness(port:Port,slot:number){
  const sign=Math.sign(port.point[2]),k=slot+(sign===1?8:0)
  const height=[.188,.21,.178,.201,.174,.197,.211,.184][slot]+sign*.005
  const radius=[.009,.011,.009,.0105,.009,.0085,.011,.0085][slot]
  const n=V(port.axis)
  const begin=V(port.point).addScaledVector(n,height-.002)
  // Leave the centre clear for the launch restraint. The connectors sit
  // on either side of the blanketed throat of the pressurized adapter.
  const dest=sign*(31.3+3.23*slot+1.9*Math.floor(slot/2))*tau/360
  const exit=rad(dest),foot=pma.clone().addScaledVector(exit,1.231)
  const end=foot.clone().addScaledVector(aft,.052)
  const start=Math.atan2(n.z,-n.y)
  const pair=slot>>1
  const twin=slot%2?1:-1
  // Four service loops on each side. The leads have spare length over
  // their sockets before being gathered into doublets at the shoulder.
  const bank=pair+(sign>0?4:0)
  const angle=sign*[16.7,24.5,32.5,46.2,18.6,26.9,34.1,48.6][bank]*tau/360
  const radial=rad(angle)
  const circum=V([0,radial.z,-radial.y]).multiplyScalar(sign)
  const lift=[.061,-.043,.037,.004,.021,.085,-.033,.011][bank]
  const cleat=V([-7.736-lift,-4.85,0]).addScaledVector(radial,2.133+lift*.77)
  const slope=radial.clone().multiplyScalar(-.277).addScaledVector(aft,.194+lift*.5)
  slope.addScaledVector(circum,[.194,.186,.176,.117][pair])
  const along=slope.clone().normalize()
  const across=circum.projectOnPlane(along).normalize()
    .applyAxisAngle(along,[.18,-.59,.44,-.23,-.48,.29,-.31,.57][bank])

  const mid=cleat.clone().addScaledVector(across,twin*separation)
  const arc=[.248,.462,.305,.393,.234,.488,.39,.235,.455,.266,.355,.537,.337,.225,.498,.26][k]
  const spread=rad(start+sign*twin*.123)
  const neck=begin.clone().addScaledVector(n,arc*.61).addScaledVector(spread,arc*.39)
  const near=end.clone().addScaledVector(aft,.155+lift*.62+twin*.028).addScaledVector(exit,.247-.17*lift)
  const path=new CurvePath<Vector3>()
  path.add(new CubicBezierCurve3(begin,neck,mid.clone().sub(slope),mid))
  path.add(new CubicBezierCurve3(mid,mid.clone().add(slope),near.clone().addScaledVector(exit,.226),near))
  path.add(new CubicBezierCurve3(near,near.clone().addScaledVector(exit,-.127),end.clone().addScaledVector(aft,.164),end))
  return {n,k,foot,exit,height,radius,path,cleat,across,along,mid}
}

// One lashing encircles the two insulated jackets at their common
// tangent plane. Its little ferrule and tail only appear at arm's reach.
function lashing(b:Fixture){
  const rows=[[-.008,.01],[-.007,.012],[-.004,.0123],[.005,.0123],[.007,.012],[.008,.01]]
  b.loft(rows.map(([z,r])=>Array.from({length:18},(_,j):XYZ=>{
    const a=(j%9)*Math.PI/8+(j<9?0:Math.PI)
    return [Math.cos(a)*r,Math.sin(a)*r+(j<9?separation:-separation),z]
  })),0xc8ba97,'braid')
  b.panel([.012,0,0],[.006,.017,.013],steel,.0018,.00075,'metal')
  b.panel([.015,0,.0005],[.002,.009,.007],0x9c917b,.001,.00045,'braid')
  b.cable([[.015,0,-.002],[.021,.001,.003],[.023,.006,.014],
    [.022,.003,.023]],.0011,0xc3bcaa,'braid',7,5)
}

export function pmaLine(b:Fixture,p:Port,slot:number){
  const {n,k,foot,exit,height,radius:r,path,cleat,across,along}=harness(p,slot)
  b.face(p.point,n,X,()=>jacket(b,k,height,r))
  b.face(foot.toArray(),aft,exit,()=>gland(b,r))
  const ties=[2,8,16+k%3,37+k%4,49].map(i=>i/54)
  const frames=cableSections(path,[...ties,path.curves[0].getLength()/path.getLength()])
  const rows=frames.map(({t,at,x,y})=>{
    const phase=t*20+k*1.337
    const scale=ties.includes(t)?.922:1
    return Array.from({length:10},(_,j)=>{
      const a=j*tau/10+.123*Math.sin(phase)
      const size=r*scale*(1+.049*Math.sin(a*4+phase)+.036*Math.cos(a*3+phase*4))
      return at.clone().addScaledVector(x,Math.cos(a)*size).addScaledVector(y,Math.sin(a)*size).toArray()
    })
  })
  b.loft(rows,(_,j)=>j===1?hem:fabric[(k+1)%4],'soft')
  b.detail(()=>{
    if(slot%2===0)b.face(cleat.toArray(),along,across,()=>lashing(b))
    for(const t of ties){
      const {at,axis,x}=frames.find(f=>f.t===t)!
      const i=Math.round(t*54)
      const width=i===8?.017:i===49?.009:.0023
      b.face(at.toArray(),axis,x,()=>{
        const outer=r+.0005
        b.turn([0,0,0],[[r*.83,-width],[outer,-width],[outer,width],[r*.83,width]],
          i===8?white:i%2?0xa8976e:0x928e84,12,'braid')
        if(i!==8){
          b.panel([0,outer,0],[.006,.003,.006],i===49?silver:champagne,.001,.0005,'anodized')
          b.rod([0,outer,0],[.008,outer+.007,.003],.00086,hem,'braid',5)
        }
      })
    }
  })
}
