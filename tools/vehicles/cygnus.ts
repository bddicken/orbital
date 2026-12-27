import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {type XYZ,palette as p,Random,TAU} from '../interior/mesh'
import {type Fixture} from '../worksites/machine'
import {grappleHead} from '../worksites/grapple'
import {polar,radial} from './shell'
import {carrier,aft} from './carrier'
import {fans} from './ultraflex'

// The last straight section of the PCM, the carrier cone, launch
// adapter and the aft thermal blanket share their boundary rings.
// The gold collar stops at the engine. There is no cap across the bell.
const silver=0xbababc,gold=0xd69f56
type Course=[radius:number,height:number,ease?:number]
function drape(b:Fixture,courses:Course[],color:number,seed:number){
  const random=new Random(seed)
  const rings=courses.map(([r,z,d=0],j)=>{
    const [r0,z0]=courses[Math.max(0,j-1)]
    const [r1,z1]=courses[Math.min(j+1,courses.length-1)]
    const length=Math.hypot(r1-r0,z1-z0)
    const count=r<.25?60:120
    return Array.from({length:count},(_,i)=>{
      const a=i*TAU/count
      // Restrained edges and irregular puckers, with less slack in
      // the short courses at a tie. Ease is normal to the cover.
      const fold=.45*Math.sin(17*a+.644*j)+.38*Math.cos(34*a-1.13*j)
      const displacement=d*(fold+random.range(-.75,.75))/length
      const theta=a+random.range(-.012,.012)*Math.min(1,80*d)
      return polar(r+(z1-z0)*displacement,theta,z-(r1-r0)*displacement)
    })
  })
  // Reduce the number of meridians on the way into the engine boot.
  // A full 120-point course around the throat can have three adjacent
  // points on a straight line after quantization. Bridge it 2:1.
  const mesh=new BufferGeometry(),index:number[]=[]
  let start=0
  for(let j=1;j<rings.length;j++){
    const m=rings[j-1].length,n=rings[j].length,step=m/n
    for(let i=0;i<n;i++){
      const a=start+i*step,b=start+(i*step+1)%m
      const c=start+(i*step+step)%m,d=start+m+i,e=start+m+(i+1)%n
      index.push(a,b,d,b,e,d)
      if(step===2)index.push(b,c,e)
    }
    start+=m
  }
  mesh.setAttribute('position',new Float32BufferAttribute(rings.flat(2),3))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  b.piece(mesh,new Matrix4(),color,'film')
}

function engine(b:Fixture){
  drape(b,[[.287,7.535],[.271,7.585,.011],[.213,7.61,.028],
    [.136,7.581,.021],[.074,7.585]],gold,3213)
  b.turn([0,0,0],[
    [.074,7.585],[.067,7.609],[.055,7.628],[.057,7.659],
    [.084,7.728],[.116,7.828],[.143,7.936],[.144,7.943],
    [.139,7.944],[.137,7.937],
  ],0x8c765f,60)
  b.turn([0,0,0],[[.137,7.937],[.109,7.82],[.075,7.723],
    [.041,7.635],[.037,7.566],[0,7.556]],0x352d2b,60,'rubber')
  b.turn([0,0,0],[[.14,7.925],[.144,7.926],[.147,7.942],[.143,7.944]],p.silver,72)
  b.turn([0,0,0],[[.052,7.621],[.063,7.624],[.064,7.645],[.059,7.683]],0x92764c,48)
}

function serviceModule(b:Fixture){
  drape(b,[[1.472,aft],[1.451,6.17,.004],[1.332,6.224,.015],
    [1.241,6.306,.023],[1.168,6.401,.026],[1.142,6.482,.038],
    [1.124,6.594,.042],[1.155,6.706,.037],[1.15,6.817,.045],
    [1.136,6.938,.058],[1.162,7.05,.052],[1.151,7.131,.041],
    [1.174,7.229,.033],[1.191,7.316,.047],[1.247,7.414,.03],
    [1.285,7.474,.018],[1.318,7.49]],silver,749)
  // Light-coloured separation flange with a dark seal just inside it.
  b.turn([0,0,0],[[1.318,7.49],[1.343,7.49],[1.353,7.495],[1.353,7.531],
    [1.345,7.539],[1.268,7.539],[1.264,7.534],[1.264,7.518]],p.white,120)
  b.turn([0,0,0],[[1.264,7.518],[1.247,7.518],[1.245,7.514]],0x545358,120)
  const cover:Course[]=[[1.245,7.514]]
  for(let j=0;j<10;j++)cover.push([1.173-j*.09,7.524,.04-.016*(j/9)])
  cover.push([.287,7.535])
  drape(b,cover,silver,4039)
  engine(b)
  // Raised circular pads can be seen edge-on in ISS075-E-0189605.
  for(let i=0;i<4;i++){
    const angle=(i+.5)*TAU/4
    b.at(polar(.977,angle,7.517),()=>{
      b.turn([0,0,0],[[.243,-.075],[.246,.02],[.229,.061],[.225,.076],
        [.212,.077],[.211,.066]],silver,40,'film')
      b.disc([0,0,.064],.214,.011,0x747478,'film',40)
    })
  }
  // The grapple is on the aft deck between the engine and the flange,
  // with its roll target towards the engine. Pin tip at 8 m from CBM.
  b.at([0,.798,7.732],()=>{
    b.turn([0,0,0],[[.351,-.323],[.339,-.18],[.314,-.148],[.266,-.148]],silver,48,'film')
    grappleHead(b,true)
  },[0,0,-TAU/4])
}

// Optical heads sit on short towers among the silver blankets. The
// chamfered housings are seen obliquely on either side of the grapple.
function head(b:Fixture,sign:number){
  b.panel([0,0,.109],[.253,.254,.379],0xa9a9a5,.026,.01,'film')
  b.panel([0,0,.299],[.232,.257,.018],0x7c8183,.013,.003,'metal')
  b.panel([0,0,.316],[.204,.242,.018],p.alum,.009,.003,'metal')
  b.corners([0,0,.325],.178,.214,.007)
  b.panel([0,.026,.329],[.128,.102,.017],p.dark,.008,.002,'metal')
  b.panel([0,.026,.337],[.096,.074,.008],0x1f1f26,.004,.001,'visor')
  // Shade blades above and below the recessed dark pane.
  for(const t of [-1,1]){
    b.box([0,.026+t*.048,.356],[.121,.008,.051],p.gray,'metal')
    b.box([t*.07,-.07,.378],[.018,.02,.117],p.silver,'metal')
    b.disc([t*.07,-.07,.437],.012,.011,0x817468,'metal',10)
  }
  b.box([0,-.093,.361],[.18,.039,.085],0x838587,'film')
  b.box([0,-.092,.405],[.179,.039,.008],p.alum,'metal')
  for(let i=-3;i<=3;i++)b.box([i*.024,-.092,.409],[.02,.029,.004],0x364257,'metal')
  b.cable([[sign*.112,-.012,.236],[sign*.16,-.019,.172],
    [sign*.176,-.137,.148],[sign*.095,-.183,.02],[sign*.072,-.19,-.13]],.013,p.dark)
}

function jet(b:Fixture,p1:XYZ,p2:XYZ){
  b.axis(p1,p2,length=>{
    b.turn([0,0,0],[[.037,-.014],[.037,.021],[.021,.037],[.014,.061],
      [.022,.083],[.044,length],[.04,length],[.014,.08],[0,.064]],0xc4bdb1,14)
    b.disc([0,0,.083],.018,.022,0x443d3c,'rubber',12)
  })
}

function cluster(b:Fixture,s:number){
  b.panel([0,0,.072],[.318,.291,.352],0xafaeb2,.052,.027,'film')
  b.panel([0,0,.233],[.273,.206,.075],0x8d8983,.031,.01,'film')
  for(const sign of [-1,1]){
    jet(b,[sign*.104,.059,.226],[sign*.236,.059,.351])
    jet(b,[sign*.071,s*.088,.205],[sign*.071,s*.255,.298])
  }
  b.panel([0,0,.264],[.11,.154,.032],p.bolt,.013,.002,'metal')
  b.corners([0,0,.28],.071,.117,.009)
}

function radiator(b:Fixture,width:number,length:number){
  b.panel([0,0,.011],[width+.051,length+.046,.21],silver,.037,.016,'film')
  b.panel([0,0,.118],[width+.017,length+.017,.024],0x706661,.018,.003,'metal')
  b.panel([0,0,.134],[width,length,.012],0xdfded7,.012,.003)
  for(const x of [-1,1])for(const y of [-.45,-.15,.15,.45])
    b.bolt(x*(width/2-.019),y*length,.14,.007)
}

function equipment(b:Fixture){
  for(const a of [0,TAU/2]){
    // The array hinges are carried by the gold-covered longitudinal
    // saddles, braced back onto the cone and the aft flange.
    radial(b,1.139,a,6.935,()=>{
      b.panel([0,0,.018],[.492,1.092,.384],gold,.053,.037,'film')
      b.panel([0,.262,.216],[.363,.335,.042],0xb99362,.016,.003,'metal')
      b.corners([0,.262,.237],.316,.291,.008)
      for(const s of [-1,1]){
        b.tube([[s*.193,.636,.038],[s*.193,.443,.209],[s*.193,-.48,.209],
          [s*.154,-.569,.134]],.016,0x837365,.07)
        b.box([s*.101,-.457,.18],[.093,.292,.143],p.gray,'metal')
      }
    })
    for(const s of [-1,1]){
      radial(b,1.14,a+s*.443,6.91,()=>radiator(b,.427,.904))
      radial(b,1.143,a+s*.785,6.853,()=>radiator(b,.196,.705))
      radial(b,1.129,a+s*1.022,7.092,()=>cluster(b,-1))
      radial(b,1.137,a+s*1.392,6.976,()=>head(b,s))
      radial(b,1.144,a+s*1.187,6.837,()=>{
        // Insulated harnesses climb from the cone around the
        // projecting cases. Paired clips retain the outside bends.
        for(const d of [-1,1]){
          const x=d*.018
          b.cable([[x+s*.107,.523,.019],[x+s*.082,.438,.177],[x+s*.122,.316,.232],
            [x+s*.079,.13,.235],[x+s*.012,.054,.266],[x-s*.066,-.087,.291],
            [x-s*.062,-.278,.248],[x-s*.122,-.49,.214],[x-s*.118,-.578,.016]],
            .014,d===1?0x80796c:silver,'film',21,8)
        }
        b.box([s*.079,.13,.128],[.061,.041,.249],p.bolt,'metal')
        b.box([s*.079,.13,.245],[.084,.027,.028],p.alum,'metal')
        b.box([-s*.066,-.269,.25],[.08,.034,.041],0x948168,'metal')
      })
    }
    radial(b,1.145,a+TAU/4,6.602,()=>cluster(b,1))
  }
}

export function cygnus(b:Fixture){
  carrier(b)
  serviceModule(b)
  equipment(b)
  fans(b)
}
