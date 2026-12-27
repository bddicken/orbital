// Small Fine Arm in its folded berth. Dimensions come from SFA_SR through
// SFA_WR. In this pose the neighbouring pitch pivots are only 435 mm apart.
import {blanket,ring} from '../exterior/arm-blanket'
import {cloth} from './blanket'
import {Fixture,Y,Z,V,white,aluminum,steel,seal,silver,black,brass,tau,type XYZ} from './machine'
import {slab} from './zenith'

const origin:XYZ=[0,0,0],ny=V([0,-1,0]),nx=V([-1,0,0])

function drive(b:Fixture,length:number,r:number){
  const a=length/2
  blanket(b,[[-a,.75*r,.19],[-a+.005,.94*r,.51],[-a+.011,r,.63],
    [-a*.35,r,.75],[a*.28,r,.86],[a-.012,r,.71],[a-.004,.95*r,.52],[a,.76*r,.17]],
    cloth,2*b.element+length,18)
  b.turn(origin,[[0,-a],[.8*r,-a],[.8*r,a],[.74*r,a+.003],[0,a+.003]],0xbcb9ad,18,'paint')
  b.turn(origin,[[.58*r,a+.002],[.58*r,a+.006],[.51*r,a+.009],[0,a+.009]],aluminum,18,'metal')
  b.disc([0,0,a+.01],.012,.005,steel,'metal',8)
  b.detail(()=>{
    for(let j=0;j<6;j++)b.stud(ring(j*tau/6,.44*r,a+.009),.0038,.003,steel)
  })
}

function link(b:Fixture,shoulder:boolean){
  const x=shoulder?.1125:.2913,z=shoulder?.4203:.3231
  if(shoulder)b.face([0,-.143,0],Y,Z,()=>drive(b,.224,.082))
  b.face([x,shoulder?-.141:-.157,z],Y,Z,()=>drive(b,shoulder?.234:.177,shoulder?.081:.074))
  const points:XYZ[]=shoulder?[[0,-.173,.043],[0,-.173,.27],[.013,-.173,.322],
    [.064,-.173,.383],[x,-.173,z]]:[[0,-.173,.037],[.012,-.173,.1],
    [.059,-.173,.157],[.168,-.173,.246],[x,-.173,z]]
  b.tube(points,.051,white,.043,'soft',16)
  for(const [i,j] of [[0,1],[points.length-1,points.length-2]])b.axis(points[i],points[j],()=>{
    const a=i?.02:.044
    b.turn([0,0,a],[[.05,-.018],[.064,-.016],[.065,-.01],[.065,.005],
      [.058,.009],[.048,.009]],cloth,18,'soft')
    b.disc([0,0,a+.009],.054,.005,0xbab6a7,'anodized',18)
  })
  if(!shoulder){
    b.at([-.033,-.173,.167],()=>{
      b.panel(origin,[.095,.051,.076],silver,.017,.002,'metal')
      b.disc([0,0,.039],.021,.005,steel,'metal',14)
    },[0,-1.14,0])
    return
  }
  // Thin two-lobed plate on a stand-off over the first boom.
  b.panel([0,-.092,.204],[.029,.081,.091],silver,.005,.002,'metal')
  b.face([0,-.057,0],Y,Z,()=>{
    slab(b,[[-.097,.212],[-.112,.186],[-.116,.16],[-.111,.132],[-.091,.101],
      [-.071,.093],[-.061,.095],[.098,.199],[.111,.222],[.115,.241],[.115,.262],
      [.11,.28],[.09,.31],[.071,.318],[.044,.304],[.044,.269],[.028,.253],[-.034,.253]],
    0,.01,aluminum,{bevel:.0017,finish:'metal',broad:true})
    for(const z of [.179,.227])b.bolt(0,z,.01,.005)
  })
}

function tool(b:Fixture){
  b.turn(origin,[[.056,-.004],[.056,.032],[.079,.032],[.085,.036],[.085,.049],
    [.072,.054]],silver,16,'machined')
  const profile=Array.from({length:8},(_,i)=>[.059+i*.03,.076,.83])
  blanket(b,[[.048,.072,.34],...profile,[.283,.074,.55],[.286,.062,.27]],cloth,13,20)
  // Wrist camera and two connectors on the sides of the sensor housing.
  b.panel([.052,-.087,.175],[.061,.066,.095],white,.009,.002,'paint')
  b.disc([.052,-.087,.226],.022,.015,steel,'metal',16)
  b.disc([.052,-.087,.234],.017,.003,0x263239,'window',16)
  for(const [x,y] of [[.105,-.009],[-.087,-.05]]){
    b.rod([x*.53,y*.53,.165],[x,y,.165],.017,aluminum,'metal')
    b.disc([x,y,.167],.018,.046,brass,'anodized',8)
    b.disc([x,y,.197],.015,.021,steel,'metal',10)
    b.disc([x,y,.209],.009,.005,seal,'rubber',10)
  }
  b.cable([[.02,-.063,.072],[.028,-.101,.086],[.042,-.11,.123],[.055,-.107,.144]],
    .008,0xbebbad,'braid',12)
  b.turn(origin,[[.073,.279],[.073,.29],[.066,.294],[.066,.331],
    [.063,.337],[.041,.337],[.041,.352],[.037,.358],[0,.358]],silver,24,'machined')
  b.disc([0,0,.37],.011,.024,black,'metal',10)
  for(let i=0;i<3;i++)b.at(origin,()=>{
    b.panel([-.069,0,.314],[.046,.061,.051],white,.009,.002,'paint')
    b.panel([-.074,0,.341],[.023,.046,.008],steel,.003,.001,'metal')
    b.detail(()=>{
      for(const y of [-.017,.017])b.stud([-.074,y,.345],.003,.003,aluminum)
    })
    b.face([0,0,0],Y,Z,()=>{
      slab(b,[[.02,.338],[.044,.338],[.049,.368],[.048,.391],[.043,.398],
        [.027,.398],[.024,.387],[.033,.381],[.032,.364],[.02,.358]],
      -.01,.02,steel,{bevel:.001,finish:'metal'})
    })
  },[0,0,i*tau/3])
}

export function smallArm(b:Fixture){
  switch(b.element){
    case 202:
      b.face([0,-.135,0],ny,Z,()=>{
        drive(b,.216,.083)
        b.disc([0,0,-.12],.042,.054,steel,'metal',14)
        b.disc([0,0,.121],.061,.027,seal,'rubber',16)
        b.disc([0,0,.144],.076,.053,cloth,'soft',16)
      })
      break
    case 201: case 200:
      link(b,b.element===201)
      break
    case 199:
      b.face([0,-.256,0],ny,Z,()=>{
        b.disc([0,0,-.02],.057,.061,silver,'metal',16)
        b.disc([0,0,-.017],.064,.011,seal,'rubber',16)
        b.disc([0,0,.019],.072,.073,cloth,'soft',16)
      })
      b.at([0,-.313,.02],()=>drive(b,.188,.073))
      b.panel([-.058,-.256,.008],[.087,.044,.133],steel,.008,.002,'metal')
      break
    case 198:
      b.rod([0,-.206,0],[0,-.308,0],.057,silver,'metal',16)
      b.rod([0,-.227,0],[0,-.234,0],.072,white,'soft',16)
      b.face([-.016,-.308,0],nx,Y,()=>drive(b,.172,.074))
      b.panel([-.083,-.367,-.026],[.051,.056,.087],cloth,.009,.002,'soft')
      break
    case 197:
      b.face(origin,ny,Z,()=>tool(b))
      break
  }
}
