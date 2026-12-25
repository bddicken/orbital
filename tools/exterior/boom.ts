
import {Build,Y,Z,type XYZ} from '../interior/mesh'
import {shoulderSpan} from '../../src/station/canadarm'
import {blanket,canada,cloth,cover,hem,ink,insignia,stitches,ti} from './arm-fabric'
import {label} from './graphics'
import {joint,pitch,v,unit,panTilt} from './joints'
const origin:XYZ=[0,0,0]
const direction=(i:number)=>v(i+1).clone().sub(v(i)).projectOnPlane(pitch).normalize()

function harness(b:Build,side:number){
  for(const sign of [-1,1]){
    b.at([0,0,3.466],()=>{
      b.box([0,.189,.1],[.244,.084,1.09],hem,'soft',.026)
      b.box([0,.267,-.052],[.21,.102,.61],cloth,'soft',.015)
      b.box([0,.32,-.152],[.181,.027,.382],ti,'metal',.004)
      for(let i=0;i<3;i++){
        b.box([0,.336,-.274+i*.12],[.161,.011,.111],i===1?0x9d978c:0xbab8b0,'metal')
      }
      for(const end of [-1,1]) {
        b.box([.037*end,.225,.404],[.041,.026,.358],cloth,'soft')
        b.rod([.037*end,.244,.494],[.037*end,.256,.494],.012,ink,'metal',6)
      }
      b.cable([[.036,.142,.95],[.05,.219,.644],[.062,.252,.388],[.103,.276,.185]],.018,cover,'soft',11)
      b.face([0,.283,.251],Y,Z,()=>b.decal(origin,.14,.044,label('E L E C')))
    },[0,0,sign*Math.PI/2])
  }
  b.box([0,.186,3.688],[.178,.163,1.599],cover,'soft',.027)
  b.box([0,.265,3.743],[.126,.02,1.116],hem,'soft')
  b.box([0,.284,3.814],[.161,.041,.289],ti,'metal',.011)
  b.box([0,.311,3.814],[.15,.014,.27],0xbcbcb1,'metal')
  for(const x of [-1,1]){
    b.cable([[0,.186,4.674],[.094*x,.199,4.566],[.114*x,.196,4.415],
      [.134*x,.169,3.574],[.151*x,.113,3.35],[.188*x,.087,3.21]],.0145,hem,'soft',17)
    for(const z of [3.082,3.507,3.883,4.175,4.434]) {
      b.box([x*.105,.201,z],[.067,.063,.081],cloth,'soft',.012)
      b.rod([x*.11,.228,z],[x*.11,.239,z],.009,0x887764,'metal',6)
    }
  }
  b.face([0,.246,4.46],Y,Z,()=>panTilt(b,side))
}

export function boom(b:Build,index:3|4){
  const side=index===3?1:-1
  const start=v(index).clone(),along=direction(index)
  const end=start.clone().addScaledVector(along,shoulderSpan)
  joint(b,start,pitch,along,index===3?3:5)
  joint(b,end,unit(pitch),along,index===3?4:6)
  // Use a common end-to-elbow coordinate system for the two 35 cm tubes.
  b.face((side===1?start:end).toArray(),along.clone().multiplyScalar(side),pitch.clone().multiplyScalar(side),()=>{
    const rows=[[.142,.134,0],[.224,.17],[.261,.226],[.328,.23],[.393,.214],[.45,.207],[.503,.193]]
    for(let i=0;i<=96;i++)rows.push([.526+6.061*i/96,.193])
    rows.push([6.64,.207],[6.77,.214],[6.811,.221],[6.87,.182],[6.997,.134,0])
    blanket(b,rows,cover,index,36)
    for(const a of [Math.PI*.032,Math.PI*1.032]){
      stitches(b,.51,6.625,a,.193,index)
      insignia(b,canada,1.527,a+Math.PI*.5,a>Math.PI?-1:1,.193,index)
    }
    for(const z of [.395,.524,2.297,2.855,4.852,5.319,6.595]){
      const r=z<.461?.218:z>6.5?.204:.198
      blanket(b,[[z-.012,r-.008],[z-.01,r],[z+.009,r+.001],[z+.017,r-.007]],z===.395?ti:hem,index,32)
    }
    if(index===3)blanket(b,[[.587,.188],[.598,.201],[.674,.201],[.769,.201],[.875,.201],[.895,.188]],0x413334,index,40)
    for(const sign of [-1,1]){
      b.at([0,0,5.14],()=>{
        b.box([0,.189,0],[.141,.039,.192],hem,'soft',.008)
        b.box([0,.216,0],[.087,.02,.159],0x877e6c,'metal')
        b.face([0,.227,0],Y,Z,()=>b.decal(origin,.077,.097,label(index===3?'A':'B','#ece7d6','#372f2a')))
        b.cable([[.034,.183,.44],[.031,.211,.257],[.03,.211,.087]],.015,cover,'soft',8)
      },[0,0,sign*Math.PI*.5])
    }
    harness(b,side)
  })
}
