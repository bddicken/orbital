// The three large plates of Nauka's deployed radiator. ISS040-E-099266 shows
// the smaller Russian panels of the same make: enamelled sheet, a riveted
// frame and the liquid lines standing out in relief on both faces.
import type {Finish} from '../interior/mesh'
import {Worksite,V,Y,aluminum,silver,steel,champagne,type Fixture,type XYZ} from './machine'

const both=[-1,1],enamel=0xe2e0d8
// Leaves the thin lines out of the occlusion bake, whose samples on the
// broad sheet are too far apart to follow them.
const relief='tape' as Finish
const width=1.996,height=2.996

function face(b:Fixture,tone:number,seed:number){
  // The origin is the middle of the plate and Z leaves this face.
  const w=width/2-.034,h=height/2-.034,nx=7,ny=9,z=.0205
  const sag=(x:number,y:number)=>z+.0022*Math.sin(x*3.1+seed)*Math.sin(y*2.7+seed*2)*(1-(x/w)**8)*(1-(y/h)**8)
  const at=(i:number,j:number):XYZ=>{const x=w*(2*i/nx-1),y=h*(2*j/ny-1);return [x,y,sag(x,y)]}
  b.loft(Array.from({length:ny+1},(_,j)=>[
    ...Array.from({length:nx+1},(_,i)=>at(i,j)),
    ...Array.from({length:nx+1},(_,i):XYZ=>{const p=at(nx-i,j);return [p[0],p[1],.004]}),
  ]),tone,'paint')
  // Raised frame, cut from angle with mitred corners.
  const ring=(inset:number,z:number):XYZ[]=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>[s*(width/2-inset),t*(height/2-inset),z])
  b.strip(ring(0,0),ring(0,.0275),0xcfcdc5,'paint')
  b.strip(ring(0,.0275),ring(.003,.0305),0xe6e4dd,'paint')
  b.strip(ring(.003,.0305),ring(.047,.0305),0xd9d7cf,'paint')
  b.strip(ring(.047,.0305),ring(.05,.0175),0xc8c6bd,'paint')
  // Two loops of tube run the length of the plate and turn at each end.
  for(const s of both){
    const path:XYZ[]=[],lanes=5,gap=.178,x0=s*.085
    for(let i=0;i<lanes;i++){
      const x=x0+s*gap*i,up=i%2===0
      path.push([x,up?-h+.09:h-.09,z],[x,up?h-.09:-h+.09,z])
    }
    b.tube(path,.0088,tone,.07,relief,5)
    b.detail(()=>{
      for(const y of [-.96,0,.96])for(let i=0;i<lanes;i++){
        const x=x0+s*gap*i
        b.box([x,y,z+.0052],[.05,.019,.0105],0xaaa9a3,relief)
        for(const k of both)b.stud([x+k*.0185,y,z+.0112],.0042,.002,steel)
      }
    })
  }
  b.detail(()=>{
    const m=15,n=22
    for(const s of both){
      for(let i=0;i<=m;i++)b.stud([(width-.05)*(i/m-.5),s*(height/2-.025),.0312],.0062,.0032,silver)
      for(let i=1;i<n;i++)b.stud([s*(width/2-.025),(height-.05)*(i/n-.5),.0312],.0062,.0032,silver)
      // Corner gussets carry the hoisting eyes.
      for(const t of both){
        b.panel([s*(width/2-.075),t*(height/2-.075),.0325],[.13,.13,.005],aluminum,.03,.001,'metal')
        for(const [u,v] of [[-.04,-.04],[.04,-.04],[-.04,.04],[.04,.04]])b.bolt(s*(width/2-.075)+u,t*(height/2-.075)+v,.035,.0062)
      }
    }
  })
}

export function nauka(){
  const site=new Worksite('Nauka radiator')
  const normal=V([1.145,0,1.635]).normalize()
  const plates:XYZ[]=[[-16.149,-9.571,-3.195],[-18.075,-9.571,-1.848],[-19.998,-9.571,-.499]]
  site.add(251,b=>{
    for(const [i,p] of plates.entries()){
      for(const s of both)b.face(p,normal.clone().multiplyScalar(s),Y,()=>face(b,i===1?0xdcdad1:enamel,i*2.1+s))
      // Feed lines cross the hinge gap to the next plate, near both ends.
      if(i<2)b.face(p,normal,Y,()=>{
        // Local X points along the wing, away from or toward the module.
        const dir=V(plates[i+1]).sub(V(p)).dot(Y.clone().cross(normal))>0?1:-1
        for(const y of both)for(const k of both){
          const x=dir*(width/2-.01),v=y*1.24+k*.05
          b.tube([[x-dir*.06,v,.02],[x-dir*.06,v,.06],[x+dir*.17,v,.115],[x+dir*.4,v,.06],[x+dir*.4,v,.02]],.0145,k>0?0xcac6ba:champagne,.05,'soft',8)
          b.detail(()=>{for(const e of [-.06,.4]){
            b.turn([x+dir*e,v,.03],[[.026,-.01],[.026,.012],[.021,.016],[.021,.026],[.016,.028]],0x7f8587,14,'machined')
          }})
        }
      })
    }
  })
  return [site]
}
