import {Vector3} from 'three'
import {Build,TAU,Y,Z,type XYZ} from '../interior/mesh'
import {harness} from '../exterior/rider'
import {patch,idTag,placard} from './insignia'
import {type Garment} from './assembly'
import {
  O,white,thread,foam,nylon,ivory,red,alu,dark,steel,oring,teflon,plug,graphite,
  cover,edge,rivet,sgnPow,lerp,smoothstep,negZ,
} from './textile'

const {cos,sin,PI}=Math
const sections=[
  [.703,.009,.017,.042],[.731,.152,.105,.043],[.761,.20,.146,.047],
  [.793,.222,.165,.039],[.83,.238,.171,.041],[.849,.238,.172,.034],
  [.874,.224,.168,.025],[.926,.225,.17,.026],[.936,.218,.168,.023],
  [.961,.215,.167,.024],[.974,.21,.165,.026],[1.021,.215,.172,.031],
  [1.068,.226,.186,.036],[1.122,.237,.189,.039],[1.186,.25,.186,.032],
  [1.24,.265,.184,.018],[1.305,.271,.187,.01],[1.341,.234,.169,-.016],
  [1.351,.184,.159,-.032],[1.354,.156,.148,-.036],
]
function garment(t:number,a:number,r=0):XYZ{
  const j=Math.min(sections.length-2,Math.floor(t)),ratio=t-j
  const [y,w,d,z]=sections[j].map((n,i)=>lerp(n,sections[j+1][i],ratio))
  const k=smoothstep(y,.95,1)
  const amplitude=1-.44*smoothstep(y,1.071,1.313)
  const ridge=sin(a*4-y*46)+.82*sin(11*a+y*22)
  const p=Math.pow(.5+.5*cos(71*y+1.117*ridge+5*a),4)
  const delta=r+amplitude*(.00246*ridge+.0037*cos(9*a+y*23)-.00657*p)
  return [(w+delta)*sgnPow(cos(a),.86),y+.00219*cos(17*a+35*y)+.00271*ridge*k,
    z-(d+delta)*sgnPow(sin(a),.87)]
}

function pressure(b:Build){
  const rings=Array.from({length:sections.length*3-2},(_,i)=>
    Array.from({length:62},(_,j)=>garment(i/3,TAU*j/62)))
  b.loft(rings,(k,j)=>k===21?nylon:k===30||k===47?thread:j===42||k===54?foam:white,'soft')
  b.sphere([0,.773,.048],[.152,.074,.111],foam,'soft')
  // The fastening ring has a padded, recessed inner rim. Its upper edge
  // ends below the display sightline rather than capping the whole neck.
  for(const [r,h,d,color] of [
    [.17,1.336,.014,nylon],[.169,1.35,.005,alu],[.163,1.355,.004,oring],
    [.159,1.359,.005,steel],[.147,1.364,.003,graphite],[.142,1.367,.005,dark],
  ])b.rod([0,h,-.03],[0,h+d,-.03],r,color,'metal',72)
  b.face([0,1.364,-.03],Y,negZ,()=>{
    for(let i=0;i<24;i++){
      const t=TAU*i/24
      rivet(b,[.153*sin(t),.153*cos(t),.0003],.0037)
    }
    b.hoop([0,0,.008],.133,.009,oring,'rubber',72)
    b.hoop([0,0,.005],.113,.014,graphite,'soft',72)
    b.disc([0,0,.007],.114,.003,0x333434,'soft',64)
  })
  for(const i of [5.77,7.39,9.211,11.183,14.1,17.69]){
    edge(b,t=>garment(i,TAU*t,.0019),42,i===7.39?.0064:.0034,i===7.39?nylon:foam)
  }
  for(const a of [.527,2.68,3.81,5.615])edge(b,t=>garment(2.5+16*t,a,.0008),36,.00212)
  // Bearing between the waist and the lower torso. The two annuli overlap
  // so the fabric can bunch as the boots turn relative to the shoulders.
  const ring=(t:number,h:number,r:number):XYZ=>
    [(.22+r)*cos(t*TAU),.936+h-.0051*sin(t*TAU),.023-(.171+r)*sin(t*TAU)]
  for(const [h,r,c] of [[-.005,.013,steel],[.004,.008,alu],[.017,.0078,oring]]){
    b.cable(Array.from({length:41},(_,i)=>ring(i/40,h,.003)),r,c,'metal',52,8)
  }
  for(const s of [-1,1]){
    b.at([s*.207,1.286,-.033],()=>{
      cover(b,O,[.191,.232,.271],.086,16+s,.63,white)
    },[-.075,0,s*-.261])
  }
}

// White protective caps and hose disconnects under the display.
function fittings(b:Build){
  for(const s of [-1,1]){
    b.at([s*.101,1.067,-.144],()=>{
      for(const [z,r,w,c] of [[0,.048,.047,foam],[.027,.044,.026,steel],
        [.044,.04,.013,alu],[.052,.037,.008,oring],[.066,.024,.032,0xaf9769],
        [.076,.02,.017,0x8f8c84]]){
        b.disc([0,0,z],r,w,c,c===foam?'soft':'metal',c===alu?12:24)
      }
      for(let j=0;j<8;j++)rivet(b,[.031*cos(TAU*j/8),.031*sin(TAU*j/8),.057],.0029)
    },[-.327,s*.182+PI,0])
    b.cable([[s*.121,1.04,-.213],[s*.159,1.015,-.227],[s*.187,.983,-.18],
      [s*.202,.96,-.119],[s*.181,.93,-.082]],.0138,s<0?teflon:nylon,'soft',21,9)
    b.cable([[s*.135,1.285,-.18],[s*.199,1.309,-.105],[s*.236,1.276,-.078]],
      .015,ivory,'soft',12,8)
    b.at([s*.19,1.258,-.134],()=>cover(b,O,[.086,.169,.053],.018,7,.23,white),
      [.05,-s*.61,s*-.237])
  }
  b.box([0,1.057,-.163],[.094,.074,.038],steel,'metal',.004)
  b.box([0,1.053,-.18],[.063,.048,.021],alu,'metal',.003)
  for(const x of [-.018,0,.018])b.disc([x,1.054,-.194],.005,.011,graphite,'metal',6)
}

// The chest box carries a white protective flap between the two control
// groups. The wearer's view of the display is from above, via the mirror.
function controls(b:Build){
  b.face([0,1.207,-.189],negZ,Y,()=>{
    cover(b,[0,-.008,-.012],[.329,.201,.15],.023,2,.312,foam)
    b.box([0,.009,.063],[.286,.169,.062],alu,'metal',.009)
    b.box([0,.004,.095],[.278,.153,.01],0x61605c,'metal',.004)
    for(const s of [-1,1]){
      b.box([s*.131,.006,.103],[.018,.154,.017],0xb6b6ad,'metal',.004)
      b.box([s*.092,.012,.103],[.054,.137,.016],0xdbd9cd,'paint',.004)
      for(const y of [-.061,.004,.069])rivet(b,[s*.132,y,.111],.00413)
      for(let j=0;j<3;j++){
        const y=.047-.044*j
        b.box([s*.092,y,.112],[.021,.027,.011],graphite,'metal',.002)
        b.rod([s*.092,y,.119],[s*.092,y+(j===1?.006:-.008),.139],.0047,alu,'metal')
        b.box([s*.092,y+(j===1?.006:-.008),.14],[.009,.013,.012],
          j===2?red:0x66635d,'paint',.003)
      }
      b.decal([s*.092,.068,.113],.043,.011,idTag(s<0?'COMM':'FREQ'))
      cover(b,[s*.147,.047,.087],[.05,.11,.049],.014,19+s,.18,white)
      b.box([s*.155,.032,.112],[.039,.065,.004],ivory,'soft')
    }
    cover(b,[0,.006,.108],[.129,.161,.036],.011,7,.208,ivory)
    b.box([0,.013,.129],[.119,.135,.011],teflon,'soft',.005)
    b.decal([0,.016,.135],.099,.099,patch('station'))
    b.box([0,.081,.13],[.124,.013,.012],thread,'soft',.003)
    b.box([0,-.062,.131],[.081,.019,.014],white,'soft',.004)
    b.decal([0,-.062,.139],.048,.013,idTag('EMU 13','#dcdad1','#312d27'))
    b.face([0,.105,.081],Y,Z,()=>{
      b.box(O,[.274,.119,.02],0xaaa495,'paint',.006)
      b.box([-.017,.011,.011],[.167,.061,.012],0x56514a,'metal',.003)
      b.box([-.017,.012,.017],[.153,.046,.007],dark,'rubber',.003)
      // The 12-position live display sits inside the raised bezel.
      b.box([-.017,.012,.0205],[.146,.036,.002],0x152020,'paint')
      for(const x of [-.095,.061])for(const y of [-.013,.035])
        rivet(b,[x,y,.017],.00287)
      b.decal([.09,.012,.012],.043,.021,idTag('EV 1','#e4e3d9'))
      b.rod([.121,-.047,.017],[.121,.047,.017],.0053,steel)
      for(const x of [-.113,.113])for(const y of [-.049,.049])rivet(b,[x,y,.012],.004)
    })
    b.box([0,-.102,.05],[.222,.043,.09],0xb3b0a4,'metal',.01)
    b.decal([.065,-.102,.0952],.051,.029,placard('OXYGEN',5,true))
    for(let k=0;k<4;k++){
      const x=-.087+.031*k
      b.disc([x,-.101,.098],.012,.008,oring,'metal')
      b.disc([x,-.101,.107],.009,.012,k===1?0xa54527:alu,'metal',10)
    }
    b.cable([[.121,.107,.066],[.093,.142,.045],[.058,.14,.02],
      [.052,.106,-.006]],.00266,nylon,'soft',16)
    for(const s of [-1,1])b.box([s*.127,.107,.081],[.037,.007,.023],0xad6a28,'paint')
  })
}

/** Reusable sliding jaw, curved back and squeeze lever of a small tether
 * hook. The safety tether has its own full-size hook at the anchor. */
export function smallHook(b:Build){
  b.cable([[-.013,.017,0],[-.028,.046,0],[-.027,.076,0],[-.009,.093,0],
    [.013,.09,0],[.024,.076,0],[.023,.064,0]],.0067,alu,'metal',24,7)
  b.rod([.009,.015,0],[.023,.069,0],.0041,steel,'metal')
  b.rod([-.013,.003,0],[-.036,.04,0],.0044,alu,'metal')
  b.box([0,.012,0],[.029,.031,.017],steel,'metal',.004)
  b.box([0,.012,.009],[.023,.017,.006],alu,'metal',.002)
  rivet(b,[0,.015,.011],.0046)
  b.rod([0,0,0],[0,-.01,0],.0092,oring,'metal',12)
  b.rod([0,-.01,0],[0,-.031,0],.015,0xbcb9ad,'metal',18)
}

// Modular mini-workstation. Tie-down points and tethers are distinct
// from the safety line so the wearer can change rails while using tools.
function workstation(b:Build){
  for(const s of [-1,1]){
    b.at([s*.195,.931,-.13],()=>{
      b.box(O,[.048,.087,.075],alu,'metal',.009)
      b.rod([-.033,0,0],[.033,0,0],.028,steel,'metal',20)
      b.face([s*.034,0,0],new Vector3(s,0,0),Y,()=>{
        b.disc(O,.027,.007,alu,'metal')
        b.disc([0,0,.006],.017,.009,oring,'metal')
        b.box([0,.004,.021],[.017,.031,.024],plug,'metal',.004)
        for(const x of [-.022,.022])rivet(b,[x,0,.005],.004)
      })
      b.rod([0,0,-.006],[-s*.021,.107,-.174],.0117,0x726f65,'metal',12)
      b.rod([0,.017,-.038],[-s*.015,.079,-.137],.0169,alu,'metal',18)
      b.at([-s*.021,.107,-.178],()=>{
        b.box(O,[.04,.06,.056],steel,'metal',.007)
        b.rod([-.024,0,0],[.023,0,0],.02,alu,'metal',14)
      })
    })
    b.at([s*.137,1.044,-.311],()=>{
      b.box(O,[.052,.052,.062],0x94948d,'metal',.009)
      b.box([0,.027,-.007],[.035,.009,.034],alu,'metal',.002)
      b.disc([0,-.002,-.033],.017,.008,oring,'metal')
      b.disc([0,-.002,-.038],.011,.005,steel,'metal',6)
      b.cable([[-.013,0,.014],[-.033,.036,.02],[-.01,.061,.011],[.034,.056,.011],
        [.03,.02,.005],[.017,.003,.008]],.0054,alu,'metal',13,7)
    })
  }
  b.rod([-.174,1.037,-.311],[.174,1.037,-.311],.016,alu,'metal',20)
  b.box([0,1.039,-.309],[.212,.045,.043],dark,'metal',.006)
  b.face([0,1.039,-.333],negZ,Y,()=>{
    b.box(O,[.213,.041,.014],alu,'metal',.003)
    for(let i=-3;i<=3;i++){
      b.box([i*.03,0,.008],[.018,.031,.009],steel,'metal',.002)
      rivet(b,[i*.03,.007,.013],.0044)
    }
    b.at([-.043,.025,.006],()=>{
      b.rod([0,0,0],[0,.096,0],.012,steel,'metal',12)
      b.rod([0,.014,0],[0,.091,0],.033,0xa5a49e,'metal',22)
      b.rod([0,.023,0],[0,.026,0],.0335,oring,'metal',24)
      b.hoop([0,.135,.006],.038,.0048,steel,'metal')
      b.rod([0,.091,.005],[0,.101,.006],.019,alu,'metal',14)
    },[-.311,-.257,.124])
    b.at([.047,.034,.018],()=>smallHook(b),[.081,.228,-.284])
    b.box([.096,-.009,.022],[.023,.027,.04],0xb2afa3,'metal',.004)
  })
  b.cable([[-.043,1.068,-.346],[-.062,.981,-.351],[-.136,.937,-.319],
    [-.157,.909,-.228],[-.19,.879,-.196]],.0079,ivory,'soft',23,7)
  b.at([-.141,.903,-.221],()=>smallHook(b),[2.175,.258,-.498])
}

export function torso(out:Garment){
  out.add(v=>['Waist','HUT',smoothstep(v.y,.852,1.074)],pressure)
  out.add('Waist',harness)
  out.add('HUT',b=>{
    fittings(b)
    controls(b)
    workstation(b)
  })
}

