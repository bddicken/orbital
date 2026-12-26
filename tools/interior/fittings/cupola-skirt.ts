import {Build,Random,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {cushion} from './padded-guard'
import {audioTerminal,utilityPanel} from './cupola-utility'
import {line} from './lines'
import {pad} from './restraints'
import {annulus} from './rings'
import {document} from './papers'
import {crewPatch} from './patches'

const blue=0x125181,black=0x141719,plate=0x25272a,grey=0x9e9e98
const sides=[-1,1]

// The covers form a shallow air plenum. Leave the large flat surfaces
// clear of fictional gauges and repeat only the structural track.
function panels(b:Build,i:number,random:Random){
  const split=[-.145,.083,.069,.114,-.112,-.071][i]
  for(const s of sides){
    const w=.384-s*split,x=(split+s*.384)*.5
    b.at([x,-.178,-.007],()=>{
      cover(b,[0,0,.007],w-.004,.311,.012,random.pick([0x15171a,0x1c2024,0x242326]),'anodized')
      b.detail(()=>{
        for(const sign of sides){
          for(const y of [-.142,.004,.142])screw(b,sign*(w*.5-.013),y,.007,.0036,true)
        }
      })
    })
  }
  for(const s of sides){
    const x=(i===1?.361:.342)*s
    b.box([x,-.177,.003],[.024,.295,.009],m.iron,'anodized')
    for(let n=-3;n<=3;n+=2){
      const y=n*.044-.176
      b.disc([x,y,.009],.008,.005,m.gun,'metal',12)
      screw(b,x,y,.011,.0036,true)
    }
    if(i!==1){
      pad(b,[x*.88,-.045,.0009],.032,.026,0x8b8c8e)
      pad(b,[x*.812,-.287,.0009],.026,.029,0xa7a5a2)
    }
  }
  if(i!==1){
    legend(b,[.259,-.298,.00043],.074,.012,'CUP1  P'+(1+i),'foil')
    stock(b,[-.27,-.092,.00045],.059,6+i)
  }
}

function clamp(b:Build,at:XYZ,s:number,r:number){
  b.at(at,()=>{
    b.at([0,0,0],()=>{
      annulus(b,[0,0,.014],r+.006,r+.00016,.028,grey,'metal',20)
    },[0,Math.PI/2,0])
    cover(b,[0,0,-.016],.038,.049,.041,plate,'anodized',.006)
    b.rod([0,0,-.039],[0,0,-.088],.0134,m.tungsten,'metal',12)
    cover(b,[0,0,-.077],.061,.062,.023,m.iron,'metal')
    b.detail(()=>{
      studs(b,[0,0,-.077],.044,.043,false,.0029)
      screw(b,s*.004,0,.021,.0038)
    })
  })
}

function rails(b:Build,i:number){
  const x=.386,z=.099
  // One saddle per shared corner. The two rail ends are separated
  // inside the joint instead of occupying the same volume.
  b.at([-x,0,z],()=>{
    cover(b,[0,0,-.041],.065,.055,.066,plate,'anodized',.007)
    b.disc([0,0,-.029],.02,.054,m.iron,'metal',16)
    b.disc([0,0,.002],.025,.044,m.aluminum,'metal',14)
    b.disc([0,0,.023],.018,.008,m.gun,'anodized',12)
    b.detail(()=>screw(b,0,0,.027,.0056))
  },[0,Math.PI/6,0])
  b.rod([-.374,0,z],[.374,0,z],.0167,blue,'metal',20)
  const tag=i===1?.21:.15-.035*i
  b.rod([tag,0,z],[tag+.031,0,z],.0175,m.tape,'soft',18)
  for(const s of sides){
    b.rod([s*.373,0,z],[s*(i===1?.356:.341),0,z],.0176,0x354153,'polymer',18)
    if(i!==1)b.rod([s*.238,0,z],[s*.26,0,z],.0175,black,'soft',16)
  }
  if(i===1||i===3)return
  const w=i===4?.258:i===0||i===2?.22:.273
  b.rod([-w,-.303,.091],[w,-.303,.091],.0148,blue,'metal',18)
  for(const s of sides){
    clamp(b,[s*w,-.303,.091],s,.0148)
    b.disc([s*w,-.303,.115],.016,.009,m.tungsten,'metal',8)
    b.rod([s*(w-.103),-.303,.091],[s*(w-.075),-.303,.091],.0155,s>0?m.tape:m.black,'soft',18)
  }
}

function guards(b:Build,i:number){
  const brown=i===0||i===2||i===5
  cushion(b,[0,.06,.013],[.762,.071,.044],i+29,
    brown?[0x533d2f,0x866647,0x624936]:[0x1d2730,0x484b50,0x303237],
    [-.313,-.169,.136,.312])
  if(i===1)return
  if(i===0||i===2||i===4||i===5){
    const x=i===2?-.017:i===5?.015:0
    cushion(b,[x,-.359,.014],[.601,.049,.041],i+12,
      [0xdfded9,0xc4c4c0,0xc5c6c3],[-.245,.194])
  }
}

function serviceBox(b:Build,i:number){
  b.at([i===4?-.02:.033,-.151,.018],()=>{
    cover(b,[0,0,.003],.277,.154,.024,plate,'anodized')
    studs(b,[0,0,.003],.255,.132,true,.004)
    for(const s of sides){
      const x=s*.071
      b.at([x,0,.004],()=>{
        cover(b,[0,0,.008],.08,.096,.011,black,'anodized')
        cover(b,[0,0,.006],.067,.087,.009,m.iron,'metal')
        for(let j=0;j<11;j++){
          b.at([0,(j-5)*.0073,.011],()=>{
            b.box([0,0,0],[.068,.0015,.0108],m.gun,'anodized')
          },[-.491,0,0])
        }
      })
    }
    legend(b,[0,.063,.00343],.065,.013,'AIR RETURN','black')
    warning(b,[0,-.054,.00349],.048,'vent')
  })
}

function bundle(b:Build,i:number){
  // Harness ends pass behind the covers. Clips hold the loose service
  // loops flat in microgravity.
  const side=i%2?1:-1
  for(const j of [-1,1]){
    const x=j*.304
    const path:XYZ[]=[[x,-.249,-.01],[x,-.216,.035],[x*.902,-.139,.038],
      [x*.802,-.092,.027],[x*.808,-.071,.034],[x*.47,-.044,i===3?.017:.045],[x*.24,-.018,-.015]]
    line(b,path,j===side?.0064:.0046,{jacket:j===side?'loom':'tracer',
      color:j===side?m.tape:plate,ties:[.183,.395,.767],tags:j===side?[[.527,'CUP '+(i+1)]]:[]})
  }
}

export function skirt(b:Build,i:number){
  b.fitting('Cupola panel '+(i+1),[0,-.141,0],.824,.442,()=>{
    b.at([0,.141,0],()=>{
      b.at([0,0,i===1?-.007:0],()=>panels(b,i,new Random(33471+i)))
      rails(b,i)
      guards(b,i)
      if(i===1)return
      bundle(b,i)
      if(i===0||i===2)utilityPanel(b,i===0?1:-1)
      if(i===3)audioTerminal(b)
      if(i===4){
        serviceBox(b,i)
        // Today's list of places to photograph, and the photographer's patch.
        document(b,[.177,-.172,.0004],.088,.128,'PHOTO LIST',['ETNA  06 14','NILE DELTA  06 21','ARAL SEA  07 46','AURORA  S PASS','LIMA AT NIGHT','*USE 400 MM'],{turn:-.04,hold:'tape',curl:.35})
        crewPatch(b,[-.226,-.196,.0006],.074,20,.06)
      }
    })
  })
}
