import {readFileSync} from 'node:fs'
import {linkage,lid} from './bracket'
import {
  Worksite,V,Y,tau,white,steel,aluminum,champagne,brass,silver,charcoal,
  type Fixture,type XYZ,
} from './machine'

// The aft S0 fitting and adjacent enclosure sit on two slightly different
// facets of the truss. Dimensions in metres from the original mounts.
const aft=(degrees:number)=>V([-Math.cos(degrees*tau/360),0,-Math.sin(degrees*tau/360)])
const mount:XYZ=[-1.4458,.09765,-4.9961]
const anodized=0xbbae8b

function shaft(b:Fixture){
  // A 5/8 inch pin. The taper runs into the base of the three guides.
  // The head is wider so the snares can close behind it.
  b.turn([0,0,0],[
    [0,0],[.026,0],[.026,.006],[.024,.008],[.021,.008],[.019,.01],
    [.019,.033],[.016,.036],[.013,.037],[.008,.084],[.00794,.09],
    [.00794,.255],[.0086,.257],[.0148,.257],[.01588,.258],
    [.01588,.2635],[.0145,.2651],[.011,.2664],[.007,.2674],[0,.2679],
  ],0xb3b1a9,36,'machined')
  b.detail(()=>{
    for(const z of [.024,.028])b.disc([0,0,z],.0192,.00095,steel)
    b.disc([0,0,.2541],.0082,.0011,steel)
    b.disc([0,0,.2594],.0161,.0013,0xb3aa91,'metal',32)
  })
}

function cam(b:Fixture){
  // A tapered guide, curving back under the polished overhang into
  // the mounting shoe. Millimetre cross sections along each lobe.
  const stations=[
    [11,70,.8,.8],[12,70,4,3.5],[14,70,6,5],[25,68,9,7],[47,65,15,11],
    [77,59,23,17],[98,52,29,23],[112,46,34,29],[125,39,39,34],
    [135,33,41,36],[143,29,41,36],[151,26,40,35],[158,22,37,33],
    [164,18,33,29],[169,16,28,25],[173,13,23,22],[176,9,16,16],
    [178,6,11,12],[179,3,6,8],[179.6,2,1,3],
  ]
  b.loft(stations.map(([x,z,w,h])=>Array.from({length:32},(_,i):XYZ=>{
    const a=i*tau/32
    return [x*.001,w*.001*Math.cos(a),(z+h*Math.sin(a))*.001]
  })),(i,j)=>i<11&&j<16?0xe1ca91:0xbb9c69,'machined')
  b.panel([.144,0,.003],[.072,.098,.007],0x9e8258,.022,.0014,'metal')
  for(const s of [-1,1]){
    b.bolt(.159,s*.041,.0065,.0042)
    b.detail(()=>{
      b.panel([.123,s*.044,.005],[.031,.018,.008],brass,.006,.001,'metal')
      b.bolt(.117,s*.044,.009,.0048)
    })
  }
}

// STS-110 frame 334-032 and Shuttle Systems Handbook, drawing 14.7-1.
// The sighting post must stand proud of the crossbar. Parallax between
// its tip and the ring is visible from an oblique approach.
function target(b:Fixture,x=.266){
  const c=0x222023,w=0xede9d9
  b.at([x,0,.0022],()=>{
    b.panel([0,0,0],[.395,.06,.0042],c,.007,.0006,'paint')
    b.disc([0,0,0],.0595,.0048,c,'paint',56)
    b.turn([0,0,0],[[0,.0022],[.0075,.0022],[.0075,.006],[.005,.008],[.005,.101],[.004,.102],[0,.102]],c,20,'paint')
    b.detail(()=>{
      b.turn([0,0,0],[[.016,.0029],[.022,.0029],[.022,.0033],[.016,.0033],[.016,.0029]],w,40,'paint')
      for(const s of [-1,1])b.panel([s*.0964,0,.00275],[.151,.0076,.00082],w,.001,.00016)
      b.panel([0,-.039,.0028],[.0074,.037,.00082],w,.001,.00017)
      b.disc([0,0,.102],.0042,.00074,w,'paint',20)
      for(const x of [-.087,.087]){
        b.panel([x,0,-.005],[.022,.056,.009],steel,.004,.001,'metal')
        b.panel([x,-.044,-.008],[.021,.051,.007],silver,.005,.001,'metal')
      }
    })
  },[0,0,-tau/4])
}

function faceplate(b:Fixture,carrier=false){
  // A thin abutment plate over the smaller, thicker structural flange.
  b.turn([0,0,0],[
    [0,-.053],[.154,-.053],[.161,-.047],[.161,-.032],[.166,-.027],
    [.174,-.027],[.178,-.024],[.178,-.009],[.176,-.007],[0,-.007],
  ],aluminum,88)
  b.turn([0,0,0],[
    [0,-.009],[.178,-.009],[.178,-.003],[.259,-.003],[.2604,-.0024],
    [.2604,-.0007],[.259,0],[.028,0],[.026,-.001],[0,-.001],
  ],0xc7c6c0,112,'paint')
  target(b,carrier?.285:.266)
  // Opposed release plates at the outer rim.
  for(const a of [tau/3,-tau/6])b.at([0,0,0],()=>{
    b.panel([.229,0,.001],[.052,.059,.003],steel,.004,.0006,'metal')
    b.panel([.226,0,.0026],[.043,.055,.002],0x99968e,.003,.00045,'metal')
    b.detail(()=>{
      b.panel([.211,0,.004],[.021,.009,.0017],charcoal,.003,.0005,'anodized')
      b.bolt(.216,0,.0049,.004)
      b.panel([.252,0,.003],[.006,.052,.0019],a>0?white:charcoal,.001,.0004)
      for(const y of [-.019,.019])b.bolt(.239,y,.0036,.0032)
    })
  },[0,0,a])
  for(let i=0;i<6;i++){
    b.at([0,0,0],()=>{
      b.turn([.13,0,0],[[0,0],[.014,0],[.014,.002],[.0125,.003],[.0095,.003],
        [.0095,.0055],[.0085,.0065],[0,.0065]],0x8d8377,24)
      b.disc([.13,0,.0097],.0077,.0069,0xc5bda6,'metal',6)
      b.bolt(.13,0,.0132,.0056)
      b.detail(()=>{
        b.bolt(.152,.019,0,.0032)
        b.bolt(.152,-.019,0,.0032)
        b.bolt(.176,0,0,.0031)
      })
    },[0,0,(i+.5)*tau/6])
  }
}

function support(b:Fixture){
  // The carrier extends under the thermal blanket at its inboard end.
  b.panel([-.174,0,-.145],[1.009,.098,.014],anodized,.009,.0018,'metal')
  b.panel([-.199,0,-.095],[.956,.014,.092],0xa89b78,.005,.001,'metal')
  b.panel([-.197,0,-.055],[.965,.098,.012],champagne,.008,.0015,'metal')
  b.panel([-.01,0,-.057],[.382,.33,.014],anodized,.028,.002,'metal')
  for(const s of [-1,1]){
    b.panel([.002,s*.139,-.137],[.202,.044,.014],silver,.008,.0016,'metal')
    for(const x of [-.175,.177]){
      b.panel([x,s*.082,-.1],[.008,.153,.091],champagne,.003,.001,'metal')
    }
    for(const x of [-.095,.095]){
      b.panel([x,s*.139,-.098],[.007,.043,.09],anodized,.002,.001,'metal')
      b.bolt(x,s*.15,-.05,.007)
    }
    b.detail(()=>{
      for(const x of [-.633,-.425,-.277,.232])b.bolt(x,s*.033,-.049,.0074)
      for(const x of [-.56,-.314,.224]){
        b.panel([x,s*.023,-.102],[.006,.041,.083],champagne,.002,.001,'metal')
      }
    })
  }
  // Hinge pin and keeper beneath the outboard end of the carrier.
  b.turn([.285,0,0],[[0,-.255],[.019,-.255],[.023,-.252],[.023,-.12],[0,-.12]],steel)
  b.tag([-.313,0,-.0487],.083,.024,'S0  •  AFT','serial')
  b.tag([-.435,0,-.0487],.094,.025,'GRAPPLE','port')
  b.axis([.285,0,-.106],[.593,0,.072],len=>{
    b.turn([0,0,0],[
      [0,-.029],[.025,-.029],[.032,-.025],[.032,.042],[.026,.049],
      [.024,.06],[.024,len-.004],[.021,len],[0,len],
    ],0xbab299,32)
    b.turn([0,0,0],[
      [.023,.038],[.036,.038],[.043,.049],[.043,.063],[.038,.067],
      [.032,.07],[.032,.108],[.029,.112],[.023,.112],
    ],champagne,28)
    b.turn([0,0,0],[
      [.022,.177],[.038,.177],[.041,.18],[.041,.19],[.05,.196],[.062,.198],
      [.081,.204],[.087,.211],[.089,.221],[.089,.24],[.087,.246],
      [.079,.254],[.051,.259],[.042,.265],[.038,.271],[.023,.271],
    ],0xb6a77f,48)
    b.detail(()=>{
      for(const [z,r] of [[.014,.04],[.105,.041],[.278,.034]]){
        b.disc([0,0,z],r,.022,brass,'metal',6)
      }
      b.disc([0,0,.229],.0895,.0035,0x665c49,'anodized',44)
      for(const z of [.126,.168,.298])b.disc([0,0,z],.0246,.0034,steel)
      for(let i=0;i<8;i++){
        const a=i*tau/8
        b.bolt(.068*Math.cos(a),.068*Math.sin(a),.256,.0054)
      }
      for(let i=0;i<4;i++)b.at([0,0,0],()=>{
        b.panel([.033,0,.084],[.012,.01,.042],brass,.003,.001,'metal')
      },[0,0,i*tau/4])
    })
  })
}

function enclosure(b:Fixture){
  b.panel([0,0,-.16],[.59,.59,.299],0xc1c1bc,.019,.004)
  b.panel([0,0,-.011],[.574,.574,.009],charcoal,.018,.001,'rubber')
  b.panel([0,0,-.005],[.566,.566,.012],white,.019,.002)
  b.panel([.339,0,-.112],[.121,.363,.22],0xbfc3c2,.014,.003)
  b.panel([.346,0,-.004],[.102,.34,.013],white,.009,.002)
  b.corners([.346,0,.0025],.071,.301,.007)
  lid(b)
  for(const s of [-1,1]){
    const x=s*.251
    b.panel([x,0,.005],[.056,.083,.009],steel,.01,.0012,'anodized')
    b.turn([x,0,0],[
      [0,.009],[.025,.009],[.025,.018],[.021,.021],[.016,.021],
      [.016,.039],[.02,.041],[.02,.046],[.017,.049],[0,.049],
    ],silver,28,'metal')
    b.detail(()=>{
      b.disc([x,0,.032],.017,.011,0x8f8263,'anodized',8)
      b.bolt(x,0,.049,.012)
      b.corners([x,0,.0095],.04,.064,.0046)
      b.panel([.19*s,s*.004,.006],[.072,.176,.012],0x979994,.008,.002,'metal')
      b.panel([.19*s,s*.004,.013],[.06,.16,.007],white,.008,.002)
      b.tag([.19*s,s*.01,.0168],.097,.028,s===1?'OPEN':'CLOSE','stencil',s*tau/4)
      b.corners([.19*s,s*.004,.0165],.044,.14,.0045)
      for(const y of [-.227,-.125,.125,.227])b.bolt(.267*s,y,.001,.0061)
      for(const x of [-.214,-.106,0,.106,.214])b.bolt(x,.267*s,.001,.0061)
      b.panel([.19*s,s*-.065,.018],[.07,.032,.008],aluminum,.007,.001,'metal')
      b.tube([[s*.168,s*-.067,.019],[s*.168,s*-.08,.039],[s*.212,s*-.08,.039],[s*.212,s*-.067,.019]],.004,steel,.015)
    })
  }
  b.tag([0,.112,.0013],.089,.034,'S0  •  AFT','serial')
  b.tag([.345,-.08,.0029],.126,.032,'CAUTION','warning',tau/4)
  b.tag([.345,.073,.0029],.112,.031,'','stripe',tau/4)
}

export function grapple(){
  const site=new Worksite('S0 aft')
  site.add(514,b=>{
    b.face(mount,aft(33),Y,()=>{
      support(b)
      linkage(b)
      faceplate(b)
    })
    b.face([-1.1531,.8953,-5.8449],aft(35),Y,()=>enclosure(b))
  })
  site.add(512,b=>b.face(mount,aft(33),Y,()=>shaft(b)))
  site.add(513,b=>b.face(mount,aft(33),Y,()=>{
    for(let i=0;i<3;i++)b.at([0,0,0],()=>cam(b),[0,0,i*tau/3])
  }))
  return site
}


// Repeated grapple fixtures. The logistics platforms have a deep
// mounting barrel, the ordinary fixtures have only a flared foot.
function platform(b:Fixture){
  b.turn([0,0,0],[
    [0,-.079],[.135,-.079],[.144,-.071],[.145,-.034],
    [.211,-.022],[.252,-.02],[.277,-.014],[.285,-.009],
    [.285,-.006],[.284,-.005],[.252,-.005],[.245,-.011],[0,-.011],
  ],0x909398,88)
  faceplate(b,true)
}

// NASA ISS026-E-027330/1. Four latch interfaces around the dark
// abutment ring, with an insulated cable bundle behind the face.
function powerData(b:Fixture){
  const khaki=0xb4a587
  const rows=[[-.171,.279],[-.165,.304],[-.14,.315],[-.102,.32],
    [-.068,.318],[-.051,.308],[-.045,.285]]
  b.loft(rows.map(([z,r],i)=>Array.from({length:96},(_,j):XYZ=>{
    const a=j*tau/96,wrinkle=Math.sin(16*a+i*1.7)*.0029+Math.cos(7*a+.4*i)*.0024
    const radius=r+wrinkle*(i===0||i===6?.1:1)
    return [radius*Math.cos(a),radius*Math.sin(a),z+.003*Math.sin(6*a+i)]
  })),(i,j)=>i===2||j%24===18?0xbfbeb6:white,'soft')
  b.turn([0,0,0],[
    [0,-.162],[.306,-.162],[.306,-.155],[.292,-.148],
    [.291,-.062],[.31,-.06],[.313,-.049],[.315,-.047],
    [.315,-.013],[.313,-.011],[.214,-.011],[.214,-.021],[0,-.021],
  ],0xb6b5ae,96,'paint')
  b.turn([0,0,0],[
    [.172,-.022],[.214,-.022],[.216,-.017],[.216,-.008],
    [.214,-.006],[.181,-.006],[.179,-.008],[.172,-.008],[.172,-.022],
  ],0x61656c,96,'anodized')
  b.turn([0,0,0],[
    [0,-.026],[.174,-.026],[.179,-.018],[.179,-.003],
    [.176,0],[.166,0],[.164,-.002],[.154,-.002],[.152,0],[0,0],
  ],0xb7b9b6,96,'paint')
  // The service end is on the side opposite the camera target.
  b.panel([-.306,0,-.102],[.184,.18,.128],white,.027,.004,'soft')
  b.panel([-.332,0,-.043],[.114,.176,.008],0xc5c4b9,.013,.001,'soft')
  for(const s of [-1,1]){
    b.cable([[-.346,.065*s,-.104],[-.36,.156*s,-.114],[-.312,.238*s,-.118],
      [-.226,.258*s,-.134],[-.186,.235*s,-.136]],.014,white,'soft',23,12)
    b.panel([0,s*.306,-.027],[.068,.063,.018],khaki,.012,.002,'metal')
    b.turn([0,s*.32,0],[[.009,-.019],[.017,-.019],[.017,-.009],
      [.015,-.007],[.009,-.007],[.009,-.019]],0xb7ab91,24)
  }
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    b.panel([.251,0,-.011],[.089,.173,.005],charcoal,.009,.001,'rubber')
    for(const s of [-1,1]){
      b.panel([.251+s*.021,0,-.008],[.041,.137,.007],khaki,.004,.001,'anodized')
      b.panel([.251+s*.035,0,-.0075],[.012,.164,.007],0xaba08e,.003,.001,'metal')
      b.panel([.251+s*.002,0,-.004],[.002,.128,.001],0x97865e,.0006,.0002,'metal')
      for(const x of [.221,.277]){
        b.bolt(x,s*.096,-.011,.0038)
        b.bolt(x,s*.11,-.011,.0033)
      }
      b.bolt(.251,s*.078,-.0085,.0044)
    }
  },[0,0,(i+.5)*tau/4])
  for(let i=0;i<36;i++)b.at([0,0,0],()=>{
    b.bolt(.187,0,-.006,.0043)
    if(i%2===0)b.bolt(.204,0,-.006,.004)
  },[0,0,i*tau/36])
  // Bracket and centreline of the stand-off alignment target.
  b.panel([.256,0,-.0065],[.073,.077,.015],steel,.007,.001,'anodized')
  target(b,.285)
}

export function grappleHead(b:Fixture,powered:boolean){
  if(powered)powerData(b)
  else platform(b)
  shaft(b)
  for(let i=0;i<3;i++)b.at([0,0,0],()=>cam(b),[0,0,i*tau/3])
}

export interface Mount {id:number;joint?:string;powered:boolean;matrix:number[]}
export function grappleFixtures(){
  const mounts:Mount[]=JSON.parse(readFileSync('.work/grapple-mounts.json','utf8'))
  return [false,true].map(powered=>{
    const site=new Worksite(powered?'Power and data grapple':'Flight grapple')
    site.add(0,b=>grappleHead(b,powered))
    return {site,placements:mounts.filter(m=>m.powered===powered)}
  })
}
