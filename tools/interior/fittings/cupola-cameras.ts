import {Build,type XYZ} from '../mesh'
import {cameraBody} from './camera-body'
import {annulus} from './rings'
import {cover,metal as m,screw} from './mechanical'
import {stock} from './markings'
import {line} from './lines'

const dark=0x25272b

function clamp(b:Build,x:number,y:number,z:number,r:number){
  b.at([x,y,z],()=>{
    b.at([0,0,0],()=>annulus(b,[0,0,.018],r+.007,r+.00052,.036,m.nickel,'metal',18),
      [0,Math.PI/2,0])
    cover(b,[0,0,.041],.038,.039,.024,dark,'anodized',.004)
    b.disc([0,0,.045],.0185,.016,m.tungsten,'metal',16)
    screw(b,.012,.01,.041,.0023)
  })
}

function pivot(b:Build,p:XYZ){
  b.at(p,()=>{
    b.disc([0,0,0],.022,.034,dark,'anodized',18)
    b.disc([0,0,.017],.0175,.005,m.nickel,'metal',16)
    b.disc([0,0,.022],.009,.009,m.gun,'metal',8)
    screw(b,0,0,.025,.0039)
  })
}

// Aim the shorter zoom obliquely up through the pane. The body sits
// low and outboard to clear the shutter wheel and the centre window.
function mounted(b:Build){
  const foot:XYZ=[.169,.036,.166],joint:XYZ=[.169,.127,.144],plate:XYZ=[.169,.207,.196]
  clamp(b,.169,0,.099,.0167)
  b.rod([.169,0,.14],foot,.012,m.iron,'metal',12)
  b.rod(foot,joint,.0114,dark,'anodized',14)
  b.rod(joint,plate,.0115,m.tungsten,'metal',14)
  pivot(b,foot)
  pivot(b,joint)
  const position:XYZ=[.169,.116,.342]
  b.at(position,()=>{
    b.box([0,-.087,-.1465],[.047,.016,.068],dark,'anodized',.003)
    cameraBody(b,false)
    line(b,[[-.063,-.009,-.008],[-.092,-.009,-.007],[-.113,-.045,-.031],
      [-.087,-.119,-.102],[-.028,-.122,-.162],[0,-.108,-.158],[0,-.093,-.157]],
      .00265,{jacket:'tracer',ties:[.17,.799],tags:[[.573,'CAM 1']]})
  },[1.1,0,0])
}

// The larger 400 mm lens is stowed parallel to the lower rail. Its
// collar and a second boot near the objective take the restraint load.
function stored(b:Build){
  b.at([-.217,-.148,.185],()=>{
    cameraBody(b,true)
    b.box([0,-.092,-.164],[.046,.017,.071],dark,'anodized',.003)
    line(b,[[-.066,.014,-.016],[-.091,.033,-.04],[-.092,.041,-.101],[-.08,.018,-.168],
      [-.075,.002,-.191],[-.044,-.015,-.198]],.0038,
      {jacket:'fabric',color:m.iron,tags:[[.51,'CAM 4']],ties:[.671]})
  },[0,-Math.PI/2,0])
  clamp(b,-.053,-.303,.091,.0148)
  b.rod([-.053,-.303,.139],[-.053,-.286,.181],.01,m.tungsten,'metal')
  b.rod([-.053,-.286,.181],[-.053,-.232,.185],.011,m.iron,'metal')
  pivot(b,[-.053,-.282,.181])
  b.at([.153,-.148,.185],()=>{
    annulus(b,[0,0,.014],.0818,.0766,.028,0x3a4048,'soft',36)
  },[0,Math.PI/2,0])
  b.rod([.153,-.166,.114],[.153,-.165,.018],.019,m.tungsten,'metal')
  cover(b,[.153,-.165,.037],.065,.089,.04,dark,'anodized')
  stock(b,[.153,-.171,.2672],.025,18)
}

export function cupolaCamera(b:Build,i:number){
  if(i===4)mounted(b)
  if(i===5)stored(b)
}

