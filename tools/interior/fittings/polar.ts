import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,led,metal as m,screw,studs} from './mechanical'
import {digits} from './digits'
import {port,toggle} from './ports'
import {legend,stock,warning} from './markings'
import {hole,polygon,sheet,stamp} from './punch'
import {rim,roundRect} from './shell'

const sides=[-1,1]
const center=.047
const hinge:XYZ=[.224,0,.044]

function badge(b:Build){
  // Small embroidered flight equipment patch with an ice field.
  b.at([.156,-.083,.049],()=>{
    const points=Array.from({length:24},(_,j)=>{
      const a=(j/12-.5)*Math.PI,r=.039-.006*Math.sin(3*a)
      return [Math.cos(a)*r,Math.sin(a)*r*1.17]
    })
    stamp(b,polygon(points),.002,.0029,0xd19736,'soft')
    stamp(b,polygon(points.map(([x,y])=>[x*.936,y*.937])),.00244,0,0x203851,'soft')
    const ice=polygon([[-.029,-.021],[-.013,.002],[-.006,-.003],[.007,.009],[.026,-.021]])
    stamp(b,ice,.00294,0,0x8badc5,'soft')
    stamp(b,polygon([[-.019,-.007],[-.013,.002],[-.006,-.003],[.007,.009],[.016,-.005],[.007,0],[.002,-.007]]),.0034,0,m.tape,'soft')
    for(const [x,y] of [[.016,.006],[-.009,.009],[.004,.021],[.007,.012]])
      b.disc([x,y,.0031],.0011,.001,m.ceramic,'soft',5)
    b.decal([0,-.019,.00343],.046,.012,tile('Cold stowage',105,30,g=>{
      g.fillStyle='#1a4978';g.fillRect(0,0,105,30);g.fillStyle='#dddfe2'
      g.textAlign='center';g.font='bold italic 24px Helvetica';g.fillText('POLAR',52,24)
    }))
  },[0,0,.009])
}

function hatch(b:Build){
  b.at([center,0,0],()=>{
    stamp(b,polygon(roundRect(.34,.269,.052,.047,9)),.047,.027,m.ceramic,'paint')
    b.at([0,0,.0217],()=>{
      rim(b,[0,0,.003],.329,.257,.047,.015,.007,m.seal,'rubber',4)
      b.box([0,0,.003],[.287,.217,.012],m.black,'rubber',.006)
      b.box([0,0,.009],[.266,.196,.008],m.gun,'rubber',.004)
      for(const s of sides)b.box([s*.12,0,.013],[.009,.101,.002],m.seal,'soft')
      for(const y of [-.039,.039])b.box([.12,y,.014],[.009,.041,.003],m.red,'rubber')
    },[0,Math.PI,0])
    for(const [x,y,t] of [[.044,.05,true],[-.043,-.051,false]] as const){
      b.box([x,y,.0485],t?[.024,.052,.0042]:[.052,.024,.0042],m.tape,'soft')
      for(const j of sides)b.box([x+(t?.01*j:0),y+(t?0:.01*j),.0507],
        t?[.001,.05,.00071]:[.05,.001,.00072],m.shell,'soft')
    }
  })
  badge(b)
  legend(b,[-.067,.102,.0475],.078,.012,'Polar')
  stock(b,[-.067,.086,.04751],.076,14)
  warning(b,[-.074,.036,.04752],.074,'cold')
  for(const y of [-.058,.058]){
    b.box([.219,y,.036],[.013,.027,.014],m.nickel,'metal')
    b.rod([hinge[0],y-.013,hinge[2]],[hinge[0],y+.013,hinge[2]],.0062,m.silver,'metal',10)
    for(const s of sides)screw(b,.215,y+s*.008,.043,.00323)
  }
}

// A folded, punched aluminium enclosure. The front and rear have
// cable openings. Narrow strips along the edges hold the catches.
function grille(b:Build,w:number,h:number,front=false){
  const wall=sheet(w,h,.001)
  const a=Math.floor((w-.007)/.016),c=Math.floor((h-.007)/.016)
  for(let i=0;i<a;i++)for(let j=0;j<c;j++){
    const x=(i+.5-a*.5)*.016,y=(j+.5-c*.5)*.016
    if(!front||Math.abs(y)>.016&&Math.hypot(Math.abs(x)-.036,Math.abs(y)-.043)>.021)
      hole(wall,x,y,.00583)
  }
  if(front)for(const s of sides)for(const t of sides)hole(wall,.036*s,.043*t,.0134)
  stamp(b,wall,0,.00156,0xb9b9b1,'metal',4)
}

function basket(b:Build){
  const w=.217,h=.16,d=.339
  for(const s of sides){
    b.at([0,0,s*d*.5],()=>grille(b,w,h,true),[0,s<0?Math.PI:0,0])
    b.at([0,s*h*.5,0],()=>grille(b,w,d),[-Math.PI*s*.5,0,0])
    b.at([s*w*.5,0,0],()=>grille(b,d,h),[0,s*Math.PI*.5,0])
    b.box([0,s*h*.5,0],[.01,.0021,d],m.aluminum,'metal')
    b.box([s*w*.5,0,0],[.0034,h,.013],m.aluminum,'metal')
    for(const n of sides){
      b.box([s*(w*.5-.003),n*h*.5,0],[.009,.0041,d],m.aluminum,'metal')
      b.box([s*w*.5,n*.025,d*.5-.022],[.004,.017,.035],m.tungsten,'metal')
      b.box([s*(w*.5-.013),n*(h*.5-.005),d*.5],[.026,.007,.004],m.nickel,'metal')
      screw(b,s*(w*.5-.017),n*(h*.5-.005),d*.5+.002,.0029)
    }
    b.box([s*.041,h*.5+.00056,0],[.009,.003,d],m.silver,'metal')
  }
  b.box([0,0,d*.5],[w,.019,.0037],m.aluminum,'metal')
  legend(b,[-.025,0,d*.5+.0024],.072,.012,'POLAR TRAY','foil')
  stock(b,[.048,0,d*.5+.00242],.05,22)
  // Stowed, sealed bundles are visible through the cutouts.
  for(const n of sides)for(let i=0;i<3;i++){
    const z=-.104+.1*i
    b.box([.049*n,-.008,z],[.093,.128,.096],i?0x938fa1:0xaaa9bc,'soft',.013)
    b.box([.049*n,.058,z],[.08,.007,.041],m.tape,'soft')
  }
  for(const i of sides)b.box([.059*i,.067,0],[.013,.003,d],m.tape,'soft')
}

function controls(b:Build){
  cover(b,[-.185,0,.011],.097,.298,.087,m.shell)
  led(b,-.183,.014,.011,true)
  toggle(b,[-.183,-.005,.012],.0071)
  port(b,[-.186,.058,.011],.0123,'blank')
  legend(b,[-.181,.138,.01143],.059,.011,'POWER   J1')
  cover(b,[-.185,-.082,.021],.088,.098,.014,m.tungsten,'metal')
  cover(b,[-.185,-.082,.024],.083,.094,.005,m.ceramic)
  legend(b,[-.185,-.045,.0244],.066,.009,'DISPLAY / KEYPAD')
  digits(b,[-.185,-.065,.024],.071,.029,'-80.0',0xadb529)
  led(b,-.215,-.116,.024,true)
  led(b,-.182,-.116,.024,false)
  for(const i of [-1,0,1]){
    b.box([-.185+i*.022,-.094,.027],[.02,.021,.008],m.black,'rubber')
    b.disc([-.185+i*.022,-.094,.032],.0081,.005,m.iron,'rubber',10)
  }
  b.detail(()=>{
    studs(b,[-.185,-.082,.024],.075,.088,false,.003)
    legend(b,[-.201,-.116,.0245],.014,.007,'ON')
    legend(b,[-.164,-.116,.0245],.022,.007,'ERR')
  })
}

// University of Alabama at Birmingham total internal envelope
// 166 x 225 x 346 mm. Clearance for the sliding basket is separate
// from the relief around the insulated plug.
export function polar(b:Build){
  const name='Polar'
  controls(b)
  b.at([center,0,0],()=>{
    rim(b,[0,0,.004],.369,.299,.022,.035,.042,m.shell,'paint',4)
    rim(b,[0,0,.005],.305,.246,.017,.04,.358,0xbdb095,'metal',4)
    b.box([0,0,-.353],[.294,.225,.009],m.iron,'metal')
    for(const s of sides){
      b.box([0,s*.086,-.173],[.224,.006,.347],m.deck,'metal')
      for(const t of sides)screw(b,s*.168,t*.135,.004,.005,true)
    }
    b.light([0,.036,-.103],.181)
  })
  for(const y of [-.058,.058])for(const s of sides){
    const yy=y+s*.018
    b.box([.225,yy,.023],[.012,.008,.041],m.nickel,'metal')
    b.rod([.224,yy-.004,.044],[.224,yy+.004,.044],.0065,m.tungsten,'metal',10)
  }
  b.part({name,pivot:hinge,axis:[0,1,0],angle:1.579,shift:[0,0,0],seconds:.944,
    labels:['Open freezer','Close freezer']},d=>hatch(d))
  b.at([center,0,-.174],()=>{
    b.part({name:'Polar basket',behind:name,pivot:[0,0,.17],axis:[0,1,0],angle:0,
      shift:[0,0,.273],seconds:1.17,labels:['Extend basket','Stow basket']},d=>basket(d))
  })
}
