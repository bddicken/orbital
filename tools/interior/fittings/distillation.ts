import {Build,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {port} from './ports'
import {line,patch,plumbing} from './lines'
import {annulus,ringBolts} from './rings'
import {chromate,insulation,light,manifold,stainless,storageTank,track,tray} from './water-parts'
import {webbing} from './restraints'

const black=0x191c1e,pair=[-1,1]

// A disconnected replacement unit in its transport cradle, matching
// the eight front connectors and the blue lift handle in ISS021-E-032275.
function drum(b:Build){
  const r=.191
  b.disc([0,0,-.305],r,.458,0x968d7b,'metal',40)
  for(const s of pair){
    const z=s>0?-.073:-.531
    b.disc([0,0,z],.197,.021,stainless,'metal',40)
    annulus(b,[0,0,z+.011],.195,.177,.013,0xbcb8a7,'metal',36)
    b.disc([0,0,z+.01],.171,.008,0x969184,'metal',32)
    ringBolts(b,[0,0,z+.014],.184,16,.0048)
    for(const k of pair){
      b.box([s*.141,k*.137,-.309],[.022,.021,.455],0x958873,'metal')
      b.box([s*.142,k*.142,-.302],[.012,.014,.213],0xb39a48,'paint')
    }
    b.box([s*.21,0,-.294],[.012,.211,.526],m.nickel,'metal')
    b.box([s*.209,0,-.492],[.026,.14,.267],stainless,'metal')
    b.box([s*.197,.049,-.292],[.024,.033,.447],m.nickel,'metal')
    b.box([s*.202,-.071,-.301],[.017,.022,.167],0xc2b056)
    for(const k of pair)b.box([s*.194,.062,-.308+k*.218],[.035,.09,.044],stainless,'metal')
    // Folded brackets carrying the removable lifting bar.
    b.box([s*.119,.19,-.101],[.035,.051,.074],light,'metal')
    b.box([s*.119,.202,-.166],[.029,.021,.114],m.nickel,'metal')
    screw(b,s*.119,.193,-.063,.0076)
  }
  b.rod([-.135,.202,-.158],[.135,.202,-.158],.013,0x28658c,'metal',12)
  const lid=-.057
  b.disc([0,0,lid],.063,.016,m.tungsten,'metal',20)
  b.disc([0,0,-.029],.054,.062,black,'rubber',24)
  b.disc([0,0,.006],.046,.021,0x242929,'rubber',22)
  b.disc([0,0,.018],.023,.005,m.aluminum,'metal',14)
  b.disc([0,0,.022],.017,.009,m.gun,'rubber',14)
  b.disc([0,0,.029],.009,.011,m.nickel,'metal',8)
  for(let i=0;i<8;i++){
    const side=i<4?-1:1,t=i%4
    const y=(1.5-t)*.073
    const x=side*(.128-(t===0||t===3?.034:0))
    const r=i===7||i===0?.0165:.022
    b.disc([x,y,lid+.006],r*1.28,.014,m.nickel,'metal',6)
    b.disc([x,y,lid+.023],r*1.037,.024,m.aluminum,'metal',12)
    b.disc([x,y,lid+.043],r*.877,.021,0x959389,'metal',10)
    b.disc([x,y,lid+.067],r,.031,0x858588,'rubber',12)
    b.disc([x,y,lid+.083],.611*r,.005,0x90928e,'rubber',12)
    b.disc([x,y,lid+.073],r*1.021,.003,m.tungsten,'metal',10)
    b.cable([[x,y,lid+.085],[x+.026*side,y,lid+.06],[x+.029*side,y-.024,lid+.024],
      [x+.014*side,y-.015,lid+.006]],.00098,m.nickel,'metal',10,5)
    legend(b,[x,y-.031,lid+.0008],.037,.009,'QD '+(i+1),'foil')
  }
  for(const s of pair)port(b,[.023*s,-.136,lid],.014,'signal')
  warning(b,[.013,.113,lid+.0008],.076,'impact')
  stock(b,[-.012,-.076,lid+.00093],.079,18)
  b.at([0,.197,-.318],()=>{
    b.box([0,0,.002],[.122,.134,.005],m.silver,'metal')
    legend(b,[0,.036,.0048],.114,.017,'DISTILLATION','foil')
    legend(b,[0,.016,.0048],.114,.017,'ASSEMBLY','foil')
    stock(b,[0,-.025,.0048],.086,12)
  },[-Math.PI/2,0,0])
}

function carriage(b:Build,p:XYZ,behind:string){
  b.at(p,()=>{
    for(const s of pair){
      b.box([.234*s,0,-.348],[.02,.244,.65],m.iron,'metal')
      b.box([.228*s,.067,-.338],[.008,.044,.64],stainless,'metal')
      b.box([.228*s,-.067,-.338],[.008,.044,.64],stainless,'metal')
    }
    b.box([0,-.214,-.348],[.452,.028,.675],m.aluminum,'metal')
    b.box([0,0,-.676],[.444,.45,.025],m.tungsten,'metal')
    b.disc([0,0,-.614],.077,.101,black,'rubber',14)
    b.part({name:'Distillation drum',behind,pivot:[0,0,0],axis:[1,0,0],
      shift:[0,0,.235],angle:0,seconds:.96,labels:['Extend drum','Retract drum']},d=>drum(d))
  })
}

function processor(b:Build,behind:string){
  // Left column with the two pump manifolds over the recycle filter
  // tank and the removable distillation assembly.
  const x=-.25
  b.at([x,0,0],()=>{
    track(b,[0,.481,.006],.477,false,chromate,.026)
    track(b,[0,.157,.008],.478,false,light,.021)
    track(b,[0,-.258,.008],.472,false,0x957e4c,.024)
    manifold(b,[0,.63,-.033],2,chromate,4)
    manifold(b,[0,.318,-.016],3,0x968767,5)
    b.disc([.064,.022,-.273],.128,.457,m.nickel,'metal',24)
    b.disc([.064,.022,-.057],.131,.026,stainless,'metal',24)
    b.disc([.064,.022,-.037],.073,.024,m.nickel,'metal',15)
    b.disc([.064,.022,-.02],.024,.021,m.aluminum,'metal',12)
    grab(b,[.067,.033,-.023],.09,.039,.0077,m.aluminum,true)
    warning(b,[.062,-.061,-.0436],.081,'impact')
    legend(b,[.068,-.087,-.04352],.129,.018,'RECYCLE FILTER','foil')
    cover(b,[-.141,.056,-.039],.181,.164,.387,m.nickel,'metal')
    for(const i of pair){
      for(const k of [-1,0,1]){
        const a:XYZ=[-.139+i*.041,.059+.055*k,-.039]
        if(k>0&&i>0||k===0&&i>0){
          const j:XYZ=[.199,.174*k-.084,-.068]
          b.box([j[0],j[1],-.103],[.049,.073,.082],m.tungsten,'metal')
          patch(b,a,j,[[a[0]+.041,a[1],.032],[.011,.098*k+.03,.039],
            [.138,.124*k+.009,.028],[.196,j[1],.011]],.0089,
            {jacket:'fabric',color:0x47503e,ties:[.381,.709],tie:m.shell,tags:[[.536,'RFTA']]},true)
        }else port(b,a,.015,k===1?'supply':'blank')
      }
    }
    webbing(b,[-.026,.095,.052],.138,.039,-1.014,m.red,.002,.1)
    cover(b,[-.109,-.165,-.035],.222,.123,.35,stainless,'metal')
    cover(b,[.111,-.18,-.068],.18,.082,.179,iron,'metal')
    studs(b,[-.109,-.165,-.035],.191,.093)
    for(const s of pair){
      const x=-.104+s*.048
      b.rod([x,-.187,-.016],[x,-.092,-.016],.024,light,'metal',12)
      b.rod([x,-.18,-.016],[x,-.125,-.016],.021,iron,'metal',6)
      plumbing(b,[[x,-.104,-.016],[x,-.064,-.016],[-.13+s*.034,-.064,-.016],
        [-.13+s*.034,-.028,-.016],[-.13+s*.034,-.028,-.101]],.0079)
      b.detail(()=>legend(b,[x,-.213,-.03452],.062,.011,s===1?'OUTLET':'INLET','foil'))
    }
    patch(b,[.067,-.183,-.069],[.153,-.181,-.068],[
      [.065,-.183,-.003],[.089,-.193,.017],[.159,-.169,.015],[.165,-.155,-.007]],
      .0084,{jacket:'braid',tags:[[.51,'serial']]},true)
    carriage(b,[0,-.502,0],behind)
  })
}

const iron=0x645e54

function transfer(b:Build){
  const x=.262
  track(b,[.254,.448,.009],.477,false,chromate,.025)
  track(b,[.254,.175,.008],.477,false,stainless,.025)
  track(b,[.254,-.608,-.022],.477,false,stainless,.023)
  for(const s of pair){
    const xx=x+.109*s
    cover(b,[xx,.595,-.071],.211,.247,.336,m.aluminum,'metal')
    studs(b,[xx,.595,-.071],.19,.228)
    cover(b,[xx,.592,-.063],.201,.227,.018,0xd0cdc0,'paint')
    legend(b,[xx,.63,-.0625],.182,.02,'FIRMWARE CONTROLLER','foil')
    stock(b,[xx,.659,-.06255],.101,7+s)
    warning(b,[xx-.046,.588,-.0624],.058,'data')
  }
  plumbing(b,[[.129,.49,-.075],[.129,.49,.014],[.388,.49,.014],[.388,.49,-.075]],.0089)
  b.box([.256,.49,.021],[.108,.05,.008],m.straw)
  warning(b,[.256,.49,.0254],.104,'lift')
  cover(b,[.116,.317,-.039],.173,.202,.294,chromate,'metal')
  studs(b,[.116,.317,-.038],.143,.17)
  b.disc([.116,.333,-.013],.059,.054,insulation,'paint',20)
  b.hoop([.116,.333,.012],.05,.004,m.shell,'paint',22)
  stock(b,[.115,.25,-.0386],.074,11)
  b.box([.338,.312,-.216],[.242,.228,.401],insulation,'soft',.039)
  warning(b,[.338,.34,-.0145],.09,'hot')
  tray(b,[x,.121,.003],.438,.064)
  storageTank(b,[x,-.135,-.014],.19,1)
  for(const s of pair){
    const z=-.097,pos=x+s*.176
    b.box([pos,-.034,z],[.029,.224,.082],m.nickel,'metal')
    b.box([pos,.005,z+.04],[.04,.125,.035],stainless,'metal')
    screw(b,pos,.052,z+.059,.0066)
    b.box([pos,-.356,-.328],[.026,.61,.066],m.tungsten,'metal')
    b.box([pos,-.598,-.141],[.082,.06,.265],light,'metal')
    patch(b,[pos,-.242,-.253],[pos,-.59,-.021],[
      [pos+s*.037,-.293,-.116],[pos+s*.028,-.346,-.021],[pos-s*.023,-.484,.012],[pos,-.56,.042]],
      .0092,{jacket:'fabric',color:0x485342,ties:[.23,.666,.883],tie:m.ceramic,tags:[[.552,'serial']]},true)
    b.box([pos,-.247,-.246],[.044,.069,.111],stainless,'metal')
  }
  cover(b,[.254,-.524,-.057],.077,.135,.14,m.iron,'metal')
  cover(b,[.254,-.524,-.049],.069,.128,.017,0x273b47,'metal')
  for(const j of [-1,0,1])b.box([.254,-.534+j*.017,-.046],[.032,.012,.009],0xd58e3c)
  stock(b,[.254,-.484,-.04849],.052,12)
  // ID strip cantilevers off the lower crosspiece, clear of the hose.
  b.box([.158,-.617,-.031],[.095,.016,.029],stainless,'metal')
  cover(b,[.199,-.617,-.015],.134,.024,.008,stainless,'metal',.004)
  legend(b,[.199,-.617,-.01424],.134,.017,'WASTEWATER','foil')
  cover(b,[.271,-.68,-.251],.382,.088,.191,m.tungsten,'metal')
  line(b,[[.055,-.733,-.32],[.09,-.691,-.107],[.219,-.691,-.015],[.389,-.704,-.126],[.422,-.732,-.312]],.0094,
    {jacket:'loom',color:black,ties:[.228,.529,.78],tie:m.shell})
}

export function distillation(b:Build,behind:string){
  track(b,[.003,0,.021],1.512,true,chromate,.024)
  processor(b,behind)
  transfer(b)
}
