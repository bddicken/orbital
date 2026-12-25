import {labLine} from './destiny-line'
import {brackets,seams} from './bulkhead'
import {CurvePath,CubicBezierCurve3,type Vector3} from 'three'
import {
  Worksite,V,X,Y,Z,tau,steel,champagne,aluminum,silver,brass,seal,charcoal,
  type Fixture,type XYZ,
} from './machine'

// Centres of the original sockets at radius 2.244 m. The two banks
// differ by one fitting. Place each backshell along its own radial axis.
const banks=[
  [-.4144,-.5046,-.5941,-.682,-.7683,-.8547,-.9387,-1.0212],
  [.4149,.5028,.5899,.6755,.7603,.8443,.926,1.0077,1.0863],
]
const plate=0x908c7e,sleeve=0xd7d2c1
const aft=V([0,-1,0])

function mounting(b:Fixture,label:string){
  // The feet straddle facets on the stamped lab shield. Deep enough to
  // meet the lowest point of each facet, with a level seat for the flange.
  b.panel([0,0,.004],[.085,.107,.03],0x706e60,.01,.0018,'anodized')
  b.panel([0,0,.0194],[.082,.101,.0038],0xb4b29f,.009,.0013,'metal')
  b.corners([0,0,.0213],.063,.079,.0058)
  b.turn([0,0,0],[
    [.018,.019],[.038,.019],[.038,.027],[.035,.032],[.034,.051],
    [.032,.054],[.029,.055],[.029,.068],[.026,.071],[0,.071],
  ],0x595b5d,20,'anodized')
  b.detail(()=>{
    b.turn([0,0,0],[[.029,.033],[.0355,.033],[.036,.035],[.036,.041],[.035,.042],[.033,.042]],silver,24)
    b.face([0,-.035,.043],aft,Z,()=>{
      b.panel([0,0,0],[.046,.02,.009],plate,.003,.0007,'metal')
      b.tag([0,0,.0048],.04,.014,label,'port')
    })
    b.disc([0,0,.064],.0298,.0046,brass)
  })
}

// The flutes are a single closed band, not dozens of little rods.
function flutes(b:Fixture,r:number,z:number,w:number,paint:number){
  const count=30
  const edge=(h:number):XYZ[]=>Array.from({length:count*2},(_,i)=>{
    const a=tau*i/(2*count),radius=r-(i%2)*.0015
    return [radius*Math.cos(a),radius*Math.sin(a),h]
  })
  b.strip(edge(z),edge(z+w),paint,'metal')
}

function coupling(b:Fixture,i:number,connected:boolean){
  const latch=i===3||i===4||i===7
  const h=connected?.172:latch?.158:i===8?.124:.143
  b.turn([0,0,0],[
    [0,.066],[.03,.066],[.032,.071],[.032,.084],[.029,.086],
    [.029,.096],[.027,.099],[.026,h-.012],[.028,h-.01],[.028,h-.004],[.025,h],[0,h],
  ],i%3===1?0x9a9582:0x989c9c,24)
  b.turn([0,0,0],[
    [.024,.098],[.029,.098],[.03,.101],[.03,.113],[.028,.116],[.025,.116],
  ],charcoal,22,'anodized')
  b.detail(()=>{
    flutes(b,.0335,.072,.011,steel)
    flutes(b,.0313,.102,.01,0x4d5050)
    const band=i%3===2?0x934b37:i%3===1?0x566f79:0xaaa086
    b.disc([0,0,.091],.02965,.0042,band,'paint')
    b.disc([0,0,h-.017],.0273,.0038,steel)
  })
  if(connected){
    b.turn([0,0,0],[
      [.013,h-.009],[.026,h-.003],[.026,h+.006],[.021,h+.021],[.021,h+.031],[.019,h+.034],[.014,h+.034],
    ],0x565452,20,'rubber')
    b.detail(()=>{
      for(const z of [.004,.011,.02])b.disc([0,0,z+h],.027-z*.21,.0035,steel,'anodized',18)
    })
  }else{
    b.turn([0,0,0],[
      [0,h],[.024,h],[.024,h+.005],[.021,h+.009],[.015,h+.009],[.013,h+.006],[0,h+.006],
    ],i%2?0x605b50:charcoal,24,'anodized')
    b.detail(()=>{
      b.disc([0,0,h+.0064],.012,.0016,seal,'rubber',16)
      b.bolt(0,0,h+.0073,.0085)
      // Captive cap keeper. It doubles back under the aft lug.
      b.cable([[.015,-.013,h+.006],[.026,-.03,h+.013],[.028,-.044,h-.016],[.02,-.04,.086],[.018,-.026,.079]],
        .0013,steel,'metal',14,6)
    })
  }
  if(latch){
    // A yoke on trunnions followed by its crossbar and dark finger grip.
    for(const s of [-1,1]){
      const x=.032*s
      b.axis([x,0,.082],[x,-.064,h-.007],len=>{
        b.panel([0,0,len*.5],[.007,.015,len+.012],silver,.003,.001,'metal')
      })
      b.rod([.023*s,0,.082],[.038*s,0,.082],.0114,steel,'metal',16)
      b.bolt(.038*s,0,.082,.008,X.clone().multiplyScalar(s))
    }
    b.rod([-.036,-.064,h-.007],[.036,-.064,h-.007],.007,aluminum,'metal',16)
    b.rod([-.025,-.064,h-.007],[.025,-.064,h-.007],.0081,seal,'rubber',14)
  }
}

// Strain-relieved insulated loops. The two cubics share a tangent at
// the crown and meet the plugs coaxially. Dimensions in the original
// mounting frame, mirrored across the two slightly different banks.
const bends=[
  [.092,.117,-1.843,-2.393,-.0065,-.074,-.047,-.052],
  [.141,.129,-1.822,-2.242,-.0086,-.096,-.008,-.086],
  [.089,.112,-1.835,-2.427, .0033,-.070,-.032,-.066],
  [.201,.144,-1.794,-2.244,-.0043,-.057,-.001,-.164],
]
const feedAxis=V([1,.0166,0]).normalize()

function umbilical(b:Fixture,start:XYZ,bank:number,line:number){
  const side=bank?1:-1
  const high=line===1||line===3
  const outer=line>=2
  const end:XYZ=[!high?-2.0908:outer?-2.0966:-2.1135,!high?-2.5503:outer?-2.3837:-2.3805,
    bank?outer?.4988:.3575:outer?-.4862:-.3447]
  const radius=high&&!outer?.0152:outer?.023:.021
  const [rise,run,x,y,z,dx,dy,dz]=bends[line]
  const normal=V([0,start[1]+4.85,start[2]]).normalize()
  const mid=V([x,y,(start[2]+end[2])*.5+side*z]),slope=V([dx,dy,side*dz])
  const curve=new CurvePath<Vector3>()
  curve.add(new CubicBezierCurve3(V(start),V(start).addScaledVector(normal,rise),mid.clone().sub(slope),mid))
  curve.add(new CubicBezierCurve3(mid,mid.clone().add(slope),V(end).addScaledVector(feedAxis,run),V(end)))
  // The folded seam is a few millimetres wide and runs the length
  // of the sleeve. Crimp the blanket slightly beneath the three bands.
  const count=Math.ceil(curve.getLength()/.013)
  const axes=curve.computeFrenetFrames(count,false)
  const bands=[.068,.46+.019*line,.844].map(t=>Math.round(t*count))
  const phase=bank*.96+.52*line
  const angles=[-.115,-.073,.073,.115,...Array.from({length:13},(_,i)=>(i+1)*tau/14)]
  const sections=Array.from({length:count+1},(_,j)=>{
    const c=curve.getPointAt(j/count)
    const d=Math.min(...bands.map(i=>Math.abs(i-j)))
    return angles.map((angle,k)=>{
      const a=angle+phase+.16*Math.sin(j*.074)+.009*Math.sin(j*.73)
      const seam=k===1||k===2?.041:0
      const r=radius*(1+seam+.023*Math.sin(1.15*j+a*3)+.037*Math.cos(.33*j-a*5)
        +.024*Math.sin(j*2.65+a)-(d===0?.097:d===1?.052:0))
      return c.clone().addScaledVector(axes.normals[j],Math.cos(a)*r)
        .addScaledVector(axes.binormals[j],Math.sin(a)*r).toArray()
    })
  })
  b.loft(sections,(_,k)=>k===1?0xcac3ad:sleeve,'soft')
  b.detail(()=>{
    for(const [j,i] of bands.entries()){
      const r=radius*1.045,l=j===1?.007:.005
      const p=curve.getPointAt(i/count),axis=curve.getTangentAt(i/count)
      b.face(p.toArray(),axis,axes.normals[i],()=>{
        b.turn([0,0,0],[[r*.86,-l],[r,-l],[r,l],[r*.86,l]],j===1?0x6a614c:0xb6a685,18,'braid')
        if(j===1){
          b.panel([0,r,0],[.017,.004,.018],steel,.0018,.0007,'metal')
          b.panel([0,r+.002,0],[.01,.003,.007],champagne,.001,.0005,'metal')
        }
      })
    }
  })
  b.face(end,feedAxis,Y,()=>feedthrough(b,radius,line))
}

function feedthrough(b:Fixture,radius:number,line:number){
  const small=line===1
  const back=small?-.176:-.246
  const shell=small?.018:.0309
  b.turn([0,0,0],[
    [0,back],[shell-.002,back],[shell,back+.003],[shell,-.029],[0,-.029],
  ],0x969691,24)
  // Crimp, mounting shoulder, keyed ring and ferrule.
  const r=small?.024:.036
  const base=small?-.024:-.049
  b.turn([0,0,0],[
    [shell*.87,base-.02],[r,base-.02],[r,base],[r+.003,base+.002],
    [r+.003,base+.007],[r,base+.008],[r,-.006],[r-.003,-.004],
    [r-.003,.008],[radius+.003,.018],[radius+.001,.021],[0,.021],
  ],0x908d84,26)
  const mid=small?-.071:-.099
  const mount=small?.052:.082
  b.panel([0,.003,mid],[mount,mount+.007,small?.052:.074],0xa39065,.008,.002,'metal')
  b.detail(()=>{
    flutes(b,r+.0016,base+.009,-base-.016,0x545657)
    b.disc([0,0,.003],r-.0021,.0045,brass)
    b.disc([0,0,base+.003],r+.005,.007,steel,'metal',8)
    b.panel([0,mount*.5+.011,mid],[mount*.68,.016,mount*.87],champagne,.006,.002,'metal')
    for(const s of [-1,1])b.bolt(0,mount*.5+.019,mid+mount*.246*s,.006,Y)
    b.disc([0,0,back+.026],shell+.0018,.008,charcoal,'rubber')
    b.disc([0,0,back+.008],shell+.001,.008,silver)
    b.disc([0,0,back],shell*.76,.004,seal,'rubber')
    b.bolt(0,0,back-.002,small?.007:.012,V([0,0,-1]))
  })
}

function manifolds(b:Fixture){
  for(const [bank,z] of [-.4152,.4279].entries()){
    b.face([-2.1387,-2.506,z],feedAxis,Y,()=>{
      b.panel([0,0,0],[.235,.334,.008],0x8a8c8c,.008,.0014,'metal')
      b.corners([0,0,.004],.21,.311,.007)
      for(const s of [-1,1]){
        b.panel([0,.16*s,-.041],[.215,.011,.089],steel,.005,.001,'metal')
        b.bolt(0,.16*s,.004,.0066)
      }
      b.detail(()=>{
        for(const y of [-.04,.122])for(const x of [-.071,.071]){
          const small=y>0&&(bank?x>0:x<0),w=small?.055:.087
          b.panel([x,y,.0043],[w,w,.005],aluminum,.008,.001,'metal')
          b.corners([x,y,.0068],w-.014,w-.014,.0051)
        }
        b.panel([0,.036,.0042],[.16,.047,.005],silver,.007,.001,'metal')
        b.tag([0,.036,.0071],.124,.032,bank?'Z1  •  STBD':'Z1  •  PORT','serial')
        for(const x of [-.072,.072])b.bolt(x,.036,.0067,.0045)
      })
    })
  }
}

function tray(b:Fixture){
  // The outboard surface of the tapered Z1 tray. Threaded inserts seat
  // over the open cylinders in the source model at the same pitch.
  b.face([-2.7002,-2.1825,-.0526],V([-.695,-.719,0]).normalize(),Z,()=>{
    const sockets=[[.248,.761],[.168,-.689],[-.014,-.863],[-.154,-.714],[-.154,-.804],
      [.168,-.581],[.014,.553],[.014,.651],[.161,.709],[.161,.821],[-.102,.704]]
    for(const [x,y] of sockets){
      b.turn([x,y,0],[
        [.017,-.002],[.031,-.002],[.031,.005],[.026,.007],[.023,.007],
        [.021,.012],[.021,.028],[.019,.032],[.015,.034],[0,.034],
      ],0x9b9b91,20)
      b.detail(()=>{
        b.disc([x,y,.017],.0217,.005,charcoal,'anodized',20)
        b.disc([x,y,.034],.0149,.0015,0x665e51,'metal',12)
      })
      b.bolt(x,y,.0348,.0125)
    }
    for(const s of [-1,1]){
      const y=s===1?.529:-.476
      b.panel([0,y,.002],[.858,.017,.007],aluminum,.006,.0015,'metal')
      for(let j=0;j<6;j++)b.bolt(-.394+j*.157,y,.0055,.0056)
      const at=s===1?.817:-.787
      b.panel([.356,at,.003],[.146,.058,.009],0x7b7d77,.009,.001,'anodized')
      b.tag([.356,at,.0079],.11,.045,s===1?'Z1  •  STBD':'Z1  •  PORT','serial',tau/2)
      for(const x of [.293,.419])b.bolt(x,at,.0075,.0053)
    }
  })
}

// Four taller lever-operated fittings between the line banks. Retain
// the wider pitch and the aft-facing handles of the JSC assembly.
function centerBank(b:Fixture){
  for(const [i,z] of [-.1802,-.0604,.0602,.18].entries()){
    const s=z/2.244,c=Math.sqrt(1-s*s)
    b.face([-1.647,-4.85+2.205*c,2.205*s],V([0,c,s]),X,()=>{
      mounting(b,'J'+(301+i))
      b.turn([0,0,0],[
        [0,.066],[.033,.066],[.035,.069],[.035,.098],[.031,.101],
        [.031,.129],[.028,.134],[.028,.225],[.025,.227],[.025,.25],
        [.028,.253],[.028,.266],[.024,.271],[0,.271],
      ],0x918f85,28)
      b.disc([0,0,.144],.034,.017,charcoal,'anodized')
      b.disc([0,0,.208],.031,.027,aluminum,'metal',8)
      b.disc([0,0,.27],.021,.005,0x504d4a,'rubber')
      b.bolt(0,0,.2725,.011)
      b.detail(()=>{
        flutes(b,.0368,.075,.017,steel)
        for(const h of [.168,.234,.26])b.disc([0,0,h],h===.234?.0257:.0288,.004,silver)
        b.disc([0,0,.111],.0315,.007,i<2?0x923c28:0x435e70,'paint')
        b.rod([-.047,0,.138],[.047,0,.138],.009,steel,'metal',16)
      })
      for(const j of [-1,1]){
        const x=.039*j
        b.rod([x,-.003,.138],[x,-.003,.241],.006,champagne,'metal',14)
        b.panel([x,-.036,.241],[.011,.08,.021],silver,.004,.001,'metal')
        b.bolt(x+j*.0055,-.003,.241,.0068,V([j,0,0]))
        b.bolt(j*.047,0,.138,.008,V([j,0,0]))
      }
      b.rod([-.045,-.072,.241],[.045,-.072,.241],.0085,steel,'metal',18)
      b.rod([-.032,-.072,.241],[.032,-.072,.241],.011,seal,'rubber',16)
    })
  }
}

// The forward port row has shallow caps in lieu of the extended
// backshells. Give these their own culling volume at the other end of LAB.
export function forwardBank(){
  const site=new Worksite('Lab port')
  site.add(538,b=>{
    const offsets=[.2076,.2986,.3873,.4768,.5655,.6534,.7382,.8245]
    for(const [i,dy] of offsets.entries()){
      const c=dy/2.244,s=-Math.sqrt(1-c*c)
      b.face([5.748,-4.85+2.198*c,2.198*s],V([0,c,s]),X,()=>{
        b.panel([0,0,.009],[.084,.091,.028],0x848481,.009,.002,'anodized')
        b.corners([0,0,.023],.067,.074,.0053)
        b.turn([0,0,0],[
          [0,.022],[.037,.022],[.037,.034],[.034,.037],[.034,.047],
          [.031,.05],[.031,.056],[.034,.057],[.034,.071],
          [.03,.075],[.023,.075],[.021,.072],[0,.072],
        ],0x969687,24)
        b.disc([0,0,.053],.0317,.006,charcoal,'rubber',20)
        b.detail(()=>{
          flutes(b,.0357,.058,.011,steel)
          b.disc([0,0,.072],.02,.003,0x585651,'anodized',16)
          b.disc([0,0,.073],.015,.006,champagne,'metal',6)
          b.bolt(0,0,.076,.009)
          b.panel([0,.055,.012],[.059,.023,.017],silver,.005,.001,'metal')
          b.tag([0,.055,.0209],.049,.017,'J'+(401+i),'port')
        })
      })
    }
  })
  return site
}

export function umbilicals(){
  const site=new Worksite('Lab umbilicals')
  const loops:{from:XYZ;bank:number;line:number}[]=[]
  site.add(538,b=>{
    centerBank(b)
    for(const [bank,offsets] of banks.entries())for(const [i,z] of offsets.entries()){
      const s=z/2.244,c=Math.sqrt(1-s*s)
      const axis=V([0,c,s]),line=[0,1,2,5].indexOf(i)
      const mount:XYZ=[-1.672,-4.85+2.205*c,2.205*s]
      b.face(mount,axis,X,()=>{
        mounting(b,'J'+(101+bank*100+i))
        coupling(b,i,line>=0)
        if(line>=0)loops.push({from:b.point([0,0,.198]).toArray(),bank,line})
      })
    }
  })
  site.add(553,b=>{
    for(const q of loops)umbilical(b,q.from,q.bank,q.line)
    tray(b)
  })
  site.add(545,labLine)
  site.add(557,manifolds)
  site.add(514,brackets)
  site.add(515,seams)
  return site
}
