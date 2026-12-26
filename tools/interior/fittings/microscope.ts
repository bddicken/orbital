import {Build,TAU,X,Y,type XYZ} from '../mesh'
import {cover,latch,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {dataSocket,port,selector} from './ports'
import {line,patch,plumbing} from './lines'
import {rim,scienceBay,junction} from './shell'

const pair=[-1,1],brass=0xae8854,champagne=0xc7b18d,alloy=0x9c9381
// The Light Microscopy Module is set up vertically over the optical
// bench in the operating position. NTRS 20210017527 p.9 and crew views
// ISS065-E-257486 and ISS034-E-056144 locate the window and patch leads.
function sample(b:Build){
  b.at([.057,.094,.099],()=>{
    const width=.497,height=.235
    rim(b,[0,0,.171],width,height,.058,.022,.188,champagne)
    rim(b,[0,0,.181],width+.009,height+.009,.061,.021,.033,0xc6c5bc)
    rim(b,[0,0,.175],width-.03,height-.03,.048,.009,.006,m.seal,'rubber')
    b.box([0,0,.169],[width-.045,height-.038,.003],0xe3effc,'instrumentGlass')
    b.box([0,0,.003],[width-.006,height-.006,.021],m.gun,'metal',.014)
    b.box([0,.093,.101],[.308,.008,.084],m.tungsten,'metal')
    b.box([0,.088,.13],[.235,.005,.013],0xb4d5ff,'lamp')
    // Illuminator, objective, black translating stage and sample cell.
    for(const s of pair){
      b.rod([-.172,s*.073,.045],[.183,s*.073,.045],.009,m.nickel,'metal')
      b.box([s*.155,0,.041],[.032,.169,.044],brass,'metal',.004)
      b.box([s*.155,0,.061],[.024,.143,.013],m.iron,'metal')
      for(const j of pair)b.disc([s*.155,j*.058,.071],.0072,.007,m.silver,'metal',9)
      b.rod([.021*s,-.097,.101],[.021*s,-.008,.101],.011,m.aluminum)
    }
    b.rod([.012,.073,.095],[.012,.093,.095],.056,m.gun,'metal',20)
    b.rod([.012,.043,.095],[.012,.079,.095],.028,m.aluminum,'metal',16)
    b.rod([.012,.023,.095],[.012,.049,.095],.016,m.iron,'metal',16)
    b.rod([.012,.017,.095],[.012,.027,.095],.011,0xc8a869,'metal',16)
    cover(b,[0,-.056,.128],.092,.086,.056,m.iron,'metal')
    b.box([.007,-.031,.102],[.245,.018,.097],m.black,'metal',.002)
    b.box([.007,-.016,.106],[.216,.013,.086],champagne,'metal')
    b.box([.017,.001,.102],[.13,.021,.066],0x293646,'metal',.003)
    b.box([.017,.011,.102],[.11,.0044,.06],0xc5e6ef,'window')
    // Side carriage and feed screw. Seen in profile through the glass.
    for(const s of pair){
      b.rod([s*.036,-.011,.093],[s*.19,-.011,.093],.008,m.nickel)
      cover(b,[.127*s,-.011,.141],.059,.039,.064,0x444e61,'metal')
      b.disc([s*.127,-.011,.145],.015,.014,m.silver,'metal',12)
      screw(b,s*.127,-.011,.153,.0056,true)
      b.detail(()=>{
        for(let j=0;j<8;j++)b.rod([s*(.157+.003*j),-.011,.093],[s*(.158+.003*j),-.011,.093],.009,m.silver,'metal',9)
      })
    }
    line(b,[[-.222,.041,.061],[-.181,.026,.118],[-.101,.033,.141],
      [-.034,.019,.144],[.089,-.028,.146],[.175,-.054,.103],[.211,-.064,.052]],
    .0063,{jacket:'loom',color:m.seal,leads:[0x98462a,0xf0eddb,m.gun,m.black],ties:[.196,.34,.67]})
    for(const s of pair){
      for(let k=-2;k<=2;k++)screw(b,.086*k,.111*s,.181,.0047)
      for(let k=-1;k<=1;k++)screw(b,.244*s,k*.061,.181,.0047)
      b.box([s*.244,0,.092],[.033,.149,.106],m.bone,'metal',.006)
      for(let j=-2;j<=2;j++){
        const at:XYZ=[s*.251,.032*j,.112]
        b.rod(at,[s*.274,.032*j,.112],.0063,m.aluminum)
        b.detail(()=>b.rod([s*.269,.032*j,.112],[s*.279,.032*j,.112],.0076,m.nickel,'metal',6))
      }
    }
    b.detail(()=>{
      for(const s of pair)for(const i of pair)screw(b,.218*s,.097*i,.181,.0046)
      for(const s of pair){
        b.box([.17*s,-.135,.153],[.029,.049,.019],m.aluminum,'metal',.005)
        screw(b,.17*s,-.144,.164,.0073,true)
      }
    })
  })
}

function optics(b:Build){
  // Trinocular head and camera at the top of the stack.
  b.box([.039,.502,.066],[.116,.465,.096],0x3a3b38,'metal')
  b.box([.039,.525,.126],[.078,.411,.035],m.tungsten,'metal')
  for(const s of pair){
    b.rod([.039+s*.052,.258,.12],[.039+s*.052,.659,.12],.0068,m.silver)
    for(const y of [.67,.539,.423])screw(b,.039+s*.023,y,.145,.005)
  }
  b.at([.026,.242,.139],()=>{
    b.box([0,0,0],[.338,.044,.195],alloy,'metal',.004)
    b.box([0,.021,0],[.287,.023,.197],m.bone,'paint',.004)
    b.rod([0,.026,0],[0,.081,0],.093,0xc4bda9,'metal',28)
    b.rod([0,.043,0],[0,.049,0],.095,m.iron,'metal',28)
    for(const i of pair){
      b.box([.088*i,.099,0],[.054,.131,.14],m.shell,'paint',.012)
      b.box([.088*i,.103,.076],[.041,.092,.009],m.aluminum,'metal')
      for(const s of pair)screw(b,.088*i,.105+.034*s,.082,.0036)
    }
    cover(b,[0,.094,.08],.137,.109,.138,m.shell,'paint',.021)
    cover(b,[0,.095,.087],.083,.069,.013,0xae8749,'metal',.005)
    stock(b,[0,.095,.08745],.062,20)
    b.rod([0,.143,0],[0,.224,0],.042,m.gun,'metal',20)
    for(const y of [.151,.182,.212])b.rod([0,y,0],[0,y+.009,0],.044,m.aluminum,'metal',22)
    b.rod([0,.218,0],[0,.28,0],.039,m.aluminum,'metal',18)
    cover(b,[0,.271,.052],.095,.115,.108,0x413f3a,'metal')
    cover(b,[0,.317,.058],.097,.039,.116,m.iron,'metal')
    cover(b,[0,.279,.063],.078,.072,.014,0xa59470,'metal')
    studs(b,[0,.278,.063],.059,.056)
    stock(b,[0,.278,.0634],.05,6)
    port(b,[0,.32,.059],.011,'blank')
    b.detail(()=>{
      for(let j=0;j<14;j++){
        const t=j/14*TAU
        b.rod([.088*Math.sin(t),.049,.088*Math.cos(t)],
          [.088*Math.sin(t),.066,.088*Math.cos(t)],.0038,m.aluminum)
      }
    })
  })
  b.box([-.199,.299,.147],[.211,.132,.121],m.bone,'paint',.015)
  b.box([-.195,.338,.148],[.235,.019,.149],champagne,'metal')
  selector(b,[-.143,.293,.209],.03,-.922)
  stock(b,[-.244,.315,.209],.067,19)
  b.rod([.203,.21,.162],[.203,.283,.162],.013,m.aluminum,'metal',12)
  b.rod([.203,.241,.162],[.203,.257,.162],.021,brass,'metal',12)
  b.box([.23,.281,.158],[.118,.021,.071],champagne,'metal',.006)
  port(b,[.246,.283,.196],.011,'blank')
}

function controller(b:Build){
  // Face of the gold anodized LMM control box and transverse rails.
  b.box([-.031,-.074,.125],[.638,.044,.257],champagne,'metal',.007)
  b.box([.039,-.051,.161],[.473,.014,.209],alloy,'metal',.004)
  b.box([-.161,-.214,.104],[.15,.231,.157],alloy,'metal',.009)
  b.rod([-.19,-.19,.18],[-.19,-.096,.18],.043,alloy,'metal',18)
  b.rod([-.19,-.176,.18],[-.19,-.135,.18],.044,m.aluminum,'metal',18)
  b.box([-.195,-.22,.213],[.035,.094,.045],m.aluminum,'metal')
  latch(b,-.195,-.247,.235,1.448,.019)
  cover(b,[-.155,-.207,.2073],.027,.07,.026,champagne,'metal',.004)
  b.at([-.155,-.207,.208],()=>legend(b,[0,0,0],.062,.021,'LOCK','foil'),[0,0,-Math.PI/2])
  b.at([.049,-.243,.117],()=>{
    cover(b,[0,0,.112],.261,.283,.193,0xa18964,'metal',.009)
    cover(b,[0,0,.116],.244,.265,.035,champagne,'metal',.012)
    for(const s of pair){
      cover(b,[s*.055,-.066,.119],.102,.099,.009,0x917550,'metal',.005)
      cover(b,[s*.055,-.066,.12],.094,.089,.004,0xae8f65,'metal',.003)
      for(const y of [-.09,0,.09])screw(b,s*.122,y,.113,.0034)
      for(const j of pair){
        const x=s*.043,y=.054+j*.028
        cover(b,[x,y,.121],.082,.055,.009,brass,'metal',.003)
        cover(b,[x,y,.123],.072,.045,.008,0xbdb9aa,'metal',.002)
        b.detail(()=>{
          for(let k=-4;k<=4;k++){
            b.box([x+.007*k,y,.124],[.003,.041,.002],alloy,'metal')
          }
          b.box([x,y,.125],[.058,.002,.002],m.shell,'metal')
          screw(b,s*.095,y,.121,.00288)
        })
      }
    }
    rim(b,[0,.051,.126],.202,.132,.011,.007,.011,champagne,'metal',3)
    stock(b,[-.055,-.049,.12037],.082,12)
    warning(b,[.055,-.077,.12039],.056,'data')
    legend(b,[0,.127,.1164],.16,.011,'LMM CONTROL BOX','foil')
    // The plugs point across the rack instead of out at the viewer.
    b.face([-.129,0,.04],X.clone().negate(),Y,()=>{
      cover(b,[0,0,.015],.131,.245,.018,m.aluminum,'metal')
      for(let j=0;j<4;j++){
        port(b,[.021,.088-j*.055,.015],.0136,j<2?'blank':'plug')
        b.detail(()=>legend(b,[-.029,.087-j*.055,.01552],.039,.014,'JCB '+(11+j),'foil'))
      }
    })
  })
  for(const s of pair){
    const x=.052+.092*s
    b.rod([x,-.443,.152],[x,-.384,.152],.031,m.nickel,'metal',12)
    b.rod([x,-.431,.152],[x,-.416,.152],.033,brass,'metal',8)
    b.box([x,-.411,.143],[.037,.024,.047],m.iron,'metal')
  }
  plumbing(b,[[.144,-.418,.152],[.144,-.455,.152],[.209,-.455,.152],
    [.239,-.455,.103],[.311,-.455,.103],[.311,-.339,.103],[.279,-.339,.103]],.012,alloy)
}

function harness(b:Build){
  const heavy={jacket:'loom' as const,color:0x201f20,leads:[m.black,m.seal,0x292927,0x28282b,0x181a1b]}
  const p=[-.279,.12,.198] as XYZ
  cover(b,p,.123,.442,.161,0xbaad93,'metal',.013)
  cover(b,[p[0],p[1],.214],.107,.437,.018,m.bone,'paint',.008)
  warning(b,[-.298,.311,.21442],.044,'data')
  for(let i=0;i<4;i++)b.detail(()=>legend(b,[-.248,.273-.102*i,.21446],.039,.01,'JEP '+(i+1),'foil'))
  for(const i of [0,1,2,3]){
    const x=-.379+i*.064,y=-.653
    const px=-.282,py=.272-.101*i
    const loop=-.346-.015*(3-i)
    patch(b,[px,py,.214],[x,y,.071],[
      [px-.02,py-.022,.294],[loop,py-.109,.298-.021*i],[loop-.021,-.145-.027*i,.241-.011*i],
      [loop-.018,-.389,.211-.02*i],[x+.017,-.543,.223-.016*i],[x,-.628,.163],
    ],i===3?.008:.0116,i===3?{jacket:'braid',tags:[[.803,'JF PC3']]}:
      {...heavy,ties:[.272,.59,.713],tags:[[.212,'serial'],[.762,'JEPC '+(i+11)]],index:6+i})
  }
  patch(b,[-.122,.514,.094],[.254,.42,.069],[
    [-.102,.544,.193],[.019,.537,.269],[.173,.436,.227],[.254,.388,.161],
  ],.0077,{...heavy,tags:[[.25,'J14   P1']],ties:[.599,.713]})
  for(const [i,x] of [-.123,-.059].entries()){
    // Follow the bent jumpers from the controller down to JEPC15/16.
    const y=-.265-.055*i
    line(b,[[-.13,y,.178],[-.17,y-.016,.187],[-.201,y-.052,.186],[-.154,-.458,.189],
      [.169,-.5-i*.033,.211],[.246,-.568-i*.02,.211],[.081,-.604,.214],
      [x,-.555,.192],[x,-.624,.149],[x,-.653,.119]],
    .0095,{...heavy,ties:[.14,.216,.387,.698,.848],tags:[[.275,'serial'],[.735,'JCB '+(13+i)]],index:12+i})
    port(b,[x,-.653,.071],.0189,'plug')
  }
  for(let i=0;i<2;i++){
    patch(b,[.382,-.655-i*.07,.071],[-.308+.064*i,-.722,.071],[
      [.369,-.644-i*.083,.146],[.24,-.736+.025*i,.176],[.019,-.709+.026*i,.17+.02*i],
      [-.076,-.683-.027*i,.16+.019*i],[-.244+.045*i,-.738,.164],
    ],.0076,{...heavy,tags:[[.26,'serial'],[.62,'JFC '+(7+i)]],ties:[.204,.483,.819],index:i})
  }
  // Camera line clipped to the top of the optical stage.
  port(b,[-.122,.514,.049],.019,'plug')
  port(b,[.254,.42,.023],.0164,'plug')
  line(b,[[-.08,.63,.091],[-.033,.607,.171],[.041,.565,.221],[.037,.473,.258],
    [-.091,.409,.266],[-.217,.358,.272],[-.246,.311,.287],[-.314,.106,.31],
    [-.291,-.145,.311],[-.322,-.356,.241],[-.311,-.49,.218],[-.24,-.601,.145]],
  .0058,{...heavy,tie:0x97452d,ties:Array.from({length:16},(_,i)=>.13+i*.05),
    tags:[[.323,'serial'],[.719,'LMM  07']]})
  for(const p of [[-.08,.63,.019],[-.242,-.6,.058]] as XYZ[])port(b,p,.0154,'plug')
  line(b,[[-.08,.63,.059],[-.089,.629,.077],[-.08,.63,.092]],.006,heavy)
  line(b,[[-.24,-.601,.145],[-.238,-.583,.122],[-.242,-.6,.098]],.006,heavy)
  for(const s of pair){
    line(b,[[s*.41,.68,.041],[s*.385,.594,.113],[s*.299,.549,.147],
      [s*.236,.46,.169],[s*.149,.44,.235],[s*.047,.43,.225],[s*.041,.475,.141]],
    .006,{color:0x202021,tags:[[.33,'serial']],index:17+s})
    port(b,[s*.409,.68,.036],.011,'plug')
  }
}

export function microscope(b:Build,w:number,h:number){
  scienceBay(b,'Light Microscopy Module',w,h,()=>{
    cover(b,[-.11,.497,.046],.542,.487,.037,0x89877e,'metal')
    cover(b,[-.234,.653,.052],.137,.053,.008,m.gun,'metal')
    legend(b,[-.234,.659,.05242],.117,.022,'FIR  /  LMM','black')
    stock(b,[-.234,.639,.05246],.058,8)
    dataSocket(b,[-.299,.554,.047],.069,15)
    dataSocket(b,[-.299,.475,.047],.069,15)
    warning(b,[.127,.626,.0465],.064,'data')
    b.box([0,.761,.108],[.869,.043,.173],brass,'metal',.01)
    for(const s of pair)b.box([s*.183,.725,.136],[.294,.031,.113],champagne,'metal',.004)
    b.box([0,.804,.104],[.837,.064,.127],0xd7d2c4,'soft',.019)
    sample(b)
    optics(b)
    controller(b)
    junction(b,[0,1,2,3,4,5,7,8,12,13])
    harness(b)
    b.box([-.441,.437,.087],[.025,.266,.051],m.blue,'metal',.007)
  })
}
