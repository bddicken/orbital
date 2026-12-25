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
  // Across and above the inclined Z1 panel, then along its length.
  // Duck under both grip bars, around their feet and over the two ribs.
  const z1:XYZ[]=[
    [-.017,-.15,-1.099],[.03,-.099,-1.05],[.06,-.101,-1.026],[.073,-.115,-.985],
    [.084,-.12,-.951],[.086,-.12,-.9],[.086,-.12,-.833],[.095,-.115,-.744],
    [.121,-.09,-.677],[.141,-.039,-.63],[.154,-.001,-.579],[.17,.001,-.532],
    [.174,.002,-.36],[.17,.001,-.17],[.17,.001,.012],[.17,.001,.193],
    [.17,.001,.373],[.167,.003,.491],[.168,.005,.545],[.149,-.02,.592],
    [.122,-.084,.651],[.047,-.124,.694],[-.081,-.122,.773],[-.082,-.12,.867],
    [-.01,-.114,.925],[.133,-.119,.971],
  ]
  z1.forEach(([s,h,z],i)=>points[i+25].set(-2.74+(s+h)*Math.SQRT1_2,-1.88+(h-s)*Math.SQRT1_2,z))
  // Clear the Unity handholds, then follow the lab cylinder inboard of
  // its EVA rails. The first section lies over a raised blanket.
  for(let i=51;i<=76;i++)points[i].x+=.102*smooth(i,50,53)*(1-smooth(i,67,76))
  for(let i=78;i<128;i++){
    const p=points[i],w=smooth(i,78,86)*(1-smooth(i,114,128))
    const radius=2.445-.099*smooth(i,85,94)-.088*smooth(i,97,105)
    const scale=1+(radius/Math.hypot(p.y+4.85,p.z)-1)*w
    p.x+=(-1.753+.073*smooth(i,100,108)-p.x)*w
    p.y=-4.85+(p.y+4.85)*scale
    p.z*=scale
  }
  // Relax the tight turns at the new termination. Keep the barrel,
  // clamp stations and approach to the first grip fixed.
  points.unshift(V([-3.448,-2.314,-1.253]),V([-3.354,-2.313,-1.317]),
    V([-3.312,-2.302,-1.382]),V([-3.258,-2.31,-1.419]))
  for(let pass=0;pass<18;pass++){
    const end=pass<3?33:27
    const before=points.slice(0,end+2).map(p=>p.clone())
    for(let i=1;i<=end;i++)points[i].lerp(before[i-1].add(before[i+1]).multiplyScalar(.5),.5)
  }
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
  elbow(b,[-.747,-6.88598,.85639],V([0,-.9185,.3953]).normalize(),path.points[path.points.length-1])
  for(const [i,center,n] of [
    [42,[-2.57308,-2.04551,-.17],[-.7188,.6952,0]],
    [92,[-1.753,-4.5129,2.31476],[0,0,1]],
    [122,[-1.55925,-6.76017,1.11089],[.0002,-.8606,.5094]],
  ] as [number,XYZ,XYZ][]){
    clamp(b,center,V(n).normalize(),path.points[i],path.getTangent(i/(path.points.length-1)))
  }
  b.detail(()=>{
    for(const i of [8,22,31,47,55,61,69,77,86,95,106,114,128]){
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
