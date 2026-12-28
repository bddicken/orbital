import {orlanHelmet as shell} from '../../src/crew/orlan'
import {Build,TAU,type XYZ} from '../interior/mesh'
import {annulus,turned} from '../interior/fittings/rings'
import {cover,edge,sgnPow,smoothstep,alu,steel,thread,black,teflon,ivory} from '../emu/textile'

const {PI,sin,cos,sqrt}=Math
const count=68
const ring=(f:(a:number)=>XYZ)=>Array.from({length:count},(_,j)=>f(TAU*j/count))
const pole=(a:number)=>sin(a)>0?.74:.93
function rim(a:number,h=0,z=0):XYZ{
  return [(.164+h)*sgnPow(cos(a),pole(a)),-.005+((sin(a)>0?.151:.157)+h)*sgnPow(sin(a),pole(a)),
    .128+.018*sin(a)+z]
}

// The gold surface is continuous from the narrow chin to the broad
// brow. Ease the exponent to one near the optical axis, where a square
// section would put a cross in the reflected horizon.
function shield(b:Build){
  const rows=Array.from({length:27},(_,i)=>ring(a=>{
    const q=(i/26)*1.568,r=cos(q),m=1-(1-pole(a))*r*r
    return [.164*r*sgnPow(cos(a),m),-.005+(.154-.003*sin(a)*r)*r*sgnPow(sin(a),m),
      .128+.018*sin(a)*r+.14*sin(q)]
  }))
  b.loft(rows,0xdbac72,'visor',undefined,0xdbac72)
  const band=(pairs:number[][],color:number,mat:'metal'|'paint'|'rubber')=>
    b.loft(pairs.map(([h,z])=>ring(a=>rim(a,h,z))),color,mat)
  band([[.018,-.023],[.018,.001],[.016,.008],[.009,.01],[.005,.006],[.005,-.016]],0xc0bcb0,'metal')
  band([[.011,-.008],[.01,.007],[.008,.01],[.002,.01],[-.001,.003],[-.001,-.019]],0x302d2b,'rubber')
  band([[.022,-.035],[.022,-.004],[.021,0],[.017,.002],[.016,-.015]],0xe5e2d8,'paint')
}

// The thermal hood softens from a stitched, almost square cap to the
// shield seal. The seams continue down both sides behind the lamp pods.
function hood(b:Build){
  const shape=(t:number,a:number,h=0):XYZ=>{
    const [x,y,z]=rim(a,.021,-.007)
    const f=smoothstep(t,0,.161),up=sin(a)
    const c=sqrt(1-((Math.max(0,t-.629))/.375)**2)
    const fold=(.0026*sin(13*a+23*t)+.0021*sin(7*a-26*t)+.0023*cos(8*t+5*a))
    const lift=(.005+fold)*smoothstep(t,.015,.05)
    const w=.196+lift+h,v=(up>0?.2:.168)+lift+h
    const m=up>0?.631:.84
    return [(1-f)*x+f*c*w*sgnPow(cos(a),m),
      (1-f)*y+f*(.014+c*v*sgnPow(up,m)),z-.389*t]
  }
  b.loft(Array.from({length:34},(_,i)=>ring(a=>shape(1-i/33,a))),i=>i>30?ivory:teflon)
  b.sphere([0,.016,-.081],[.16,.16,.177],ivory,'soft')
  for(const u of [.14,.212,.288,.36,.55,.95])
    edge(b,t=>shape(.031+t*.858,u*TAU,.0009),28,.0017,thread)
  for(const d of [.048,.21,.415,.704])
    edge(b,t=>shape(d,t*TAU,.00065),58,d===.048?.0028:.00163,thread)
  // A short sun brow with the fasteners at the ends of the stiffener.
  b.at([0,.158,.14],()=>{
    b.box([0,0,-.009],[.284,.023,.068],ivory,'paint',.009)
    b.box([0,-.007,.008],[.275,.011,.029],0xe4e1d6,'soft',.005)
    for(const s of [-1,1]){
      b.box([s*.127,-.002,.022],[.027,.02,.011],s<0?teflon:black,'paint',.003)
      b.disc([s*.127,-.003,.029],.0067,.004,s<0?alu:steel,'metal',14)
    }
  },[.094,0,0])
}

function lamp(b:Build,s:number){
  const camera=s<0
  b.at([s*shell.temple,shell.lensHeight,shell.lensDepth],()=>{
    cover(b,[s*.004,.005,-.096],[.091,.173,.115],.026,.87+s,.493,ivory,undefined,.021)
    b.box([0,0,-.055],[.069,.126,.103],alu,'metal',.006)
    b.box([0,0,-.009],[.065,.085,.017],0x8c8982,'metal',.005)
    b.box([0,0,-.006],[.06,.082,.014],0xd1d0c6,'metal',.004)
    for(const sign of [-1,1]){
      const y=sign*.019
      turned(b,[0,y,0],[[.017,-.004],[.017,.003],[.015,.004],[.014,.003],[.008,.001],[.006,.001],[.006,-.004]],0xd1d0c7,'metal',24)
      b.disc([0,y,.001],.007,.0018,0xe2e6ce,'lamp',16)
      b.sphere([0,y,.002],[.0124,.0124,.0036],sign>0?0xafc5bb:0xc8d3b2,'lamp')
      for(const k of [-1,1]){
        b.disc([k*.024,sign*.035,.001],.0028,.0024,0x4c504b,'metal',10)
        b.disc([k*.024,sign*.035,.0024],.0012,.001,alu,'metal',6)
      }
    }
    b.box([0,.058,-.039],[.054,.028,.075],camera?0x8898a0:0xe4e1db,camera?'metal':'paint',.004)
    b.box([0,.058,-.001],[.026,.021,.003],0x212429,'paint',.001)
    if(camera){
      annulus(b,[0,.058,.004],.009,.0063,.005,steel,'metal',20)
      b.sphere([0,.058,.002],[.006,.006,.002],0x203344,'metal')
      b.box([s*.035,0,-.05],[.003,.116,.084],0x7c8789,'metal')
      for(let i=0;i<7;i++)
        b.box([s*.036,-.047+i*.015,-.049],[.002,.0018,.086],alu,'metal')
    }
    b.box([-s*.008,-.063,-.039],[.042,.042,.054],0xd8d9d1,'paint',.006)
    b.disc([-s*.008,-.06,-.009],.014,.011,0x484c48,'metal',22)
    b.disc([-s*.008,-.06,-.005],.011,.012,ivory,'paint',22)
    b.cable([[s*.016,-.067,-.076],[s*.028,-.109,-.132],[s*.018,-.135,-.239],[s*.003,-.145,-.314]],
      .0067,0xc1b9a6,'soft',17,8)
  })
}

// ISS073-E-0988292. One camera module above the right lamp, paired
// reflectors in each head and two smaller fittings below.
export function helmet(b:Build){
  b.at([0,shell.y,shell.z],()=>{
    hood(b)
    shield(b)
    for(const s of [-1,1])lamp(b,s)
    b.at([0,-.158,.002],()=>{
      b.hoop([0,0,0],.166,.012,steel,'metal',44)
      b.hoop([0,0,.017],.173,.022,ivory,'soft',44)
    },[PI/2,0,0])
  },[0,PI,0])
}
