import {MathUtils} from 'three'
import {type Build,palette as p} from '../interior/mesh'
import {Fairing,Opening,type Outline} from './fairing'
import {crest,emblems} from './dragon-paint'
import {flag,radial,radiusAt,type Profile} from './shell'

// The nose hinge faces local +Y. NASA Commercial Crew press kit p. 20,
// ISS063-E-021563 (end view), ISS067-E-066884 (hatch) and ISS065-E-281806
// (flanks). Positive z points from the adapter toward the heat shield.
const profile:Profile=[
  [.39,1.078],[.56,1.13],[.98,1.293],[1.7,1.522],
  [2.34,1.689],[3.2,1.83],[3.6,1.841],
]
const white=0xe6e7e2,shroud=0xc4c6c6
const rows=[.39,.49,.61,.745,.88,.98,1.07,1.186,1.31,1.438,1.57,1.7,1.84,1.978,
  2.106,2.165,2.22,2.267,2.31,2.34,2.38,2.407,2.43,2.458,2.487,2.537,2.63,2.774,2.91,3.06,3.2,3.33,3.455,3.562,3.6]

// The four long shoulders are part of the capsule. A scallop cuts into
// the underside of each, leaving a pair of raised side cheeks.
function radius(a:number,z:number){
  const arc=Math.asin(Math.cos(2*a))*.5
  const d=Math.abs(arc),s=MathUtils.smoothstep
  const shoulder=(.04*s(z,.42,2.319)+.081*s(z,1.926,2.344))*(1-s(z,2.54,3.583))
  const half=.081+.108*s(z,2.072,2.461)
  const rise=(1-s(d,half-.047,half+.055))*shoulder
  const top=2.30+.084*(d/.124)**3
  const lip=.156+.053*s(z,2.44,3.59)
  const recess=(1-s(d,lip-.027,lip+.022))*s(z,top,top+.129)
  return radiusAt(profile,z)+rise*(1-recess)
}

// Grace has bare silver around the scallops. The metal starts outside
// the turn of the lip, with the narrow end toward the forward shield.
function shieldEdge(a:number,z:number){
  const d=Math.abs(Math.asin(Math.cos(2*a))*.5)
  // End exactly on meridians at the aft fastener row. A partial cut
  // through one of the collars would leave a split edge at the join.
  const width=.148+.04*MathUtils.smoothstep(z,2.32,2.97)+(Math.PI/12-.188)*MathUtils.smoothstep(z,3.06,3.455)
  return Math.min(z-2.223-.157*Math.min(d/.155,1.05)**4,width-d)
}

function windowPane(body:Fairing,center:number){
  const rim=new Opening(body,body.cut(center-5,center+5,1.31,2.106),center*body.step,1.742,2.28)
  rim.rim(.219,.316,0,white,'paint',true)
  rim.rim(.211,.308,-.004,0xc4c5be)
  rim.rim(.204,.301,-.016,0x858683,'metal')
  rim.rim(.201,.298,-.039,0x454545,'rubber')
  rim.rim(.191,.288,-.041,0x9b9d96,'metal')
  rim.rim(.186,.283,-.053,0x4d4f52,'metal')
  rim.rim(.175,.272,-.054,0x181a1d,'rubber')
  rim.rim(.169,.266,-.069,0x292b30,'rubber')
  rim.rim(.093,.147,-.075,0x23303b,'visor',true)
  rim.close(-.077,0x23303b,'visor',true)
}
function sideHatch(b:Build,body:Fairing){
  const a=-Math.PI/2
  const hatch=new Opening(body,body.cut(-58,-38,1.07,2.34),a,1.711,7)
  // The thin warm line at the jamb is picked out in grazing sunlight.
  // Keep both faces of the return joined to the actual pressure shell.
  hatch.rim(.482,.612,0,white,'paint',true)
  hatch.rim(.475,.605,-.0015,0xd7d5cd)
  hatch.rim(.47,.6,0,0xe3e4de)
  hatch.rim(.46,.589,0,white,'paint',true)
  hatch.rim(.457,.586,-.004,0xc7b9a7,'metal')
  hatch.rim(.453,.582,-.007,0x7f705b,'rubber')
  hatch.rim(.45,.579,.001,0xbba689,'metal')
  hatch.rim(.445,.574,.003,0xdeccc0)
  hatch.rim(.418,.547,.003,white,'paint',true)
  const axis=a-.196,z=1.743
  const plate=new Opening(body,hatch.edge,axis,z,5)
  plate.rim(.083,.116,.003,white,'paint',true)
  plate.rim(.08,.113,.001,0xb7ad9f,'metal')
  plate.rim(.076,.109,.004,0xd7d3cc)
  plate.rim(.071,.104,.005,0xe0e0da)
  const latch=new Opening(body,plate.edge,axis,z)
  latch.rim(.05,.057,.005,0xe0e0da,'paint',true)
  latch.rim(.047,.054,.002,0xb6a384,'metal')
  latch.rim(.044,.051,-.007,0x927a61,'metal')
  latch.rim(.042,.049,-.043,p.dark,'metal')
  latch.close(-.045,0x17171b,'rubber')
  const slope=(body.radius(axis,z+.001)-body.radius(axis,z-.001))/.002
  radial(b,body.radius(axis,z),axis,z,()=>{
    b.box([0,0,-.022],[.009,.108,.012],0x8d8b84,'metal',.002)
    for(const sign of [-1,1])b.disc([0,sign*.037,-.015],.004,.003,p.dark,'metal',6)
  },Math.atan(slope))
}

// The forward pair on each flank brackets a small navigation lens.
// The lights are off while berthed, as in ISS064-E-053183.
function positionLights(body:Fairing,side:number){
  for(const sign of [-1,1]){
    const col=side+5*sign
    const port=new Opening(body,body.cut(col-3,col+3,.49,.88),col*body.step,.624)
    port.rim(.077,.101,0,white,'paint',true)
    port.rim(.071,.095,.001,0xcabda9,'metal')
    port.rim(.067,.091,-.006,0x8d7861,'metal')
    port.rim(.064,.088,-.03,0x474341,'metal')
    port.rim(.045,.057,-.062,0x504740,'metal')
    port.close(-.083,0x161819,'rubber')
  }
  const lamp=new Opening(body,body.cut(side-1,side+1,.49,.745),side*body.step,.625)
  lamp.rim(.031,.032,0,white,'paint',true)
  lamp.rim(.028,.029,.002,0xc7b697,'metal')
  lamp.rim(.023,.024,-.003,0x4a474a,'rubber')
  lamp.rim(.018,.019,-.003,p.dark,'metal')
  lamp.close(.005,side?0x762e24:0x225442,'visor')
}
// Along the narrow strip between the shoulders, ISS071-E-581990 shows
// an oval flush cover, a small taped square and a rounded access door.
function serviceCovers(body:Fairing,side:number){
  const a=side*body.step
  const lid=new Opening(body,body.cut(side-7,side+7,1.186,1.978),a,1.57)
  lid.rim(.246,.361,0,white,'paint',true)
  lid.rim(.239,.355,-.001,0xdad6ca)
  lid.rim(.236,.352,.0005,0xc5bfaf)
  lid.rim(.23,.346,.0005,0xe2e1da,'paint',true)
  lid.rim(.132,.215,0,white,'paint',true)
  lid.close(0,white,'paint',true)
  const square=new Opening(body,body.cut(side-2,side+2,1.978,2.267),a,2.118,8)
  square.rim(.079,.082,0,white,'paint',true)
  square.rim(.073,.076,.001,0xc2ae90)
  square.rim(.065,.068,.001,0xdbcfac)
  square.rim(.063,.066,-.001,0xc0b6a5)
  square.close(0,0xe3e3df,'paint',true)
  const aft=new Opening(body,body.cut(side-4,side+4,3.06,3.455),a,3.283,5)
  aft.rim(.181,.171,0,white,'paint',true)
  aft.rim(.178,.168,-.001,0xb8b4a6)
  aft.rim(.175,.165,.001,0xd9d8d1)
  aft.rim(.124,.115,.001,white,'paint',true)
  aft.close(0,white,'paint',true)
  // A shallow join runs up to the covers from either end. Keep
  // the reveal in the shell, away from the floating-point depth limit.
  for(const [from,to] of [[.88,1.186],[2.267,3.06]]){
    const edge=body.cut(side-1,side+1,from,to)
    const fold=(width:number,d:number)=>edge.map(([x,z]):Outline[number]=>[
      a+Math.sign(x-a)*width/body.radius(x,z),z+(z===from?.008:z===to?-.008:0),d])
    const join=body.strip(edge,fold(.0035,0),white,'paint',true)
    const seam=body.strip(join,fold(.002,-.001),0xc8bfae)
    body.close(seam,[a,(from+to)*.5,-.001],0xd1cdbf,'paint',true)
  }
}

// One recessed perimeter around the pair of canted nozzles. Split
// the panel internally at the shared row, without a seam between them.
function surround(body:Fairing,column:number,from:number,to:number){
  const lo=column-3,hi=column+3
  const edge=body.cut(lo,hi,from,to)
  const inset=(d:number,z:number)=>edge.map(([a,t]):Outline[number]=>[
    a+(a===lo*body.step?d:a===hi*body.step?-d:0)/body.radius(a,t),
    t+(t===from?d:t===to?-d:0),z])
  const tape=body.strip(edge,inset(.007,.0015),0xc5b18f)
  const lip=body.strip(tape,inset(.009,-.0017),0x9c917b,'metal')
  return body.strip(lip,inset(.012,0),0xdcd8cb)
}
function jets(b:Build,body:Fairing,face:number,side:number){
  const center=face+14*side,axis=center*body.step
  const port=(edge:Outline,z:number,x:number,angle:number,w:number,h:number)=>{
    const a=axis+x*side,tilt=angle*side
    const bore=new Opening(body,edge,a,z,2,tilt)
    bore.rim(w+.008,h+.008,0,white,'paint',true)
    bore.rim(w+.004,h+.004,-.002,0x968e83,'metal')
    bore.rim(w,h,-.005,0x332e2c,'metal')
    bore.rim(.97*w,.97*h,-.011,0x1b191b,'metal')
    // Offset the throat toward the inboard end of the slanted
    // aperture. The far lip shows as a crescent in an oblique view.
    const dx=w>h?-.017*side:-.004*side,dy=w>h?0:-.019
    const u=dx*Math.cos(tilt)-dy*Math.sin(tilt),v=dx*Math.sin(tilt)+dy*Math.cos(tilt)
    const bell=new Opening(body,bore.edge,a+u/body.radius(a,z),z+v,2,tilt)
    bell.rim(.765*w,.82*h,-.039,0x332e2d,'metal')
    bell.rim(.724*w,.76*h,-.041,0x94816a,'metal')
    bell.rim(.67*w,.71*h,-.05,0x4e4236,'metal')
    bell.rim(.57*w,.61*h,-.066,0x2e2929,'metal')
    bell.close(-.119,0x14151a,'rubber')
  }
  const both=surround(body,center,2.31,2.774)
  const right=both.findIndex(([,z])=>z===2.537),left=both.findLastIndex(([,z])=>z===2.537)
  const chord:Outline=[-2,-1,0,1,2].map(i=>[(center+i)*body.step,2.537,0])
  port([...both.slice(0,right+1),...chord.slice().reverse(),...both.slice(left)],2.439,-.012,-.71,.106,.056)
  port([...chord,...both.slice(right,left+1)],2.635,-.022,.654,.108,.056)
  const bridge=axis-.045*side
  radial(b,body.radius(bridge,2.537),bridge,2.537,()=>{
    b.box([0,0,0],[.049,.051,.009],0x2e2927,'rubber',.004)
    b.disc([0,0,.005],.011,.006,0x907d64,'metal',8)
    b.disc([0,0,.008],.005,.002,0x443c32,'metal',6)
  },Math.atan(.164))
  port(surround(body,center+side,2.774,3.06),2.906,.017+body.step,-.131,.056,.093)
}
function shoulder(body:Fairing,center:number){
  // Two circular ports in the roof of the arched fairing.
  for(const sign of [-1,1]){
    const left=sign<0?center-4:center
    const cap=new Opening(body,body.cut(left,left+4,2.537,2.774),(center+sign*1.92)*body.step,2.651)
    cap.rim(.094,.1,0,shroud,'metal',true)
    cap.rim(.092,.098,-.003,0x98938a,'metal')
    cap.rim(.089,.095,.001,0xb6b2a7,'metal')
    cap.close(.002,0xbebfbd,'metal',true)
  }
  const access=new Opening(body,body.cut(center-3,center+3,1.978,2.165),center*body.step,2.07,4)
  access.rim(.122,.077,0,white,'paint',true)
  access.rim(.12,.075,-.0015,0xc6bfaf)
  access.rim(.117,.072,0,0xdddcd6)
  access.close(.001,white,'paint',true)
}
// The pale fasteners are raised through the thermal protection panels.
// Tuck their rims into the same paint mesh so they can simplify away
// with distance without a field of tiny independent depth layers.
function fasteners(body:Fairing){
  function cap(column:number,from:number,to:number){
    const cut=body.cut(column,column+1,from,to)
    const head=new Opening(body,cut,(column+.5)*body.step,(from+to)*.5)
    const metal=shieldEdge((column+.5)*body.step,(from+to)/2)>0
    const finish=metal?'metal':'paint'
    head.rim(.012,.012,0,metal?shroud:white,finish,true)
    head.rim(.009,.009,.002,metal?0xb6b6b4:0xd9d6cc,finish)
    head.close(.003,metal?0xd2d1ce:0xe5e3dc,finish)
  }
  for(let col=-96;col<96;col+=2)cap(col,3.455,3.562)
  for(const side of [0,96])for(const sign of [-1,1]){
    const c=sign>0?side+1:side-2
    for(const z of [.98,2.34,2.487,2.63,2.91])cap(c,z,rows[rows.indexOf(z)+1])
    for(const z of [.39,.61,.88,1.07,1.31,1.7,1.978,2.22,2.537,2.91,3.2]){
      const col=sign>0?side+8:side-9
      cap(col,z,rows[rows.indexOf(z)+1])
    }
  }
  for(const center of [-72,-24,24,72])for(const sign of [-1,1]){
    const side=(n:number)=>center+(sign>0?n:-n-1)
    for(const n of [0,2,4]){
      cap(side(n),2.774,2.91)
      cap(side(n),3.06,3.2)
      cap(side(n),3.33,3.455)
    }
    for(const n of [0,2]){
      cap(side(n),2.31,2.34)
      cap(side(n),2.487,2.537)
    }
  }
  for(const face of [-48,48])for(const sign of [-1,1]){
    const side=(n:number)=>face+(sign>0?n:-n-1)
    for(const z of [2.34,2.537,2.774,3.06,3.33]){
      const from=rows.indexOf(z)
      cap(side(9),z,rows[from+1])
    }
    for(const n of [0,2,4,6]){
      cap(side(n),2.63,2.774)
      if(face>0){
        cap(side(n),1.84,1.978)
        cap(side(n),2.106,2.165)
      }
    }
  }
}

export function pressureShell(b:Build){
  const body=new Fairing(b,192,rows,radius,{refine:a=>Math.abs(Math.cos(2*a))<.445})
  body.joinRing(.379,1.075,144,white,'paint')
  body.joinRing(3.611,1.843,144,0x777571,'rubber')
  sideHatch(b,body)
  for(const side of [0,96]){
    positionLights(body,side)
    serviceCovers(body,side)
  }
  fasteners(body)
  for(const sign of [-1,1]){
    windowPane(body,-48+15*sign)
    for(const face of [-48,48])jets(b,body,face,sign)
  }
  for(const center of [-72,-24,24,72])shoulder(body,center)
  const {agency,company}=emblems()
  body.print(-56,-40,3.06,3.33,crest(),white)
  body.print(43,53,3.2,3.455,company,white)
  for(const center of [-22,74])body.print(center-5,center+5,1.57,1.84,flag(true))
  for(const center of [24,-72])body.print(center-4,center+4,1.7,1.84,agency,white)
  body.cover(white,{edge:shieldEdge,color:shroud})
}
