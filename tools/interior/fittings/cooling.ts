import {Build,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line,loops,patch,plumbing} from './lines'
import {annulus,ringBolts} from './rings'
import {port,toggle} from './ports'
import {curtain} from './curtain'
import {fluidService} from './fluid-service'
import {rim} from './shell'
import {pad} from './restraints'
import {page} from './pages'
import {pen} from './stationery'
import {stowageCard} from './closeout'
import {driver,spanner} from './hand-tools'
import {tile} from '../atlas'

const pair=[-1,1]
const steel=0xbab9b3,white=0xcdcfcc,rail=0x176894

function vessel(b:Build,p:XYZ,span:number,r:number,caption:string,coat=steel){
  b.at(p,()=>{
    b.rod([-span*.5,0,0],[span*.5,0,0],r,coat,'metal',26)
    for(const s of pair){
      b.at([s*span*.5,0,0],()=>{
        b.sphere([0,0,-.004],[r,r,.41*r],coat,'metal')
        b.disc([0,0,-.011],r*1.033,.006,0x716b58,'metal',22)
        b.disc([0,0,-.004],r*1.025,.007,m.silver,'metal',24)
        b.disc([0,0,.37*r],r*.296,.026,m.aluminum,'metal',6)
        b.disc([0,0,.51*r],r*.207,.021,m.nickel,'metal',12)
      },[0,s*Math.PI/2,0])
      const x=s*(span*.5-.054)
      b.rod([x-.014,0,0],[x+.014,0,0],r+.003,m.tungsten,'metal',22)
      b.rod([x-.012,0,0],[x+.012,0,0],r+.0036,m.aluminum,'metal',22)
      b.box([x,-r*.476,-r*.861],[.041,1.1*r,1.25*r],m.nickel,'metal')
      b.detail(()=>{
        for(const d of pair)screw(b,x,d*r*.83,r*.591,.004)
        b.box([x,0,r+.004],[.018,.021,.009],m.nickel,'metal')
        screw(b,x,0,r+.009)
      })
    }
    legend(b,[0,.003,r+.00044],Math.min(.121,span-.151),.017,caption,'foil')
  })
}

function pumpPackage(b:Build){
  b.box([0,0,-.302],[.898,.499,.031],0x636261,'metal')
  rim(b,[0,0,-.013],.892,.508,.023,.021,.283,m.nickel,'metal',3)
  for(const t of pair){
    b.box([.282*t,0,-.252],[.029,.446,.125],m.aluminum,'metal')
    b.box([0,.214*t,-.206],[.84,.024,.154],m.aluminum,'metal')
    studs(b,[0,.214*t,-.129],.727,.012)
  }
  // The gas trap, accumulator and filter are strapped into the bay.
  vessel(b,[-.051,.122,-.139],.467,.059,'GAS TRAP')
  vessel(b,[.116,-.032,-.141],.392,.082,'ACCUMULATOR',0x9d9e97)
  vessel(b,[.072,-.157,-.119],.315,.036,'FILTER')
  b.at([-.22,-.072,-.144],()=>{
    b.disc([0,0,-.058],.104,.146,m.gun,'metal',24)
    b.disc([0,0,.028],.095,.116,m.nickel,'metal',20)
    b.disc([0,0,.074],.101,.026,steel,'metal',26)
    b.disc([0,0,.089],.077,.012,m.tungsten,'metal',26)
    annulus(b,[0,0,.099],.098,.075,.01,m.aluminum,'metal',24)
    ringBolts(b,[0,0,.099],.088,12,.005)
    b.disc([0,0,.099],.052,.026,m.nickel,'metal',16)
    b.disc([0,0,.113],.033,.005,m.silver,'metal',12)
    port(b,[0,0,.116],.018,'hose')
    legend(b,[0,.062,.0954],.066,.013,'PUMP')
  })
  plumbing(b,[[-.305,.122,-.139],[-.367,.122,-.139],[-.367,-.071,-.139],[-.307,-.071,-.139]],.017)
  plumbing(b,[[.206,.122,-.139],[.351,.122,-.139],[.351,.122,-.191],[.388,.122,-.191],[.388,-.032,-.191],[.35,-.032,-.141]],.0131)
  plumbing(b,[[-.22,-.072,.021],[-.22,-.162,.021],[-.129,-.162,.021],[-.129,-.157,-.119],[-.097,-.157,-.119]],.012)
  plumbing(b,[[.247,-.157,-.119],[.346,-.157,-.119],[.346,-.157,-.207],[.346,-.032,-.207],[.388,-.032,-.191]],.0131)
  const tags:[number,string][]=[[.338,'TCS'],[.696,'serial']]
  patch(b,[-.382,.138,-.102],[.351,-.185,-.128],[[-.368,.181,-.03],[-.16,.186,-.028],
    [.038,.169,-.026],[.23,.167,-.054],[.301,.1,-.031],[.309,-.138,-.023],[.346,-.165,-.023]],
    .0091,{jacket:'loom',tags,ties:[.143,.314,.558,.685,.871],leads:[0x79373c,0xc7c7bb,0xdbdad4,m.black]})
  b.box([-.382,.138,-.158],[.068,.077,.111],m.iron,'metal')
  b.box([.351,-.185,-.176],[.072,.049,.094],m.iron,'metal')
  patch(b,[-.38,-.16,-.121],[.371,.063,-.104],[[-.376,-.141,-.014],[-.33,-.031,.014],
    [-.214,.036,-.009],[-.035,.026,-.009],[.202,.064,-.015],[.362,.106,-.034]],
    .0113,{jacket:'braid',tags:[[.392,'BYPASS']]},true)
  b.box([-.38,-.16,-.177],[.071,.077,.114],m.tungsten,'metal')
  b.box([.371,.063,-.169],[.06,.062,.129],m.nickel,'metal')
  for(const i of pair){
    legend(b,[0,i*.214,-.1284],.231,.018,i>0?'PUMP PACKAGE ASSEMBLY':'WATER   /   LTL','foil')
    b.detail(()=>{
      for(let j=-4;j<=4;j++)screw(b,.088*j,i*.243,-.013,.0043)
    })
  }
}

function flowPanel(b:Build){
  cover(b,[0,0,-.107],.89,.452,.189,0xbcbfbe,'metal',.016)
  cover(b,[0,0,-.077],.841,.433,.031,white,'paint',.007)
  studs(b,[0,0,-.077],.818,.408,false)
  cover(b,[-.355,-.142,-.056],.104,.119,.023,0x9e3529)
  cover(b,[-.355,-.142,-.054],.092,.107,.004,m.ceramic)
  toggle(b,[-.355,-.148,-.054],.009)
  legend(b,[-.355,-.105,-.0534],.071,.012,'POWER','red')
  for(const x of [-.239,-.088]){
    cover(b,[x,.022,-.038],.116,.128,.044,m.iron,'metal')
    studs(b,[x,.022,-.038],.099,.105)
    b.disc([x,.023,-.01],.048,.064,m.nickel,'metal',22)
    annulus(b,[x,.023,.026],.045,.033,.012,steel,'metal',20)
    b.disc([x,.023,.024],.023,.019,m.tungsten,'metal',6)
    ringBolts(b,[x,.023,.026],.039,6,.0035)
    legend(b,[x,-.063,-.0766],.095,.014,x<-.2?'SOV   OVERRIDE':'FCV   OVERRIDE')
    for(const s of pair){
      const pos=x+s*.035
      b.rod([pos,.086,-.045],[pos,.118,-.045],.015,steel,'metal',6)
      plumbing(b,[[pos,.118,-.045],[pos,.16,-.045],[pos,.16,-.093]],.01)
    }
  }
  const colors=[0x477850,0x614473,0xad4741,m.ceramic]
  for(let i=0;i<4;i++){
    const x=i*.115-.19,j=i<2?.069+i*.076:.251+(i-2)*.083
    const a:XYZ=[x,-.159,-.077],c:XYZ=[j,.152,-.077]
    const via:XYZ[]=[[x,-.147,.0131],[x-.013,-.102,.033+.01*i],
      [x-.044,.079,.056+i*.009],[j-.066,.134,.026],[j,.152,-.004]]
    const tone=colors[i]
    patch(b,a,c,via,.0101,{jacket:'loom',color:tone,leads:[tone,tone,tone,m.tape,tone],
      tags:[[.762,'J0'+(i+1)]],ties:[.111,.326,.667,.922]})
    legend(b,[x,-.197,-.07654],.051,.013,'J5'+i)
  }
  const coil=loops([.188,-.013,.084],.129,.103,2.73,.014,1.319)
  patch(b,[.268,-.157,-.077],[.357,-.078,-.077],[[.308,-.144,.019],[.342,.004,.057],
    [.307,.085,.071],...coil,[.36,.022,.107],[.388,-.053,.044],[.365,-.082,.022]],
    .0061,{jacket:'loom',color:m.tape,ties:[.127,.282,.472,.633,.772,.946],tags:[[.429,'serial']]})
  legend(b,[-.264,.192,-.0766],.215,.024,'FLOW CONTROL')
  line(b,[[.347,.151,-.013],[.391,.105,.026],[.408,-.128,.019],[.381,-.188,.013],
    [.072,-.164,.041],[-.31,-.134,.064],[-.392,-.061,.032],[-.39,.124,-.064]],.009,
    {jacket:'braid',tags:[[.469,'serial']]})
  port(b,[-.39,.124,-.077],.017,'hose')
}

function serviceStrips(b:Build,refill:boolean){
  for(const s of pair){
    const y=s*.676
    cover(b,[0,y,-.004],.901,.23,.155,0xb3b3af,'metal')
    cover(b,[0,y,.005],.871,.205,.019,s<0?white:0xc8cac2)
    studs(b,[0,y,.005],.849,.179,false)
    const t=refill?-1:1
    const name=s===1?'WATER  /  COOLANT':refill?'MTL   /   SERVICE':'LTL   /   SERVICE'
    legend(b,[0,y+.069,.0054],.208,.019,name)
    stock(b,[-.306*t,y+.069,.0055],.095,s===1?11:18)
    for(let j=-4;j<=4;j++){
      const x=.093*j
      const type=j%3===1?'return':j%3===-1?'supply':'blank'
      if(refill&&s<0&&j===4){
        port(b,[.381,-.613,.005],.021,'hose')
      }else if(j!==-3&&j!==-1||s<0){
        port(b,[x,y,.005],j%3?.021:.017,type,j<0?-1:1)
      }
      legend(b,[x,y-.062,.00545],.063,.014,(s>0?'F':'J')+'0'+(j+5))
    }
    if(s>0)patch(b,[-.279,y,.005],[-.093,y,.005],[[-.277,y+.028,.079],
      [-.223,y+.051,.099],[-.138,y+.042,.082],[-.096,y+.002,.068]],
      .0113,{jacket:'braid',tags:[[.462,'LTL']]},true)
    b.box([0,s*.538,-.04],[.912,.039,.112],m.nickel,'metal')
    b.box([0,s*.539,.018],[.895,.019,.008],0x312e2a,'rubber')
    for(let i=-5;i<6;i++)b.detail(()=>screw(b,i*.081,s*.539,.022,.0049))
  }
  if(!refill){
    grab(b,[0,-.535,.02],.828,.106,.014,rail)
    b.box([0,-.535,.03],[.063,.039,.025],m.aluminum,'metal')
  }
}

// Crews use the pump cover as a pin board. The cloth is quilted in three
// panels, with a tool roll sewn on and a procedure in a clear sleeve.
function dressing(d:Build){
  const z=.0148,seam=0xb3b4aa
  for(const x of [-.142,.142]){
    d.box([x,0,z-.001],[.0085,.46,.0026],0xcfd0c7,'soft')
    for(const s of pair)d.box([x+s*.0062,0,z-.0014],[.0009,.458,.0024],seam,'soft')
  }
  for(const y of [-.115,.115])for(const x of [-.285,0,.285])d.box([x,y,z-.0016],[.262,.0011,.0022],seam,'soft')
  d.box([-.288,.168,z],[.2,.037,.003],m.tape,'soft')
  legend(d,[-.288,.168,z+.0018],.19,.0285,'LTL   /   PPA')
  legend(d,[-.288,.136,z+.0008],.15,.0125,'PUMP PACKAGE','foil')
  page(d,[.012,.012,z+.0006],'activation',{w:.197,hold:'sleeve'})
  // Tool roll: a folded band stitched into five pockets.
  d.box([-.285,-.052,z],[.244,.142,.0034],0x35506d,'soft',.0012)
  driver(d,[-.366,-.024,z+.0125],Math.PI*.5,0xb0382a)
  driver(d,[-.323,-.024,z+.0125],Math.PI*.5,0x2a2e33)
  spanner(d,[-.281,-.032,z+.0045],.135,Math.PI*.5+.02)
  spanner(d,[-.243,-.036,z+.0045],.112,Math.PI*.5-.02)
  pen(d,[-.203,-.03,z+.0085],0x1d5a35,Math.PI*.5,true)
  d.box([-.285,-.082,z+.0135],[.244,.062,.0204],0x3e5b7a,'soft',.004)
  for(const x of [-.345,-.302,-.262,-.223])d.box([x,-.082,z+.0236],[.0016,.06,.0008],0x9fb0c0,'soft')
  for(const [x,y] of [[.215,-.17],[.33,-.172],[.225,.07],[.345,-.04],[-.06,-.19],[.06,-.19]])pad(d,[x,y,z],.046,.034,0xb9b9b2)
  stowageCard(d,[.285,.015,z+.0006],7,-.03)
  stowageCard(d,[.268,-.088,z+.0006],12,.02)
  warning(d,[.327,.09,z+.0006],.074,'cold')
  // A strip of tape with a reminder in marker.
  d.at([-.012,-.153,z+.0004],()=>{
    d.box([0,0,0],[.16,.03,.0009],0xd9cd9c,'soft')
    d.decal([0,0,.0008],.146,.0252,tile('Pump reminder',190,33,g=>{
      g.fillStyle='#fff';g.fillRect(0,0,190,33);g.fillStyle='#23324f'
      g.font='21px "Bradley Hand","Marker Felt",Helvetica,sans-serif';g.textAlign='center';g.fillText('check filter on day 200',95,23,184)
    }),0xd9cd9c)
  },[0,0,.035])
}

export function cooling(b:Build,w:number,h:number,refill:boolean){
  b.fitting(refill?'Fluid System Servicer':'Internal Thermal Control',[0,0,.127],w,h,()=>{
    b.box([0,0,-.336],[w,h,.057],m.gun,'metal')
    for(const s of pair){
      b.box([s*.459,0,-.153],[.023,h,.336],m.aluminum,'metal')
      b.box([s*.454,0,.019],[.021,h,.011],m.nickel,'metal')
      for(let j=-10;j<=10;j++)b.detail(()=>screw(b,.454*s,j*.075,.025,.0038))
    }
    serviceStrips(b,refill)
    if(refill)fluidService(b)
    else{
      b.at([0,.252,0],()=>pumpPackage(b))
      b.at([0,-.267,0],()=>flowPanel(b))
      b.box([0,-.008,-.105],[.879,.033,.25],m.iron,'metal')
      for(const s of pair){
        pad(b,[.349*s,-.009,.019],.106,.034,m.seal)
        b.box([.354*s,.504,.016],[.07,.021,.044],m.aluminum,'metal')
      }
      curtain(b,[0,.255,.046],.864,.49,'Pump access','LTL   /   PPA',14,undefined,undefined,dressing)
      warning(b,[.281,.746,.0056],.076,'cold')
    }
  })
}
