import {Build,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {port} from './ports'
import {annulus,ringBolts,turned} from './rings'
import {line,patch,plumbing} from './lines'
import {guard,insulation,light,stainless,storageTank,track,tray} from './water-parts'
import {rim} from './shell'

const pair=[-1,1]
const pale=0x96996f,iron=0x686359

function bed(b:Build){
  // The filter bed is seven separate canisters in two staggered rows.
  for(let i=0;i<7;i++){
    const x=(i-3)*.085-.091,y=i%2?-.06:.04
    b.disc([x,y,-.37],.055,.622,stainless,'metal',17)
    b.disc([x,y,-.065],.056,.012,m.tungsten,'metal',18)
    b.disc([x,y,-.052],.061,.014,m.aluminum,'metal',20)
    ringBolts(b,[x,y,-.045],.051,8,.0046)
    b.disc([x,y,-.045],.03,.014,light,'metal',14)
    b.disc([x,y,-.031],.018,.021,m.nickel,'metal',6)
    b.detail(()=>{
      for(const z of [-.133,-.48])b.disc([x,y,z],.0566,.026,iron,'metal',14)
      legend(b,[x,y+.03,-.0442],.028,.01,String(i+1),'foil')
    })
    if(i===0)port(b,[x,y,-.026],.013,'supply')
    if(i%2===0&&i!==6)b.box([x,.115,-.093],[.017,.067,.12],m.nickel,'metal')
    if(i%2===1)b.box([x,-.101,-.162],[.055,.07,.11],m.nickel,'metal')
  }
  for(let i=0;i<4;i++){
    const x=-.344+i*.169
    b.box([x,.032,-.009],[.011,.104,.012],m.aluminum,'metal')
    b.box([x,.044,-.008],[.023,.027,.024],m.nickel,'metal')
    screw(b,x,.039,.003)
  }
  b.box([-.069,.041,-.002],[.574,.014,.014],stainless,'metal')
  for(let i=0;i<3;i++){
    const x=-.26+i*.17
    b.disc([x,-.061,-.013],.015,.038,m.nickel,'metal',8)
    b.box([x,-.008,.009],[.012,.118,.013],m.aluminum,'metal')
    b.box([x,-.012,.016],[.006,.082,.003],m.nickel,'metal')
  }
  cover(b,[.332,-.031,-.109],.12,.167,.279,0x25282b,'paint',.016)
  b.at([.331,-.012,-.109],()=>port(b,[0,0,0],.016,'power'))
  plumbing(b,[[.164,.039,-.029],[.164,.039,.002],[.164,-.056,.002],[.412,-.056,.002],[.412,-.04,-.232]],.01)
  line(b,[[-.346,.039,-.002],[-.361,.064,.023],[-.414,.008,.022],
    [-.46,-.027,.003],[-.481,-.029,-.046]],.0062,{jacket:'loom',tags:[[.529,'serial']]})
  b.box([-.471,-.034,-.116],[.043,.074,.153],m.iron,'metal')
}

function heater(b:Build){
  const x=.249
  // The upper and lower thermal jackets have different depths and
  // corner radii. The flanges and bolts project past both shells.
  b.box([x,.313,-.307],[.36,.212,.412],insulation,'soft',.041)
  b.box([x,.111,-.286],[.396,.181,.459],insulation,'soft',.016)
  b.box([x+.017,.22,-.262],[.263,.046,.31],m.bone,'soft',.016)
  for(const k of [0,1]){
    const y=k===0?.436:-.047
    tray(b,[x,y,-.014],.451,.107)
    b.box([x,k?.02:.37,-.144],[.443,.011,.25],m.aluminum,'metal')
    for(const s of pair){
      const a=x+s*.089
      cover(b,[a,y,-.003],.039,.056,.023,stainless,'metal',.004)
      screw(b,a,y-.011,-.003,.009)
      b.disc([a,y+.011,-.001],.007,.004,m.iron,'metal',6)
    }
  }
  b.box([x,.155,-.055],[.017,.089,.013],insulation,'soft',.006)
  warning(b,[.138,.126,-.0561],.075,'hot')
  warning(b,[.345,.119,-.0561],.077,'impact')
  warning(b,[.351,.408,-.0192],.078,'hot')
  legend(b,[.245,.465,-.0194],.113,.014,'CATALYTIC REACTOR','foil')
  stock(b,[.345,-.047,-.01962],.056,3)
  port(b,[.188,-.043,-.02],.017,'supply')
}

function control(b:Build){
  const x=-.237,y=.031
  cover(b,[x,y,-.021],.432,.244,.285,pale,'metal')
  for(const s of pair){
    b.box([x,y+.112*s,-.021],[.448,.012,.063],pale,'metal')
    for(const k of [-1,1]){
      const xx=x+s*.148+k*.026
      b.disc([xx,y-.085,-.009],.014,.024,m.nickel,'metal',8)
      screw(b,xx,y-.085,.003,.0084)
    }
    b.box([x+s*.089,y+.012,-.011],[.026,.048,.027],m.nickel,'metal')
    for(const i of pair)screw(b,x+s*.089,y+.011*i,.003,.0053)
    b.detail(()=>{
      for(let i=0;i<6;i++)screw(b,x+.08+.04*(i-2.5),y-.039+s*.021,-.02,.00296,true)
    })
  }
  stock(b,[x+.017,y+.056,-.02046],.091,18)
  warning(b,[x-.159,y+.045,-.02055],.077,'data')
  warning(b,[x+.157,y+.009,-.02051],.071,'power')
  for(const k of pair){
    const yy=.324+k*.081
    tray(b,[-.116,yy,-.016],.207,.135)
    b.box([-.13,yy,-.016],[.127,.065,.027],light,'metal')
    if(k===1)warning(b,[-.13,yy,-.0018],.083,'hot')
    else{
      b.disc([-.13,yy,.002],.024,.014,m.tungsten,'metal',12)
      for(const j of pair){
        b.box([-.13,yy+.029*j,.008],[.144,.018,.033],m.aluminum,'metal')
        screw(b,-.174,yy+.029*j,.026,.004)
      }
    }
  }
  // Short square duct with an open bore and a folded lip.
  cover(b,[-.41,.399,-.097],.141,.137,.229,m.tungsten,'metal')
  for(const s of pair){
    const cx=-.4+s*.027
    patch(b,[cx,.422,-.096],[cx+.042,.38,-.096],
      [[cx-.005,.401,-.025],[cx-.027,.323,-.007],[cx-.013,.301,-.009],[cx+.039,.314,-.032]],
      .0058,{jacket:'loom',color:s<0?m.black:m.iron,tags:[[.582,'WPA']]})
  }
  line(b,[[-.414,.241,-.099],[-.379,.241,-.161],[-.336,.207,-.248],[-.33,.183,-.396]],
    .046,{jacket:'ribbed',color:0x7c3e35,repeat:.013})
  rim(b,[-.415,.226,-.016],.122,.121,.014,.013,.121,0xc0b999,'paint',4)
  b.box([-.415,.226,-.115],[.119,.119,.02],m.seal,'rubber')
  for(const s of pair)for(const k of pair)screw(b,-.415+s*.052,.226+k*.051,-.016,.0038)
}

function delivery(b:Build){
  cover(b,[-.324,-.263,-.073],.248,.177,.274,insulation,'paint',.012)
  studs(b,[-.324,-.263,-.073],.221,.152,false,.0048)
  b.at([-.313,-.261,-.0726],()=>legend(b,[0,0,0],.082,.019,'POWER'),[0,0,-Math.PI/2])
  cover(b,[-.1,-.271,-.077],.117,.197,.211,m.nickel,'metal')
  patch(b,[-.121,-.209,-.077],[-.119,-.331,-.077],[
    [-.094,-.211,-.017],[-.022,-.231,-.026],[-.01,-.318,-.009],[-.069,-.361,.006],
  ],.0067,{jacket:'fabric',color:m.black,ties:[.2,.45,.66,.836],tie:m.tape,tags:[[.237,'J14']]})
  for(const s of pair){
    const x=s===1?-.104:-.33,y=s===1?-.51:-.529,r=s===1?.063:.134
    b.disc([x,y,-.359],r,.613,m.iron,'metal',28)
    for(let i=0;i<5;i++)b.disc([x,y,-.078-i*.055],r+.004,.022,m.gun,'metal',22)
    b.at([x,y,0],()=>{
      turned(b,[0,0,0],[[r,-.066],[r,-.035],[r*.92,-.023],[r*.45,-.017],
        [r*.21,-.006],[r*.13,-.007],[r*.13,-.06]],stainless,'metal',28)
      b.disc([0,0,-.011],r*.197,.021,m.tungsten,'metal',14)
      if(s===1){
        annulus(b,[0,0,.001],.052,.034,.019,0x3c536a,'metal',18)
        b.disc([0,0,-.007],.033,.014,insulation,'paint',18)
        guard(b,[0,-.017,-.041],.073)
      }else b.disc([0,0,.001],.023,.006,0x703532,'rubber',18)
    })
    b.box([x,-.635,-.254],[r*2,.089,.378],light,'metal')
  }
  tray(b,[-.223,-.703,-.004],.47,.074)
  b.box([-.111,-.682,.004],[.111,.051,.015],m.tungsten,'metal')
  stock(b,[-.111,-.682,.012],.078,17)
  legend(b,[-.338,-.706,-.0093],.116,.019,'WATER DELIVERY')
}

export function waterProcessor(b:Build){
  track(b,[0,.511,.004],1.004,false,stainless,.037)
  track(b,[0,-.121,.004],1.004,false,m.aluminum,.039)
  track(b,[.002,.197,.003],.591,true,m.aluminum,.02)
  b.at([0,.638,0],()=>bed(b))
  control(b)
  heater(b)
  delivery(b)
  storageTank(b,[.248,-.389,-.008],.196,-1)
  tray(b,[.248,-.703,.001],.444,.077)
  warning(b,[.362,-.702,-.0046],.073,'impact')
  legend(b,[.178,-.708,-.0043],.101,.014,'PRODUCT WATER')
  b.box([.248,-.611,-.096],[.342,.047,.163],stainless,'metal')
  const corner:XYZ=[.445,-.203,-.021]
  rim(b,corner,.109,.106,.021,.014,.138,insulation,'paint',5)
  b.disc([.445,-.203,-.091],.033,.017,m.iron,'metal',14)
}
