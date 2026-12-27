// Quest EVA hatch guard rail. Preserve the working radius at the five
// standoffs and the mean radius of the short straight chords between them.
import {ExtrudeGeometry,Matrix4,Shape} from 'three'
import {questOrigin} from '../../src/station/quest'
import {railOutline} from '../../src/station/rail-section'
import {Fixture,Worksite,V,Y,Z,tau,aluminum,steel,seal,type XYZ} from './machine'

const radius=.768,height=1.0925

function extrusion(b:Fixture){
  // Sweep the same dog-bone cross section as the straight handholds.
  // Here the 38 mm wide face runs perpendicular to the plane of the hatch.
  const ring=railOutline.map(([w,h])=>[radius+h*1.25,height+w]).reverse()
  const rows:XYZ[][]=[]
  for(let i=-60;i<=60;i++){
    const a=i*tau/180
    rows.push(ring.map(([r,h])=>[r*Math.sin(a),-r*Math.cos(a),h]))
  }
  b.loft(rows,0xd8ae5a,'anodized')
  // Four exposed arcs. The diagonal tie occupies the first five
  // degrees past the fourth clamp. Keep the hand and hook off it.
  for(let i=-2;i<2;i++){
    const start=i*tau/6+.046+(i===1?tau/72:0),end=(i+1)*tau/6-.046
    const path=Array.from({length:31},(_,k):XYZ=>{
      const a=start+(end-start)*k/30
      return [radius*Math.sin(a),-radius*Math.cos(a),height]
    })
    b.gripPath(path,Z,.0125)
  }
}

function standoff(b:Fixture,end:number){
  // The heel fits over the outside of the D-shaped pressure frame.
  // Two ribs bridge the gap between the plate and the bar clamp.
  b.box([0,-.632,1.002],[.067,.039,.041],aluminum,'metal',.004)
  b.box([0,-.672,1.015],[.06,.065,.026],0x898e91,'metal',.004)
  const shape=new Shape()
  shape.moveTo(-.657,1.021)
  for(const [y,z] of [[-.688,1.009],[-.707,1.013],[-.779,1.073],[-.766,1.097],
    [-.748,1.096],[-.687,1.039],[-.666,1.032]])shape.lineTo(y,z)
  shape.closePath()
  const rib=new ExtrudeGeometry(shape,{depth:.009,bevelSize:.0017,bevelThickness:.0017,bevelSegments:2})
  for(const sign of [-1,1]){
    const x=.019*sign
    b.piece(rib,new Matrix4().makeBasis(Y,Z,Y.clone().cross(Z)).setPosition(x-.0045,0,0),0x9d9f9d,'metal')
    b.bolt(x,-.63,1.0225,.007)
  }
  b.box([0,-radius,height],[.057,.031,.043],seal,'rubber',.004)
  b.box([0,-radius,height],[.051,.041,.048],0x8f9597,'metal',.0045)
  for(const x of [-.013,.013])b.bolt(x,-radius,height+.024,.0066)
  if(end)b.box([end*.026,-radius,height],[.004,.033,.042],0x73797c,'metal',.0016)
}


// The diagonal strap in STS-127 runs from the right-hand clamp to the
// end of the straight rail on the equipment tray. Use folded webbing
// round two pins, clear of the gripping surface.
function tie(b:Fixture){
  const a=65*tau/360
  const top:XYZ=[.0031+.81*Math.sin(a),.0023-.81*Math.cos(a),height]
  const end:XYZ=[.901,-.659,.609]
  const delta=V(end).sub(V(top)),len=delta.length()
  b.at([.0031,.0023,0],()=>{
    b.box([0,-radius,height],[.033,.039,.046],0x919392,'metal',.003)
    b.bolt(0,-radius,height+.023,.0066)
  },[0,0,a])
  b.turn([.917,-.681,.607],[[.006,-.012],[.013,-.012],[.015,-.01],
    [.015,.009],[.013,.011],[.006,.011],[.006,-.012]],0x9a855e,24)
  const normal=delta.normalize()
  b.face(top,normal,Z,()=>{
    const xaxis=Z.clone().cross(normal).normalize()
    const frame=new Matrix4().makeBasis(xaxis,normal.clone().cross(xaxis),normal).setPosition(...top).invert()
    const ends:[XYZ,XYZ]=[[.0031+radius*Math.sin(a),.0023-radius*Math.cos(a),height],[.917,-.681,.607]]
    for(const [i,z] of [0,len].entries()){
      b.rod([-.023,0,z],[.023,0,z],.0046,aluminum,'metal',20)
      const local=V(ends[i]).applyMatrix4(frame)
      for(const s of [-1,1]){
        b.rod([.018*s,0,z],[local.x+.01*s,local.y,local.z],.0046,steel,'metal',14)
        b.rod([.014*s,0,z],[.021*s,0,z],.0084,steel,'metal',18)
      }
    }
    const tape=0xcac9bd
    b.box([0,.006,len/2],[.026,.003,len],tape,'soft',.0011)
    for(const j of [1,-1]){
      const base=j===1?0:len
      b.box([0,-.005,base+j*.029],[.025,.003,.058],tape,'soft',.001)
      const path:XYZ[][]=[]
      for(let i=0;i<=12;i++){
        const t=Math.PI*i/12
        const v=(x:number,r:number):XYZ=>[x,.0005+Math.cos(t)*r,base-j*Math.sin(t)*r]
        path.push([v(-.013,.004),v(-.013,.007),v(.013,.007),v(.013,.004)])
      }
      b.loft(path,tape,'soft')
      b.box([0,.0004,base+.048*j],[.028,.016,.019],0xa7a89c,'soft',.002)
    }
    b.detail(()=>{
      for(const x of [-.011,.011])b.rod([x,.0076,.015],[x,.0076,len-.015],.00055,0x9b9c95,'soft',6)
    })
  })
}

export function exitRail(){
  const site=new Worksite('Quest exit rail')
  site.add(0,b=>b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    tie(b)
    b.at([.0031,.0023,0],()=>{
      extrusion(b)
      for(let i=-2;i<=2;i++)b.at([0,0,0],()=>{
        standoff(b,Math.abs(i)===2?Math.sign(i):0)
      },[0,0,i*tau/6])
    })
  }))
  return site
}
