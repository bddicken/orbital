// Two Strela cranes, one part-way out at Poisk and one stowed at
// Zarya. The shaft axes, collar stations, arm reach and rack positions
// are measured in IGOAL nodes 269 and 567. Use one set of parts for
// both poses, including the three manual drives and the foot restraint.
import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,Matrix4} from 'three'
import {
  Worksite,V,X,Y,Z,steel,silver,aluminum,brass,champagne,seal,charcoal,tau,
  type Fixture,type XYZ,
} from './machine'
import {slab} from './zenith'
import {craneSocket} from './poisk-adapter'

const both=[-1,1],alloy=0xb6aa92,bronze=0x938368,olive=0x948d66,metal=0xa2a4a2
const enamel=0xe4e3da,webbing=0xc58537
const spans=[
  [1.386,1.699,2.211,2.731,3.249,3.768,4.287,4.805,5.324,5.843,6.361,6.88],
  [1.386,1.482,1.514,1.553,1.59,1.628,1.667,1.705,1.743,1.781,1.819,1.858],
]
const radii=[.112,.1027,.0967,.0916,.0868,.0818,.0766,.0717,.0659,.0613,.0561,.0508]

// The safety strap winds as it passes the guides. Interpolate its
// centreline and rotate the two edges around the local tangent. This
// keeps it full width when it turns back on itself in a loose loop.
function ribbon(b:Fixture,points:XYZ[],turn:number,seed:number){
  const path=new CatmullRomCurve3(points.map(V))
  const steps=points.length*3
  const samples=path.getPoints(steps)
  const up=V([1,0,0])
  // Share each pair of edge vertices across the bend. Independent
  // quads leave a sharp lighting crease at every station of the strap.
  const positions:number[]=[],indices:number[]=[]
  for(const [i,p] of samples.entries()){
    const tangent=samples[Math.min(i+1,steps)].clone().sub(samples[Math.max(i-1,0)]).normalize()
    if(Math.abs(up.dot(tangent))>.995)up.copy(Y)
    up.addScaledVector(tangent,-up.dot(tangent)).normalize()
    const x=i/steps
    const wide=up.clone().applyAxisAngle(tangent,turn*x+.39*Math.sin(seed+tau*x))
    for(const s of both)positions.push(...p.clone().addScaledVector(wide,s*.009).toArray())
    const a=2*i
    if(i)indices.push(a-2,a-1,a+1,a-2,a+1,a)
  }
  const strap=new BufferGeometry()
  strap.setAttribute('position',new Float32BufferAttribute(positions,3))
  strap.setIndex(indices)
  strap.computeVertexNormals()
  b.piece(strap,new Matrix4(),webbing,'braid')
  strap.dispose()
}

function telescopes(b:Fixture,stowed:boolean){
  const ends=spans[Number(stowed)]
  for(const [i,to] of ends.entries()){
    const r=radii[i],next=radii[i+1]??.038
    const wide=i===0,h=wide?.014:.007
    const start=i?ends[i-1]+(i===1?.014:.007):.083
    // Each barrel starts at the previous lip. In the stowed pose this
    // hides more than seventeen metres of inner, concentric walls.
    const n=wide?40:28
    const rows=Math.max(1,Math.ceil((to-h-start)/.245))
    b.turn([0,0,0],Array.from({length:rows+1},(_,j)=>[r,start+(to-h-start)*j/rows]),
      wide?aluminum:enamel,n,wide?'machined':'paint')
    const shoulder=r+(wide?.011:.006)
    b.turn([0,0,to],[[r,-h],[shoulder-.002,-h],[shoulder,-h+.002],
      [shoulder,h-.002],[shoulder-.002,h],[next,h]],metal,n,'machined')
    b.detail(()=>{
      b.turn([0,0,to],[[shoulder+.0006,-.002],[shoulder+.0006,.002]],steel,n)
      for(let j=0;j<(wide?8:4);j++)b.at([0,0,to],()=>{
        b.rod([0,shoulder-.002,0],[0,shoulder+.003,0],.0038,silver,'metal',6)
      },[0,0,tau*(j+.5)/(wide?8:4)])
    })
    if(!stowed){
      const v=r+.014
      b.panel([0,-v+.004,to],[.036,.025,.018],champagne,.004,.001,'metal')
      if(!i)continue
      const a=ends[i-1],u=radii[i-1]+.014,mid=(a+to)/2
      if(i%4===3||i===1){
        // The short bays carry an open bight between two collars.
        ribbon(b,[[0,-u,a],[.036,-u-.055,a+.062],[.037,-u-.085,mid],
          [-.017,-v-.044,to-.059],[0,-v,to]],1.9,i)
      }else{
        const hand=i%2?1:-1
        ribbon(b,[[0,-u,a],[.014,-u-.06,a+.06],[hand*.043,-.215,mid+.034],
          [hand*.027,-.313,mid+.08],[-.025*hand,-.39,mid+.014],
          [-.071*hand,-.334,mid-.064],[-.06*hand,-.219,mid-.011],
          [-.019*hand,-v-.051,to-.075],[0,-v,to]],i*.89,i*.7)
      }
    }
  }
}

// Closed hexagonal section with three radial ties. The opposing flats
// remain free for gloves. Their centres are 12.7 mm inside each face.
function hex(r:number):[number,number][]{
  return Array.from({length:6},(_,i)=>[r*Math.cos(i*tau/6),r*Math.sin(i*tau/6)])
}
function carriage(b:Fixture,stowed:boolean){
  const station=stowed?1.6982:6.494
  b.at([0,0,station],()=>{
    const flat=.3175*Math.cos(tau/12),centre=flat-.0127
    // The retracted carriage straddles two steps of the telescope.
    b.turn([0,0,0],[[stowed?.074:.048,-.044],[.161,-.044],[.174,-.038],[.178,-.026],[.178,.026],
      [.174,.038],[.161,.044],[stowed?.062:.048,.044]],metal,40,'machined')
    b.turn([0,0,0],[[.178,-.013],[.181,-.009],[.181,.009],[.178,.013]],steel,36)
    for(const s of both){
      const z=s*.08255
      slab(b,hex(.3175),z-.0127,.0254,aluminum,
        {holes:[hex(.3175-.0254/Math.cos(tau/12))],bevel:.0024,broad:.14,finish:'metal'})
      for(let i=0;i<3;i++)b.at([0,0,z],()=>{
        b.grip([-.119,-centre,0],[.119,-centre,0])
      },[0,0,i*tau/3])
      b.detail(()=>{
        for(let i=0;i<12;i++)b.at([0,0,0],()=>{
          b.rod([0,.142,s*.043],[0,.142,s*.049],.0068,steel,'metal',8)
        },[0,0,i*tau/12])
      })
    }
    for(let i=0;i<3;i++)b.at([0,0,0],()=>{
      b.panel([0,.213,0],[.018,.108,.135],alloy,.005,.001,'metal')
      b.panel([0,.253,0],[.096,.022,.158],silver,.006,.001,'metal')
      b.box([0,.164,0],[.071,.039,.051],steel,'metal')
      for(const s of both)b.face([s*.009,.216,0],X.clone().multiplyScalar(s),Y,()=>{
        b.bolt(.048,.009,0,.006)
        b.bolt(-.048,.009,0,.006)
      })
      b.detail(()=>{
        for(const s of both)b.rod([s*.031,.273,0],[s*.031,.233,0],.007,steel,'metal',8)
      })
    },[0,0,i*tau/3])
    // Cross pin on one of the three ties.
    b.at([0,0,0],()=>{
      b.box([0,.272,0],[.051,.028,.132],bronze,'anodized')
      b.rod([-.093,.282,0],[.093,.282,0],.0085,steel)
      for(const s of both)b.rod([s*.086,.282,0],[s*.102,.282,0],.012,silver)
    },[0,0,tau/3])
  })
}

function coupler(b:Fixture){
  b.turn([0,0,0],[[.036,-.07],[.036,-.019],[.066,-.015],[.07,-.011],
    [.07,.003],[.06,.007],[.045,.007],[.045,.035],[.039,.04],[.03,.04],
    [.029,.031],[.029,.004],[0,.004]],metal,28,'machined')
  b.disc([0,0,.008],.025,.009,seal,'rubber',20)
  b.disc([0,0,.015],.009,.014,brass,'metal',10)
  b.detail(()=>{
    for(let i=0;i<6;i++)b.at([0,0,0],()=>b.bolt(0,.0525,.007,.004),[0,0,tau*i/6])
  })
}

function terminal(b:Fixture,stowed:boolean){
  const tip=stowed?2.0792:7.064
  const start=spans[Number(stowed)][11]+.007
  b.turn([0,0,0],[[.038,start],[.038,tip-.071],[.043,tip-.061],
    [.043,tip+.034],[.035,tip+.047],[0,tip+.047]],silver,28,'machined')
  b.at([0,0,tip],()=>{
    b.panel([0,0,0],[.097,.053,.111],alloy,.012,.002,'metal')
    b.rod([0,-.039,0],[0,.039,0],.028,steel,'metal',24)
    for(const s of both)b.rod([0,s*.038,0],[0,s*.042,0],.016,silver,'metal',8)
    if(!stowed){
      b.face([-.115,0,0],X.clone().negate(),Y,()=>coupler(b))
      b.rod([-.082,0,0],[0,0,0],.03,champagne,'metal',20)
      return
    }
    // The stowed tool has a projecting axial ferrule and two levers.
    b.at([0,0,.076],()=>coupler(b))
    b.turn([0,0,0],[[.03,.094],[.03,.139],[.055,.144],[.056,.169],
      [.045,.175],[.045,.344],[.056,.351],[.056,.368],[.048,.381],
      [.032,.381],[.03,.375],[.03,.345],[0,.345]],steel,28,'machined')
    for(const sign of both){
      b.panel([0,.055*sign,.291],[.026,.036,.157],alloy,.006,.001,'metal')
      b.rod([0,.06*sign,.345],[0,.109*sign,.223],.009,silver)
      b.rod([0,.11*sign,.222],[0,.095*sign,.201],.011,charcoal)
    }
    b.detail(()=>{
      for(const z of [.193,.209,.318,.334])b.disc([0,0,z],.047,.005,silver,'machined',24)
      for(const s of both){
        b.rod([-.028,s*.06,.347],[.025,s*.06,.347],.012,steel)
        b.rod([-.028,s*.053,.239],[.025,s*.053,.239],.009,silver)
      }
    })
  })
}

// A second, short tube is parked in the two cages on the side of the
// fixed barrel. The two cranes carry it in opposite directions.
function rack(b:Fixture,stowed:boolean){
  const h=stowed?.2794:.254
  for(const z of [.1996,.799,1.398]){
    b.turn([0,0,z],[[.111,-.011],[.12,-.011],[.12,.011],[.111,.011]],alloy,28)
    b.at([0,0,z],()=>{
      for(const s of both){
        b.panel([.115*s,-.042,0],[.021,.106,.025],silver,.004,.001,'metal')
        b.rod([s*.109,-.091,0],[s*.051,-.171,0],.011,metal,'metal',8)
      }
      b.panel([0,-.174,0],[.115,.021,.026],alloy,.004,.001,'metal')
      b.bolt(.035,-.174,.013,.006)
      b.bolt(-.035,-.174,.013,.006)
    })
  }
  for(const [i,z] of (stowed?[.4536,1.2436]:[.616,1.406]).entries()){
    for(const s of both){
      b.panel([s*.061,(h+.01)*.5,z-.015],[.021,h-.128,.035],alloy,.006,.001,'anodized')
      b.rod([s*.061,h-.045,z-.016],[s*.04,h-.012,z+.01],.013,steel)
    }
    b.at([0,h,z],()=>{
      slab(b,hex(.169),-.0125,.025,aluminum,
        {holes:[hex(.147)],bevel:.002,finish:'metal'})
      b.disc([0,0,.002],.068,.031,metal,'machined',28)
      for(const s of both){
        b.panel([s*.105,0,0],[.092,.024,.025],silver,.004,.001,'metal')
        b.bolt(s*.082,0,.0125,.006)
      }
      b.detail(()=>{
        b.rod([-.027,.146,0],[.026,.146,0],.014,alloy,'anodized',12)
        b.bolt(0,.146,.014,.007)
        const bias=i?.025:-.025
        b.cable([[.108,.017,0],[.116,.064,bias],[.08,.094,bias*2],
          [.041,.059,.006]],.002,steel,'metal',12)
      })
    })
  }
  b.at([0,h,stowed?.022:1.8375],()=>{
    if(stowed){
      b.turn([0,0,0],[[0,0],[.041,0],[.051,.018],[.058,.034],[.058,.432],
        [.058,.811],[.058,1.219],[.058,1.266],[.049,1.284],[.049,1.397],
        [.039,1.402],[.039,1.517],[.031,1.534],[0,1.534]],enamel,24,'paint')
      b.disc([0,0,1.412],.055,.026,silver,'metal',24)
      b.panel([0,.027,1.538],[.049,.077,.085],champagne,.006,.002,'anodized')
      b.face([0,.124,1.578],Y,Z,()=>coupler(b))
    }else{
      b.turn([0,0,0],[[0,-1.573],[.036,-1.573],[.041,-1.553],[.041,-1.432],
        [.049,-1.427],[.049,-1.371],[.058,-1.359],[.058,-1.221],
        [.058,-.812],[.058,-.432],[.058,-.058],[.052,-.021],[.038,0],[0,0]],
        enamel,24,'paint')
      b.disc([0,0,-1.411],.056,.023,silver,'metal',24)
      b.disc([0,0,-1.492],.046,.044,metal,'machined',24)
      b.panel([0,-.028,-1.619],[.042,.081,.156],champagne,.008,.0015,'metal')
      b.face([0,0,-1.69],Z.clone().negate(),Y,()=>coupler(b))
    }
  })
}

// Hand cranks for extension, pitch and yaw. Radius to the handle pin
// and the axes of rotation follow the perpendicular rods in IGOAL.
function crank(b:Fixture,length:number,height:number,angle:number){
  b.at([0,0,0],()=>{
    b.turn([0,0,0],[[.047,-.024],[.047,-.007],[.042,0],[.029,0],[.023,.012],
      [.021,height],[.016,height+.006],[0,height+.006]],steel,24,'machined')
    b.panel([length*.5,0,height],[length+.028,.03,.019],champagne,.008,.002,'anodized')
    b.bolt(0,0,height+.0095,.008)
    b.turn([length,0,height],[[.012,0],[.012,.012],[.016,.016],[.016,.026],
      [.014,.03],[.014,.104],[.018,.107],[.018,.116],[.014,.12],[0,.12]],alloy,18,'metal')
    b.detail(()=>{
      b.disc([length,0,height+.061],.015,.065,0x44413e,'rubber',18)
      b.disc([length,0,height+.122],.009,.005,silver,'metal',8)
      for(const s of both)b.bolt(.036*s,0,0,.0045)
    })
  },[0,0,angle])
}

function barrel(b:Fixture,stowed:boolean){
  b.turn([0,0,0],[[0,-.438],[.098,-.438],[.113,-.426],[.113,-.226],[.14,-.218],
    [.145,-.212],[.145,.062],[.14,.07],[.12,.074],[.121,.092],[.112,.101]],
    silver,36,'machined')
  b.turn([0,0,0],[[.144,-.201],[.148,-.197],[.148,.051],[.144,.055]],
    0xaa987a,36,'anodized')
  for(const z of [-.208,.062])b.disc([0,0,z],.151,.012,alloy,'metal',32)
  b.face([0,-.172,-.029],Y.clone().negate(),X,()=>{
    b.panel([0,0,-.023],[.132,.112,.064],metal,.012,.003,'metal')
    crank(b,.105,.084,-Math.PI/2)
  })
  b.detail(()=>{
    for(let i=0;i<12;i++)b.at([0,0,0],()=>{
      for(const z of [-.19,.044])b.rod([0,.145,z],[0,.152,z],.005,aluminum,'metal',7)
    },[0,0,i*tau/12])
    for(let j=0;j<12;j++)b.disc([0,0,-.422+.015*j],.116,.006,steel,'metal',28)
  })
  telescopes(b,stowed)
  rack(b,stowed)
  carriage(b,stowed)
  terminal(b,stowed)
}

// Heel clips, toe bar and the open fold-down plate for the operator's
// feet, seen from the sole side in the GCTC hydrolab illustration.
function platform(b:Fixture,stowed:boolean){
  b.turn([0,0,-.596],[[.102,-.012],[.205,-.012],[.211,-.007],[.211,.009],
    [.199,.013],[.102,.013]],alloy,40,'anodized')
  const hinge:XYZ=stowed?[-.262,0,-.755]:[-.419,0,-.865]
  b.rod([hinge[0],-.214,hinge[2]],[hinge[0],.214,hinge[2]],.019,steel,'metal',18)
  for(const s of both){
    b.rod([-.079,.099*s,-.789],[hinge[0],s*.179,hinge[2]],.021,alloy,'anodized',10)
    b.rod([-.138,.061*s,-.599],[hinge[0],s*.179,hinge[2]],.015,silver)
    b.panel([hinge[0],s*.185,hinge[2]],[.066,.046,.067],bronze,.009,.002,'metal')
    b.rod([0,s*.118,-.6],[0,s*.219,-.6],.013,steel)
  }
  b.at(hinge,()=>{
    const outline:[number,number][]=[[-.383,-.139],[-.044,-.26],[-.012,-.26],[.006,-.238],
      [.006,-.041],[-.018,-.023],[-.018,.023],[.006,.041],[.006,.238],
      [-.012,.26],[-.044,.26],[-.383,.139],[-.396,.124],[-.396,-.124]]
    slab(b,outline,-.008,.016,olive,{bevel:.003,holes:[[-.105,0,.032]],broad:.074,curve:10})
    for(const s of both){
      b.panel([-.35,.078*s,.019],[.072,.093,.023],alloy,.009,.002,'anodized')
      for(const dy of both){
        const y=s*.078+.036*dy
        b.tube([[-.371,y,.021],[-.371,y,.057],[-.341,y,.064]],.008,silver,.013,'metal',9)
        b.bolt(-.327,y,.031,.005)
      }
      b.tube([[-.164,s*.197,.005],[-.153,s*.206,.087],[-.074,s*.085,.119],
        [-.066,s*.057,.122],[-.066,0,.084]],.008,aluminum,.035,'metal',10)
      b.rod([-.15,s*.201,0],[-.15,s*.201,.029],.013,steel)
      b.panel([-.047,s*.04,.021],[.065,.036,.029],silver,.005,.001,'metal')
      b.rod([-.06,s*.043,.037],[-.066,s*.008,.089],.009,steel)
      b.bolt(-.028,s*.04,.0355,.008)
      b.detail(()=>{
        b.rod([-.115,.036*s,.009],[-.262,.036*s,.009],.0015,brass)
        b.corners([-.096,s*.149,.008],.072,.057,.004)
      })
    }
  },[0,stowed?1.484:0,0])
}

function turret(b:Fixture){
  // Leave a flat annulus for the twelve washers around the bell.
  b.turn([0,0,0],[[.119,-.872],[.167,-.872],[.175,-.865],[.175,-.848],[.172,-.845],[.144,-.845],
    [.11,-.678],[.11,-.269],
    [.168,-.098],[.175,-.084],[.175,-.068],[.168,-.061],[0,-.061]],alloy,40,'machined')
  b.turn([0,0,0],[[.11,-.63],[.114,-.626],[.114,-.305],[.111,-.299]],metal,36)
  b.disc([0,0,-.057],.174,.016,seal,'rubber',36)
  b.turn([0,0,0],[[.182,-.051],[.185,-.044],[.185,.057],[.175,.073],[.094,.073],
    [.087,.086],[0,.086]],alloy,36,'anodized')
  b.at([-.03,0,.083],()=>crank(b,.11,.148,0))
  b.panel([.113,0,.084],[.151,.19,.036],steel,.013,.002,'metal')
  b.panel([.05,-.202,-.021],[.037,.084,.039],bronze,.006,.001,'metal')
  b.rod([.05,-.18,-.021],[.05,-.292,-.021],.011,metal)
  b.rod([.05,-.276,-.021],[.05,-.31,-.021],.018,charcoal)
  b.detail(()=>{
    for(let i=0;i<12;i++)b.at([0,0,0],()=>{
      b.bolt(0,.14,.073,.007)
      b.bolt(0,.158,-.845,.006)
      b.panel([0,.18,-.002],[.027,.019,.081],bronze,.003,.0008,'metal')
    },[0,0,tau*i/12])
    b.hoop([0,0,-.669],.112,.004,brass,'metal',32)
  })
  for(const s of both)b.face([0,s*.154,0],Y.clone().multiplyScalar(s),Z,()=>{
    // Machined fork on either side of the pivot. The central weight
    // relief is open even in the depth and collision passes.
    const face=(points:[number,number][])=>points.map(([x,y]):[number,number]=>[-s*x,y])
    slab(b,face([[.023,-.054],[.281,-.096],[.357,-.036],[.357,.105],
      [.292,.157],[.19,.107],[.023,.065]]),-.018,.036,bronze,
      {holes:[face([[.098,-.029],[.199,-.045],[.209,.058],[.098,.036]])],bevel:.004})
  })
  b.rod([.284,-.183,.061],[.284,.186,.061],.081,steel,'machined',32)
  b.rod([.284,-.149,.061],[.284,.149,.061],.109,metal,'metal',32)
  b.rod([.284,.183,.061],[.284,.2,.061],.046,champagne,'metal',20)
  b.face([.284,-.18,.061],Y.clone().negate(),X,()=>crank(b,.112,.108,0))
}

function crane(b:Fixture,stowed:boolean){
  const origin:XYZ=stowed?[-11.327,-2.99,2.054]:[-23.918,.053,-2.234]
  const up=stowed?V([.95892,-.283679,0]):V([.5,.866025,0])
  const out=stowed?Z:Z.clone().negate()
  // The socket sits slightly off centre under the bell.
  if(stowed)b.face([-11.319,-2.959,.957],Z,Y,()=>craneSocket(b))
  b.face(origin,out,up,()=>{
    b.turn([0,0,0],[[.112,-1.027],[.166,-.94],[.166,-.887],[.145,-.872],
      [.135,-.866]],champagne,40,'anodized')
    b.disc([0,0,-.894],.182,.015,steel,'metal',40)
    platform(b,stowed)
    turret(b)
    if(stowed){
      // In the source pose the forward hoop cuts through the fabric
      // and rail 564. Raise the entire barrel about the pitch bearing
      // until both rings clear and there is room for an EVA approach.
      const bearing=V([.284,0,.061]),pitch=-21*tau/360
      const base=V([.6182,0,-.09]).sub(bearing).applyAxisAngle(Y,pitch).add(bearing)
      const axis=V([.866025,0,-.5]).normalize().applyAxisAngle(Y,pitch)
      b.face(base.toArray(),axis,Y,()=>barrel(b,true))
    }else b.face([.6543,0,0],V([.974364,0,-.224977]).normalize(),Y,()=>barrel(b,false))
  })
}

export function strela(){
  return [false,true].map(stowed=>{
    const site=new Worksite(stowed?'Zarya Strela':'Poisk Strela')
    site.add(stowed?567:269,b=>crane(b,stowed))
    return site
  })
}
