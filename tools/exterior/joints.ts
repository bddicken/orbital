import {Vector3} from 'three'
import {Build,TAU,Y,Z,type XYZ} from '../interior/mesh'
import {armature} from '../../src/station/canadarm'
import {black,blanket,bronze,cloth,cover,film,hem,ink,ti} from './arm-fabric'
import {label} from './graphics'

const origin:XYZ=[0,0,0]
export const pitch=armature[3].axis
export const v=(i:number)=>armature[i].pivot
export const axis=(i:number)=>armature[i].axis
export const unit=(n:Vector3)=>n.clone().negate()

// Thermal-control patches, pull tabs and the black edge of the bearing
// are visible even in a strongly backlit view of a folded wrist.
export function joint(b:Build,at:Vector3,normal:Vector3,transverse:Vector3,n:number){
  b.face(at.toArray(),normal,transverse,()=>{
    b.disc(origin,.219,.397,0x807361,'metal',32)
    blanket(b,[[-.208,.179,0],[-.209,.228,.39],[-.176,.252],[-.105,.262],[-.027,.261],[.056,.26],
      [.121,.265],[.165,.259],[.196,.234,.6],[.201,.194,.2],[.189,.159,0]],cover,n,32)
    for(const z of [-.129,.12]){
      blanket(b,[[z-.01,.254,.5],[z-.007,.266,.81],[z+.004,.268],[z+.009,.256]],hem,n)
    }
    b.disc([0,0,-.205],.197,.016,hem,'soft')
    b.disc([0,0,-.218],.119,.013,cloth,'soft')
    b.disc([0,0,-.228],.058,.012,ink,'metal',10)
    b.disc([0,0,-.238],.035,.016,ti,'metal',10)
    b.disc([0,0,-.246],.018,.008,black,'metal',6)
    b.box([0,-.079,-.228],[.041,.108,.018],0x837359,'metal')
    b.disc([0,0,.198],.194,.041,0xa59377,'metal',32)
    b.disc([0,0,.224],.192,.019,black,'metal',32)
    b.disc([0,0,.24],.19,.016,0x655a49,'metal',32)
    if(n!==4&&n!==5)b.disc([0,0,.27],.174,.06,ti,'metal',32)
    for(let j=0;j<4;j++)b.at(origin,()=>{
      b.box([0,.192,.225],[.048,.022,.02],0x352f28,'metal')
      b.rod([0,.194,.225],[0,.214,.225],.007,ti,'metal',6)
      b.box([0,.26,0],[.206,.024,.182],cloth,'soft',.008)
      b.box([0,.275,.013],[.133,.011,.085],0x887f73,'metal')
      b.box([0,.281,.013],[.125,.005,.077],(j+n)%3===0?0xcac4b7:0x524d48,'metal')
      if(j===n%4)b.face([0,.284,.012],Y,Z,()=>{
        b.decal(origin,.098,.036,label(['SR','SY','SP','EP','EP','WP','WY'][n-1]+' • '+(n<4?'1':'2'),'#ddd8c7'))
      })
      if(j%2===1){
        b.box([.048,.243,-.14],[.09,.038,.026],ink,'metal')
        b.rod([.048,.25,-.14],[.048,.273,-.14],.012,ti,'metal',6)
        b.box([.013,.249,-.169],[.026,.023,.053],bronze,'metal')
      }
    },[0,0,j*TAU/4])
  })
}

function drive(b:Build,at:Vector3,normal:Vector3,up:Vector3,length:number){
  b.face(at.toArray(),normal,up,()=>{
    film(b,[[.159,.183],[.228,.198],[length-.216,.186],[length-.148,.176]],ti)
    const seam=length-.284
    blanket(b,[[.173,.164],[.219,.183],[.252,.199],[seam-.017,.209],
      [seam,.214],[seam+.032,.214],[seam+.077,.192],[seam+.095,.16]],cover,3)
    b.disc([0,0,seam+.011],.22,.03,ink,'metal',32)
    b.disc([0,0,seam-.013],.213,.025,bronze,'metal',32)
    for(let j=0;j<8;j++)b.at([0,0,seam],()=>{
      b.box([0,.219,0],[.023,.012,.051],0x27231d,'metal')
      b.rod([0,.222,0],[0,.236,0],.008,ti,'metal',6)
    },[0,0,j*TAU/8])
    b.cable([[.089,.18,.232],[.115,.201,.251],[.116,.207,seam],[.089,.19,length-.221]],.007,0xc5b799,'soft',9)
  })
}

// The yaw/roll pair is mirrored at the far end. Each soft joint rotates
// with its outgoing link. The collar stays on the differential side.
export function knuckle(b:Build,index:number){
  if(index===1){
    joint(b,v(1),axis(1),axis(2),1)
    drive(b,v(1),axis(2),axis(1),.7026)
  }else if(index===2){
    joint(b,v(2),unit(axis(2)),pitch,2)
    drive(b,v(2),unit(pitch),axis(2),.5692)
  }else if(index===5){
    joint(b,v(5),pitch,axis(6),6)
    drive(b,v(5),unit(axis(6)),pitch,.7026)
  }else if(index===6){
    joint(b,v(6),axis(6),axis(7),7)
    b.face(v(7).toArray(),axis(7),axis(6),()=>{
      b.disc([0,0,.047],.195,.133,ti,'metal')
      b.disc([0,0,.01],.211,.028,black,'metal')
      b.disc([0,0,.032],.207,.017,bronze,'metal')
    })
  }
}

export function panTilt(b:Build,side:number){
  b.box([0,0,.023],[.214,.208,.069],0x695349,'metal',.009)
  b.disc([0,0,.091],.085,.09,0x9f8358,'metal')
  b.disc([0,0,.132],.097,.022,ink,'metal')
  b.box([0,0,.229],[.157,.182,.181],cover,'soft',.026)
  b.box([.076*side,0,.277],[.087,.127,.227],0xd1cdbc,'soft',.011)
  b.rod([.101*side,0,.365],[.186*side,0,.365],.069,ti,'metal')
  b.face([.205*side,0,.365],Y.clone().multiplyScalar(-side),Z,()=>{
    b.box([0,0,-.02],[.174,.256,.34],cloth,'soft',.026)
    b.box([0,-.092,-.078],[.175,.111,.218],hem,'soft',.018)
    b.box([0,.016,.136],[.191,.229,.044],ti,'metal',.008)
    b.box([0,.038,.162],[.168,.158,.014],black,'metal',.006)
    b.disc([0,.038,.177],.074,.03,0x56504b,'metal')
    b.at([0,.038,0],()=>film(b,[[.171,.072],[.218,.072],[.218,.064],[.184,.064]],black))
    b.disc([0,.038,.191],.056,.012,0x0d1b29,'visor')
    b.sphere([0,.038,.197],[.039,.039,.007],0x162b30,'visor')
    b.box([0,.126,.19],[.181,.012,.11],0xe3e3dd,'metal')
    for(const x of [-1,1]){
      b.disc([x*.057,-.068,.163],.021,.02,0x605644,'metal')
      b.disc([x*.057,-.068,.175],.016,.006,0xa8abaa,'visor')
    }
    b.box([0,.125,-.024],[.149,.017,.121],ti,'metal')
    b.box([0,.136,-.024],[.122,.008,.111],0x676c71,'metal')
    b.decal([0,-.066,.162],.067,.024,label('C P A'))
    b.cable([[-.062,-.066,-.13],[-.106,-.14,-.161],[-.153,-.136,-.097],[-.144,-.082,.028]],.013,0x80725f,'soft',10)
  })
}
