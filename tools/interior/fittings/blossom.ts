import {BufferGeometry,Color,Float32BufferAttribute,IcosahedronGeometry,Matrix4} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'

const unit=new Matrix4()
const capsule=new IcosahedronGeometry(1,1)
const fleck=new IcosahedronGeometry(1,0)

// Dimensions are in millimetres until the final transform. The main
// blossom is also visible under a 12 mm field of view on the monitor.
function seed(b:Build,p:XYZ,scale:XYZ,c:number,fine=false){
  b.piece(fine?capsule:fleck,new Matrix4().makeScale(...scale).setPosition(...p),c)
}

function petal(b:Build,phase:number,hero:boolean){
  const pos:number[]=[],indices:number[]=[],tint:number[]=[]
  const n=hero?17:8,k=hero?12:5
  const root=new Color(0xc5ad41),tip=new Color(0xf4f4f1),tone=new Color()
  for(let i=0;i<=n;i++){
    const a=Math.PI*i/n,t=(1-Math.cos(a))*.5
    const width=.021+.708*Math.sin(a)*(.388+.612*t)
    const length=1.914+.084*Math.sin(2*phase)
    for(let j=0;j<=k;j++){
      const v=2*j/k-1
      const x=.213+length*t+.035*v*t+.019*Math.sin(a+phase+v*3)
      const y=width*v+.067*Math.sin(a*2+phase)
      const z=.031+.391*Math.sin(t*2.62)+.39*t*t+.081*Math.cos(phase)*t+
        Math.sin(a)*(.146*v*v+.097*v*Math.sin(phase)+.022*Math.sin(v*10+t*2+phase))
      pos.push(x,y,z)
      tone.copy(root).lerp(tip,Math.min(1,.011+t*3.17))
      tone.multiplyScalar(.983-.126*Math.abs(v)+.029*Math.sin(v*10+t*3.7+phase)+.037*Math.sin(phase))
      tint.push(tone.r,tone.g,tone.b)
      if(i<n&&j<k){
        const start=i*(k+1)+j
        indices.push(start,start+k+1,start+k+2,start,start+k+2,start+1)
      }
    }
  }
  const surface=new BufferGeometry()
  surface.setAttribute('position',new Float32BufferAttribute(pos,3))
  surface.setAttribute('color',new Float32BufferAttribute(tint,3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  b.piece(surface,unit,0xffffff)
  surface.dispose()
}

function bloom(b:Build,a:number,hero:boolean){
  const r=new Random(2333+Math.round(1722*a))
  seed(b,[0,0,-.08],[.563,.527,.396],0x73803f,true)
  for(let i=0;i<4;i++){
    const phase=a+i*TAU/4
    b.at([0,0,0],()=>{
      b.at([.639,0,.086],()=>seed(b,[0,0,0],[.669,.271,.141],i%2?0x85604c:0x85514c,hero),[0,-.284,0])
      petal(b,phase,hero)
    },[0,0,i*TAU/4+r.range(-.074,.074)])
  }
  seed(b,[0,0,.417],[.196,.177,.549],0x999639,true)
  seed(b,[0,0,.964],[.149,.149,.088],0xe9e094,true)
  for(let i=0;i<6;i++){
    const h=i%3===2?.676:.88+.109*Math.sin(i+a)
    b.at([0,0,0],()=>{
      b.rod([.242,0,0],[.404,0,h],.079,0xcdc44e,'paint',hero?9:5)
      seed(b,[.408,0,h],[.108,.165,.121],0xd89125,hero)
      if(hero)for(let j=0;j<11;j++){
        const a=TAU*j/11,d=r.range(.057,.132)
        seed(b,[.408+.74*d*Math.sin(a),d*Math.cos(a),h+r.range(.042,.134)],
          [.029,.037,.033],r.pick([0xf3c75d,0xe5b446,0xffe891]))
      }
    },[0,0,i*TAU/6+.011*a])
  }
}
function bud(b:Build){
  seed(b,[0,0,0],[.547,.571,.766],0x758031,true)
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    seed(b,[.303,0,.267],[.217,.318,.598],i%2?0x83624b:0x72564e,true)
  },[0,0,i*TAU/4])
  seed(b,[0,0,.72],[.294,.304,.142],0xe9e2be,true)
}

export const joints:XYZ[]=[[0,-2.97,-.91],[0,-2.31,-.61]]

export function flower(b:Build,p:XYZ,a:number,open=true,hero=false){
  b.at(p,()=>{
    const size=hero?.001:.00089+.00015*Math.sin(a*3.1)
    b.local(new Matrix4().makeScale(size,size,size),()=>{
      b.at([0,0,0],()=>open?bloom(b,a,hero):bud(b),
        [hero?-.882:-.51-.39*Math.sin(a),hero?.286:a,hero?.393:a*.53])
      if(!hero)return
      // Two shorter side shoots at the edge of the focal plane.
      b.cable([joints[1],[-.992,-2.033,-1.11],[-2.094,-1.38,-.978],[-2.565,-.531,-.846]],
        .141,0x77934b,'paint',9)
      b.at([-2.565,-.531,-.846],()=>bud(b),[-1.102,-.49,.711])
      b.cable([joints[0],[.756,-2.44,-.764],[2.142,-2.161,-.341],[2.966,-1.016,.181]],
        .153,0x879345,'paint',7)
      b.at([2.966,-1.016,.181],()=>bloom(b,-.331,false),[-.928,.912,.128])
    })
  })
}
