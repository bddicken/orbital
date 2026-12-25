import {BufferGeometry,Color,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {Build,Random,Y} from '../mesh'

const unit=new Matrix4()
export type Vertex=(point:Vector3,u:number,v:number)=>void

// Parametric petal, fruit or leaf. The UV coordinates survive GLB
// batching so the renderer can follow each blade's own midrib.
export function membrane(b:Build,n:number,k:number,sample:Vertex,tone:(u:number,v:number)=>Color,
  material:'leaf'|'fruit'|'paint',closed=false){
  const pos:number[]=[],uv:number[]=[],colors:number[]=[],index:number[]=[]
  const p=new Vector3()
  for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/k
    sample(p,u,v)
    pos.push(p.x,p.y,p.z)
    uv.push(u,v)
    const {r,g,b:blue}=tone(u,v)
    colors.push(r,g,blue)
    if(i<n&&j<k){
      const start=j*(n+1)+i
      index.push(start,start+1,start+n+2,start,start+n+2,start+n+1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  if(closed){
    const normals=g.getAttribute('normal')
    for(let j=0;j<=k;j++){
      const start=j*(n+1)
      p.fromBufferAttribute(normals,start).add(new Vector3().fromBufferAttribute(normals,start+n)).normalize()
      normals.setXYZ(start,p.x,p.y,p.z)
      normals.setXYZ(start+n,p.x,p.y,p.z)
    }
  }
  b.piece(g,unit,0xffffff,material)
  g.dispose()
}

// Measurements in millimetres. A petiole forks from a real stem node.
// The convex sections on either side of the central vein tip down again
// at the margin. Different torsion along the blade keeps the two halves
// from sharing a flat normal when seen against the lamps.
export class Blade{
  readonly neck:Vector3
  readonly point:Vertex
  constructor(readonly root:Vector3,readonly length:number,yaw:number,inclination:number,
    readonly seed:number,r:Random){
    const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw))
    const across=new Vector3(-forward.z,0,forward.x)
    const dir=forward.clone().multiplyScalar(Math.cos(inclination)).addScaledVector(Y,Math.sin(inclination))
    const up=dir.clone().cross(across).negate().normalize()
    const twist=r.range(-.84,.84),lateral=r.range(-.119,.119)
    const sag=r.range(-.51,-.09),bank=r.range(-1.04,1.04)
    const breadth=r.range(.239,.331),stalk=r.range(.13,.241)
    this.neck=root.clone().addScaledVector(dir,stalk*length).addScaledVector(Y,2.33)
    this.point=(p,u,t)=>{
      const side=2*u-1
      const wave=Math.sin(15*t+seed+side*.62)+.37*Math.sin(38*t+side*3+seed)
      const outline=.008+Math.max(0,Math.sin(Math.PI*t**.769))**.84
      const width=breadth*outline*(1+.03*wave+.034*side*Math.cos(seed))
      const x=side*width
      const bend=bank+twist*(t-.41)
      const swell=.052*Math.sin(Math.abs(side)*3.476)-.144*side*side
      const ribs=.026*Math.sin(t*37-7*Math.abs(side)+.6*side)+.0068*wave
      const vault=(swell+ribs*Math.abs(side)**.67)*outline
      const fold=.047*Math.sin(5.6*t)+sag*t**2+.022*Math.sin(t*9.9+seed)*t
      const sideway=x*Math.cos(bend)-vault*Math.sin(bend)+lateral*t*t
      const rise=vault*Math.cos(bend)+x*Math.sin(bend)+fold
      p.copy(this.neck).addScaledVector(dir,t*length).addScaledVector(across,sideway*length)
        .addScaledVector(up,rise*length)
    }
  }
  get rows(){return this.length>68?14:10}
  // Use the same tessellation for the packing test and exported surface.
  hull(){
    const pos:number[]=[],index:number[]=[],p=new Vector3()
    for(let j=0;j<=this.rows;j++)for(let i=0;i<=8;i++){
      this.point(p,i/8,j/this.rows)
      pos.push(p.x,p.y,p.z)
      if(i<8&&j<this.rows){
        const a=j*9+i
        index.push(a,a+1,a+10,a,a+10,a+9)
      }
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setIndex(index)
    g.computeBoundingBox()
    return g
  }
  mesh(b:Build,young:boolean,chlorotic:boolean){
    const s=this.seed
    const rich=new Color(young?0x709a38:0x255223)
    const light=new Color(young?0xa3bd4b:0x497330)
    const faded=new Color(0xccbf45),mixed=new Color()
    const dark=.76+.21*Math.cos(s+1.1)+.069*Math.cos(s*2.4)
    membrane(b,8,this.rows,this.point,(u,v)=>{
      const margin=Math.abs(2*u-1)
      const age=.26+.124*Math.cos(s)+.116*Math.sin(18*v+u*2)+.282*margin*margin
      mixed.copy(rich).lerp(light,Math.max(0,age))
      if(chlorotic)mixed.lerp(faded,.46+.33*Math.sin(s+5.4*u-7.7*v)+.18*margin)
      return mixed.multiplyScalar(dark*(.87+.14*Math.sin(11.2*u+v*13+s)+.119*Math.cos(u*6.2-4.3*v+s)))
    },'leaf')
    const handle=this.root.clone().lerp(this.neck,.53)
    handle.y+=1.57
    b.cable([this.root.toArray(),handle.toArray(),this.neck.toArray()],Math.min(1.38,.0136*this.length),0x618236,'paint',4,5)
  }
}
