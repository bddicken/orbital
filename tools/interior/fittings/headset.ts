import {Build,type XYZ,type Paint} from '../mesh'
import {legend,stock} from './markings'
import {metal as m,screw} from './mechanical'
import {annulus} from './rings'
import {line} from './lines'

const black=0x191c21,cushion=0x252629,shell=0x739383

function ear(b:Build,tint:Paint){
  b.disc([0,0,0],.039,.028,black,'rubber',22)
  b.disc([0,0,.014],.036,.016,tint,'paint',24)
  b.sphere([0,0,.02],[.036,.036,.012],tint,'paint')
  b.disc([0,0,.032],.018,.004,tint)
  for(const s of [-1,1])screw(b,.014*s,0,.034,.0016,true)
  legend(b,[0,.004,.03437],.019,.007,'COM','foil')
  b.box([0,-.006,.0345],[.011,.001,.001],black)
  b.disc([0,0,-.016],.025,.004,0x17171a,'soft',18)
  for(const r of [.027,.033])b.hoop([0,0,-.023],r,.008,cushion,'soft',24)
  annulus(b,[0,0,-.017],.041,.025,.008,black,'rubber',24)
  for(const s of [-1,1]){
    b.rod([s*.034,0,.003],[s*.045,0,.003],.0062,black,'rubber',9)
    b.rod([s*.041,0,.003],[s*.046,0,.003],.0042,m.aluminum,'metal',8)
    b.cable([[s*.042,0,.003],[s*.042,.022,.003],[s*.018,.045,.003],[s*.003,.047,.003]],
      .0032,black,'metal',9)
    b.detail(()=>b.hoop([0,0,s<0?-.011:.012],.038,.0016,0x383639,'rubber',22))
  }
  b.box([0,.052,.003],[.018,.022,.009],black,'rubber',.003)
  b.rod([0,.049,.003],[0,.062,.003],.006,m.nickel,'metal',10)
}

// Centred at ear height, facing the local +Z axis. Communications
// headset on a hook, or the same pliable band fitted over a crew head.
export function headset(b:Build,at:XYZ,angle:XYZ=[0,0,0],tint:Paint=shell,lead=true){
  b.at(at,()=>{
    const point=(i:number,r:number,z:number):XYZ=>{
      const t=Math.PI*i/24
      return [r*Math.cos(t),.052+r*Math.sin(t),z]
    }
    const rows:XYZ[][]=[]
    for(let j=0;j<=24;j++){
      const wide=j>=3&&j<=21
      const r=wide?.092:.0865,h=wide?.017:.011
      rows.push([point(j,r,-h),point(j,r,h),point(j,.0777,h),point(j,.0777,-h)])
    }
    b.loft(rows.reverse(),(i)=>i<3||i>=21?m.nickel:cushion,'soft')
    b.detail(()=>{
      for(const s of [-1,1])b.cable(rows.slice(3,22).map(row=>row[s>0?0:1]),.00088,0x656460,'soft',22)
    })
    for(const s of [-1,1]){
      const x=s*.08
      b.at([x,0,0],()=>ear(b,tint),[.044,s*Math.PI/2,-.123*s])
      b.box([s*.08,.085,0],[.013,.023,.029],black,'rubber',.004)
      b.rod([x,.053,0],[s*.079,.085,0],.004,m.aluminum,'metal')
    }
    stock(b,[.079,.085,.0151],.018,6)
    b.sphere([.114,-.017,.01],[.013,.013,.015],black,'rubber')
    b.cable([[.114,-.017,.009],[.117,-.03,.035],[.088,-.047,.092],[.044,-.048,.114],
      [.021,-.049,.117]],.0031,black,'rubber',15)
    b.sphere([.012,-.049,.115],[.019,.009,.01],0x1b1b19,'soft')
    if(lead)line(b,[[.089,-.026,.003],[.09,-.055,-.012],[.086,-.081,-.01],
      [.123,-.102,-.046],[.144,-.079,-.062],[.163,-.032,-.063]],.0033,
      {jacket:'fabric',color:black})
  },angle)
}
