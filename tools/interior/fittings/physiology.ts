import {Build,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {port,toggle,dataSocket} from './ports'
import {line,loops,patch} from './lines'
import {columbusBay,pair,bone,blue,alloy,bin,door,patchPanel} from './columbus-shell'
import {pad} from './restraints'
import {rim} from './shell'

const left=-.23,right=.23
const charcoal=0x262628
// Each capped socket has a crimped wire keeper. The small patch cords
// are restrained against the outboard rails, independently of the plugs.
function socket(b:Build,p:XYZ,r:number,side:number){
  b.at(p,()=>{
    b.box([0,0,.002],[r*2.566,r*2.566,.004],alloy,'metal')
    b.disc([0,0,.005],r*1.106,.008,m.tungsten,'metal',6)
    b.disc([0,0,.012],r,.01,alloy,'machined',14)
    b.disc([0,0,.018],r*.91,.005,m.nickel,'metal',12)
    b.disc([0,0,.021],r*.49,.003,m.iron,'metal',12)
    b.cable([[0,0,.021],[.007*side,-.01,.026],[.021*side,-.025,.023],
      [.022*side,-.019,.017],[.003*side,-.001,.006]],.00089,m.silver,'metal',11,6)
    b.detail(()=>{
      for(const s of pair)for(const t of pair)screw(b,s*r*.957,t*r*.94,.004,.00136)
      b.disc([0,0,.022],r*.219,.003,m.aluminum,'metal',7)
    })
  })
}

function electrodes(b:Build){
  b.fitting('MEEMM',[right,.318,0],.445,.193,()=>{
    door(b,0,0,.445,.193)
    inscription(b,[-.047,.078,.00077],.284,.0127,['*MULTI-ELECTRODE EEG MAPPING MODULE (MEEMM)'],bone)
    cover(b,[0,-.004,.001],.371,.14,.004,m.nickel,'metal',.004)
    cover(b,[0,-.004,.003],.367,.136,.003,bone,'paint',.004)
    for(let i=0;i<6;i++){
      const x=-.156+i*.038
      socket(b,[x,.016,.003],.0112,i%2?1:-1)
      const text=['INPUT','INPUT','DATA','DATA','POWER','J6'][i]
      inscription(b,[x,.047,.0038],.031,.007,[text],bone)
    }
    toggle(b,[-.155,-.046,.003],.0066,true)
    led(b,-.131,-.034,.004,true)
    for(let j=0;j<3;j++)port(b,[-.087+j*.053,-.042,.003],j===0?.021:.013,j===1?'power':'blank')
    cover(b,[.108,.028,.013],.128,.056,.017,0x777874,'metal',.003)
    cover(b,[.108,.026,.019],.114,.024,.009,m.nickel,'metal')
    b.box([.108,.037,.02],[.103,.003,.003],charcoal,'rubber')
    inscription(b,[.108,.028,.0197],.078,.012,['HARD DISK'],m.nickel)
    for(const sign of pair){
      const x=.105+sign*.033
      socket(b,[x,-.043,.003],.0136,sign)
      inscription(b,[x,-.019,.0038],.059,.008,[sign<0?'TEST':'DOWNLOAD'],bone)
    }
    const bundle=loops([.203,-.108,.041],.063,.039,3,.0089)
    line(b,[[.138,-.043,.025],[.193,-.069,.074],...bundle,[.224,-.168,.066],[.234,-.144,.024]],.00293,
      {jacket:'fabric',color:m.tape,ties:[.181,.454,.78]})
  })
}

function cubes(b:Build){
  const metal=0x847e71,front=0x787466
  b.fitting('ICE Cubes',[right,.048,0],.447,.343,()=>{
    door(b,0,0,.445,.339,metal)
    cover(b,[0,0,.009],.398,.306,.021,front,'metal',.005)
    rim(b,[0,0,.013],.406,.314,.012,.009,.011,alloy,'metal')
    for(const t of pair)for(let i=0;i<8;i++){
      screw(b,.198*t,(i-3.5)*.04,.014,.00338)
      screw(b,(i-3.5)*.048,.153*t,.014,.0037)
    }
    cover(b,[-.109,.069,.014],.096,.062,.009,m.nickel,'metal')
    cover(b,[-.109,.069,.019],.086,.056,.008,bone,'paint')
    studs(b,[-.109,.069,.019],.079,.047)
    for(const s of pair){
      const x=.076*s
      b.rod([x,.14,.012],[x-s*.007,.118,.039],.006,0x232840,'metal')
      b.disc([x,.142,.015],.01,.016,0x191f36,'metal')
    }
    b.box([.012,.084,.011],[.081,.081,.003],m.tape,'soft')
    inscription(b,[.012,.061,.013],.077,.013,['*ICE CUBES'],m.tape)
    // Raised equipment badge, with a folded cube motif.
    for(let j=0;j<3;j++){
      b.at([.012,.094,.013],()=>{
        b.rod([0,0,0],[0,.024,0],.0015,0x315389,'paint',6)
        b.rod([0,.024,0],[.019,.012,0],.0015,0x315389,'paint',6)
        b.rod([0,.024,0],[-.019,.012,0],.0015,0x315389,'paint',6)
      },[0,0,j*2*Math.PI/3])
    }
    cover(b,[.004,-.007,.016],.278,.052,.013,m.tungsten,'metal',.003)
    for(let j=0;j<5;j++){
      const x=-.103+j*.052
      if(j<2)port(b,[x,-.006,.016],.019,j?'power':'blank')
      else{
        port(b,[x,-.006,.016],.018,'plug')
        line(b,[[x,-.006,.062],[x+.009,.001,.103],[.113,.029+(j-2)*.011,.093],
          [.162,.041+(j-2)*.012,.072],[.166,.067,.028]],.0071,
          {color:j===2?m.nickel:m.tape,jacket:j===2?'braid':'fabric',ties:[.456,.773],tags:j===3?[[.34,'USB']]:[]})
      }
    }
    cover(b,[.166,.06,.03],.037,.074,.023,m.shell,'polymer')
    cover(b,[.018,-.064,.014],.154,.058,.007,bone,'paint')
    dataSocket(b,[.023,-.067,.014],.053,9)
    for(const x of [-.042,-.026,.074]){
      cover(b,[x,-.065,.017],.013,.025,.004,charcoal,'rubber')
      cover(b,[x,-.065,.019],.006,.018,.003,0x346e9f,'polymer')
    }
    stock(b,[-.126,-.127,.0098],.081,5)
    legend(b,[.012,-.113,.0098],.113,.023,'space applications')
  })
}

function distro(b:Build){
  b.at([left,.242,0],()=>{
    door(b,0,0,.445,.469)
    inscription(b,[.006,.189,.0007],.282,.023,['*PAYLOAD UTILITY PANEL'],bone)
    cover(b,[-.019,-.019,.008],.154,.348,.013,m.tungsten,'metal')
    for(let k=0;k<5;k++){
      const y=.112-.064*k
      const at:XYZ=[-.033,y,.008]
      const text=['GAS SUPPLY','EXP CONTROL','RGB VIDEO','HOUSEKEEPING','EXP POWER'][k]
      inscription(b,[.095,y,.00075],.11,.017,[text],bone)
      if(k===3)continue
      if(k===2)socket(b,at,.014,-1)
      else{
        port(b,at,.022,'plug')
        const x=-.151-.007*k
        port(b,[x+.03,y-.084,0],.0117,'plug',-1)
        line(b,[[-.033,y,.063],[-.062,y+.021,.104],[x,y-.019,.116],
          [x,y-.082,.086],[x+.03,y-.084,.032]],.0089,{jacket:k===4?'tracer':'fabric',color:k===4?charcoal:m.tape,
          tags:[[.436,'J'+(k+4)]],ties:[.674]})
      }
    }
    warning(b,[.161,.061,.0008],.076,'power')
  })
}
export function physiology(b:Build,w:number,h:number){
  columbusBay(b,'EPM',w,h,.068,()=>{
    patchPanel(b,left,.725,.445,.145,6,'EPM  •  RACK UTILITIES')
    bin(b,left,.562,.176,'EPM STOWAGE',17)
    distro(b)
    patchPanel(b,left,-.059,.445,.127,6,'VIDEO DISTRIBUTION',1)
    bin(b,left,-.218,.185,'HARD DISK',5)
    bin(b,left,-.472,.318,'EPM ACCESSORIES',14)
    patchPanel(b,left,-.714,.445,.162,6,'EPM POWER',2)
    patchPanel(b,right,.727,.445,.134,6,'EPM  •  RESEARCH')
    b.at([right,.537,0],()=>{
      door(b,0,0,.445,.238)
      for(let y=0;y<3;y++)for(let i=0;i<5;i++){
        const x=i*.041-.026,v=.051-y*.061
        socket(b,[x,v,.001],.0147,i%2?-1:1)
        b.detail(()=>inscription(b,[x,v+.024,.00068],.038,.0082,['CH '+(1+i+5*y)],bone))
      }
      toggle(b,[-.142,-.047,.001],.008,true)
      dataSocket(b,[-.133,.018,.001],.094)
      inscription(b,[-.104,.088,.00071],.127,.017,['*ACQUISITION'],bone)
    })
    electrodes(b)
    cubes(b)
    door(b,right,-.242,.445,.236)
    inscription(b,[right,-.148,.00071],.368,.018,['*DATA MANAGEMENT SYSTEM ACCESS PANEL'],bone)
    cover(b,[.231,-.245,.105],.232,.131,.118,0x364738,'anodized',.013)
    studs(b,[.231,-.245,.105],.192,.089,false)
    for(const s of pair){
      const x=.231+.124*s
      b.rod([x,-.249,.063],[x+s*.034,-.249,.063],.016,m.nickel,'metal',12)
      line(b,[[x,-.249,.063],[x+s*.061,-.249,.059],[x+s*.079,-.321,.088],
        [x+s*.089,-.436,.056],[x+s*.068,-.478,.015]],.0047,{color:s<0?m.tape:charcoal,tags:[[.4,'DATA']]})
    }
    bin(b,right,-.462,.196,'EPM STORAGE',1)
    bin(b,right,-.682,.231,'UTILITY MODULE',12)
    patch(b,[-.263,.162,.008],[-.133,-.497,.001],[
      [-.25,.16,.103],[-.008,.17,.144],[.023,.075,.089],[.012,-.09,.107],[-.057,-.289,.116],[-.132,-.451,.127]],
      .0093,{jacket:'fabric',tags:[[.354,'J7'],[.87,'serial']],ties:[.16,.63,.817],index:12})
    grab(b,[.462,.371,.008],.474,.074,.011,blue,true)
    for(const x of [-.381,-.17])pad(b,[x,-.489,.004],.041,.056)
  })
}
