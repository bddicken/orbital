import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {line,patch} from './lines'
import {port,toggle} from './ports'
import {annulus} from './rings'
import {pad,webbing} from './restraints'
import {distillation} from './distillation'
import {track} from './water-parts'
import {waterProcessor} from './water-processor'

const pair=[-1,1]
const brown=0x534939,back=0x786b56,lining=0x8f7d5f

// The large acoustic panels are removable on orbit. Here each lower
// panel rides in the side guides to avoid floating across the Cupola
// hatch or passing through the exercise equipment opposite the rack.
function acousticPanel(b:Build,unit:number){
  const name='WRS '+unit+' cover'
  const pivot:XYZ=[0,-.418,.092]
  for(const k of pair){
    const x=k*.535
    b.box([x,0,.035],[.036,1.541,.035],m.nickel,'metal')
    b.box([x,0,.05],[.021,1.536,.012],m.iron,'metal')
    b.rod([x,-.755,.074],[x,.751,.074],.0078,m.aluminum,'metal',10)
    for(const j of pair){
      cover(b,[x,j*.752,.098],.035,.035,.065,0x595a59,'rubber',.007)
      screw(b,x,j*.752,.098,.0054)
    }
  }
  b.part({name,pivot,axis:[0,1,0],angle:0,shift:[0,.813,0],seconds:1.123,
    labels:['Lift cover','Lower cover']},d=>{
    d.at(pivot,()=>{
      const w=1.008,h=.666
      cover(d,[0,0,.007],w,h,.021,brown,'rubber',.019)
      cover(d,[0,0,.008],w-.022,h-.02,.005,unit===1?0x50493e:0x554b3e,'rubber',.011)
      for(const k of pair){
        d.box([k*.49,0,.0085],[.011,.633,.002],0x83735e,'soft')
        d.box([0,k*.319,.0085],[.968,.011,.002],0x786c5c,'soft')
        for(let j=-4;j<=4;j++)d.disc([k*.49,.075*j,.0099],.0047,.0015,m.aluminum,'metal',7)
        for(let j=-7;j<=7;j++)d.disc([.064*j,k*.319,.0099],.0051,.0019,m.aluminum,'metal',8)
        for(const t of pair){
          const y=t*.26
          d.box([k*.503,y,-.002],[.056,.044,.012],m.nickel,'metal')
          d.box([k*.531,y,-.002],[.03,.052,.015],m.aluminum,'metal')
          d.at([k*.535,y+.017,-.018],()=>annulus(d,[0,0,0],.0129,.0094,.034,
            m.tungsten,'metal',14),[-Math.PI/2,0,0])
          screw(d,k*.466,y,.009,.004)
          screw(d,k*.531,y,.006,.005)
        }
        for(let j=-5;j<=5;j++){
          const y=.053*j,x=.294*k
          d.disc([x,y,.0087],.0058,.0019,0x999689,'metal',8)
          d.disc([x,y,.0098],.0021,.0008,0x595653,'metal',6)
        }
        const x=.361*k
        pad(d,[x,-.218,.008],.103,.067,0xc0bba9)
        d.box([x,.157,.012],[.115,.037,.008],0xb9b2a0,'soft')
        webbing(d,[x,.157,.016],.143,.028,0,m.tape,.036)
        for(const j of pair)d.box([x+.066*j,.157,.02],[.019,.048,.009],0x918776,'soft')
      }
      legend(d,[0,.121,.00855],.174,.036,'WRS '+unit,'dark')
      legend(d,[0,.084,.0085],.175,.023,'ACOUSTIC COVER','dark')
      stock(d,[-.361,-.218,.0122],.087,unit*11)
      for(const j of [-1,0,1])pad(d,[.146*j,-.159,.008],.05,.042,j===0?0xc4c3b3:0x9e9887)
      d.at([0,0,-.014],()=>{
        cover(d,[0,0,.005],w-.034,h-.044,.01,back,'soft')
        for(const k of pair)d.box([.368*k,0,.006],[.014,.591,.004],lining,'soft')
      },[0,Math.PI,0])
    })
  })
  return name
}

function sides(b:Build,unit:number){
  for(const s of pair){
    const x=s*.571
    cover(b,[x,0,-.053],.098,1.627,.648,m.iron,'metal')
    track(b,[.512*s,0,.015],1.663,true,m.nickel,.024)
    track(b,[.608*s,0,.018],1.701,true,0x8c8881,.02)
    const jacket=s>0?'loom':'braid'
    const p:XYZ[]=[[x,.804,-.088],[x,.746,.03],[x-.005*s,.539,.039],
      [x-.001*s,.212,.018],[x,0,.021],[x+.009*s,-.206,.052],
      [x,-.508,.043],[x,-.721,.026],[.511*s,-.795,-.021]]
    line(b,p,.0127,{jacket,ties:[.087,.246,.48,.712,.873],tie:m.ceramic,
      tags:[[.295,'WRS'],[.785,'serial']],index:unit})
    for(const k of pair)cover(b,[x,.824*k,-.022],.081,.083,.176,0x62665f,'metal')
  }
  track(b,[0,.765,.002],1.041,false,m.aluminum,.025)
  track(b,[0,-.766,.002],1.039,false,m.nickel,.03)
  for(const s of pair){
    const y=s*.817
    cover(b,[0,y,-.004],1.019,.083,.11,m.tungsten,'metal')
    for(let i=-5;i<=5;i++){
      const x=i*.088
      if(i===0||i===4||s<0&&i===-5)continue
      port(b,[x,y,-.004],.0155,i%3===1?'power':'blank',s)
    }
    patch(b,[0,y,-.004],[.352,y,-.004],[[.012,y,.058],[.079,y-.004,.069],
      [.238,y+.006,.062],[.326,y,.069]],.0092,{jacket:s>0?'braid':'fabric',color:s>0?m.aluminum:0x414c3f,
      tags:[[.41,'WRS  '+unit]],ties:[.194,.8],tie:m.ceramic},true)
  }
  const p:XYZ=[-.439,-.819,.009]
  b.at(p,()=>{
    cover(b,[0,0,0],.078,.081,.036,0xac3b31)
    cover(b,[0,0,.004],.066,.069,.009,m.tape)
    legend(b,[0,.022,.00442],.044,.009,'POWER','red')
    toggle(b,[0,-.006,.004],.0083)
  })
}

export function waterRecovery(b:Build,w:number,h:number,unit:1|2){
  b.fitting('Water Recovery System '+unit,[0,0,.137],w,h,()=>{
    b.box([0,0,-.751],[w-.009,h,.032],0x42464a,'metal')
    for(const s of pair)b.box([s*.503,0,-.381],[.017,h,.748],0x4d5156,'metal')
    for(const i of [-1,0,1]){
      track(b,[i*.392,0,-.687],1.638,true,m.nickel,.058)
      for(const s of pair)if(i!==-1||s===1||unit!==2)b.box([i*.392,s*.415,-.585],[.037,.043,.285],m.tungsten,'metal')
    }
    sides(b,unit)
    const panel=acousticPanel(b,unit)
    if(unit===1)waterProcessor(b)
    else distillation(b,panel)
  })
}
