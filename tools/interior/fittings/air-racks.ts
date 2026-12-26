import {Path} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {cover,latch,metal as m,screw,vent} from './mechanical'
import {line,plumbing} from './lines'
import {port} from './ports'
import {hole,polygon,stamp} from './punch'
import {annulus,ringBolts,turned} from './rings'
import {printed,stud} from './node-panel'
import {arch,write} from './thread'

// The two life support racks on the aft wall of Tranquility. Each has one
// door on and one off. ISS030-E-236919 shows the oxygen generator behind
// its door, S133-E-008319 the carbon dioxide scrubber behind the other, and
// ISS026-E-025142 the slotted white doors.
const pair=[-1,1]
const hazard=0xe2ae24,purple=0x65508c,foam=0x3b3f42,sage=0x9db08a,slate=0x98a4b1

/** White door with a sunburst of slots, or a plain one. Local z = 0 is its face. */
export function rackDoor(b:Build,p:XYZ,w:number,h:number,burst?:XYZ,serial='AR1 D2'){
  b.at(p,()=>{
    const x=w/2,y=h/2,k=.014
    const skin=polygon([[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k],[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k]])
    if(burst){
      const [u,v,r]=burst
      hole(skin,u,v,r)
      stamp(b,skin,0,.02,0xdedcd2,'paint',26)
      b.disc([u,v,-.045],r,.004,0x1b1e21,'rubber',36)
      const grille=polygon(Array.from({length:52},(_,i)=>{const a=TAU*i/52;return [r*1.06*Math.cos(a),r*1.06*Math.sin(a)]}))
      for(const [from,to,n,wide] of [[.17,.44,14,.021],[.52,.93,28,.026]])for(let i=0;i<n;i++){
        const a=TAU*(i+.5)/n,c=Math.cos(a),s=Math.sin(a),q=new Path()
        const at=(d:number,e:number):[number,number]=>[r*(d*c-e*s),r*(d*s+e*c)]
        q.moveTo(...at(from,-wide));q.lineTo(...at(from,wide));q.lineTo(...at(to,wide));q.lineTo(...at(to,-wide));q.closePath()
        grille.holes.push(q)
      }
      b.at([u,v,.003],()=>stamp(b,grille,0,.004,0xd2d1c8,'paint'))
      b.at([u,v,.0004],()=>{
        // A bent caution label follows the rim of the grille.
        const band=(a:number,c:number,tint:Paint,z:number)=>{
          const ring=(q:number,flip:boolean)=>{const s=Array.from({length:9},(_,i):[number,number]=>{const t=a+(c-a)*i/8;return [q*Math.cos(t),q*Math.sin(t)]});return flip?s.reverse():s}
          stamp(b,polygon([...ring(r*1.44,false),...ring(r*1.15,true)]),z,0,tint,'paint')
        }
        b.detail(()=>{
          band(.95,2.19,hazard,0)
          for(let i=0;i<4;i++)for(const s of pair)band(Math.PI/2+s*(.47+.045*i),Math.PI/2+s*(.492+.045*i),printed,.0003)
          arch(b,.0004,r*1.355,.0118,'CAUTION',printed,{lift:.0001,finish:'paint'})
          arch(b,.0004,r*1.225,.0095,'KEEP VENT CLEAR',printed,{lift:.0001,finish:'paint'})
          ringBolts(b,[0,0,.0027],r*.995,14,.0042)
        })
      })
    }else stamp(b,skin,0,.02,0xdedcd2,'paint')
    // Piano hinge on one edge, quarter-turn latches along the other.
    b.box([-x-.004,0,-.006],[.012,h-.02,.014],m.nickel,'metal')
    b.detail(()=>{
      const n=Math.round(h/.05)
      for(let i=0;i<n;i++)b.rod([-x-.003,(i/n-.5)*(h-.03)+.002,.0015],[-x-.003,((i+.86)/n-.5)*(h-.03)+.002,.0015],.0048,i%2?m.aluminum:m.nickel,'metal',8)
      for(let i=0;i<=Math.round(w/.15);i++)for(const s of pair)stud(b,(i/Math.round(w/.15)-.5)*(w-.036),s*(y-.017),0,.005,i*2.1)
      write(b,[x-.075,y-.045,.0002],.0105,serial,printed,{lift:.0001,weight:.18})
    })
    for(const t of h>.6?[-.36,0,.36]:[-.3,.3])latch(b,x-.026,t*h,.0005,Math.PI*(.5+.06*Math.sin(t*20)),.013)
  })
}

/** Dark, framed cavity where a door has been taken off. */
function cavity(b:Build,w:number,h:number,deep:number){
  b.box([0,0,-deep-.005],[w,h,.01],0xa9aeae,'paint')
  for(const s of pair){
    b.box([s*(w/2+.004),0,-deep/2+.03],[.008,h+.016,deep+.06],0xb6bab9,'paint')
    b.box([0,s*(h/2+.004),-deep/2+.03],[w,.008,deep+.06],0xb6bab9,'paint')
    cover(b,[s*(w/2+.001),0,.07],.03,h+.03,.022,0xa7aaa8,'metal',.003)
    b.box([s*w*.33,0,-deep+.012],[.03,h,.024],m.tungsten,'metal')
  }
  b.detail(()=>{for(const s of pair)for(let i=0;i<22;i++)screw(b,s*(w/2+.001),(i-10.5)*h/22,.07,.0042)})
}

/** Captive bolts with knurled heads along the foot of a module. */
function bolts(b:Build,y:number,z:number,w:number,n:number){
  for(let i=0;i<n;i++){
    const x=(i/(n-1)-.5)*w
    turned(b,[x,y,z],[[.0155,0],[.0155,.013],[.012,.017],[.0075,.017],[.007,.012],[0,.012],[0,0]],m.nickel,'metal',18)
  }
}

function tank(b:Build,a:XYZ,c:XYZ,r:number,tint:Paint,finish:'polymer'|'metal'){
  b.rod(a,c,r,tint,finish,30)
  for(const p of [a,c])b.sphere(p,[r,r,r],tint,finish)
}

/** Oxygen generator with its door off: electrolysis below, plumbing above. */
export function oxygenBay(b:Build,w:number,h:number){
  const deep=.25
  b.fitting('Oxygen generator bay',[0,0,.07],w,h,()=>b.at([0,0,-.07],()=>{
    cavity(b,w,h,deep)
    // Round housing of the hydrogen dome, clamped to a cradle.
    b.at([-.01,-h/2+.205,0],()=>{
      turned(b,[0,0,0],[[.168,-.235],[.168,-.035],[.186,-.034],[.186,.002],[.18,.008],[.146,.008],[.142,-.012],[.085,-.012],[.08,.01],[.048,.014],[.044,.03],[0,.03],[0,-.235]],0xa1a4a2,'metal',56)
      ringBolts(b,[0,0,.0085],.164,20,.0062)
      for(let i=0;i<6;i++)b.at([0,0,0],()=>{
        cover(b,[.093,0,.004],.075,.024,.018,m.nickel,'metal',.004);b.detail(()=>screw(b,.12,0,.004,.0062))
      },[0,0,TAU*(i+.3)/6])
      b.box([0,0,.036],[.092,.021,.014],m.aluminum,'metal',.004)
      for(const s of pair){
        cover(b,[s*.205,-.02,.02],.045,.15,.09,m.tungsten,'metal',.006)
        b.detail(()=>{for(const t of pair)screw(b,s*.205,-.02+t*.056,.02,.006)})
      }
    })
    // Power supply in its green chassis, held by six captive bolts.
    b.at([0,-h/2+.51,.035],()=>{
      cover(b,[0,.012,0],w-.05,.2,.22,sage,'paint',.006)
      cover(b,[0,-.093,-.006],w-.02,.034,.05,0x8da07c,'paint',.004)
      bolts(b,-.093,-.006,w-.1,6)
      cover(b,[0,.105,-.004],w-.02,.018,.1,0x8da07c,'paint',.003)
      b.detail(()=>{
        for(let i=0;i<9;i++)screw(b,(i/8-.5)*(w-.08),.1,0,.004)
        for(let i=0;i<9;i++)screw(b,(i/8-.5)*(w-.08),-.066,0,.004)
        b.box([-.19,.045,.0006],[.075,.08,.0012],hazard)
        stamp(b,polygon([[-.19,.077],[-.216,.033],[-.164,.033]]),.0015,.0003,printed,'paint')
        write(b,[-.19,.02,.0013],.0095,'ESD',printed,{lift:.0002,weight:.2})
        b.box([.03,.058,.0006],[.17,.034,.0012],0xeceae0)
        write(b,[.03,.065,.0013],.0098,'POWER SUPPLY MODULE',printed,{lift:.0002})
        write(b,[.03,.05,.0013],.0075,'OGA  28 VDC  S/N 0003',printed,{lift:.0002})
        b.box([.19,-.03,.0006],[.085,.022,.0012],hazard);write(b,[.19,-.03,.0013],.0085,'LIFT 2 CREW',printed,{lift:.0002})
        for(const x of [-.05,.09])cover(b,[x,-.015,.007],.034,.04,.007,m.nickel,'metal',.003)
      })
    })
    // Controller box on its bracket.
    b.at([-.02,-h/2+.735,.005],()=>{
      cover(b,[-.02,.02,0],.3,.17,.17,slate,'paint',.006)
      cover(b,[0,-.078,-.012],w-.06,.036,.12,0x8a96a4,'metal',.004)
      bolts(b,-.078,-.012,w-.13,6)
      for(const [x,y] of [[-.13,.06],[-.05,.06],[.03,.06]])port(b,[x,y+.07,-.05],.014,'plug')
      b.detail(()=>{
        for(const s of pair)for(let i=0;i<5;i++)screw(b,-.02+(i/4-.5)*.27,.02+s*.072,0,.004)
        write(b,[-.02,.045,.0002],.0125,'PROCESS CONTROLLER',printed,{lift:.0001,weight:.18})
        write(b,[-.02,.022,.0002],.0085,'OXYGEN GENERATION ASSEMBLY',printed,{lift:.0001})
        b.box([.075,-.022,.0006],[.07,.028,.0012],hazard);write(b,[.075,-.022,.0013],.0085,'HOT',printed,{lift:.0002,weight:.2})
      })
      // Water pump beside it.
      turned(b,[.2,.03,-.02],[[.048,-.12],[.048,0],[.042,.012],[.022,.014],[.02,.035],[0,.035],[0,-.12]],m.aluminum,'metal',30)
      ringBolts(b,[.2,.03,.0125],.033,6,.0042)
    })
    // Feed water bottle and sensors above. The hoses sag as they left them.
    tank(b,[-.13,.23,-.11],[-.13,.42,-.11],.066,0xe3e2da,'polymer')
    for(const y of [.27,.38])b.at([-.13,y,-.11],()=>{b.at([0,0,0],()=>annulus(b,[0,0,.01],.0715,.0655,.02,m.nickel,'metal',34),[-Math.PI/2,0,0])})
    cover(b,[.16,.33,-.05],.18,.15,.13,0xb9bcb8,'metal',.005)
    cover(b,[.16,.335,-.043],.15,.105,.008,0xc9cbc5,'metal',.004)
    b.detail(()=>{
      for(const s of pair)for(const t of pair)screw(b,.16+s*.079,.33+t*.064,-.05,.0048)
      write(b,[.16,.352,-.0427],.0115,'H2 SENSOR ORU',printed,{lift:.0001,weight:.18})
      write(b,[.16,.33,-.0427],.0078,'REPLACE EVERY 201 DAYS',printed,{lift:.0001})
      b.box([.16,.3,-.0424],[.1,.018,.0012],hazard);write(b,[.16,.3,-.0417],.0078,'NO IGNITION SOURCE',printed,{lift:.0002})
    })
    for(let i=0;i<3;i++)port(b,[.105+.052*i,.44,-.06],.0155,i<2?'hose':'supply')
    for(let i=0;i<4;i++)cover(b,[-.2+.13*i,h/2-.035,-.06],.09,.05,.12,i%2?slate:0xb4b7b4,'metal',.004)
    const wrap=0xe6e3da,ties=[.12,.27,.42,.57,.72,.87]
    line(b,[[-.17,h/2-.05,-.02],[-.14,.47,.02],[.0,.3,.035],[.02,.17,.02],[-.05,.155,-.012]],.0205,{jacket:'fabric',color:wrap,ties,tie:0x34383b})
    line(b,[[-.05,h/2-.06,-.02],[.0,.48,.03],[.1,.22,.04],[.16,.135,.0],[.2,.13,-.02]],.018,{jacket:'fabric',color:wrap,ties:[.15,.33,.5,.68,.85],tie:0x34383b})
    line(b,[[-.235,h/2-.05,-.03],[-.245,.42,-.02],[-.235,.2,.01],[-.21,.13,.015],[-.15,.155,-.012]],.0125,{jacket:'braid',ties:[.4]})
    line(b,[[.235,h/2-.06,-.02],[.265,.3,.015],[.262,-.05,.03],[.268,-.33,.04],[.2,-.44,.05]],.0125,{jacket:'loom',ties:[.2,.42,.63,.83]})
    plumbing(b,[[.105,.44,-.014],[.105,.443,.004],[.105,.56,-.005],[-.02,.56,-.05],[-.02,.6,-.05]],.0065,m.silver)
    plumbing(b,[[-.272,h/2-.05,-.1],[-.272,.14,-.1],[-.27,.06,.02],[-.27,-.2,.02],[-.27,-.36,.02],[-.262,-.41,.02],[-.19,-.44,-.01]],.0065,m.silver)
    plumbing(b,[[.157,.44,-.014],[.157,.443,.004],[.157,.53,.0],[.22,.53,.0],[.22,.5,-.06]],.0052,0xc6a05a)
  }))
}

/** Carbon dioxide scrubber with its door off: insulated beds and blowers. */
export function scrubberBay(b:Build,w:number,h:number){
  const deep=.25
  b.fitting('Air scrubber bay',[0,0,.07],w,h,()=>b.at([0,0,-.07],()=>{
    cavity(b,w,h,deep)
    const y0=-h/2
    // Foam keeps the heated beds hot. Its seams are taped and laced.
    const beds:[number,number,number,number,string][]=[[-.142,y0+.19,.262,.34,'SORBENT BED 201'],[.142,y0+.19,.262,.34,'SORBENT BED 202'],
      [-.16,y0+.475,.225,.19,'DESICCANT 1'],[.135,y0+.475,.275,.19,'DESICCANT 3']]
    for(const [i,[x,y,u,v,name]] of beds.entries()){
      const z=.01+.018*(i%2)-.02*(i>>1)
      b.box([x,y,z-.1],[u,v,.2],foam,'soft',.022)
      b.box([x,y+v*.36,z-.098],[u+.005,.03,.2],0x4d5255,'soft',.005)
      b.box([x-u*.3,y,z-.098],[.028,v+.005,.2],0x4d5255,'soft',.005)
      b.detail(()=>{
        b.box([x+.01,y+v*.05,z+.0008],[.128,.044,.0016],0xeceae0,'soft')
        write(b,[x+.01,y+v*.05+.009,z+.0017],Math.min(.0112,.114/name.length*1.1),name,printed,{lift:.0002,weight:.18})
        write(b,[x+.01,y+v*.05-.0095,z+.0017],.0072,'P/N 2355'+(270+i*13)+'-1',printed,{lift:.0002})
        for(let k=0;k<4;k++)b.box([x+u*.42,y+(k-1.5)*v*.18,z+.0005],[.024,.009,.0018],0x6b7072,'soft')
      })
    }
    // Blower and precooler lie across the middle.
    const blower=(x:number,y:number,r:number,l:number,tint:Paint)=>{
      b.rod([x-l/2,y,-.09],[x+l/2,y,-.09],r,tint,'metal',36)
      for(const s of [-.5,-.16,.2,.5])b.rod([x+s*l-.007,y,-.09],[x+s*l+.007,y,-.09],r+.006,m.nickel,'metal',36)
      b.detail(()=>{for(let k=0;k<7;k++)b.box([x+.02*l+(k-3)*.013,y+r*.55,-.09+r*.84],[.006,.012,.006],m.iron,'metal')})
    }
    blower(-.155,.03,.083,.19,0xb3b5b1);blower(.13,.045,.096,.23,0x34373a)
    b.box([.13,.045,.0095],[.12,.052,.0085],0xe9e6dc,'soft');b.detail(()=>{write(b,[.13,.053,.0138],.0115,'BLOWER',printed,{lift:.0002,weight:.18});b.box([.13,.034,.0138],[.11,.012,.0006],hazard);write(b,[.13,.034,.0142],.0072,'ROTATING PARTS',printed,{lift:.0002})})
    // Six selector valves switch the beds. Their clamps are anodized purple.
    const valve=(x:number,y:number,z:number,up:boolean,id:string)=>b.at([x,y,z],()=>{
      const p=(t:number):XYZ=>up?[0,t,0]:[t,0,0]
      b.rod(p(-.062),p(.062),.0235,m.aluminum,'metal',24)
      for(const s of pair){b.rod(p(s*.034-.011),p(s*.034+.011),.0315,purple,'metal',28);b.rod(p(s*.058-.004),p(s*.058+.004),.029,m.silver,'metal',24)}
      cover(b,[0,0,.057],.05,.046,.046,0xc4c6c0,'metal',.004)
      b.detail(()=>{
        for(const s of pair){b.box(up?[0,s*.034,.033]:[s*.034,0,.033],up?[.018,.012,.014]:[.012,.018,.014],0x7c68a3,'metal',.002);screw(b,s*.018,.016,.057,.003)}
        write(b,[0,-.003,.0572],.0085,id,printed,{lift:.0001,weight:.18})
      })
      port(b,[0,-.034,.02],.0085,'plug')
    })
    const row=.21
    valve(-.2,row,-.03,false,'V101');valve(-.02,row-.012,-.02,false,'V103');valve(.175,row+.004,-.03,false,'V105')
    valve(-.205,.42,-.02,true,'V102');valve(.06,.5,-.02,true,'V104');valve(.215,.4,-.03,true,'V106')
    // Black foam sleeves over the air ducts, taped at every joint.
    const sleeve=(path:XYZ[],r:number,ties:number[])=>{
      line(b,path,r,{jacket:'fabric',color:foam,ties,tie:0x85898a})
    }
    sleeve([[-.205,h/2,-.05],[-.205,.55,-.03],[-.205,.485,-.02]],.034,[.35])
    sleeve([[-.205,.355,-.02],[-.2,.28,-.03],[-.13,.262,-.03],[-.09,.215,-.022]],.031,[.3,.75])
    sleeve([[.06,.435,-.02],[.055,.33,-.03],[.045,.24,-.025],[.04,.2,-.02]],.03,[.25,.6])
    sleeve([[.06,.565,-.02],[.07,h/2,-.03]],.032,[.5])
    sleeve([[.215,h/2,-.05],[.22,.55,-.04],[.215,.465,-.03]],.036,[.3])
    sleeve([[.215,.335,-.03],[.235,.26,-.03],[.24,.21,-.03]],.03,[.5])
    sleeve([[-.262,.21,-.04],[-.268,.12,-.06],[-.262,-.05,-.05],[-.23,-.14,-.03]],.026,[.2,.5,.8])
    sleeve([[.245,.0,-.02],[.262,-.09,.0],[.24,-.2,.012],[.2,-.27,.02]],.026,[.3,.7])
    // Thin process lines and the harness hang in front.
    plumbing(b,[[-.12,h/2,-.0],[-.12,.5,.0],[-.06,.5,.0],[-.06,.345,.0],[.12,.345,.0],[.12,h/2,.0]],.0065,0xcfc7ab)
    plumbing(b,[[-.27,h/2,.02],[-.27,.3,.02],[-.268,.245,.0],[-.262,.2,-.02]],.0052,0xcfc7ab)
    line(b,[[.0,h/2,.03],[-.01,.42,.04],[-.07,.31,.03],[-.088,.21,.02],[-.05,.158,.018],[-.021,.166,.02]],.0078,{jacket:'loom',ties:[.25,.5,.75]})
    line(b,[[.0,h/2,.04],[.02,.45,.045],[.09,.32,.035],[.104,.215,.02],[.14,.168,.012],[.174,.18,.01]],.0062,{jacket:'braid',ties:[.4,.7],tags:[[.55,'P102']]})
    cover(b,[-.06,.6,-.03],.09,.1,.09,0xb7bab6,'metal',.005);b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,-.06+s*.035,.6+t*.04,-.03,.004)})
    vent(b,[-.06,.6,-.03],.055,.06,true)
  }))
}

