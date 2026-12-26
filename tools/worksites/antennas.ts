// The two Ku-band dishes on Z1 and the spare on its carrier. In the source
// each is a sixteen-sided cone with three bars. ISS055-E-024025 shows the
// smooth reflector, the horn, the small mirror on its tripod and the finned
// power boxes strapped to both booms.
import {Matrix4,Vector3} from 'three'
import {Worksite,V,X,Y,tau,aluminum,silver,steel,charcoal,champagne,type Fixture,type XYZ} from './machine'
import {slab} from './zenith'

const face=0xc4bdb2,shell=0xdedcd5,cover=0xd9d6cc

// The boresight is +Z and the origin is the centre of the rim.
function dish(b:Fixture,R:number,heel:number){
  const deep=.335*R/.9345,front=(r:number)=>-deep*(1-(r/R)**2)
  const ring=(r:number,z:number,n=72):XYZ[]=>Array.from({length:n},(_,i)=>[r*Math.cos(tau*i/n),r*Math.sin(tau*i/n),z])
  const radii=[1,.985,.94,.86,.76,.65,.53,.4,.27,.12].map(x=>x*(R-.006))
  b.loft(radii.map(r=>ring(r,front(r))),face,'paint')
  const back=(r:number)=>front(r)-.011-.02*(1-r/R)
  b.loft([...radii].reverse().slice(2).map(r=>ring(r,back(r))),shell,'paint')
  // Rolled edge, thick enough to catch the light all the way round.
  b.loft([[-.006,-.004],[.0005,-.013],[.0055,-.008],[.0055,-.001],[.001,.004],[-.004,.0035],[-.0065,-.001]].map(([r,z])=>ring(R+r-.004,z)),0xe7e5df,'paint')
  // Hub, with the reflector's stiffening ring and tapered ribs outside it.
  const hub=R*.41
  b.turn([0,0,0],[[hub+.026,back(hub+.026)+.002],[hub+.024,back(hub)-.03],[hub+.004,back(hub)-.036],[hub-.006,back(hub)-.06],
    [hub*.84,back(hub)-.13],[hub*.8,back(hub)-.142],[hub*.8,heel+.014],[hub*.78,heel],[0,heel]],shell,48,'paint')
  for(let i=0;i<12;i++)b.at([0,0,0],()=>b.local(new Matrix4().makeBasis(X,V([0,0,1]),V([0,-1,0])),()=>{
    const foot=[.43,.56,.7,.84].map(x=>x*R)
    slab(b,[...foot.map((r):[number,number]=>[r,back(r)+.003]),...foot.slice().reverse().map((r,k):[number,number]=>[r,back(r)-[.004,.014,.024,.034][k]])],-.004,.008,0xd2d0c8,{bevel:.0012,finish:'paint'})
  }),[0,0,tau*(i+.5)/12])
  b.detail(()=>{
    for(let i=0;i<24;i++){
      const a=tau*(i+.5)/24,r=hub+.013
      b.face([r*Math.cos(a),r*Math.sin(a),back(hub)-.033],V([0,0,-1]),X,()=>b.disc([0,0,.002],.0058,.005,silver,'metal',6))
    }
    b.turn([0,0,0],[[hub*.8+.001,heel+.05],[hub*.8+.006,heel+.052],[hub*.8+.006,heel+.068],[hub*.8+.001,heel+.07]],champagne,40)
  })
  // Feed horn on a bolted flange, with a blackened throat.
  const root=front(0)
  b.turn([0,0,root],[[.124,.004],[.124,.016],[.12,.02],[.101,.02],[.098,.026],[.094,.06],[.052,.3],[.055,.304],[.055,.33],[.052,.334],[.045,.334],[.03,.25],[0,.25]],0xcfccc3,36,'paint')
  b.detail(()=>{
    for(let i=0;i<10;i++){const a=tau*i/10;b.disc([.111*Math.cos(a),.111*Math.sin(a),root+.021],.0055,.004,silver,'metal',6)}
    for(const z of [.09,.17,.245])b.turn([0,0,root+z],[[.094-(z-.06)*.175-.001,-.005],[.094-(z-.06)*.175+.003,-.0035],[.094-(z-.06)*.175+.002,.0035],[.094-(z-.06)*.175-.002,.005]],aluminum,28)
    b.disc([0,0,root+.3335],.0445,.0006,charcoal,'paint',24)
  })
  // Mirror and tripod. The struts stand on pads bonded to the dish.
  const top=.232*R/.9345
  b.turn([0,0,top],[[0,-.012],[.05,-.009],[.09,-.002],[.112,.008],[.117,.012],[.117,.018],[.1,.022],[.06,.024],[.057,.052],[.05,.056],[0,.056]],0xd8d5cd,36,'paint')
  for(let i=0;i<3;i++){
    const a=tau*(i/3)+.52,c=Math.cos(a),s=Math.sin(a),r=.524*R
    const low:XYZ=[r*c,r*s,front(r)+.006],high:XYZ=[.098*c,.098*s,top+.016]
    b.rod(low,high,.0085,0xc9c6bd,'paint',10)
    b.rod(low,V(low).lerp(V(high),.07).toArray(),.0135,aluminum,'metal',10)
    b.rod(V(low).lerp(V(high),.93).toArray(),high,.0125,aluminum,'metal',10)
    const slope=2*deep*r/R/R,n=V([-slope*c,-slope*s,1]).normalize()
    b.face([r*c,r*s,front(r)],n,V([-s,c,0]),()=>{
      b.panel([0,0,.003],[.066,.05,.01],aluminum,.01,.002,'metal')
      b.detail(()=>{for(const x of [-.023,.023])b.bolt(x,0,.008,.0052)})
    })
  }
}

// Amplifier box with cooling fins, held to a round boom by two bands. Local
// Z leaves the boom and Y runs along it.
function amplifier(b:Fixture,boom:number){
  const stand=boom+.03
  b.panel([0,0,stand+.075],[.27,.4,.15],cover,.014,.003,'paint')
  for(let i=0;i<12;i++)b.panel([0,.162*(i/5.5-1),stand+.166],[.252,.0055,.04],0xcbc9c1,.003,.001,'paint')
  for(const s of [-1,1]){
    b.panel([s*.129,0,stand+.166],[.008,.35,.042],0xd3d1ca,.004,.0014,'paint')
    b.panel([0,s*.13,stand-.014],[.13,.05,.05],0x8f9496,.006,.002,'anodized')
    // Band over the far side of the boom, with a latch.
    b.at([0,s*.13,0],()=>{
      const n=20,arc=(r:number,y:number):XYZ[]=>Array.from({length:n+1},(_,i)=>{const a=Math.PI*(.34+1.32*i/n)-Math.PI/2+Math.PI/2;return [r*Math.sin(a),y,r*Math.cos(a)]})
      const inner=boom+.001,outer=boom+.0045
      const rows=[arc(outer,-.015),arc(outer,.015)]
      for(let i=0;i<n;i++)b.quad(rows[0][i],rows[1][i],rows[1][i+1],rows[0][i+1],steel,'metal')
      for(const y of [-.015,.015])for(let i=0;i<n;i++)b.quad(arc(inner,y)[i],arc(outer,y)[i],arc(outer,y)[i+1],arc(inner,y)[i+1],steel,'metal')
      for(const k of [-1,1]){
        const a=k*Math.PI*.34
        b.at([boom*Math.sin(a),0,boom*Math.cos(a)],()=>b.box([0,0,.006],[.034,.034,.02],0x7b7f80,'metal',.002),[0,a,0])
      }
    })
  }
  b.detail(()=>{
    for(const x of [-1,1])for(const y of [-1,1])b.bolt(x*.108,y*.186,stand+.15,.0052)
    for(const k of [-.055,0,.055]){
      b.rod([k,-.2,stand+.06],[k,-.232,stand+.06],.017,0x777c7e,'metal',12)
      b.tube([[k,-.226,stand+.06],[k,-.27,stand+.06],[k*.8,-.31,stand+.012],[k*.6,-.36,boom+.012],[k*.6,-.52,boom+.012]],.009,0xd2cec0,.03,'soft',8)
    }
  })
}

export function antennas(){
  const zenith=new Worksite('Z1 dishes'),spare=new Worksite('Spare dish')
  const mount=(site:Worksite,id:number,at:XYZ,axis:Vector3,up:Vector3,R:number,heel:number)=>
    site.add(id,b=>b.face(at,axis,up,()=>dish(b,R,heel)))
  mount(zenith,558,[-4.445,4.967,1.006],Y,X,.9345,-.552)
  mount(zenith,558,[-4.768,5.101,-4.15],Y,X,.9345,-.56)
  mount(spare,173,[-3.355,-3.037,23.282],V([-1,0,0]),Y,.95,-.5)
  // One box on each boom, clear of the handrails on its flanks.
  zenith.add(558,b=>b.face([-4.452,3.02,1.02],V([0,0,1]),Y,()=>amplifier(b,.151)))
  const along=V([.273,2.13,-2.183]).normalize(),out=X.clone().addScaledVector(along,-along.x).normalize()
  zenith.add(558,b=>b.face([-4.888,2.423,-3.357],out,along,()=>amplifier(b,.181)))
  return [zenith,spare]
}
