import {restraints as bootPlates} from './restraints'
import {
  Worksite,X,Y,Z,V,tau,aluminum,silver,steel,brass,seal,charcoal,champagne,
  type XYZ,type Fixture,
} from './machine'

const alloy=0xcbbb98,skin=0xceccc0,edge=0xa89773
const restraints=[
  [-.4073,-1.6789],[-.0300,-1.6409],[.3256,-1.6409],[.707,-1.6409],
  [.707,-2.0206],[.707,-2.4015],[.3262,-2.4015],[-.0303,-2.4015],
]

// The restraint is an open, chamfered extrusion on four standoffs.
// Use a continuous section so no coplanar ends meet at the corners.
function frame(b:Fixture){
  const ring=(r:number,z:number):XYZ[]=>{
    const e=r-.012
    return [[r,e,z],[e,r,z],[-e,r,z],[-r,e,z],[-r,-e,z],[-e,-r,z],[e,-r,z],[r,-e,z]]
  }
  const profile=[
    [.137,.076],[.1395,.0785],[.1395,.099],[.1365,.102],
    [.116,.102],[.113,.099],[.113,.0785],[.1155,.076],[.137,.076],
  ]
  for(let i=1;i<profile.length;i++){
    const [r,z]=profile[i-1],[a,h]=profile[i]
    b.strip(ring(r,z),ring(a,h),i===4?alloy:i%2?0xd1c6ab:0xbba981,'metal')
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*.126,y=t*.126
    b.turn([x,y,0],[
      [0,-.001],[.016,-.001],[.016,.004],[.015,.007],[.01,.01],
      [.008,.014],[.008,.068],[.012,.072],[.012,.077],[0,.077],
    ],0xb5a888,14)
    b.bolt(x,y,.102,.0072)
    b.detail(()=>{
      b.disc([x,y,.024],.009,.005,steel,'metal',12)
      b.disc([x,y,.066],.009,.004,brass,'metal',12)
    })
  }
  b.detail(()=>{
    // Recessed lines on each of the four bearing surfaces.
    for(let k=0;k<4;k++)b.at([0,0,0],()=>{
      b.panel([0,.1185,.1022],[.195,.002,.00075],0x796d53,.0007,.00026,'anodized')
      for(const s of [-1,1])b.bolt(s*.094,.129,.102,.0038)
    },[0,0,k*tau/4])
  })
}

function deck(b:Fixture,second:boolean){
  const cx=-.021,cy=-2.0213
  b.panel([cx,cy,-.069],[1.966,1.222,.12],0xafa58d,.021,.005,'metal')
  b.panel([cx,cy,-.009],[1.94,1.205,.009],0x6a675c,.017,.002,'anodized')
  b.panel([cx,cy,-.004],[1.93,1.198,.008],skin,.015,.0016)
  const name=second?'CETA B':'CETA A'
  for(const side of [-1,1]){
    b.panel([cx,cy+side*.6,-.005],[1.932,.022,.018],alloy,.007,.002,'metal')
    b.panel([cx+side*.97,cy,-.005],[.021,1.166,.018],alloy,.006,.002,'metal')
    b.detail(()=>{
      for(let j=0;j<11;j++)b.bolt(cx-.921+j*.184,cy+side*.6,.004,.0047)
      for(let j=0;j<7;j++)b.bolt(cx+.97*side,cy-.537+j*.179,.004,.0047)
    })
  }
  // The aft two thirds use an asymmetric pattern of cargo plates.
  // Marks run in the same direction as the lettering on the JSC deck.
  for(let i=0;i<restraints.length;i++){
    const [x,y]=restraints[i]
    const cross=i===2||i===4||i===6
    b.at([x,y,0],()=>{
      const size=i===0?.354:.339
      b.panel([0,0,.0008],[size+.004,size+.004,.003],0x726e60,.015,.0006,'anodized')
      b.panel([0,0,.0023],[size,size,.0034],cross?0xc8ac80:i===0?0xddd6bf:0xd8d8cf,.014,.0011)
      b.corners([0,0,.004],size-.026,size-.026,.0058)
      if(cross){
        for(let k=0;k<4;k++)b.at([0,0,0],()=>{
          b.panel([0,.108,.0046],[.062,.121,.0022],0x56514a,.005,.0006,'rubber')
        },[0,0,k*tau/4])
      }
      b.tag([0,0,.0044],.064,.062,'ABCDEFGH'[i],'letter',tau/2)
      b.at([0,0,.0039],()=>frame(b))
    })
  }
  b.panel([.319,cy,.0017],[.365,.126,.006],0xe0dece,.009,.0012)
  b.corners([.319,cy,.0047],.345,.103,.0046)
  b.tag([.32,cy+.017,.005],.254,.061,name,'stencil',tau/2)
  b.tag([.32,cy-.034,.005],.244,.026,'CREW AND EQUIPMENT','port',tau/2)
  // Separate hinged panels and a recessed cable channel on the
  // inboard end. The two carts share the foil pattern and rail spacing.
  for(const s of [-1,1]){
    const y=cy+s*.363
    for(const [x,w,id]of [[-.407,.396,1],[-.846,.225,2]]){
      if(s>0&&id===1)continue
      b.panel([x,y,.0011],[w,.445,.0055],0x777268,.009,.001)
      b.panel([x,y,.003],[w-.005,.439,.005],0xd8d1b9,.009,.0014)
      b.corners([x,y,.0055],w-.031,.407,.0053)
      b.tag([x,y+.091*s,.0059],.122,.032,'PNL '+(s<0?id:id+2),'stencil',tau/2)
    }
    if(s>0)b.tag([-.409,-1.482,.0005],.123,.024,'PNL 3','stencil',tau/2)
    for(const [x,w]of [[-.38,.32],[-.849,.175]])b.at([x,cy+s*.142,.0104],()=>{
      b.panel([0,0,-.005],[w,.037,.009],0x817b70,.008,.0013,'metal')
      b.rod([-w/2,0,0],[w/2,0,0],.0085,steel,'metal',14)
      b.detail(()=>{
        for(let j=0;j<7;j++){
          const start=-w/2+j*w/7
          b.rod([start,0,0],[start+w/7-.0018,0,0],.0105,j%2?0xb6ac96:silver,'metal',14)
        }
      })
    })
  }
  b.tag([-.65,cy,.0004],.132,.041,name,'serial',tau/2)
  b.tag([.013,cy,.0004],.161,.031,'RESTRAINT','port',tau/2)
}

function standoff(b:Fixture,height:number){
  b.turn([0,0,0],[
    [.013,-.003],[.026,-.003],[.027,.003],[.026,.008],[.023,.01],
    [.008,.01],[.006,.012],[.006,height-.013],[.011,height-.012],[.011,height-.007],[0,height-.007],
  ],0xad7938,20)
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    // Pierced conical foot. Leave daylight between the four webs.
    b.axis([.022,0,.007],[.006,0,height-.025],len=>{
      b.panel([0,0,len*.5],[.005,.009,len+.003],0xb9893c,.002,.0006,'metal')
    })
    b.bolt(.013,.011,.01,.0034)
  },[0,0,tau*i/4])
  b.detail(()=>{
    b.disc([0,0,height-.024],.009,.004,0xa47336,'metal',16)
    b.disc([0,0,.002],.0274,.0024,steel,'metal',20)
  })
}
function pedestals(b:Fixture,second:boolean){
  const dz=second?-6.3627:0
  for(const [y,z,dy,dz0] of [
    [.4955,-2.703,0,-1],[-.0688,-2.703,0,-1],
    [-1.073,-1.778,-1,0],[-1.073,-2.342,-1,0],
    [.4712,-1.35,0,1],[-.0932,-1.349,0,1],
    [1.025,-1.707,1,0],[1.025,-1.944,1,0],
  ]){
    const height=dy?dy>0?.063:.069:dz0>0?second?.069:.06:second?.063:.071
    b.face([1.8822,y-height*dy,z+dz-height*dz0],V([0,dy,dz0]),X,()=>standoff(b,height))
  }
}

function latches(b:Fixture){
  for(const s of [-1,1])b.at([-.698,-2.035+s*.33,0],()=>{
    b.panel([0,0,.004],[.125,.154,.012],0xb9bbba,.012,.002,'metal')
    b.corners([0,0,.01],.103,.13,.0058)
    b.panel([.046,0,.018],[.022,.107,.017],0x948872,.006,.0015,'anodized')
    b.turn([.043,-s*.045,0],[
      [0,.013],[.02,.013],[.02,.031],[.018,.034],[0,.034],
    ],0xb9aa85,20)
    b.tube([[.043,.033*s,.026],[.043,-.052*s,.026],[-.031,-.052*s,.026]],.009,alloy,.023)
    b.panel([-.019,-.077*s,.017],[.043,.028,.024],steel,.006,.0015,'anodized')
    b.bolt(.043,-.045*s,.034,.008)
    b.detail(()=>{
      b.bolt(-.018,-.077*s,.029,.007)
      b.tag([-.015,.022*s,.0103],.057,.025,'LATCH','port',tau/2)
    })
  })
}

function stops(b:Fixture,second:boolean){
  for(const s of [-1,1]){
    const y=s>0?-1.3643:-2.641
    b.panel([-.589,y,.069],[.5,.103,.062],alloy,.011,.003,'metal')
    b.panel([-.589,y,.099],[.478,.072,.009],edge,.008,.002,'metal')
    for(const x of [-.8055,-.365]){
      b.panel([x,s>0?-1.448:-2.597,.053],[.119,.051,.116],0xb8b4a4,.012,.003,'metal')
      b.panel([x,y,.045],[.058,.107,.104],0xb6af99,.01,.002,'metal')
      b.bolt(x,y,.1035,.011)
      b.detail(()=>{
        b.panel([x,y,.105],[.031,.051,.006],steel,.004,.0013,'anodized')
        b.corners([x,y,.108],.019,.039,.0041)
      })
    }
    if((s<0)!==second)continue
    b.at([-.579,y,.069],()=>{
      // Pair of cheeks about the folding stop, with the pivot and
      // over-centre pin on the two ends of the link.
      for(const x of [-.042,.042]){
        b.panel([x,0,-.084],[.014,.091,.212],0xb9ac8b,.005,.0016,'metal')
        b.axis([x,-s*.009,-.061],[x,s*.109,.183],len=>{
          b.box([0,0,len*.5],[.014,.043,len+.018],alloy,'metal',.004)
        })
      }
      b.axis([0,-s*.013,.003],[0,s*.114,.172],len=>{
        b.box([0,0,len*.5],[.053,.023,len],edge,'anodized',.006)
      })
      for(const [offset,z] of [[-.012,-.061],[.111,.177]]){
        b.rod([-.057,s*offset,z],[.057,s*offset,z],.025,silver,'metal',22)
        for(const j of [-1,1])b.bolt(j*.057,s*offset,z,.015,V([j,0,0]))
      }
      b.detail(()=>{
        b.panel([-.124,0,.038],[.089,.027,.004],steel,.004,.001,'metal')
        b.tag([-.124,0,.0403],.081,.02,'LOCK','port',tau/2)
        b.cable([[-.058,s*.111,.177],[-.073,s*.086,.158],[-.08,s*.054,.069],
          [-.071,s*.058,.001],[-.059,s*-.012,-.061]],.00185,aluminum,'metal',14,6)
      })
    })
  }
}

function tubeMount(b:Fixture,p:XYZ,to:XYZ){
  b.panel([p[0]-.024,p[1],p[2]],[.081,.079,.106],0xaca692,.009,.002,'metal')
  b.axis(p,to,len=>{
    b.turn([0,0,0],[
      [0,-.004],[.043,-.004],[.043,.023],[.04,.028],[.035,.028],
      [.035,len-.042],[.037,len-.041],[.037,len-.014],
      [.035,len-.012],[.035,len-.003],[.032,len],[.02,len],[.019,len-.004],[0,len-.004],
    ],0xb5afa0,26)
    b.detail(()=>{
      for(const z of [.031,len-.047,len-.011])b.disc([0,0,z],.0358,.0036,steel)
      b.disc([0,0,len-.002],.022,.005,charcoal,'rubber')
      b.disc([0,0,.062],.0357,.009,0xcab98e,'anodized')
      for(let k=0;k<3;k++){
        const a=k*tau/3
        const d=V([Math.cos(a),Math.sin(a),0])
        b.bolt(.037*d.x,.037*d.y,len-.028,.0063,d)
      }
    })
  })
}

function foot(b:Fixture,p:XYZ,direction:XYZ){
  b.face(p,V(direction),direction[0]?Y:Z,()=>{
    b.turn([0,0,0],[
      [.015,-.059],[.022,-.059],[.022,-.023],[.024,-.017],
      [.034,-.017],[.0375,-.014],[.0375,.005],[.034,.008],[.027,.008],
      [.024,.005],[0,.005],
    ],0xbab199,28)
    b.detail(()=>{
      b.disc([0,0,-.043],.0224,.005,steel)
      b.disc([0,0,-.005],.0379,.005,0x8c816d,'anodized',28)
      b.disc([0,0,.0055],.017,.0019,seal)
    })
    b.bolt(0,0,.0064,.0124)
  })
}

function handles(b:Fixture,second:boolean){
  for(const upper of [false,true]){
    const y=(upper?-.2563:-.9167)+(second?.006:0)
    const z=second?-7.6602:-2.7484
    tubeMount(b,[1.95,y,z],[2.276,y,z])
    b.rod([2.255,y,z],[2.971,y,z],.0188,0xbebeb7,'metal',22)
    foot(b,[2.978,y,z],[1,0,0])
    b.detail(()=>{
      b.rod([2.276,y,z],[2.523,y,z],.0225,0xb4aa92,'metal',20)
      for(const x of [2.348,2.512,2.873])b.rod([x,y,z],[x+.006,y,z],x<2.52?.023:.0195,steel,'metal',20)
    })
  }
  // Opposite pair folded and restrained for transport. The elbows pass
  // each other on separate planes, as on the two flight assemblies.
  const folded:XYZ[][]=second?[
    [[1.95,-.254,-9.1103],[2.266,-.254,-9.0316],[2.4183,-.254,-8.9936],[2.4183,-.784,-8.9936]],
    [[1.953,-.9145,-9.1175],[2.276,-.9145,-9.0778],[2.434,-.9145,-9.059],[2.434,-.3822,-9.059]],
  ]:[
    [[1.96,-.253,-1.2921],[2.2785,-.253,-1.3598],[2.4317,-.253,-1.3924],[2.4317,-.783,-1.3924]],
    [[1.959,-.9133,-1.2997],[2.267,-.9133,-1.4057],[2.4172,-.9133,-1.4574],[2.4172,-.3812,-1.4574]],
  ]
  for(const [base,end,elbow,stop] of folded){
    tubeMount(b,base,end)
    b.tube([end,elbow,stop],.0188,0xb5b1a9,.069,'metal',20)
    foot(b,stop,[0,Math.sign(stop[1]-elbow[1]),0])
  }
  const mid:XYZ=second?[2.425,-.559,-9.026]:[2.425,-.558,-1.425]
  b.at(mid,()=>{
    // Double webbing loop with a short tail to the cart. A sleeve over
    // both rods preserves the gap between the handles and the buckle.
    const band=(y:number):XYZ[]=>Array.from({length:30},(_,k)=>{
      const a=tau*(k%15)/28+(k>=15?Math.PI:0)
      return [.031*Math.cos(a),y,.027*Math.sin(a)+.034*(k<15?1:-1)]
    })
    const from=band(-.024),to=band(.024)
    b.strip(from,to,0xd0cebe,'braid')
    b.panel([.034,0,.009],[.01,.057,.052],0x877d6b,.004,.0012,'metal')
    b.face([.039,0,.009],X,Y,()=>{
      b.tag([0,0,.0003],.04,.022,second?'B':'A','letter')
    })
  },[0,second?-.23:.23,0])

  // Route a continuous web from the inboard edge of the loop to the
  // restraint plate. Its last fold disappears under the keeper.
  const side=second?1:-1
  const end=second?-8.88412:-1.53728
  const root:XYZ=[2.17587,-.835,end]
  const up=V([-.96593,0,-side*.25878])
  const lines:XYZ[][]=[]
  b.face(root,V([-.25878,0,side*.96593]),up,()=>{
    b.panel([0,0,.007],[.064,.043,.014],steel,.006,.001,'metal')
    b.panel([0,.005,.019],[.065,.012,.012],champagne,.003,.001,'metal')
    for(const s of [-1,1]){
      b.bolt(.026*s,.005,.025,.004)
      lines.push([
        [2.409,mid[1]+.022*s,mid[2]+side*.057],
        [2.38,mid[1]+.021*s-.021,mid[2]+side*.075],
        [2.29-.012*s,-.721+.014*s,end+side*.014],
        b.point([.021*side*s,-.044,.017]).toArray(),
        b.point([.021*side*s,.008,.0147]).toArray(),
      ])
    }
  })
  for(let i=1;i<lines[0].length;i++){
    b.quad(lines[0][i-1],lines[0][i],lines[1][i],lines[1][i-1],0xd5cfba,'braid')
  }
  b.detail(()=>{
    for(const l of lines)b.tube(l,.0012,0xa49985,.009,'braid',6)
  })
}

function clevis(b:Fixture,origin:XYZ,other:XYZ){
  // The pivot is 118 mm outboard of the collar. The through-pin stays
  // parallel to the fore/aft axis at both ends of the diagonal.
  const normal=V(origin).sub(V(other)).normalize()
  b.face(origin,normal,normal.clone().cross(X),()=>{
    b.panel([0,0,.069],[.075,.099,.103],silver,.014,.0034,'metal')
    b.rod([-.038,0,.118],[.038,0,.118],.0565,0xb6b6af,'metal',32)
    for(const s of [-1,1]){
      b.rod([s*.037,0,.118],[s*.054,0,.118],.041,steel,'metal',24)
      b.rod([s*.052,0,.118],[s*.061,0,.118],.036,champagne,'anodized',24)
      b.detail(()=>{
        b.rod([s*.061,0,.118],[s*.073,0,.118],.023,aluminum,'metal',6)
        b.rod([s*.072,0,.118],[s*.075,0,.118],.012,steel,'anodized',20)
        b.bolt(s*.075,0,.118,.009,V([s,0,0]))
        for(const f of [-1,1])b.bolt(s*.0375,f*.03,.056,.007,V([s,0,0]))
      })
      b.axis([0,s*.046,.037],[0,s*.046,.098],len=>{
        b.panel([0,0,len*.5],[.033,.018,len],aluminum,.005,.002,'metal')
      })
    }
  })
}

function studs(b:Fixture){
  // Paired hold-downs on the inclined shoes at the pressure shell.
  for(const s of [-1,1]){
    const n=V([.003,.864,.504*s]).normalize()
    b.face([1.4543,-2.8709,s*1.06],n,n.clone().cross(X),()=>{
      for(const x of [-.094,.094])for(const y of [-.076,.076]){
        b.turn([x,y,0],[[0,-.028],[.022,-.028],[.022,.008],[.029,.008],[.029,.014],
          [.024,.016],[.024,.058],[.02,.062],[.011,.062],[.011,.137],[.009,.14],[0,.14]],
        0xa89e83,20)
        b.detail(()=>{
          b.disc([x,y,.067],.022,.011,steel,'metal',20)
          b.disc([x,y,.083],.019,.022,silver,'metal',6)
          for(let i=0;i<5;i++)b.disc([x,y,.101+i*.006],.0116,.002,0x64584a,'metal',16)
          b.bolt(x,y,.14,.0073)
        })
      }
    })
  }
}

function supports(b:Fixture){
  // The four mounting tubes below the carts span from S0 to Destiny.
  for(const s of [-1,1])for(const outer of [false,true]){
    const a:XYZ=[1.4534,-2.642,(outer?1.1766:.9587)*s]
    const c:XYZ=[1.4534,-1.1741,(outer?1.6126:.5227)*s]
    clevis(b,a,c)
    clevis(b,c,a)
    b.axis(a,c,len=>{
      b.rod([0,0,-.01],[0,0,len+.01],.0569,0xb7b8b7,'metal',32)
      for(const end of [false,true]){
        b.at([0,0,end?len:0],()=>{
          b.turn([0,0,0],[
            [.052,-.057],[.063,-.057],[.065,-.053],[.065,.02],
            [.069,.023],[.069,.044],[.066,.048],[.059,.06],[.055,.06],
          ],0xaaa99e,28)
          b.detail(()=>{
            b.disc([0,0,.027],.0695,.005,steel,'metal',28)
            b.disc([0,0,.075],.0575,.022,0x545658,'anodized',28)
            b.disc([0,0,.086],.0575,.006,brass,'metal',28)
            for(let k=0;k<6;k++){
              const theta=tau*k/6
              const n=V([Math.cos(theta),Math.sin(theta),0])
              b.bolt(n.x*.065,n.y*.065,-.012,.0074,n)
            }
          })
        },[end?Math.PI:0,0,0])
      }
      b.detail(()=>{
        for(const z of [.348,1.175]){
          b.disc([0,0,z],.058,.019,0x888881,'metal',28)
          b.panel([.057,0,z],[.009,.026,.027],aluminum,.003,.001,'metal')
          b.bolt(.0615,0,z,.006,X)
        }
        b.face([.055,0,outer?.51:1.046],X,Z,()=>{
          b.panel([0,0,0],[.043,.154,.005],0xbdbbad,.005,.001,'metal')
          b.tag([0,0,.0029],.133,.035,s>0?'S0  STBD':'S0  PORT','serial',tau/4)
        })
      })
    })
  }
}

export function carriage(second:boolean){
  const site=new Worksite(second?'CETA B':'CETA A')
  site.add(second?276:274,b=>{
    b.face([second?1.9484:1.9474,0,second?-6.3711:0],X,Z,()=>{
      deck(b,second)
      stops(b,second)
    })
  })
  site.add(second?275:273,b=>{
    handles(b,second)
    bootPlates(b,second)
    pedestals(b,second)
    b.face([second?1.9484:1.9474,0,second?-6.3711:0],X,Z,()=>latches(b))
  })
  return site
}

export function trussMounts(){
  const site=new Worksite('S0 struts')
  site.add(515,supports)
  site.add(512,studs)
  return site
}
