// Kibo's outboard pressure bulkhead. Each port is built in the same
// frame, with X pointing at its drive, Y along the pin and Z into space.
import {jemPorts,jemShield} from '../../src/station/kibo-shutters'
import {kiboGlass} from '../../src/station/window-layout'
import {Fixture,Worksite,aluminum,brass,charcoal,gold,silver,steel,tau,type XYZ} from './machine'

const {arm,lift,arc}=jemShield
const radius=kiboGlass.radius,cloth=0xdcdcd2,tape=0xf0efe7,hem=0xbdbbac
const orange=0xb46323

function port(b:Fixture){
  // Bridge the original skin and the top of the shallow optical stack.
  // Leave the entire bore forward of the debris pane free of geometry.
  b.turn([0,0,0],[[.348,-.07],[.352,-.06],[.352,-.023],[.346,-.016],[.317,-.016],
    [.31,-.01],[.298,-.01],[.298,-.065]],silver,96,'machined')
  b.turn([0,0,0],[[.34,-.017],[.34,-.012],[.327,-.009],[.32,-.005],[.318,.009],
    [.314,.014],[.301,.014],[.301,-.004],[.285,-.004],[.285,-.021]],0xb1ab99,96,'anodized')
  b.turn([0,0,0],[[.305,-.01],[.305,.005],[.301,.009],[.281,.009],[.278,.006],
    [.265,.006],[.263,.002],[radius,.002],[radius,-.01]],0x363632,112,'rubber')
  b.turn([0,0,0],[[.298,.008],[.298,.012],[.294,.014],[.275,.014],[.272,.011],
    [.272,.006]],aluminum,112,'machined')
  b.disc([0,0,-.007],radius+.004,.014,0x13252b,'window',112)
  for(let i=0;i<24;i++){
    const a=tau*(i+.5)/24,x=.285*Math.cos(a),y=.285*Math.sin(a)
    b.disc([x,y,.014],.006,.0016,0x66635d,'metal',10)
    b.detail(()=>b.disc([x,y,.015],.0042,.0027,steel,'machined',6))
  }
  // The launch ties have been released. Only the three little keepers
  // below the edge of the jacket remain fastened to the barrel.
  for(const a of [Math.PI,.33*Math.PI,-.33*Math.PI]){
    b.at([0,0,0],()=>{
      b.panel([.339,0,-.012],[.056,.035,.01],steel,.004,.001,'machined')
      b.panel([.352,0,.004],[.024,.034,.026],0x9b9c98,.003,.001,'machined')
      b.rod([.352,-.019,.017],[.352,.019,.017],.008,charcoal,'metal',12)
      b.detail(()=>b.disc([.323,0,-.005],.005,.005,brass,'metal',6))
    },[0,0,a])
  }
}

// Two fixed bearings straddle the short moving barrel. The long gold
// handle and the orange drive housing are on the stationary side.
function drive(b:Fixture){
  b.panel([arm,0,-.047],[.118,.214,.024],steel,.019,.003,'machined')
  b.panel([arm,0,-.03],[.101,.199,.014],silver,.014,.002)
  for(const s of [-1,1]){
    const y=s*.069
    b.panel([arm,y,-.01],[.075,.055,.032],0xa69170,.009,.002,'anodized')
    b.panel([arm,y,.027],[.054,.039,.061],silver,.008,.002,'machined')
    b.rod([arm,s*.04,lift],[arm,s*.089,lift],.028,orange,'anodized',24)
    b.rod([arm,s*.088,lift],[arm,s*.096,lift],.022,brass,'machined',20)
    b.rod([arm,s*.096,lift],[arm,s*.102,lift],.013,charcoal,'metal',8)
    b.detail(()=>{
      for(const x of [-.031,.031])b.disc([arm+x,y,.008],.005,.005,steel,'metal',6)
      b.rod([arm,s*.07,lift],[arm,s*.074,lift],.029,gold,'machined',24)
      for(const x of [-.037,.037])b.bolt(arm+x,s*.089,-.023,.005)
    })
  }
  b.rod([arm,-.048,lift],[arm,.048,lift],.01,steel,'machined',20)
  // Set the lever on the wall side of the journal. With the shield
  // parked the returning hem passes directly above it.
  const lever=.024
  b.panel([arm+.039,.063,lever],[.044,.032,.019],brass,.004,.001,'anodized')
  b.rod([arm+.056,-.081,lever],[arm+.056,.142,lever],.008,gold,'anodized',12)
  for(const y of [-.081,.142]){
    b.rod([arm+.056,y-.004,lever],[arm+.056,y+.004,lever],.01,orange,'metal',12)
  }
  b.tube([[arm,-.074,.012],[arm,-.096,.007],[arm,-.115,-.011],
    [arm,-.127,-.032],[arm,-.127,-.054]],.01,hem,.015,'braid',12)
}

// Smaller folds gather against the stitched binding. Broad diagonal
// ripples cross both faces, with a tight crease above the drive strap.
function jacket(b:Fixture,pane:number,s:number){
  const profile=[
    [.361,.015,0],[.362,.02,.19],[.357,.024,.35],[.346,.024,.28],
    [.342,.023,.22],[.336,.025,.33],[.322,.027,.62],[.3,.027,.86],
    [.278,.028,1],[.244,.027,1],[.21,.027,1],[.174,.028,1],
    [.135,.027,1],[.098,.027,.92],[.063,.027,.7],[.033,.027,.52],[.009,.027,.14],
  ]
  const rows=profile.map(([r,h,w])=>Array.from({length:96},(_,i):XYZ=>{
    const a=i*tau*s/96,k=r/jemShield.rim
    const pleats=Math.sin(29*a-23*r+pane)+.67*Math.sin(19*a+49*r+2*s)
    const d=r+.0015*w*k*pleats
    const x=d*Math.cos(a),y=d*Math.sin(a)
    const tuck=Math.max(0,-Math.cos(3*a))**18
    const ridge=x>0&&s>0?.004*Math.exp(-730*y*y)*Math.min(1,x*6):0
    const billow=.0026*Math.sin(31*y-16*x+s+pane)+.0019*Math.sin(38*x+27*y-2.3*pane)+
      .001*Math.sin(66*y-61*x+4*pane)+k*k*(.0018*pleats-.006*tuck)
    return [x,y,s*(h+w*(billow+ridge))]
  }))
  b.loft(rows,i=>i===2?tape:i===3?hem:cloth,'soft',undefined,cloth)
}

function shield(b:Fixture,pane:number){
  b.turn([0,0,0],[[.352,-.018],[.362,-.018],[jemShield.rim,-.013],
    [jemShield.rim,.013],[.362,.018],[.352,.018]],0x676359,96,'rubber')
  for(const s of [-1,1])jacket(b,pane,s)
  // Wrapped rib, clevis and open bore through the rotating knuckle.
  b.panel([.347,0,0],[.095,.064,.038],silver,.007,.002,'machined')
  b.panel([.291,0,.024],[.151,.065,.022],cloth,.011,.003,'soft')
  b.panel([.224,0,.029],[.14,.052,.012],tape,.017,.004,'soft')
  b.axis([arm,-.037,0],[arm,.037,0],h=>{
    b.turn([0,0,0],[[.011,0],[.02,0],[.023,.003],[.023,h-.003],
      [.02,h],[.011,h],[.011,0]],orange,24,'anodized')
  })
  for(const s of [-1,1]){
    b.panel([.377,.022*s,.011],[.04,.014,.023],brass,.003,.001,'machined')
    b.disc([.367,.022*s,.024],.005,.005,steel,'metal',6)
  }
  // Keep the binding and snaps in the same draw as the moving lid.
  for(const s of [-1,1]){
    b.tube([[.163,.018*s,.034],[.234,.019*s,.035],[.299,.02*s,.036],
      [.332,.023*s,.036],[.36,.022*s,.032]],.0017,hem,.006,'soft',6)
  }
  for(let i=0;i<15;i++){
    const a=tau*(i+.5)/15
    b.disc([.352*Math.cos(a),.352*Math.sin(a),.024],.0032,.003,hem,'metal',8)
  }
}

export function jemWindows(){
  return jemPorts.flatMap(({center,outward,axis,element,port:name,lid},pane)=>{
    const fixed=new Worksite(name),cover=new Worksite(lid)
    fixed.add(240,b=>b.face(center.toArray(),outward,axis,()=>{
      port(b)
      drive(b)
    }))
    cover.add(element,b=>b.face(center.toArray(),outward,axis,()=>{
      b.at([arm,0,lift],()=>b.at([-arm,0,0],()=>shield(b,pane)),[0,arc,0])
    }))
    return [fixed,cover]
  })
}
