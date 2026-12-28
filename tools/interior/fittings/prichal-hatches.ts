import {Build,Random,TAU,type XYZ} from '../mesh'
import {bag} from '../cargo-bag'
import {Restraints} from './cargo-strap'
import {revolve} from './hatchware'
import {cargoTag} from './nauka-bays'
import {alloy,box,cover,lathe,stud} from './nauka-panels'

const pair=[-1,1],nickel=0xb4b8bb,dark=0x393b39

// The orange sleeve on the right as seen from Nauka is carrying a
// transfer bag in ISS074-E-0813850. Form the hem and the fabric in a
// single surface so the soft folds carry all the way to the metal lip.
function sleeve(b:Build,seed:number){
  const section=[
    [.438,.129],[.431,.164],[.423,.18],[.416,.185],[.413,.182],
    [.405,.185],[.379,.195],[.356,.206],[.337,.217],[.321,.227],
    [.314,.235],[.31,.232],[.303,.235],[.298,.231],[.295,.215],
  ]
  const rows=section.map(([radius,height])=>Array.from({length:128},(_,i):XYZ=>{
    const a=TAU*i/128,u=(.438-radius)/.143
    const crease=.004*Math.sin(21*a+seed+3.1*u)+.0035*Math.cos(37*a+.9*Math.sin(a*8)+5*u)
    const d=radius+.0018*Math.sin(a*13+seed)
    return [d*Math.cos(a),d*Math.sin(a),height+crease*(.25+.8*Math.sin(u*Math.PI))]
  }))
  b.lining(rows,j=>j===3||j===10?0xad5319:j===2||j===11?0xef9e48:0xe58126,'soft',{stitched:true})
  // Roll the metal back under the hem. The two surfaces simplify
  // independently on mobile, so a butt joint here can open up.
  revolve(b,[[.308,.217],[.306,.229],[.299,.238],[.289,.239],[.285,.238],[.282,.233],[.282,.111]],alloy,'machined',88)
  b.disc([0,0,.111],.292,.021,0x434340,'soft',56)
  b.fitting('Hatch stowage',[0,0,0],.86,.86,()=>{
    // Two small hooks either side of the sleeve. The restraints run
    // over the bag and turn down to those hooks, below the front lip.
    for(const x of pair)for(const y of pair){
      b.at([.238*x,.127*y,.219],()=>{
        box(b,[0,0,0],[.035,.03,.026],nickel,'metal',.004)
        b.rod([0,-.016,.01],[0,.016,.01],.005,dark,'metal',10)
      },[0,0,.49*x*y])
    }
    const load=new Restraints(b)
    bag(b,new Random(405169),[0,0,.119],.405,.324,.208,-.052,{
      kind:'transfer',cloth:0xf3efe4,edge:0xe4dfcd,web:0xe9e7dc,packed:true,code:'405-169',
      card:cargoTag('ВОЗДУХОВОДЫ','УМ, комплект 2','0083-026','#2c5f8f'),
    })
    for(const y of pair)load.cord([-.238,.127*y,.229],[.238,.127*y,.229],.0036,0xe0dcc5)
    b.detail(()=>{
      for(let j=0;j<24;j++){
        const a=TAU*j/24
        stud(b,.288*Math.cos(a),.288*Math.sin(a),.238,.0036,dark)
      }
    })
  })
}

// In the commissioning photographs the rim is painted, with two dark
// latches and an aluminium hinge spanning the gap to the frame.
function catchPlate(b:Build,angle:number){
  b.at([0,0,0],()=>{
    cover(b,[0,.418,.181],.114,.043,.016,0x292d2d,'metal',.005)
    box(b,[0,.407,.189],[.089,.019,.014],alloy,'metal',.003)
    b.rod([-.051,.394,.19],[.051,.394,.19],.005,nickel,'metal',10)
    b.detail(()=>{
      for(const s of pair){
        box(b,[s*.047,.408,.189],[.012,.034,.018],dark,'metal',.003)
        stud(b,s*.047,.408,.198,.004,0x747574)
      }
      for(const y of [.402,.408,.414])b.box([0,y,.196],[.087,.0016,.002],nickel,'metal')
    })
  },[0,0,angle])
}

function hinge(b:Build,angle:number){
  b.at([0,0,0],()=>{
    cover(b,[0,.427,.179],.146,.061,.014,0x90979a,'metal',.007)
    // Two outer knuckles on the lid, a centre tongue on the frame.
    // The pin is visible in the gaps and has a retaining cap at each end.
    box(b,[0,.518,.164],[.068,.124,.055],alloy,'metal',.008)
    box(b,[0,.58,.137],[.068,.024,.039],nickel,'metal',.004)
    cover(b,[0,.514,.193],.057,.085,.008,nickel,'metal',.006)
    b.rod([-.078,.466,.193],[.078,.466,.193],.0085,0x705c37,'metal',12)
    b.rod([-.032,.466,.193],[.032,.466,.193],.019,nickel,'metal',14)
    for(const s of pair){
      const x=s*.055
      box(b,[x,.438,.185],[.033,.06,.023],alloy,'metal',.005)
      b.rod([x-.0165,.466,.193],[x+.0165,.466,.193],.018,nickel,'metal',12)
      b.rod([s*.072,.466,.193],[s*.08,.466,.193],.012,0x8a815f,'metal',8)
      b.detail(()=>{
        for(const y of [.421,.444])stud(b,x,y,.1966,.0049,0x4d5151)
        for(const y of [.498,.542])stud(b,.018*s,y,.193,.0056,dark)
      })
    }
  },[0,0,angle])
}

// The pale lids in Dubrov's photographs have rounded cloth shoulders,
// a gathered collar and an off-centre socket for a metal crank.
function insulated(b:Build,seed:number,id:number){
  const visitor=id===1,rise=visitor?.044:0
  revolve(b,[[.479,.133],[.476,.158],[.47,.166],[.391,.166],[.386,.162],[.382,.145]],0xe5e3dc,'paint',visitor?88:64)
  const section=[
    [.396,.147],[.385,.17],[.372,.187],[.357,.2],[.338,.212],
    [.315,.224],[.291,.232],[.267,.238],[.242,.243],[.218,.247],
    [.196,.251],[.171,.254],[.148,.255],[.134,.254],[.13,.255],
    [.125,.26],[.119,.255],[.109,.247],[.102,.225],
  ]
  // Ease the extra material into the small inner ring. At either
  // hem the creases have to close back down against the metal.
  const n=visitor?160:80
  const rows=section.map(([radius,height])=>Array.from({length:n},(_,i):XYZ=>{
    const t=(.396-radius)/.294,a=TAU*i/n
    const d=radius+.0024*Math.sin(a*7+seed+2.1*t)
    const x=d*Math.cos(a),y=d*Math.sin(a),q=.8*Math.sin(5*a+seed+3.2*t)
    const gather=Math.cos(a*17+seed+q+1.6*Math.sin(t*6.9))*.0063+Math.sin(a*36+1.7*seed-4*t+q)*.0044
    const ripple=.0068*Math.cos(x*57+y*23+seed)*Math.sin(y*36-x*15+seed)+
      .0049*Math.cos(a*11+5*t+seed)*Math.sin(x*8+y*14)
    const fold=(ripple+gather*(.2+.85*t))*(.1+.92*Math.sin(t*Math.PI))
    const seam=i%(n/4)===0?-.003:0
    return [x,y,height+fold+seam+rise*Math.sin(t*1.81)]
  }))
  b.lining(rows,(j,i)=>j===13||j===16?0xcfcabb:i%(n/4)===0?0xe5e2d9:0xf5f2e9,'soft',{stitched:true})
  b.at([0,0,rise],()=>{
    revolve(b,[[.115,.21],[.115,.258],[.111,.263],[.098,.263],[.094,.26]],0xb5b6b0,'machined',48)
    lathe(b,[0,0,.253],[[0,-.032],[.099,-.032],[.101,.007],[.096,.015],[0,.015]],0x656963,'metal',40)
    b.at([0,0,.268],()=>{
      const x=-.038,y=-.04
      lathe(b,[x,y,0],[[.029,-.003],[.029,.01],[.022,.016],[.02,.028],[0,.028]],0xab9161,'metal',18)
      b.rod([x,y,.022],[x,y,.059],.013,nickel,'metal',12)
      b.cable([[x,y,.051],[x,y,.07],[-.02,y,.077],[.003,-.041,.079],[.104,-.015,.081],
        [.147,-.014,.082],[.166,-.024,.081]],.011,0xe4e2d7,'paint',16,9)
      b.disc([.012,.037,.003],.031,.009,0x4a4d49,'metal',18)
      b.disc([.037,-.033,.003],.014,.009,0x242825,'rubber',14)
      b.detail(()=>{
        for(let j=0;j<4;j++){
          const a=TAU*j/4+.74
          stud(b,.012+.022*Math.cos(a),.037+.022*Math.sin(a),.0076,.0043,0x2b302e)
          stud(b,x+.022*Math.cos(a),y+.022*Math.sin(a),.012,.004,dark)
        }
      })
    },[0,0,[0,2.93,0,-.26,1.18,-1.41][id]])
  })
  for(const s of pair)catchPlate(b,s*1.43+.08)
  if(visitor){
    hinge(b,.89)
    hinge(b,2.25)
  }
  b.detail(()=>{
    for(let i=0;i<12;i++){
      if(i%6===3||visitor&&(i===2||i===4))continue
      const a=TAU*i/12
      stud(b,-.446*Math.sin(a),.446*Math.cos(a),.166,.0058,0x656766)
    }
  })
}

export function hatchCover(b:Build,r:Random,id:number){
  const seed=r.f()*TAU
  if(id===2)sleeve(b,seed)
  else b.fitting('Insulated lid',[0,0,0],.884,.884,()=>insulated(b,seed,id))
}
