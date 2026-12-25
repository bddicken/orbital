import {feed} from '../../../src/station/lab-feed'
import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {dataSocket,port,toggle} from './ports'
import {line,patch} from './lines'
import {rim} from './shell'
import {benchFront,benchSide} from './bench-sleeve'
import {garden} from './bench-sample'

const pair=[-1,1],cream=0xe5e1d5,steel=0xb9baba,iron=0x777878
const coal=0x232629

// The display on its two offset trunnions and the control unit below.
// The side of the keypad, protective bezel and all sixteen keys project
// past the panel. The rim stays outside the active display area.
function monitor(b:Build){
  cover(b,[0,.535,-.007],.443,.465,.54,m.deck)
  cover(b,[0,.628,.006],.438,.281,.019,m.shell)
  studs(b,[0,.628,.006],.416,.26)
  for(const s of pair){
    b.box([s*.124,.636,.044],[.03,.071,.086],m.nickel,'metal')
    b.rod([s*.124-.027,.665,.077],[s*.124+.027,.665,.077],.022,m.aluminum,'metal',12)
    b.rod([s*.124-.032,.665,.077],[s*.124+.032,.665,.077],.011,m.tungsten,'metal',6)
  }
  b.box([0,.607,.077],[.257,.149,.044],m.aluminum,'metal',.008)
  b.at([.012,.617,.157],()=>{
    b.box([0,0,-.034],[.373,.265,.069],cream,'paint',.014)
    rim(b,[0,0,.005],.368,.259,.013,.008,.017,m.shell,'paint',4)
    rim(b,[.021,0,.013],.302,.218,.011,.014,.014,m.ceramic,'paint',4)
    rim(b,[.021,0,.007],.279,.193,.005,.007,.012,m.seal,'rubber',3)
    b.box([.021,0,.001],[.276,.188,.002],coal,'rubber')
    b.display([.021,0,.005],.268,.183,feed.bench)
    b.box([-.156,-.054,.003],[.019,.068,.008],m.tungsten,'metal')
    b.box([-.156,-.054,.007],[.009,.056,.003],m.black,'rubber')
    b.box([-.156,-.067,.012],[.014,.018,.014],m.nickel,'metal')
    led(b,-.153,.021,.002,true,0x44c98f,.0036)
    stock(b,[-.154,.056,.002],.036,6)
    legend(b,[-.154,.078,.002],.034,.012,'CB')
    for(const s of pair){
      b.box([s*.112,.121,.002],[.053,.021,.023],m.nickel,'metal')
      for(const j of pair)screw(b,s*.112+j*.018,.12,.014,.00427)
      b.box([s*.112,.133,-.013],[.032,.024,.052],m.gun,'rubber')
      b.rod([s*.112-.026,.134,.009],[s*.112+.026,.134,.009],.008,m.aluminum,'metal',10)
    }
    for(let i=-3;i<=3;i++)b.box([.1868,.014+.012*i,-.037],[.002,.005,.037],iron,'metal')
    b.at([-.119,-.132,-.034],()=>port(b,[0,0,0],.0135,'plug'),[Math.PI/2,0,0])
  },[.051,0,0])
  cover(b,[0,.392,.008],.441,.168,.02,m.ceramic)
  studs(b,[0,.392,.008],.421,.145)
  cover(b,[.14,.392,.023],.109,.123,.021,0x81715b,'metal')
  const keypad=['7','8','9','▶','4','5','6','◀','1','2','3','▲','0','RES','ENT','▼']
  for(const [i,digit] of keypad.entries()){
    const x=.104+(i%4)*.024,y=.432-Math.floor(i/4)*.027
    b.box([x,y,.028],[.022,.026,.013],0x957546,'metal')
    b.box([x,y,.036],[.021,.023,.008],0x171614,'rubber')
    b.detail(()=>legend(b,[x,y,.04073],.016,.014,digit,'black'))
  }
  cover(b,[.016,.393,.022],.115,.122,.019,m.deck)
  b.box([.016,.404,.023],[.089,.077,.004],0x3c4041,'rubber')
  b.box([.016,.404,.026],[.081,.068,.003],0x667074,'metal')
  for(let j=-1;j<=1;j++)led(b,.016+.029*j,.353,.021,j===0)
  for(const j of pair)toggle(b,[-.091+j*.021,.372,.009],.007,j>0)
  legend(b,[-.106,.332,.00868],.15,.014,'CLEAN BENCH CONTROL')
  for(const s of pair){
    const y=.409+s*.029
    port(b,[-.171,y,.008],.016,'plug')
  }
  port(b,[-.071,.436,.008],.013,'plug')
  line(b,[[-.171,.438,.051],[-.182,.446,.099],[-.167,.477,.126],[-.11,.469,.118],[-.107,.451,.117]],
    .0089,{jacket:'fabric',tie:0x307ba6,ties:[.179,.556],tags:[[.387,'CB']]})
  line(b,[[-.171,.38,.051],[-.149,.383,.086],[-.088,.416,.082],[-.071,.436,.042]],
    .0082,{jacket:'fabric',tie:0x2882a1,ties:[.226,.571]})
}

function underside(b:Build){
  cover(b,[0,-.742,-.006],.444,.302,.543,m.deck)
  cover(b,[0,-.74,.012],.441,.296,.021,m.ceramic)
  cover(b,[0,-.678,.018],.421,.148,.01,m.shell)
  studs(b,[0,-.678,.018],.398,.127)
  studs(b,[0,-.74,.012],.423,.279)
  vent(b,[-.071,-.68,.018],.207,.072,true)
  warning(b,[-.032,-.732,.01857],.067,'vent')
  port(b,[.092,-.682,.018],.023,'signal')
  port(b,[.168,-.682,.018],.017,'blank')
  for(let i=0;i<=2;i++)dataSocket(b,[-.028+.084*i,-.809,.012],.068,15)
  patch(b,[-.153,-.827,.012],[.171,-.805,.012],[
    [-.169,-.809,.097],[-.134,-.758,.144],[-.029,-.789,.156],[.109,-.819,.116],[.165,-.817,.086],
  ],.0099,{jacket:'braid',tags:[[.35,'CB / P2'],[.751,'serial']],ties:[.23,.539,.864],index:17})
  stock(b,[.034,-.86,.0126],.081,4)
  legend(b,[-.063,-.86,.0127],.081,.017,'CB / ECU')
}

function optics(b:Build){
  cover(b,[0,.019,-.459],.33,.429,.023,iron,'metal')
  cover(b,[.017,.011,-.386],.246,.395,.08,steel,'metal')
  for(const s of pair){
    b.box([s*.148,.021,-.44],[.032,.372,.071],m.tungsten,'metal')
    for(let i=-3;i<=3;i++)screw(b,.148*s,.021+.052*i,-.404,.0042)
    for(const j of pair){
      b.box([s*.094,.054+j*.091,-.398],[.019,.045,.107],iron,'metal')
      b.box([s*.094,.054+j*.091,-.343],[.043,.056,.006],m.aluminum,'metal')
      for(const t of pair)screw(b,s*.094,.054+j*.091+t*.019,-.34,.0031)
    }
    b.box([s*.117,-.109,-.207],[.031,.042,.251],m.nickel,'metal')
    b.box([s*.117,-.11,-.084],[.025,.034,.016],m.tungsten,'metal')
    b.box([s*.117,-.142,-.21],[.013,.046,.198],m.aluminum,'metal')
    b.rod([s*.117,-.085,-.304],[s*.117,-.085,-.093],.006,m.silver,'metal',9)
  }
  b.box([0,-.106,-.284],[.214,.117,.153],m.aluminum,'metal',.005)
  b.box([0,-.084,-.23],[.199,.062,.192],m.iron,'metal')
  b.box([0,-.049,-.204],[.222,.013,.211],steel,'metal')
  b.box([-.039,-.036,-.189],[.135,.014,.131],coal,'metal')
  for(const s of pair){
    b.rod([s*.081,-.041,-.275],[s*.081,-.041,-.157],.0045,m.nickel,'metal',8)
    screw(b,s*.093,-.046,-.098,.0039)
  }
  b.disc([.053,-.082,-.127],.018,.022,m.aluminum,'metal')
  b.disc([.053,-.082,-.109],.016,.031,m.gun,'rubber',20)
  b.disc([.053,-.082,-.093],.011,.004,m.nickel,'metal',18)
  for(const i of [-1,0,1])b.box([-.028+.026*i,-.082,-.132],[.016,.012,.009],m.seal,'rubber')
  legend(b,[.011,-.137,-.2064],.135,.015,'MICROSCOPE')
  b.box([-.038,.129,-.309],[.146,.139,.149],steel,'metal',.006)
  b.box([-.038,.106,-.284],[.137,.089,.201],0x3f4242,'metal')
  b.box([-.038,.133,-.235],[.113,.036,.188],m.aluminum,'metal',.004)
  for(const s of pair){
    b.box([-.038+s*.054,.129,-.231],[.012,.078,.166],iron,'metal')
    b.box([-.038+s*.038,.161,-.221],[.014,.012,.114],m.nickel,'metal')
  }
  for(const [y,h,r,c] of [[.09,.061,.029,m.gun],[.109,.009,.035,m.nickel],
    [.08,.014,.034,coal],[.062,.008,.02,m.silver],[.054,.012,.016,m.iron],[.047,.006,.018,0xc1a758]]){
    b.rod([-.038,y+h*.5,-.189],[-.038,y-h*.5,-.189],r,c,'metal',18)
  }
  b.box([.078,.149,-.299],[.085,.108,.163],m.ceramic)
  dataSocket(b,[.076,.159,-.215],.06,15,true)
  line(b,[[.076,.159,-.178],[.083,.167,-.106],[.125,.173,-.09],[.141,.196,-.177],
    [.138,.198,-.299],[.086,.202,-.42]],.006,{jacket:'braid',ties:[.174,.728]})
  b.box([-.064,.234,-.246],[.101,.013,.089],0xe6dbc3,'growLight')
  b.at([-.064,.2264,-.246],()=>b.diffuser([0,0,0],.097,.084,.031,[1,.914,.739],true),[Math.PI/2,0,0])
}

function transfer(b:Build){
  cover(b,[0,0,-.324],.329,.333,.161,m.shell,'metal')
  vent(b,[0,.069,-.319],.201,.103,true)
  b.box([-.027,-.059,-.224],[.237,.072,.194],m.nickel,'metal')
  cover(b,[-.027,-.057,-.121],.23,.069,.014,m.aluminum,'metal')
  studs(b,[-.027,-.057,-.121],.211,.051,false,.004)
  for(const s of pair){
    const x=.078*s
    b.box([x,-.127,-.19],[.023,.104,.254],steel,'metal')
    b.rod([x,-.104,-.276],[x,-.104,-.054],.0045,m.gun,'metal',9)
    b.box([x,-.161,-.241],[.03,.022,.423],m.iron,'metal')
  }
  b.box([-.03,-.044,-.119],[.096,.015,.011],coal,'rubber')
  b.box([-.03,-.044,-.11],[.082,.011,.019],m.silver,'metal')
  stock(b,[-.01,-.076,-.1202],.079,2)
  b.box([.035,.121,-.168],[.218,.012,.042],0xb7cdd3,'growLight')
  b.at([.035,.114,-.168],()=>b.diffuser([0,0,0],.212,.039,.024,[.754,.898,1],true),[Math.PI/2,0,0])
}

export function cleanBench(b:Build){
  monitor(b)
  underside(b)
  for(const s of pair){
    b.box([s*.218,-.144,-.263],[.014,.892,.552],m.tungsten,'metal')
    b.box([s*.217,-.144,.004],[.015,.892,.027],m.shell)
    for(let i=-7;i<=7;i++)screw(b,s*.217,-.144+i*.056,.018,.00347)
    for(const y of [.264,-.184,-.553]){
      b.box([s*.204,y,-.272],[.015,.025,.512],steel,'metal')
      b.box([s*.201,y,-.274],[.009,.012,.504],m.iron,'metal')
    }
  }
  b.box([0,-.14,-.53],[.44,.89,.021],m.iron,'metal')
  const focus:XYZ=[-.038,.014,-.189]
  // The slide has no rotation. Placing its local origin at the centre
  // of the specimen lets the camera follow without a second anchor.
  b.part({name:'Clean bench',labels:['Extend bench','Stow bench'],pivot:focus,axis:[0,0,1],
    shift:[0,0,.333],angle:0,seconds:1.003},d=>{
    for(const s of pair)for(const y of [.264,-.184,-.553]){
      d.box([s*.188,y,-.235],[.009,.014,.463],0xb4bab7,'metal')
      d.box([s*.191,y,-.215],[.004,.007,.424],m.iron,'metal')
    }
    for(const [y,h,upper] of [[.051,.456,true],[-.384,.376,false]] as const){
      d.at([0,y,0],()=>{
        for(const s of pair)benchSide(d,s,h,upper)
        d.box([0,0,-.486],[.371,h,.014],m.aluminum,'metal')
        d.box([0,-h*.5+.003,-.238],[.361,.012,.485],steel,'metal')
        benchFront(d,h,upper)
        if(!upper)transfer(d)
      })
    }
    d.box([0,-.186,-.239],[.368,.021,.49],m.ceramic,'metal')
    d.box([0,-.186,.019],[.321,.017,.046],iron,'metal')
    legend(d,[0,-.186,.04268],.153,.013,'CB  /  CLEAN BENCH')
    d.at([0,.277,-.239],()=>{
      rim(d,[0,0,.009],.369,.489,.026,.032,.023,m.ceramic,'paint',4)
      rim(d,[0,.084,.01],.331,.279,.032,.009,.023,m.gun,'rubber',4)
      rim(d,[0,.084,.013],.336,.286,.033,.007,.023,steel,'metal',4)
      d.box([0,.084,.004],[.324,.266,.007],0xcfe0ed,'instrumentGlass')
      d.box([0,-.133,.002],[.322,.161,.012],m.ceramic,'paint')
      for(const s of pair){
        for(let j=-3;j<=3;j++)screw(d,.171*s,.054*j,.009,.0036)
        for(let j=-2;j<=2;j++)screw(d,.064*j,.234*s,.009,.0036)
      }
      stock(d,[-.076,-.115,.009],.086,9)
      vent(d,[.07,-.157,.008],.103,.076,true)
    },[-Math.PI/2,0,0])
    optics(d)
    d.at(focus,()=>garden(d))
  })
}
