import {Vector3} from 'three'
import {Build,type XYZ} from '../interior/mesh'
import {Fixture} from '../worksites/machine'
import {bar} from './blanket-box'

// Rear of the blanket box. The IGOAL profiles give the location and
// extent of each mechanism. ISS014-E-10075 and ISS014-E-10084 show the
// open sides of the housings and the narrow arms between the clamps.
const {PI,cos,sin}=Math
const both=[-1,1]
const locks=[1.678,2.795,3.936,5.078]
export const tensioners=[2.276,4.451]
const reels=[1.593,3.588,5.138]
const posts=[1.434,4.634]
const white=0xe1dfd3,ivory=0xd6c9aa,steel=0x818689,light=0xc5c6c4
const gray=0xaaa8a3,dark=0x383738,gold=0xc79a52
const behind=new Vector3(-1,0,0)

// Extrude a convex section with paired vertices on the two long sides.
function plate(b:Build,front:XYZ[],back:XYZ[],paint:number){
  b.strip(front,back,paint,'metal')
  for(const row of [front.slice().reverse(),back]){
    const n=row.length
    for(let i=0;i<n/2-1;i++)b.quad(row[i],row[i+1],row[n-i-2],row[n-i-1],paint,'metal')
  }
}

function reel(b:Build,y:number,sign:number){
  // A ten-sided face at each end, with one small and one large spool.
  // The last of the three pairs is mounted the other way round.
  const flange=(x:number):XYZ[]=>{
    const side=[[-.196,.044],[-.113,.095],[.034,.121],[.126,.121],[.196,.05]]
    const row=(q:number)=>side.map(([a,h]):XYZ=>[x,y+sign*a,.288+q*h])
    return [...row(1),...row(-1).reverse()]
  }
  for(const x of [.953,1.021])plate(b,flange(x),flange(x+.006),gray)
  for(const j of both){
    const a=y+sign*j*.19
    b.box([.99,a,.288],[.066,.006,.087],light,'metal')
    const at=y+sign*(j<0?-.102:.078),r=j<0?.072:.096
    b.rod([.956,at,.288],[1.023,at,.288],r-.009,steel,'metal',24)
    for(const x of [.963,1.013])b.rod([x,at,.288],[x+.005,at,.288],r,light,'metal',24)
    b.box([.989,y-sign*.017,.288+j*.091],[.066,.008,.024],light,'metal')
  }
}

function pulley(b:Build,y:number){
  const hub=(x:number,end:number,r:number,paint:number)=>
    b.rod([x,y,.296],[end,y,.296],r,paint,'metal',28)
  hub(.972,1.036,.096,0x9a7d56)
  hub(.964,.975,.099,light)
  hub(.952,.967,.064,steel)
  hub(.948,.954,.057,dark)
  for(const j of both)b.box([1.006,y+j*.1,.297],[.046,.012,.021],white,'metal')
  // Mounting yoke underneath the drive.
  const profile=(a:number):XYZ[]=>[
    [.928,y+a*.071,.181],[.928,y+a*.052,.119],[1.18,y+a*.038,.075],[1.201,y+a*.071,.181],
  ]
  plate(b,profile(-1),profile(1),ivory)
}

function latch(b:Build,y:number,hand:number,face:number){
  const z=.296+.235*face
  const outline=(depth:number):XYZ[]=>[
    [1.118,-.04],[1.148,-.072],[1.197,-.085],[1.21,-.081],
    [1.259,-.053],[1.242,-.023],[1.187,.006],[1.18,.002],
  ].map(([x,d])=>[x,y+hand*d,z+depth])
  // Link pivots between the two cheeks. The four latch arms lie
  // flat in pairs, with their hooks opening toward one another.
  for(const j of both)plate(b,outline(j*.006),outline(j*.013),light)
  b.disc([1.203,y-hand*.046,z],.017,.027,steel,'metal',12)
  b.disc([1.15,y-hand*.041,z],.011,.024,gray,'metal',10)
  b.box([1.213,y-hand*.029,z-face*.024],[.057,.067,.041],ivory,'metal')
  bar(b,[1.202,y-hand*.052,z],[1.395,y+hand*.052,z],.014,.006,white)
  b.disc([1.397,y+hand*.051,z],.016,.007,ivory,'metal',10)
}

export function winders(b:Build,s:number){
  for(const a of reels)reel(b,s*a,a<4?s:-s)
  for(const a of tensioners)pulley(b,s*a)
  for(const a of posts){
    const y=s*a
    const cheek=(d:number):XYZ[]=>[
      [.92,y+d,.489],[1.029,y+d,.4],[1.116,y+d,.4],
      [1.116,y+d,.511],[1.105,y+d,.521],[.92,y+d,.521],
    ]
    plate(b,cheek(-.099),cheek(.099),light)
    b.disc([.965,y-s*.029,.579],.0365,.149,dark,'metal',16)
  }
  for(const a of locks)for(const face of both)latch(b,a*s,a<3?s:-s,face)
}

export function winderFittings(b:Fixture,s:number){
  for(const a of reels){
    const sign=a<4?s:-s
    const y=s*a
    for(const i of both){
      const at=y+sign*(i<0?-.102:.078)
      b.rod([.95,at,.288],[.954,at,.288],.024,steel,'metal',18)
      b.rod([.948,at,.288],[.952,at,.288],.017,light,'metal',16)
      b.bolt(.948,at,.288,.01,behind)
      for(const [d,h] of [[-.165,.042],[-.09,.084],[.047,.109],[.118,.109],[.176,.043]])
        b.bolt(.953,y+sign*d,.288+i*h,.0057,behind)
    }
  }
  for(const a of tensioners){
    const y=s*a
    b.rod([.945,y,.296],[.949,y,.296],.052,0xaa9e83,'metal',28)
    b.rod([.943,y,.296],[.947,y,.296],.034,light,'metal',20)
    b.bolt(.943,y,.296,.014,behind)
    for(let j=0;j<8;j++){
      const t=(j+.5)*PI/4
      b.bolt(.964,y+.085*cos(t),.296+.085*sin(t),.005,behind)
    }
    for(const i of both)for(const j of both)b.bolt(.945,y+i*.03,.296+j*.03,.0058,behind)
    b.box([.926,y,.15],[.006,.08,.035],steel,'metal')
    b.box([.921,y,.15],[.007,.051,.013],dark,'metal')
  }
  for(const a of posts){
    const y=s*a
    b.panel([1.018,y,.524],[.192,.191,.009],white,.012,.001,'metal')
    b.disc([.965,y-s*.029,.529],.046,.011,steel,'metal',20)
    b.disc([.965,y-s*.029,.539],.04,.009,light,'metal',20)
    b.disc([.965,y-s*.029,.649],.039,.007,gray,'metal',20)
    b.disc([.965,y-s*.029,.655],.032,.004,steel,'metal',20)
    b.disc([.965,y-s*.029,.657],.025,.002,dark,'metal',18)
    b.corners([1.018,y,.5285],.166,.163,.005)
  }
  for(const a of locks)for(const face of both){
    const z=.296+.235*face,y=a*s,hand=a<3?s:-s
    const dir=new Vector3(0,0,face)
    b.bolt(1.203,y-hand*.046,z+face*.0135,.011,dir)
    for(const [x,d] of [[1.143,-.042],[1.167,-.063],[1.183,-.015]])
      b.bolt(x,y+hand*d,z+face*.013,.005,dir)
    b.bolt(1.397,y+hand*.051,z+face*.0035,.006,dir)
    // Short diagonal stay from the pivot to its landing on the
    // riveted chamfer. Its foot and the inspection plate at its side
    // follow the slope of that face.
    const turn=-face*Math.atan2(face>0?.108:.106,.197)
    const center=(face>0?.411:.168)-.1*Math.tan(turn)
    b.at([1.133,y+hand*.068,center],()=>{
      b.panel([0,0,face*.002],[.127,.114,.005],ivory,.015,.0008,'metal')
      for(const i of both)for(const j of both)b.bolt(i*.051,j*.0455,face*.0045,.005,dir)
      b.box([.015,.02*hand,face*.012],[.043,.028,.018],steel,'metal')
      const foot:XYZ=[.015,.02*hand,face*.026]
      b.disc(foot,.013,.013,gold,'metal',10)
    },[0,turn,0])
    bar(b,[1.143,y-hand*.04,z],[1.135,y+hand*.088,center+face*.028],.013,.015,steel)
  }
}
