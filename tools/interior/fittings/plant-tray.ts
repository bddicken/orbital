import {Build,Random,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw} from './mechanical'
import {line} from './lines'
import {legend,stock} from './markings'
import {pepperCrop} from './pepper-crop'

export const plantFloor=-.196,trayCenter=-.263,travel=.27
const sides=[-1,1],dark=0x222425,alu=0xb5b6b2,cream=0xd2d1c8

// The root module comprises four quadrants. Four positions along
// each of the three wick strips per quadrant give 48 planting sites.
// One plant remains from each quadrant after thinning.
function quadrant(b:Build,q:number){
  cover(b,[0,-.006,.101],.215,.023,.21,m.gun,'metal',.005)
  b.box([0,-.001,0],[.212,.004,.201],dark,'rubber')
  const r=new Random(q*171+9997)
  for(let j=0;j<3;j++){
    const z=(j-1)*.067
    b.box([0,.0017,z],[.173,.0042,.021],0xaaa48e,'soft')
    b.box([0,.0039,z],[.168,.0043,.0155],cream,'soft')
    for(const s of sides){
      b.box([0,.0029,z+s*.013],[.186,.0036,.0031],alu,'metal')
      b.box([0,.00196,z+s*.023],[.202,.0022,.014],0x343632,'paint')
      for(let i=0;i<11;i++){
        const x=.01672*(i-5)
        b.rod([x,.0027,z+.023*s],[x,.0034,z+.023*s],.00173,0x111519,'rubber',6)
      }
      b.rod([s*.095,0,z],[s*.095,.005,z],.0035,m.nickel,'metal',8)
    }
    for(let k=0;k<4;k++){
      const x=(k-2)*.039
      const remnant=k===2&&j===1
      b.rod([x,.004,z],[x,.0064,z],remnant?.0065:.0026,0x554631,'soft',7)
      const dx=r.range(-.0013,.0013)
      if(!remnant)b.rod([x,.0057,z],[x+dx,.0083,z+dx],.00121,0xb09c70,'soft',5)
      if(k%2===0)b.at([x+.012,.0065,z],()=>{
        legend(b,[0,0,0],.016,.006,(q*12+j*4+k+1).toString(),'foil')
      },[-Math.PI/2,0,0])
    }
  }
}

function manifold(b:Build){
  for(const s of sides){
    b.box([.221*s,-.021,0],[.008,.044,.449],m.iron,'metal')
    b.box([0,-.019,s*.219],[.446,.041,.009],m.aluminum,'metal')
    for(let j=0;j<6;j++)screw(b,(j-2.5)*.072,s*.011-.019,.224,.00271)
    const path:XYZ[]=[[.208*s,-.001,-.199],[.216*s,.011,-.171],[.216*s,.012,-.055],
      [.218*s,.012,.058],[.216*s,.01,.162],[.196*s,.011,.197],[.16*s,.005,.21],[.148*s,-.003,.215]]
    line(b,path,.00369,{color:dark,ties:[.165,.585,.823],tags:[[.296,'SC '+(s<0?'A':'B')]]})
    b.box([.146*s,-.007,.216],[.035,.021,.018],m.gun,'metal')
    b.disc([s*.144,-.009,.229],.007,.009,alu,'machined',12)
    b.disc([s*.144,-.009,.235],.0038,.005,m.iron,'rubber',11)
  }
  grab(b,[0,-.023,.223],.124,.023,.0054,alu)
  legend(b,[-.116,-.025,.224],.068,.013,'PH-04','dark')
  stock(b,[.098,-.023,.224],.06,9)
}

export function plantTray(b:Build){
  for(const s of sides){
    b.box([s*.204,plantFloor-.058,trayCenter],[.037,.013,.481],m.nickel,'metal')
    b.box([s*.204,plantFloor-.049,trayCenter],[.019,.006,.453],m.gun,'metal')
    b.rod([s*.215,plantFloor-.049,trayCenter-.212],[s*.215,plantFloor-.049,trayCenter+.221],.0048,alu,'machined',9)
  }
  const center:XYZ=[0,plantFloor,trayCenter]
  b.part({name:'PH-04 carrier',labels:['Extend tray','Stow tray'],pivot:center,
    axis:[0,1,0],angle:0,shift:[0,0,travel],seconds:1.24,behind:'APH door',glazed:true},d=>{
    d.at(center,()=>{
      d.box([0,-.031,0],[.442,.021,.44],0x595957,'metal')
      d.box([0,-.042,0],[.427,.002,.408],alu,'metal')
      for(const s of sides){
        d.box([s*.131,-.04,0],[.051,.008,.43],0xa1a5a0,'metal')
        for(const t of sides){
          const id=(s>0?1:0)+(t<0?2:0)
          d.at([s*.108,0,t*.104],()=>quadrant(d,id))
        }
      }
      manifold(d)
      d.at([0,.005,0],()=>pepperCrop(d))
    })
  })
}
