// The two base points share the bolt circle in IGOAL node 266. The
// outboard end on the hatch 2 side follows the assembly visible in
// ISS074-E-0619960. Local +Z runs along the tube and +X faces away
// from the pressure shell. Dimensions in metres.
import {
  V,X,Y,aluminum,brass,champagne,charcoal,seal,silver,steel,tau,
  type Fixture,type XYZ,
} from './machine'
import {Blanket,cloth} from './blanket'
import {stripedGrip} from './russian-rails'
import {slab} from './zenith'

const alloy=0xa99976,bronze=0x887957,oxide=0x554e41,both=[-1,1]
const footing:XYZ=[-23.07278,-.1766,.96614]
const tangent=V([-.848034,0,.529942]).normalize()

export function craneSocket(b:Fixture){
  // A skirt covers the gap between the flat seat and the curved shell.
  b.turn([0,0,0],[[.174,-.16],[.174,-.021],[.194,-.014],[.194,-.008],
    [.188,-.003],[.158,-.003]],0xb5aa92,48,'anodized')
  b.turn([0,0,0],[[.167,-.009],[.167,.039],[.176,.043],[.178,.048],
    [.178,.059],[.172,.064],[.148,.064]],steel,48)
  b.turn([0,0,0],[[.159,.063],[.159,.071],[.149,.079],[.107,.079],
    [.105,.076],[0,.076]],alloy,48,'anodized')
  for(let i=0;i<6;i++)b.at([0,0,0],()=>{
    b.panel([0,.171,.032],[.04,.036,.088],bronze,.007,.002,'anodized')
    b.disc([0,.169,.078],.013,.012,silver,'metal',12)
    b.bolt(0,.169,.084,.007)
    b.detail(()=>{
      b.rod([.019,.175,.041],[.041,.175,.041],.012,steel,'metal',12)
      b.box([.066,.166,.042],[.071,.012,.038],alloy,'anodized')
      b.disc([.031,.174,.065],.008,.007,brass,'metal',8)
      for(const side of both)b.bolt(.028*side,.126,.079,.005)
    })
  },[0,0,(i+.25)*tau/6])
  b.detail(()=>b.hoop([0,0,.027],.168,.0036,seal,'rubber',48))
}

// The cover and umbilicals sit above the adapter. Keep the underside
// clear between the two feet of the long striped hold.
function harness(b:Fixture){
  const bag=new Blanket({size:[.143,.116,.348],round:.021,step:.024,
    seams:[[],[],[-.118,.087]],puff:.012,crease:.005,seed:17,
    warp:p=>{
      p.y+=.009*Math.sin(p.z*41)+.005*Math.cos(33*p.x+19*p.z)
      p.x+=.009*Math.sin(38*p.z-11*p.y)
    }})
  b.at([0,.133,.61],()=>{
    bag.draw(b)
    for(const s of both){
      for(const z of [-.118,.087]){
        bag.tape(b,1,s,'v',z,-.053,.053,.014,0xc7bda6,.004)
        bag.tape(b,0,s,'u',z,-.04,.04,.014,0xc7bda6,.004)
      }
      b.panel([0,-.071,s*.131],[.099,.032,.028],champagne,.006,.001,'metal')
    }
    b.detail(()=>{
      b.cable([[.04,.039,.102],[.035,.08,.121],[-.01,.072,.134],
        [-.033,.042,.119]],.0036,0xc17939,'braid',10)
      b.cable([[-.043,.051,-.034],[-.009,.091,-.012],[.047,.112,-.063],
        [.056,.024,-.082]],.0041,cloth,'braid',13)
    })
  })
  for(const s of both){
    b.at([0,0,s<0?.347:.827],()=>{
      b.turn([0,0,0],[[.056,-.008],[.063,-.008],[.063,.008],[.056,.008]],
        oxide,28,'anodized')
      b.panel([-.009,.067,0],[.073,.028,.015],bronze,.005,.001,'metal')
      b.detail(()=>{
        b.bolt(.044,.044,.008,.004)
        b.cable([[-.036,-.049,0],[-.058,-.129,.004],[-.071,-.159,.013],
          [-.075,-.12,.039],[-.057,-.023,.024]],.0028,silver,'metal',14)
      })
    })
    b.cable([[.018*s,.153,.46],[.059*s,.185,.296],[.096*s,.187,.071],
      [.081*s,.154,-.083],[-.056,.138,-.103-.018*s],[-.111,.115,-.106-.018*s]],
      .0056,s>0?cloth:0xafa17b,'braid',22,7)
    b.rod([-.127,.115,-.106-.018*s],[-.108,.115,-.106-.018*s],.012,bronze,'metal',12)
    b.cable([[s*.037,.153,.732],[s*.033,.104,.824],[s*.047,.113,.952],
      [s*.073,.094,1.092],[s*.066,.09,1.211],[s*.055,.03,1.275]],
      .0046,s>0?cloth:0xb4a17d,'braid',22,7)
  }
}

// Machined webs on the outsides of the two pivot cheeks. A deep open
// slot between them admits the short arm carrying the insulated head.
function knuckle(b:Fixture){
  const brassPlate=0x9c966d
  b.turn([0,0,0],[[.063,-.029],[.067,-.023],[.067,0],[.057,.007],
    [.045,.007],[.039,.02],[.039,.058],[.025,.068],[.025,.141]],silver,32,'machined')
  b.turn([0,0,0],[[.026,.09],[.042,.11],[.072,.12],[.072,.129],[.055,.133]],
    alloy,28,'anodized')
  b.panel([0,-.092,.035],[.026,.149,.025],alloy,.004,.001,'metal')
  b.rod([0,-.176,.035],[0,-.153,.035],.022,steel,'metal',18)
  b.disc([0,0,.187],.069,.122,oxide,'anodized',28)
  b.panel([0,.03,.297],[.154,.085,.126],alloy,.014,.003,'anodized')
  for(const s of both){
    b.panel([s*.061,0,.197],[.018,.033,.161],champagne,.004,.001,'metal')
    b.face([s*.071,0,.301],X.clone().multiplyScalar(s),Y,()=>{
      const edge=Array.from({length:17},(_,i):[number,number]=>
        [.073*Math.cos(i*tau/32),-.198-.073*Math.sin(i*tau/32)])
      slab(b,[[.062,.024],[.073,.013],...edge,[-.073,.013],[-.062,.024]],-.008,.016,brassPlate,
        {holes:[[-.035,-.031,.015],[.035,-.031,.015]],curve:8,bevel:.001})
      b.turn([0,-.198,0],[[.035,.008],[.032,.014],[.031,.023],[0,.023]],
        brassPlate,28,'anodized')
      b.disc([0,-.198,.025],.023,.012,silver,'machined',24)
      b.bolt(0,-.198,.031,.011)
      b.detail(()=>{
        for(const v of [-.061,-.025,.025,.061]){
          const bottom=-.198-Math.sqrt(.069*.069-v*v)
          b.box([v,(-.05+bottom)/2,.012],[.003,-.05-bottom,.009],alloy,'metal')
        }
        for(let i=0;i<6;i++){
          const y=-.071-i*.035,d=Math.max(0,-.198-y)
          b.box([0,y,.0115],[2*Math.sqrt(.069*.069-d*d),.003,.008],alloy,'metal')
        }
        for(const i of both)b.bolt(i*.051,.01,.008,.006)
      })
    })
    b.detail(()=>{
      b.cable([[s*.056,.035,.123],[s*.077,.071,.185],[s*.048,.052,.241],
        [s*.047,.072,.339]],.0035,silver,'metal',14)
      b.bolt(s*.054,.055,.36,.006)
    })
  }
  b.panel([0,0,.367],[.181,.168,.022],champagne,.014,.002,'metal')
  b.panel([0,0,.383],[.152,.133,.014],0x776b55,.009,.001,'anodized')
  b.corners([0,0,.378],.158,.141)
  b.rod([-.064,-.198,.301],[.064,-.198,.301],.044,steel,'metal',20)
  for(const s of both)b.rod([s*.045,-.198,.301],[s*.045,-.198,.438],
    .024,alloy,'anodized',10)
  b.cable([[0,-.048,.381],[0,-.092,.47],[.008,-.129,.46],[0,-.21,.478]],
    .009,cloth,'braid',17,8)
  b.at([0,-.303,.438],()=>{
    const wrap=new Blanket({size:[.167,.19,.224],step:.031,round:.021,seed:14,
      puff:.003,crease:.002,seams:[[],[.045],[]]})
    wrap.draw(b)
    wrap.tape(b,2,1,'u',.051,-.071,.071,.017)
    for(const s of both){
      wrap.tape(b,0,s,'v',.051,-.094,.094,.017)
      b.rod([s*.045,.105,0],[s*.094,.105,0],.019,silver,'metal',16)
      b.rod([s*.067,-.044,.052],[s*.091,-.044,.052],.016,alloy,'metal',16)
      b.face([s*.088,0,.026],X.clone().multiplyScalar(s),Y,()=>{
        b.at([0,.0305,0],()=>{
          b.panel([0,0,0],[.036,.195,.015],champagne,.011,.002,'anodized')
          for(const i of both)b.bolt(0,i*.079,.0075,.006)
        },[0,0,-s*.336])
      })
    }
    b.face([0,-.091,.021],Y.clone().negate(),X,()=>{
      b.panel([0,0,.006],[.167,.139,.021],0xb37542,.017,.003,'anodized')
      b.panel([0,0,.017],[.138,.11,.008],0x91562a,.012,.002,'metal')
      b.corners([0,0,.0165],.142,.111,.004)
    })
  })
}

export function poiskAdapter(b:Fixture){
  b.face(footing,tangent,Y,()=>{
    b.face([0,0,0],X,Y,()=>{
      craneSocket(b)
      b.turn([0,0,0],[[.137,.076],[.137,.092],[.085,.134],[.061,.143],
        [.061,.276],[.056,.293]],champagne,40,'anodized')
      b.disc([0,0,.166],.079,.019,steel,'metal',32)
      b.panel([.092,0,.171],[.164,.341,.021],alloy,.022,.002,'anodized')
      for(const s of both){
        b.rod([.132,.154*s,.18],[.012,.051*s,.256],.012,silver)
        b.bolt(.132,s*.154,.1815,.009)
      }
    })
    b.at([.2984,0,0],()=>{
      b.turn([0,0,0],[[0,-.057],[.045,-.057],[.056,-.048],[.06,-.03],[.06,.068],
        [.057,.078],[.057,.208],[.057,.539],[.057,.87],[.057,1.003]],
        aluminum,32,'machined')
      b.disc([0,0,.061],.065,.019,steel,'anodized',28)
      // The plate is tangent to the barrel on the forward side.
      b.face([.057,0,.585],X,Y,()=>{
        b.panel([0,0,0],[.341,.041,.005],silver,.003,.0007,'metal')
        b.tag([0,0,.00296],.332,.037,'АДАПТЕР','alloy',Math.PI)
      })
      for(const z of [.2073,.8702]){
        b.disc([0,0,z],.064,.026,alloy,'anodized',28)
        b.panel([.001,-.091,z],[.019,.081,.027],steel,.004,.001,'metal')
        b.disc([.001,-.127,z],.021,.029,alloy,'anodized',18)
      }
      stripedGrip(b,[.001,-.127,.225],[.001,-.127,.852],23)
      harness(b)
      b.at([0,0,1.003],()=>knuckle(b))
    })
  })
  // The other base carries the Strela drive. The latch sits below
  // the five projecting dogs, at the station of source parts 73–75.
  b.face([-23.918,.02,-1.144],V([0,0,-1]),Y,()=>{
    craneSocket(b)
    b.at([.14,-.242,.048],()=>{
      b.panel([0,0,0],[.041,.206,.036],bronze,.009,.002,'metal')
      for(const s of both){
        b.disc([0,s*.083,.018],.026,.017,charcoal,'anodized',16)
        b.bolt(0,s*.083,.0265,.009)
      }
    },[0,0,.461])
  })
}
