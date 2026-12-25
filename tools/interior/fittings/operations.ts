import {Build,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {pad,webbing} from './restraints'
import {line,loops,patch} from './lines'
import {port,selector,toggle} from './ports'
import {headset} from './headset'
import {workShelf} from './stationery'
import {elbowArm,mountedLaptop,tetherLaptop} from './notebook'
import {signalBox} from './instrumentation'

const pair=[-1,1]
const black=0x24282c,white=0xd2d3cc,blue=0x40617d,navy=0x193d68

function voice(b:Build){
  cover(b,[0,0,.029],.374,.174,.051,black,'metal',.009)
  cover(b,[0,0,.038],.366,.166,.019,0x383b3b,'paint',.006)
  studs(b,[0,0,.038],.352,.154,false,.003)
  legend(b,[-.037,.067,.03838],.164,.014,'AUDIO   TERMINAL','black')
  vent(b,[-.111,-.007,.038],.114,.107)
  for(let i=0;i<4;i++){
    const x=-.018+i*.052
    for(let j=0;j<4;j++){
      const y=.041-.024*j
      b.box([x,y,.04],[.043,.021,.006],m.seal,'rubber')
      const live=j===0&&i<3||j===2&&i===1
      b.box([x,y,.045],[.039,.016,.007],live?0x92bb84:m.shell,live?'lamp':'paint')
      const title=[['S-G 1','S-G 2','IAC 1','IAC 2'],['S-G 3','S-G 4','IAC 3','IAC 4'],
        ['PB','IVA','EVA 1','EVA 2'],['TX','RX','CALL','MUTE']][j][i]
      legend(b,[x,y,.049],.03,.011,title,live?'foil':'light')
    }
    if(i===0)port(b,[x,-.06,.038],.008,'plug')
    else if(i===3)toggle(b,[x,-.058,.038],.0056,true,false)
    else selector(b,[x,-.059,.038],.013,i-.864,m.tungsten)
  }
  b.detail(()=>{
    stock(b,[-.12,.064,.0385],.05,4)
    led(b,.148,.066,.038,true)
  })
  // Cord follows the hook to the right earpiece.
  const ear:XYZ=[.029,-.315,.136]
  const lead:XYZ=[.122,-.37,.134]
  headset(b,ear,[0,-.62,-.081],0x70998a,false)
  b.rod([.025,-.189,.003],[.025,-.189,.166],.011,m.nickel,'metal',12)
  b.rod([.025,-.189,.161],[.025,-.149,.162],.009,m.tungsten,'metal',12)
  b.rod([ear[0]+.066,-.341,.188],lead,.0036,m.black,'rubber',7)
  const coil=loops([.13,-.151,.082],.058,.048,2.51,.008,-.446)
  line(b,[[-.018,-.06,.064],[.028,-.096,.087],[.157,-.082,.07],[.195,-.144,.071],
    ...coil,[.088,-.161,.088],[.198,-.219,.103],[.212,-.288,.115],
    [.174,-.375,.155],lead],.0031,
    {jacket:'fabric',color:0x232323,ties:[.31,.57,.76],tags:[[.113,'AUDIO']]})
}

function wall(b:Build,w:number,h:number){
  b.box([0,0,-.037],[w,h,.046],m.tungsten,'metal')
  for(const s of pair){
    const x=s*.222
    cover(b,[x,.078,-.001],.438,1.416,.019,white)
    studs(b,[x,.078,-.001],.406,1.381)
    for(let i=0;i<10;i++){
      const y=(i-4.5)*.14+.078
      b.detail(()=>screw(b,s*.431,y,-.001,.0033))
      if(i%3!==0)pad(b,[s*.391,y,.001],.039,.046,i%2?m.deck:0xacada6)
    }
    b.box([s*.459,0,.013],[.032,h,.054],m.aluminum,'metal')
    b.box([s*.457,0,.041],[.008,h,.004],m.iron,'metal')
    for(let i=-10;i<=10;i++)b.disc([s*.457,i*.074,.044],.004,.0033,m.nickel,'metal',6)
    // Hinged access panels with individual silver latches.
    for(const y of [.526,.131]){
      b.box([x,y,.001],[.356,.302,.011],0xa3a4a2,'metal')
      cover(b,[x,y,.009],.352,.298,.008,white)
      for(const v of pair){
        screw(b,x-.142,y+v*.119,.009,.0062)
        b.box([x+.147,y+v*.127,.013],[.039,.022,.011],m.tungsten,'metal')
        b.rod([x+.135,y+v*.127,.021],[x+.155,y+v*.127,.021],.0052,m.aluminum,'metal',9)
      }
      stock(b,[x,y+.087,.00948],.086,5)
    }
  }
  for(const k of [0,1]){
    const y=k===0?.054:.45
    b.box([-.019,y,.022],[.857,.035,.026],black,'metal')
    b.box([-.019,y-.005,.035],[.854,.012,.003],m.tungsten,'metal')
    for(const s of pair){
      b.box([.418*s-.018,y,.034],[.034,.054,.019],m.nickel,'metal')
      screw(b,.418*s-.018,y,.044,.0045,true)
    }
  }
  b.at([0,-.714,.013],()=>signalBox(b,.879,.153,3,false))
  b.box([0,-.711,-.017],[.902,.205,.043],m.gun,'metal')
}

export function operations(b:Build,w:number,h:number){
  b.fitting('Payload operations',[0,0,.122],w,h,()=>{
    b.station('rae')
    wall(b,w,h)
    b.at([.206,.654,.012],()=>voice(b))
    for(const x of [-.037,.422]){
      const s=x<0?-1:1
      const dy=s<0?.503:.202
      cover(b,[x,dy,.032],.053,.109,.031,m.aluminum,'metal')
      studs(b,[x,dy,.032],.041,.096)
    }
    const lower:XYZ=[-.047,.186,.239],upper:XYZ=[-.224,.629,.161]
    b.mark('primary',lower)
    b.mark('secondary',upper)
    const a=mountedLaptop(b,lower,[.102,.079,-.02],0,'SSC  12',1.052,-1.496,-1,true)
    const c=mountedLaptop(b,upper,[.103,.211,.022],1,'PCS  2',.872,-1.33,1)
    // A laptop power extension sits on the vertical rail. Both ends
    // of each lead terminate at a plug, including the side Ethernet.
    cover(b,[-.399,.19,.034],.058,.128,.041,m.nickel,'metal')
    tetherLaptop(b,a,[-.399,.161,.034],-1)
    tetherLaptop(b,c,[-.037,.483,.032],1)
    elbowArm(b,[.082,.054,.035],[.087,.089,.16],[-.05,.137,.19])
    elbowArm(b,[-.323,.45,.035],[-.334,.549,.105],[-.232,.584,.11])
    // Shallow paired document pockets under the folding top.
    for(const s of pair){
      const x=s*.156
      b.box([x,-.319,.004],[.259,.324,.013],m.deck,'soft',.004)
      for(let k=0;k<4;k++){
        b.at([x+s*.004*k,-.307-k*.013,.014+.003*k],()=>{
          b.box([0,0,0],[.219,.278,.0031],k%2?m.tape:0xb2b7b1,'soft')
          legend(b,[.011,.114,.00189],.165,.021,s>0?'FLIGHT PLAN':'LAB PAYLOADS')
        },[0,0,.024*Math.sin(7*k+s)])
      }
      cover(b,[x,-.377,.033],.263,.211,.015,0xb5ad99,'soft')
      for(const k of pair)pad(b,[x+.118*k,-.377,.033],.017,.197,0xc7c4b8)
      webbing(b,[x,-.332,.036],.253,.036,0,navy)
      legend(b,[x,-.384,.034],.115,.023,s>0?'TIMELINE':'PAYLOADS')
    }
    workShelf(b,[0,-.351,.135])
    grab(b,[.438,-.285,.051],.484,.086,.0128,0x266691,true)
    cover(b,[.413,-.481,.032],.058,.11,.043,m.nickel,'metal')
    patch(b,[.421,.185,.032],[.412,-.471,.032],[[.427,.187,.103],[.461,.13,.117],
      [.469,-.036,.104],[.472,-.194,.081],[.476,-.46,.105],[.442,-.499,.111]],
      .0084,{jacket:'loom',ties:[.118,.354,.593,.768,.94],tie:m.ceramic,color:0x536580,
        leads:[0x2d6597,0x476877,0x436585,m.ceramic],tags:[[.369,'LAN 2']]})
    for(let i=0;i<3;i++){
      const y=-.141-i*.112
      const x=-.404
      cover(b,[x,y,.051],.078,.086,.059,i===1?0x303439:navy,'rubber')
      b.box([x,y,.054],[.082,.025,.006],0x767063,'soft')
      webbing(b,[x,y,.058],.079,.024,0,m.bone)
      legend(b,[x,y,.063],.061,.013,'DRIVE  '+(i+1))
    }
    warning(b,[-.399,-.448,.0025],.082,'data')
    b.box([-.405,-.567,.021],[.081,.05,.034],black,'metal')
    port(b,[-.404,-.567,.039],.0132,'signal')
    const x=.341
    legend(b,[x,.766,.0008],.111,.014,'LAB   /   ATU')
    b.box([-.368,.763,.006],[.109,.037,.014],blue)
    legend(b,[-.368,.763,.01338],.09,.026,'MSS  1','blue')
  })
}
