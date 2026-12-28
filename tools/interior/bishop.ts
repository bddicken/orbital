import type {Room} from '../../src/station/layout'
import {Build,outline,TAU,X,Y,Z,palette as p,type XYZ} from './mesh'
import {label} from './atlas'
import {nameplate} from './fittings/nameplate'
import {legend} from './fittings/markings'
import {avionics,basePlate,cornerLiner,rimLight,seatTrack,wiring,type Unit} from './fittings/bishop-bay'
import {dome} from './fittings/bishop-dome'
import {star} from './fittings/bishop-plate'
import {handle} from './equipment'

const seal=0x463b40,alum=0xaba7a0
const radial=(a:number,r:number,z:number):XYZ=>[Math.cos(a)*r,Math.sin(a)*r,z]
const ring=(r:number,z:number)=>outline(r,r,z,1,96)
export function bishop(b:Build,room:Room){
  const end=room.length*.5,start=-end
  // The far end of the common berthing mechanism is also the open end
  // of Bishop. There is no independent outer EVA door on the payload bell.
  const throat=(x:number,z:number)=>outline(x,x,z,.31,96)
  const steps=[
    [.655,start-.004,p.alum],[.655,start+.033,p.silver],[.673,start+.039,seal],
    [.68,start+.041,0xb94f34],[.692,start+.042,0xbd5740],[.703,start+.035,0x302c2c],
    [.719,start+.032,alum],[.742,start+.032,p.gray],
  ]
  for(let j=1;j<steps.length;j++){
    const [d,z,c]=steps[j],[before,z0]=steps[j-1]
    b.strip(throat(d,z),throat(before,z0),c,'metal')
  }
  b.strip(ring(.931,start+.191),throat(.742,start+.032),0x5e5b59,'metal')
  dome(b,start,end)
  b.face([0,0,end-.03],Z.clone().negate(),Y,()=>star(b))
  for(let j=0;j<4;j++){
    // Padded grab rails surround all four sides of the entrance.
    b.at([0,0,0],()=>{
      b.box([.697,0,start+.08],[.068,.546,.179],0x4f5152,'metal',.013)
      for(let i=-3;i<=3;i++)b.box([.685,i*.074,start+.092],[.048,.014,.202],p.alum,'metal')
      b.rod([.659,-.263,start+.173],[.659,.263,start+.173],.03,p.padded,'soft')
      b.box([.652,0,start+.181],[.057,.533,.081],p.white,'soft',.026)
      for(const s of [-1,1])b.box([.677,s*.261,start+.14],[.079,.031,.132],0x24272a,'polymer',.006)
      b.face([.6235,0,start+.181],X.clone().negate(),Z,()=>b.fitting('Hatch rim pad',[0,0,0],.53,.08,()=>b.detail(()=>{
        // Stitched cloth over foam, closed underneath with snap straps.
        for(const x of [-.2,-.068,.068,.2])b.box([x,0,.0003],[.003,.066,.0016],0xbdb9ac,'soft')
        for(const y of [-.03,.03])b.box([0,y,-.0015],[.5,.0024,.002],0xbdb9ac,'soft')
        legend(b,[0,0,.0012],.15,.034,['AFT','OVHD','FWD','DECK'][j],'blue')
        for(const x of [-.225,.225]){
          b.box([x,0,.001],[.03,.079,.004],0xcfcabb,'soft',.001)
          b.disc([x,-.02,.004],.006,.003,p.silver,'metal',10)
        }
      })))
    },[0,0,TAU*j/4])
  }
  const around=(size:number,z:number)=>throat(size,z)
  const rim=(a:number,size:number,z:number):XYZ=>{
    const ring=around(size,z),t=((a/TAU)%1+1)%1*96,i=Math.floor(t),f=t-i
    const u=ring[i%96],v=ring[(i+1)%96]
    return [u[0]+(v[0]-u[0])*f,u[1]+(v[1]-u[1])*f,z]
  }
  // Cast pockets of the berthing ring, open towards the dome.
  b.strip(ring(.852,start+.118),ring(.838,start+.118),0x77736c,'metal')
  for(let i=0;i<48;i++){
    const a=(i+.5)*TAU/48,[x,y]=rim(a,.71,0),r=Math.hypot(x,y)+.012
    if(r<.88)b.at([0,0,0],()=>b.box([(r+.918)/2,0,start+.12],[.918-r,.011,.062],0x77736c,'metal'),[0,0,a])
  }
  for(let i=0;i<4;i++)cornerLiner(b,rim,start,i)
  const on=(a:number,z:number,draw:()=>void,r=.936)=>b.face(radial(a,r,z),Z.clone().set(-Math.cos(a),-Math.sin(a),0),Z,draw)
  on(-.5*Math.PI,-.1,()=>basePlate(b))
  const units:[number,Unit][]=[
    [-2.34,{w:.37,l:.42,d:.15,name:'Payload controller',serial:2,face:['signal','plug','blank','power'],switches:true}],
    [-2.86,{w:.35,l:.4,d:.142,name:'Video interface',serial:3,face:['plug','signal','signal','blank']}],
    [2.68,{w:.33,l:.38,d:.135,name:'Data unit',serial:4,face:['blank','plug','signal']}],
    [2.15,{w:.38,l:.43,d:.15,name:'Power converter',serial:5,face:['plug','power','blank','plug','blank'],switches:true}],
    [.88,{w:.42,l:.44,d:.155,name:'Payload power',serial:6,face:['power','plug','blank','signal'],switches:true,silver:true}],
  ]
  for(const [a,u] of units)on(a,-.09,()=>avionics(b,u))
  wiring(b,units.map(([a,u])=>({a,y:-.09+u.l/2,x:0})))
  for(const [i,a] of [-.267,.311,1.25,1.78,Math.PI-.22,-.62,-1.02].entries())
    on(a,-.1,()=>seatTrack(b,i===3?.52:.6,'TRACK  '+'MLKJHNC'[i]),.94)
  on(-.267,-.1,()=>handle(b,0,.02,.012,.3,p.gray,true,.01),.94)
  on(.311,-.1,()=>handle(b,0,-.02,.012,.3,p.gray,true,.01),.94)
  b.face([.934,.02,-.071],Z.clone().set(-1,0,0),Y,()=>{
    nameplate(b,[0,0,.004],.15,.06,.016,label('AFT','#d9d4c9','#201d1c',128,46))
  })
  b.face([.533,.592,start+.17],Z.clone().set(-.53,-.59,1.05).normalize(),Z,()=>rimLight(b))
}
