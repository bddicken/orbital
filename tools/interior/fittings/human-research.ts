import {Build,TAU} from '../mesh'
import {cover,grab,led,metal as m,screw,vent} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {port,toggle} from './ports'
import {annulus,ringBolts,turned} from './rings'
import {hole,sheet,stamp} from './punch'
import {elbowArm,mountedLaptop,tetherLaptop} from './notebook'
import {line} from './lines'
import {rim} from './shell'
import {columbusBay,pair,bone,blue,alloy,clasp,bin,patchPanel,door} from './columbus-shell'

const left=-.23,right=.23
const label='HRF PAYLOAD DRAWER'
const aluminum=0xc8cbcb
function service(b:Build,id:number){
  for(const x of [left,right]){
    const leftSide=x<0
    patchPanel(b,x,.736,.445,.121,7,leftSide?'HRF RACK '+id:'RACK POWER CONTROL',1)
    if(id===2||leftSide){
      door(b,x,.604,.446,.137)
      for(let i=0;i<(leftSide?7:4);i++){
        const u=x+(i-(leftSide?3:1.5))*(leftSide?.054:.097)
        port(b,[u,.597,0],leftSide?.0175:.028,i%3===2?'signal':i%2?'power':'blank')
        inscription(b,[u,.648,.00075],leftSide?.045:.071,.013,['*J'+(3+i)],bone)
        if(!leftSide)b.detail(()=>inscription(b,[u,.553,.00073],.084,.012,[['AC','DATA','PWR','DC'][i]],bone))
      }
    }else bin(b,x,.604,.137,'ACCESSORIES',13)
    door(b,x,-.703,.443,.184,0xc2c2b8)
    vent(b,[x,-.7,.002],.344,.091,true)
    legend(b,[x,-.635,.00075],.111,.012,'AIR RETURN','foil')
  }
  grab(b,[-.453,-.346,.016],.452,.081,.0124,blue,true)
}

function rotor(b:Build){
  // The metal well and empty buckets stay behind the door. The
  // circular opening and the thin rolled edge are real cutouts.
  const r=.103
  turned(b,[0,0,0],[[r+.005,-.169],[r+.005,-.008],[r+.003,.002],[r-.006,.002],
    [r-.008,-.002],[r-.009,-.118],[r-.018,-.143],[r-.018,-.167]],aluminum,'metal',48)
  b.disc([0,0,-.138],.095,.012,0x676667,'metal',40)
  b.disc([0,0,-.109],.073,.047,m.iron,'metal',36)
  b.disc([0,0,-.077],.071,.022,0xb5b3ab,'machined',40)
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    const x=.044
    cover(b,[x,0,-.058],.053,.047,.014,0x5c6062,'metal',.008)
    for(const s of pair)for(const t of pair){
      const u=x+.011*s,y=.011*t
      b.disc([u,y,-.057],.008,.003,0x191c20,'rubber',12)
      annulus(b,[u,y,-.042],.0094,.0068,.017,0xa5a5a1,'machined',16)
    }
    b.detail(()=>screw(b,.074,0,-.065,.0029))
  },[0,0,TAU*i*.25+.125])
  b.disc([0,0,-.047],.019,.042,m.nickel,'metal',18)
  b.disc([0,0,-.025],.013,.018,0xd7d2c3,'machined',6)
  b.disc([0,0,-.014],.006,.004,m.gun,'rubber',6)
  annulus(b,[0,0,.004],.115,.104,.01,m.iron,'rubber',48)
  ringBolts(b,[0,0,.004],.109,10,.0036)
}

function refrigerated(b:Build){
  b.fitting('Refrigerated centrifuge',[right,.096,0],.444,.558,()=>{
    const color=0xd6d7d2
    door(b,0,.194,.444,.171,color)
    door(b,.168,-.085,.11,.383,color)
    door(b,-.192,-.085,.058,.383,color)
    const center=-.025,y=-.077
    cover(b,[center,.08,-.009],.281,.064,.033,m.nickel,'metal')
    cover(b,[center,-.242,-.01],.281,.068,.033,m.nickel,'metal')
    rim(b,[center,y,-.009],.277,.283,.011,.012,.172,m.tungsten,'metal')
    const frame=sheet(.269,.273,.006)
    hole(frame,0,0,.102)
    b.at([center,y,0],()=>{
      stamp(b,frame,-.004,.018,0x818383,'metal',26)
      rotor(b)
      b.part({name:'HRF rotor cover',pivot:[0,-.147,.021],axis:[1,0,0],angle:1.602,shift:[0,0,0],
        seconds:1.015,labels:['Open cover','Close cover']},d=>{
        cover(d,[0,0,.03],.271,.272,.021,0xe3e2dc,'paint',.011)
        cover(d,[0,.001,.011],.256,.251,.005,m.nickel,'metal',.009)
        annulus(d,[0,0,.037],.087,.061,.009,0x73797c,'machined',40)
        d.disc([0,0,.032],.062,.004,0x1d263a,'rubber',36)
        d.disc([0,0,.037],.019,.01,0x888b88,'machined',28)
        d.disc([0,0,.044],.008,.008,m.iron,'metal',6)
        annulus(d,[0,0,.014],.106,.097,.006,0x5a5c5b,'rubber',40)
        ringBolts(d,[0,0,.037],.081,8,.0039)
        for(const s of pair){
          warning(d,[0,s*.113,.03067],.085,'impact')
          const a=s*.091
          d.box([a,-.137,.02],[.032,.023,.011],m.aluminum,'metal')
          d.rod([a-.016,-.147,.021],[a+.016,-.147,.021],.005,m.silver,'machined',12)
          screw(d,a,-.127,.03,.0038)
        }
        grab(d,[.112,.018,.03],.085,.02,.0061,alloy,true)
      })
    })
    for(const s of pair)for(const t of pair){
      const u=center+s*.091+t*.022
      b.box([u,y-.147,.004],[.009,.018,.035],m.nickel,'metal')
      b.rod([u-.005,y-.147,.021],[u+.005,y-.147,.021],.006,m.aluminum,'machined',12)
    }
    inscription(b,[0,.251,.0007],.369,.027,['*REFRIGERATED CENTRIFUGE'],color)
    cover(b,[.092,.168,.005],.215,.083,.008,0x307585,'paint',.004)
    cover(b,[.058,.186,.008],.117,.016,.006,m.seal,'rubber',.003)
    for(let i=0;i<6;i++){
      const x=.008+.034*i
      cover(b,[x,.147,.011],.029,.021,.007,i===5?m.red:i>=3?m.bone:0x45969d,'polymer',.002)
    }
    for(const s of pair)b.rod([-.083+s*.016,.164,.004],[-.083+s*.016,.192,.033],.008,alloy,'metal')
    b.rod([-.103,.192,.033],[-.063,.192,.033],.008,m.silver,'machined')
    stock(b,[-.158,.151,.001],.082,9)
    toggle(b,[.166,-.039,.001],.009,false)
    led(b,.164,.018,.001,false)
    led(b,-.194,.046,.001,false)
    inscription(b,[.166,.041,.00072],.056,.012,['POWER'],color)
    port(b,[.165,-.137,.001],.019,'power')
    grab(b,[-.193,-.095,.001],.131,.038,.008,alloy,true)
    legend(b,[.167,-.226,.0007],.058,.019,'HRF-2')
  })
}

function storage(b:Build){
  // Older HRF-2 face with a full-height upper stowage panel.
  b.at([left,.371,0],()=>{
    door(b,0,0,.446,.322)
    for(const s of pair){
      for(let i=0;i<5;i++){
        const x=(i-2)*.074
        port(b,[x,.092+s*.03,0],.015,i%2?'power':'blank',s)
      }
      clasp(b,[s*.195,-.086,0],s)
    }
    stock(b,[-.089,-.073,.0009],.143,3)
    for(let j=0;j<3;j++)port(b,[.012+.055*j,-.079,.001],.017,'signal')
    inscription(b,[0,.018,.0007],.217,.021,['*HRF INTERFACE'],bone)
  })
  bin(b,left,.027,.359,'STOWAGE',8)
  bin(b,left,-.229,.147,'ACCESSORIES',2,true)
  patchPanel(b,left,-.381,.446,.15,6,'EXPERIMENT INTERFACE',2)
  bin(b,left,-.534,.149,label,6)
  patchPanel(b,right,.453,.446,.152,7,'PAYLOAD POWER',1)
  bin(b,right,-.252,.13,label,7,true)
  bin(b,right,-.392,.139,'COOLING',9)
  bin(b,right,-.537,.137,'STOWAGE',10)
}

function balance(b:Build){
  // Space Linear Acceleration Mass Measurement Device in an illustrative
  // partial-travel pose. Only the slider moves, never the rack or rails.
  b.fitting('SLAMMD',[right,.152,0],.445,.199,()=>{
    door(b,-.136,0,.17,.196)
    door(b,.147,0,.149,.196)
    for(const s of pair){
      cover(b,[.011,.074*s,0],.127,.049,.033,bone,'paint')
      b.box([.009+.057*s,0,-.198],[.008,.101,.441],m.iron,'metal')
      b.box([.009+.049*s,0,-.157],[.006,.058,.412],alloy,'metal')
      cover(b,[.009+.074*s,0,.024],.038,.091,.051,blue,'metal')
      b.disc([.009+.074*s,-.008,.028],.009,.017,0x254d69,'metal',8)
    }
    cover(b,[.009,0,-.402],.127,.106,.022,m.tungsten,'metal')
    b.part({name:'SLAMMD arm',labels:['Extend arm','Stow arm'],pivot:[.009,0,0],
      axis:[0,0,1],shift:[0,0,.321],angle:0,seconds:1.142},d=>{
      d.box([.009,0,-.119],[.082,.078,.486],aluminum,'metal',.008)
      d.box([.009,-.034,-.124],[.085,.012,.479],m.nickel,'metal',.003)
      for(const s of pair){
        d.box([.009+s*.041,0,-.108],[.006,.056,.433],0xc2c0b9,'metal',.003)
        for(let i=0;i<6;i++)d.rod([.009+s*.023,.04,-.314+i*.061],[.009+s*.023,.042,-.314+i*.061],.003,m.tungsten,'metal',7)
        d.rod([.009+s*.027,-.046,.077],[.009+s*.027,.047,.077],.014,m.nickel,'machined',16)
      }
      cover(d,[.009,0,.133],.148,.079,.021,blue,'paint')
      grab(d,[.009,0,.133],.096,.048,.009,m.silver)
      for(const s of pair){
        d.rod([.009+s*.053,0,.175],[.009+s*.113,0,.175],.017,0x215383,'grip',16)
        d.rod([.009+s*.113,0,.175],[.009+s*.112,0,.143],.009,m.silver,'metal',10)
      }
      stock(d,[.009,.007,.13377],.065,6)
    })
    inscription(b,[-.151,.048,.00077],.107,.016,['*SLAMMD'],bone)
    port(b,[.16,.019,0],.021,'power')
    stock(b,[-.151,-.014,.00067],.091,11)
  })
}

function current(b:Build){
  for(const x of [left,right])bin(b,x,.453,.149,'HRF STOWAGE',x<0?4:7)
  bin(b,right,.314,.115,'8 PU DRAWER',16,true)
  balance(b)
  patchPanel(b,right,-.022,.444,.141,5,'SLAMMD INTERFACE',2)
  bin(b,right,-.207,.224,'HRF STOWAGE',19)
  bin(b,right,-.392,.135,'COOLING',7)
  bin(b,right,-.535,.141,'STOWAGE',17)
  bin(b,left,.308,.131,'8 PU DRAWER',15)
  door(b,left,.085,.445,.305)
  b.at([left,.101,0],()=>{
    inscription(b,[0,-.123,.00077],.302,.019,['*'+label],bone)
    cover(b,[0,0,.005],.251,.137,.009,0x997841,'anodized',.051)
    rim(b,[0,0,.012],.246,.138,.057,.012,.009,0xb98d46,'metal')
    cover(b,[0,0,.0059],.222,.118,.004,0x6e5941,'rubber',.052)
    b.disc([0,0,.0072],.052,.002,0x3a4364,'paint',38)
    legend(b,[0,0,.0087],.088,.018,'Centrifuge','blue')
    cover(b,[0,0,.011],.216,.113,.002,0xa0a9ad,'instrumentGlass',.054)
    for(const s of pair)clasp(b,[s*.199,0,.001],s)
  })
  bin(b,left,-.137,.133,'COOLING',1)
  patchPanel(b,left-.056,-.286,.335,.155,4,'DATA INTERFACE',2)
  door(b,-.063,-.286,.104,.155)
  bin(b,left,-.487,.238,'HRF KIT',11)
  const cords=mountedLaptop(b,[-.173,-.181,.306],[.106,.124,-.032],1,'HRF 1',.932)
  elbowArm(b,[left,-.445,.001],[-.328,-.43,.168],[-.179,-.243,.229])
  tetherLaptop(b,cords,[-.071,-.313,.002],1)
  line(b,[[.281,-.076,.016],[.411,-.094,.069],[.43,-.23,.077],[.441,-.499,.121],[.236,-.655,.133],
    [.038,-.651,.081],[-.118,-.551,.071],[-.141,-.351,.001]],.0084,
    {jacket:'fabric',tags:[[.182,'HRF 1'],[.861,'J3']],ties:[.25,.48,.719]})
}

export function hrf(b:Build,w:number,h:number,id:1|2){
  columbusBay(b,'Human research '+id,w,h,id===1?.44:.203,()=>{
    service(b,id)
    if(id===2){
      storage(b)
      refrigerated(b)
    }else current(b)
  })
}
