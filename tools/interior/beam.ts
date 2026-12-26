import {Color, Vector3} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, Z, Y, outline} from './mesh'
import {Restraints} from './fittings/cargo-strap'
import {bag, bolts} from './equipment'
import {label} from './atlas'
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
  for(let g=0;g<segments;g++){
    const phase=rnd.range(0,TAU)
    const fold=(u:number,v:number):XYZ=>{
      const a=TAU*(u+g)/segments
      const z=half*(1-2*v)
      const sin=Math.sin
      const dr=.022*sin(Math.PI*u)**2 + (.009*sin(61*v+phase+u*1.7)+
        .006*sin(99*v+3*sin(u*3.9+v*9)+phase)+.004*sin(167*v-7*u))*
        (.24+.76*(1-Math.abs(2*u-1)**2))+.006*sin(u*33+v*12+phase)
      return polar(a,z,dr)
    }
    const paint=new Color(0x3c4654).multiplyScalar(rnd.range(.79,1.03))
    // Resolve the shortest folds, 11 cm apart along the module.
    const rows=Array.from({length:131},(_,j)=>Array.from({length:15},(_,i)=>fold(i/14,j/130)))
    b.lining(rows,paint,'rubber',{open:true})
    const a=g*TAU/segments
    for(const [width,inset,color] of [[.046,.026,0x765c36],[.041,.03,0x171d26]]){
      for(let j=0;j<28;j++){
        const l=half*(1-j/14),r=l-half/14
        b.quad(polar(a-width,l,inset),polar(a+width,l,inset),polar(a+width,r,inset),polar(a-width,r,inset),color,'soft')
      }
    }
    if(g%4===2){
      const pts:XYZ[]=[]
      for(let j=0;j<=27;j++)pts.push(polar(a,(j/27-.5)*2*half,.063))
      b.cable(pts,.044,0x1c2126,'soft',30,9)
    }
    if(g%2===0)continue
    // Use the liner's own facets and diagonal for the cloth tag. A
    // tangent rectangle floats off some folds and cuts through others.
    const [u,v,w,h]=label('B 1 W '+(1+(g>>1)),'#303843','#dae0d6',105,48)
    const at=(i:number,j:number,d:number):XYZ=>{
      const [x,y,z]=rows[30-j][9-i],k=1-d/Math.hypot(x,y)
      return [x*k,y*k,z]
    }
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const face=(d:number):[XYZ,XYZ,XYZ,XYZ]=>[at(i,j,d),at(i+1,j,d),at(i+1,j+1,d),at(i,j+1,d)]
      b.quad(...face(.0012),0x364452,'soft')
      b.quad(...face(.0021),0xffffff,'print',[u+i*w/4,v+(2-j)*h/3,w/4,h/3])
    }
    for(const x of [0,4])for(let j=0;j<3;j++)b.rod(at(x,j,.0014),at(x,j+1,.0014),.0019,0x66707a,'soft',5)
    for(const y of [0,3])for(let i=0;i<4;i++)b.rod(at(i,y,.0014),at(i+1,y,.0014),.0019,0x66707a,'soft',5)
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
    b.rod([x,.456,.2],[x*.83,.364,.096],.008,p.bolt)
  }
  for(const x of [-.228,0,.228]){
    b.disc([x,.54,.369],.014,.011,p.bolt,'metal',6)
    b.disc([x,.733,.376],.011,.01,p.silver,'metal',6)
  }
  b.box([0,.475,.286],[.044,.061,.069],p.dark,'metal',.004)
  b.cable([[0,.439,.289],[.021,.416,.256],[.026,.417,.102],[.01,.359,.033],[.076,.239,.035],[.112,.12,.064]],.008,p.rubber)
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
function handhold(b:Build,side:number){
  const blue=0x157caa
  b.at([side*.781,0,.33],()=>{
    for(const s of [-1,1]){
      b.box([s*.026,0,0],[.012,1.052,.021],blue,'metal',.005)
      b.box([0,s*.531,0],[.078,.115,.034],blue,'metal',.008)
      b.box([0,s*.491,.019],[.063,.054,.007],p.white,'soft')
      b.rod([0,s*.558,-.012],[side*.104,s*.543,-.387],.014,p.bolt)
    }
    for(let i=-2;i<=2;i++){
      b.box([0,.24*i,0],[.05,.085,.022],blue,'metal',.009)
      if(Math.abs(i)<2)b.disc([0,.24*i,.013],.009,.006,0x0c4569,'metal',8)
    }
  },[0,0,side*.28])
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
    hatch(b,room,lip,lip,1,room.openings[0])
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
    handhold(b,1)
  })
  // Stowage is concentrated near the mouth to preserve access to the
  // instrumentation. Elastic ties retain each transfer bag.
  for(const i of [-3,-2,-1,0,1,2,3]){
    if(i===1||i===2)continue
    const a=i*.528
    const normal=new Vector3(-Math.sin(a),Math.cos(a),0)
    b.face([Math.sin(a)*1.235,-Math.cos(a)*1.235,-.28],normal,Z,()=>{
      const h=r.range(.48,.65)
      const y=r.range(-.136,.081)
      const load=new Restraints(b)
      bag(b,r,[0,y,.011],.499,h,.277,r.range(-.095,.095))
      if(i<=0)bag(b,r,[0,y+h*.76+.13,.04],.515,.368,.218,r.range(-.07,.09))
      for(const x of [-.17,.17])load.cord([x,-.74,.114],[x,.958,-.039],.011,0x43454a)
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
