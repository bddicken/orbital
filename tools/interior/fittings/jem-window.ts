// Port bulkhead, looking out over the exposed facility. Positive Z is
// into the work bay. The two windows have differently clocked fittings.
import {kiboAxis,kiboGlass} from '../../../src/station/window-layout'
import {Build,TAU,outline,type XYZ} from '../mesh'
import {annulus,turned} from './rings'
import {cover,metal as m,screw} from './mechanical'
import {cushion} from './padded-guard'
import {warning} from './markings'

const origin:XYZ=[0,0,0],n=96
export const jemSeam=-.13

// The white blanket is drawn in towards the metal flange. Keep the
// straight edges on the neighbouring panels and put the slack in the
// middle, with short radial creases at the circular hem.
function blanket(b:Build,rad:number,side:number){
  const outer=outline(rad*.5,(rad-jemSeam)*.5,0,0,n,side*rad*.5+kiboAxis(-side),
    (rad+jemSeam)*.5-kiboGlass.height)
  const hem=outline(.363,.363,.005,1,n)
  const rows=[0,.05,.14,.26,.38,.5,.62,.74,.84,.91,.96,.982,1].map(t=>
    outer.map(([x,y],i):XYZ=>{
      const a=TAU*i/n,s=Math.sin(Math.PI*t),[u,v]=hem[i]
      const wrinkle=Math.sin(21*a+side*4*t)+.6*Math.sin(13*a-3*t)+.38*Math.cos(37*a+2*t)
      const lift=.009*s+.0042*s*wrinkle+.004*Math.exp(-((t-.96)**2)/.0004)
      return [x+t*(u-x),y+t*(v-y),lift+.005*t]
    }))
  b.lining(rows,i=>i===10?0xd5d3c9:0xecebe4,'soft',{cuts:[12,36,60,84],stitched:true})
}

// The amber spacers are visible at a grazing angle even from the window
// preset. One transparent disc accounts for the transmission of the stack.
function glass(b:Build){
  const {radius:r,recess:d,lip}=kiboGlass
  b.disc([0,0,-d-.004],r+.001,.008,0xbfd2e1,'window',n)
  const bands:[number,number,'rubber'|'metal'|'paint'|'machined'][]=[
    [lip-.002,0x232125,'rubber'],[.013,0x443e3e,'metal'],[-.004,0x8b847a,'machined'],
    [-.019,0x72331c,'paint'],[-.033,0x201b1b,'rubber'],[-.048,0x514942,'metal'],
    [-.078,0x9a4420,'paint'],[-.094,0x251c1b,'rubber'],[-.103,0x918c83,'machined'],
    [-.129,0x353634,'metal'],[-.163,0x252122,'rubber']
  ]
  // One continuous inner skin with a shallow bevel either side of the
  // spacers. There are no overlapping caps between adjacent rings.
  for(let i=0;i<bands.length;i++){
    const [front,tint,finish]=bands[i],back=bands[i+1]?.[0]??-d-.006
    const inset=finish==='rubber'?.0004:finish==='paint'?.0032:.0014
    const feed=[front,front-.0016,back+.0016,back]
    const rows=feed.map((z,j)=>{
      const edge=r+(j===0||j===3?0:inset)
      return outline(edge,edge,z,1,n)
    })
    b.lining(rows,tint,finish,{vertexLit:true,feed})
  }
  // Small witness marks on the inner shoulder break up the reflected
  // highlights. All of them stop short of the optical opening.
  for(const a of [.36,3.48,4.93])b.at(origin,()=>{
    b.box([0,r+.003,-.083],[.018,.0046,.024],0x6f3010,'paint',.001)
    b.detail(()=>b.box([0,r+.002,-.083],[.01,.002,.008],m.straw,'metal'))
  },[0,0,a])
  // Black lip, stainless inner retainer, warm outer mounting flange.
  const outer=r+kiboGlass.seal
  turned(b,origin,[[outer,-.006],[outer,lip],[outer-.003,.037],[r+.003,.037],
    [r,lip],[r,lip-.002],[r+.009,lip-.002],[r+.009,-.006]],0x242327,'rubber',n)
  annulus(b,[0,0,.028],.32,.27,.038,0xbab4a7,'spun',n)
  turned(b,origin,[[.369,-.016],[.369,.01],[.366,.014],[.317,.014],
    [.312,.012],[.312,-.016]],0xc09a8b,'machined',n)
  annulus(b,[0,0,.017],.325,.316,.009,0x403e3c,'metal',n)
  annulus(b,[0,0,.0145],.373,.366,.015,m.gun,'rubber',n)
  annulus(b,[0,0,.0156],.371,.3685,.008,m.silver,'metal',n)
}

function fasteners(b:Build,side:number){
  // The two circles have distinct fasteners. Recesses for the inner
  // sockets are black, the outer ring has a mix of raised and blind holes.
  for(const inner of [true,false]){
    const count=inner?36:40,r=inner?.293:.349,z=inner?.028:.014
    for(let i=0;i<count;i++){
      const a=TAU*(i+(inner?.5:.24))/count,x=r*Math.cos(a),y=r*Math.sin(a)
      const blind=!inner&&(i+side+3)%5===0
      b.disc([x,y,z+.0005],blind?.0051:.009,.0022,blind?m.black:0x383332,'metal',12)
      if(!blind){
        b.disc([x,y,z+.0025],.0065,inner?.003:.005,i%9===0?m.tungsten:m.nickel,'metal',10)
        b.detail(()=>b.disc([x,y,z+(inner?.0041:.0052)],.0034,.0007,m.black,'rubber',6))
      }
    }
  }
  for(const a of (side===1?[1.76,4.64]:[0,1.76,3.17,4.64])){
    b.at(origin,()=>cover(b,[0,.27,.0385],.026,.031,.002,m.tape,'soft',.002),[0,0,a+side*.08])
  }
  // A short foil tab over the top of each retainer.
  b.at(origin,()=>{
    for(const [w,y,z] of [[.042,.345,.022],[.03,.319,.031]]){
      cover(b,[0,y,z],w,.034,.01,m.aluminum,'metal',.003)
    }
    screw(b,0,.313,.031,.005)
  },[0,0,side===1?-.087:-.81])
}

function fittings(b:Build,side:number){
  // Capped fittings on a dark mounting plate, each with its own blue
  // retaining wire. The pair is higher on the aft window.
  b.at(origin,()=>{
    cover(b,[0,.38,.026],.171,.059,.022,m.black,'metal',.013)
    for(const s of [-1,1]){
      const x=s*.052
      b.disc([x,.38,.048],.019,.05,m.gun,'metal',12)
      b.disc([x,.38,.065],.022,.015,m.aluminum,'machined',20)
      b.disc([x,.38,.073],.017,.006,m.nickel,'metal',16)
      b.detail(()=>{
        screw(b,x,.38,.076,.006)
        b.cable([[x,.381,.079],[x+s*.017,.401,.077],[x+s*.028,.404,.045],
          [x+s*.011,.395,.024],[x,.389,.029]],.0012,0x286297,'polymer',14,5)
      })
    }
    screw(b,0,.392,.026,.0052)
  },[0,0,side===1?.86:.018])

  // Flexible line leaves the valve tangentially and goes through a slit
  // in the cover, with a short section of braided jacket left exposed.
  b.at(origin,()=>{
    cover(b,[0,.295,.036],.065,.043,.012,m.nickel,'metal',.004)
    b.disc([0,.295,.05],.012,.028,m.aluminum,'metal',12)
    b.rod([-.014,.295,.061],[.068,.295,.061],.012,m.silver,'metal',16)
    for(const x of [-.01,.017,.044,.062])
      b.rod([x-.004,.295,.061],[x+.004,.295,.061],.015,m.tungsten,'machined',6)
    b.cable([[.065,.295,.061],[.092,.298,.06],[.117,.299,.057],[.145,.306,.04],
      [.203,.323,.025],[.237,.337,.006]],.0054,m.ceramic,'braid',22,8)
    b.detail(()=>{
      for(const x of [.112,.126])b.rod([x-.003,.298,.058],[x+.003,.3,.053],.0068,m.gun,'rubber',10)
      cover(b,[.232,.336,.011],.048,.013,.014,m.iron,'soft',.004)
      for(const s of [-1,1])screw(b,.024*s,.304,.036,.003)
    })
  },[0,0,side===1?-.29:-.87])
}

// Folded guard below the window. Its tall sides carry the two rows of
// rivets and keep the line clear of the camera and airlock hardware.
function guard(b:Build,side:number){
  b.at(origin,()=>{
    cover(b,[0,-.374,.023],.167,.098,.024,m.nickel,'metal',.011)
    b.cable([[0,-.315,.029],[0,-.35,.055],[0,-.366,.1],[0,-.41,.112],
      [0,-.448,.062],[0,-.46,.001]],.009,m.iron,'braid',17,9)
    const alloy=0xaaa69c
    for(const s of [-1,1]){
      const x=s*.065
      b.box([x,-.431,.084],[.004,.188,.156],alloy,'metal')
      b.box([s*.057,-.387,.16],[.018,.104,.006],m.silver,'metal')
    }
    cover(b,[0,-.477,.162],.133,.096,.006,alloy,'metal',.004)
    b.box([0,-.523,.085],[.131,.005,.152],alloy,'metal')
    b.box([0,-.386,.157],[.125,.099,.004],0xbcb8ab,'metal')
    b.box([0,-.339,.106],[.129,.004,.105],m.aluminum,'metal')
    b.box([0,-.365,.046],[.128,.056,.02],m.iron,'metal')
    cover(b,[0,-.363,.161],.108,.032,.003,m.silver,'metal',.002)
    b.detail(()=>{
      for(let j=0;j<7;j++)for(const s of [-1,1])screw(b,.057*s,-.351-j*.026,.163,.0028)
      for(const y of [-.443,-.511])for(let i=-1;i<=1;i++)screw(b,.038*i,y,.162,.0026)
      warning(b,[0,-.477,.1625],.076,'impact')
    })
    cover(b,[0,-.406,.161],.038,.03,.003,m.tape,'soft',.001)
  },[0,0,side>0?.283:-.203])
}

function handwheel(b:Build,side:number){
  b.at([side*.274,-.343,.009],()=>{
    const pane=side>0?0:1,name=pane?'aft':'forward'
    b.disc([0,0,.01],.039,.021,m.iron,'metal',20)
    b.disc([0,0,.032],.017,.039,m.aluminum,'machined',16)
    annulus(b,[0,0,.036],.023,.016,.006,m.straw,'metal',28)
    b.part({name:'Kibo '+name+' handwheel',shade:pane,pivot:[0,0,.052],axis:[0,0,1],
      angle:-1.75*TAU,shift:[0,0,0],seconds:2.8,
      labels:['Close '+name+' shutter','Open '+name+' shutter']},d=>{
      // A continuous scalloped edge gives a smooth highlight around
      // each finger grip as the white index passes the fixed shaft.
      const ring=[[.031,.041],[.042,.042],[.044,.045],[.044,.061],[.042,.064],[.031,.065]]
      d.loft(ring.map(([r,z])=>Array.from({length:80},(_,i):XYZ=>{
        const a=TAU*i/80,rib=r+(r>.04?.003*Math.cos(8*a):0)
        return [rib*Math.cos(a),rib*Math.sin(a),z]
      })),i=>i===2?0x824e50:0x744348,'paint',undefined,0x734345,0x613c3f)
      turned(d,[0,0,0],[[.031,.064],[.03,.068],[.028,.069],[.006,.069],[.006,.064]],0x77494a,'paint',40)
      screw(d,0,0,.069,.005)
      cover(d,[0,.034,.066],.006,.016,.0025,m.ceramic,'paint',.001)
    })
  })
}

export function jemWindow(b:Build,rad:number,side:number){
  b.fitting('JEM observation window',[-kiboAxis(-side),kiboGlass.height,0],rad,rad-jemSeam,()=>{
    blanket(b,rad,side)
    glass(b)
    fasteners(b,side)
    fittings(b,side)
    guard(b,side)
    handwheel(b,side)
  })
}

// Bound foam on the outer posts, with a separate seat for the rail.
// Its feet stand on the rail channel, clear of the forward line guard.
export function jemPost(b:Build,side:number){
  b.fitting('Outboard rail',[side*.936,-.41,.003],.244,.59,()=>{
    cover(b,[0,0,.148],.052,.586,.15,m.bone,'paint',.008)
    b.at([side*.135,0,0],()=>{
      cushion(b,[0,0,0],[.591,.214,.157],side+36,[0xd8d6ca,0xaeafa3,0xbdb7a3],[-.198,.155])
    },[0,0,Math.PI/2])
    cover(b,[0,0,.15],.036,.557,.005,m.iron,'metal',.004)
    for(const y of [-.222,.222]){
      cover(b,[0,y,.172],.047,.065,.023,m.aluminum,'metal',.004)
      cover(b,[0,y,.213],.025,.019,.052,m.nickel,'metal',.004)
      for(const t of [-1,1])screw(b,0,y+t*.023,.172,.004)
    }
    b.box([0,0,.216],[.032,.478,.021],0x2a5379,'metal',.007)
    for(const y of [-.222,.222]){
      b.box([0,y,.216],[.036,.023,.025],m.aluminum,'metal',.005)
      screw(b,0,y,.229,.004)
    }
  })
}
