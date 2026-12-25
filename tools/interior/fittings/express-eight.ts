import {Build,type XYZ} from '../mesh'
import {cover,grab,latch,led,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {patch,line} from './lines'
import {dataSocket,port} from './ports'
import {polar} from './polar'
import {sabl} from './sabl'
import {coolantPin,dataPin,powerPin} from './utilities'

const pair=[-1,1]
const green=[0x218557,0x769176,0xeae7df,m.ceramic,0x237955,0x9e3c32]

function strata(b:Build){
  cover(b,[0,0,.011],.461,.299,.093,m.shell,'paint',.018)
  cover(b,[-.029,0,.023],.267,.247,.018,m.aluminum,'metal')
  cover(b,[-.029,.014,.026],.257,.211,.009,0xc5c5be,'metal')
  b.box([-.03,.093,.029],[.139,.038,.007],0x637363,'rubber')
  led(b,-.073,.09,.033,true)
  for(const j of [0,1]){
    const x=-.036+.047*j
    b.disc([x,.093,.033],.013,.005,m.iron,'metal',10)
    b.disc([x,.093,.04],.009,.012,m.black,'rubber',10)
    b.disc([x,.093,.047],.0071,.004,m.tungsten,'metal',10)
  }
  legend(b,[-.038,.037,.027],.083,.021,'Strata')
  stock(b,[-.038,.011,.02684],.083,15)
  legend(b,[-.038,-.029,.02664],.032,.027,'1','blue')
  grab(b,[-.144,-.007,.026],.157,.029,.0037,m.aluminum,true)
  for(const s of pair){
    for(const d of pair)screw(b,s*.215,d*.13,.011,.0053,true)
    latch(b,.112,s*.108,.024,s*Math.PI/2,.011)
    // The piano hinge is inset below the silver cover.
    for(let i=-3;i<=3;i++){
      const x=i*.034-.03
      b.rod([x-.0168,-.096,.028],[x+.0168,-.096,.028],
        .0041,i%2?m.tungsten:m.silver,'metal',7)
      b.detail(()=>screw(b,x,.108*s,.026,.0029))
    }
  }
  port(b,[-.186,.082,.011],.014,'blank',-1)
  dataSocket(b,[-.19,-.082,.011],.049,15)
  warning(b,[-.196,.023,.01146],.049,'data')
  // SAMS accelerometer, gold mounting saddle and Kapton tape.
  const brass=0xb49151
  cover(b,[.157,.021,.048],.103,.187,.041,brass,'metal')
  cover(b,[.157,.03,.076],.074,.144,.041,0xd9ad62,'metal')
  studs(b,[.157,.021,.048],.089,.162,false,.004)
  b.disc([.157,.077,.081],.022,.017,0xbb914a,'metal',14)
  b.rod([.156,.04,.066],[.156,.15,.066],.016,brass,'metal',12)
  b.rod([.157,.038,.065],[.216,.038,.065],.0168,brass,'metal',10)
  b.at([.155,.035,.094],()=>{
    b.box([0,0,-.004],[.079,.031,.007],0xda991f,'metal')
    for(const j of [-1,0,1])b.at([.016*j,.006,.001],()=>{
      b.box([0,0,0],[.016,.043,.0031],j===0?0xe8a920:0xd19925,'metal')
    },[0,.15*j,-.31+.045*j])
  },[.028,.041,.234])
  legend(b,[.157,-.01,.07644],.057,.013,'SAMS    1')
  for(const x of [-.009,.052]){
    b.disc([x,.137,.024],.0143,.029,m.nickel,'metal',12)
    b.cable([[x,.137,.039],[x-.006,.084,.06],[x+.038,.069,.068],[.12,.071,.059]],.002,m.nickel,'metal',13)
  }
}

function services(b:Build){
  // Coordinates here are relative to the centre of the upper group.
  const up=.36,lower=-.423
  const hi=.155,lo=-.155
  const data=(i:number,y=up):XYZ=>[dataPin[i],y-.003,.0064]
  const power=(i:number,y=up):XYZ=>[powerPin[i],y-.003,.0064]
  patch(b,power(0),[-.421,lo+.105,.011],[
    [-.354,.377,.079],[-.422,.399,.132],[-.495,.326,.16],[-.515,.024,.142],
    [-.489,-.034,.123],[-.426,-.05,.074],
  ],.0092,{jacket:'loom',leads:green,tags:[[.333,'POLAR']],ties:[.197,.38,.45,.61,.812]})
  patch(b,data(0),[-.425,hi-.024,.011],[
    [-.424,.346,.087],[-.449,.251,.108],[-.425,.119,.066],
  ],.0071,{jacket:'fabric',color:m.tape,tags:[[.424,'DATA']]})
  patch(b,power(1),[-.285,hi+.135,.011],[
    [-.176,.368,.088],[-.251,.334,.118],[-.301,.293,.093],[-.287,.298,.068],
  ],.0078,{jacket:'loom',ties:[.327,.62]})
  // Two leads coming off the accelerometer turn through right-angle
  // backshells under the thermal jumper pair.
  const s:XYZ=[-.079,hi+.15,.066]
  b.rod(s,[-.079,hi+.162,.066],.013,m.aluminum,'metal',8)
  line(b,[[-.079,hi+.16,.066],[-.098,.329,.101],[-.19,.337,.098],
    [-.215,.362,.089],[-.222,.361,.068],[-.228,.357,.041]],.0069,
  {jacket:'braid',tags:[[.471,'SAMS']]})
  port(b,data(1),.014,'plug')
  b.rod([-.02,hi+.038,.065],[-.008,hi+.038,.065],.014,m.aluminum,'metal',6)
  line(b,[[-.008,.193,.065],[.005,.2,.092],[-.019,.24,.121],[-.044,.313,.133],
    [-.14,.342,.124],[-.351,.338,.109],[-.446,.28,.111],[-.46,.108,.127],
    [-.397,.107,.103],[-.363,.215,.066],[-.345,.293,.024]],.0045,
  {jacket:'braid',ties:[.204,.358,.433],tags:[[.594,'SENSOR']]})
  port(b,[-.345,.293,.011],.0071,'plug')
  // Power, data and the two water connections on each SABL stay
  // on the left of the thermal seal, even with both doors lowered.
  patch(b,power(2),[.032,hi+.086,.013],[
    [.186,.368,.076],[.148,.364,.103],[.069,.32,.134],[.052,.244,.111],[.033,.241,.075],
  ],.0083,{jacket:'loom',leads:green,ties:[.207,.378,.475,.704],tags:[[.555,'PWR 5']]})
  patch(b,data(2),[.088,hi+.086,.013],[
    [.12,.349,.079],[.105,.298,.096],[.09,.245,.075],
  ],.0076,{jacket:'fabric'})
  patch(b,power(3),[.088,lo+.086,.013],[
    [.373,.366,.071],[.334,.399,.127],[.171,.378,.167],
    [.116,.247,.189],[.095,.128,.177],[.103,-.032,.149],[.089,-.065,.082],
  ],.0097,{jacket:'loom',leads:green,tags:[[.313,'28 VDC'],[.719,'SABL   2']],
    ties:[.097,.123,.28,.384,.493,.557,.698,.804,.848]})
  patch(b,data(3),[.032,lo+.086,.013],[
    [.308,.358,.075],[.196,.382,.128],[.094,.342,.146],[.071,.15,.153],
    [.066,.04,.144],[.043,-.041,.129],[.034,-.067,.074],
  ],.0079,{jacket:'fabric',tags:[[.373,'serial']],index:22})
  for(const i of [0,1]){
    const k=i*2-1
    patch(b,[coolantPin[i],up,.005],[.032+i*.056,hi+.12,.013],[
      [.053*k,.361,.075],[.044*k,.323,.113+i*.011],[.033+i*.056,.284,.091],
    ],.0078,{jacket:'braid'},true)
    patch(b,[coolantPin[i],lower,.005],[.032+i*.056,lo+.12,.013],[
      [.053*k,-.412,.077],[.032+.061*i,-.373,.114+i*.023],[.034+.051*i,-.258,.115+i*.011],
      [.032+i*.056,-.087,.101],[.032+i*.056,-.042,.077],
    ],.0091,{jacket:'braid',tags:[[.537,i?'RETURN':'SUPPLY']]},true)
  }
}

export function expressEight(b:Build){
  b.at([-.235,.155,0],()=>strata(b))
  b.at([-.235,-.155,0],()=>polar(b))
  for(const id of [1,2] as const)b.at([.235,id===1?.155:-.155,0],()=>sabl(b,id))
  services(b)
}
