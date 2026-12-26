import {feed} from '../../../src/station/lab-feed'
import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {dataSocket,port,toggle} from './ports'
import {hole,sheet,stamp} from './punch'
import {rim} from './shell'
import {line} from './lines'
import {Routing} from './routing'
import {wrap} from './wrapping'
import {holder} from './elf-holder'

const pair=[-1,1]
const iron=0x56534d,enclosure=0x827566,dull=0x76695d,black=0x1b1d20
const tan=0xd4d1c3

function frame(b:Build){
  // Main equipment chassis and cartridge receiver. The punched centre
  // and the two guide rails share the axis of the travelling cartridge.
  b.box([0,0,-.678],[.845,.54,.013],black,'metal')
  for(const s of pair){
    b.box([s*.427,0,-.379],[.019,.549,.623],dull,'metal')
    b.box([0,s*.266,-.394],[.839,.021,.565],iron,'metal')
    b.box([s*.393,0,-.597],[.055,.525,.112],0x262729,'metal')
    b.box([s*.346,0,-.381],[.024,.543,.513],0x68645d,'metal')
    cover(b,[s*.411,0,-.044],.042,.541,.07,enclosure,'metal')
    cover(b,[0,s*.274,-.064],.857,.024,.052,dull,'metal')
    b.box([s*.283,0,-.476],[.097,.539,.352],m.iron,'metal')
    for(let j=-5;j<=5;j++){
      screw(b,s*.41,.048*j,-.044,.004)
      b.detail(()=>screw(b,.068*j,s*.274,-.064,.00346))
    }
    for(const k of pair){
      b.box([s*.37,k*.239,-.099],[.036,.103,.064],dull,'metal')
      b.disc([s*.37,k*.213,-.063],.012,.021,m.tungsten,'metal',8)
      screw(b,s*.37,k*.213,-.052)
    }
  }
  rim(b,[-.016,.028,-.198],.65,.421,.029,.031,.148,0x343536,'metal',4)
  b.at([-.062,0,-.21],()=>{
    const shape=sheet(.377,.369,.019)
    hole(shape,0,0,.093)
    stamp(b,shape,0,.022,iron,'metal',22)
    studs(b,[0,0,0],.333,.326,false,.006)
    b.detail(()=>{
      for(const s of pair){
        for(let j=-3;j<=3;j++)screw(b,.044*j,.169*s,0,.004)
        b.box([s*.165,.002,.002],[.008,.24,.014],m.nickel,'metal')
      }
    })
  })
  for(const s of pair){
    for(let j=0;j<3;j++){
      const y=(j-1)*.144
      cover(b,[s*.299,y,-.238],.142,.142,.259,0x3f4040,'metal')
      dataSocket(b,[s*.299,y,-.237],.058,15)
    }
    for(const k of pair){
      const x=s*.293
      b.box([x,k*.229,-.35],[.189,.056,.26],black,'metal')
      b.box([x,k*.239,-.171],[.181,.037,.113],iron,'metal')
      b.detail(()=>studs(b,[x,k*.24,-.114],.125,.023,false,.0037))
    }
  }
  // Power and gas distribution across the lower tray.
  cover(b,[-.01,-.191,-.135],.589,.135,.154,dull,'metal')
  cover(b,[-.01,-.225,-.117],.566,.061,.031,enclosure,'metal')
  for(let j=0;j<9;j++){
    const x=-.248+j*.059
    if(j!==2&&j!==5&&j!==6)port(b,[x,-.224,-.117],.0118,j===4?'signal':'blank')
    legend(b,[x,-.245,-.11585],.033,.008,'F50'+(j+1),'foil')
  }
  for(const s of pair){
    const x=s<0?-.283:.246
    cover(b,[x,0,-.148],s<0?.172:.245,.34,.114,enclosure,'metal')
    studs(b,[x,0,-.148],s<0?.151:.221,.317,false,.0034)
    for(let j=0;j<3;j++){
      const y=.12-j*.106
      cover(b,[x,y,-.139],s<0?.146:.198,.092,.011,dull,'metal')
      studs(b,[x,y,-.139],s<0?.133:.184,.079,true,.0034)
      for(const k of pair){
        const dx=x+k*(s<0?.035:.05)
        legend(b,[dx,y+.033,-.13855],.036,.009,'J00'+(j*2+(k>0?1:2)), 'foil')
      }
    }
  }
  cover(b,[-.022,.199,-.197],.436,.098,.341,0x303030,'metal')
  vent(b,[-.036,.195,-.195],.119,.06,true)
  for(const s of pair){
    b.box([s*.239,.202,-.159],[.016,.092,.131],dull,'metal')
    b.box([s*.246,-.173,-.134],[.019,.184,.059],enclosure,'metal')
    for(let i=-2;i<=2;i++)screw(b,s*.245,-.174+i*.034,-.103,.0039)
  }
  warning(b,[.079,.2,-.196],.057,'hot')
  stock(b,[-.169,.205,-.1964],.069,7)
}

function harness(b:Build){
  const routing=new Routing((p,r)=>{
    p.z=Math.min(p.z,-.001-r)
    const d=Math.hypot(p.x+.062,p.y)
    if(d<.083+r){
      p.x=(p.x+.062)*(.083+r)/d-.062
      p.y*=(.083+r)/d
    }
  })
  type Options=NonNullable<Parameters<typeof line>[3]>
  const wire=(guide:XYZ[],r:number,spec:Options)=>{
    routing.add(guide,r*(spec.jacket==='loom'?1.192:1.05),path=>line(b,path,r,spec))
  }
  const gas=(u:XYZ,v:XYZ,via:XYZ[],r:number,spec:Options)=>{
    const ends=[u,v].map((p,i)=>{
      port(b,p,r*1.69,'hose',i?-1:1)
      return [p[0],p[1],p[2]+4.81*r] as XYZ
    })
    wire([ends[0],...via,ends[1]],r,spec)
  }
  const at=(x:number,y:number):XYZ=>[x,y,-.139]
  const leads:[XYZ,XYZ,XYZ[],number,string][]=[
    [at(.296,.12),at(-.248,.12),[
      [.287,.123,-.063],[.222,.129,-.049],[.141,.18,-.068],[.035,.226,-.074],
      [-.118,.214,-.089],[-.218,.182,-.07],[-.246,.147,-.062],
    ],.0146,'J001'],
    [at(.196,.12),[.157,.199,-.197],[
      [.17,.117,-.056],[.11,.14,-.045],[.097,.179,-.075],[.151,.196,-.117],
    ],.0128,'J002'],
    [at(.296,.014),at(.196,-.092),[
      [.263,.027,-.043],[.217,.016,-.022],[.178,-.052,-.039],[.184,-.088,-.066],
    ],.0172,'J003'],
    [at(.196,.014),[.105,-.224,-.117],[
      [.161,.025,-.082],[.112,.028,-.044],[.073,-.043,-.027],[.09,-.124,-.024],[.115,-.194,-.034],
    ],.014,'J004'],
    [at(.296,-.092),[.046,-.224,-.117],[
      [.285,-.098,-.037],[.24,-.171,-.023],[.162,-.188,-.032],[.079,-.17,-.064],[.047,-.199,-.038],
    ],.0176,'J005'],
    [at(-.248,.014),at(-.318,-.092),[
      [-.237,.024,-.058],[-.21,-.012,-.026],[-.234,-.082,-.024],[-.295,-.111,-.037],[-.322,-.101,-.056],
    ],.0152,'J006'],
    [at(-.248,-.092),[-.13,-.224,-.117],[
      [-.247,-.082,-.069],[-.193,-.082,-.052],[-.134,-.131,-.049],[-.128,-.191,-.03],
    ],.0138,'J007'],
  ]
  for(const [i,[a,c,via,r,tag]] of leads.entries()){
    const size=1.188*r
    port(b,a,size,'hose',1)
    port(b,c,size,'hose',-1)
    const begin=(p:XYZ):XYZ=>[p[0],p[1],p[2]+size*2.78]
    b.disc([a[0],a[1],a[2]+size*1.292],size*1.052,.005,i%3===0?m.blue:0x979994,'metal',12)
    routing.add([begin(a),...via,begin(c)],r+.0018,path=>wrap(b,path,r,i===1||i===4?0xc4bfb1:i===2?m.tape:tan,tag))
  }
  // Stainless gas supplies and a pair of fine sensor cables, laid
  // above the large white jackets but clear of the extraction path.
  gas(at(-.318,.12),[-.206,.198,-.197],[
    [-.353,.128,-.057],[-.342,.193,-.026],[-.276,.237,-.041],[-.216,.218,-.075],
  ],.0087,{jacket:'braid',ties:[.233,.77],tags:[[.422,'GAS 1']]})
  gas(at(-.318,.014),[-.169,.179,-.197],[
    [-.377,.021,-.068],[-.372,.071,-.037],[-.268,.084,-.024],[-.201,.154,-.054],[-.169,.176,-.112],
  ],.0075,{jacket:'braid',tags:[[.48,'serial']]})
  for(const [j,y] of [-.069,-.017,.029].entries()){
    const x=.369-.006*j,z=-.182
    b.box([x,y,z-.011],[.036,.044,.053],enclosure,'metal')
    port(b,[x,y,z+.016],.009,'plug',1)
    const route:XYZ[]=j===2?
      [[.379,.134,-.109],[.305,.212,-.095],[.261,.24,-.054],[.136,.241,-.032],[-.094,.153,-.021],
        [-.24,.106,-.031],[-.32,.069,-.059],[-.39,.083,-.121],[-.369,.121,-.213]]:
      [[.375,.055*j-.136,-.088],[.324,-.228+j*.043,-.032],[.164,-.247+j*.039,-.02],
        [.002,-.185+j*.049,-.018],[-.126,-.159+j*.044,-.023],[-.27,-.219+j*.039,-.013],
        [-.37,-.181+j*.049,-.043],[-.377,-.07+.04*j,-.125],[-.368,-.058+j*.05,-.212]]
    const end=route[route.length-1]
    b.box([end[0],end[1],end[2]-.026],[.062,.039,.036],m.nickel,'metal')
    port(b,[end[0],end[1],end[2]-.022],.009,'plug',-1)
    wire([[x,y,z+.041],...route],j===1?.0045:.0068,{
      jacket:j===1?'braid':'loom',tags:[[.139,'J30'+j],[.516,'serial'],[.867,'J20'+j]],
      ties:[.091,.194,.311,.448,.636,.873],tie:j===1?iron:m.shell,
    })
  }
  for(const s of pair){
    const low=s===-1
    const a:XYZ=[low?-.389:.397,-.207,-.128]
    const c:XYZ=[low?-.358:.381,.205,-.114]
    b.box([a[0],a[1],a[2]-.019],[.058,.045,.089],dull,'metal')
    b.box([c[0],c[1],c[2]-.018],[.035,.049,.061],dull,'metal')
    b.rod([a[0],a[1],a[2]],[a[0],a[1],a[2]+.051],.014,m.nickel,'metal')
    b.rod([c[0],c[1],c[2]],[c[0],c[1],c[2]+.041],.014,m.nickel,'metal')
    wire([[a[0],a[1],a[2]+.05],[s*.372,-.167,-.043],[s*.301,-.084,-.012],[s*.295,.026,-.012],
      [s*.315,.148,-.021],[c[0],c[1],c[2]+.041]],.0041,{color:low?m.seal:0xb5a495,ties:[.293,.86],tags:[[.468,'serial']]})
  }
  const {gap,which}=routing.render()
  if(gap<0)throw Error('ELF harness contact at '+which)
}

export function furnaceHardware(b:Build){
  frame(b)
  harness(b)
  holder(b)
  cover(b,[.17,-.274,-.0519],.277,.021,.014,m.nickel,'metal',.003)
  legend(b,[.17,-.274,-.0511],.264,.016,'ELECTROSTATIC LEVITATION FURNACE','foil')
}

export function furnaceDisplay(b:Build){
  // A compact monitor clamped below the bench, displaying a slowed
  // replay of the experiment even while the cartridge is out.
  const x=-.185,y=-.201,z=.122
  b.box([x,y,.056],[.184,.163,.077],m.gun,'metal')
  b.at([x,y,z],()=>{
    cover(b,[0,0,.016],.422,.276,.062,0x292d31,'rubber',.012)
    cover(b,[0,0,.021],.412,.261,.012,black,'rubber')
    b.display([0,.006,.02165],.374,.225,feed.furnace)
    for(const s of pair)for(const k of pair){
      screw(b,s*.197,k*.119,.021,.0028,true)
      b.box([s*.125,k*.137,-.018],[.041,.011,.058],m.nickel,'metal')
      screw(b,s*.125,k*.137,.011,.003)
    }
    led(b,.179,-.119,.021,true,0xb7db68,.0027)
    legend(b,[-.1,-.119,.02161],.133,.013,'ELF    MONITOR','dark')
    for(let j=0;j<4;j++)b.box([.102+j*.018,-.118,.022],[.013,.008,.005],0x606261,'rubber')
    b.box([.214,.014,0],[.019,.078,.052],iron,'metal')
    b.detail(()=>{
      for(let j=0;j<12;j++)b.box([-.198,-.044+j*.0094,.0216],[.009,.004,.0017],m.black,'rubber')
    })
  },[-.047,-.087,-.021])
  for(let j=0;j<2;j++){
    const a:XYZ=[x+.217,y+.029-j*.031,z+.019]
    const end:XYZ=[.092,-.132+.044*j,.017]
    port(b,end,.01,'plug')
    b.rod(a,[a[0]+.026,a[1],a[2]],.008,iron,'rubber',8)
    line(b,[[a[0]+.024,a[1],a[2]],[.085+j*.026,y+.016,.143],[.111+j*.029,-.131+j*.049,.095],
      [end[0],end[1],end[2]+.026]],.0039,{color:j?black:m.tape,ties:[.191],tags:[[.594,'ELF']]})
  }
  b.at([-.306,-.607,.05],()=>{
    cover(b,[0,0,.004],.285,.135,.044,black,'metal')
    vent(b,[-.017,.008,.006],.138,.054,true)
    toggle(b,[-.109,.009,.006],.008,true)
    b.disc([.094,.004,.019],.019,.035,m.gun,'metal',12)
    b.disc([.094,.004,.046],.014,.031,0xc59e32,'rubber',14)
    stock(b,[-.061,-.045,.0046],.066,13)
  })
}
