import {Build,Random,TAU,V,Z,type XYZ} from '../mesh'
import {label} from '../atlas'
import {bag,handle,laptop} from '../equipment'
import {coiled,terminal} from '../harness'
import {cover,metal as m,screw} from './mechanical'
import {write} from './thread'
import {workLight} from './work-light'

const sides=[-1,1]
const blue=0x147bb0,navy=0x0b5487,black=0x202229,gold=0xe1ad52
const deck=.322,middle=-.232,arm=.591,piston=.182

// The two VIS carriages carry the yoke. Only the closeouts and seat
// tracks behind them, and the computer and light, stay fixed to Node 3.
function overhead(b:Build,r:Random,w:number,h:number){
  b.box([0,0,-.037],[w,h,.091],0xb4b3a9,'metal')
  cover(b,[0,0,.082],w-.038,h-.042,.086,0xc8c4ba,'paint',.018)
  for(const s of sides){
    const x=.786*s
    cover(b,[x,-.041,.148],.286,1.452,.067,0xd8d8cf,'soft',.023)
    bag(b,r,[x,.417,.183],.234,.519,.173)
    for(let i=-2;i<=0;i++)b.box([x,i*.312,.149],[.061,.038,.003],m.deck,'soft')
    b.box([0,s*.825,.106],[1.647,.103,.062],m.aluminum,'metal')
    b.box([0,s*.825,.138],[1.615,.026,.003],m.gun,'metal')
    handle(b,0,s*.825,.139,1.074,navy,false,.016)
    for(const t of sides){
      const y=t*.727
      b.box([s*.562,y,.125],[.116,.13,.088],m.nickel,'metal')
      cover(b,[s*.562,y,.186],.118,.096,.029,0xa7adb2,'metal',.008)
      b.disc([s*.562,y,.189],.025,.011,m.iron,'rubber',12)
      b.disc([s*.562,y,.212],.019,.038,0xd3a24f,'anodized',12)
    }
    b.box([s*.562,0,.234],[.059,1.501,.035],m.gun,'metal')
    b.rod([s*.562,-.736,.267],[s*.562,.736,.267],.017,m.silver,'machined',12)
    for(const y of [-.482,.389]){
      cover(b,[s*.562,y,.309],.086,.156,.065,navy,'anodized',.006)
      b.box([s*(y<0?.531:.5),y,.281],[y<0?.064:.099,.078,.03],m.aluminum,'metal')
    }
  }
}

// Shallow perforations in the two gold plates. Keep the little glint
// on the counterbore separate from the dark floor, even at an angle.
function recess(b:Build,x:number,y:number,z:number,r:number){
  const a=r*.82,k=z+.00043
  b.quad([x-r,y,k],[x-r*.5,y-a,k],[x+r*.5,y-a,k],[x+r,y,k],0x574328,'metal')
  b.quad([x-r,y,k],[x+r,y,k],[x+r*.5,y+a,k],[x-r*.5,y+a,k],0x412f1c,'metal')
  b.quad([x-r*.5,y-a*1.35,k],[x+r*.5,y-a*1.35,k],
    [x+r*.5,y-a,k],[x-r*.5,y-a,k],0xffde91,'metal')
}

function platform(b:Build){
  // 40 by 29.5 inches. The pads leave an exposed strip at the centre
  // for the exercise rope, the bench sockets and the heel block.
  cover(b,[0,0,.242],.984,.735,.148,navy,'anodized',.019)
  for(const s of sides){
    const x=s*.255
    cover(b,[x,0,.293],.506,.747,.052,m.gun,'rubber',.016)
    cover(b,[x,0,deck],.506,.7493,.031,gold,'anodized',.014)
    cover(b,[s*.328,0,deck+.004],.337,.706,.004,0x363638,'grip',.025)
    cover(b,[s*.076,-.117,deck+.004],.072,.21,.004,0x3a3938,'grip',.009)
    for(const t of sides){
      const y=t*.259
      b.disc([s*.104,y,deck+.0008],.012,.0027,m.iron,'metal',10)
      b.disc([s*.104,y,deck+.002],.0081,.002,m.black,'rubber',8)
      b.detail(()=>{
        for(const d of [.18,.478])screw(b,s*d,t*.323,deck+.004,.0041)
      })
    }
    b.detail(()=>{
      for(let i=1;i<=6;i++)for(let j=-13;j<=13;j++){
        if(i>=2&&i<=4&&j>=-8&&j<0)continue
        if(i<=2&&j>=7)continue
        if(i===4&&Math.abs(j)===10)continue
        recess(b,s*i*.0254,j*.0254,deck,.0049)
      }
    })
  }
}

// The cable comes up from the pulley between the platform arms,
// passes the two rollers and ends in a captive French clip.
function fairlead(b:Build){
  cover(b,[0,.247,deck+.003],.101,.186,.006,m.nickel,'metal',.012)
  cover(b,[0,.247,deck+.005],.047,.164,.006,m.black,'rubber',.004)
  for(const s of sides){
    const y=.247+s*.068
    cover(b,[0,y,deck+.039],.088,.031,.039,blue,'anodized',.007)
    b.rod([-.046,y,deck+.019],[.046,y,deck+.019],.013,m.silver,'machined',14)
    for(const t of sides)b.detail(()=>screw(b,.031*t,y,deck+.039,.0044))
    b.rod([s*.016,.188,deck+.021],[s*.016,.306,deck+.021],.0114,m.aluminum,'metal',12)
  }
  b.cable([[0,.273,deck],[0,.261,.366],[-.012,.22,.38],[-.017,.185,.378]],.0057,0xd6d2bf,'braid',9,6)
  b.rod([-.017,.199,.378],[-.017,.176,.378],.0095,m.tungsten,'metal')
  b.cable([[-.017,.177,.378],[-.031,.173,.376],[-.032,.147,.359],
    [-.063,.081,.336],[-.046,.069,.336],[-.019,.077,.336],[-.011,.104,.345],
    [-.005,.165,.372],[-.017,.177,.378]],.0042,m.silver,'metal',20)
  b.rod([-.011,.111,.348],[-.007,.146,.365],.0068,0xcda64e,'metal',8)
}

// The belt pulley lives between the two platform arms. The fairlead at
// the edge of the platform feeds its cable through the narrow throat.
function pulley(b:Build){
  b.at([0,.294,.327],()=>{
    cover(b,[0,0,.003],.419,.379,.11,navy,'anodized',.021)
    cover(b,[0,-.04,.011],.392,.268,.01,blue,'anodized',.013)
    cover(b,[0,-.134,.022],.291,.027,.013,m.aluminum,'metal',.005)
    b.box([0,-.134,.023],[.054,.02,.004],m.black,'rubber')
    b.detail(()=>{
      for(const t of sides)for(const y of [-.147,-.024,.039])screw(b,t*.176,y,.011,.0046)
    })
  },[.452,0,0])
  for(const s of sides){
    b.rod([s*.181,.533,.484],[s*.317,.533,.484],.061,m.iron,'metal',16)
    beam(b,[s*.204,.534,.484],[s*.204,.312,.529],.047,.056)
    b.cable([[s*.242,.565,.433],[s*.237,.443,.397],[s*.232,.306,.385],[s*.216,.186,.31],[s*.155,.184,.279]],.0046,black,'rubber',10)
  }
}

// A paired piston assembly above the load carriage. The piston rods run
// through the slotted cheeks, between the blue beams, into the sliders.
function cylinders(b:Build){
  cover(b,[0,.577,.37],.933,.457,.238,navy,'anodized',.032)
  cover(b,[0,.735,.504],.476,.096,.143,m.aluminum,'metal',.012)
  for(const s of sides){
    const x=.351*s,y=.533,z=.484
    // Flywheel, flanges and the pivot bearing, seen from the side hatches.
    b.at([x,y,z],()=>{
      b.disc([0,0,0],.151,.167,black,'metal',24)
      for(const side of sides)b.disc([0,0,side*.079],.158,.021,navy,'anodized',24)
      b.disc([0,0,.095],.129,.016,m.aluminum,'machined',22)
      b.disc([0,0,.108],.103,.018,blue,'anodized',22)
      b.disc([0,0,.144],.063,.108,m.iron,'metal',16)
      b.detail(()=>{
        for(let j=0;j<6;j++)screw(b,Math.sin(j*Math.PI/3)*.084,Math.cos(j*Math.PI/3)*.084,.117,.005)
      })
    },[0,s*Math.PI/2,0])
    // Long posts behind the cylinder sleeves join the crosshead.
    cover(b,[.207*s,.739,.931],.055,.069,.441,m.aluminum,'metal',.004)
    const axis=piston*s
    const pistonY=.441
    b.disc([axis,pistonY,.758],.013,.103,m.silver,'machined',12)
    b.disc([axis,pistonY,.794],.023,.038,m.nickel,'machined',14)
    b.disc([axis,pistonY,.879],.065,.154,0xbec2be,'machined',22)
    for(const end of [.814,.94])b.disc([axis,pistonY,end],.071,.026,m.iron,'metal',20)
    b.disc([axis,pistonY,.958],.056,.011,m.aluminum,'metal',18)
    b.disc([axis,pistonY,.967],.024,.013,navy,'anodized',14)
    b.disc([axis,pistonY,.976],.012,.01,m.nickel,'metal',6)
    cover(b,[axis,.617,.922],.154,.23,.056,m.tungsten,'metal',.012)
    cover(b,[axis,.613,.929],.144,.198,.008,0x343639,'metal',.011)
    b.decal([axis,.678,.9295],.126,.026,label('ARED   '+(s<0?'A':'B'),'#195783','#e8eef2',187,38))
    b.detail(()=>{
      for(const t of sides){
        screw(b,axis+.04*t,pistonY,.9635,.0044)
        screw(b,axis+t*.056,.537,.929,.0043)
      }
      cover(b,[axis,.596,.9302],.074,.074,.0013,m.tape,'paint',.003)
      write(b,[axis,.614,.9307],.0071,'CYLINDER',m.iron,{lift:.00016})
      for(let i=0;i<5;i++)b.box([axis-.006+i%2*.007,.603-i*.008,.9306],[i%2?.052:.039,.0024,.0004],m.nickel,'paint')
    })
  }
}

// The two decals read against one slider, with a four-to-one ratio
// between the bar and the exercise rope. Both are in pounds.
function scales(b:Build){
  const dark=0x30343a,h=.297
  b.box([0,.038,.002],[.048,h,.006],m.black,'metal')
  b.box([0,.038,.005],[.022,h-.005,.003],m.nickel,'metal')
  cover(b,[0,.0367,.014],.043,.033,.008,m.tungsten,'metal',.003)
  b.quad([-.021,.0347,.0143],[.021,.0347,.0143],[.021,.0387,.0143],[-.021,.0387,.0143],0xf2b048)
  for(const s of sides){
    const x=.061*s
    b.box([x,.038,.0007],[.067,h,.0018],0xf0ebd4,'paint')
    b.detail(()=>{
      write(b,[x,-.1,.0021],.009,s<0?'BAR':'CABLE',dark,{lift:.00016})
      for(let i=0;i<=30;i++){
        const y=-.083+i*.00855
        const w=i%5?.008:.016
        const left=x-.029*s+(s<0?-w:0)
        b.quad([left,y-.00071,.002],[left+w,y-.00071,.002],[left+w,y+.00071,.002],[left,y+.00071,.002],dark)
        if(i%5===0)write(b,[x+s*.007,y,.002],.0072,String(i*(s<0?20:5)),dark,{weight:.17,lift:.00016})
      }
    })
  }
}

function crank(b:Build){
  // The silver bearing and both cranks face the platform. The green
  // grip is offset on the blue lever, beside the fixed trigger guard.
  b.at([0,-.239,-.039],()=>{
    b.disc([0,0,.007],.061,.017,m.silver,'machined',24)
    b.disc([0,0,.024],.037,.028,m.nickel,'machined',18)
    for(let i=0;i<6;i++)b.detail(()=>screw(b,.049*Math.cos(i*Math.PI/3),.049*Math.sin(i*Math.PI/3),.015,.0047))
    cover(b,[.042,0,.065],.142,.045,.029,blue,'anodized',.011)
    b.disc([0,0,.066],.024,.019,navy,'metal',14)
    b.disc([0,0,.077],.012,.008,m.silver,'metal',6)
    b.disc([.09,0,.062],.023,.056,navy,'anodized',14)
    b.disc([.09,0,.092],.033,.008,0x33845d,'metal',18)
    b.disc([.09,0,.155],.016,.129,0x2f895f,'anodized',16)
    b.disc([.09,0,.219],.014,.004,m.nickel,'machined',14)
    b.disc([.09,0,.222],.006,.003,m.gun,'metal',6)
  },[Math.PI/2,0,0])
  // Machined trigger handle over the half-round nose.
  cover(b,[.04,-.172,.023],.052,.074,.024,gold,'anodized',.006)
  cover(b,[.04,-.18,.105],.033,.042,.099,gold,'anodized',.009)
  cover(b,[.04,-.25,.119],.031,.175,.039,gold,'anodized',.014)
  cover(b,[.04,-.315,.096],.032,.035,.142,gold,'anodized',.008)
  for(let i=0;i<4;i++)b.rod([.023,-.218-i*.021,.079],[.057,-.218-i*.021,.079],.012,black,'grip',10)
  cover(b,[.04,-.257,.082],.034,.093,.016,black,'grip',.005)
  cover(b,[.04,-.306,-.014],.027,.046,.058,navy,'anodized',.004)
}

function adjuster(b:Build){
  b.at([0,.417,.68],()=>{
    cover(b,[0,0,-.036],.449,.425,.072,navy,'anodized',.017)
    cover(b,[0,.012,0],.229,.408,.041,blue,'anodized',.008)
    cover(b,[0,-.192,.018],.507,.094,.138,blue,'anodized',.014)
    for(const s of sides){
      cover(b,[s*.232,.019,.01],.046,.412,.115,navy,'anodized',.009)
      cover(b,[s*piston,.03,-.032],.067,.349,.014,black,'metal',.009)
      b.rod([s*piston,-.112,-.012],[s*piston,.189,-.012],.012,m.silver,'machined',12)
      cover(b,[s*piston,.0367,.017],.063,.049,.051,m.aluminum,'metal',.006)
      b.disc([s*piston,.0367,.02],.016,.014,m.iron,'metal',10)
      b.detail(()=>{
        for(let i=-3;i<4;i++)screw(b,s*.232,i*.049+.011,.01,.0045)
        for(const x of [.108,.18,.237])screw(b,s*x,-.212,.018,.0051)
      })
    }
    scales(b)
    crank(b)
  },[.526,0,0])
}

// Dog-leg box sections connect the bearing forks to the two lifting
// arms. Cylinders underneath the arms follow the links to the stops.
function beam(b:Build,from:XYZ,to:XYZ,w:number,h:number){
  const direction=V(to).sub(V(from)),length=direction.length()
  b.face(from,direction.normalize(),Z,()=>cover(b,[0,0,length],w,h,length,black,'metal',.005))
}

function mainArm(b:Build,s:number){
  const x=arm*s
  const root:XYZ=[.523*s,.533,.484]
  cover(b,[s*.516,.543,.44],.094,.196,.113,m.aluminum,'metal',.014)
  cover(b,[s*.516,.524,.539],.081,.168,.14,black,'metal',.018)
  beam(b,root,[.515*s,.357,.456],.074,.088)
  beam(b,[.515*s,.38,.458],[x,.179,.463],.071,.086)
  beam(b,[x,.196,.463],[x,-.404,.514],.073,.087)
  b.rod([s*.553,.533,.484],[s*.566,.533,.484],.047,navy,'metal',16)
  b.rod([s*.564,.533,.484],[s*.576,.533,.484],.022,m.nickel,'machined',12)
  b.rod([s*.574,.533,.484],[s*.58,.533,.484],.012,m.iron,'metal',6)
  // Damper, short polished rod and the cable at the clevis.
  const u=s*.639
  b.rod([u,.135,.458],[u,-.138,.481],.021,m.gun,'metal',12)
  b.rod([u,-.13,.48],[u,-.303,.495],.008,m.silver,'machined',10)
  b.rod([u,-.106,.479],[u,-.139,.481],.0224,m.nickel,'metal',12)
  for(const y of [-.31,.117]){
    const z=.468-.085*y
    b.rod([x,y,z],[u+s*.014,y,z],.018,m.tungsten,'metal')
    b.rod([u+s*.013,y,z],[u+s*.021,y,z],.009,m.silver,'metal',6)
  }
  b.cable([[u,.136,.458],[u,.219,.437],[s*.612,.295,.411],[s*.58,.427,.377],
    [s*.573,.579,.372],[s*.527,.633,.367],[s*.457,.63,.358]],.006,black,'rubber',15)
  b.rod([s*.556,.475,.377],[s*.597,.475,.377],.013,m.aluminum,'metal',8)
  b.box([x,.144,.506],[.052,.067,.009],m.iron,'metal')
  for(const i of [-1,0,1])b.box([x,.144+i*.017,.511],[.036,.015,.0018],i===-1?0x389058:i?0xeabc49:0x131919,'polymer')
  b.detail(()=>{
    for(const y of [.36,.399,.446])screw(b,.519*s,y,.501-.12*(y-.355),.0046)
  })
}

// The lift bar tracks are folded back over the arms and secured
// together by hook-and-loop straps, as in the stowed flight assembly.
function slide(b:Build,s:number){
  cover(b,[0,.309,.031],.082,.666,.062,blue,'anodized',.008)
  cover(b,[0,.309,.032],.067,.614,.008,m.iron,'metal',.004)
  for(const k of sides){
    const x=k*.021
    cover(b,[x,.309,.036],.021,.605,.007,m.silver,'metal',.0032)
    b.detail(()=>{for(let i=0;i<13;i++)recess(b,x,.018+.048*i,.036,.0036)})
  }
  for(const y of [.159,.459]){
    cover(b,[0,y,.034],.017,.284,.006,blue,'anodized',.008)
    cover(b,[0,y,.035],.011,.273,.003,0x1698ca,'anodized',.005)
  }
  cover(b,[0,.628,.044],.09,.044,.082,blue,'anodized',.006)
  b.disc([0,.628,.047],.011,.009,m.aluminum,'machined',10)
  b.disc([0,.628,.053],.007,.006,m.gun,'metal',6)
  cover(b,[0,-.006,.041],.092,.079,.138,navy,'anodized',.009)
  b.rod([-.052,-.004,-.036],[.052,-.004,-.036],.036,black,'metal',14)
  b.rod([s*.052,-.004,-.036],[s*.063,-.004,-.036],.023,blue,'anodized',12)
  b.rod([s*.063,-.004,-.036],[s*.068,-.004,-.036],.012,m.silver,'metal',6)
  // The runner straddles both wear strips. The open handle sits
  // behind the adjustment knob on the outboard side.
  cover(b,[0,.18,.079],.104,.149,.045,gold,'anodized',.008)
  for(const k of sides){
    cover(b,[k*.046,.18,.061],.014,.149,.105,gold,'anodized',.004)
    cover(b,[s*.073,.18+k*.059,.061],.053,.024,.042,gold,'anodized',.005)
  }
  cover(b,[s*.093,.18,.063],.019,.134,.041,gold,'anodized',.005)
  b.rod([s*.093,.132,.043],[s*.093,.228,.043],.014,black,'grip',10)
  b.disc([s*.017,.216,.086],.019,.017,m.iron,'metal',12)
  b.disc([s*.017,.216,.102],.014,.029,m.tape,'polymer',16)
  b.disc([s*.017,.216,.118],.005,.004,m.nickel,'metal',6)
  b.detail(()=>{
    for(const k of sides)for(const t of sides)screw(b,t*.036,.18+k*.06,.079,.004)
  })
}

// One continuous lathed profile. Shared rims on the grip and the marks
// lock their common vertices through simplification. A separate shaft
// under a thin sleeve could break through it at a distance.
function lift(b:Build){
  const band=0x686762,wrap=0xbfbdb5
  const profile:[number,number,number][]=[
    [0,.015,m.silver],[.15,.015,band],[.158,.015,m.silver],
    [.181,.015,wrap],[.184,.0168,wrap],[.245,.0168,band],[.251,.0168,wrap],
    [.396,.0168,wrap],[.399,.015,m.silver],[.41,.015,band],[.418,.015,m.silver],
    [.478,.015,m.nickel],[.481,.02,m.nickel],[.495,.02,gold],[.498,.024,gold],[.549,.024,gold],
  ]
  for(const s of sides){
    const uv:number[]=[]
    const rings=profile.map(([x,r])=>Array.from({length:16},(_,i):XYZ=>{
      const a=TAU*i/16
      uv.push(.1,.5+x*s)
      return [x*s,r*Math.cos(a),r*Math.sin(a)*s]
    }))
    b.loft(rings,i=>profile[i][2],color=>color===wrap?'grip':color===gold?'anodized':color===band?'metal':'machined',uv)
  }
}

function strap(b:Build,s:number){
  // Wrap the arm, the oil damper and the upper track in one band.
  const x=s*.594,y=-.041
  const ring=(v:number)=>{
    const t=.686+.179*v,u=.438-.085*v
    return [[.547,t-.01],[.554,t],[.631,t],[.637,t-.01],
      [.664,.483],[.664,.461],[.646,.446],[.62,u],[.554,u],[.549,u+.013]]
      .map(([k,h]):XYZ=>[s*k,y+v,h])
  }
  const a=ring(-.019),d=ring(.019)
  b.strip(a,d,0x2f2e31,'soft')
  b.strip(d,a,0x2f2e31,'soft')
  b.at([x,y,.686],()=>{
    cover(b,[0,0,.005],.09,.037,.006,0x39383c,'soft',.008)
    b.box([-s*.036,0,.006],[.018,.035,.004],0x48484d,'soft')
    b.detail(()=>{
      for(const t of sides)b.box([s*.009,.014*t,.0056],[.067,.0012,.0009],m.tungsten,'soft')
    })
  },[.177,0,0])
}

function illumination(b:Build){
  // The shoe is on the fixed rail, clear of the vibration isolators.
  b.box([-.631,-.825,.214],[.074,.094,.16],m.iron,'metal')
  b.rod([-.631,-.825,.262],[-.663,-.719,.616],.019,m.aluminum,'machined',14)
  b.rod([-.65,-.764,.465],[-.654,-.749,.514],.024,navy,'anodized',14)
  b.rod([-.675,-.759,.493],[-.698,-.759,.493],.011,m.nickel,'metal',8)
  cover(b,[-.663,-.719,.636],.055,.083,.047,m.iron,'metal',.007)
  workLight(b,{anchor:[-.663,-.719,.636],head:[-.423,-.659,.814],
    target:[.023,.062,.341],roll:.186,power:2,white:[1,.949,.887]})
}

function accessories(b:Build,r:Random){
  cover(b,[0,-.717,.134],.331,.055,.052,m.iron,'metal',.006)
  b.decal([0,-.717,.1345],.308,.044,label('A R E D','#1a3e5d','#f0efe6',223,32))
  cover(b,[.814,-.624,.163],.07,.088,.016,m.tungsten,'metal',.008)
  b.rod([.814,-.624,.157],[.765,-.624,.468],.018,m.aluminum)
  laptop(b,[.719,-.591,.566],[.189,-.511,-.107],{pin:[.765,-.624,.468]},2,.805,-.818)
  coiled(b,r,[-.764,-.441,.175],.08,0xd7d7c8,5)
  terminal(b,[-.751,-.795,.138],.019)
  b.cable([[-.751,-.795,.192],[-.794,-.711,.226],[-.763,-.605,.239],[-.723,-.494,.187]],.007,0x373b3c,'rubber',12)
}

export function resistance(b:Build,r:Random,w:number,h:number){
  b.fitting('ARED',[0,0,0],w,h,()=>{
    overhead(b,r,w,h)
    b.at([0,middle,0],()=>{
      platform(b)
      fairlead(b)
    })
    pulley(b)
    cylinders(b)
    adjuster(b)
    for(const s of sides)mainArm(b,s)
    b.at([0,-.386,.585],()=>{
      for(const s of sides)b.at([s*arm,0,0],()=>slide(b,s))
      b.at([0,.18,.052],()=>lift(b))
    },[.177,0,0])
    for(const s of sides)strap(b,s)
    accessories(b,r)
    illumination(b)
  })
}
