import {Color, Vector3} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, Z, Y, outline} from './mesh'
import {bag, bolts} from './equipment'
import {label} from './atlas'
import {port} from './fittings/ports'
import {Restraints} from './fittings/cargo-strap'
import {wallCode} from './fittings/liner-stencil'
import {anchor,collars,hub,lattice,slotted,wallSensor} from './fittings/beam-bay'
import {hatch} from './bulkheads'
import type {Room} from '../../src/station/layout'

// The exposed pressure liner and deployment equipment are based on
// ISS047-E-143141. The cargo configuration changes throughout the mission.
const half=1.50
const steel=0xacaeaa
const tape=0xf08c19
function radius(z:number){
  return 1.358-.081*(z/half)**2-.396*(z/half)**6
}
function polar(a:number,z:number,inset=0):XYZ{
  const r=radius(z)-inset
  return [r*Math.cos(a),r*Math.sin(a),z]
}
function liner(b:Build){
  const rnd=new Random(32857291)
  // The 16 gores are not concentric tubes. Small amounts of slack between
  // the stitched longitudinal webs create lengthwise and transverse folds.
  const segments=16
  // Gore, axial row and seam carrying the coil. Leave the stencils,
  // retaining cords, cargo and the spiral duct clear.
  const mounts=[[1,53,-1],[3,83,1],[5,61,-1],[7,47,1],[9,43,-1],[14,69,1],[6,87,1]]
  for(let g=0;g<segments;g++){
    const phase=rnd.range(0,TAU)
    const fold=(u:number,v:number):XYZ=>{
      const a=TAU*(u+g)/segments
      const z=half*(1-2*v)
      const sin=Math.sin
      const dr=.022*sin(Math.PI*u)**2 + (.009*sin(61*v+phase+u*1.7)+
        .006*sin(99*v+3*sin(u*3.9+v*9)+phase)+.004*sin(167*v-7*u))*
        (.24+.76*(1-Math.abs(2*u-1)**2))+.006*sin(u*33+v*12+phase)
      // Both edges of a gore are sewn to common load tapes. The
      // folds also flatten where the fabric clamps to the end rings.
      const free=Math.min(1,14*u,14*(1-u),39*v,39*(1-v))
      return polar(a,z,dr*free)
    }
    const paint=new Color(0x3c4654).multiplyScalar(rnd.range(.79,1.03))
    // Resolve the shortest folds, 11 cm apart along the module.
    const install=mounts.findIndex(([gore])=>gore===g)
    const row=mounts[install]?.[1]
    const rows=Array.from({length:131},(_,j)=>Array.from({length:15},(_,i)=>{
      const edge=Math.min(i,14-i)
      if(edge<=2){
        // Form the crown and the amber binding out of the gores
        // themselves, tapering back to the flange at either end.
        const offset=[0,.041,.0475][edge],end=Math.min(1,j/3,(130-j)/3)
        const a=(i<7?g:g+1)*TAU/segments+(i<7?offset:-offset)
        return polar(a,half*(1-j/65),[.031,.029,.022][edge]*end)
      }
      const p=fold(i/14,j/130)
      if(install>=0&&Math.abs(i-7)<=1&&Math.abs(j-row)<=2){
        // The taped patch pulls a seat flat against the sensor.
        const a=(g+.5)*TAU/segments,c=Math.cos(a),s=Math.sin(a)
        const plane=radius(half*(1-row/65))-.026
        const d=plane-p[0]*c-p[1]*s
        const skew=.0026*Math.sin(3*j+install)+.002*(j-row)*Math.cos(install)
        p[0]+=d*c-skew*s
        p[1]+=d*s+skew*c
        if(Math.abs(j-row)===2)p[2]+=.0034*Math.sin(17*install+5*i+j)
      }
      return p
    }))
    b.lining(rows,(j,i)=>{
      const edge=Math.min(i,13-i)
      if(edge<2)return edge===0?0x171d26:0xa8742a
      if(install>=0&&i>=6&&i<8&&j>=row-2&&j<row+2)return 0xc98a24
      return paint
    },'rubber',{open:true})
    if(install>=0)wallSensor(b,rows,row,mounts[install][2],install)
    const a=g*TAU/segments
    if(g%4===2){
      const pts:XYZ[]=[]
      for(let j=0;j<=27;j++)pts.push(polar(a,(j/27-.5)*2*half,.063))
      b.cable(pts,.044,0x1c2126,'soft',30,14)
      collars(b,pts,.044)
    }
    if(g%2===0)continue
    wallCode(b,rows,'B1W'+(1+(g>>1)))
  }
  for(const z of [-.794,.785]){
    b.hoop([0,0,z],radius(z)-.049,.009,0x515665,'rubber',104)
    b.hoop([0,0,z+.019],radius(z+.019)-.049,.006,0x202834,'soft',104)
  }
}

// High-pressure air cylinders, restraining collars, manifold and paired
// sensors are repeated on four of the eight facets of the rigid end plate.
function valveBank(b:Build,index:number){
  b.box([0,.658,.142],[.496,.31,.254],steel,'metal',.016)
  b.box([0,.643,.282],[.454,.28,.032],p.black,'rubber',.012)
  for(const s of [-1,1]){
    const x=.119*s
    b.disc([x,.64,.23],.113,.235,0xbcc2be,'metal',24)
    b.sphere([x,.64,.333],[.112,.112,.079],0xc9d613,'paint')
    for(const z of [.184,.329]){
      b.hoop([x,.64,z],.113,.009,p.alum,'metal',24)
      b.box([x,.526,z],[.217,.039,.041],p.silver,'metal',.008)
    }
    b.box([x,.642,.418],[.18,.041,.015],0xced0c3,'metal',.006)
    b.disc([x,.64,.415],.052,.032,p.alum)
    b.disc([x,.64,.437],.039,.018,0x51564f,'rubber',14)
    b.disc([x,.64,.449],.027,.013,0xb3b714,'paint',12)
    b.disc([x,.64,.461],.015,.016,p.gray,'metal',6)
    b.cable([[x,.64,.467],[x+.015*s,.586,.487],[x+.014*s,.491,.463],[x*.78,.456,.377],[x*.66,.458,.285]],.0065,0x303230,'rubber',16)
    b.box([s*.227,.659,.326],[.022,.283,.073],p.silver,'metal')
    b.rod([s*.213,.546,.374],[s*.026,.54,.446],.008,p.gray)
    b.rod([s*.021,.46,.281],[s*.068,.458,.281],.013,p.alum)
    b.rod([x,.441,.27],[x,.455,.349],.012,p.gray)
    b.box([x,.497,.204],[.062,.073,.08],p.bolt,'metal',.01)
    b.box([x,.452,.203],[.024,.03,.025],p.gold,'metal')
    b.rod([x,.456,.2],[x*.9,.352,.022],.008,p.bolt)
    b.disc([x*.9,.35,.024],.017,.01,p.silver,'metal',12)
  }
  for(const x of [-.228,0,.228]){
    b.disc([x,.54,.369],.014,.011,p.bolt,'metal',6)
    b.disc([x,.733,.376],.011,.01,p.silver,'metal',6)
  }
  b.box([0,.475,.286],[.044,.061,.069],p.dark,'metal',.004)
  b.cable([[0,.439,.289],[.05,.418,.25],[.112,.402,.11],[.128,.33,.045],[.118,.24,.04],[.108,.165,.085],[.112,.122,.09],[.112,.12,.06]],.008,p.rubber,'rubber',30,8)
  b.fitting('Tank lead',[.112,.12,.02],.05,.05,()=>port(b,[0,0,0],.0145,'plug',index%2?1:-1))
  b.decal([.004,.343,.023],.177,.057,label(['OVHD','PORT','DECK','STBD'][index],'#314355','#fffff7',140,44))
}
function sensors(b:Build){
  for(let i=0;i<3;i++){
    const y=(i-1)*.094
    b.box([0,y,.034],[.122,.092,.036],0x666758,'metal',.012)
    b.box([0,y,.058],[.089,.062,.022],0x926d3a,'metal')
    b.box([0,y,.071],[.068,.056,.005],0xb3a47e,'metal')
    for(const s of [-1,1]){
      b.disc([s*.051,y,.058],.006,.007,p.silver,'metal',6)
      b.cable([[s*.047,y,.059],[s*.108,y+.007,.048],[s*(.166+.048*i),y+.05,.026],[s*(.18+.065*i),y-.08,.027],[s*.34,y-.188,.026],[s*.408,y-.22,.026],[s*.463,y-.193,.024],[s*.491,y-.22,.082]],.0024,i%2?p.rubber:0x946748,'rubber',19,5)
      b.box([s*.475,y-.193,.023],[.024,.018,.013],tape)
      b.box([s*.491,y-.22,.05],[.036,.039,.079],0x959692,'metal')
      b.box([s*(.166+.048*i),y+.046,.027],[.029,.024,.008],tape,'paint')
    }
  }
  for(const s of [-1,1]){
    b.disc([.052,s*.232,.034],.065,.019,0xe2e1db,'paint')
    b.hoop([.052,s*.232,.045],.049,.004,p.gray)
    b.box([-.148,s*.189,.028],[.106,.045,.039],0x878078,'metal',.006)
    b.decal([-.148,s*.189,.05],.099,.039,label(s===1?'CW 1':'CW 4','#eca920','#282134',100,38))
  }
}
// Two blue beams are clamped across the open corners of the end ring.
function handhold(b:Build){
  b.at([.781,0,.345],()=>{
    slotted(b,1.12,[-.36,.36])
    for(const s of [-1,1])b.rod([s*.5,0,-.012],[s*.485,-.09,-.37],.013,p.bolt,'metal',12)
  },[0,.12,Math.PI/2+.28])
  b.at([-.42,.7,.375],()=>{
    slotted(b,.86,[-.24,.2])
    for(const s of [-1,1])b.rod([s*.36,0,-.012],[s*.35,.03,-.35],.013,p.bolt,'metal',12)
    b.rod([-.24,.062,.047],[.2,.062,.047],.0145,p.blue,'metal',16)
  },[0,0,.52])
}
function ventilation(b:Build){
  // Flexible fabric duct with one continuous spiral spring.
  const path=(t:number):XYZ=>[-.71-.34*Math.sin(t*Math.PI)-.068*t,-.357+.231*t,.333+2.652*t]
  const pts:XYZ[]=[]
  const spiral:XYZ[]=[]
  for(let i=0;i<=28;i++)pts.push(path(i/28))
  b.cable(pts,.083,0x9b422b,'rubber',52,28)
  for(let i=0;i<=1040;i++){
    const t=i/1040,[x,y,z]=path(t)
    const a=TAU*65*t
    spiral.push([x+.084*Math.sin(a),y+.084*Math.cos(a),z+.017*Math.sin(a)*Math.cos(t*Math.PI)])
  }
  b.cable(spiral,.0027,0xe3c8b0,'soft',1040,4)
  for(const t of [.036,.387,.62,.953]){
    const [x,y,z]=path(t)
    b.disc([x,y,z],.091,.046,t===.036?0xadaba3:0x423937,'rubber',28)
    b.hoop([x,y,z],.092,.004,steel)
  }
  b.disc([-.71,-.357,.222],.097,.333,0xe5dcc8,'paint',36)
  b.rod([-.71,-.357,.276],[-.578,-.419,.251],.095,0xe7dece,'paint',30)
  b.sphere([-.71,-.357,.25],[.097,.096,.096],p.white)
  b.disc([-.71,-.357,.385],.098,.021,p.bolt,'metal',28)
}
export function beam(b:Build,room:Room,r:Random){
  liner(b)
  const lip=radius(half)
  b.face([0,0,-half],Z,Y,()=>{
    // Seat the segmented circular flange behind the fabric all the
    // way around, including the long chords opposite the flats.
    hatch(b,room,lip+.009,lip+.009,1,room.openings[0])
    for(let i=0;i<4;i++){
      const a=TAU*(i+.5)/4
      b.at([0,0,0],()=>{
        b.box([0,.79,.062],[.196,.067,.082],0x2f343c,'rubber',.011)
        b.box([0,.79,.111],[.173,.055,.022],0xfff7ed,'lamp',.008)
        b.diffuser([0,.79,.124],.167,.051,.974,[1,.963,.895])
      },[0,0,a])
    }
  })
  b.face([0,0,half],Z.clone().negate(),Y,()=>{
    b.disc([0,0,-.012],.078,.062,0xd1d2cb,'paint',32)
    for(let j=0;j<12;j++){
      const r=.074+j*.068
      b.strip(outline(r+.068,r+.068,.018,1,64),outline(r,r,.018,1,64),0xe4e4df,'paint')
    }
    b.hoop([0,0,.036],lip-.033,.016,0xc88c30,'metal',8)
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      b.at([0,0,0],()=>{
        b.box([0,.824,.167],[.603,.016,.315],steel,'metal')
        b.box([0,.816,.331],[.612,.03,.022],tape,'metal')
        b.box([.309,.772,.212],[.043,.091,.344],p.alum,'metal')
        b.disc([.307,.762,.39],.014,.024,p.bolt,'metal',6)
        if(i%2===0)valveBank(b,i/2)
        else {
          b.box([0,.729,.025],[.547,.168,.027],0xbfc2be,'metal')
          b.at([0,.728,.042],()=>bolts(b,.229,.052,0))
          b.cable([[0,.805,.369],[0,.859,.552],[0,1.091,.691],[.036,1.235,1.234],[.041,1.247,1.75],[0,.895,2.739]],.054,0x242933,'soft',35,8)
        }
      },[0,0,a])
    }
    sensors(b)
    ventilation(b)
    handhold(b)
    hub(b)
    lattice(b)
  })
  // Stowage is concentrated near the mouth to preserve access to the
  // instrumentation. Large white bags predominate, held by elastic cord.
  const sack={kind:'large' as const,edge:0xc9c5b8,web:0xe9e7de,tape:0xf0efe9,ink:0x23242a}
  for(const i of [-3,-2,-1,0,1,2,3]){
    if(i===1||i===2)continue
    // The last bag sits above the air duct.
    const a=i*.528+(i===3?.21:0)
    const normal=new Vector3(-Math.sin(a),Math.cos(a),0)
    b.face([Math.sin(a)*1.235,-Math.cos(a)*1.235,-.28],normal,Z,()=>{
      const h=r.range(.48,.65)
      const y=r.range(-.136,.081)
      const depth=(y:number)=>1.235-radius(y-.28)+.032
      const load=new Restraints(b)
      bag(b,r,[i===-1?-.04:0,y,.011],i===-1?.397:.498,h,.277,r.range(-.064,.066),i===-1?undefined:{...sack,cloth:i%2?0xe4e1d6:0xebe9e2})
      if(i<=0)bag(b,r,[0,y+h*.76+.13,.04],.513,.368,.218,r.range(-.046,.054),i===-2?{...sack,cloth:0xe8e5db}:undefined)
      const top=i<=0?.8:.6
      for(const x of [-.17,.17]){
        const low=-.79
        load.cord([x,low+.018,depth(low)+.018],[x,top,depth(top+.02)+.018])
        for(const t of [low,top+.02])anchor(b,[x,t,depth(t)],[0,(t<0?1:-1)*.12,1])
      }
    })
  }
  // Compact work light, clipped to the upper retaining band.
  b.face([0,1.201,.472],Y.clone().negate(),Z,()=>{
    b.box([0,0,-.031],[.123,.44,.104],0x2e353e,'rubber',.014)
    b.box([0,0,.021],[.106,.424,.023],0xb1ada3,'metal',.008)
    b.box([0,0,.036],[.088,.374,.018],0xf5f6ff,'lamp',.008)
    b.diffuser([0,0,.047],.081,.361,1.978,[.945,.974,1])
  })
}
