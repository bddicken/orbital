import {junction} from '../../src/station/mast-layout'
import {Build,X,Y,type XYZ} from '../interior/mesh'
import {Fixture} from '../worksites/machine'
import {conduit} from './mast-canister'

// ISS075-E-0010907 and ISS074-E-0403089 show the two rows of
// strain reliefs on the folded sheet, the different cable sleeves
// and the backshells below it. The Y branches on the hidden side
// are routed to the pair of trunk leads over the mast canister.
const plate=0xdeddd6,silver=0xc7c6c1,nickel=0xa9a294,steel=0x77726c
const red=0x702e24,black=0x342b28,amber=0x966b36
const signs=[-1,1]
const stations=[1.064,1.166],height=[-.062,.021]
const {PI}=Math

export function powerPlate(b:Build,s:number){
  const side=(path:XYZ[])=>path.map(([x,y,z]):XYZ=>[x,s*y,z])
  b.box([1.218,s*.803,-.018],[.009,.309,.190],plate)
  b.box([1.121,s*.95,-.019],[.211,.005,.184],silver,'metal')
  b.box([1.121,s*.66,-.019],[.211,.009,.182],plate)
  b.box([1.12,s*.804,.063],[.205,.298,.009],plate)
  for(const x of [1.027,1.214]){
    b.box([x,s*.805,-.108],[.019,.298,.007],plate,'metal')
    b.box([x,s*.805,-.093],[.008,.298,.026],silver,'metal')
  }
  for(const j of signs){
    const h=height[(j+1)/2],z=junction.z+j*junction.pitch*.5
    const exit:XYZ=[1.04,.758,z]
    // Y-cable take-off. One input from the blanket, one from iROSA,
    // and the common trunk continuing along the canister.
    b.rod([.984,s*.737,z],[1.054,s*.743,z],.021,nickel,'metal',12)
    b.rod([1.023,s*.736,z],[1.032,s*junction.y,z],.018,steel,'metal',10)
    b.rod([junction.x,s*junction.y,z],[1.037,s*junction.y,z],.016,red,'metal',10)
    for(const [i,x] of stations.entries()){
      b.rod([x,s*.917,h],[x,s*.994,h],.019,nickel,'metal',12)
      conduit(b,side(i?
        [[x,.937,h],[x,.883,h],[x-.011,.827,h],[1.106,.789,h],[1.071,.772,z],exit]:
        [[x,.931,h],[x,.875,h],[x-.008,.836,h],[1.044,.795,z],exit]),.0124,!i&&j>0)
    }
  }
  // The two short runs bend directly into the back of the box. The
  // other two turn up to the lower edge and run along the blanket.
  conduit(b,side([[1.064,.97,.021],[1.063,1.024,.022],[1.036,1.059,.026],
    [1.013,1.082,.052],[.991,1.103,.126],[1.002,1.127,.184],[1.036,1.13,.203]]),.0128)
  conduit(b,side([[1.166,.969,.021],[1.166,1.024,.022],[1.164,1.069,.023],
    [1.164,1.093,.041],[1.165,1.101,.07]]),.0128)
}

export function plateFittings(b:Fixture,s:number){
  const out=Y.clone().multiplyScalar(s)
  for(const x of stations)for(const z of height){
    b.at([x,s*.95,z],()=>{
      b.turn([0,0,0],[[.012,-.054],[.016,-.045],[.016,-.03],[.020,-.028],
        [.020,-.022],[.019,-.022]],red,14)
      b.turn([0,0,0],[[.020,-.025],[.020,-.02],[.018,-.02],[.018,-.012],
        [.023,-.012],[.023,.009],[.019,.009],[.019,.034],[.021,.034],
        [.021,.04],[.017,.04]],silver,16)
      b.turn([0,0,0],[[.021,.008],[.026,.008],[.026,.025],[.021,.025]],nickel,8)
      b.turn([0,0,0],[[.020,.039],[.020,.055],[.015,.069],[.014,.083],
        [.012,.084]],red,14)
      for(const z of [-.019,.031])b.disc([0,0,z],.0196,.002,black,'metal',14)
      b.disc([0,0,.029],.0201,.003,amber,'metal',14)
      for(let i=0;i<4;i++)b.at([0,0,0],()=>{
        b.box([.025,0,.017],[.004,.008,.017],silver,'metal')
      },[0,0,i*PI/2])
    },[-s*PI/2,0,0])
  }
  for(const j of signs){
    const z=junction.z+j*junction.pitch*.5
    b.at([junction.x,s*junction.y,z],()=>{
      b.turn([0,0,0],[[.016,-.064],[.017,-.052],[.018,-.024],
        [.016,-.017],[.016,.002],[.014,.008],[.011,.008]],silver,14)
      b.disc([0,0,-.033],.020,.015,steel,'metal',8)
      for(const t of [-.048,-.011])b.disc([0,0,t],.0185,.004,amber,'metal',14)
      b.disc([0,0,.003],.0166,.004,red,'metal',14)
    },[0,-PI*.5,0])
    for(const x of [1.032,1.209])b.bolt(x,s*.9525,-.02+j*.076,.005,out)
    for(const k of signs)b.bolt(1.2225,s*(.799+j*.109),-.031+k*.058,.005,X)
    const u=1.105+j*.047
    b.box([u,s*.948,-.02],[.067,.016,.008],silver,'metal')
    b.bolt(u,s*.956,-.02,.004,out)
  }
  // The backshells are secured independently of the two sockets.
  b.box([1.218,s*.75,.007],[.016,.048,.109],nickel,'metal')
  for(const j of signs){
    const z=junction.z+j*.024
    b.rod([1.003,s*.735,z],[1.029,s*.741,z],.021,silver,'metal',12)
    b.rod([1.011,s*.737,z],[1.024,s*.740,z],.023,steel,'metal',8)
    b.rod([1.067,s*.779,z],[1.096,s*.791,z-.017],.015,amber,'metal',10)
    b.box([1.139,s*.762,z],[.16,.014,.012],nickel,'metal')
  }
}
