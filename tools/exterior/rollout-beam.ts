import {Build,X,Y,Z,type XYZ} from '../interior/mesh'
import {Fixture} from '../worksites/machine'
import {jumper,junction} from '../../src/station/mast-layout'
import {anchors} from './rollout-anchors'
import {conduit} from './mast-canister'
import {releaseMark,beamLabels} from './graphics'

// Deployed inboard end of iROSA. The two elbows and three posts on
// each half follow the IGOAL beam. ISS065-E-144867 shows the wiring
// above the elbows, ISS065-E-145092 the four connected jumpers.
const {cos,sin,PI}=Math
const sides=[-1,1],points=[.123,.26]
const aluminum=0xc2c5c6,light=0xdeddd6,steel=0x858381,silver=0xc6c0af
const black=0x292627,bronze=0xac8c5e,red=0xab3f2a
const rear=X.clone().negate()

export function jumpers(){
  const b=new Build()
  for(const side of sides)for(const [i,a] of points.entries()){
    // Pass over the two diagonal braces and turn behind the nearest
    // handrail. The branches on opposite sides have different slack.
    const k=side>0?0:.017
    const y=junction.y,h=(i-.5)*junction.pitch
    const x=jumper.x+sin(PI/18)*h,z=jumper.z+cos(PI/18)*h
    const path:XYZ[]=[
      [-.117,a,jumper.socketZ],[-.176,a,jumper.socketZ],
      [-.268+i*.035,a+.023,.289],[-.36+i*.084,.341+i*.105,.261+k+i*.017],
      [-.347+i*.058,.552,.246+k+i*.024],[-.314+i*.046,.735,.225+k+i*.015],
      [-.285+i*.037,.817+i*.024,.154],[-.243+i*.035,.823+i*.024,.003],
      [-.249+i*.037,.819+k+i*.019,-.265],[-.287+i*.038,.833+k+i*.017,-.54],
      [-.334+i*.032,.849+k+i*.021,-.816],[-.386+i*.038,.844+i*.029,-1.041],
      [x-.167+i*.03,.805+i*.023,z+.113],[x-.123+i*.021,y+i*.011,z+.039],
      [x-.064,y,z+.011],[x+.004,y,z-.0007],
    ]
    conduit(b,path.map(([x,y,z])=>[x,side*y,z]),.0083,true)
  }
  return b
}

function terminals(b:Fixture,s:number,detail:boolean){
  // Thin bent backing plate, side cheeks and the four plated elbows.
  if(!detail){
    b.box([-.084,s*.39,.197],[.056,.771,.014],0xc6b394,'metal')
    b.box([-.013,s*.19,.269],[.005,.216,.128],steel,'metal')
    b.box([.012,s*.19,.21],[.059,.217,.013],aluminum,'metal')
    for(const y of [.085,.295]){
      const p=(x:number,z:number):XYZ=>[x,s*y,z]
      b.quad(p(-.014,.212),p(.036,.212),p(.03,.243),p(-.014,.313),silver,'metal')
    }
  }else{
    b.box([-.013,s*.19,.333],[.007,.216,.002],light,'metal')
    for(const y of [.096,.192,.283]){
      b.bolt(-.0155,s*y,.233,.004,rear)
      b.bolt(-.0105,s*y,.233,.004,X)
    }
  }
  for(const a of points){
    const z=jumper.socketZ,y=a*s
    const along=(r:number,t:number,u:number,color:number,n=14)=>{
      b.rod([t,y,z],[u,y,z],r,color,'metal',n)
    }
    if(!detail){
      along(.017,-.129,-.063,silver)
      along(.023,-.098,.026,aluminum)
      b.cable([[.019,y,z],[.038,y,z],[.053,y,.292],[.062,y,.278],[.064,y,.258]],
        .0195,aluminum,'metal',7,12)
      b.rod([.064,y,.266],[.064,y,.247],.014,silver,'metal',12)
      continue
    }
    // Knurled strain relief and nut on the inboard face.
    b.face([-.014,y,z],rear,Z,()=>{
      b.panel([0,0,.004],[.061,.061,.006],silver,.007,.0009,'metal')
      b.turn([0,0,0],[[.021,.007],[.026,.007],[.026,.013],[.023,.013],
        [.023,.029],[.026,.03],[.026,.042],[.023,.044]],steel,18)
      b.turn([0,0,0],[[.023,.046],[.027,.048],[.027,.062],[.025,.064],
        [.025,.081],[.021,.086],[.021,.092],[.018,.093]],light,18)
      b.turn([0,0,0],[[.017,.096],[.018,.096],[.018,.112],[.014,.115],
        [.009,.115]],aluminum,16)
      b.corners([0,0,.007],.05,.05,.0034)
      for(let i=0;i<12;i++)b.at([0,0,0],()=>{
        b.box([.0267,0,.055],[.0025,.0036,.0135],silver,'metal')
      },[0,0,i*PI/6])
    })
    along(.0243,-.061,-.057,black,18)
    along(.026,-.085,-.08,steel,18)
    along(.0184,-.12,-.116,red,16)
    along(.0245,-.003,.002,black,18)
    along(.024,.009,.016,steel,18)
    along(.0236,.019,.024,silver,18)
    b.rod([.04,y,.297],[.049,y,.292],.021,silver,'metal',16)
    b.rod([.064,y,.266],[.064,y,.258],.02,steel,'metal',16)
    b.rod([.064,y,.255],[.064,y,.245],.016,bronze,'metal',14)
  }
}

function posts(b:Fixture,s:number,detail:boolean){
  for(const a of [.355,2.041]){
    const y=s*a
    b.at([-.002,y,0],()=>{
      if(!detail){
        b.box([0,0,.21],[.073,.073,.014],silver,'metal')
        b.turn([0,0,0],[[.029,.215],[.029,.229],[.025,.233],[.025,.381],
          [.024,.389],[.019,.389],[.017,.385],[.017,.352],[0,.352]],aluminum,18)
      }else{
        b.corners([0,0,.217],.058,.058,.0043)
        b.turn([0,0,0],[[.025,.236],[.0256,.236],[.0256,.248],[.025,.248]],steel,20)
        b.turn([0,0,0],[[.0171,.383],[.016,.382],[.016,.373],[.011,.366],
          [.011,.354],[0,.354]],black,18)
        b.disc([0,0,.355],.006,.004,silver,'metal',8)
        for(const j of sides)b.rod([0,.024*j,.379],[0,.028*j,.379],.003,steel,'metal',10)
      }
    })
  }
  b.at([-.012,s*.716,.256],()=>{
    if(!detail){
      b.box([.004,s*.045,.011],[.109,.018,.112],silver,'metal')
      b.turn([0,0,0],[[.042,-.008],[.042,.039],[.029,.039],[.029,.145],
        [.026,.15],[0,.15]],aluminum,20)
    }else{
      b.turn([0,0,0],[[.0415,.015],[.043,.015],[.043,.023],[.0415,.023]],steel,24)
      b.turn([0,0,0],[[.03,.042],[.03,.054],[.029,.054]],silver,18)
      b.disc([0,0,.15],.026,.001,steel,'metal',18)
      for(const j of sides)for(const k of [-1,0,1])
        b.bolt(.046*j,s*.036,.011+k*.044,.004,Y.clone().multiplyScalar(-s))
    }
  },[-s*PI/2,0,0])
}

const clamps=[.425,.501,.666,.889,1.036,1.179,1.327,1.473,1.621,1.768,1.915,2.162,2.318]
function feed(b:Fixture,s:number,detail:boolean){
  const path=(p:XYZ[])=>p.map(([x,y,z]):XYZ=>[x,s*y,z])
  const seat=(a:number):XYZ=>[a===.425?.031:.044,s*a,.224]
  if(!detail){
    conduit(b,path([[.064,.123,.259],[.061,.125,.244],[.048,.155,.235],
      [.045,.213,.231],[.04,.295,.225],[.044,.359,.223],[.033,.416,.222]]),.008,true)
    const leads=path([[.064,.26,.259],[.063,.261,.24],[.061,.281,.226],[.060,.337,.225]])
    const run=clamps.flatMap(a=>a===.666?[seat(a),...path([[.055,.708,.229],[.054,.784,.23]])]:[seat(a)])
    leads.push(...run,...path([[.048,2.366,.22],[.055,2.385,.201],[.045,2.388,.17]]))
    conduit(b,leads,.0104,true)
    return
  }
  for(const a of clamps){
    const [x,y,z]=seat(a)
    b.box([x-.015,y,.208],[.044,.013,.012],steel,'metal')
    b.rod([x,y-.005,z],[x,y+.005,z],.0125,silver,'metal',10)
    for(const j of sides)b.box([x+.010*j,y,.218],[.005,.01,.016],silver,'metal')
    b.bolt(x-.028,y,.214,.004)
  }
}

function labels(b:Fixture,s:number){
  const marks=beamLabels()
  // A shallow lip carries the fastener line along the sunlit face.
  b.box([-.051,s*1.494,.204],[.016,2.949,.006],silver,'metal')
  for(let i=0;i<39;i++){
    if(i===9)continue // This station sits under the release housing.
    const y=s*(.051+i*.076)
    b.bolt(-.051,y,.207,.0031)
  }
  const mark=(x:number,y:number,z:number,w:number,h:number,img:ReturnType<typeof releaseMark>)=>{
    b.face([x,s*y,z],Z,X,()=>{
      b.decal([0,0,0],w,h,img)
      // Turn the edges of the thin plate down to the beam. There is
      // no second top face just below the lettering to fight it at range.
      const corner=(j:number,a:number):XYZ=>[
        (j===0||j===3?-1:1)*(w*.5+a*.001),(j<2?-1:1)*(h*.5+a*.001),-a*.004,
      ]
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        b.quad(corner(j,0),corner(j,1),corner(k,1),corner(k,0),light,'metal')
      }
    })
  }
  mark(-.009,.566,.2066,.116,.059,marks.caution)
  mark(-.025,.462,.2066,.021,.021,releaseMark(s>0?11:12))
  mark(-.019,1.381,.2066,.092,.019,marks.name)
  mark(-.085,.422,.205,.086,.018,s>0?marks.left:marks.right)
  if(s>0)mark(-.085,.034,.205,.03,.03,marks.arrow)
}

function beam(detail:boolean){
  const b=new Fixture(0)
  for(const s of sides){
    terminals(b,s,detail)
    posts(b,s,detail)
    feed(b,s,detail)
    anchors(b,s,detail)
    if(detail)labels(b,s)
  }
  return b
}
export const rolloutBeam=()=>beam(false)
export const beamFittings=()=>beam(true)
