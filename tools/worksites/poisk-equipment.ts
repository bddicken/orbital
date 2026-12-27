// MRM-2's two docking targets and the fittings on the forward shoulder.
// Stations, mast lengths and optical axes come from the two sets of
// components of IGOAL node 264. The ring and handle follow ISS074-E-0619960.
import {
  Worksite,V,X,Y,tau,aluminum,silver,steel,seal,charcoal,champagne,brass,
  type Fixture,type XYZ,
} from './machine'

const enamel=0xe9e7de,dark=0x1d1e21,both=[-1,1]
const rear=X.clone().negate()

// Tile the target face with paint, including the squares barely four
// texels across in the source sheet. The two colours meet in one plane
// so even the central cross stays put as the observer passes overhead.
function roundTarget(b:Fixture){
  const radius=.1015
  b.turn([0,0,0],[[0,-.007],[radius-.001,-.007],[radius,-.006],[radius,-.001],
    [radius-.001,0],[.099,0]],charcoal,72,'anodized')
  const pt=(a:number,r:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),0]
  const arc=tau/24
  const angles=[-.5*arc,-.067,.067,.5*arc],radii=[.011,.054,.083,.095,.099]
  for(let i=0;i<24;i++){
    for(let j=0;j<3;j++)for(let k=0;k<4;k++){
      const a=i*arc+angles[j],d=i*arc+angles[j+1]
      const r=radii[k],s=radii[k+1]
      const tick=j===1&&(k===2||k===1&&i%6===0)
      b.quad(pt(a,r),pt(a,s),pt(d,s),pt(d,r),tick?enamel:dark)
    }
  }
}

function kiteTarget(b:Fixture){
  // Face coordinates are port and aft, with the centre of the transverse
  // bar as the origin. The post is slightly off the centre of the plate.
  const outline:[number,number][]=[[.07,-.25],[.2,-.015],[.2,.015],[.006,.243],
    [-.006,.243],[-.2,.015],[-.2,-.015],[-.07,-.25]]
  b.loft([-.01,0].map(z=>outline.map(([x,y]):XYZ=>[x,y,z])),charcoal,'anodized')
  const band=(y:number,v:number,x:number,u:number,l:number,h:number,paint:number)=>{
    b.quad([x,y,0],[u,y,0],[h,v,0],[l,v,0],paint)
  }
  // Rear lands on the support arm, visible from the hatch.
  for(const [a,d] of [[0,1],[1,2],[2,3]]){
    const [x,y]=outline[a],[s,v]=outline[d]
    b.quad([-x,y,-.01],[-s,v,-.01],[s,v,-.01],[x,y,-.01],dark)
  }
  band(-.015,.015,-.2,-.096,-.2,-.096,enamel)
  band(-.015,.015,.096,.2,.096,.2,enamel)
  band(-.015,.015,-.096,.096,-.096,.096,dark)
  // Keep the horizontal bars separate from the centre field.
  for(const sign of both){
    const upper=sign>0,start=.015,end=upper?.243:.25
    const width=(t:number)=>.2-(upper?.194:.13)*(t-start)/(end-start)
    const stop=upper?.207:.23,steps=upper?12:10
    for(let k=0;k<steps;k++){
      const f=start+(stop-start)*k/steps,g=start+(stop-start)*(k+1)/steps
      const a=upper?f:g,d=upper?g:f,w=width(a),v=width(d)
      const y=sign*a,z=sign*d
      const u=w-.022,t=v-.022
      const ink=k%2?dark:enamel
      band(y,z,u,w,t,v,ink)
      band(y,z,-w,-u,-v,-t,ink)
      if(k>=(upper?4:7)){
        band(y,z,-u,-.012,-t,-.012,dark)
        band(y,z,-.012,.012,-.012,.012,enamel)
        band(y,z,.012,u,.012,t,dark)
      }else band(y,z,-u,u,-t,t,dark)
    }
    if(upper)band(stop,end,-width(stop),width(stop),-.006,.006,enamel)
    else{
      const span=width(stop)
      for(let i=0;i<7;i++){
        const a=2*i/7-1,c=2*(i+1)/7-1
        band(-end,-stop,a*.07,c*.07,a*span,c*span,i%2?dark:enamel)
      }
    }
  }
}

function mast(b:Fixture,length:number,large:boolean){
  const r=large?.0155:.0115
  b.rod([0,0,-.004],[0,0,length],r,large?0x413e3b:steel,'anodized',16)
  b.turn([0,0,0],[[r+.012,0],[r+.012,.005],[r+.009,.007],[r+.006,.024],
    [r+.003,.03],[r,.03]],0x343337,24,'anodized')
  b.disc([0,0,length-.014],r+.004,.018,seal,'metal',16)
  b.disc([0,0,length-.002],large?.097:.037,.004,dark,'paint',large?6:32)
  // The upper cross overhangs the dark backing at the four tips.
  const h=large?.09:.054,w=large?.02:.012
  b.box([0,0,length+.001],[h*2,w,.002],enamel)
  for(const s of both)b.box([0,s*(h+w/2)/2,length+.001],[w,h-w/2,.002],enamel)
  b.detail(()=>{
    for(let i=0;i<4;i++){
      const a=tau*(i+.5)/4
      b.stud([(r+.007)*Math.cos(a),(r+.007)*Math.sin(a),.007],.0028,.002,champagne)
    }
    b.disc([0,0,length-.033],r+.0012,.006,steel,'metal',16)
    b.disc([0,0,.042],r+.0006,.009,0x665d51,'metal',16)
  })
}

function targets(b:Fixture){
  // The short round target is supported from the conical collar. Keep
  // the arm on the underside, clear of the four long reference marks.
  b.face([-22.7341,.7409,-.4455],Y,rear,()=>{
    roundTarget(b)
    mast(b,.323,false)
    b.panel([0,.085,-.014],[.04,.049,.017],steel,.006,.001,'metal')
    b.rod([0,.083,-.014],[0,.17,-.124],.0125,steel,'metal',12)
    b.rod([0,.16,-.112],[0,.181,-.172],.023,0x646465,'anodized',12)
    b.disc([0,.181,-.165],.056,.046,0x8c846f,'anodized',12)
    b.disc([0,.181,-.187],.051,.061,steel,'metal',12)
  })
  b.face([-21.9767,.2265,-.00995],Y,rear,()=>{
    kiteTarget(b)
    b.at([-.00995,.0114,0],()=>mast(b,.655,true))
    b.panel([-.01,.207,-.03],[.046,.06,.043],charcoal,.006,.001,'anodized')
    b.rod([-.01,.185,-.06],[-.01,.635,-.06],.013,0x3b3b3b,'anodized',14)
    b.box([-.01,.208,-.056],[.041,.053,.034],seal,'metal',.005)
    b.axis([-.01,.595,-.06],[-.01,.661,-.06],()=>{
      b.turn([0,0,0],[[.013,0],[.024,.003],[.028,.014],[.028,.044],[.041,.048],
        [.044,.052],[.044,.071],[0,.071]],0x55534c,24,'anodized')
    })
    b.detail(()=>{
      for(const s of both){
        b.panel([s*.014-.01,.567,-.042],[.007,.032,.04],charcoal,.004,.0006,'metal')
        b.disc([s*.014-.01,.567,-.024],.006,.006,brass,'metal',10)
      }
      for(let i=0;i<3;i++)b.rod([-.01,.59+.014*i,-.06],[-.01,.597+.014*i,-.06],.018,steel,'metal',12)
    })
  })
}

// The interior of the hoop is open. The three narrow arms support its
// forward lip, while the mounting yoke passes behind the hub at an angle.
function hoop(b:Fixture){
  const normal=V([.814,-.4103,-.4112]).normalize()
  const up=V([.2539,.8895,-.3799])
  b.face([-22.4709,-1.5757,-.4322],normal,up,()=>{
    b.turn([0,0,0],[[.244,-.076],[.261,-.076],[.263,-.072],[.263,.071],
      [.26,.075],[.244,.075],[.244,-.076]],0x302d2c,80,'anodized')
    for(const side of both){
      b.at([0,0,0],()=>{
        b.turn([0,0,0],[[.261,.068],[.2635,.069],[.2635,.077],[.262,.08],
          [.24,.08],[.238,.078],[.238,.067],[.24,.064],[.245,.064],[.245,.07]],0xc2bfab,80,'machined')
      },[side<0?Math.PI:0,0,0])
    }
    b.turn([0,0,0],[[.245,-.063],[.244,-.063],[.244,-.076],[.242,-.079],
      [.233,-.079],[.23,-.076],[.23,-.068],[.232,-.067]],steel,80)
    for(let i=0;i<3;i++)b.at([0,0,0],()=>{
      b.panel([0,.131,.073],[.021,.23,.012],0xb8b7aa,.003,.0009,'anodized')
      b.panel([0,.23,.069],[.032,.022,.014],silver,.004,.001,'metal')
      b.panel([0,.033,.075],[.026,.05,.012],0xbab9ac,.005,.001,'metal')
      b.detail(()=>{
        for(const x of [-.007,.007])b.disc([x,.25,.081],.003,.002,steel,'metal',8)
        b.disc([0,.046,.082],.0038,.002,steel,'metal',8)
        b.stud([0,.046,.0835],.0021,.0017,brass)
        // The springs sit halfway between adjacent spoke ends.
        b.at([0,0,0],()=>{
          b.disc([0,.226,.064],.014,.009,0x615749,'anodized',12)
          b.disc([0,.226,-.064],.014,.009,0x62584b,'anodized',12)
          const turn=Array.from({length:49},(_,j):XYZ=>{
            const a=tau*5*j/48
            return [.0105*Math.cos(a),.226+.0105*Math.sin(a),.06-.12*j/48]
          })
          b.cable(turn,.0034,0x3a322a,'metal',60,6)
          for(const k of [-1,1]){
            b.rod([0,.225,.064*k],[0,.25,.064*k],.008,0x756e61,'metal',10)
            b.disc([0,.25,.08*k],.0045,.003,0x4a4840,'metal',8)
          }
        },[0,0,Math.PI/3])
      })
    },[0,0,i*tau/3])
    b.disc([0,0,.072],.028,.019,aluminum,'anodized',24)
    b.disc([0,0,.083],.014,.007,0x87806a,'metal',12)
    b.disc([0,0,.088],.006,.005,brass,'metal',6)
    // The lower bearing pierces the blanket. Two light blades form
    // the stand, and a short fork ties the two pivot ends together.
    b.rod([0,0,.06],[0,0,.116],.013,steel,'metal',12)
    b.rod([.002,0,.108],[.226,-.27,.126],.0095,0x999784,'anodized',12)
    b.rod([.153,-.18,.077],[.246,-.293,.007],.011,silver,'anodized',12)
    b.rod([.246,-.293,.007],[.226,-.27,.126],.0125,steel,'metal',12)
    b.disc([.226,-.27,.127],.019,.014,champagne,'metal',12)
    b.disc([.246,-.293,.009],.024,.017,steel,'metal',16)
    b.detail(()=>{
      b.disc([.226,-.27,.138],.008,.008,steel,'metal',6)
      for(let i=0;i<3;i++)for(const s of both)b.at([0,0,0],()=>{
        for(let j=-3;j<=3;j++){
          b.rod([.012*s,.261,j*.014],[.012*s,.265,j*.014],.0026,0x9f8557,'metal',6)
        }
      },[0,0,i*tau/3+Math.PI/3])
    })
  })
  b.face([-22.669,-1.891,-.527],V([.888,0,-.46]).normalize(),Y,()=>{
    b.disc([0,0,-.035],.026,.085,steel,'metal',16)
    b.disc([0,0,-.044],.049,.019,0x96836a,'anodized',16)
    b.disc([0,0,.005],.017,.027,silver,'metal',10)
  })
}

// Four matching seats on the cylindrical and tapered sections of Poisk.
// Preserve the inclined axes of the two lower stems.
const seats:{tip:XYZ;axis:XYZ}[]=[
  {tip:[-22.4925,-.1131,-.2326],axis:[.9816,0,-.1907]},
  {tip:[-24.7947,.0926,-.5146],axis:[-.9066,0,-.4219]},
  {tip:[-24.5623,-.7603,.9361],axis:[-.6555,.2755,.7031]},
  {tip:[-22.8233,-1.5076,-.9289],axis:[.6534,-.2756,-.7051]},
]
function mount(b:Fixture){
  b.turn([0,0,0],[[.036,-.158],[.036,-.06],[.063,-.057],[.068,-.052],
    [.068,-.045],[.061,-.041],[.043,-.041],[.043,-.018],[.035,-.013],
    [.03,-.013],[.03,-.021],[0,-.021]],0xa39e90,40,'anodized')
  b.turn([0,0,0],[[.057,-.046],[.057,-.039],[.05,-.033],[.039,-.033]],silver,32,'machined')
  b.disc([0,0,-.01],.022,.021,steel,'metal',16)
  b.disc([0,0,.002],.012,.005,0x665644,'anodized',8)
  b.detail(()=>{
    for(let i=0;i<4;i++)b.at([0,0,0],()=>{
      b.disc([0,.055,-.039],.007,.009,steel,'metal',10)
      b.disc([0,.055,-.033],.004,.004,silver,'metal',6)
      b.panel([0,.035,-.014],[.009,.051,.011],0xa49d8b,.003,.001,'metal')
    },[0,0,tau*(i+.5)/4])
    for(let i=0;i<3;i++)b.at([0,0,0],()=>{
      b.rod([0,.009,-.007],[0,.064,.010],.004,aluminum,'metal',10)
      b.disc([0,.066,.009],.007,.006,silver,'metal',10)
    },[0,0,i*tau/3+.29])
  })
}

function bar(b:Fixture,a:XYZ,d:XYZ){
  b.axis(a,d,length=>{
    const r=.0138
    for(let i=0;i<9;i++)b.turn([0,0,0],[[r,i*length/9],[r,(i+1)*length/9]],
      i%2?0x2b3440:enamel,14,'paint')
    for(const end of [0,length])b.disc([0,0,end],.017,.014,0x9e906c,'anodized',16)
  })
  b.grip(a,d)
}

// A thin twisted ribbon from the underside of the long target to a
// keeper on the lower rail. Its ends and folds follow the EVA photograph.
function keeper(b:Fixture){
  const path=[
    [-.289,.28,.251,.05],[-.289,.25,.25,.21],[-.3,.214,.247,.28],
    [-.297,.154,.224,.06],[-.287,.112,.214,-.36],[-.27,.069,.208,-.88],
    [-.251,.021,.203,-1.34],[-.241,-.014,.203,-2.23],[-.218,-.064,.193,-2.59],
    [-.199,-.112,.187,-2.91],[-.163,-.165,.149,-3.33],[-.149,-.21,.092,-4.61],
    [-.15,-.248,.036,-5.84],[-.152,-.267,.021,-6.1],
  ]
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  const points=path.map(([x,y,z])=>V([x,y,z]))
  const rows=points.map((p,i)=>{
    const direction=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize()
    const width=X.clone().addScaledVector(direction,-direction.x).normalize().applyAxisAngle(direction,path[i][3])
    const thickness=direction.clone().cross(width)
    return corners.map(([s,t])=>p.clone().addScaledVector(width,.008*s).addScaledVector(thickness,.0008*t).toArray())
  })
  b.loft(rows,0xbd702a,'soft')
  b.disc([-.152,-.267,.021],.017,.023,0x876843,'anodized',12)
  b.disc([-.152,-.267,.033],.007,.006,aluminum,'metal',6)
}

function bracket(b:Fixture){
  // The astronaut's left glove in ISS074-E-0619960 is on the
  // projecting horizontal bar below the rectangular frame.
  const bronze=0xa69069,alloy=0xb6a27b
  b.panel([-.057,0,.033],[.145,.031,.039],bronze,.004,.001,'metal')
  b.disc([0,0,.019],.021,.035,steel,'metal',16)
  b.disc([0,0,.043],.008,.028,silver,'metal',8)
  b.panel([-.114,0,.033],[.031,.301,.042],bronze,.004,.001,'anodized')
  b.panel([-.267,0,.033],[.032,.312,.041],bronze,.004,.001,'anodized')
  for(const s of both){
    b.panel([-.191,.139*s,.035],[.159,.024,.043],alloy,.005,.001,'anodized')
    b.panel([-.114,.09*s,.082],[.024,.024,.124],alloy,.003,.001,'anodized')
    b.panel([-.114,.107*s,.144],[.03,.062,.032],bronze,.004,.001,'anodized')
    b.panel([-.266,.092*s,.058],[.043,.063,.018],0x89765a,.005,.001,'metal')
    b.detail(()=>{
      b.bolt(-.266,.092*s,.067)
      b.bolt(-.114,.108*s,.16)
      b.hoop([-.304,s*.092,.048],.023,.0023,steel,'metal',18)
      b.rod([-.285,.092*s,.049],[-.293,.092*s,.049],.006,brass)
    })
  }
  bar(b,[-.114,-.077,.144],[-.114,.077,.144])
  b.panel([-.269,-.128,.091],[.032,.041,.119],bronze,.004,.001,'metal')
  b.rod([-.284,-.128,.141],[-.229,-.128,.141],.021,champagne,'anodized',16)
  b.rod([-.304,-.128,.141],[-.268,-.128,.141],.018,alloy,'metal',16)
  bar(b,[-.49,-.128,.141],[-.302,-.128,.141])
  b.disc([-.268,-.128,.157],.012,.016,steel,'metal',8)
  keeper(b)
  b.detail(()=>{
    b.panel([-.234,-.13,.16],[.024,.04,.018],0x796657,.005,.001,'anodized')
    b.rod([-.267,-.126,.157],[-.205,-.121,.149],.005,silver)
    b.cable([[-.168,-.132,.033],[-.15,-.152,.047],[-.152,-.139,.076],
      [-.155,-.121,.073],[-.162,-.119,.04]],.0022,0x56443c,'metal')
  })
}

function garment(b:Fixture){
  const around=(angle:number,y:number,r:number,draw:()=>void,slope=0)=>{
    const a=angle*Math.PI/180
    const normal=V([Math.cos(a),slope,Math.sin(a)]).normalize()
    b.face([-23.69+r*Math.cos(a),y,r*Math.sin(a)],normal,Y,draw)
  }
  // Backing patches follow the tangent of the wrapped or tapered wall.
  const patch=(label:string,width:number,angle=0)=>{
    b.at([0,0,0],()=>{
      b.panel([0,0,-.005],[width+.013,.069,.01],0xe2ded3,.006,.001,'soft')
      b.tag([0,0,.00047],width,.059,label,'hatch')
    },[0,0,angle])
  }
  around(-12,.118,1.099,()=>patch('МИШЕНЬ',.214))
  around(-17.95,-.113,1.096,()=>patch('ММЗ-3',.197,-Math.PI/2))
  around(-46.96,-1.611,1.181,()=>patch('ММЗ-2',.173),-.51)
  around(-20.4,.534,.959,()=>patch('МИШЕНЬ',.172),1.18)
  around(-20.4,.481,1.023,()=>patch('КОНТРОЛЯ',.218),1.18)
  // Vertical bindings beside the handholds, from the top seam down to
  // the skirt. The two bolted keeper tabs sit over the woven tape.
  for(const [a,r] of [[5.2,1.095],[-25.1,1.099],[-37.1,1.097]]){
    around(a,-.023,r,()=>{
      b.box([0,0,-.003],[.015,.692,.007],0x9f8064,'soft')
      b.detail(()=>{
        for(const s of both){
          b.panel([0,.331*s,.001],[.027,.026,.006],0x867461,.003,.001,'anodized')
          b.disc([0,.331*s,.005],.004,.002,silver,'metal',8)
        }
      })
    },-.005)
  }
}

export function poiskEquipment(){
  const site=new Worksite('Poisk equipment')
  site.add(264,targets)
  site.add(266,b=>{
    hoop(b)
    garment(b)
    for(const [i,{tip,axis}] of seats.entries())b.face(tip,V(axis).normalize(),Y,()=>{
      mount(b)
      if(!i)bracket(b)
    })
  })
  return site
}
