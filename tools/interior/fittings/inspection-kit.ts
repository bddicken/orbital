import {Build,TAU,type XYZ} from '../mesh'
import {packet} from './packet'
import {metal as m,screw} from './mechanical'
import {annulus,turned} from './rings'
import {line} from './lines'
import {stock} from './markings'
import {pad} from './restraints'

const dark=0x1f262d,black=0x14181c,steel=0x899395

// Each collapsed nitrile glove has an irregular rolled cuff and
// separate fingers. The index and middle fingers curl toward the bag.
function nitrile(b:Build,sign:number,seed:number){
  const color=seed===1?0x498cba:seed===2?0x6eaace:0x529dc9
  const palm:XYZ[][]=[]
  const along=[[.032,-.033],[.043,-.027],[.045,-.018],[.043,.001],[.042,.017],
    [.041,.026],[.039,.033],[.039,.049],[.04,.063],[.043,.071],[.045,.077],
    [.045,.08],[.043,.08],[.041,.075],[.039,.065]]
  for(let i=0;i<along.length;i++){
    const [r,y]=along[i]
    const line:XYZ[]=[]
    for(let j=0;j<22;j++){
      const a=j*TAU/22
      const z=(.0081+.0008*Math.cos(i*.7))*(i<12?1:.51)
      const crease=.0029*Math.sin(a*6+seed+i*.32)+.0016*Math.sin(a*8-i*2.33)
      line.push([r*Math.cos(a)+.0023*Math.cos(a*5+3*i)+.004*Math.sin(7*y),
        y+.0034*Math.sin(4*a+.5*i+seed)-sign*.004*Math.cos(a),
        -z*Math.sin(a)+crease+.002*Math.cos(a*2-.391*i+sign)])
    }
    palm.push(line)
  }
  b.loft(palm,i=>i>=12?0x386b95:color,'rubber')
  b.cable([...palm[11],palm[11][0]],.00121,color,'rubber',24,6)
  const finger=(n:number)=>{
    const rows:XYZ[][]=[]
    const width=n===4?.0126:.0096-n*.00031
    const length=[.079,.081,.069,.057,.071][n]
    for(let k=0;k<=9;k++){
      const t=1-k*.111
      const curl=.009*Math.sin(3.2*t-.41+.22*n)+.007*Math.cos(t*6.38+seed*.81+n*.976)
      const root=n===4?-.036:(n-1.5)*.02
      const dx=n===4?-.027*Math.sin(t*2.89):.0074*Math.sin(t*2.1+n-1.36)
      const x=(root+dx+.0018*Math.sin(8*t))*sign
      const y=n===4?.018-length*t:-.016-length*t+.008*t**4
      const z=(n===4?.004:0)+.0037*Math.sin(t*7+n)+.90*curl-.011*t**3
      const radius=width*(1.16-.24*t)*Math.min(1,Math.sqrt(Math.max(.0001,1-t**7)))
      rows.push(Array.from({length:9},(_,j):XYZ=>{
        const a=TAU*j/9
        const r=radius*(1+.132*Math.sin(5*a+k+seed)+.063*Math.sin(k*2.58))
        return [x+r*Math.cos(a),y+.0024*Math.sin(3*a+k),z-.59*r*Math.sin(a)]
      }))
    }
    b.loft(rows,color,'rubber')
  }
  for(let i=0;i<5;i++)finger(i)
}

function gloves(b:Build){
  b.at([-.02,-.068,.0955],()=>{
    packet(b,.246,.225,'NITRILE GLOVES',d=>{
      d.at([-.052,-.003,-.008],()=>nitrile(d,-1,1),[.062,0,-.087])
      d.at([.041,.004,-.009],()=>nitrile(d,1,2),[-.05,-.052,.192])
      d.at([.01,-.003,.018],()=>nitrile(d,1,3),[-.056,.043,-.287])
    })
  },[.032,0,-.293])
  pad(b,[-.017,-.045,.044],.086,.098,0x777874)
  b.box([-.014,-.049,.053],[.067,.07,.014],0xc2bdb2,'soft',.006)
}

function torch(b:Build){
  b.at([-.044,.174,.077],()=>{
    b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.014,-.096],[.015,-.091],[.015,-.074],[.014,-.073],[.014,.039],
        [.015,.047],[.022,.059],[.022,.085],[.019,.088],[.017,.087],[.017,.072],[.006,.061],[.006,-.096]],
        dark,'metal',22)
      b.disc([0,0,-.096],.013,.005,black,'rubber',16)
      b.disc([0,0,-.1],.008,.006,0x5e6467,'rubber',16)
      annulus(b,[0,0,.066],.0228,.02,.005,steel,'metal',22)
      annulus(b,[0,0,.082],.0187,.0168,.006,m.silver,'machined',20)
      turned(b,[0,0,0],[[.017,.082],[.006,.071],[.006,.066],[.018,.068]],m.silver,'machined',20)
      b.disc([0,0,.069],.0058,.004,m.straw,'paint',14)
      b.disc([0,0,.084],.017,.002,0xb3c9cb,'instrumentGlass',18)
      for(let j=0;j<7;j++)annulus(b,[0,0,-.084+j*.00192],.0155,.014,.0011,black,'rubber',14)
      for(let j=0;j<18;j++){
        const a=j*TAU/18,x=.014*Math.cos(a),y=.014*Math.sin(a)
        b.rod([x,y,-.043],[x,y,.026],.00146,black,'rubber',5)
      }
    },[0,Math.PI/2,0])
    b.box([-.003,0,-.019],[.077,.038,.019],dark,'rubber',.005)
    for(const x of [-.029,.024]){
      b.rod([x-.004,0,0],[x+.004,0,0],.0178,black,'rubber',17)
      b.box([x,0,-.011],[.009,.034,.018],black,'rubber')
    }
    b.box([-.005,0,.015],[.029,.011,.003],m.nickel,'metal')
    stock(b,[-.006,0,.017],.027,22)
    b.box([-.086,.018,-.004],[.018,.009,.016],dark,'metal')
    screw(b,-.086,.018,.004,.0031)
    line(b,[[-.086,.018,.002],[-.099,.056,.01],[-.064,.088,.009],[.004,.067,-.018],
      [.047,.038,-.012],[.088,-.012,-.013],[.066,-.056,.029],[.016,-.044,.041],
      [-.044,-.035,.021],[-.101,-.007,.022],[-.086,.018,.004]],.0025,
      {color:0x514e44,jacket:'fabric',ties:[.026,.328,.79]})
  },[-.04,-.069,.528])
}

export function inspectionKit(b:Build){
  gloves(b)
  torch(b)
}
