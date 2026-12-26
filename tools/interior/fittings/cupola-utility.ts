import {Build,TAU,type XYZ} from '../mesh'
import {cover,led,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line} from './lines'
import {port} from './ports'
import {annulus,turned} from './rings'
import {rocker} from './controls'
import {hole,sheet,stamp} from './punch'

const metal=0x9e9c94,black=0x17191b,white=0xf0eee6
const pair=[-1,1]

// J1 and J3 each carry power and data. The unused side retains its
// dust cap and the lanyard of the working side holds the other cap.
function connector(b:Build,x:number,occupied:boolean,key:string){
  b.at([x,0,0],()=>{
    b.disc([0,0,.003],.0194,.007,m.nickel,'metal',8)
    turned(b,[0,0,.006],[[.017,0],[.017,.003],[.014,.003],[.014,.018],[.011,.018],
      [.011,0]],metal,'metal',20)
    for(let i=0;i<3;i++){
      const a=TAU*(i+.5)/3
      screw(b,.021*Math.sin(a),.021*Math.cos(a),0,.00223)
    }
    annulus(b,[0,0,.014],.01445,.014,.002,0x39587d,'paint',20)
    legend(b,[0,-.028,.00031],.059,.0085,'120 VDC/DATA','light')
    legend(b,[0,.027,.00031],.017,.008,key,'light')
    if(occupied){
      b.disc([0,0,.029],.0157,.021,m.nickel,'metal',20)
      b.disc([0,0,.038],.0141,.004,m.tungsten,'metal',20)
      b.disc([0,0,.044],.0119,.009,m.silver,'metal',18)
      b.disc([0,0,.052],.0108,.012,black,'rubber',18)
      b.detail(()=>{
        for(let i=0;i<5;i++)annulus(b,[0,0,.024+i*.0022],.0162,.015,.001,m.tungsten,'metal',20)
      })
    }else{
      b.disc([0,0,.021],.0165,.017,metal,'metal',18)
      annulus(b,[0,0,.0298],.0168,.012,.005,m.silver,'metal',20)
      annulus(b,[0,0,.03],.006,.003,.005,m.tungsten,'metal',10)
    }
  })
}

function utilityFace(b:Build,side:number){
  cover(b,[0,0,0],.306,.125,.037,white,'polymer',.009)
  cover(b,[-.028,0,.008],.225,.096,.009,0xe7e7e1,'polymer',.008)
  studs(b,[0,0,0],.29,.108,false,.0032)
  studs(b,[-.028,0,.008],.211,.083,true,.0021)
  b.at([-.028,0,.008],()=>{
    for(const s of pair)connector(b,s*.073,s===side,s===1?'J1':'J3')
    for(const s of pair){
      b.box([s*.018,.006,.004],[.033,.032,.008],black,'rubber',.00131)
      rocker(b,[s*.018,.006,.008],.025,.024,s===side,m.iron)
    }
    b.detail(()=>{
      for(const s of [-1,0,1])b.box([s*.035,.006,.011],[.003,.033,.023],m.silver,'metal',.00087)
    })
    legend(b,[0,.031,.00028],.067,.01,'FILTER','light')
    warning(b,[0,-.021,.0004],.05,'power')
    led(b,.032,-.033,0,true,m.green,.0023)
    legend(b,[.051,-.034,.00036],.023,.007,'ESD GND')
    // A free cap and its retaining braid are secured below the outlet.
    const x=side*.073
    b.at([x*.508,-.05,.02],()=>{
      b.disc([0,0,0],.015,.017,m.tungsten,'metal',18)
      annulus(b,[0,0,.013],.0154,.012,.008,metal,'metal',20)
      b.disc([0,0,.008],.0118,.003,black,'rubber',18)
    },[-.63,.38*side,.214])
    line(b,[[x,-.014,.011],[x+.019*side,-.032,.013],[x+.027*side,-.064,.025],
      [x,-.079,.029],[x*.61,-.071,.02],[x*.51,-.056,.016]],.00175,{jacket:'braid'})
    line(b,[[-x,-.005,.03],[-x,-.028,.041],[-x*.72,-.052,.038],[-x*.59,-.047,.021],
      [-x*.766,-.026,.006]],.00154,{jacket:'braid'})
  })
  warning(b,[.109,-.017,.00033],.05,'power')
  legend(b,[.112,-.043,.00031],.046,.012,'UOP '+(side>0?'1':'2'),'foil')
  b.disc([.119,.032,.002],.0155,.0047,m.tungsten,'metal',24)
  b.disc([.119,.032,.005],.0119,.0031,0x9c352c,'polymer')
  stock(b,[.101,.009,.00031],.027,side+6)
}


export function utilityPanel(b:Build,side:number){
  b.at([-.034*side,-.174,.047],()=>{
    cover(b,[0,0,-.018],.387,.169,.038,black,'anodized',.007)
    for(const s of pair){
      cover(b,[s*.17,0,.001],.024,.141,.03,m.iron,'anodized',.003)
      for(const k of pair)screw(b,s*.17,k*.056,.001,.0046)
    }
    utilityFace(b,side)
    legend(b,[-.07,.074,-.01767],.116,.014,'UOP SUPPORT BRKT')
    legend(b,[.108,.074,-.01767],.056,.014,'FIRE PORT','red')
    const x=side*.073-.028
    const dest:XYZ=[.235*side,.057,-.01]
    cover(b,[dest[0],dest[1],dest[2]],.062,.061,.052,0x2b2a2a,'anodized',.004)
    port(b,dest,.0129,'plug')
    line(b,[[x,0,.061],[x,-.008,.089],[side*.138,-.023,.105],
      [side*.201,-.016,.089],[side*.237,.009,.079],[side*.235,.047,.053],[side*.235,.057,.021]],
      .0076,{jacket:side>0?'tracer':'braid',sleeves:[[.283,.032,m.tape],[.446,.05,m.tape]],
        tags:[[.68,'PWR '+(side>0?'1':'2')]],ties:[.207,.823]})
  })
}

function speaker(b:Build){
  b.at([-.033,.051,.012],()=>{
    const grille=sheet(.092,.093,.006)
    hole(grille,0,0,.042)
    stamp(b,grille,.005,.005,0xc9cac5,'metal',24)
    b.disc([0,0,-.001],.043,.002,m.black,'rubber',32)
    b.disc([0,0,.0002],.015,.001,m.iron,'grip',20)
    studs(b,[0,0,.005],.077,.079,false,.0027)
    b.at([0,0,0],()=>{
      for(let i=-13;i<=13;i++){
        const x=i*.00305
        const length=2*Math.sqrt(.0426**2-x*x)
        b.box([x,0,.0041],[.00172,length,.00174],m.aluminum,'metal')
      }
      b.detail(()=>{
        for(let i=-14;i<=14;i++){
          const y=i*.00283
          b.box([0,y,.00273],[2*Math.sqrt(.0427**2-y*y),.00084,.00088],m.nickel,'metal')
        }
      })
    },[0,0,-.33])
  })
}
function keypad(b:Build){
  const keys=[['1','2','3','AIR','GND'],['4','5','6','TDRS','AUX'],['7','8','9','IVOX','PTT'],
    ['CLR','0','SET','OFF','ON']]
  for(const [i,row] of keys.entries()){
    for(const [j,txt] of row.entries()){
      const x=-.064+j*.0315,y=-.017-i*.024
      b.box([x,y,.013],[.024,.02,.005],0x090909,'rubber',.001)
      b.box([x,y,.015],[.02,.016,.005],m.tape,'polymer',.00154)
      legend(b,[x,y,.01764],.0175,.0117,txt,'foil')
    }
  }
  const x=.053
  port(b,[x,.083,.012],.0132,'plug')
  for(const y of [.043,.013]){
    b.disc([x,y,.015],.012,.005,m.tape,'polymer',18)
    b.disc([x,y,.023],.0075,.013,m.iron,'metal',9)
    b.detail(()=>b.box([x+.0015,y,.03],[.009,.002,.0011],m.bone))
  }
  for(const [i,txt] of ['HEADSET','VOLUME','SPEAKER'].entries()){
    legend(b,[.023,.084-i*.035,.01234],.026,.0082,txt,'black')
  }
}

// A single audio terminal hangs from the upper handrail. The separate
// blue interface and short return cord follow ISS064-E-007861.
export function audioTerminal(b:Build,place='CUPOLA'){
  for(const s of pair){
    const x=-.071+.053*s
    b.at([x,0,.099],()=>{
      b.at([0,0,0],()=>{
        annulus(b,[0,0,.009],.022,.01715,.018,metal,'metal',24)
      },[0,Math.PI/2,0])
      b.rod([0,-.014,-.009],[0,-.08,-.046],.0082,m.iron,'metal',10)
      b.rod([0,-.08,-.046],[0,-.089,-.017],.0082,m.iron,'metal',10)
    })
  }
  b.at([-.071,-.158,.158],()=>{
    cover(b,[0,0,-.009],.182,.265,.086,m.iron,'anodized',.009)
    cover(b,[0,0,.006],.201,.254,.039,white,'polymer',.011)
    cover(b,[0,0,.012],.176,.229,.008,0x232426,'anodized',.006)
    for(const s of pair){
      for(const y of [-.093,.017,.094]){
        b.box([s*.093,y,-.011],[.016,.009,.053],m.tape,'polymer',.002)
        screw(b,s*.092,y,.0149,.0027,true)
      }
      b.box([s*.096,-.037,-.012],[.006,.047,.03],0xb5b6af,'polymer',.001)
    }
    legend(b,[-.009,.105,.01239],.124,.01,'AUDIO TERMINAL UNIT','dark')
    legend(b,[0,-.105,.01234],.073,.01,place+'  ATU','dark')
    speaker(b)
    keypad(b)
    for(const s of pair)led(b,.037+s*.008,.062,.012,s>0,0x60bf73,.00194)
    b.at([.14,.024,0],()=>{
      cover(b,[0,0,.026],.061,.144,.045,0x235678,'paint',.005)
      studs(b,[0,0,.026],.048,.13,true,.0021)
      port(b,[0,.046,.026],.0077,'plug')
      port(b,[0,-.047,.026],.0077,'plug')
      stock(b,[0,-.024,.02621],.034,13)
      legend(b,[0,.017,.0264],.052,.013,'ATU / AUX','blue')
      legend(b,[0,0,.0264],.053,.009,place,'light')
      b.box([0,.011,-.027],[.119,.024,.023],m.tungsten,'metal',.002)
    })
    line(b,[[.053,.083,.047],[.053,.085,.068],[.072,.113,.079],[.114,.126,.071],
      [.14,.095,.066],[.14,.07,.046]],.0043,{jacket:'tracer',ties:[.422]})
    b.at([.168,-.094,-.183],()=>{
      cover(b,[0,0,0],.037,.041,.028,m.iron,'anodized',.004)
      port(b,[0,0,0],.0084,'plug')
    })
    line(b,[[.14,-.023,.046],[.14,-.03,.069],[.163,-.069,.063],[.19,-.081,.03],
      [.204,-.082,-.032],[.204,-.095,-.107],[.168,-.094,-.162]],.0042,
      {jacket:'loom',color:m.tape,ties:[.22,.61],tags:[[.747,'AU1']]})
  },[-.108,-.131,.04])
}

