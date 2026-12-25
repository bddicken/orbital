import {Build,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw} from './mechanical'
import {rim} from './shell'
import {inspectionKit} from './inspection-kit'
import {quilting} from './quilting'
import {pad} from './restraints'
import {legend,stock} from './markings'
import {kobairoFrame} from './kobairo-frame'

const pair=[-1,1],alu=0xafafa5,ivory=0xdad7cc
const edge=-.216

function blanket(d:Build){
  d.at([0,0,.0184],()=>{
    cover(d,[0,0,.004],.35,.696,.01,0xab9362,'soft')
    for(const s of pair)for(let j=0;j<3;j++){
      const id=1+j+(s<0?3:0)
      d.at([s*.086,.227*(1-j),.004],()=>{
        quilting(d,.169,.224,.024,0xc7ae79,id,'P00'+id)
      })
    }
    rim(d,[0,0,.01],.37,.716,.009,.009,.012,alu,'metal',2)
  },[0,Math.PI,0])
}

function face(d:Build){
  cover(d,[0,0,.044],.415,.776,.025,ivory,'paint',.006)
  for(const s of pair){
    const y=s*.269
    d.rod([edge,y-.028,.029],[edge,y+.028,.029],.008,alu,'machined',12)
    d.box([-.204,y,.03],[.029,.049,.015],alu,'metal')
    d.box([-.18,y,.045],[.052,.039,.007],m.aluminum,'metal')
    for(const k of pair)screw(d,-.18+k*.015,y,.049,.0039)
    for(let j=-3;j<=3;j++){
      screw(d,s*.196,j*.104,.044,.0036)
      screw(d,j*.055,s*.375,.044,.0036)
    }
  }
  for(const j of [-1,0,1])for(const s of pair){
    pad(d,[s*.099,.298*j,.044],.107,.035,0x81817a)
    pad(d,[s*.099,.298*j,.0476],.102,.031,0xd1d0c5)
  }
  legend(d,[-.066,.34,.04466],.193,.018,'SAMPLE CARTRIDGE')
  stock(d,[.121,.344,.04469],.096,18)
  for(const s of pair){
    cover(d,[.176,s*.193,.05],.035,.081,.009,m.aluminum,'metal')
    d.box([.177,s*.193,.057],[.03,.062,.016],m.nickel,'metal')
    d.box([.176,s*.19,.064],[.026,.037,.008],m.silver,'metal')
    for(const k of pair)screw(d,.177,s*.193+k*.023,.066,.00281)
  }
  grab(d,[.165,0,.044],.182,.036,.008,m.tungsten,true)
}

export function magazineCover(b:Build){
  const y0=.481
  for(const s of pair){
    b.box([s*.226,y0,-.415],[.012,.81,.793],m.nickel,'metal')
    b.box([s*.2085,y0,-.043],[.039,.81,.083],m.aluminum,'metal')
    b.box([0,y0+s*.385,-.041],[.403,.033,.079],m.tungsten,'metal')
  }
  b.box([0,.882,-.423],[.444,.019,.78],alu,'metal')
  b.box([0,.482,-.806],[.447,.817,.016],m.iron,'metal')
  b.box([0,.482,-.784],[.424,.772,.014],0x887858,'soft')
  b.at([0,y0,0],()=>{
    rim(b,[0,0,.008],.454,.814,.012,.026,.019,ivory,'paint',3)
    rim(b,[0,0,.0095],.408,.767,.008,.009,.017,m.nickel,'metal',3)
    for(const s of pair){
      const cy=.269*s
      b.box([edge,cy,.01],[.014,.107,.013],m.aluminum,'metal')
      for(const k of pair){
        const y=cy+k*.041
        b.box([edge,y,.021],[.013,.018,.017],m.nickel,'metal')
        b.rod([edge,y-.01,.029],[edge,y+.01,.029],.0076,alu,'machined',10)
      }
      b.detail(()=>{
        for(let i=-6;i<=6;i++)screw(b,.221*s,.061*i,.008,.004)
      })
    }
    const axis:XYZ=[edge,0,.029]
    b.part({name:'Kobairo magazine',labels:['Open magazine','Close magazine'],pivot:axis,
      shift:[0,0,0],axis:[0,1,0],angle:-1.641,seconds:1.04},d=>{
      face(d)
      blanket(d)
      inspectionKit(d)
    })
  })
  kobairoFrame(b)
  b.light([.014,.623,-.188],.042,[1,.887,.779])
  b.light([-.082,.259,-.334],.02,[.796,.867,1])
}
