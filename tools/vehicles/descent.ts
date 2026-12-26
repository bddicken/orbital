import {CatmullRomCurve3,Vector3} from 'three'
import {type Build,palette as p,TAU,V} from '../interior/mesh'
import {Fairing,Opening} from './fairing'
import {blanket,windowPort} from './blankets'
import {polar,radial,shell,type Profile} from './shell'

const charcoal=0x393838,ochre=0xb75118,coal=0x262428
const quarter=Math.PI/2

// The waist is laced between two rolled hems. Form the cord and backing
// together, ending at the exact vertices of the adjoining covers.
function join(b:Build,cargo:boolean){
  const [front,end,r,s]=cargo?[2.929,3.013,.977,1.016]:[2.394,2.468,.493,.605]
  const ring=(z:number,r:number,swing=0)=>Array.from({length:96},(_,i)=>
    polar(r,TAU*i/96,z+(i%2?1:-1)*swing))
  const mid=(front+end)*.5,neck=(r+s)*.5+.024
  b.loft([ring(front,r),ring(front+.008,neck-.01),ring(mid-.004,neck,.021),
    ring(mid+.004,neck,.021),ring(end-.008,neck-.01),ring(end,s)],
    i=>i===2?cargo?0x975837:ochre:i===0||i===4?0x595653:coal,'soft')
}

// The green optical head on the descent module has one aperture
// looking forward and another looking outboard. ISS074-E-0825704
// shows both windows, the taper of the stalk and the blanket ties.
function periscope(b:Build,body:Fairing){
  const z=3.396,green=0x4b6c3f
  radial(b,body.radius(quarter,z)+.058,quarter,z,()=>{
    shell(b,[[-.095,.143],[.024,.147],[.069,.135],[.089,.105]],0xb3a98f,'soft',24,.044,6)
    b.disc([0,0,.094],.112,.032,coal,'metal',20)
    b.disc([0,0,.124],.108,.036,0x3c5631,'paint',20)
    for(let k=0;k<8;k++)b.disc(polar(.091,TAU*k/8,.144),.008,.012,p.bolt,'metal',6)
    shell(b,[[.134,.079],[.176,.079],[.201,.072],[.228,.07],[.369,.054],[.426,.054]],green,'paint',20)
    b.disc([0,0,.211],.076,.013,0x425837,'paint',18)
    b.box([0,0,.459],[.149,.142,.143],green,'paint',.018)
    const lens=(r:number)=>{
      shell(b,[[-.009,r],[.012,r],[.015,r-.006],[.015,r-.011],[.006,r-.013]],0x2d3631,'metal',20)
      b.disc([0,0,.005],r-.012,.006,0x0a111a,'visor',20)
    }
    b.at([0,0,.53],()=>lens(.052))
    b.at([0,.071,.458],()=>lens(.064),[-quarter,0,0])
    for(const side of [-1,1]){
      b.rod([side*.072,0,.457],[side*.079,0,.457],.042,0x425934,'paint',12)
      for(const t of [-.047,.047])
        b.rod([side*.071,t,.423],[side*.079,t,.423],.007,p.silver,'metal',6)
    }
  })
}

// Cloth gaiters flare over the two looms. Each section returns under
// the cover at the back, and narrows around the tied ends of the cable.
function gaiter(b:Build,body:Fairing,side:number){
  const profile=[
    [3.376,.215,.042,.092],[3.501,.246,.073,.114],[3.628,.263,.105,.12],
    [3.691,.248,.081,.128],[3.748,.22,.055,.089],[3.803,.203,.023,.071],
  ]
  const rings=profile.map(([z,w,h,cap],i)=>{
    const angle=quarter+side*w/body.radius(quarter,z),r=body.radius(angle,z)
    return [[1,.012],[.84,.64],[.54,.73],[.23,.92],[-.36,1],[-.95,.84],[-1,-.18],[0,-.29]].map(([u,v])=>
      polar(r+(i&&i+1<profile.length?v*cap:-.04),angle+side*u*h/r,z+(i>1&&i<5?.039*u:0)))
  })
  b.loft(rings,(_,i)=>i===1?0x382421:0x3d2d28,'soft')
}

function harness(b:Build,body:Fairing){
  const hood=new Opening(body,body.cut(19,29,2.468,3.251),quarter,2.902,3)
  hood.rim(.229,.326,.018,charcoal,'soft',true)
  hood.rim(.219,.313,.043,coal,'soft')
  hood.rim(.175,.274,.056,0x39383a,'soft',true)
  hood.rim(.164,.263,.041,0x222325,'soft')
  hood.rim(.147,.248,.043,0x464647,'soft')
  hood.rim(.142,.23,.068,0x424344,'soft')
  hood.rim(.099,.172,.079,0x36363a,'soft')
  hood.close(.094,0x454548,'soft')
  body.tile(20,28,3.251,4.347,.065,.034,coal)

  // A pair of covered cable bundles down the flanks of the periscope.
  for(const side of [-1,1]){
    const path=[
      [2.393,.108,.0],[2.51,.134,.032],[2.697,.205,.036],[2.909,.229,.05],
      [3.117,.228,.05],[3.257,.214,.077],[3.42,.204,.089],
      [3.581,.205,.087],[3.826,.203,.081],[4.028,.184,.079],[4.261,.157,.076],[4.382,.152,-.026],
    ]
    const points=path.map(([z,w,h])=>{
      const a=quarter+side*w/body.radius(quarter,z)
      return polar(body.radius(a,z)+h,a,z)
    })
    // Change radius and material along a common tube. A straight
    // collar over the bent sleeve would poke through on the inside.
    const tube=new CatmullRomCurve3(points.map(V))
    const sleeve=0x392928,band=0xb86b32
    const profile:number[][]=[]
    for(let i=0;i<=22;i++){
      const at=i*.5
      if(![4,5,7,8].includes(at)){
        const jacket=at>4&&at<8
        profile.push([at,jacket?.039:.021,jacket?sleeve:ochre])
      }else{
        const width=at<=5?.062:.049
        profile.push([at-width*1.6,at===4?.021:.037,sleeve],[at-width,.042,band],
          [at+width,.042,sleeve],[at+width*1.6,at===8?.021:.037,at===8?ochre:sleeve])
      }
    }
    const rings=profile.map(([at,r])=>{
      const t=at/(points.length-1),p=tube.getPoint(t),axis=tube.getTangent(t)
      const x=new Vector3(0,1,0).cross(axis).normalize(),y=axis.cross(x)
      return Array.from({length:8},(_,j)=>{
        const a=TAU*j/8
        return p.clone().addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)).toArray()
      })
    })
    b.loft(rings,i=>profile[i][2],c=>c===band?'paint':'soft')
    gaiter(b,body,side)
    for(const z of [3.914,4.032,4.185])for(const i of [1,2]){
      // Mount at mesh vertices. Between samples the folds can be
      // deeper than the head of the fastener.
      const a=quarter+side*i*body.step
      radial(b,body.radius(a,z)+.065,a,z,()=>{
        b.disc([0,0,.001],.006,.01,p.gray,'metal',6)
      })
    }
  }
  radial(b,body.radius(quarter,3.766)+.066,quarter,3.766,()=>{
    b.rod([-.203,0,0],[.203,0,0],.014,ochre,'soft',7)
  },.14)
  periscope(b,body)
}

// The two brackets on the tank section and the raised optical package
// between them. The mast, hinge, lens and return cables are separate
// relief visible from the side in ISS075-E-0279444.
function cargoInstruments(b:Build,body:Fairing){
  const frame=(a:number,z:number,fn:()=>void)=>radial(b,body.radius(a,z),a,z,fn)
  frame(quarter,3.717,()=>{
    b.box([0,0,.014],[.23,.297,.073],0x222127,'soft')
    b.box([0,0,.052],[.186,.23,.04],0x737b60,'metal')
    b.box([0,0,.092],[.154,.188,.063],p.gray,'metal')
    for(const s of [-1,1]){
      b.box([.054*s,0,.138],[.023,.15,.058],p.alum,'metal')
      b.disc([.055*s,.047,.164],.012,.016,p.bolt,'metal',7)
      b.rod([s*.07,-.064,.115],[s*.026,-.02,.304],.012,p.silver,'metal',6)
    }
    b.rod([-.104,0,.167],[.104,0,.167],.036,0x868476,'metal',10)
    b.disc([0,0,.23],.049,.127,p.alum,'metal',10)
    b.disc([0,0,.311],.066,.052,p.gray,'metal',12)
    b.at([0,.013,.416],()=>{
      b.box([0,0,0],[.151,.244,.149],0xd7d9d7,'paint',.021)
      b.box([0,-.091,.002],[.163,.069,.156],0xb3b2ac,'soft',.011)
      b.disc([0,0,.079],.05,.027,p.bolt,'metal',16)
      b.disc([0,0,.113],.033,.054,p.alum,'metal',14)
      b.disc([0,0,.137],.028,.017,p.gray,'metal',12)
      b.disc([0,0,.145],.018,.008,coal,'rubber',10)
      for(const s of [-1,1]){
        b.rod([s*.062,.054,.073],[s*.062,.086,.073],.005,p.silver,'metal',5)
        b.disc([s*.059,-.088,.081],.006,.01,p.bolt,'metal',6)
      }
      b.at([0,.113,0],()=>{
        b.disc([0,0,.034],.067,.071,p.silver,'metal',14)
        b.disc([0,0,.098],.055,.081,0x303136,'rubber',15)
        b.disc([0,0,.136],.044,.011,0x151621,'metal',16)
      },[-quarter,0,0])
    },[0,-.13,.14])
    b.cable([[.051,.066,.084],[.114,.057,.166],[.092,0,.293],[.044,-.016,.392]],.012,0x443f34,'rubber',9,6)
  })
  frame(quarter+.276,3.685,()=>{
    b.box([0,0,.016],[.102,.174,.062],0x665e47,'metal')
    b.box([0,0,.053],[.082,.118,.064],p.gray,'metal')
    b.box([0,0,.089],[.044,.097,.022],p.alum,'metal')
    for(const j of [-1,1])
      b.rod([0,.068*j,.041],[0,.113*j,.055],.017,p.silver,'metal',7)
    b.cable([[0,-.109,.057],[.024,-.147,.058],[.079,-.131,.04],[.079,0,.034],[.067,.124,.05],[0,.109,.056]],
      .009,p.silver,'metal',16,5)
  })
  frame(quarter+.378,3.179,()=>{
    b.disc([0,0,0],.074,.057,coal,'soft',16)
    b.disc([0,0,.027],.049,.049,p.dark,'metal',12)
    b.disc([0,0,.05],.031,.014,0x171b1f,'rubber',12)
  })
}

const descent:Profile=[
  [2.468,.605],[2.53,.705],[2.697,.834],[2.925,.957],[3.251,1.041],
  [3.59,1.082],[3.914,1.11],[4.185,1.123],[4.347,1.12],[4.4,1.102],
]
const tanks:Profile=[
  [3.013,1.016],[3.245,1.053],[3.545,1.065],[3.879,1.077],[4.284,1.083],[4.4,1.102],
]
export function middle(b:Build,cargo:boolean){
  join(b,cargo)
  const rows=cargo?[3.013,3.142,3.245,3.378,3.545,3.719,3.879,4.06,4.184,4.284,4.4]:
    [2.468,2.53,2.697,2.811,2.925,3.113,3.251,3.396,3.59,3.762,3.914,4.032,4.185,4.347,4.4]
  const body=blanket(b,cargo?tanks:descent,rows,96,cargo?.007:.017)
  if(cargo){
    for(const c of [19,51,82]){
      body.tile(c-2,c+2,3.142,3.378,.026,.039,0x29292b)
      body.tile(c-2,c+2,3.545,3.879,.028,.043,0x28292b)
    }
    cargoInstruments(b,body)
  }else{
    harness(b,body)
    for(const side of [0,48])windowPort(body,side,3.498,3.251,3.762,.121,charcoal)
  }
  for(let i=8;i<96;i+=16)if(i!==24||cargo)
    body.seam(i,cargo?0x323338:charcoal)
  body.cover(cargo?0x323338:charcoal)
}
