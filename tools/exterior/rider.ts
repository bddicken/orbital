import {MathUtils} from 'three'
import {Build,Y,Z,TAU,type XYZ,type Paint} from '../interior/mesh'
import {label} from './graphics'

const bootWhite=0xe5e3dc,piping=0xc5c1b5,arctic=0xdfded8,hem=0xd1cfbf
const web=0x888277,buckle=0xa8a9a7,nylon=0xbdb7a5
const stripe=0xbd2737,ink=0x494445
const origin:XYZ=[0,0,0]
const falloff=(z:number)=>Math.exp(-z*z)
const signed=(x:number,t:number)=>Math.sign(x)*Math.abs(x)**t
const steps=(n:number,f:(t:number)=>XYZ)=>Array.from({length:n},(_,j)=>f(j*TAU/n))

// Vertical sections are in the frame of the sole. The heel tucks under
// the retainer while the toe projects beyond the forward bridge.
export function boot(b:Build){
  const section=(y:number,w:number,d:number,dz:number,t=.75,ripple=0)=>
    steps(40,a=>{
      const k=Math.sin(a),u=Math.cos(a)
      const gain=1+ripple*(.03*Math.sin(7*a+y*69)+.011*Math.cos(12*a+1.56))
      return [signed(u,t)*w*(.956+.044*k)*gain,y+.0018*Math.cos(4*a+y*10)*ripple,dz-d*signed(k,t)*gain]
    })
  const sole=(y:number,r:number)=>section(y,r,.165+r-.092,-.046,.66)
  const welt=0xaaa99f,soleGray=0x615d57
  b.loft([sole(.011,.078),sole(.014,.09),sole(.022,.09),sole(.024,.092),sole(.029,.092),sole(.031,.089)],
    i=>i===2?welt:i<2?soleGray:nylon,'rubber')
  const rows=[
    section(.029,.089,.164,-.046,.7), section(.034,.09,.163,-.046,.68),
    section(.042,.088,.162,-.046,.66,.19), section(.065,.09,.157,-.046,.67,.32),
    section(.076,.089,.154,-.044,.67,.46),section(.083,.089,.15,-.043,.7,.33),
    section(.085,.087,.145,-.042,.7,.3),section(.089,.086,.142,-.041,.73,.4),
    section(.101,.082,.135,-.037,.74,.67),section(.114,.081,.109,-.017,.8,.65),
    section(.125,.081,.096,-.003,.82,.81),section(.156,.091,.094,.003,.86,1),
    section(.181,.093,.095,.005,.9,1),section(.19,.09,.089,.006,.9,.89),
    section(.219,.09,.086,.004,.9,1),
  ]
  b.loft(rows,i=>i===1||i===5||i===12?piping:bootWhite,'soft')
  for(const side of [-1,1]){
    const x=.073*side
    b.cable([[x,.043,-.179],[.08*side,.065,-.134],[.086*side,.081,.006],
      [x,.108,.066],[.073*side,.166,.078]],.003,hem,'soft',17)
  }
  // Dorsal seams bunch into the ankle closure above the toe restraint.
  for(let k=0;k<3;k++){
    const y=.134+k*.015
    b.cable([[-.072,y,-.057],[-.038,y+.008,-.084],[0,y-.002,-.092],
      [.038,y-.005,-.083],[.073,y,-.056]],.0035,k===1?piping:bootWhite,'soft',12)
  }
}

export function leg(b:Build,side:number){
  const n=120
  const point=(f:number,a:number,lift=0):XYZ=>{
    const y=.174+f*.696
    const calf=falloff((y-.348)/.094),knee=falloff((y-.508)/.078)
    const thigh=falloff((y-.703)/.2),hip=MathUtils.smoothstep(y,.681,.866)
    // A slightly bent knee and a more flexible inner knee put the fabric
    // in tension on the front and produce a fan of folds on the inside.
    const z=.017-.088*falloff((y-.526)/.259)+hip*.063
    const x=side*(.006*knee-.014*hip)
    const ripple=Math.sin(a*2+f*7.6)+.72*Math.cos(a*3-f*11.4)
    const alpha=f*106+2.21*ripple+.55*Math.cos(a*6+f*39)
    const fold=.46+.54*Math.cos(alpha)
    const k=Math.sin(a)
    const compression=.32+calf*.49+knee*(.79-.4*k)+.616*thigh-.37*hip
    const r=lift+compression*(.004*Math.cos(5*a+f*33)+.0038*Math.sin(4*a-f*11.6)-
      .0078*fold**5+.0021*Math.sin(8*a+alpha*.42))
    const w=.091+.025*calf+.012*knee+.035*thigh-.021*hip+r
    const d=.093+.023*calf+.027*knee+.036*thigh+.013*hip+r
    return [x+Math.cos(a)*w,y+.0047*ripple+.002*Math.cos(f*19+a*7),
      z-k*d-.013*knee*Math.max(0,k)]
  }
  const paint=(i:number):Paint=>{
    if(i>=82&&i<88)return stripe
    if(i===4||i===18||i===29||i===55||i===76||i===88||i===98)return piping
    if(i===5||i===6||i===77||i===78||i>88&&i<96)return bootWhite
    return arctic
  }
  b.loft(Array.from({length:n+1},(_,i)=>steps(40,a=>point(i/n,a))),paint,'soft')
  for(const sideAngle of [0,Math.PI])for(const [start,end] of [[3,76],[96,114]]){
    const seam=sideAngle+side*.202
    for(let j=start;j<end;j+=2){
      const k=Math.min(j+2,end)
      const strip=(a:number,r:number,e:number,s:number,c:number)=>b.quad(point(j/n,seam+a,r),point(j/n,seam+e,s),
        point(k/n,seam+e,s),point(k/n,seam+a,r),c,'soft')
      strip(-.095,-.001,.067,.004,hem)
      strip(.067,.004,.089,.001,nylon)
      strip(.036,.0037,.067,.0045,bootWhite)
    }
  }
  b.cable(Array.from({length:21},(_,i)=>point(.072,i*TAU/20,.001)),.0045,hem,'soft',40)
  b.cable(Array.from({length:21},(_,i)=>point(.447,i*TAU/20,.001)),.0037,hem,'soft',40)
  b.at([side*.055,.771,-.158],()=>{
    b.box(origin,[.068,.072,.021],piping,'soft',.007)
    b.box([0,.003,-.014],[.026,.063,.013],buckle,'metal',.004)
    b.box([0,.005,-.025],[.013,.031,.018],0x887754,'metal')
    b.rod([0,-.022,-.017],[0,-.022,-.025],.006,ink,'metal',6)
  },[-.36,side*-.333,0])
}


export function harness(b:Build){
  const belt=(a:number,y:number,r:number):XYZ=>[Math.cos(a)*(.231+r),y,.02-Math.sin(a)*(.174+r)]
  for(let i=0;i<64;i++){
    const a=TAU*i/64,e=TAU*(i+1)/64
    for(const [y,v,r,c] of [[.876,.914,.011,web],[.879,.91,.013,buckle],[.89,.897,.014,nylon]]){
      b.quad(belt(a,y,r),belt(e,y,r),belt(e,v,r),belt(a,v,r),c,'soft')
    }
  }
  for(let j=0;j<9;j++){
    const a=Math.PI*(.058+.111*j)
    const y=.895+(j%2)*.012
    b.face(belt(a,y,.016),Z.clone().set(Math.cos(a),0,-Math.sin(a)),Y,()=>{
      b.box(origin,[.049,.055,.016],buckle,'metal',.006)
      b.box([0,0,.011],[.032,.032,.011],0x6d6559,'metal')
      b.rod([-.022,0,.026],[.022,0,.026],.008,0xbdbdb5,'metal')
      if(j%2){
        b.cable([[-.015,.003,.022],[-.036,-.066,.036],[.003,-.082,.052],[.037,-.046,.045],[.018,.011,.024]],.006,ti,'metal',17)
      }
    })
  }
  for(const s of [-1,1]){
    b.at([.155*s,.833,-.143],()=>{
      b.box(origin,[.094,.127,.068],bootWhite,'soft',.016)
      b.box([0,.026,-.031],[.102,.082,.027],hem,'soft',.009)
      b.box([0,.024,-.046],[.076,.043,.007],nylon,'soft')
      b.disc([0,.036,-.053],.009,.014,ti,'metal')
      b.box([0,-.011,-.049],[.038,.037,.014],bootWhite,'soft')
    },[-.29,-.4*s,.12*s])
  }
  b.box([0,.913,-.169],[.164,.072,.057],0x766954,'metal',.013)
  b.box([0,.924,-.203],[.107,.062,.02],buckle,'metal',.004)
  for(let i=-2;i<=2;i++)b.rod([i*.016,.958,-.2],[i*.016,.968,-.2],.005,ink,'metal',7)
  b.cable([[-.16,.95,-.125],[-.235,.923,-.145],[-.247,.843,-.162],[-.21,.813,-.207],
    [-.178,.838,-.192],[-.171,.9,-.147]],.011,buckle,'metal',20)
  b.box([-.206,.827,-.191],[.034,.055,.035],0xa97b48,'metal',.004)
}

const ti=0x8a8b85
function torso(b:Build){
  const sections=[
    [.713,.121,.08,.068],[.749,.19,.132,.052],[.787,.225,.171,.041],
    [.827,.238,.175,.043],[.849,.238,.181,.037],[.875,.225,.174,.023],
    [.92,.226,.171,.022],[.94,.214,.165,.021],[.98,.216,.17,.026],
    [1.029,.218,.173,.03],[1.083,.225,.184,.04],[1.137,.238,.191,.05],
    [1.19,.248,.183,.042],[1.245,.259,.18,.037],[1.29,.234,.173,.036],
    [1.311,.211,.164,.032],[1.336,.162,.149,.027],[1.34,.124,.118,.027],
  ]
  const rows=sections.map(([y,w,d,z],i)=>steps(48,a=>{
    const k=i<9?.005:.002
    return [w*signed(Math.cos(a),.87)+k*Math.sin(5*a+y*39),
      y+k*Math.cos(a*6-i),z-d*signed(Math.sin(a),.89)+k*Math.sin(13*a+i)]
  }))
  b.loft(rows,(i)=>i===6?0x817c6f:i===7?nylon:arctic,'soft')
  b.rod([0,1.317,.022],[0,1.348,.022],.166,0x8e8a80,'metal',48)
  b.rod([0,1.346,.022],[0,1.356,.022],.164,0x554f43,'rubber',48)
  b.rod([0,1.349,.022],[0,1.377,.022],.13,0x323435,'soft',48)
  for(const y of [.934,.954,1.021]){
    const band=Array.from({length:37},(_,j):XYZ=>[.219*Math.cos(j*TAU/36),y,.024-.168*Math.sin(j*TAU/36)])
    b.cable(band,y<.94?.013:.009,y<.94?ti:hem,y<.94?'metal':'soft',56)
  }
  // Flexible connections and metal fittings beneath the display and
  // control assembly. The visible top carries the short ID strip.
  b.box([0,1.184,-.143],[.301,.147,.092],hem,'soft',.021)
  b.box([0,1.192,-.188],[.279,.147,.043],buckle,'metal',.01)
  b.box([0,1.222,-.209],[.268,.078,.031],piping,'paint',.006)
  b.face([0,1.271,-.172],Y,Z,()=>{
    b.box(origin,[.256,.087,.024],0xbcbab1,'paint',.005)
    b.box([-.032,0,.014],[.127,.06,.018],0x716a60,'metal')
    b.box([-.031,0,.025],[.108,.042,.009],0x213030,'visor')
    b.at([.079,.012,.014],()=>b.decal(origin,.066,.027,label('EV 1','#dcd7cb')),[0,0,Math.PI])
    for(const x of [-.113,.113])for(const y of [-.029,.029])
      b.disc([x,y,.014],.0045,.008,0x706b60,'metal',6)
  })
  for(const s of [-1,1]){
    b.box([s*.239,1.197,.031],[.164,.196,.205],arctic,'soft',.073)
    b.box([s*.274,1.11,.023],[.129,.148,.176],hem,'soft',.055)
    b.at([.081*s,1.07,-.146],()=>{
      b.disc(origin,.041,.044,0xc6bba4,'metal')
      b.disc([0,0,-.023],.036,.024,0x50524f,'metal')
      b.disc([0,0,-.036],.029,.019,0xb3b3ac,'metal',12)
      b.disc([0,0,-.053],.017,.022,ink,'metal')
    },[.3,0,0])
    b.cable([[.081*s,1.069,-.203],[.13*s,1.037,-.228],[.189*s,.995,-.188],
      [.212*s,.959,-.125],[.177*s,.94,-.099]],.013,s===1?bootWhite:nylon,'soft',18)
    b.cable([[.157*s,1.123,-.117],[.19*s,1.17,-.123],[.212*s,1.204,-.08]],.014,hem,'soft',10)
  }
  b.box([0,1.111,.306],[.488,.68,.237],arctic,'soft',.049)
  b.box([0,1.365,.242],[.451,.16,.232],hem,'soft',.022)
  b.box([0,1.447,.296],[.398,.023,.175],arctic,'soft',.011)
}

export function rider(b:Build){
  for(const s of [-1,1])b.at([s*.126,0,0],()=>{
    b.at(origin,()=>boot(b),[0,-s*.102,0])
    leg(b,s)
  })
  torso(b)
  harness(b)
}
