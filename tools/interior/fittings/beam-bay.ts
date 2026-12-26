import {Path} from 'three'
import {Build,Random,TAU,V,Z,type XYZ} from '../mesh'
import {marker} from '../cargo-bag'
import {cover,led,metal as m} from './mechanical'
import {rivet as screw} from './fasteners'
import {line} from './lines'
import {legend,stock} from './markings'
import {port} from './ports'
import {polygon,stamp} from './punch'
import {annulus} from './rings'
import {strap} from './eva-tools'

// Details follow photographs taken inside the module between 2016 and
// 2023: amber tape along the liner seams, wired sensors on the cloth,
// blue slotted beams clamped to the end ring and webbing over the tanks.
const pair=[-1,1],blue=0x1d86b4,amber=0xc98a24
type Wall=(a:number,z:number,inset?:number)=>XYZ

/** An impact or temperature sensor taped to the liner with its slack lead. */
export function wallSensor(b:Build,wall:Wall,a:number,z:number,serial:number){
  const at=(da:number,dz:number,inset:number)=>wall(a+da,z+dz,inset)
  const inward=V([-Math.cos(a),-Math.sin(a),0])
  b.fitting('Liner sensor',[0,0,0],.4,.4,()=>{
    b.face(at(0,0,.05),inward,Z,()=>{
      // Amber film lies in creases under the puck.
      const n=14,film=Array.from({length:n},(_,i):XYZ=>{
        const t=i*TAU/n,r=.046+.007*Math.sin(3*t+serial)+.005*Math.sin(5*t)
        return [r*Math.cos(t),r*Math.sin(t)*1.1,-.004+.004*Math.sin(4*t+serial)]
      })
      const inner=film.map(([x,y]):XYZ=>[x*.5,y*.5,.006])
      b.strip(film,inner,amber,'polymer')
      for(let i=1;i<n-1;i++)b.quad(inner[0],inner[i],inner[i+1],inner[i+1],amber,'polymer')
      b.disc([0,0,.011],.014,.012,m.ceramic,'polymer',16)
      b.disc([0,0,.018],.006,.004,m.nickel,'metal',10)
      b.detail(()=>{
        b.box([.034,.03,.006],[.03,.022,.002],0xeceae2,'polymer')
        legend(b,[.034,.03,.0074],.028,.012,'T'+(40+serial))
      })
    })
    const side=serial%2?1:-1
    b.cable([at(0,.012,.063),at(.03*side,.06,.07),at(.075*side,.1,.052),at(.12*side,.09,.06),at(.16*side,.16,.05),at(.17*side,.25,.053)],.0019,0xe6e4dc,'rubber',22,5)
    b.detail(()=>{
      // Spare length is wound up and tagged.
      const coil:XYZ[]=Array.from({length:37},(_,i)=>at(.17*side+.028*Math.cos(i*TAU/12+1.6),.285+.036*Math.sin(i*TAU/12-1.5),.05+i*.0005))
      b.cable(coil,.0019,0xe6e4dc,'rubber',72,5)
      b.face(at(.17*side,.252,.062),inward,Z,()=>{
        b.disc([0,0,0],.0105,.006,0xf0eee8,'polymer',14)
        b.at([.03,-.012,.004],()=>{b.box([0,0,0],[.042,.024,.0012],0xf1efe8,'polymer');stock(b,[0,0,.0008],.038,serial+3)},[.2,-.15,.4])
      })
      for(const t of [.06,.135])b.face(at(t*side,.095,.047),inward,Z,()=>b.box([0,0,.002],[.028,.013,.0016],amber,'polymer'))
    })
  })
}
export function wallCode(b:Build,wall:Wall,a:number,z:number,text:string){
  b.fitting('Liner stencil',[0,0,0],.2,.1,()=>b.detail(()=>{
    // Letters run around the girth and follow the folds underneath.
    marker(b,(u,v)=>wall(a-u/1.25,z+v,.0465),text,.062,0x0b0c0e,.0095)
  }))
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
