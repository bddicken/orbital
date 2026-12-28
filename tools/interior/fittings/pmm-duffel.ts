import {Build,TAU,V,type XYZ} from '../mesh'
import {marker,textile} from '../cargo-bag'
import {cargoTag} from '../atlas'
import {metal as m} from './mechanical'

// The long blue packs in ESA's Cosmic Kiss tour have very little in
// common with the rectangular white CTBs. The fabric bunches up at
// the small end and pulls into two troughs under the retaining bands.
const sections=40,around=44,bindings=[9,30]
const sin=Math.sin,cos=Math.cos
function shape(w:number,h:number,d:number,phase:number){
  return Array.from({length:sections+1},(_,i)=>{
    // More cloth samples where the neck turns back under the drawcord.
    const t=i/sections,x=t-.071*sin(TAU*t),heel=Math.min(1,x/.115)
    const mouth=Math.max(0,(x-.804)/.196)
    const groove=Math.min(...bindings.map(k=>Math.abs(k-i)))
    const belt=.044*Math.exp(-.85*groove*groove)
    const radius=(.39+.61*Math.sqrt(heel*(2-heel)))*(1-.79*mouth**1.86)
    const loose=.31+.7*mouth+.31*(1-heel)
    return Array.from({length:around},(_,j):XYZ=>{
      const a=j/around*TAU,sy=sin(a),cz=cos(a)
      const pucker=sin(11*a+2*x+phase)*(.033+.131*mouth)
      const wrinkle=.037*sin(6*a+26*x+phase+2*cos(12*x))+.024*cos(5*a-43*x+phase)
      const belly=.978+.042*cos(9*x+phase+2*a)+.017*sin(4*a+7*x)
      const r=radius*(belly+loose*(wrinkle+pucker)-belt)
      const seam=(j===7||j===around-7)?.988:1
      const u=x-.5+.0055*cos(4*a+phase+9*x)+.012*mouth*sin(9*a)
      return [u*w,h*(.019*cos(11*x+phase)-.5*r*sy*(1.21-.21*sy*sy)),
        d*(.49+.478*seam*r*cz*(1.32-.32*cz*cz)+.038*cos(7*x+phase))]
    })
  })
}

// A print, a lifting loop or a zip sits on the same triangles as the
// cloth. Interpolate across the actual diagonal of each curved cell.
function surface(rings:XYZ[][],u:number,v:number,raise=0):XYZ{
  const i=Math.floor(u),k=Math.floor(-v),j=(k+around)%around,next=(j+1)%around
  const x=u-i,y=-v-k
  const a=rings[i][j],b=rings[i+1][j],c=rings[i][next],d=rings[i+1][next]
  const at=(axis:number)=>a[axis]*(1-Math.max(x,y))+d[axis]*Math.min(x,y)
    +b[axis]*Math.max(0,x-y)+c[axis]*Math.max(0,y-x)
  return [at(0),at(1),at(2)+raise]
}

function tag(b:Build,rings:XYZ[][],number:string){
  const at=(u:number,v:number,z:number)=>surface(rings,15+8*u,2*v-1,z)
  // Reversing the angular coordinate puts each cell diagonal along
  // the same lower-right to upper-left split used by textile().
  textile(b,(u,v)=>at(u,v,.0021),8,2,0xeef0ea)
  marker(b,(x,y)=>at(.5+x*4.3,.5+y*9,.0042),number,.054,0x16191c,.0065)
  b.detail(()=>{
    for(const v of [0,1]){
      const line=Array.from({length:9},(_,i)=>at(i/8,v,.0029))
      b.cable(line,.0012,0xc6c8c2,'soft',12,4)
    }
    textile(b,(x,y)=>surface(rings,17+x*5,2+y,.0037),5,1,0xf2f1ea,cargoTag(+number%5))
  })
}

// The light coil sits on the dark tape. Follow the actual ring edges
// right through each pinched section so it disappears under the bands.
function zipper(b:Build,rings:XYZ[][]){
  for(const s of [-1,1]){
    const rows=rings.slice(3,-5).map((_,i)=>{
      const point=(v:number,z:number)=>surface(rings,i+3,s*7+v,z)
      return [point(.095,-.0008),point(.069,.0021),point(-.069,.0021),point(-.095,-.0008)]
    })
    b.loft(rows,0xd5d6d0)
    b.detail(()=>{
      const [x,y,z]=rows[1][1]
      b.box([x,y,z+.002],[.023,.013,.009],m.nickel,'metal',.002)
      b.cable([[x,y,z+.004],[x+.003,y-s*.006,z+.017],[x+.018,y-s*.02,z+.026],
        [x+.032,y-s*.018,z+.021],[x+.02,y-s*.009,z+.015],[x+.003,y,z+.007]],.002,m.silver,'metal',12,5)
    })
  }
}

function grip(b:Build,rings:XYZ[][],side:number,web:number){
  const tape=(i:number,v:number,z:number)=>{
    const t=i/18
    const rise=.057*Math.sin(Math.PI*t)**1.54
    return surface(rings,13+13*t,side*(4.03+.26*sin(t*4.1))+v,rise+z)
  }
  const hem=[[.52,-.003],[.43,0],[-.43,0],[-.52,-.003],[-.45,-.006],[.45,-.006]]
  b.loft(Array.from({length:19},(_,i)=>hem.map(([v,z])=>tape(i,v,z))),web)
  b.detail(()=>{
    for(const i of [1,17]){
      const a=tape(i,0,-.004)
      b.disc(a,.009,.012,m.iron,'metal',10)
      b.disc([a[0],a[1],a[2]+.006],.004,.003,m.silver,'metal',8)
    }
  })
}

function closure(b:Build,rings:XYZ[][],d:number,web:number){
  // Fold the two ends into the back of the pack. A separate cord
  // gathers the loose mouth with a short doubled tail through a lock.
  for(const i of [0,sections]){
    const edge=rings[i],small=edge.map(([x,y,z]):XYZ=>[x+(i?.009:-.017),y*.34,d*.49+(z-d*.49)*.34])
    if(i)b.loft([edge,small],web,'soft',undefined,web)
    else b.loft([small,edge],web,'soft',undefined,undefined,web)
  }
  const mouth=rings[sections],cord=0xc1bdab
  b.cable([...mouth,mouth[0]],.0054,cord,'soft',44,6)
  const [x,y,z]=mouth[0]
  b.box([x-.006,y,z+.013],[.027,.024,.027],m.black,'rubber',.004)
  for(const s of [-1,1]){
    b.cable([[x-.006,y+s*.005,z+.017],[x-.019,y+.03*s,z+.044],
      [x-.038,y+.039*s,z+.067],[x-.082,y+.042*s,z+.109]],.0034,cord,'soft',12)
  }
}

export function duffel(b:Build,w:number,h:number,d:number,number:string,phase:number){
  b.fitting('Bulk stowage bag',[0,0,0],w,h,()=>{
    const cloth=phase<2?0x125faf:0x125598,web=0x154677
    const rings=shape(w,h,d,phase)
    b.lining(rings,(_,j)=>j===7||j===around-8?web:cloth,'soft',{cuts:[7,around-7],stitched:true})
    closure(b,rings,d,web)
    zipper(b,rings)
    // Two strips occupy the pinched cross sections, with the edges
    // tucked into the bag. The short seams stay visible at low detail.
    for(const i of bindings){
      const band=(offset:number,lift:number)=>rings[i].map((p,k)=>{
        const a=V(p).lerp(V(rings[i+Math.sign(offset)][k]),Math.abs(offset))
        a.y-=lift*sin(k*TAU/around)
        a.z+=lift*cos(k*TAU/around)
        return a.toArray()
      })
      b.loft([band(-.47,-.0014),band(-.42,.0036),band(0,.004),band(.42,.0036),band(.47,-.0014)],
        i=>i===0||i===3?0x193854:web)
    }
    tag(b,rings,number)
    for(const s of [-1,1])grip(b,rings,s,web)
  })
}
