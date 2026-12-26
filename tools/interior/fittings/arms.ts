import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {line} from './lines'

// Bench lamp on a switchable magnet. The flexible neck ends in a finned
// LED head. The base stands on the plane z=0 and leans towards -y.
export function taskLamp(b:Build){
  cover(b,[0,0,.042],.118,.082,.042,m.gun,'anodized',.009)
  cover(b,[0,0,.0445],.1,.066,.003,0x4a5055,'metal',.006)
  for(const s of [-1,1])b.box([s*.0595,0,.021],[.0022,.056,.03],m.silver,'metal')
  b.rod([-.03,-.046,.024],[-.03,-.04,.024],.0145,m.nickel,'metal',22)
  b.at([-.03,-.0485,.024],()=>b.box([0,0,0],[.008,.007,.027],0xb23a2c,'polymer',.002),[0,.5,0])
  b.disc([.026,0,.051],.0165,.014,m.aluminum,'metal',24)
  b.disc([.026,0,.0595],.0125,.006,m.iron,'metal',24)
  const tip:XYZ=[.108,-.05,.236]
  line(b,[[.026,0,.06],[.026,.004,.13],[.03,.006,.21],[.052,-.012,.268],[.09,-.038,.272],[tip[0],tip[1],tip[2]+.03]],.0072,{jacket:'ribbed',color:0x2c3034,repeat:.0066})
  b.at(tip,()=>{
    // Housing, fins on the back and a frosted lens in a bright bezel.
    const ring=(r:number,z:number):XYZ[]=>Array.from({length:36},(_,i):XYZ=>[r*Math.cos(TAU*i/36),r*Math.sin(TAU*i/36),z])
    b.loft([ring(.041,-.021),ring(.0425,-.017),ring(.0425,.002),ring(.039,.0065),ring(.012,.0085),ring(.001,.0085)],0x23272a,'anodized')
    for(let i=0;i<9;i++)b.box([0,(i-4)*.0068,.012],[2*Math.sqrt(Math.max(.0002,.036**2-((i-4)*.0068)**2)),.0021,.014],0x2d3236,'metal')
    b.disc([0,0,.02],.0115,.024,m.iron,'metal',22)
    b.disc([0,0,-.0205],.0375,.003,0xe9edee,'polymer',36)
    b.hoop([0,0,-.0215],.0392,.0021,m.silver,'metal',36)
    b.detail(()=>{for(let i=0;i<4;i++){const a=TAU*(i+.5)/4;b.disc([.0392*Math.cos(a),.0392*Math.sin(a),-.0236],.0028,.002,m.nickel,'metal',9)}})
  },[.16,.12,0])
  b.detail(()=>{for(const s of [-1,1])for(const t of [-1,1])screw(b,s*.041,t*.025,.0445,.0034)})
}

// Peg on a seat-track clamp. A cable coil hangs over it.
export function hook(b:Build,reach:number){
  cover(b,[0,0,.014],.052,.058,.014,m.aluminum,'metal',.006)
  b.box([0,-.0335,.013],[.012,.024,.007],m.nickel,'metal',.0025)
  b.disc([0,-.044,.0135],.0082,.009,m.silver,'metal',16)
  b.rod([0,0,.013],[0,0,reach-.012],.0092,m.silver,'metal',18)
  b.disc([0,0,.02],.0165,.012,m.iron,'metal',20)
  b.cable([[0,0,reach-.02],[0,.001,reach-.006],[0,.009,reach],[0,.03,reach+.003]],.0092,m.silver,'metal',12,14)
  b.sphere([0,.032,reach+.003],[.0125,.0125,.0125],m.gun,'polymer')
  b.detail(()=>{for(const s of [-1,1])for(const t of [-1,1])screw(b,s*.018,t*.02,.014,.0037)})
}
