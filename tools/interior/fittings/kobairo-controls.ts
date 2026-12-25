import type {Motion} from '../../../src/station/mechanisms'
import {Build,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {inscription,legend,stock} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {pad} from './restraints'
import {port,toggle} from './ports'

const pair=[-1,1],shell=0xd7d5cd,plate=0xdeddd6,ink=0x2e3033
const alu=0xbcbdb7,bronze=0xb6996a,black=0x151618
const drive='Kobairo exchange'

// Backplate, conductive tape, side flanges and captive screw rows.
function panel(b:Build,top:number,base:number,z:number,tint=shell){
  const y=(top+base)/2,h=top-base
  cover(b,[0,y,z-.006],.46,h-.001,.092,m.nickel,'metal',.004)
  cover(b,[0,y,z],.456,h-.004,.022,tint,'paint',.006)
  const n=Math.round(h/.059)
  b.detail(()=>{
    for(const s of pair){
      for(let j=0;j<n;j++)screw(b,.216*s,base+(j+.5)*h/n,z,.00436)
      for(let j=-4;j<=4;j++)screw(b,.048*j,y+(h/2-.009)*s,z,.00334)
      b.box([s*.227,y,z],[.005,h-.005,.0023],m.aluminum,'metal')
    }
  })
}

function keeper(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.0039],.051,.031,.005,m.nickel,'metal',.003)
    b.box([0,0,.004],[.044,.023,.002],0x4e4740,'metal')
    for(const s of pair){
      b.disc([s*.016,0,.0064],.0057,.006,m.aluminum,'metal',8)
      b.rod([s*.016,0,.008],[s*.016,-.005,.017],.0031,m.silver,'machined',8)
    }
    b.rod([-.016,-.005,.017],[.016,-.005,.017],.0034,m.silver,'machined',10)
  })
}

function blank(b:Build,p:XYZ,w:number,h:number){
  b.at(p,()=>{
    cover(b,[0,0,.004],w,h,.005,0x645d53,'metal',.008)
    studs(b,[0,0,.004],w-.019,h-.022,false,.0036)
    b.detail(()=>{
      for(const s of pair){
        screw(b,.014*s,0,.004,.003)
        screw(b,s*(w*.5-.009),0,.004,.0034)
      }
    })
  })
}

function coolant(b:Build){
  panel(b,.888,.765,.013)
  blank(b,[.057,.825,.013],.237,.089)
  pad(b,[-.137,.83,.013],.089,.027)
  panel(b,.765,.535,.019)
  cover(b,[0,.65,.032],.411,.207,.019,plate,'paint')
  studs(b,[0,.65,.032],.388,.184,false)
  for(const s of pair){
    b.at([s*.117,.674,.032],()=>{
      const radius=.048
      annulus(b,[0,0,.007],radius,.032,.008,alu,'machined',36)
      ringBolts(b,[0,0,.007],.043,6,.00375,0)
      turned(b,[0,0,0],[[.038,.003],[.038,.012],[.0369,.0137],[.036,.016],
        [.036,.033],[.034,.035],[.031,.0355],[.03,.0335]],m.silver,'machined',44)
      b.disc([0,0,.0326],.031,.005,alu,'machined',44)
      b.detail(()=>annulus(b,[0,0,.016],.0367,.0351,.0016,m.tungsten,'metal',36))
    })
    keeper(b,[s*.086,.576,.032])
  }
  pad(b,[0,.721,.032],.092,.023)
  inscription(b,[0,.63,.0326],.143,.042,['*Water Pump','*Package','P/N 221-0681'],0xf3f3ec,.00081)
  stock(b,[0,.669,.0326],.038,9)
  panel(b,.535,.411,.017)
  port(b,[-.149,.45,.017],.015,'signal')
  legend(b,[-.149,.477,.0176],.04,.012,'J306','foil')
  cover(b,[-.068,.461,.019],.078,.047,.003,alu,'metal')
  legend(b,[-.068,.471,.0196],.072,.015,'GHF CONTROL','foil')
  stock(b,[-.069,.453,.0196],.061,21)
  pad(b,[.197,.466,.017],.022,.029)
}

function manual(b:Build){
  inscription(b,[-.141,.054,.0006],.057,.023,['*GHF MP/SCAM','*POWER'],shell)
  inscription(b,[-.181,.004,.0006],.018,.051,['ON','','','OFF'],shell)
  cover(b,[-.141,-.004,.003],.051,.071,.004,ink,'rubber',.006)
  toggle(b,[-.141,-.007,.003],.0085,true,false)
  led(b,-.141,.023,.003,true,0x4eb779,.0041)
  for(const s of pair){
    grab(b,[-.141+.018*s,-.006,.003],.052,.04,.0031,bronze,true)
    b.rod([-.159,-.006+.026*s,.04],[-.123,-.006+.026*s,.04],.0032,alu,'metal',8)
  }
  inscription(b,[-.062,.056,.0006],.086,.024,['MANUAL','ENABLE / DISABLE'],shell)
  inscription(b,[-.062,-.005,.00072],.105,.077,
    ['*Both lights indicate','*manual mode enabled','','','','',''],shell,.0011)
  for(const [i,x] of [-.08,-.044,.012].entries()){
    const z=i===2?0:.001
    cover(b,[x,-.011,z+.0022],.029,.041,.0027,black,'paint',.004)
    led(b,x,-.003,z+.0022,i<2,0x6eba74,.005)
    legend(b,[x,-.022,z+.0028],.024,.012,['MODE','PWR','ERR'][i])
  }
  inscription(b,[.112,0,.00071],.145,.082,
    ['*NOTICE','','CPU error indicator','GHF power interrupt','','*RESET     CW 60°','CONTACT GROUND'],shell,.00182)
}

const commands=[['*CLAMP OPEN','ARM UP'],['*RETURN','OLD CARTRIDGE'],['*RETRIEVE','NEW CARTRIDGE'],['*ARM DOWN','CLAMP CLOSED']]
const stops=[0,.188,.276,.452,1]

// The array of lamps is wired to the mechanism playhead. The amber
// lens shows a stroke in progress. Green marks a completed stage.
// A single input cycles the whole cold transfer in either direction.
function sequencer(b:Build){
  const lamps:NonNullable<Motion['indicators']>=[]
  const center=(i:number)=>.057*(i-1.5)
  const unit={pivot:[0,0,0] as XYZ,axis:[0,0,1] as XYZ,angle:0,shift:[0,0,0] as XYZ,
    drive,seconds:6.6,labels:['Load furnace','Unload furnace'] as [string,string]}
  for(let i=0;i<4;i++){
    const x=center(i)
    lamps.push({at:[x-.009,.011,.0075],from:stops[i]+.001,to:stops[i+1]-.001},
      {at:[x+.009,.011,.0075],from:stops[i+1],to:1})
  }
  b.part({...unit,name:'Kobairo sequencer',travel:[],indicators:lamps},d=>{
    cover(d,[0,.005,.0037],.228,.086,.003,ink,'paint',.004)
    cover(d,[0,.005,.0047],.2263,.0843,.002,shell,'paint',.003)
    for(let i=0;i<4;i++){
      const x=center(i)
      cover(d,[x,-.004,.0056],.044,.056,.0012,m.iron,'paint',.003)
      cover(d,[x,-.004,.0064],.04256,.05463,.0013,plate,'paint',.002)
      inscription(d,[x,.034,.00523],.049,.017,commands[i],0xefeee8)
      inscription(d,[x,.021,.007],.036,.007,['COMPLETE'],plate)
      inscription(d,[x,.0006,.007],.038,.007,['OPERATION'],plate)
      for(const s of pair)led(d,x+s*.009,.011,.0064,true,s>0?0x50cc77:0xffb339,.004)
      annulus(d,[x,-.014,.013],.0115,.0087,.0072,ink,'metal',14)
      d.disc([x,-.014,.007],.009,.001,black,'rubber',14)
    }
    for(let i=0;i<5;i++)grab(d,[.056*(i-2),-.011,.005],.04,.043,.0038,bronze,true)
  })
  for(let i=0;i<4;i++){
    const start=stops[i],end=stops[i+1],x=center(i)
    b.part({...unit,name:'Kobairo key '+i,travel:[
      {start,end:start+.02,delta:[0,0,-.004]},
      {start:end-.02,end,delta:[0,0,.004]},
    ]},d=>{
      d.disc([x,-.014,.017],.0076,.0091,black,'rubber',16)
      d.disc([x,-.014,.0214],.0072,.0017,m.gun,'rubber',16)
    })
  }
}

function controls(b:Build){
  panel(b,.411,.018,.021)
  b.at([0,.318,.021],()=>manual(b))
  inscription(b,[.04,.251,.0216],.121,.025,['SCAM DRIVE','CARTRIDGE HANDLING'],shell)
  b.at([.064,.181,.021],()=>sequencer(b))
  for(let i=0;i<2;i++){
    const x=-.152+i*.056
    const lid=i?'Kobairo chamber':'Kobairo magazine'
    const caption=i?'CHAMBER':'MAGAZINE'
    b.part({name:lid+' button',drive:lid,pivot:[x,.167,.021],axis:[0,0,1],angle:0,shift:[0,0,0],
      travel:[],seconds:1,labels:['Open '+caption.toLowerCase(),'Close '+caption.toLowerCase()],
      indicators:[{at:[x,.192,.0267],from:.98,to:1}]},d=>{
      cover(d,[x,.177,.0235],.043,.065,.0019,ink,'paint',.004)
      cover(d,[x,.177,.0243],.0412,.0632,.0016,plate,'paint',.003)
      inscription(d,[x,.225,.02171],.05,.02,[caption,'DOOR'],shell)
      led(d,x,.192,.0243,true,0x58cd75,.004)
      d.disc([x,.167,.028],.01,.009,ink,'metal',14)
      d.disc([x,.167,.035],.008,.011,black,'rubber',14)
    })
    grab(b,[x-.028,.17,.021],.04,.043,.0038,bronze,true)
  }
  port(b,[-.127,.094,.021],.015,'blank')
  legend(b,[-.127,.12,.0216],.039,.012,'J124','foil')
  for(let j=0;j<7;j++){
    const x=-.192+.006*j
    b.box([x,.095,.022],[.005,.011,.003],m.iron,'metal')
    b.detail(()=>b.box([x,.093,.024],[.003,.004,.002],m.black,'rubber'))
  }
  inscription(b,[.041,.095,.0217],.253,.056,
    ['*NOTICE     CARTRIDGE HANDLING','1    MANUAL OPERATION      →     FOLLOW ARROWS',
      '2    DISCONNECT SAMPLE LEAD FOR TRANSFER','3    RECONNECT AFTER LOADING'],shell,.00192)
  stock(b,[.117,.045,.0216],.061,11)
  pad(b,[.192,.118,.021],.019,.048)
}

function vacuum(b:Build){
  panel(b,.018,-.215,.013)
  inscription(b,[0,-.038,.0136],.224,.043,['*Vacuum Evacuation Equipment','P/N 222-2192     S/N 001'],0xeceae4,.00084)
  stock(b,[.155,-.036,.0136],.059,24)
  pad(b,[-.136,-.113,.013],.039,.035)
  panel(b,-.215,-.408,.018)
  for(const s of pair){
    keeper(b,[s*.083,-.311,.018])
    for(let i=0;i<3;i++)screw(b,s*.057,-.254-.054*i,.018,.0035)
  }
  led(b,.152,-.351,.018,true,0x49bf65,.0038)
  legend(b,[.151,-.371,.0186],.091,.016,'RACK POWER')
  panel(b,-.408,-.704,.008)
  blank(b,[.076,-.571,.008],.233,.102)
  b.disc([-.144,-.524,.011],.018,.008,0x933627,'paint',20)
  b.disc([-.144,-.524,.016],.014,.006,m.tungsten,'rubber',16)
  legend(b,[-.144,-.489,.0087],.071,.016,'FIRE PORT','red')
  pad(b,[.096,-.463,.008],.095,.029)
}

export function kobairoControls(b:Build){
  b.box([0,.087,-.412],[.465,1.599,.695],m.tungsten,'metal')
  coolant(b)
  controls(b)
  vacuum(b)
}
