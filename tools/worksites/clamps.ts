// S0 hardware on the corner adjacent to the starboard avionics panels.
// The two pressure plates and screws are oriented at right angles.
import {ExtrudeGeometry,Matrix4,Shape,type Vector3} from 'three'
import {
  V,X,Y,Z,steel,silver,white,charcoal,brass,aluminum,champagne,tau,type Fixture,
} from './machine'

function casting(b:Fixture){
  const contour=[
    [-198,158],[-108,158],[-45,224],[-10,224],[69,144],[38,46],[5,46],[5,-45],
    [19,-45],[23,41],[88,107],[94,199],[47,246],[-47,242],[-109,177],[-198,173],
  ]
  const path=new Shape()
  for(const [i,[x,y]] of contour.entries()){
    if(!i)path.moveTo(x*.001,y*.001)
    else path.lineTo(x*.001,y*.001)
  }
  path.closePath()
  const body=new ExtrudeGeometry(path,{depth:.114,bevelThickness:.002,bevelSize:.002,bevelSegments:1})
  b.piece(body,new Matrix4().makeTranslation(0,0,-.057),0x9fa6a9,'anodized')
  for(const s of [-1,1])b.face([.049,.196,s*.059],V([0,0,s]),Y,()=>{
    b.at([0,0,0],()=>{
      b.panel([0,0,.005],[.029,.202,.011],aluminum,.008,.002,'metal')
      for(const y of [-.081,.081])b.bolt(0,y,.0105,.006)
    },[0,0,s*.787])
  })
  b.axis([.04,.194,0],[.104,.259,0],length=>{
    b.disc([0,0,length*.5],.013,length,silver,'metal',16)
    b.turn([0,0,length],[[0,-.019],[.024,-.019],[.03,-.01],[.03,.012],[.024,.017],[0,.017]],steel)
    b.detail(()=>b.bolt(0,0,length+.017,.012))
  })
}

function jaw(b:Fixture){
  b.panel([0,0,0],[.09,.24,.009],0xb3b8b8,.006,.0014,'anodized')
  b.panel([-.029,0,.018],[.032,.222,.031],silver,.007,.002,'metal')
  b.panel([.014,0,.019],[.061,.074,.033],0x949b9e,.006,.002,'anodized')
  b.turn([.006,0,0],[[0,.032],[.022,.032],[.022,.047],[.017,.05],[.015,.05],[.015,.079],
    [.013,.082],[.01,.082],[.01,.113],[.008,.115],[0,.115]],steel,22)
  b.detail(()=>{
    for(const y of [-.093,.093]){
      b.bolt(-.029,y,.0335,.006)
      b.bolt(.036,y,.0045,.0045)
    }
    for(const z of [.052,.071])b.disc([.006,0,z],.016,.004,champagne,'metal',24)
    b.bolt(.006,0,.115,.005)
    b.face([0,0,-.0045],Z.clone().negate(),Y,()=>{
      b.panel([0,0,.001],[.076,.214,.0025],white,.006,.0007,'paint')
      b.corners([0,0,.00225],.064,.195,.0045)
    })
  })
}

export function cradle(b:Fixture){
  // Seat the casting on the outside of the right plate. The original
  // 24 cm flat jaw passed straight through the adjacent grip.
  b.face([-.7095,1.7675,4.102],V([-.63139,.77547,0]).normalize(),V([0,0,-1]),()=>{
    b.panel([.177,-.012,-.0635],[.068,.117,.012],steel,.009,.0016,'anodized')
    b.panel([.166,-.011,-.047],[.041,.098,.025],silver,.006,.002,'metal')
    for(const y of [-.053,.03])b.bolt(.2,y,-.0575,.006)
  })
  b.face([-.59619,1.94113,4.11465],V([-.27874,.95972,.03528]).normalize(),V([-.12308,.00074,-.9924]),()=>{
    casting(b)
    b.face([0,0,0],X,Z,()=>jaw(b))
    b.face([-.153,.153,0],Y,Z,()=>jaw(b))
    b.tube([[.105,.006,0],[.138,.006,0],[.164,.027,.004],[.16,.077,.011],
      [.135,.111,.021],[.113,.122,.046],[.113,.122,.05]],.0051,steel,.023,'braid',10)
    b.panel([.094,.121,.044],[.045,.03,.017],0x90959a,.006,.002,'anodized')
    b.bolt(.084,.121,.0525,.0048)
  })
}

// Model the two small rail-borne fittings around the end cap. Keep
// the release tab and the hinge out of the swept volume of the glove.
export function clip(b:Fixture,base:Vector3,along:Vector3,out:Vector3){
  const up=out.clone().cross(along).normalize()
  b.face(base.toArray(),out,up,()=>{
    b.panel([-.011,0,0],[.023,.054,.038],silver,.005,.002,'metal')
    b.panel([-.01,.024,.029],[.032,.046,.033],steel,.005,.002,'anodized')
    b.face([-.0225,0,0],V([-1,0,0]),Y,()=>{
      for(const y of [-.015,.015])b.bolt(0,y,0,.005)
    })
    b.axis([-.01,.025,.031],[-.018,.092,.162],l=>{
      b.turn([0,0,0],[[0,0],[.021,0],[.025,.005],[.025,.024],[.03,.029],[.03,.037],
        [.034,.045],[.035,l-.02],[.033,l-.008],[.029,l],[0,l]],0x939899,20,'anodized')
      b.disc([0,0,l+.001],.026,.003,charcoal,'rubber',24)
      b.disc([0,0,l+.003],.013,.003,steel,'metal',24)
      b.detail(()=>{
        b.bolt(0,0,l+.0045,.006)
        b.disc([0,0,.041],.034,.006,brass,'metal',24)
        b.disc([0,0,l-.019],.035,.004,aluminum,'metal',24)
        b.at([.034,0,l-.05],()=>{
          b.panel([0,0,0],[.006,.026,.045],champagne,.002,.001,'metal')
          b.bolt(.003,0,.015,.004,X)
        },[0,0,tau/4])
      })
    })
  })
}
