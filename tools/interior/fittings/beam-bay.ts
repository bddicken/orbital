import {Path} from 'three'
import {Build,Random,TAU,V,Z,type XYZ} from '../mesh'
import {cover,led,metal as m} from './mechanical'
import {rivet as screw} from './fasteners'
import {line} from './lines'
import {legend,stock} from './markings'
import {port} from './ports'
import {polygon,stamp} from './punch'
import {annulus,turned} from './rings'
import {sheet} from './flexible'
import {spot} from './lettering'
import {strap} from './eva-tools'

// Details follow photographs taken inside the module between 2016 and
// 2023: amber tape along the liner seams, wired sensors on the cloth,
// blue slotted beams clamped to the end ring and webbing over the tanks.
const pair=[-1,1],blue=0x1d86b4,amber=0xc98a24

// Interpolate on the same diagonals as Build.lining. A nominal radius
// leaves the cable ties hovering centimetres above valleys in the cloth.
function onGore(rows:XYZ[][],x:number,y:number,lift:number):XYZ{
  const i=Math.min(13,Math.floor(x)),j=Math.floor(y),u=x-i,v=y-j
  const p=V(rows[j][i]).multiplyScalar(1-Math.max(u,v))
    .addScaledVector(V(rows[j+1][i+1]),Math.min(u,v))
    .addScaledVector(V(v>u?rows[j+1][i]:rows[j][i+1]),Math.abs(u-v))
  const k=1-lift/Math.hypot(p.x,p.y)
  return [p.x*k,p.y*k,p.z]
}

/** A liner sensor and its spare lead tied to the neighbouring load tape. */
export function wallSensor(b:Build,rows:XYZ[][],row:number,side:number,serial:number){
  const seat=(i:number,j:number)=>{
    const at=rows[j][i],normal=V([-at[0],-at[1],0]).normalize()
    const up=V(rows[j-1][i]).sub(V(rows[j+1][i])).normalize()
    normal.addScaledVector(up,-up.dot(normal)).normalize()
    return {at,normal,up,point:(y:number,d:number)=>V(at).addScaledVector(up,y).addScaledVector(normal,d).toArray()}
  }
  const sensor=seat(7,row),end=7+side*7,coil=seat(end,Math.max(34,row-11))
  const wire=0xe6e4dc
  b.face(sensor.at,sensor.normal,sensor.up,()=>b.fitting('Liner sensor',[0,0,0],.086,.096,()=>{
    b.disc([0,0,.0015],.019,.004,0x38393b,'rubber',18)
    turned(b,[0,0,0],[[.016,.003],[.016,.005],[.014,.007],[.014,.014],[.012,.016],
      [.006,.016],[.006,.014],[0,.014],[0,.003]],m.ceramic,'polymer',18)
    b.disc([0,0,.015],.0055,.004,m.nickel,'metal',14)
    b.rod([0,.012,.009],[0,.026,.009],.0035,m.nickel,'metal',10)
    b.detail(()=>{
      for(const s of pair)screw(b,s*.009,0,.016,.0019,true)
      b.box([0,-.032,.0007],[.037,.018,.002],0xeceae2,'polymer')
      legend(b,[0,-.032,.0023],.034,.014,'T'+(40+serial))
    })
  }))
  // Two turns and a half, with the ends captured at opposite clips.
  // Keep the loop with the lead, including before small fittings stream.
  b.face(coil.at,coil.normal,coil.up,()=>b.fitting('Lead coil',[0,0,0],.085,.102,()=>{
    b.cable(Array.from({length:31},(_,i)=>{
      const a=TAU*i/12
      const r=.028+i/3000
      return [r*(.94+.07*Math.cos(2.3*serial))*Math.sin(a),-r*Math.cos(a)+.0018*Math.sin(2*a+serial),.005+i*.00038]
    }),.0019,wire,'rubber',60,5)
    for(const s of pair){
      b.box([0,s*.033,.009],[.014,.018,.021],m.gun,'polymer',.002)
      b.box([0,s*.033,.020],[.011,.023,.002],amber,'polymer')
      b.detail(()=>screw(b,0,s*.033,.021,.0022))
    }
    b.detail(()=>{
      b.box([0,0,.002],[.044,.018,.005],0xf1efe8,'polymer',.001)
      stock(b,[0,0,.0051],.04,serial+3)
    })
  }))
  const at=(i:number,j:number,lift:number)=>onGore(rows,7+i*side,row-j,lift)
  const path=[sensor.point(.023,.009),sensor.point(.038,.01),at(1,1.9,.014)]
  for(const [i,j] of [[2,1],[4,2]]){
    path.push(at(i-.43,j,.008),at(i,j,.0045),at(i+.43,j,.008))
    // Like the stencils, keep both the adhesive and its backing at
    // every reduction. A shortcut through a fold peels the tape off.
    sheet(b,3,8,(u,v)=>{
      const y=v*2-1
      return at(i-(u-.5)*.43*side+.06*y*Math.sin(i+serial),j+y*.69,.0008+.0078*Math.exp(-6*y*y))
    },amber,'print',spot())
  }
  path.push(at(5,3,.019),at(6,4,.016),coil.point(-.075,.01),coil.point(-.034,.007))
  b.cable(path,.0019,wire,'rubber',48,5)
}

/** Slotted beam of anodised aluminium, along x. */
export function slotted(b:Build,length:number,clamps:number[]){
  const w=.068,h=.026,n=Math.round(length/.19),pitch=(length-.05)/n
  const face=polygon([[-length/2+.01,-w/2],[length/2-.01,-w/2],[length/2,-w/2+.01],[length/2,w/2-.01],[length/2-.01,w/2],[-length/2+.01,w/2],[-length/2,w/2-.01],[-length/2,-w/2+.01]])
  for(let i=0;i<n;i++){
    // Each slot is a long hole with round ends.
    const x=(i-(n-1)/2)*pitch,l=pitch*.5-.034
    const slot=new Path()
    slot.absarc(x+l,0,.02,-Math.PI/2,Math.PI/2,false);slot.absarc(x-l,0,.02,Math.PI/2,Math.PI*1.5,false)
    face.holes.push(slot)
  }
  stamp(b,face,h/2,h,blue,'anodized',8)
  b.fitting('Slotted beam',[0,0,h/2],length,w,()=>b.detail(()=>{
    for(let i=0;i<=n;i++){
      const x=(i-n/2)*pitch
      for(const s of pair)screw(b,x,s*.021,0,.0042)
    }
    legend(b,[-length*.36,-w*.41,.0006],.07,.0085,'BEAM  STRUT','foil')
    stock(b,[length*.33,w*.4,.0006],.025,8)
  }))
  for(const x of clamps){
    b.box([x,0,h/2+.016],[.042,.05,.032],m.aluminum,'metal',.005)
    b.rod([x,.02,h/2+.03],[x,.062,h/2+.034],.0075,m.nickel,'metal',9)
    b.disc([x,0,h/2+.036],.013,.01,m.tungsten,'metal',12)
  }
}

/** The instrument plate in the middle of the aft bulkhead. */
export function hub(b:Build){
  b.fitting('Sensor hub',[0,0,.02],.9,.9,()=>{
    // Data recorder with its status lights and laced leads.
    b.at([-.02,-.335,0],()=>{
      cover(b,[0,0,.07],.24,.125,.068,0xc7c8c2,'metal',.01)
      for(const s of pair)b.box([s*.135,0,.008],[.034,.09,.012],0xa9aaa4,'metal',.003)
      for(let i=0;i<4;i++)port(b,[-.078+i*.052,.012,.07],.0125,i===3?'blank':i%2?'signal':'plug',i%2?1:-1)
      b.detail(()=>{
        for(let i=0;i<4;i++){led(b,-.08+i*.014,-.045,.07,true,i?0x63c96f:0xe0a63c,.0028);legend(b,[-.078+i*.052,.049,.0706],.03,.0085,'J'+(i+1),'foil')}
        legend(b,[.045,-.045,.0706],.11,.014,'DEPLOYMENT  DATA','foil')
        for(const s of pair)for(const t of pair){screw(b,s*.11,t*.053,.07,.0036);screw(b,s*.135,t*.033,.014,.0045)}
      })
    })
    line(b,[[-.098,-.323,.128],[-.1,-.3,.16],[-.16,-.22,.13],[-.24,-.13,.04],[-.27,.02,.025],[-.255,.12,.04],[-.24,.175,.075],[-.232,.187,.045]],.0075,{color:0x6d6a63,ties:[.2,.42,.64,.86],tie:m.tape})
    line(b,[[.006,-.323,.128],[.02,-.29,.16],[.12,-.24,.12],[.23,-.15,.04],[.28,.03,.026],[.24,.17,.03],[.2,.235,.075],[.193,.244,.045]],.0065,{color:0x6d6a63,ties:[.2,.42,.64,.86],tie:m.tape})
    port(b,[-.232,.187,0],.0145,'plug');port(b,[.193,.244,0],.013,'plug',-1)
    b.detail(()=>{
      const r=new Random(9182)
      // Fine sensor wires are taped down wherever they turn.
      for(let i=0;i<9;i++){
        const a=i*TAU/9+.3,c=[.3*Math.cos(a),.3*Math.sin(a)],d=[.52*Math.cos(a+r.range(-.3,.3)),.52*Math.sin(a+r.range(-.3,.3))]
        const mid=[(c[0]+d[0])/2+r.range(-.05,.05),(c[1]+d[1])/2+r.range(-.05,.05)]
        b.cable([[c[0],c[1],.01],[mid[0],mid[1],.012],[d[0],d[1],.01]],.0016,i%3?0x9c3a28:0xe2e0d8,'rubber',14,5)
        for(const [x,y] of [mid,d])b.at([x,y,.0112],()=>b.box([0,0,0],[.036,.016,.0014],0xe39b24,'polymer'),[0,0,a+r.range(-.5,.5)])
        b.at([d[0]*1.05,d[1]*1.05,.008],()=>{b.box([0,0,.001],[.032,.032,.0024],0xb8bab6,'metal');b.disc([0,0,.005],.0075,.007,0x2f3133,'polymer',12)},[0,0,a])
      }
      // Fasteners around the plate's joints.
      for(const [R,n] of [[.415,28],[.62,40]])for(let i=0;i<n;i++)screw(b,R*Math.cos((i+.5)*TAU/n),R*Math.sin((i+.5)*TAU/n),.0065,.0045)
      for(const R of [.415,.62])annulus(b,[0,0,.0072],R+.013,R-.013,.0015,0xd3d3cd,'metal',72)
    })
  })
}

/** Cargo webbing over the four open corners. The middle stays clear, so
 * the sensors can be reached and read. */
export function lattice(b:Build){
  for(let q=0;q<4;q++)b.at([0,0,0],()=>b.fitting('Corner webbing',[0,0,0],.8,.8,()=>{
    for(const [i,[d,half,lean]] of [[.648,.285,.03],[.7,.3,-.035],[.752,.32,.012]].entries()){
      const at=(t:number,z:number):XYZ=>[d+lean*t/half,t*half,z]
      strap(b,[at(-1,.34),at(-.97,.392),...Array.from({length:9},(_,j)=>at((j-4)*.225,.404+.004*i+.003*Math.sin(j*1.7+q))),at(.97,.392),at(1,.34)],.03,i===1?0x9e9c90:0xb1afa3)
      b.detail(()=>{
        const p=at(-.45+.3*i,.409+.004*i)
        b.at(p,()=>{for(const s of pair){b.box([0,s*.017,.002],[.042,.005,.007],m.gun,'polymer',.001);b.box([s*.0185,0,.002],[.005,.034,.006],m.gun,'polymer',.001)}b.box([0,0,.004],[.036,.004,.004],m.nickel,'metal')})
        for(const s of pair)b.disc(at(s,.34),.011,.02,m.nickel,'metal',10)
      })
    }
  }),[0,0,(q+.5)*TAU/4])
}

/** Sewn loop on the liner, where a bungee or strap is hooked. */
export function anchor(b:Build,p:XYZ,normal:XYZ){
  b.face(p,V(normal).normalize(),Z,()=>{
    // Thick enough to reach the cloth in the bottom of a fold.
    b.box([0,0,-.012],[.056,.075,.036],0x2c3138,'soft',.004)
    b.fitting('Liner anchor',[0,0,.006],.06,.08,()=>b.detail(()=>{
      annulus(b,[0,0,.014],.017,.0125,.005,m.nickel,'metal',16)
      b.box([0,-.018,.003],[.03,.03,.006],0x3a3f46,'soft',.002)
      for(const s of pair)b.box([s*.023,0,.0006],[.002,.066,.001],0xa07a35,'soft')
    }))
  })
}
export function collars(b:Build,points:XYZ[],r:number){
  b.fitting('Strut ties',[0,0,0],.1,3,()=>b.detail(()=>{
    for(let i=2;i<points.length-2;i+=3){
      const a=V(points[i]),d=V(points[i+1]).sub(a).normalize()
      b.rod(a.clone().addScaledVector(d,-.006).toArray(),a.clone().addScaledVector(d,.006).toArray(),r*1.13,i%2?0xc9c5b6:0x5a5f66,'soft',12)
    }
  }))
}
