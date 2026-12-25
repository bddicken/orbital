import {ExtrudeGeometry,Matrix4,Shape} from 'three'
import {Z,V,tau,steel,aluminum,silver,champagne,type Fixture} from './machine'

function mount(b:Fixture,fn:()=>void){
  b.face([-.9098,-2.2392,.1183],V([-.648,.761,0]).normalize(),Z,fn)
}

// Small folded tabs on S0 and a pair of deeper brackets below them.
// The vertical cheek is on the -X side. Keep the attachment face flat,
// with the tapered webs between the mounting screws.
function angle(b:Fixture,width:number,height:number,depth:number){
  const tall=height>.1
  const foot=depth*.5,side=width*.5
  const bolt=tall?.007:.0058
  const lip=tall?.011:.007
  const back=-foot+lip*.5
  b.panel([0,0,.002],[depth+.036,width+.038,.01],0xacadab,.008,.0016,'metal')
  b.corners([0,0,.007],depth+.015,width+.015,bolt)
  b.panel([back,0,.5*height],[lip,width,height],silver,.003,.001,'metal')
  b.panel([back+.002,0,height-.003],[lip+.006,width,.007],aluminum,.003,.001,'metal')
  const shape=new Shape()
  shape.moveTo(back,.007)
  shape.lineTo(foot,.007)
  shape.lineTo(foot,.016)
  shape.lineTo(back+lip,height-.009)
  shape.lineTo(back,height-.009)
  shape.closePath()
  const rib=new ExtrudeGeometry(shape,{depth:.0038,bevelSize:.0008,bevelThickness:.0006,bevelSegments:1})
    .rotateX(tau/4)
  for(const j of [-1,1]){
    b.piece(rib,new Matrix4().makeTranslation(0,(side-.005)*j+.0019,0),0xa6a8a7,'metal')
    b.bolt(-foot,j*(side-.021),.58*height,bolt,V([-1,0,0]))
  }
  b.detail(()=>{
    b.panel([.004,0,.008],[depth-.018,width-.014,.007],steel,.003,.001,'metal')
    b.bolt(.005,0,.0115,bolt)
  })
}

function carrier(b:Fixture,s:number){
  // A cross member seats in both cheeks, between the flat pads.
  const out=V([0,s,0])
  b.panel([0,0,.003],[.292,.078,.015],steel,.009,.002,'metal')
  b.corners([0,0,.0105],.264,.057,.007)
  b.panel([0,0,.163],[.26,.018,.32],0xa7aaa8,.012,.003,'metal')
  for(const j of [-1,1]){
    b.panel([j*.124,0,.163],[.015,.032,.321],silver,.004,.002,'metal')
    for(const z of [.047,.276])b.bolt(j*.124,.016*s,z,.006,out)
  }
  b.panel([0,0,.315],[.262,.033,.016],aluminum,.004,.002,'metal')
  b.face([0,.009*s,.16],out,Z,()=>{
    b.panel([0,0,.001],[.208,.211,.007],0x848783,.018,.001,'anodized')
    b.panel([0,0,.005],[.192,.195,.005],silver,.015,.001,'metal')
    b.corners([0,0,.0075],.167,.17,.007)
    b.detail(()=>{
      for(const x of [-.037,.037])b.panel([x,0,.009],[.014,.172,.009],aluminum,.006,.002,'metal')
      for(const x of [-.075,.075])b.bolt(x,0,.0075,.007)
    })
  })
  b.face([.097,-.009*s,.213],out.negate(),Z,()=>{
    b.panel([0,0,.001],[.058,.061,.009],champagne,.007,.002,'metal')
    b.corners([0,0,.0055],.043,.042,.0043)
  })
}

export function brackets(b:Fixture){
  mount(b,()=>{
    const feet=[
      [.266,.738,.779,.10],[-.18,.623,-.302,.104],[-.264,.353,2.661,.097],
      [.159,.353,-.545,.073],[.16,-.588,.553,.074],[.419,-.746,0,.097],
      [.419,.511,0,.097],[.05,.809,-tau/4,.097],
    ]
    for(const [x,y,a,w] of feet)b.at([x,y,0],()=>angle(b,w,.093,.045),[0,0,a])
    for(const s of [-1,1]){
      b.at([.54,s>0?.922:-1.045,0],()=>angle(b,.178,.178,.057),[0,0,s*tau/4])
      b.at([.388,s>0?.12:-.357,0],()=>carrier(b,s))
    }
  })
}

export function seams(b:Fixture){
  mount(b,()=>{
    b.detail(()=>{
      for(const y of [-1.096,-.674,-.118,.275,1.095]){
        b.panel([.001,y,.001],[1.198,.011,.005],0x8a8b89,.005,.001,'metal')
        for(const x of [-.566,-.267,.001,.285,.558])b.bolt(x,y,.0036,.0048)
      }
      for(const x of [-.588,.593]){
        b.panel([x,0,.001],[.034,2.223,.008],0xb7b7b1,.006,.001,'metal')
        for(let i=0;i<13;i++)b.bolt(x,-1.076+.18*i,.005,.0063)
      }
      b.panel([.257,.934,.002],[.188,.074,.009],0xb2b4b0,.007,.0015,'metal')
      b.corners([.257,.934,.0065],.169,.057,.005)
      b.tag([.257,.934,.0069],.147,.049,'S0  •  LAB','serial',tau/2)
    })
  })
}
