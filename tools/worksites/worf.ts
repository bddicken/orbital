// US laboratory nadir port. In this frame X is forward, Y is starboard
// and Z points at Earth. Dimensions are measured from the MMOD shield.
import {worf} from '../../src/station/worf'
import {Fixture,Worksite,Y,Z,steel,silver,seal,aluminum,charcoal,tau,type XYZ} from './machine'

const {radius,arm,lift,glass}=worf
const cloth=0xddd9ca,binding=0xf1ede1,web=0xcac2ad
const both=[-1,1]

// The outer edge of the insulation runs downhill on both sides of the
// cylindrical shell. Gather the inner seam against the round barrel.
function skirt(b:Fixture){
  const section=[
    [.458,-.046,1,0],[.462,-.003,1,.4],[.454,.008,1,.69],
    [.433,.013,.82,.75],[.386,.027,.32,1],[.353,.043,0,.93],
    [.345,.044,0,.55],[.338,.041,0,.36],[.335,.035,0,.19],[.33,.008,0,0],
  ]
  b.loft(section.map(([r,h,curve,w])=>Array.from({length:112},(_,i):XYZ=>{
    const a=tau*i/112,s=Math.sin(a),c=Math.cos(a)
    const pleat=Math.sin(19*a+31*r)+.44*Math.sin(41*a-35*r)+.63*Math.sin(8*a-48*r)
    const d=r+w*(.006*pleat+.002*Math.sin(13*a))
    const join=Math.max(0,Math.cos(8*a))**12
    const z=h-curve*(.012+.24*(r*s)**2)+w*(.005*pleat-.008*join)
    return [d*c,d*s,z]
  })),i=>i===2||i===6?binding:i===7?web:cloth,'soft')
  b.turn([0,0,0],[[.337,-.034],[.337,.021],[.328,.028],[.318,.028],[.318,.004]],charcoal,96,'anodized')
  b.detail(()=>{
    for(let i=0;i<16;i++){
      const a=tau*(i+.5)/16,x=.443*Math.cos(a),y=.443*Math.sin(a)
      b.disc([x,y,-.004-.221*y*y],.005,.006,web,'soft',10)
    }
  })
}

function viewport(b:Fixture){
  skirt(b)
  // The outer debris pane is reflective from a spacewalk. The inner
  // pane and the interior view replace it on the cabin side of the cut.
  b.disc([0,0,glass-.006],radius+.004,.012,0x101d21,'window',112)
  b.turn([0,0,0],[[.324,0],[.324,.035],[.311,.043],[.28,.043],[.277,.041],
    [.259,.041],[radius,.037],[radius,.018],[.293,.018]],0x262324,112,'rubber')
  b.turn([0,0,0],[[.302,.038],[.302,.045],[.298,.049],[.271,.049],
    [.268,.046],[.268,.039]],0xc4beb0,112,'machined')
  for(let i=0;i<20;i++){
    const a=tau*i/20,x=.289*Math.cos(a),y=.289*Math.sin(a)
    b.turn([x,y,0],[[.008,.0487],[.008,.0505],[.006,.051],[0,.051]],0x403935,12,'anodized')
    b.detail(()=>{
      b.turn([x,y,0],[[.0058,.0505],[.0058,.054],[.003,.054],[.003,.0512],[0,.0512]],0x524c44,6,'metal')
    })
  }
  // Opposed retaining dogs with little steel straps returning over the
  // rubber ring. None crosses the projected clear opening.
  for(const s of both)b.at([0,0,0],()=>{
    b.panel([0,.32,.035],[.077,.05,.023],steel)
    b.panel([0,.299,.05],[.057,.061,.007],silver,.005,.001,'machined')
    for(const x of [-.018,.018])b.disc([x,.312,.055],.0056,.004,seal,'metal',6)
    b.detail(()=>{
      b.panel([0,.289,.054],[.036,.026,.003],0x837759,.004,.0006,'anodized')
      b.tube([[.028,.319,.044],[.045,.332,.05],[.065,.355,.04],[.082,.394,.009]],.004,web,.012,'braid',8)
    })
  },[0,0,s===1?0:Math.PI])
}

// The drive and two stationary cheeks straddle the moving central lug.
// Leave the space between them free all the way to the open stop.
function journal(b:Fixture){
  b.panel([-arm,0,.019],[.108,.175,.056],0x807a69,.012,.003,'anodized')
  b.panel([-arm,0,.048],[.092,.162,.009],silver)
  for(const s of both){
    const y=.052*s
    b.panel([-arm,y,.073],[.048,.028,.053],0xaaaba8,.004,.002,'machined')
    b.rod([-arm,.037*s,lift],[-arm,.068*s,lift],.023,steel,'machined',20)
    b.rod([-arm,.068*s,lift],[-arm,.073*s,lift],.014,seal,'rubber',16)
    b.rod([-arm,.073*s,lift],[-arm,.077*s,lift],.009,silver,'metal',6)
    for(const x of [-.034,.034])b.bolt(-arm+x,y,.0525,.005)
  }
  b.rod([-arm,-.04,lift],[-arm,.04,lift],.009,0x75624a,'machined',20)
  b.panel([-arm,-.102,.045],[.064,.072,.057],0xaea895,.009,.002,'anodized')
  b.tube([[-arm,-.072,lift],[-arm,-.089,lift],[-arm,-.101,.087],[-arm,-.101,.065]],.008,steel,.009)
  b.cable([[-arm,-.127,.047],[-.379,-.169,.042],[-.366,-.203,.031],[-.337,-.231,.018],[-.309,-.251,-.008]],.012,cloth,'soft',18,10)
  b.detail(()=>{
    for(const y of [-.196,-.162])b.at([-.376,y,.037],()=>{
      b.rod([0,-.003,0],[0,.003,0],.013,web,'braid',12)
    },[0,0,.3])
    b.corners([-arm,-.102,.0735],.043,.046,.0035)
  })
}

// Thin blankets are held against both sides of the shield. Radial
// wrinkles pull in towards the snaps, fading into broader central folds.
function blanket(b:Fixture,s:number){
  const profile=[
    [.349,.019,0],[.349,.027,.25],[.34,.032,.38],[.331,.032,.25],
    [.324,.029,.18],[.317,.032,.49],[.298,.034,.91],[.266,.034,1],
    [.227,.033,1],[.197,.034,1],[.146,.034,.86],[.102,.034,.72],
    [.061,.034,.53],[.027,.034,.28],[.007,.034,.05],
  ]
  const rows=profile.map(([r,z,w])=>Array.from({length:88},(_,i):XYZ=>{
    const a=s*tau*i/88,x=r*Math.cos(a),y=r*Math.sin(a)
    const pull=Math.max(0,Math.cos(11*a+s*.6))**8
    const folds=.0022*Math.sin(37*x+23*y+s)+.0019*Math.sin(61*y-22*x)+
      .0009*Math.sin(98*x+54*y)+.0029*Math.sin(32*a-58*r)*(r/.35)**2
    return [x,y,s*(z+w*(folds-.006*pull*(r/.33)**2))]
  }))
  b.loft(rows,k=>k===2?binding:k===3?web:cloth,'soft',undefined,cloth)
  for(let i=0;i<11;i++){
    const a=(i*tau-s*.6)/11
    b.disc([.329*Math.cos(a),.329*Math.sin(a),s*.032],.0044,.005,0x625744,'metal',8)
  }
}

function shield(b:Fixture){
  // The dark rim is visible as a slender line between the bound hems.
  b.turn([0,0,0],[[.339,-.024],[.35,-.024],[worf.rim,-.019],[worf.rim,.019],[.35,.024],[.339,.024]],0x373330,96,'rubber')
  for(const s of both)blanket(b,s)
  // The tongue terminates in the wall of the barrel, clear of the pin.
  b.panel([-.35,0,0],[.038,.062,.024],aluminum,.005,.003,'machined')
  b.axis([-arm,-.033,0],[-arm,.033,0],h=>{
    b.turn([0,0,0],[[.0095,0],[.016,0],[.017,.003],[.017,h-.003],[.016,h],[.0095,h],[.0095,0]],silver,20,'machined')
  })
  for(const s of both){
    b.panel([-.35,.018*s,0],[.039,.016,.033],steel,.003,.001)
    b.disc([-.364,.018*s,0],.005,.04,charcoal,'anodized',6)
  }
}

export function labWindow(){
  const base=new Worksite(worf.port),lid=new Worksite(worf.lid)
  const mount=(b:Fixture,draw:()=>void)=>b.face(worf.center.toArray(),Y.clone().negate(),Z,draw)
  base.add(549,b=>mount(b,()=>{viewport(b);journal(b)}))
  lid.add(548,b=>mount(b,()=>b.at([-arm,0,lift],()=>b.at([arm,0,0],()=>shield(b)),[0,-worf.arc,0])))
  return [base,lid]
}
