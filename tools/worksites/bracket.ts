import {ExtrudeGeometry,Matrix4,Shape} from 'three'
import {X,V,steel,silver,aluminum,champagne,charcoal,brass,tau,type Fixture} from './machine'

// The outer link changes axis by 30 degrees relative to the grapple.
// Model the keeper and the two parallel shafts in their common frame.
export function linkage(b:Fixture){
  b.at([0,0,0],()=>{
    const out=V([-1,0,0])
    const vertical=V([0,.95106,-.30902])
    // Lower collar, diagonal cheek plates and bearing on the inner pin.
    b.rod([.538,0,-.235],[.597,0,-.235],.028,silver,'metal',24)
    b.rod([.568,0,-.235],[.581,0,-.235],.036,steel,'metal',24)
    b.rod([.597,0,-.235],[.612,0,-.235],.023,brass,'metal',6)
    b.bolt(.612,0,-.235,.012,X)
    for(const s of [-1,1]){
      b.at([.591,.015+s*.033,-.14],()=>{
        b.panel([0,0,0],[.043,.012,.189],champagne,.004,.002,'metal')
        b.panel([0,.007*s,-.085],[.062,.009,.057],silver,.004,.002,'metal')
      },[-.155,.125,0])
      b.rod([.579,s*.028,-.234],[.579,s*.055,-.234],.017,aluminum,'metal',16)
      b.bolt(.579,s*.055,-.234,.012,V([0,s,0]))
    }
    b.panel([.607,.015,-.139],[.009,.067,.153],0x968566,.004,.001,'metal')
    // Upper spindle and triangular flange. All silhouette edges have
    // a bevel or a turned lip. The tube carries on through the hinge.
    b.face([.689,.03,-.046],out,vertical,()=>{
      b.turn([0,0,0],[[0,0],[.025,0],[.025,.021],[.031,.023],[.031,.044],
        [.026,.048],[.026,.102],[.022,.105],[.022,.158],[.026,.159],
        [.03,.165],[.03,.227],[.027,.232],[.024,.232],[.024,.237],[0,.237]],champagne,30)
      b.panel([0,0,.022],[.104,.106,.022],aluminum,.014,.002,'metal')
      b.corners([0,0,.033],.077,.079,.0063)
      b.panel([0,0,.149],[.115,.123,.011],steel,.019,.002,'metal')
      b.turn([0,0,0],[[.026,.154],[.063,.154],[.064,.156],[.064,.161],[.061,.164],[.031,.164]],silver,36)
      b.detail(()=>{
        for(const h of [.048,.073,.106,.189,.216])b.disc([0,0,h],h<.14?.027:.0306,.004,steel)
        b.disc([0,0,.111],.033,.022,brass,'metal',6)
        for(let i=0;i<6;i++){
          const a=i*tau/6
          b.bolt(.053*Math.cos(a),.053*Math.sin(a),.164,.0057)
        }
        b.disc([0,0,.2371],.019,.002,charcoal,'anodized',20)
        b.bolt(0,0,.2381,.013)
      })
      // Hollow square index and its short neck. Leave the sightline open.
      b.panel([0,.063,.161],[.024,.026,.031],steel,.004,.001,'metal')
      for(const s of [-1,1]){
        b.panel([0,.105+.036*s,.15],[.079,.008,.029],charcoal,.002,.001,'anodized')
        b.panel([s*.035,.105,.15],[.009,.067,.03],charcoal,.002,.001,'anodized')
        b.bolt(s*.034,.141,.1645,.0039)
      }
    })
    // Upright on the outer side of the bearing. Its broad face and
    // narrow return flanges run together for the full length.
    b.face([.702,.283,-.126],X,vertical,()=>{
      b.panel([0,0,0],[.049,.628,.046],aluminum,.011,.003,'metal')
      for(const s of [-1,1])b.panel([s*.025,0,0],[.007,.637,.053],silver,.002,.001,'metal')
      for(const t of [-.26,.118,.303]){
        b.disc([0,t,.024],.025,.009,steel)
        b.disc([0,t,-.025],.024,.015,steel)
        b.bolt(0,t,.0285,.0145)
        b.rod([0,t,-.027],[0,t,-.078],.015,0xb2a783,'metal',18)
        b.disc([0,t,-.072],.02,.016,champagne,'metal',8)
        b.bolt(0,t,-.08,.0085,V([0,0,-1]))
      }
      b.detail(()=>{
        b.panel([0,-.107,.024],[.034,.142,.005],silver,.004,.001,'metal')
        b.tag([0,-.107,.0269],.108,.029,'S0  •  AFT','serial',tau/4)
        for(const s of [-1,1])b.bolt(0,-.107+.064*s,.0265,.0044)
        b.panel([0,.23,-.054],[.033,.158,.019],0xb5985e,.009,.002,'metal')
        for(const y of [.164,.294])b.bolt(0,y,-.0635,.007,V([0,0,-1]))
      })
    })
  },[0,-tau/12,0])

  // Sloping shields over the two protrusions in the blanket. Fold the
  // sheet over each ridge and hem the edges down to the base flange.
  for(const [x,y,width,height,d] of [[.497,-.076,.289,.529,.126],[.738,.041,.146,.244,.064]]){
    b.at([x,y,-.237],()=>{
      const u=width*.5,v=height*.5
      b.panel([0,0,-.002],[width+.025,height+.026,.021],steel,.013,.002,'anodized')
      const contour=new Shape()
      const top=-u*.31
      contour.moveTo(-u,0)
      contour.lineTo(-u,.013)
      contour.lineTo(top-.007,d-.005)
      contour.lineTo(top+.006,d)
      contour.lineTo(u,.014)
      contour.lineTo(u,0)
      const sheet=new ExtrudeGeometry(contour,{depth:height-.005,bevelSize:.002,bevelThickness:.0025,bevelSegments:2})
      b.piece(sheet.rotateX(tau/4).translate(0,v-.0025,0),new Matrix4(),0xb9bab6,'anodized')
      b.detail(()=>{
        b.panel([top,0,d-.001],[.014,height,.006],aluminum,.003,.001,'metal')
        for(const j of [-1,1])for(const s of [-1,1]){
          b.bolt(j*(u+.007),s*(v-.016),.0085,.0045)
          b.panel([j*(u-.005),s*(v-.018),.013],[.017,.036,.008],champagne,.005,.001,'metal')
        }
      })
    },[-.019,-.011,0])
  }

  // A clevis under the inboard end of the carrier, with a through-pin
  // and a safety clip at both ends.
  b.at([-.531,0,-.227],()=>{
    b.panel([0,0,-.009],[.105,.194,.026],silver,.011,.002,'metal')
    b.corners([0,0,.004],.078,.163,.008)
    for(const s of [-1,1]){
      b.panel([0,.063*s,.098],[.039,.019,.218],0xaca89b,.006,.002,'metal')
      b.rod([0,.072*s,.187],[0,.084*s,.187],.021,champagne,'metal',20)
      b.bolt(0,.084*s,.187,.013,V([0,s,0]))
    }
    b.rod([0,-.055,.187],[0,.055,.187],.011,steel,'metal',20)
  })
}

// A stamped, continuous chevron. No joint at the apex to flash when
// the eye passes over the lid at grazing incidence.
export function lid(b:Fixture){
  const shape=new Shape()
  shape.moveTo(0,-.207)
  for(const [x,y] of [[.019,-.201],[.215,.221],[.211,.229],[.177,.244],[.17,.241],
    [0,-.132],[-.17,.241],[-.177,.244],[-.211,.229],[-.215,.221],[-.019,-.201]])shape.lineTo(x,y)
  shape.closePath()
  b.piece(new ExtrudeGeometry(shape,{depth:.006,bevelSize:.005,bevelThickness:.004,bevelSegments:3}),
    new Matrix4().makeTranslation(0,0,.004),0xd4d4cd,'paint')
  for(const x of [-.285,.285])for(const y of [-.286,.286]){
    b.rod([x,y,-.445],[x,y,.013],.018,aluminum,'metal',20)
    b.disc([x,y,.006],.023,.009,steel,'anodized',20)
    b.disc([x,y,.014],.018,.012,silver,'metal',8)
    b.bolt(x,y,.02,.011)
  }
}
