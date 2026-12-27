import {Build,Random,X,Y,Z,type XYZ} from '../interior/mesh'
import {tensionEdge,guideOutlet} from '../../src/station/mast-layout'
import {canister,canisterFittings,conduit} from './mast-canister'
import {bar} from './blanket-box'
import {Fixture} from '../worksites/machine'
import {winders,winderFittings,tensioners} from './array-reels'

// Solar array blanket box bases, in the same deployed frame as the
// travelling lids. The lower edge of the membrane is suspended on a
// separate tension distribution bar. ISS065-E-145092 shows the gap,
// flat collector circuits and both runs of cable on the back.
const {PI,cos,sin}=Math
const both=[-1,1]
const ivory=0xe5dec9,white=0xe6e5dc,light=0xc8cbcb,metal=0xb2b3af
const steel=0x888986,dark=0x353639,bronze=0x997344,copper=0xc67426
const tensionBar=tensionEdge-.127

function bridge(b:Build,s:number){
  // The broad cream beam starts at the vertical pivot, leaving the
  // crossed struts open all the way through to the canister.
  const y=[.548,.782,1.018]
  const strut=(x:number,i:number,top:number):XYZ=>[x,s*y[i],top?.091+i*.209:.078]
  for(const top of [0,1]){
    for(const x of [1.037,1.233])bar(b,strut(x,0,top),strut(x,2,top),.022,.019,white)
    for(let i=0;i<2;i++){
      bar(b,strut(1.037,i,top),strut(1.233,i+1,top),.017,.019,ivory)
      bar(b,strut(1.232,i,top),strut(1.038,i+1,top),.015,.017,light)
    }
    for(let i=0;i<3;i++)bar(b,strut(1.028,i,top),strut(1.242,i,top),.018,.02,light)
  }
  for(const x of [1.038,1.232]){
    bar(b,strut(x,1,0),strut(x,1,1),.017,.02,light)
    bar(b,strut(x,1,1),strut(x,2,0),.016,.018,light)
    bar(b,strut(x,1,0),strut(x,2,1),.017,.02,ivory)
  }
  b.box([1.126,s*.563,.085],[.217,.065,.058],metal,'metal')
  b.box([1.135,s*1.029,.292],[.218,.052,.458],ivory)
  b.rod([1.031,s*1.01,.058],[1.031,s*1.01,.529],.019,steel,'metal',10)
  b.box([1.123,s*.803,-.015],[.194,.298,.181],light)
  b.box([1.124,s*.803,-.11],[.205,.307,.014],white)
}

// Extruded section of the containment box with two inclined faces and
// rails along the underside of the launch skirt.
function beam(b:Build,s:number){
  const mid=s*3.31
  const section=(y:number):XYZ[]=>[
    [1.026,y,.179],[1.026,y,.401],[1.033,y,.411],[1.23,y,.519],
    [1.246,y,.519],[1.246,y,.062],[1.23,y,.062],[1.033,y,.168],
  ]
  const a=section(mid-2.256),z=section(mid+2.256)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    if(i===0||i===2||i===6)b.quad(a[i],a[j],z[j],z[i],ivory,'laminate',[2,0,1,1])
    else b.quad(a[i],a[j],z[j],z[i],metal,'metal')
  }
  for(const [k,q] of [a,z].entries()){
    const end=k?q:q.slice().reverse()
    for(let i=1;i<=5;i+=2)b.quad(end[0],end[i],end[i+1],end[i+2],metal,'metal')
  }
  for(const h of [.178,.404])b.box([1.03,mid,h],[.019,4.513,.011],steel,'metal')
  const y=s*3.38
  b.box([1.267,y,.291],[.055,4.622,.452],0xa1998b)
  b.box([1.302,y,.299],[.026,4.582,.397],dark,'metal')
  // A shallow gold-toned floor with a separate toothed binding along
  // the shaded side of the tray.
  const floor=(t:number,z:number):XYZ=>[1.3158,y+t*2.278,z]
  b.quad(floor(-1,.482),floor(-1,.116),floor(1,.116),floor(1,.482),0xcfa065,'laminate',[10,0,1,1])
  b.box([1.32,y,.119],[.014,4.557,.011],bronze,'metal')
  const edge=(t:number,z:number):XYZ=>[1.328,y+t*2.274,z]
  b.quad(edge(-1,.125),edge(-1,.101),edge(1,.101),edge(1,.125),white,'laminate',[4,0,1,1])
  for(const h of [.064,.522]){
    b.box([1.273,y,h],[.075,4.627,.014],ivory,'metal')
    b.box([1.312,y,h],[.014,4.627,.017],steel,'metal')
    b.box([1.248,y,h],[.013,4.618,.024],light,'metal')
  }
  for(const a of [1.08,5.68])b.box([1.286,s*a,.292],[.068,.022,.451],light,'metal')
  winders(b,s)
}

function outboard(b:Build,s:number){
  // Launch guides with open triangular webs at the outermost end.
  const y=s*5.692
  for(const sign of both){
    const h=.294+sign*.239
    const p=(x:number,k:number):XYZ=>[x,y,h-sign*k]
    bar(b,p(1.292,0),p(1.671,0),.013,.012,light)
    bar(b,p(1.296,.067),p(1.58,.067),.013,.012,light)
    for(let i=0;i<5;i++){
      const a=1.298+i*.071
      bar(b,p(a,.001),p(a+(i<4?.036:-.004),.066),.014,.012,light)
      if(i<4)bar(b,p(a+.036,.067),p(a+.071,.001),.014,.012,light)
    }
    bar(b,p(1.581,.067),p(1.667,0),.012,.014,metal)
  }
}

function collector(b:Build,y:number,s:number){
  // The flat circuits turn over from both margins into the lower box.
  const path=[[1.78,.05],[1.733,.052],[1.685,.065],[1.586,.105],[1.443,.127],[1.37,.138],[1.32,.128],[1.288,.085],[1.263,.051],[1.221,.035],[1.176,.06]]
  for(let i=1;i<path.length;i++){
    const point=(k:number,j:number):XYZ=>[path[k][0],s*(y+j*.062),path[k][1]]
    const m=s===1?i-1:i,n=s===1?i:i-1
    b.quad(point(m,-1),point(n,-1),point(n,1),point(m,1),i>7?0x934a22:copper,'metal')
  }
  b.box([1.197,s*y,.056],[.047,.145,.022],bronze,'metal')
}

function tension(b:Build,s:number){
  const mid=s*3.31
  b.box([tensionEdge,mid,.052],[.021,4.549,.016],light,'metal')
  // The six eyelets are slightly off-centre on the packed blankets.
  // Let their lines pass through slots behind the stiffener, below
  // the springs. A continuous channel would intersect all six wires.
  b.box([tensionBar,mid,.063],[.041,4.49,.021],ivory,'metal')
  const slots=s<0?[1.269,3.315,5.361]:[1.251,3.3,5.349]
  for(const x of [tensionBar-.02,tensionBar+.02]){
    b.box([x,mid,.076],[.007,4.508,.008],light,'metal')
    let last=1.056
    for(const a of [...slots,5.586]){
      const end=a-.022
      b.box([x,s*(last+end)*.5,.039],[.007,end-last,.028],light,'metal')
      last=a+.022
    }
  }
  for(const a of [1.137,5.485])collector(b,a,s)
  for(const a of slots){
    const y=s*a
    b.box([guideOutlet-.009,y,.063],[.038,.087,.033],steel,'metal')
    b.box([guideOutlet+.011,y,.063],[.006,.057,.021],dark,'metal')
    for(const j of both)b.box([tensionBar,y+j*.023,.039],[.048,.009,.029],metal,'metal')
    b.box([tensionBar,y,.025],[.048,.054,.007],steel,'metal')
  }
  // Meter the distribution springs out between the six stiffeners.
  const spring=(x:number,y:number,r:number):XYZ[]=>Array.from({length:6},(_,j)=>{
    const a=j*PI/3
    return [x,y+r*cos(a),.056+r*sin(a)]
  })
  for(let i=0;i<5;i++){
    for(let j=0;j<30;j++){
      const y=s*(1.204+(i+(j+.5)/30)*.843)
      b.loft([spring(tensionBar+.019,y,.0061),spring(tensionEdge-.01,y,.0061)],0x8a7763,'laminate',
        [6,7].flatMap(u=>Array.from({length:6},(_,j)=>[u,j/6]).flat()))
    }
  }
  for(const a of tensioners){
    const y=s*a
    b.box([tensionBar,y,.052],[.06,.038,.055],steel,'metal')
    b.rod([1.295,y,.064],[tensionBar-.021,y,.05],.0026,light,'metal',6)
    b.box([1.31,y,.061],[.043,.051,.039],ivory,'metal')
  }
}

function harness(b:Build){
  for(const s of both){
    const side=(path:XYZ[])=>path.map(([x,y,z]):XYZ=>[x,s*y,z])
    conduit(b,side([[1.064,.931,-.062],[1.066,1.001,-.093],[1.089,1.086,-.093],
      [1.095,1.155,-.046],[1.101,1.209,.064],[1.102,1.266,.1],[1.102,1.422,.103],
      [1.102,1.819,.103],[1.103,2.104,.093],[1.103,2.275,.051],[1.103,2.446,.083],
      [1.105,2.656,.104],[1.103,3.684,.104],[1.103,4.274,.095],[1.103,4.451,.054],[1.103,4.632,.095],
      [1.104,5.046,.101],[1.118,5.333,.094],[1.139,5.462,.083]]),.0136)
    conduit(b,side([[1.166,.934,-.056],[1.172,1.026,-.08],[1.206,1.097,-.072],
      [1.218,1.144,-.018],[1.205,1.148,.056]]),.0135)
    b.box([1.134,s*5.468,.119],[.074,.054,.071],steel,'metal')
    for(const a of tensioners){
      b.box([1.102,s*a,.076],[.049,.018,.026],steel,'metal')
      b.rod([1.103,s*a-.021,.052],[1.103,s*a+.021,.052],.017,light,'metal',8)
    }
  }
}

function clips(b:Fixture){
  const rear=Z.clone().negate()
  for(const s of both){
    for(const x of [.53,.603,.85])for(const j of both){
      const y=s*(x<.6?.653:x<.7?.658:.675),z=(x<.7?.073:.058)-j*.024
      b.rod([x-.017,y,z],[x+.017,y,z],.018,x===.603?metal:white,'metal',10)
    }
    b.box([.603,s*.631,.074],[.047,.077,.015],metal,'metal')
    b.box([.603,s*.678,.074],[.027,.012,.104],light,'metal')
    // Both the input and return have their own threaded connectors.
    for(const j of both){
      const z=.009+j*.024
      b.rod([1.003,s*.735,z+.006],[1.029,s*.741,z],.021,metal,'metal',10)
      b.rod([1.016,s*.738,z+.003],[1.025,s*.74,z+.001],.023,bronze,'metal',6)
    }
    for(const x of [1.062,1.166]){
      b.rod([x,s*.935,-.062],[x,s*.968,-.069],.022,metal,'metal',10)
      b.rod([x,s*.944,-.064],[x,s*.961,-.068],.026,bronze,'metal',6)
    }
    for(const j of both){
      for(const k of both){
        b.bolt(1.124+j*.083,s*.803+k*.131,-.117,.005,rear)
        b.bolt(1.124+j*.083,s*.952,-.018+k*.069,.006,Y.clone().multiplyScalar(s))
      }
    }
    b.panel([1.124,s*.845,-.118],[.162,.119,.004],light,.009,.0007,'metal')
    b.box([1.124,s*.759,-.117],[.2,.003,.002],steel,'metal')
    b.box([1.125,s*.68,-.118],[.168,.008,.004],metal,'metal')
    for(const j of both)b.bolt(1.124+j*.068,s*.848,-.12,.004,rear)
    for(const x of [1.024,1.222]){
      b.box([x,s*.812,-.014],[.007,.252,.025],metal,'metal')
      for(const j of both){
        const left=x<1.1
        b.bolt(x+(left?-.0035:.0035),s*(.846+j*.071),-.014,.006,left?X.clone().negate():X)
      }
    }
    for(const a of [1.301,1.52,1.859,2.686,2.942,3.256,3.769,4.185,4.719,4.973,5.241]){
      const y=a*s
      const x=1.103+Math.max(0,a-5.045)*.042
      const h=a===4.185?.099:a===4.719?.097:a>5?.096:.103
      b.rod([x,y-.021,h],[x,y+.021,h],.0158,white,'metal',8)
      for(const j of both)b.box([x+.02*j,y,h+.019],[.006,.014,.067],metal,'metal')
      b.box([x,y,h-.015],[.047,.019,.005],light,'metal')
      for(const j of both)b.bolt(x+.019*j,y,h-.0175,.004,rear)
    }
  }
}

// Very thin, curled scraps of reflective film along both margins of
// the exposed tray (ISS065-E-145092). Keep them attached at the seam,
// clear of the flat circuits and the openings for the six guides.
function foldedEdges(b:Build){
  const rng=new Random(145092)
  for(const side of both)for(const face of both){
    const z=face>0?.504:.09
    for(let y=1.23;y<5.33;){
      const width=Math.min(5.369-y,rng.range(.07,.267))
      const lift=rng.range(.021,.065)*(rng.chance(.12)?2.38:1)
      const curl=rng.range(.02,1.41),turn=rng.range(-.98,.98)
      const rows:XYZ[][]=[[],[],[],[]]
      for(let j=0;j<=6;j++){
        const u=j/6
        const h=lift*rng.range(.37,1.56)*(j===0||j===6?.71:1)
        const fold=curl+rng.range(-.81,.81)
        for(let k=0;k<=3;k++){
          const t=k/3
          const a=fold*t+turn*(2*u-1)
          const x=1.294+h*t*(.54+.46*cos(a))+t*.022
          const dy=width*u+turn*h*t*t*.81+rng.range(-.008,.008)*t
          const dz=h*t*sin(a)*.56+rng.range(-.016,.016)*t
          rows[k].push([x,side*(y+dy),z-face*dz])
        }
      }
      const chart=b.batch('laminate').uv,first=chart.length
      b.lining(rows,rng.pick([0xf4f2eb,0xe3e0d9,0xe6dfcf,0xdededa]),'laminate',{open:true})
      for(let i=first;i<chart.length;i+=2){
        chart[i]=12+y+chart[i]*width
        chart[i+1]=z+chart[i+1]*lift
      }
      y+=width+rng.range(.008,.098)
    }
  }
}

function endFittings(b:Fixture,s:number){
  const out=Y.clone().multiplyScalar(s)
  // A recessed end cap behind the two triangular launch guides.
  b.at([1.162,s*5.568,.291],()=>{
    b.panel([0,0,0],[.133,.241,.009],0xb5ac95,.014,.001,'metal')
    b.panel([.007,0,.005],[.093,.183,.005],0x918671,.011,.0008,'metal')
    b.corners([0,0,.0045],.109,.217,.005)
  },[-s*PI/2,0,0])
  for(const j of both){
    const h=.294+j*.239
    b.box([1.303,s*5.675,h-j*.042],[.054,.046,.083],ivory,'metal')
    b.rod([1.308,s*5.649,h-j*.043],[1.308,s*5.706,h-j*.043],.021,steel,'metal',12)
    b.bolt(1.308,s*5.706,h-j*.043,.011,out)
    for(const x of [1.369,1.44,1.51,1.581])
      b.bolt(x,s*5.6985,h,.004,out)
    b.bolt(1.295,s*5.691,.293+j*.129,.006,out)
  }
  // The clamps at the two circuit terminations and the two cable
  // pickups on the distribution bar.
  const rear=Z.clone().negate()
  for(const a of [1.137,5.485]){
    b.box([1.193,a*s,.04],[.026,.138,.01],0x985333,'metal')
    for(const j of both)b.bolt(1.193,a*s+j*.056,.035,.005,rear)
  }
  for(const a of tensioners){
    const y=a*s
    b.box([tensionBar,y,.022],[.057,.033,.008],light,'metal')
    for(const j of both)b.bolt(tensionBar+j*.021,y,.018,.0045,rear)
    b.bolt(1.31,y,.0415,.006,rear)
  }
}

export function blanketBase(){
  const b=new Build()
  canister(b)
  harness(b)
  for(const s of both){
    bridge(b,s)
    beam(b,s)
    outboard(b,s)
    tension(b,s)
  }
  return b
}

export function baseFittings(){
  const b=new Fixture(0)
  clips(b)
  canisterFittings(b)
  for(const s of both){
    winderFittings(b,s)
    endFittings(b,s)
  }
  foldedEdges(b)
  return b
}
