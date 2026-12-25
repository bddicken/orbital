import {Color,IcosahedronGeometry,Matrix4,Vector3} from 'three'
import {Build,TAU,Y,Z,type XYZ} from '../mesh'
import {membrane} from './leaf-blade'

const seed=new IcosahedronGeometry(1,0)
const white=new Color(0xfcf9eb),pollen=new Color(0xbcb360),mixed=new Color()

// Six pale petals, six anthers, a central column and green calyx.
export function bloom(b:Build,at:Vector3,direction:Vector3,phase:number,open:boolean){
  b.face(at.toArray(),direction,Math.abs(direction.y)<.87?Y:Z,()=>{
    function oval(p:XYZ,s:XYZ,c:number){
      b.piece(seed,new Matrix4().makeScale(...s).setPosition(...p),c)
    }
    oval([0,0,-.6],[3.8,3.8,2.9],0x6f882c)
    if(!open){
      oval([0,0,2.5],[3,3.2,4.1],0xdddcbc)
      for(let j=0;j<5;j++){
        const a=j*TAU/5
        oval([2.3*Math.sin(a),2.3*Math.cos(a),1.26],[1.51,1.41,3.12],0x617b2b)
      }
      return
    }
    for(let j=0;j<6;j++){
      const a=j*TAU/6+phase
      const span=9.88+1.09*Math.sin(phase+j)
      b.at([0,0,.13],()=>{
        membrane(b,5,7,(p,u,v)=>{
          const side=u*2-1
          const width=4.11*(.074+Math.max(Math.sin(v*Math.PI),0)**.64)
          return p.set(1.4+span*v,width*side+.46*v,
            2.28*Math.sin(v*2.78)+.74*Math.cos(a)*v+v*side*side+.42*v*Math.sin(u*13+a))
        },(u,v)=>mixed.copy(pollen).lerp(white,Math.min(1,v*2.563+.091*Math.sin(8*u))),'paint')
        b.rod([.78,0,.79],[2.01,0,3.93],.287,0xebebce,'paint',5)
        for(const s of [-1,1]){
          oval([2.12,.269*s,4.17],[.58,.37,1.49],0x514e68)
          oval([2.42,.472*s,4.64],[.26,.19,.88],0xaba177)
        }
      },[0,0,a])
    }
    b.rod([0,0,.27],[0,0,6.178],.56,0xacc36e,'paint',7)
    oval([0,0,6.2],[.937,.86,.662],0xd7d88e)
  })
}
