import {Shape} from 'three'
import {Build,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,gauge,metal as m,screw} from './mechanical'
import {legend,warning} from './markings'
import {annulus,ringBolts,turned} from './rings'
import {closeout,fasteners} from './closeout'
import {sheet} from './flexible'
import {stamp} from './punch'
import {page} from './pages'
import {line} from './lines'

const pair=[-1,1],white=0xeae8e0,shade=0xd9d7cd,front=1.36
const polar=(r:number,deg:number):[number,number]=>[r*Math.cos(deg*Math.PI/180),r*Math.sin(deg*Math.PI/180)]
function sector(inner:number,outer:number,from:number,to:number){
  const s=new Shape(),n=24
  for(let i=0;i<=n;i++){const [x,y]=polar(outer,from+(to-from)*i/n);if(i)s.lineTo(x,y);else s.moveTo(x,y)}
  for(let i=n;i>=0;i--){const [x,y]=polar(inner,from+(to-from)*i/n);s.lineTo(x,y)}
  s.closePath()
  return s
}

// Clamp band around the inner hatch: six white segments with captive
// lanyard pins, and the drive hooks showing in the gap behind its lip.
function band(b:Build){
  turned(b,[0,0,0],[[.7,1.19],[.72,1.215],[.722,1.3],[.712,1.328],[.7,1.334],[.628,1.334],[.617,1.324],[.612,1.27],[.612,1.19]],white,'paint',96)
  turned(b,[0,0,0],[[.614,1.255],[.614,1.262],[.56,1.262],[.56,1.255]],0x1d2121,'rubber',72)
  for(const deg of [22,81,142,201,262,322])b.at([0,0,0],()=>{
    b.box([.665,0,1.3],[.121,.0052,.078],0x4d4f4c,'rubber')
    for(const s of pair){
      const y=s*.031
      screw(b,.694,y,1.333,.0072)
      b.detail(()=>b.hoop([.68,y,1.337],.0098,.0011,m.silver,'metal',16))
    }
  },[0,0,deg*Math.PI/180])
  for(let i=0;i<16;i++)b.at([0,0,0],()=>{
    b.box([.598,0,1.282],[.026,.042,.05],i%4?0x7d7a4b:m.nickel,'metal',.004)
    b.rod([.6,-.03,1.3],[.6,.03,1.3],.0062,m.aluminum,'metal',10)
    b.detail(()=>screw(b,.6,0,1.307,.0046))
  },[0,0,TAU*(i+.4)/16])
  for(const deg of [48,112,168,232,292]){
    const [x,y]=polar(.668,deg)
    b.at([x,y,1.3346],()=>warning(b,[0,0,0],.069,'impact'),[0,0,(deg-90)*Math.PI/180])
  }
  ringBolts(b,[0,0,1.333],.645,30,.0036)
}

function viewport(b:Build){
  b.at([-.012,.312,0],()=>{
    // The skin rises in a smooth cone around the port.
    const rings=[[.232,front-.002],[.219,front+.001],[.2,front+.008],[.184,front+.021],[.172,front+.033],[.162,front+.037],[.152,front+.036]]
    b.loft(rings.map(([r,z])=>Array.from({length:56},(_,i):XYZ=>[r*Math.cos(TAU*i/56),r*Math.sin(TAU*i/56),z])),white,'paint')
    turned(b,[0,0,0],[[.153,front],[.153,front+.031],[.149,front+.034],[.113,front+.034],[.109,front+.03],[.109,front]],0x6f7178,'metal',56)
    turned(b,[0,0,0],[[.11,front],[.11,front+.022],[.082,front+.012],[.082,front]],0x2b2c33,'rubber',48)
    b.disc([0,0,front+.016],.109,.0024,0x39365a,'visor',48)
    for(let i=0;i<6;i++){
      const a=TAU*(i+.5)/6
      b.at([.129*Math.cos(a),.129*Math.sin(a),front+.036],()=>{
        b.box([0,0,0],[.022,.016,.006],0xd3cfa9,'paint',.002)
        b.detail(()=>screw(b,.002,0,.003,.0042))
      },[0,0,a])
    }
    ringBolts(b,[0,0,front+.034],.131,24,.0032,0)
  })
}

function mechanism(b:Build){
  // Raised quadrant plate, the arc its pointer sweeps, and the crank.
  stamp(b,sector(.105,.565,147,214),front+.0035,.004,shade,'paint',1)
  stamp(b,sector(.112,.558,148,213),front+.006,.003,white,'paint',1)
  stamp(b,sector(.262,.293,160,205),front+.0066,.002,0x2c3033,'rubber',1)
  stamp(b,sector(.31,.314,158,207),front+.0068,.0014,0x3a3d40,'paint',1)
  b.detail(()=>{
    for(let i=0;i<=9;i++)b.at([0,0,0],()=>b.box([.2775,0,front+.0078],[.022,.0022,.0014],m.silver,'metal'),[0,0,(161+i*4.8)*Math.PI/180])
  })
  // CLOSE sits inside the scale, where the parked crank leaves it in view.
  for(const [r,deg,text] of [[.23,164,'CLOSE'],[.279,210,'OPEN']] as const){
    const [x,y]=polar(r,deg)
    b.at([x,y,front+.0066],()=>legend(b,[0,0,0],.045,.013,text),[0,0,0])
  }
  // Hub with a hexagonal flange below its clear cap.
  b.rod([0,0,front],[0,0,front+.014],.077,m.aluminum,'metal',6)
  b.disc([0,0,front+.024],.06,.026,m.silver,'metal',36)
  b.disc([0,0,front+.04],.048,.012,0x8f8f8a,'metal',36)
  b.disc([0,0,front+.048],.02,.008,m.nickel,'metal',20)
  b.detail(()=>{for(let i=0;i<6;i++)screw(b,.0665*Math.cos(TAU*(i+.5)/6),.0665*Math.sin(TAU*(i+.5)/6),front+.014,.0052)})
  const angle=148*Math.PI/180
  b.at([0,0,front+.028],()=>{
    for(const s of pair)b.loft([[.045,.021],[.17,.017],[.3,.0125],[.335,.012]].map(([x,w]):XYZ[]=>[[x,s*w-.0045,-.006],[x,s*w+.0045,-.006],[x,s*w+.0045,.007],[x,s*w-.0045,.007]]),white,'paint')
    b.box([.19,0,.0006],[.03,.036,.0118],white,'paint',.003)
    b.box([.326,0,.002],[.036,.03,.017],m.aluminum,'metal',.004)
    b.rod([.33,0,.008],[.475,0,.014],.0195,0xcfc9a9,'paint',24)
    b.rod([.474,0,.014],[.479,0,.0142],.0165,m.nickel,'metal',24)
    b.detail(()=>{
      screw(b,.19,0,.0066,.0065);screw(b,.326,.008,.0105,.004)
      for(const x of [.346,.463])b.rod([x-.0016,0,.0088],[x+.0016,0,.0088],.0203,m.nickel,'metal',22)
    })
  },[0,0,angle])
  b.at([0,0,front+.03],()=>{
    b.box([.085,-.002,0],[.1,.026,.012],white,'paint',.004)
    b.disc([.133,-.002,.002],.0165,.02,m.nickel,'metal',20)
    b.at([.133,-.002,.003],()=>{
      b.box([.05,0,0],[.106,.024,.01],white,'paint',.004)
      b.box([.077,0,.006],[.036,.0145,.006],m.gun,'rubber',.002)
      b.detail(()=>{screw(b,.06,0,.006,.0031);screw(b,.095,0,.006,.0031)})
    },[0,0,.42])
  },[0,0,-.08])
  // Lock release lever, stowed under the clamp band.
  b.at([-.408,.366,front+.006],()=>{
    b.disc([0,0,.004],.024,.014,m.nickel,'metal',22)
    b.box([-.026,-.048,.012],[.02,.112,.012],0xcfc58f,'metal',.004)
    screw(b,0,0,.011,.0078)
  },[0,0,-.36])
}

function hinge(b:Build){
  b.at([.565,-.05,0],()=>{
    b.box([.012,0,1.31],[.142,.45,.05],0x55585a,'metal',.006)
    b.box([.012,0,1.332],[.116,.424,.01],0xa8aaa6,'metal',.004)
    b.rod([.052,-.205,1.352],[.052,.205,1.352],.0165,m.silver,'metal',20)
    b.rod([-.032,-.15,1.349],[-.032,.15,1.349],.0085,m.nickel,'metal',14)
    for(const s of pair){
      cover(b,[.012,s*.165,1.376],.152,.052,.04,white,'paint',.01)
      cover(b,[-.05,s*.165,1.366],.052,.085,.012,white,'paint',.01)
      for(const x of [-.058,-.03,.03,.071])screw(b,x,s*.165,1.376,.0062)
      b.box([.012,s*.09,1.352],[.11,.017,.026],m.aluminum,'metal',.003)
      b.detail(()=>{for(const x of [-.03,.05])screw(b,x,s*.09,1.365,.004)})
    }
    b.box([.018,.01,1.348],[.05,.072,.018],m.nickel,'metal',.004)
    b.detail(()=>{for(let i=0;i<4;i++)b.disc([.012+.03*(i%2),(i>1?.02:-.015),1.3585],.0046,.004,m.gun,'metal',10)})
  })
}

function flagArt(){
  const list=['JP','US','CA','GB','DK','NO','SE','FR','DE','IT','BE','NL','ES','CH','RU']
  // Pack individually, with a margin around every flag. A shared
  // strip let the red and blue stripes bleed into adjacent flags.
  return list.map(id=>tile('Partner flag '+id,80,52,g=>{
    g.scale(2,2)
    const W=40,H=26,bar=(cs:string[],across:boolean)=>cs.forEach((c,i)=>{
      g.fillStyle=c
      if(across)g.fillRect(W*i/cs.length,0,W/cs.length+.5,H)
      else g.fillRect(0,H*i/cs.length,W,H/cs.length+.5)
    })
    const cross=(ground:string,c:string,inner?:string)=>{
      g.fillStyle=ground;g.fillRect(0,0,W,H);g.fillStyle=c;g.fillRect(11,0,6,H);g.fillRect(0,10,W,6)
      if(inner){g.fillStyle=inner;g.fillRect(12.5,0,3,H);g.fillRect(0,11.5,W,3)}
    }
    if(id==='FR')bar(['#23408e','#f2f0ea','#c8313e'],true)
    else if(id==='IT')bar(['#1d8a4b','#f2f0ea','#c8313e'],true)
    else if(id==='BE')bar(['#1d1c1e','#f0cf3c','#c8313e'],true)
    else if(id==='DE')bar(['#1d1c1e','#c8313e','#efc53a'],false)
    else if(id==='NL')bar(['#b52a34','#f2f0ea','#23408e'],false)
    else if(id==='RU')bar(['#f2f0ea','#23408e','#c8313e'],false)
    else if(id==='ES')bar(['#b52a34','#efc53a','#efc53a','#b52a34'],false)
    else if(id==='DK')cross('#c02a38','#f2f0ea')
    else if(id==='NO')cross('#b92c39','#f2f0ea','#23376e')
    else if(id==='SE')cross('#1d5a94','#f0cf3c')
    else if(id==='JP'){g.fillStyle='#f4f2ec';g.fillRect(0,0,W,H);g.fillStyle='#bd2436';g.beginPath();g.arc(20,13,7.6,0,TAU);g.fill()}
    else if(id==='CH'){g.fillStyle='#c8252f';g.fillRect(0,0,W,H);g.fillStyle='#f4f2ec';g.fillRect(17.5,6,5,14);g.fillRect(13,10.5,14,5)}
    else if(id==='CA'){
      g.fillStyle='#c8252f';g.fillRect(0,0,W,H);g.fillStyle='#f4f2ec';g.fillRect(10,0,20,H)
      g.fillStyle='#c8252f';g.beginPath()
      for(const [k,[u,v]] of ([[0,-9],[2,-5],[5,-6],[4,-1],[8,-3],[7,0],[9,1],[4,4],[4,6],[.7,5],[.7,9],[-.7,9],[-.7,5],[-4,6],[-4,4],[-9,1],[-7,0],[-8,-3],[-4,-1],[-5,-6],[-2,-5]] as [number,number][]).entries())
        if(k)g.lineTo(20+u,13+v);else g.moveTo(20+u,13+v)
      g.fill()
    }else if(id==='US'){
      for(let k=0;k<13;k++){g.fillStyle=k%2?'#f4f2ec':'#b32638';g.fillRect(0,k*2,W,2)}
      g.fillStyle='#2a3a6b';g.fillRect(0,0,17,14);g.fillStyle='#f4f2ec'
      for(let j=0;j<9;j++)for(let k=0;k<6-j%2;k++)
        g.fillRect(1.03+(k+.5*(j%2))*2.8,.67+1.45*j,.9,.9)
    }else{
      g.save();g.beginPath();g.rect(0,0,W,H);g.clip()
      g.fillStyle='#22346b';g.fillRect(0,0,W,H)
      for(const [c,w] of [['#f4f2ec',5],['#c02a38',2]] as [string,number][]){
        g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(0,0);g.lineTo(W,H);g.moveTo(W,0);g.lineTo(0,H);g.stroke()}
      g.fillStyle='#f4f2ec';g.fillRect(15.5,0,9,H);g.fillRect(0,8.5,W,9)
      g.fillStyle='#c02a38';g.fillRect(17.5,0,5,H);g.fillRect(0,10.5,W,5);g.restore()
    }
  }))
}
// Cloth flags of the partner nations on one cord. Each piece hangs from
// two stitches and bows differently.
export function flagLine(b:Build,p:XYZ,span:number){
  const art=flagArt(),n=art.length,step=span/n,w=step*.86,h=w*.65
  b.at(p,()=>{
    const cord=(x:number)=>-.034*(1-(2*x/span)**2)
    b.cable(Array.from({length:13},(_,i):XYZ=>{const x=(i/12-.5)*(span+.05);return [x,cord(x),.012]}),.0016,0xe8e5da,'soft',30,6)
    for(const s of pair){
      b.box([s*(span*.5+.02),0,.001],[.032,.02,.024],0xc9b37a,'soft')
      b.disc([s*(span*.5+.02),0,.013],.004,.004,m.nickel,'metal',8)
    }
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*step,phase=i*1.7
      // One double-sided sheet per flag. A second coarse backing
      // cuts through the design on the inside of each fold.
      const edge=(u:number)=>x+(u-.5)*w
      sheet(b,6,3,(u,v)=>{
        const X=edge(u),slack=1-v
        return [X,cord(X)-.0028-slack*h,.01435+slack*(.006+.005*Math.sin(5*u+phase)+.002*Math.sin(9*u+phase))]
      },0xffffff,'print',art[i])
      // Turn the two cotton ties over the suspension cord. Both
      // leave the cloth at vertices on its taut upper edge.
      for(const t of [1/6,5/6])sheet(b,1,4,(u,v)=>{
        const X=edge(t)+.007*(u-.5)
        const [dy,dz]=[[-.0028,.00235],[.0008,.00235],[.00235,0],[.0008,-.00235],[-.0028,-.00235]][v*4]
        return [X,cord(X)+dy,.012+dz]
      },0xe8e5da,'soft')
    }
  })
}

export function jemAirlock(b:Build){
  b.fitting('Airlock inner hatch',[0,0,0],1.45,1.45,()=>{
    turned(b,[0,0,0],[[.684,0],[.684,1.2],[.6,1.2],[.6,0]],0xe3e1d8,'paint',96)
    // Sewn thermal cover over the barrel, held by four laced seams.
    for(const z of [.12,.4,.68,.95]){
      turned(b,[0,0,0],[[.69,z-.014],[.694,z-.009],[.694,z+.009],[.69,z+.014],[.68,z+.014],[.68,z-.014]],0xcfccc0,'soft',72)
      b.detail(()=>{for(let i=2;i<=22;i++){const a=TAU*i/36-.35;b.rod([.6935*Math.cos(a),.6935*Math.sin(a),z-.02],[.6935*Math.cos(a+.012),.6935*Math.sin(a+.012),z+.02],.0024,0xb5a67c,'soft',5)}})
    }
    turned(b,[0,0,0],[[.7,1.15],[.7,1.19],[.68,1.19],[.68,1.15]],m.aluminum,'metal',96)
    b.box([0,-.653,.591],[1.311,.413,1.179],0xe3e0da,'paint',.012)
    for(const s of pair)b.at([s*.656,-.62,.6],()=>closeout(b,[0,0,.011],1.1,.33,{code:'JEM A/L',seed:71+s,cards:2,pads:4}),[0,s*Math.PI/2,0])
    b.box([0,-.655,1.182],[1.3,.4,.008],0xdedbd0,'paint')
    b.at([0,-.655,1.186],()=>fasteners(b,1.3,.4,0,.1,.018,.0055))
    band(b)
    turned(b,[0,0,0],[[.578,1.285],[.578,front-.016],[.567,front-.004],[.545,front],[.0005,front],[.0005,1.285]],white,'paint',96)
    viewport(b)
    mechanism(b)
    hinge(b)
    // Beads pressed into the skin stiffen it against pressure.
    for(const [deg,r,l] of [[27,.36,.2],[4,.325,.12],[-26,.345,.17],[-52,.36,.17],[-118,.375,.18],[-140,.38,.15],[133,.485,.12]]){
      const [x,y]=polar(r,deg)
      b.at([x,y,front-.001],()=>b.sphere([0,0,0],[l*.5,.0185,.0088],shade,'paint'),[0,0,deg*Math.PI/180])
    }
    b.at([-.518,-.005,front],()=>{
      for(const s of pair)b.box([0,s*.13,.004],[.036,.03,.009],m.aluminum,'metal',.003)
      b.cable([[0,-.13,.004],[0,-.13,.034],[.002,-.118,.049],[.004,-.09,.053],[.004,.09,.053],[.002,.118,.049],[0,.13,.034],[0,.13,.004]],.0115,0xd9d6b4,'paint',34,12)
    })
    gauge(b,[-.262,.412,front],.045,.03,100)
    legend(b,[-.235,.485,front+.0008],.088,.0145,'DELTA PRESSURE')
    for(const [x,y] of [[.022,-.302],[-.106,-.318],[.052,-.43],[-.074,-.438]]){
      annulus(b,[x,y,front+.0032],.0262,.0195,.004,m.aluminum,'metal',26)
      b.disc([x,y,front+.0004],.0198,.0014,0x0f1112,'rubber',24)
    }
    legend(b,[-.024,-.372,front+.0008],.135,.0155,'EQUALIZATION VALVE')
    legend(b,[0,-.105,front+.0008],.082,.0145,'LATCH HANDLE')
    legend(b,[.25,.062,front+.0008],.112,.0135,'MANUAL BACKUP ONLY')
    legend(b,[-.458,.205,front+.0008],.082,.0125,'LOCK RELEASE')
    page(b,[-.413,-.01,front+.0066],'hatch',{w:.118,hold:'none',spare:0,curl:0})
    warning(b,[.292,.262,front+.0008],.078,'lift')
    // The link that swings the hatch clear folds over the band.
    b.at([-.37,.615,1.29],()=>{
      b.box([0,0,0],[.3,.05,.05],white,'paint',.008)
      for(const s of pair){b.disc([s*.135,0,.03],.024,.02,m.nickel,'metal',22);screw(b,s*.135,0,.04,.0085)}
      b.rod([-.12,.032,.012],[.12,.032,.012],.007,m.aluminum,'metal',12)
    },[0,0,.55])
    line(b,[[.58,-.18,1.385],[.53,-.27,1.4],[.4,-.265,1.398],[.27,-.2,1.392],[.18,-.185,1.4],[.115,-.225,1.392],[.06,-.232,1.372]],.0042,
      {color:0x243b5c,ties:[.3],tags:[[.62,'A/L DATA']]})
    b.box([.05,-.232,front+.008],[.034,.018,.014],m.gun,'rubber',.003)
  })
}
