// The Kibo experiment airlock projects through the port bulkhead.
// Coordinates are relative to the base of its outer barrel. X points
// aft, Y toward zenith and Z out across the exposed facility.
import {Fixture,Worksite,V,Y,Z,tau,silver,aluminum,steel,charcoal,seal,brass,type XYZ} from './machine'

const enamel=0xd2d1c8,frame=0xbebcb2,panel=0xcacac4,both=[-1,1]
const doorX=-.057,doorY=-.005,front=.481
const steps=144

function barrel(r:number,z:number){
  return Array.from({length:steps},(_,i):XYZ=>{
    const a=tau*i/steps,s=Math.sin(a)
    // The lower chord clears the exposed facility berthing mechanism.
    const d=s<0?Math.min(r,(r-.066)/-s):r
    return [d*Math.cos(a),d*s,z]
  })
}

// Intersect a radial section with the straight sides or the corner arc.
// All the shoulders use the same angular stations, down to the door seal.
function edge(x:number,y:number,k:number,angle:number):XYZ{
  const c=Math.cos(angle),s=Math.sin(angle),u=Math.abs(c),v=Math.abs(s)
  let d=Math.min(x/u,y/v)
  x-=k
  y-=k
  if(u*d>x&&v*d>y)d=x*u+y*v+Math.sqrt(Math.max(0,k*k-(x*v-y*u)**2))
  return [doorX+d*c,doorY+d*s,0]
}
function rim(x:number,y:number,k:number,z:number){
  return Array.from({length:steps},(_,i)=>{
    const p=edge(x,y,k,tau*i/steps)
    p[2]=z
    return p
  })
}

function drum(b:Fixture){
  const shell=[
    [.829,-.011],[.859,-.004],[.861,.011],[.861,.017],[.854,.022],
    [.854,.027],[.861,.034],[.861,.443],[.855,.45],[.855,.458],
    [.863,.463],[.863,.474],[.856,front],
  ]
  b.loft(shell.map(([r,z])=>barrel(r,z)),i=>{
    if(i===4||i===8)return seal
    if(i===6)return 0xa5a69f
    return i===10?frame:aluminum
  },c=>c===seal?'rubber':c===0xa5a69f?'machined':'paint')
  // The skin ends on the edge of the portal. Keep the face planar
  // around the five handrails retained from element 215.
  b.loft([barrel(.856,front),barrel(.841,front),barrel(.831,front),
    rim(.469,.519,.161,front),rim(.417,.469,.143,front),rim(.405,.453,.126,front)],
    i=>i===0?frame:i===3?panel:enamel,'paint')
  b.loft([rim(.405,.453,.126,front),rim(.398,.446,.12,front+.001),
    rim(.391,.439,.114,front),rim(.388,.436,.111,front-.003),
    rim(.384,.432,.108,front-.007),rim(.374,.42,.103,.446),
    rim(.367,.415,.099,.439),rim(.35,.398,.09,.438),rim(.35,.398,.084,.41)],
    i=>i<2?silver:i===2?charcoal:i<5?0xa09986:seal,'anodized')
  b.detail(()=>{
    for(let i=0;i<12;i++){
      const a=tau*(i+.5)/12
      const side=(z:number,d:number)=>{
        const p=edge(.418,.465,.133,a+d)
        p[2]=z
        return p
      }
      const far=(z:number,d:number):XYZ=>[.828*Math.cos(a+d),.78*Math.sin(a+d),z]
      const z=front+.00046
      b.quad(side(z,-.0025),far(z,-.002),far(z,.002),side(z,.0025),0x8d8b84)
      for(const s of both){
        const [x,y]=side(front,.018*s)
        b.disc([x,y,front+.001],.005,.0026,steel,'metal',8)
      }
    }
    for(let i=0;i<72;i++){
      const a=i*tau/72,x=.82*Math.cos(a),y=.82*Math.sin(a)
      if(y>-.766)b.disc([x,y,front+.0006],.0039,.0018,0x807e75,'metal',7)
    }
  })
}

function hatch(b:Fixture){
  // The inner shoulder, gasket and inset rectangular door are offset
  // from the cylinder axis. The exposed edge projects beyond the face.
  b.loft([rim(.351,.399,.09,.408),rim(.351,.399,.09,.432),
    rim(.344,.392,.085,.438),rim(.326,.384,.08,.438),
    rim(.321,.38,.078,.441),rim(.313,.375,.073,.439),rim(.311,.372,.071,.43)],
    i=>i<3?0x565550:0x383734,'rubber')
  b.loft([rim(.313,.374,.075,.416),rim(.313,.374,.075,.44),
    rim(.302,.365,.065,.452),rim(.296,.357,.059,.46),
    rim(.289,.35,.056,.465),rim(.285,.345,.054,.484),
    rim(.279,.338,.048,.493),rim(.273,.332,.042,.495),rim(.27,.329,.04,.49)],
    i=>i===2?brass:i===3?frame:i<5?silver:enamel,'paint')
  b.at([doorX,doorY,0],()=>{
    b.panel([0,0,.47],[.563,.68,.043],panel,.038,.003)
    // The central seam, two small inspection patches and the latch
    // adjustments are visible even with the slide table retracted.
    b.panel([0,-.003,.4915],[.514,.004,.0018],frame,.001,.0003)
    for(const x of [-.202,.202])for(const y of [-.27,.27]){
      b.disc([x,y,.492],.014,.004,0x898981,'anodized',20)
      b.disc([x,y,.495],.009,.004,brass,'machined',6)
      b.disc([x,y,.497],.004,.001,seal,'rubber',6)
    }
    for(const s of both){
      b.panel([s*.185,.048,.493],[.057,.106,.004],aluminum,.004,.0008)
      b.disc([s*.185,.071,.497],.011,.005,steel,'machined',12)
      b.disc([s*.185,.071,.5],.006,.002,seal,'metal',6)
      b.detail(()=>{
        b.corners([s*.185,.048,.495],.042,.087,.0035)
        b.tag([s*.185,.033,.4955],.043,.012,'JEM','alloy')
      })
    }
    b.detail(()=>{
      for(const s of both){
        for(let i=-4;i<=4;i++)b.disc([s*.261,.069*i,.492],.003,.0019,steel,'metal',8)
        for(let i=-3;i<=3;i++)b.disc([.064*i,s*.319,.492],.003,.0019,steel,'metal',8)
      }
    })
  })
  // The launch retainers and rounded guide shoes sit just outside the
  // throat. They never follow the nearby moving window covers.
  for(const s of both){
    for(const y of [-.242,-.096,.174,.255])b.at([doorX+s*.402,doorY+y,front],()=>{
      b.panel([0,0,.003],[.048,.028,.008],0x9b9486,.004,.001,'anodized')
      b.rod([-.004,-.017,.008],[-.004,.017,.008],.006,brass,'machined',12)
      b.detail(()=>{
        for(const x of [-.017,.017])b.disc([x,0,.008],.0042,.004,steel,'metal',6)
      })
    },[0,0,s>0?0:Math.PI])
    for(const x of [-.187,.187])b.at([doorX+x,doorY+s*.451,front],()=>{
      b.panel([0,0,.004],[.077,.053,.01],silver,.006,.001,'metal')
      b.panel([0,0,.013],[.042,.016,.011],brass,.004,.001,'anodized')
      for(const i of both)b.disc([.029*i,0,.01],.005,.005,steel,'metal',6)
    })
  }
}

function panels(b:Fixture){
  for(let i=0;i<12;i++){
    const a=tau*i/12,n=V([Math.cos(a),Math.sin(a),0])
    if(n.y<-.91)continue
    b.face(n.clone().multiplyScalar(.861).toArray(),n,Z,()=>{
      b.box([0,.239,.0002],[.003,.404,.0011],0x686863,'paint')
      b.detail(()=>{
        for(const y of [.048,.114,.209,.304,.386,.434])for(const s of both){
          b.disc([.009*s,y,.0008],.0036,.002,0x656563,'metal',8)
        }
      })
    })
    const angle=a+tau/24,normal=V([Math.cos(angle),Math.sin(angle),0])
    if(normal.y<-.91)continue
    b.face(normal.clone().multiplyScalar(.861).toArray(),normal,Z,()=>{
      // Short identification strips follow the curvature of the barrel.
      if(Math.abs(normal.x)>.9){
        b.detail(()=>{
          const w=.137
          b.panel([0,.186,-.0003],[w,.033,.004],0xd1cdbf,.003,.0005)
          b.tag([0,.186,.0021],w-.008,.024,'JPM A/L','alloy')
        })
      }
      for(const z of [.091,.345]){
        b.disc([0,z,.001],.009,.004,0x636562,'anodized',12)
        b.detail(()=>{
          for(const s of both)for(const d of both)b.disc([.014*s,z+.014*d,0],.0034,.002,steel,'metal',8)
          b.disc([0,z,.003],.005,.003,aluminum,'metal',6)
        })
      }
    })
  }
}

// JEMRMS alignment plate. The tip is in front of the ring, so their
// registration changes with the observer's line of sight.
function target(b:Fixture){
  const pale=0xf2f1e5
  b.at([-.071,.843,.487],()=>{
    b.panel([0,0,0],[.3,.15,.013],silver,.005,.001,'machined')
    b.panel([0,0,.007],[.278,.129,.003],0x0b0c0e,.002,.0004)
    b.turn([0,0,0],[[.021,.008],[.021,.0093],[.012,.0093],[.012,.008]],pale,36,'paint')
    b.rod([0,0,.008],[0,0,.101],.005,seal,'anodized',16)
    b.disc([0,0,.102],.006,.003,pale,'paint',16)
    for(const s of both){
      b.disc([s*.109,0,.009],.005,.0018,pale,'paint',12)
      b.disc([0,s*.054,.009],.0048,.0018,pale,'paint',12)
      for(const t of both)b.disc([s*.033,t*.033,.009],.0033,.0018,pale,'paint',10)
      b.panel([s*.104,-.044,-.015],[.028,.064,.021],steel,.002,.0006,'metal')
      b.detail(()=>b.disc([s*.143,-.067,.007],.0035,.004,charcoal,'metal',6))
    }
  })
}

export function jemAirlock(){
  const site=new Worksite('Kibo experiment airlock')
  const mount=(b:Fixture,draw:()=>void)=>b.face([10.951,-5.237,-12.167],Z.clone().negate(),Y,draw)
  site.add(240,b=>mount(b,()=>{
    drum(b)
    panels(b)
    hatch(b)
  }))
  site.add(218,b=>mount(b,()=>target(b)))
  return site
}
