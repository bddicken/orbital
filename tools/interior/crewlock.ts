import {consolePanel,connection,hatchNotice,pressureGauge} from './fittings/airlock-console'
import {umbilical} from './fittings/umbilical'
import {cushion} from './fittings/padded-guard'
import {nameplate} from './fittings/nameplate'
import {hanging,hook,reel,tether,toolCaddy} from './fittings/eva-tools'
import {legend,stock} from './fittings/markings'
import {line} from './fittings/lines'
import {pad} from './fittings/restraints'
import {rivet} from './fittings/fasteners'
import {screw} from './fittings/mechanical'
import {annulus} from './fittings/rings'
import type {Room} from '../../src/station/layout'
import {questOffset,cutDepth,dogPivot,pressureHinge} from '../../src/station/quest'
import {Build, Random, TAU, Y, Z, V, outline, palette as p, type XYZ} from './mesh'
import {label} from './atlas'
import {handle} from './equipment'
import {duct,bag} from './textiles'

// The inboard bulkhead has a square hatch with large blended corners.
// All three rings (equipment lock, vestibule and crew lock) share the profile.
export function seal(size:number,z:number,segments:number):XYZ[]{
  return outline(1,1,z,1,segments).map(([x,y])=>{
    const m=size/(Math.abs(x)**5.8+Math.abs(y)**5.8)**(1/5.8)
    return [m*x,m*y,z]
  })
}
const hose=0xa44328, rail=0xcfa536, enamel=0xd5d5d1
// Both sides of the passage have a fixed duct collar. This leaves the
// central opening free when the inboard hatch is fitted for an EVA.
const ventX=.651,ventY=-.314,ventSeat=.096
function ductCollar(b:Build){
  b.disc([0,0,.026],.092,.057,0x949b9a,'metal',28)
  b.disc([0,0,.06],.079,.032,p.rubber,'rubber',24)
  annulus(b,[0,0,.084],.085,.069,.022,p.silver,'metal',24)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    screw(b,.085*Math.cos(a),.085*Math.sin(a),.0545,.0039)
  }
}
export function ventilation(b:Build,room:Room){
  duct(b,[[.427,1.14,.307],[.489,.98,.529],[.532,.642,.772],[.589,.31,.951],
    [.557,-.053,1.022],[.631,-.257,1.143],[ventX,ventY,1.219],[ventX,ventY,room.length*.5-ventSeat]],.066,hose,.0205)
  b.face([ventX,ventY,room.length*.5],Z.clone().negate(),Y,()=>ductCollar(b))
  b.face([.427,1.138,.318],Y.clone().negate(),Z,()=>{
    b.disc([0,0,.013],.108,.042,p.silver)
    b.hoop([0,0,.04],.083,.014,p.bolt)
  })
  b.box([.584,.274,1.214],[.05,.028,.532],p.alum,'metal')
}
function endcap(b:Build,r:number){
  const ring=(d:number,z:number)=>outline(d,d,z,1,96)
  b.strip(ring(r,0),ring(.801,.007),0xabb0b3)
  b.strip(ring(.801,.007),ring(.672,.067),enamel)
  b.strip(ring(.672,.067),ring(.628,.076),0x9c9d98)
  b.disc([0,0,.022],.63,.123,0xb5b5ac,'metal',72)
  b.hoop([0,0,.103],.598,.025,0xbebfb6,'metal',72)
  b.disc([0,0,.104],.147,.048,0xc1c0b6)
  b.disc([0,0,.129],.121,.01,0x959591)
  b.disc([0,0,.132],.106,.009,0xb9b9ae)
  annulus(b,[0,0,.142],.149,.119,.017,0xbebdb6,'metal',48)
  // Captive wires follow the rim, with a little slack beside each
  // anchor. They wrap behind the feet of the radial stiffeners.
  for(let i=0;i<12;i++)b.at([0,0,0],()=>{
    b.box([.36,0,.104],[.46,.028,.056],0xc4c1b4,'metal',.006)
    b.box([.351,0,.131],[.398,.014,.005],0xd2d0c6,'metal')
    screw(b,.133,.009,.142,.0046)
    const tie:XYZ[]=[]
    for(let j=0;j<=13;j++){
      const t=j/13,a=t*TAU/12,d=.553-.017*Math.sin(t*Math.PI)
      tie.push([d*Math.cos(a),d*Math.sin(a),.089+.0017*Math.sin(8*t)])
    }
    b.cable(tie,.00178,0x63605b,'metal',15,5)
    if(i!==0&&i%3!==2){
      b.cable([tie[3],[.508,.067,.086],[.488,.065,.087],[.472,.083,.088],
        [.456,.063,.089],[.439,.064,.088],[.441,.018,.087],[.435,.008,.086]],.00165,0x62605b,'metal',17,5)
    }
    for(const s of [-1,1]){
      b.box([.571,.027*s,.1],[.058,.056,.041],0xc2c2b4,'metal',.011)
      b.disc([.573,.035*s,.125],.007,.014,0x74776e,'metal',6)
      b.disc([.593,.092*s,.125],.009,.013,0x86877e,'metal',8)
    }
    if(i%3===0){
      b.box([.665,0,.081],[.145,.047,.057],p.gray,'metal')
      b.disc([.664,0,.114],.013,.008,p.bolt,'metal',6)
    }
  },[0,0,i*TAU/12])
  hatchNotice(b,[.397,.106,.091],'CAUTION')
  pressureGauge(b,[-.218,.218,.085],.053)
  b.box([.078,.306,.103],[.108,.129,.045],p.gray,'metal',.013)
  b.disc([.078,.306,.122],.052,.085,p.dark)
  b.disc([.078,.306,.176],.045,.034,p.silver)
  b.disc([.078,.306,.193],.033,.013,p.black)
  annulus(b,[.078,.306,.203],.046,.032,.011,p.bolt,'metal',24)
  for(const s of [-1,1]){
    b.box([.078+s*.051,.306,.154],[.019,.041,.068],p.silver,'metal')
    screw(b,.078+s*.051,.306,.188,.005)
    b.box([-.01+.089*s,.191,.108],[.055,.049,.05],p.gray,'metal',.006)
    screw(b,.089*s,.191,.133,.005)
  }
  handle(b,-.01,.191,.128,.178,rail,false,.018)
  cushion(b,[0,.595,.091],[.809,.129,.107],17,[0x2f3033,0x1b1c1d,0xcecab9],
    [-.312,-.156,0,.156,.312],false)
  for(const s of [-1,1])b.rod([s*.405,.563,.166],[s*.701,.37,.011],.021,p.silver)
}

// Forty-inch opening with one edge shortened to give a 36-inch span.
const dRing=(d:number,z:number):XYZ[]=>outline(d,d,z,1,112).map(([x,y])=>[x,Math.max(y,-d+cutDepth),z])

// The door knuckle rotates on a captive pin between two fixed cheeks.
// Each bore has 1.5 mm radial clearance, with a gap at both ends.
function hinge(b:Build,s:number,moving:boolean){
  const x=s*.195,y=-pressureHinge.offset,z=pressureHinge.height
  if(moving){
    b.at([x+.021,y,z],()=>annulus(b,[0,0,0],.019,.0095,.042,p.silver,'metal',24),[0,Math.PI/2,0])
    b.box([x,-.378,.21],[.037,.046,.033],p.silver,'metal',.005)
    b.rod([x,-.383,.21],[x,y+.013,z-.008],.012,p.alum,'metal',12)
    screw(b,x,-.376,.2265,.0056)
  }else{
    b.rod([x-.071,y,z],[x+.071,y,z],.008,p.gray,'metal',14)
    for(const t of [-1,1]){
      const at=x+t*.043
      b.box([at,-.49,.209],[.034,.057,.055],p.alum,'metal',.006)
      b.rod([at,-.487,.22],[at,y,z],.015,p.gray,'metal',10)
      b.rod([at-.017,y,z],[at+.017,y,z],.019,p.bolt,'metal',18)
      b.rod([x+t*.061,y,z],[x+t*.072,y,z],.013,p.silver,'metal',6)
      screw(b,at,-.503,.2365,.005)
    }
  }
}

// Fixed coaming on the cabin side of the pressure shell.
function hatchCover(b:Build,r:number,L:number){
  const side=r*Math.sin(Math.PI/3)
  const outer:XYZ[]=outline(side,L,0,0,112).map(([x,y])=>[x,y+questOffset,r-Math.sqrt(r*r-x*x)])
  const collar=dRing(.633,.268)
  b.lining(Array.from({length:13},(_,i)=>outer.map((p,j):XYZ=>{
    const t=i/12
    return [p[0]+(collar[j][0]-p[0])*t,p[1]+(collar[j][1]-p[1])*t,p[2]+(collar[j][2]-p[2])*t]
  })),enamel,'paint')
  b.strip(dRing(.633,.268),dRing(.603,.203),0xbcbdb8)
  b.strip(dRing(.603,.203),dRing(.575,.211),0xbebfbf,'metal')
  b.strip(dRing(.575,.211),dRing(.557,.198),0x515659,'rubber')
  b.strip(dRing(.557,.198),dRing(.534,.213),0xadaea4,'metal')
  // Recess the seat behind the door and allow its back edge to sweep
  // radially outward during the first few degrees of opening.
  b.strip(dRing(.534,.213),dRing(.522,.195),0x44494b,'rubber')
  b.strip(dRing(.522,.195),dRing(.522,.122),p.alum,'metal')
  b.strip(dRing(.522,.122),dRing(.506,.122),p.rubber,'rubber')
  b.strip(dRing(.506,.122),dRing(.506,.108),p.alum,'metal')
  for(const [x,y,z] of dRing(.588,.214).filter((_,i)=>i%2===0))b.disc([x,y,z],.0075,.009,p.bolt,'metal',8)
  for(const s of [-1,1]){
    b.at([s*.485,.361,.281],()=>{
      for(const d of [-1,1])b.box([0,d*.164,-.037],[.049,.048,.076],p.alum,'metal',.005)
      handle(b,0,0,0,.298,rail,true,.017)
    },[0,0,s*.63])
    hinge(b,s,false)
  }
}

// The complete pressure leaf, including its mechanism, moves inward.
export function pressureDoor(b:Build,room:Room){
  b.face([0,-room.radius,questOffset],Y,Z.clone().negate(),()=>leaf(b))
}
function leaf(b:Build){
  b.strip(dRing(.51,.202),dRing(.473,.203),0xb3b5af,'metal')
  b.strip(dRing(.473,.203),dRing(.448,.178),0xc2c5bd)
  b.strip(dRing(.448,.178),dRing(.44,.178),0x939991,'metal')
  b.loft([dRing(.44,.178),dRing(.375,.1765),outline(.09,.09,.17,1,112)],0xc3c6bf,'paint')
  b.strip(dRing(.509,.124),dRing(.51,.202),p.gray,'metal')
  b.strip(dRing(.478,.124),dRing(.509,.124),0x7c7870,'rubber')
  b.strip(dRing(.462,.129),dRing(.478,.124),p.alum,'metal')
  b.strip(outline(.026,.026,.135,1,112),dRing(.462,.129),0xc0bfba)
  b.disc([0,0,.138],.033,.019,p.alum,'metal')
  for(const [i,[x,y]] of dRing(.474,.12).entries())if(i%4===0)b.disc([x,y,.122],.009,.008,p.bolt,'metal',6)
  b.disc([0,0,.201],.115,.08,p.alum)
  b.disc([0,0,.247],.087,.019,0x5f686b)
  b.disc([0,0,.261],.067,.015,p.alum)
  annulus(b,[0,0,.253],.106,.088,.017,p.silver,'metal',36)
  annulus(b,[0,0,.278],.035,.018,.011,p.gray,'metal',24)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    const n=i>=4?.372:.437
    b.at([0,0,0],()=>{
      screw(b,.096,0,.253,.0049)
      b.box([n,0,.216],[.107,.069,.058],p.gray,'metal',.012)
      b.box([n-.013,0,.25],[.067,.052,.031],p.alum,'metal',.005)
      b.disc([n-.016,0,.268],.012,.009,p.bolt,'metal',6)
      b.rod([.099,0,.202],[n-.009,0,.233],.009,p.silver)
      b.rod([.111,0,.202],[.231,0,.214],.015,p.gray)
      b.rod([.213,0,.212],[.235,0,.214],.017,0x666554,'metal',8)
      b.rod([.235,0,.214],[.247,0,.216],.014,p.dark,'metal',8)
      b.box([n-.101,0,.193],[.054,.058,.052],p.gray,'metal')
      for(const s of [-1,1])screw(b,n-.101,.016*s,.2365,.004)
      b.box([n-.101,0,.213],[.038,.048,.047],0xa7a9a3,'metal',.006)
    },[0,0,a])
  }
  hatchNotice(b,[-.28,.108,.19],'EVA HATCH')
  pressureGauge(b,[.24,-.138,.177],.062)
  b.disc([-.236,-.169,.212],.053,.065,p.silver)
  b.disc([-.236,-.169,.242],.035,.027,p.black)
  annulus(b,[-.236,-.169,.256],.043,.032,.016,p.bolt,'metal',24)
  b.disc([-.236,-.169,.257],.022,.009,p.silver,'metal',16)
  b.box([-.236,-.169,.262],[.099,.024,.012],p.red,'metal',.005)
  screw(b,-.236,-.169,.268,.0055)
  b.box([0,-.34,.208],[.251,.068,.075],0xc7cac8,'metal',.013)
  b.decal([0,-.34,.246],.232,.044,label('EVA   /   HATCH','#212528','#f2f3ee',256,38))
  nameplate(b,[.302,.206,.194],.106,.028,.024,label('LATCH','#287853','#f6f6f1',113,28))
  nameplate(b,[-.301,.206,.194],.111,.028,.024,label('UNLATCH','#962f22','#f6f6f1',131,28))
  handle(b,0,.392,.177,.273,p.alum)
  for(const s of [-1,1])hinge(b,s,true)
}

// Rail ends seat in split saddles bolted to the curved pressure wall.
// Webbing loops back from the rails into the gusset of the overhead bag.
function overheadRail(b:Build,s:number,r:number){
  const x=s*.171,y=.805,foot=Math.sqrt(r*r-x*x)
  b.rod([x,y,-.734],[x,y,.711],.015,p.alum,'metal',14)
  for(const z of [-.708,.685]){
    b.face([x,foot,z],V([-x,-foot,0]).normalize(),Z,()=>{
      b.box([0,0,.003],[.087,.041,.014],p.alum,'metal',.004)
      for(const sign of [-1,1])screw(b,.033*sign,0,.01,.0042)
    })
    b.box([x,(foot+y)*.5,z],[.031,foot-y,.028],p.silver,'metal')
    b.disc([x,y,z],.022,.032,p.silver,'metal',16)
    b.rod([x,y-.018,z],[x,y-.025,z],.006,p.bolt,'metal',6)
    b.disc([x,y,z+Math.sign(z)*.026],.012,.004,0x636362,'rubber',14)
  }
  for(const z of [-.014,.231]){
    b.disc([x,y,z],.0178,.032,0xc2b8a3,'soft',16)
    const strap:XYZ[][]=[]
    for(let i=0;i<=8;i++){
      const t=i/8,at=x-s*.103*t,h=y-.015-.029*t-.006*t*t
      const ends=(d:number):XYZ=>[at,h,z+d*.015]
      const lo=ends(s),hi=ends(-s)
      strap.push([lo,hi,[at,h-.003,hi[2]],[at,h-.003,lo[2]]])
    }
    b.loft(strap,0xc8bfab)
    b.rod([x-s*.02,y-.023,z-.018],[x-s*.02,y-.023,z+.018],.003,p.bolt,'metal',8)
  }
}

export function crewLock(b:Build,room:Room,rng:Random){
  const L=room.length/2,r=room.radius,rad=room.openings[0].connection.radius
  const a=outline(r,r,-L,1,96)
  // Split the curved skin at the tangent of the EVA hatch surround.
  for(let i=0;i<96;i++){
    if(i>=56&&i<88)continue
    if(i%12===0){
      const [x,y]=a[i]
      b.rod([x*.998,y*.998,-L],[x*.998,y*.998,L],.002,0x969992)
    }
  }
  b.lining(Array.from({length:17},(_,k)=>Array.from({length:65},(_,i):XYZ=>{
    const [x,y]=a[(88+i)%96]
    return [x,y,L*(1-k/8)]
  })),enamel,'paint',{open:true})
  b.face([0,0,-L],Z,Y,()=>{
    b.strip(outline(r,r,0,1,96),outline(.78,.78,.018,1,96),p.silver,'metal')
    b.strip(outline(.78,.78,.018,1,96),seal(rad+.06,.017,96),enamel)
    b.strip(seal(rad+.06,.017,96),seal(rad+.041,.026,96),p.silver,'metal')
    b.strip(seal(rad+.041,.026,96),seal(rad+.017,.026,96),p.rubber,'rubber')
    b.strip(seal(rad+.017,.026,96),seal(rad,0,96),p.alum,'metal')
    for(const [x,y,z] of outline(.796,.796,.021,1,64))b.disc([x,y,z],.008,.009,p.bolt,'metal',6)
    for(const d of [-1,1])handle(b,d*.663,0,.02,.371,p.gray,true)
    nameplate(b,[0,.665,.024],.411,.062,.011,label('EQUIPMENT LOCK','#1c394b','#f6f1e8',257,39))
  })
  b.face([0,0,L],Z.clone().negate(),Y,()=>endcap(b,r))
  b.face([0,-r,questOffset],Y,Z.clone().negate(),()=>hatchCover(b,r,L))
  b.at([ventX,ventY,-L],()=>ductCollar(b))
  const radial=V([Math.cos(.413),-Math.sin(.413),0])
  const socket=radial.clone().multiplyScalar(r).setZ(-.389)
  b.face(socket.toArray(),radial.clone().negate(),Z,()=>ductCollar(b))
  duct(b,[[ventX,ventY,-L+ventSeat],[ventX,ventY,-.68],[.612,-.302,-.498],[.631,-.28,-.401],
    socket.addScaledVector(radial,-ventSeat).toArray()],.066,hose,.0205)
  const panel=([x,y,z]:XYZ):XYZ=>[x,-r+.244+z,questOffset+.663-y]
  b.face(panel([0,0,0]),Y,Z.clone().negate(),()=>consolePanel(b))
  for(const s of [-1,1])umbilical(b,s,panel(connection(s)),r)
  for(const s of [-1,1]){
    b.rod([s*.679,-.17,-.54],[s*.679,-.17,.63],.017,rail)
    for(const z of [-.544,.63]){
      b.rod([s*.681,-.17,z],[s*.833,-.17,z],.017,p.alum)
      b.rod([s*.679,-.17,z-.032],[s*.679,-.17,z+.032],.022,p.silver)
    }
    b.face([s*.571,.619,.06],V([-s*.68,-.73,0]),Z,()=>{
      b.box([0,0,.023],[.097,.57,.052],p.alum,'metal',.018)
      b.box([0,0,.057],[.064,.49,.024],0xf2f5ff,'lamp',.011)
      b.diffuser([0,0,.071],.055,.475,1.092,[.951,.975,1])
    })
    for(let i=0;i<8;i++){
      const z=i*.191-.657
      if(s<0&&Math.abs(z+.019)<.239||s>0&&Math.abs(z+.1)<.34)continue
      b.face([s*.809,.223,z],V([-s*.96,-.26,0]),Z,()=>{
        b.box([0,0,0],[.046,.052,.026],p.alum,'metal',.003)
        b.hoop([0,0,.014],.013,.003,p.gold,'metal',12)
      })
    }
    overheadRail(b,s,r)
  }
  b.face([-.807,.164,-.019],V([.98,-.205,0]),Y,()=>{
    // Two cargo bands loop through the eyes just beyond the bag.
    for(const s of [-1,1]){
      b.box([0,.118*s,-.007],[.376,.037,.044],0xbeb5a3,'soft')
      b.box([.201*s,.076,-.01],[.063,.04,.044],0xbeb5a3,'soft')
    }
    bag(b,rng,[0,0,.008],.433,.43,.176,.069)
    for(const s of [-1,1])b.box([s*.201,-.248,-.004],[.038,.043,.058],p.alum,'metal')
    handle(b,0,-.248,.023,.372,p.silver)
  })
  for(const s of [-1,1]){
    const z=s<0?-.275:.298
    b.cable([[-.79,.218,z],[-.757,.224,z-s*.009],[-.747,.239,z-s*.037],
      [-.755,.235,s*.162-.019]],.0045,0xaba18b,'soft',9,6)
    b.rod([-.767,.22,z],[-.751,.23,z-s*.021],.007,p.bolt,'metal',8)
  }
  b.face([.009,.841,.11],Y.clone().negate(),Z,()=>{
    bag(b,rng,[0,0,.01],.261,.386,.165,-.048)
  })
  walls(b,r,L)
}

// Smaller hardware carried on the curved wall of the lock.
function walls(b:Build,r:number,L:number){
  b.face([.806,.13,-.1],V([-.986,-.165,0]).normalize(),Y,()=>toolCaddy(b,.5,.37,8))
  const on=(a:number,z:number,draw:()=>void,lift=.004)=>
    b.face([(r-lift)*Math.cos(a),(r-lift)*Math.sin(a),z],V([-Math.cos(a),-Math.sin(a),0]),Z,draw)
  // Reels and spare hooks are kept on the handrails, ready to clip on.
  for(const s of [-1,1]){
    b.face([s*.655,-.17,s>0?.36:.26],V([-s,.2,0]).normalize(),Y,()=>b.fitting('Tether reel',[0,-.085,.008],.1,.3,()=>b.detail(()=>reel(b,[0,-.02,0],s*.1,s+4))))
    b.face([s*.655,-.17,s>0?.26:-.36],V([-s,.2,0]).normalize(),Y,()=>b.fitting('Tether hooks',[0,-.02,.006],.1,.2,()=>b.detail(()=>{
      hook(b,[0,0,0],.1);hook(b,[.055,.002,0],-.12,.9)
      hanging(b,[[0,-.047,.001],[.004,-.09,.009],[.018,-.133,.014],[.036,-.134,.004],[.052,-.09,-.004],[.055,-.042,-.001]],.02,0xb9a67d)
    })))
  }
  tether(b,[[-.17,.79,-.56],[-.22,.72,-.55],[-.3,.62,-.57],[-.42,.52,-.6],[-.52,.46,-.61],[-.6,.4,-.64]],[.6,-.8,0])
  tether(b,[[.17,.79,.42],[.2,.7,.44],[.29,.6,.47],[.42,.54,.5],[.5,.5,.52]],[-.6,-.8,0])
  for(const s of [-1,1]){
    // Power leads run beside each lamp to a junction box by the end cone.
    b.fitting('Lamp lead',[0,0,0],1,.3,()=>{
      const a=s>0?.94:Math.PI-.94
      const at=(t:number,z:number,d=.012):XYZ=>[(r-d)*Math.cos(t),(r-d)*Math.sin(t),z]
      line(b,[at(a-s*.1,.32),at(a-s*.13,.4),at(a-s*.24,.47),at(a-s*.27,.62),at(a-s*.22,.72)],.0062,{color:0x33373b,ties:[.2,.5,.8]})
      on(a-s*.2,.755,()=>{
        b.box([0,0,.018],[.085,.07,.036],0xc9cbc7,'metal',.006)
        b.detail(()=>{for(const x of [-1,1])for(const y of [-1,1])rivet(b,x*.034,y*.026,.036,.0038);legend(b,[0,0,.0366],.05,.013,'LTG  '+(s>0?'A':'B'),'foil')})
      })
    })
    b.fitting('Wall markings',[0,0,0],1,1,()=>b.detail(()=>{
      const place=(a:number,z:number,turn:number,draw:()=>void)=>on(s>0?a:Math.PI-a,z,()=>b.at([0,0,0],draw,[0,0,turn]))
      place(-.36,.12,0,()=>{b.box([0,0,0],[.078,.064,.0016],0xf3f0e6);legend(b,[0,.012,.0012],.068,.017,'EVA  PORT','red');legend(b,[0,-.012,.0012],.068,.014,'NO  HAND  HOLD')})
      for(const [a,z] of [[.02,.66],[.02,.73],[-.33,-.03],[.86,-.62],[.86,-.7],[1.2,.55]])place(a,z,0,()=>pad(b,[0,0,0],.036,.036,0xd8cba9))
      place(.45,.68,0,()=>stock(b,[0,0,.001],.075,s+14))
    }))
  }
  // Rivet rows along the frames of the barrel.
  b.fitting('Barrel rivets',[0,0,0],1.7,1.7,()=>b.detail(()=>{
    for(const z of [-.83,.83])for(let i=0;i<46;i++){
      const a=-.62+i*(Math.PI+1.24)/45
      on(a,z*L/.875,()=>b.disc([0,0,0],.0042,.003,0xc3c6c3,'metal',7),.003)
    }
  }))
}

export function doggingHandle(b:Build){
  b.face(dogPivot.toArray(),Y,Z.clone().negate(),()=>{
    b.at([0,0,0],()=>{
      b.disc([0,0,-.014],.015,.018,p.silver,'metal',18)
      b.box([.118,0,0],[.282,.047,.025],p.silver,'metal',.009)
      b.disc([0,0,.022],.031,.022,p.bolt,'metal',8)
      b.box([.237,0,.008],[.126,.048,.043],p.black,'rubber',.012)
      b.box([.298,0,.009],[.009,.049,.043],p.red)
      for(let i=0;i<10;i++)b.box([.189+.01*i,0,.029],[.003,.041,.003],0x444440,'rubber')
    },[0,0,.761])
  })
}

export function inboardHatch(b:Build,room:Room){
  const R=room.openings[0].connection.radius
  b.face([0,0,-room.length/2-.007],Z,Y,()=>{
    const edge=[[R+.021,0,0x626664],[R-.002,0,p.black],[R-.011,.016,p.silver],
      [R-.041,.029,p.silver],[R-.065,.024,0xb7b6ad],[R-.076,-.003,p.white],
      [R-.111,-.006,enamel],[.081,-.006,0xc4c5c4],[.036,.013,p.silver]]
    for(let i=1;i<edge.length;i++){
      const [a,z]=edge[i-1],[r,t,color]=edge[i]
      b.strip(seal(a,z,96),seal(r,t,96),color)
    }
    b.disc([0,0,.018],.132,.059,p.silver)
    b.disc([0,0,.049],.091,.032,p.cream)
    annulus(b,[0,0,.054],.117,.094,.018,p.bolt,'metal',32)
    for(let i=0;i<8;i++)screw(b,.105*Math.cos(TAU*i/8),.105*Math.sin(TAU*i/8),.054,.004)
    b.disc([0,0,.067],.034,.016,p.gray,'metal',8)
    b.hoop([0,0,.081],.175,.016,rail,'metal',40)
    for(let i=0;i<4;i++)b.at([0,0,0],()=>{
      b.rod([.163,0,.081],[.055,0,.067],.014,p.alum)
      for(const s of [-1,1]){
        b.box([.463,.191*s,.033],[.085,.054,.057],p.gray,'metal',.008)
        b.rod([.096,.041*s,.017],[.428,.191*s,.031],.012,0x9b9b97)
      }
    },[0,0,i*Math.PI*.5])
    nameplate(b,[0,.326,-.001],.232,.056,.008,label('HATCH  •  A/L','#262829','#e8e8df',212,49))
    hatchNotice(b,[-.238,-.329,.008],'CREW LOCK')
    handle(b,.299,.015,.002,.173,p.silver,true)
    pressureGauge(b,[.247,-.263,-.004],.061)
  })
}
