// The insulated line running from the Z1 side of the truss back around
// the lab is a continuous pentagonal sweep in USLab_Details_Straps.
import {readFileSync} from 'node:fs'
import {CatmullRomCurve3,MathUtils,type Vector3} from 'three'
import {type Fixture,type XYZ,V,X,Z,aluminum,silver,steel,seal,champagne,tau,white} from './machine'
import {cableSections} from './sections'

function route(){
  const line:{radius:number;points:XYZ[]}=JSON.parse(readFileSync('.work/destiny-line.json','utf8'))
  const points=line.points.map(V)
  if(points[0].x>points[points.length-1].x)points.reverse()
  if(points.length!==131)throw new Error('Expected 131 sections in the Destiny umbilical')
  // The survey has a loose end at Z1 and runs through the working
  // envelope of the handholds. Retain its bends along the truss, but
  // route the two local detours in the frames of the actual panels.
  const smooth=MathUtils.smoothstep
  for(let i=0;i<=18;i++){
    const w=1-smooth(i,8,18)
    points[i].x+=.082*w
    points[i].z+=.137*w
  }
  // Follow the back of the Z1 tray between the two ribs. Coordinates
  // are across, height and length relative to the inclined panel.
  const z1:XYZ[]=[
    [-.027,-.191,-1.11],
    [.018,-.223,-1.078],[.04,-.244,-1.042],[.068,-.25,-.985],
    [.092,-.249,-.951],[.113,-.243,-.9],[.136,-.238,-.833],
    [.155,-.238,-.744],[.17,-.238,-.677],[.18,-.238,-.63],[.19,-.238,-.579],
    [.201,-.238,-.532],[.214,-.238,-.36],[.219,-.238,-.17],[.22,-.238,.012],[.219,-.238,.193],
    [.212,-.241,.373],[.208,-.245,.491],[.206,-.249,.545],[.204,-.252,.592],
    [.203,-.254,.651],[.202,-.256,.694],[.203,-.256,.773],[.208,-.25,.867],
    [.221,-.238,.944],[.251,-.226,1.001],[.317,-.221,1.048],
  ]
  z1.forEach(([s,h,z],i)=>points[i+25].set(-2.74+(s+h)*Math.SQRT1_2,-1.88+(h-s)*Math.SQRT1_2,z))
  // Pass between the pairs of handholds, then cross to Destiny. Use
  // axial position, radius and angle around their shared centreline.
  const bridge:XYZ[]=[
    [-2.795,2.672,25],[-2.846,2.494,29],[-2.894,2.37,33],[-2.918,2.316,37],
    [-2.921,2.316,41],[-2.921,2.336,44],[-2.916,2.362,46.5],[-2.893,2.398,48],
    [-2.846,2.44,49],[-2.772,2.476,49.65],[-2.676,2.50,50],[-2.573,2.51,50],
    [-2.45,2.51,50],[-2.32,2.51,50],[-2.19,2.51,50],[-2.06,2.51,50],
    [-1.944,2.51,50],[-1.84,2.51,50.3],[-1.732,2.51,50.9],[-1.645,2.51,52],
    [-1.578,2.506,53.8],[-1.55,2.498,55.9],[-1.55,2.49,58.6],[-1.565,2.481,61.1],
    [-1.586,2.469,63.5],[-1.610,2.457,65.7],[-1.639,2.445,67.8],[-1.664,2.436,69.3],
    [-1.681,2.434,70.4],[-1.689,2.432,71.13],[-1.694,2.432,71.82],
  ]
  bridge.forEach(([x,r,angle],i)=>{
    const a=MathUtils.degToRad(angle)
    points[52+i].set(x,-4.85+r*Math.cos(a),r*Math.sin(a))
  })
  // Follow the raised blanket, dropping back down to the shield at
  // the last bend. Leave room to push away from the two lab grips.
  for(let i=83;i<points.length;i++){
    const p=points[i],w=smooth(i,78,86)*(1-smooth(i,114,128))
    const radius=2.445-.099*smooth(i,85,94)-.088*smooth(i,97,105)
    const scale=1+(radius/Math.hypot(p.y+4.85,p.z)-1)*w
    const end=smooth(i,109,128)
    p.x+=(-1.753+.073*smooth(i,100,108)-p.x)*w-.368*end
    p.y=-4.85+(p.y+4.85)*scale+.1325*end
    p.z=p.z*scale+.267*end
  }
  // Relax the tight bends at the splice points before seating the
  // five clamps. Both ends stay pinned to the elbows.
  points.unshift(V([-3.448,-2.314,-1.253]),V([-3.354,-2.313,-1.317]),
    V([-3.312,-2.302,-1.382]),V([-3.258,-2.31,-1.419]))
  const relax=(start:number,end:number,passes:number)=>{
    for(let pass=0;pass<passes;pass++){
      const before=points.slice(start-1,end+2).map(p=>p.clone())
      for(let j=0;j<=end-start;j++)points[start+j].lerp(before[j].add(before[j+2]).multiplyScalar(.5),.5)
    }
  }
  relax(1,33,3)
  relax(1,27,15)
  relax(51,62,4)
  const path=new CatmullRomCurve3(points)
  const frames=cableSections(path,points.map((_,k)=>k/(points.length-1)))
  return {frames,path,r:line.radius}
}

function elbow(b:Fixture,center:XYZ,n:Vector3,end:Vector3){
  b.face(center,n,X,()=>{
    b.panel([0,0,.002],[.089,.093,.009],steel,.009,.001,'anodized')
    b.panel([0,0,.007],[.084,.088,.004],silver,.008,.001,'metal')
    b.corners([0,0,.009],.064,.069,.005)
    b.turn([0,0,0],[[.029,.008],[.029,.015],[.027,.017],[.021,.017],[.021,.042],
      [.0235,.044],[.0235,.077],[.018,.086],[0,.086]],aluminum)
    b.disc([0,0,.025],.023,.011,champagne,'anodized',12)
    b.disc([0,0,.087],.013,.005,steel)
    b.bolt(0,0,.0895,.006)
  })
  const head=V(center).addScaledVector(n,.068)
  b.axis(head.toArray(),end.toArray(),h=>{
    b.turn([0,0,0],[[.019,.006],[.019,.03],[.021,.032],[.021,.046],[.019,.048],
      [.016,.048],[.016,h-.005],[.015,h-.002],[.014,h-.002]],steel)
    b.turn([0,0,0],[[.016,h-.012],[.017,h-.01],[.017,h+.006],[.014,h+.012],[.012,h+.012]],seal,20,'rubber')
    b.detail(()=>{
      for(let k=0;k<24;k++){
        b.at([0,0,0],()=>b.rod([.0209,0,.033],[.0209,0,.045],.00088,silver,'metal',6),[0,0,k*tau/24])
      }
      b.disc([0,0,.028],.0198,.0023,champagne)
    })
  })
}

// Short standoffs land on the nearest flat part of each panel. Their
// split clamps follow the local tangent rather than the panel normal.
function clamp(b:Fixture,center:XYZ,n:Vector3,p:Vector3,axis:Vector3){
  b.face(center,n,axis,()=>{
    b.panel([0,0,.002],[.065,.039,.008],silver,.006,.001,'metal')
    for(const side of [-1,1])b.bolt(side*.023,0,.006,.004)
  })
  const stem=V(center).addScaledVector(n,.004)
  b.rod(stem.toArray(),p.toArray(),.008,steel)
  b.face(p.toArray(),axis,n,()=>{
    b.turn([0,0,0],[[.012,-.013],[.014,-.013],[.015,-.012],[.015,.012],[.014,.013],[.012,.013]],
      seal,18,'rubber')
    b.turn([0,0,0],[[.014,-.009],[.017,-.008],[.017,.008],[.014,.009]],champagne,20)
    b.panel([0,.017,0],[.016,.007,.017],silver,.002,.0008,'metal')
    b.bolt(0,.0205,0,.0036,V([0,1,0]))
  })
}

export function labLine(b:Fixture){
  const {path,frames,r}=route()
  const sides=18
  let d=0
  const rows=frames.map(({at,x,y},i)=>{
    if(i)d+=frames[i-1].at.distanceTo(at)
    return Array.from({length:sides},(_,j)=>{
      const a=tau*j/sides+.25*Math.sin(2.9*d)+.36*d
      const crease=.021*Math.sin(a*3+23*d)+.012*Math.sin(a*5-38*d)
      const radius=r*(1+crease+(j===0||j===1?.034:0))
      return at.clone().addScaledVector(x,radius*Math.cos(a)).addScaledVector(y,radius*Math.sin(a)).toArray()
    })
  })
  b.loft(rows,(_,j)=>j===0?0xc6c1b3:0xdedcd4,'soft')
  elbow(b,[-3.492,-2.24543,-1.205],V([0,-1,0]),path.points[0])
  elbow(b,[-1.115,-6.75765,1.115],V([.0002,-.8606,.5094]).normalize(),path.points[path.points.length-1])
  for(const [i,center,n] of [
    [41,[-2.72029,-2.16293,-.36],[-.6947,-.7193,.0006]],
    [45,[-2.72174,-2.16155,.373],[-.6946,-.7194,-.0008]],
    [60,[-2.91293,-3.15353,1.43876],[0,.7414,.671]],
    [92,[-1.753,-4.5129,2.31476],[0,0,1]],
    [125,[-1.58386,-6.74004,1.14491],[.0002,-.8606,.5094]],
  ] as [number,XYZ,XYZ][]){
    clamp(b,center,V(n).normalize(),path.points[i],path.getTangent(i/(path.points.length-1)))
  }
  b.detail(()=>{
    for(const i of [8,22,31,48,55,63,69,77,86,95,106,114,128]){
      const n=path.getTangent(i/(path.points.length-1))
      b.face(path.points[i].toArray(),n,Math.abs(n.x)<.9?X:Z,()=>{
        const w=i===55||i===95?.014:.0045
        b.turn([0,0,0],[[.01,-w],[.0136,-w],[.014,-w+.001],[.014,w-.001],[.0136,w],[.01,w]],
          w>.01?white:0xb5a789,18,'braid')
        if(w>.01)b.hoop([0,0,w-.003],.014,.0005,champagne,'braid',18)
      })
    }
  })
}
