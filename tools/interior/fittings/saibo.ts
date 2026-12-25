import {Build,TAU,type XYZ} from '../mesh'
import {cover,grab,latch,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock,warning} from './markings'
import {dataSocket,port,status,toggle} from './ports'
import {line,patch} from './lines'
import {annulus} from './rings'
import {rim} from './shell'
import {rotor} from './centrifuge'
import {cleanBench} from './clean-bench'

const pair=[-1,1]
const red=0x9b4429,door=0xdcd7c6,wall=0xc3a397,aluminum=0xb5b6af
const black=0x1b1e1f

function chamber(b:Build){
  b.box([0,0,-.548],[.462,.477,.012],m.tungsten,'metal')
  cover(b,[0,0,-.539],.435,.461,.009,wall,'paint')
  for(const s of pair){
    b.box([s*.219,0,-.267],[.026,.474,.542],0xb9998c)
    b.box([0,s*.226,-.267],[.417,.023,.542],wall)
    b.box([s*.202,0,-.502],[.008,.431,.035],m.nickel,'metal')
    b.box([0,s*.213,-.512],[.411,.004,.015],aluminum,'metal')
    b.box([s*.217,0,-.002],[.029,.477,.023],m.deck)
    b.box([0,s*.228,-.002],[.416,.027,.019],m.deck)
    b.detail(()=>{
      for(let j=-4;j<=4;j++){
        screw(b,.046*j,.23*s,.011,.0025)
        screw(b,.223*s,.046*j,.011,.0025)
      }
    })
  }
  rim(b,[0,0,.011],.46,.48,.011,.018,.016,m.aluminum,'metal',3)
  rim(b,[0,0,.014],.432,.45,.012,.009,.011,red,'rubber',3)
  // Leave clearance across the soft seals and the full hinge sweep.
  for(const k of pair){
    const y=.166*k
    b.box([-.222,y,.013],[.021,.071,.015],m.aluminum,'metal')
    for(const j of pair){
      const py=y+.027*j
      b.box([-.222,py,.027],[.012,.015,.019],m.nickel,'metal')
      b.rod([-.222,py-.008,.036],[-.222,py+.008,.036],.0066,m.silver,'metal',10)
    }
  }
  b.box([0,.212,-.114],[.249,.005,.031],m.nickel,'metal')
  b.box([0,.209,-.114],[.217,.003,.023],0xdac8b7,'growLight')
  b.at([0,.2068,-.114],()=>b.diffuser([0,0,0],.216,.022,.015,[1,.852,.704],true),[Math.PI/2,0,0])
}

function access(b:Build,name:string,upper:boolean){
  const axis:XYZ=[-.222,0,.036]
  b.part({name,pivot:axis,axis:[0,1,0],angle:-1.594,
    shift:[0,0,0],seconds:.848,labels:upper?['Open stack','Close stack']:['Open centrifuge','Close centrifuge']},d=>{
    cover(d,[.005,0,.051],.439,.463,.028,0xb5a170,'paint',.012)
    cover(d,[.005,0,.057],.439,.463,.017,door)
    for(const s of pair){
      const y=s*.166
      d.rod([-.222,y-.017,.036],[-.222,y+.017,.036],.0076,m.nickel,'metal',12)
      d.box([-.202,y,.039],[.04,.03,.016],aluminum,'metal')
      d.box([-.161,y,.059],[.093,.023,.005],aluminum,'metal')
      for(const k of pair)screw(d,-.177+.028*k,y,.0615,.0032)
      d.box([0,s*.144,.0579],[.429,.004,.002],0xb8b29d)
      for(let j=-2;j<3;j++)screw(d,j*.09,.217*s,.057,.0029)
    }
    d.at([0,0,.0234],()=>{
      cover(d,[0,0,.004],.41,.427,.008,0xd3b6a8)
      rim(d,[0,0,.006],.418,.432,.014,.008,.005,0xb9988a,'rubber',4)
      d.disc([.129,.128,.008],.017,.008,0xb68f45,'metal',12)
      d.disc([.129,.128,.012],.011,.004,m.seal,'rubber',12)
      d.box([-.143,0,.011],[.042,.089,.012],m.aluminum,'metal')
      d.box([-.144,0,.015],[.037,.053,.009],0xa34b32)
      for(const s of pair)screw(d,-.144,.034*s,.017,.0038)
      d.cable([[.13,.127,.014],[.128,.065,.019],[.105,-.067,.012],[.029,-.114,.01],[-.116,-.094,.011],[-.143,-.001,.018]],
        .0019,door,'rubber',23)
      d.box([.107,-.081,.009],[.026,.036,.009],0xad8955,'metal')
      d.box([-.057,-.109,.013],[.019,.044,.006],door,'soft')
    },[0,Math.PI,0])
    const px=.121
    d.disc([px,.089,.058],.022,.004,0xa09d93,'metal',15)
    d.disc([px,.089,.062],.019,.008,m.tungsten,'rubber',18)
    d.disc([px,.089,.067],.014,.003,m.nickel,'metal',12)
    d.box([-.064,.047,.058],[.049,.044,.003],m.shell)
    studs(d,[-.064,.047,.06],.038,.032,false,.0029)
    d.box([.171,0,.062],[.047,.282,.011],m.aluminum,'metal')
    for(const s of pair){
      d.box([.171,.131*s,.063],[.092,.025,.011],m.nickel,'metal')
      for(const k of pair)screw(d,.168+k*.029,.131*s,.069,.00366)
    }
    grab(d,[.153,0,.067],.217,.034,.009,m.tungsten,true)
    latch(d,.115,-.076,.06,.428)
    d.disc([.088,-.076,.063],.013,.006,m.seal,'rubber',15)
    d.disc([.088,-.076,.068],.011,.004,0xcbb79b,'metal',15)
    d.box([.082,-.076,.071],[.01,.002,.001],m.black)
    legend(d,[-.022,.188,.05763],.201,.025,upper?'MICROGRAVITY':'ARTIFICIAL GRAVITY')
    legend(d,[0,-.192,.05764],.168,.016,'CBEF  /  INCUBATOR')
    stock(d,[.142,.19,.05766],.087,upper?11:12)
    if(upper){
      d.at([-.029,-.016,.069],()=>{
        d.box([0,0,0],[.221,.117,.003],0xe3e2d8,'soft')
        legend(d,[0,.022,.00188],.194,.039,'Do NOT Bump','red')
        legend(d,[0,-.022,.00189],.193,.032,'CBEF / Saibo Rack')
        for(const s of pair)d.box([s*.08,.056,.0016],[.034,.031,.002],0xbcb293,'soft')
      },[0,0,-.061])
    }else{
      d.box([-.04,.003,.059],[.124,.052,.004],m.deck)
      d.box([-.04,.003,.062],[.111,.017,.003],m.black,'rubber')
      d.box([-.041,.003,.064],[.083,.006,.002],aluminum,'metal')
      warning(d,[-.081,-.088,.05748],.103,'impact')
    }
  })
}

function stack(b:Build,behind:string){
  b.box([0,0,-.266],[.006,.417,.503],m.tungsten,'metal')
  for(let j=-1;j<=1;j++)for(const s of pair){
    const x=s*.099,y=j*.133
    b.at([x,y,0],()=>{
      b.box([0,-.062,-.269],[.192,.007,.493],m.nickel,'metal')
      for(const k of pair){
        b.box([k*.091,-.047,-.264],[.006,.022,.484],aluminum,'metal')
      }
      dataSocket(b,[0,0,-.536],.084,15)
      const id=2*(1-j)+(s<0?1:2)
      b.part({name:'Saibo tray '+id,labels:['Extend tray','Stow tray'],behind,
        pivot:[0,0,-.054],axis:[0,0,1],angle:0,shift:[0,0,.306],seconds:.904},d=>{
        // A 127.5 × 205 × 83 mm medium canister sits in a deeper
        // frame. Its lid, the two retaining bars and the guide rails
        // become individually visible as the tray comes forward.
        cover(d,[0,0,-.311],.163,.1,.157,m.tungsten,'metal')
        for(const s of pair){
          d.box([s*.074,0,-.205],[.014,.1,.214],m.tungsten,'metal')
          d.box([s*.065,.006,-.204],[.003,.087,.211],m.seal,'rubber')
        }
        cover(d,[0,0,-.084],.164,.101,.02,m.nickel,'metal')
        d.box([0,-.041,-.203],[.131,.016,.208],m.seal,'rubber')
        cover(d,[0,.006,-.1],.1275,.079,.205,0xa7a89e,'metal')
        d.box([0,.047,-.203],[.129,.004,.206],m.seal,'rubber')
        d.box([0,.051,-.203],[.1275,.004,.205],0xc4c5bb,'metal')
        cover(d,[0,0,-.067],.166,.106,.021,black,'metal',.009)
        studs(d,[0,0,-.067],.151,.091,false,.0037)
        d.box([0,-.053,-.268],[.17,.007,.404],m.nickel,'metal')
        for(const k of pair){
          d.box([.081*k,.047,-.279],[.007,.008,.368],m.silver,'metal')
          d.box([.082*k,-.045,-.261],[.006,.017,.378],0xa4acac,'metal')
          d.box([.085*k,.003,-.272],[.002,.013,.339],m.tungsten,'metal')
        }
        grab(d,[.058,0,-.065],.056,.042,.0051,m.silver,true)
        d.box([-.022,.004,-.065],[.088,.056,.004],0x22282a,'metal')
        for(let i=0;i<6;i++)for(let k=0;k<3;k++){
          const px=-.056+i*.013+(k%2)*.006,py=.017-.013*k
          d.disc([px,py,-.061],.0043,.005,0xb1b7b6,'metal',7)
          d.disc([px,py,-.0584],.0026,.0015,0x383735,'rubber',6)
        }
        legend(d,[-.019,-.036,-.0662],.068,.013,'UNIT '+id,'dark')
        for(let i=0;i<3;i++){
          const z=-.117-i*.16
          d.box([0,.054,z],[.157,.004,.018],aluminum,'metal')
          for(const s of pair)d.rod([s*.07,.055,z],[s*.07,.059,z],.0039,m.iron,'metal',6)
        }
        d.at([0,.0535,-.193],()=>{
          d.box([0,0,0],[.117,.073,.003],m.tape)
          stock(d,[0,.009,.0021],.08,id)
          legend(d,[0,-.017,.00207],.104,.015,'MEU – '+id)
        },[-Math.PI/2,0,0])
      })
    })
  }
}

function airMover(b:Build,x:number,y:number,z:number){
  b.at([x,y,z],()=>{
    b.box([0,0,.006],[.119,.119,.014],black,'rubber',.005)
    b.disc([0,0,.014],.055,.007,m.black,'rubber',22)
    b.disc([0,0,.019],.018,.006,m.iron,'metal',16)
    for(let j=0;j<7;j++){
      b.at([0,0,.018],()=>{
        b.at([.029,0,0],()=>b.box([0,0,0],[.035,.013,.004],0x2e3032,'rubber'),[0,0,.34])
      },[0,0,j*TAU/7])
    }
    for(const i of pair)b.rod([i*.051,-.051,.024],[-i*.051,.051,.024],.00164,aluminum,'metal',6)
    studs(b,[0,0,.014],.103,.103,false)
    annulus(b,[0,0,.026],.053,.05,.004,m.nickel,'metal',22)
    b.detail(()=>{
      for(let j=0;j<5;j++)b.hoop([0,0,.025],.013+j*.0075,.0011,m.silver,'metal',26)
    })
  })
}

function controller(b:Build){
  cover(b,[0,-.551,.002],.462,.681,.552,m.deck)
  cover(b,[0,-.399,.013],.455,.368,.014,m.shell)
  cover(b,[0,-.738,.013],.454,.298,.016,door)
  studs(b,[0,-.399,.013],.433,.342)
  studs(b,[0,-.738,.013],.433,.272)
  for(const s of pair){
    b.box([s*.219,-.55,.013],[.011,.654,.014],m.nickel,'metal')
  }
  legend(b,[0,-.253,.01363],.307,.029,'CELL BIOLOGY EXPERIMENT FACILITY')
  cover(b,[-.114,-.38,.019],.162,.159,.009,aluminum,'metal')
  b.box([-.114,-.37,.022],[.126,.09,.005],black,'rubber')
  b.box([-.114,-.37,.025],[.105,.072,.002],0x444b4c)
  for(let i=0;i<5;i++){
    b.disc([-.17+.028*i,-.433,.024],.008,.011,m.tungsten,'rubber',10)
  }
  status(b,[.024,-.381,.013],.079,.132,['POWER','TEMP','FAN','CTRL','ALARM'],13,true)
  airMover(b,.138,-.38,.013)
  for(let j=0;j<5;j++){
    const x=.072+j*.028
    toggle(b,[x,-.518,.013],.0058,j!==2&&j!==3,true)
    b.detail(()=>legend(b,[x,-.492,.0135],.024,.008,'S'+(j+1)))
  }
  dataSocket(b,[-.121,-.513,.014],.063)
  warning(b,[-.008,-.518,.0136],.044,'power')
  for(const s of pair)for(let j=0;j<4;j++){
    const x=j*.102-.152,y=-.698+s*.046
    b.detail(()=>legend(b,[x,y+.032,.01362],.033,.01,'J'+(12+j+(s>0?4:0))))
    if(j===1||j===2)port(b,[x,y,.013],.016,j===1?'blank':s>0?'signal':'power')
    if(s>0&&j===3)port(b,[x,y,.013],.017,'return')
    if(s<0&&j===0)port(b,[x,y,.013],.017,'supply')
  }
  patch(b,[-.152,-.652,.013],[.154,-.744,.013],[
    [-.177,-.685,.14],[-.106,-.764,.156],[.046,-.789,.124],[.142,-.774,.097],
  ],.0095,{jacket:'loom',ties:[.193,.59,.803],tags:[[.24,'J16'],[.706,'serial']]})
  vent(b,[-.051,-.82,.014],.261,.063)
  for(const s of pair)latch(b,.139+.05*s,-.829,.014,1.572,.012)
}

function overhead(b:Build){
  cover(b,[0,.842,-.006],.94,.125,.55,0xbcb9a9)
  cover(b,[.228,.841,.007],.479,.117,.017,m.shell)
  cover(b,[-.241,.842,.009],.447,.116,.018,door)
  for(let i=0;i<4;i++){
    const x=.051+i*.114
    port(b,[x,.83,.007],.015,i%2?'blank':'signal')
    b.detail(()=>legend(b,[x,.865,.00744],.042,.012,'J'+(20+i)))
  }
  cover(b,[-.365,.846,.06],.173,.095,.061,m.iron,'metal')
  legend(b,[-.365,.865,.061],.11,.017,'DC CONVERTER')
  port(b,[-.419,.828,.06],.011,'power')
  port(b,[-.304,.831,.06],.011,'plug')
  port(b,[-.102,.826,.009],.012,'plug')
  line(b,[[-.304,.831,.087],[-.266,.829,.132],[-.136,.836,.133],[-.102,.826,.039]],.006,
    {color:m.black,ties:[.227,.715],tags:[[.438,'DC 28V']]})
  stock(b,[-.202,.867,.01],.097,5)
}

export function saibo(b:Build,w:number,h:number){
  b.fitting('Saibo',[0,0,.129],w,h,()=>{
    overhead(b)
    b.box([0,0,-.566],[.937,1.793,.012],m.iron,'metal')
    b.box([-.004,.024,-.29],[.014,1.522,.563],m.nickel,'metal')
    for(const [i,y] of [.525,.034].entries()){
      const upper=i===0
      const name=upper?'Saibo stack':'Saibo centrifuge'
      b.at([.238,y,0],()=>{
        chamber(b)
        access(b,name,upper)
        if(upper)stack(b,name)
        else rotor(b,name)
      })
    }
    b.at([.238,0,0],()=>controller(b))
    b.at([-.238,0,0],()=>cleanBench(b))
  })
}
