import {Fixture,X,Y,Z,type XYZ} from '../worksites/machine'
import type {Rect} from '../interior/mesh'
import {gimbalLabels} from './graphics'
import {conduit} from './mast-canister'

// The bearing axis is the origin in Y and Z. The canister is displaced
// 127 mm from it. Dimensions are from the eight IGOAL beta assemblies.
// The electronics and the platform rotate together, with two flats at
// the top of the casting for the feet of the modification kit.
const both=[-1,1]
const aft=X.clone().negate(),port=Y.clone().negate(),down=Z.clone().negate()
const ivory=0xe5dfcf,white=0xe6e6e0,light=0xd7d9d5,alloy=0xb4b5b0
const gray=0x929793,steel=0x707372,black=0x242426,bronze=0x876039,brass=0xc3a064
const shunt={origin:[-1.107,-.005,-1.162] as XYZ,out:down,w:.813,h:.305,d:.521}
const control={origin:[-1.105,-.746,-.114] as XYZ,out:port,w:.589,h:.302,d:.374}

function casting(b:Fixture){
  b.box([-1.095,0,-.118],[.322,.77,1.075],alloy,'metal')
  for(const s of both){
    const rim=(x:number):XYZ[]=>[[x,s*.17,.408],[x,s*.228,.517],
      [x,s*.331,.517],[x,s*.385,.408]]
    const a=rim(-1.271),c=rim(-.934)
    b.strip(a,c,light,'metal')
    b.quad(a[0],a[1],a[2],a[3],light,'metal')
    b.quad(c[3],c[2],c[1],c[0],light,'metal')
  }
  // Exposed rectangular pockets on the inboard face, underneath the
  // bearing. Leave the flange and the rolled shaft on their own axis.
  for(const z of [-.646,-.463,-.28,-.096,.088,.271,.41])
    b.box([-1.262,0,z],[.018,.77,.019],light,'metal')
  for(const i of [-2,-1,0,1,2]){
    const y=.1875*i
    b.box([-1.26,y,-.118],[.017,.019,1.068],light,'metal')
  }
  b.face([-1.254,0,0],aft,Z,()=>{
    b.turn([0,0,0],[[.213,-.001],[.213,.017],[.206,.024],[.18,.024],[.18,0]],gray,32)
  })
  // The two rail centres sit at different heights. Take up the gap
  // between each pair of original standoffs and the side of the casting.
  for(const s of both)for(const x of [-1.197,-1.012])
    b.box([x,s*.383,s>0?-.012:-.572],[.069,.024,.07],steel,'metal')
  // The red leads run over the rolled flange and into the two
  // sockets immediately above the shunt unit. Leave room for both
  // gold grips on the sides of the casting.
  b.panel([-1.104,.394,-.467],[.234,.042,.244],gray,.019,.002,'metal')
  for(const s of both){
    const a=56-s*1.85,r=a*Math.PI/180
    const y=.623*Math.sin(r),z=-.127-.623*Math.cos(r)
    const x=-1.122-s*.027
    b.rod([x,.398,-.471],[x,.462,-.471],.024,steel,'metal',10)
    conduit(b,[[-.955,y,z],[-1.002,y,z],[x+.04,y+.007,z],[x+.013,.51,-.471],
      [x,.483,-.471],[x,.449,-.471]],.016)
  }
}

// The covers are removed on activation. Each enclosure has a sealing
// strip across the centre of the lid and a second one down the sides.
// Form the gap between the panels from a slightly recessed black core.
function housing(b:Fixture,w:number,h:number,d:number,paint:number){
  b.panel([0,0,-d*.5],[w-.005,h-.005,d-.005],black,.009,.002,'metal')
  for(const s of both)for(const t of both)
    b.panel([s*(w+.009)*.25,t*(h+.009)*.25,-d*.5],
      [(w-.009)*.5,(h-.009)*.5,d],paint,.007,.0025,'paint')
  // Axial release bolt. Carry the washer and the guide in the base
  // mesh so the long hex drive is still visible beyond the fittings.
  b.box([0,0,.002],[.069,.086,.011],gray,'metal')
  b.turn([0,0,0],[[.032,.004],[.032,.012],[.028,.015],[.018,.015]],steel,16)
  b.turn([0,0,0],[[.02,.012],[.02,.033],[.017,.036],[.012,.036]],alloy,12)
  b.turn([0,0,0],[[.022,.033],[.022,.043],[.02,.046],[.01,.046]],light,6)
  b.turn([0,0,0],[[.01,.046],[.01,.039],[0,.039]],black,6)
}

export function platform(b:Fixture){
  casting(b)
  for(const unit of [shunt,control])
    b.face(unit.origin,unit.out,X,()=>housing(b,unit.w,unit.h,unit.d,unit===shunt?white:ivory))
}

// Clear the quantized case surface but stay below the 1.17 mm offset
// of the hemisphere rays. Otherwise a label shadows the entire grid
// cell under it, even on the level which hides the label.
function plate(b:Fixture,x:number,y:number,w:number,h:number,rect:Rect,z=0){
  b.decal([x,y,z+.0008],w,h,rect)
  const rim=(d:number):XYZ[]=>both.flatMap(s=>both.map((j):XYZ=>
    [x+s*j*(w*.5+d*.0008),y+s*(h*.5+d*.0008),z+.0008-.002*d]))
  b.strip(rim(0),rim(1),steel,'metal')
}

type Labels=ReturnType<typeof gimbalLabels>

function shuntFace(b:Fixture,marks:Labels){
  // KSC-06pd1180 and 1181. Two shallow folded lids, a lug and
  // gold lock plate at centre and four dark corner inserts.
  for(const s of both){
    b.box([s*.231,-.038,.0007],[.331,.009,.0038],light,'metal')
    b.box([s*.231,.036,.0005],[.331,.006,.003],light,'metal')
    b.box([s*.066,0,.0006],[.006,.078,.003],light,'metal')
    for(const t of both){
      b.turn([s*.385,t*.132,0],[[.013,-.002],[.013,.002],[.01,.004],[0,.004]],black,10)
      b.bolt(s*.385,t*.132,.004,.0043)
    }
    for(const x of [.073,.211,.346])b.bolt(s*x,0,-.0025,.0037)
    b.box([s*.018,-.089,.001],[.026,.116,.005],steel,'metal')
    for(const v of [-.131,-.102,-.047])b.bolt(s*.019,v,.0035,.0042)
    b.box([s*.039,.002,.004],[.012,.073,.017],brass,'metal')
  }
  b.panel([0,.083,.002],[.056,.112,.009],brass,.006,.001,'metal')
  for(const s of both)b.bolt(.021*s,.129,.0065,.0036)
  plate(b,0,.107,.047,.013,marks.lock,.0065)
  plate(b,-.233,.082,.195,.064,marks.shunt)
  plate(b,.205,.087,.134,.039,marks.direction)
  // The rear tray has two ranks of small screws, a firmware card
  // and a yellow edged electrostatic discharge warning.
  b.face([0,-shunt.h*.5,0],Y.clone().negate(),Z,()=>{
    plate(b,-.275,-.079,.116,.053,marks.firmware)
    plate(b,.277,-.078,.106,.045,marks.warning)
    for(const y of [-.014,-.162,-.472]){
      for(let i=0;i<16;i++)b.bolt((i-7.5)*.0515,y,0,.0037)
    }
    for(const s of both){
      b.box([s*.202,-.167,0],[.385,.004,.003],alloy,'metal')
      for(const y of [-.071,-.254,-.337,-.416])b.bolt(s*.395,y,0,.004)
    }
  })
  for(const s of both)b.face([s*shunt.w*.5,0,0],X.clone().multiplyScalar(s),Y,()=>{
    for(const t of both)for(let i=0;i<6;i++)b.bolt(s*(.018+i*.084),t*.14,0,.0042)
  })
}

// ISS075-E-0010873. Brown edge strips, fastening line, two narrow
// black seams and a recessed lid on the face toward the mast barrel.
function controller(b:Fixture,marks:Labels){
  plate(b,-.147,-.092,.191,.064,marks.controller)
  for(const s of both){
    b.box([s*.283,0,.001],[.02,.297,.004],bronze,'metal')
    b.box([0,s*.14,.001],[.587,.022,.004],bronze,'metal')
    for(const t of both)b.bolt(s*.283,t*.077,.003,.004)
    b.face([s*control.w*.5,0,0],X.clone().multiplyScalar(s),Y,()=>{
      for(const t of both){
        b.box([s*.177,t*.14,.001],[.354,.021,.005],bronze,'metal')
        for(const j of [.035,.113,.19,.267,.339])b.bolt(s*j,t*.14,.0035,.0045)
      }
      b.box([s*.011,0,.001],[.022,.297,.005],bronze,'metal')
      b.box([s*.348,0,.001],[.022,.297,.005],bronze,'metal')
    })
  }
  for(let i=0;i<9;i++)for(const s of both)b.bolt(.066*i-.264,s*.14,.003,.004)
  b.face([0,control.h*.5,0],Y,Z.clone().negate(),()=>{
    for(const s of both){
      b.box([s*.279,.168,.001],[.03,.334,.006],ivory,'metal')
      b.box([s*.265,.168,.001],[.007,.334,.004],brass,'metal')
      b.box([s*.289,.168,.002],[.009,.334,.007],bronze,'metal')
      b.box([s*.034,.168,.001],[.005,.332,.005],black,'metal')
    }
    b.box([0,.017,.001],[.584,.031,.006],ivory,'metal')
    b.box([0,.031,.001],[.574,.007,.004],brass,'metal')
    b.box([0,.004,.002],[.584,.009,.007],bronze,'metal')
  })
}

export function platformFittings(b:Fixture){
  const marks=gimbalLabels()
  b.face(shunt.origin,shunt.out,X,()=>shuntFace(b,marks))
  b.face(control.origin,control.out,X,()=>controller(b,marks))
  b.face([-1.278,0,0],aft,Z,()=>{
    for(let i=0;i<18;i++){
      const a=(2*i+1)*Math.PI/18
      b.bolt(.196*Math.cos(a),.196*Math.sin(a),0,.006)
    }
  })
}
