import {BufferAttribute,BufferGeometry,Color,Vector3,CubicBezierCurve3,TubeGeometry} from 'three'

// Retaining wire, insulating collar and keeper on the Node 2/3 debris
// shields. Model one assembly in mm. +Z is outward, +X joins the seats.
// See the detailed side views on STS-120 and STS-127.
export function retainer(wire:boolean,fine:boolean){
  const pos:number[]=[],nrm:number[]=[],rgb:number[]=[],idx:number[]=[]
  const shade=new Color(),steel=0xaaa9a4,silver=0xd3d1c8,nickel=0xc5bda9
  const dark=0x5a5955,black=0x302e2b
  const steps=fine?32:14
  let ox=0,oy=0
  function surface(r:number,z:number,s:number,h:number,tint:number,sides=steps,ceramic=false){
    shade.setHex(tint)
    const arc=2*Math.PI/sides
    const l=Math.hypot(s-r,h-z)
    function vertex(radius:number,height:number,a:number,normal:number){
      pos.push(ox+radius*Math.cos(a),oy+radius*Math.sin(a),height)
      nrm.push((h-z)*Math.cos(normal)/l,(h-z)*Math.sin(normal)/l,(r-s)/l)
      rgb.push(shade.r,shade.g,shade.b,ceramic?1:0)
    }
    for(let i=0;i<sides;i++){
      const k=pos.length/3
      const a=arc*i,b=arc*(i+1),mid=arc*(i+.5)
      vertex(r,z,a,sides===6?mid:a)
      vertex(r,z,b,sides===6?mid:b)
      vertex(s,h,a,sides===6?mid:a)
      idx.push(k,k+1,k+2)
      if(!s)continue
      vertex(s,h,b,sides===6?mid:b)
      idx.push(k+2,k+1,k+3)
    }
  }
  function head(r:number,z:number){
    const hh=z+r*.45
    if(fine)surface(r,z,r,hh-1,nickel,6)
    surface(r,fine?hh-1:z,.897*r,hh,silver,6)
    surface(.897*r,hh,.409*r,hh,0xd9d6d0,6)
    surface(.409*r,hh,.35*r,z+.4,dark,6)
    surface(.35*r,z+.4,0,z+.4,black,6)
  }
  surface(35,-2.6,35,.52,dark)
  if(wire){
    surface(35,.52,34.3,2.9,0xcac9c3,steps,true)
    surface(34.3,2.9,32.8,4.3,0xe7e5de,steps,true)
    if(fine){
      surface(32.8,4.3,30.8,5,0xf5f3ee,steps,true)
      surface(30.8,5,21.5,5.2,0xf0efec,steps,true)
      surface(21.5,5.2,19.3,4.1,0xdad9d6,steps,true)
      surface(19.3,4.1,18.7,1.35,0x959696,steps,true)
    }else surface(32.8,4.3,18.7,1.35,0xf1efeb,steps,true)
    surface(18.7,1.35,15,1.9,dark)
    surface(15,1.9,14.4,5.2,steel)
    surface(14.4,5.2,11,6.9,silver)
    surface(11,6.9,9.6,7.7,dark)
    surface(9.6,7.7,9,13.3,nickel)
    surface(9,13.3,6,13.3,silver)
    head(8.7,13.25)
    ox=105
    const n=fine?20:10
    surface(13.4,-1.5,13.4,1.2,dark,n)
    surface(13.4,1.2,12.2,2.5,silver,n)
    surface(12.2,2.5,6.8,2.5,nickel,n)
    surface(6.8,2.5,6.8,7.2,steel,n)
    surface(6.8,7.2,4.1,8.9,nickel,n)
    head(5.6,8.6)

    // Give the lanyard a small transverse bow above the panel and
    // tangent returns into both pins. No end floats above its crimp.
    const path=new CubicBezierCurve3(new Vector3(6,0,10),new Vector3(42,42,27),
      new Vector3(92,27,35),new Vector3(102,0,5))
    function cable(a:number,b:number,r:number,n:number,steps:number,tint:number){
      const axis=(t:number)=>path.getPoint(t)
      const v=axis(a),w=axis(b)
      const sub=new CubicBezierCurve3(v,axis(a).addScaledVector(path.getTangent(a),path.getLength()*(b-a)/3),
        axis(b).addScaledVector(path.getTangent(b),-path.getLength()*(b-a)/3),w)
      const tube=new TubeGeometry(a===0&&b===1?path:sub,steps,r,n,false)
      const {position,normal}=tube.attributes,base=pos.length/3
      shade.setHex(tint)
      for(let i=0;i<position.count;i++){
        pos.push(position.getX(i),position.getY(i),position.getZ(i))
        nrm.push(normal.getX(i),normal.getY(i),normal.getZ(i))
        rgb.push(shade.r,shade.g,shade.b,0)
      }
      for(const i of tube.index!.array)idx.push(base+i)
    }
    cable(0,1,1.11,fine?8:5,fine?23:11,0xbebcb6)
    if(fine){
      cable(.011,.104,1.97,10,4,nickel)
      cable(.897,.98,1.89,10,4,silver)
    }
  }else{
    surface(35,.52,33,2.28,steel)
    surface(33,2.28,16.2,2.47,0xcdcbc5)
    surface(16.2,2.47,14,3.97,dark)
    surface(14,3.97,12.5,5.23,nickel)
    surface(12.5,5.23,8.2,5.23,silver)
    head(10.4,5.15)
    if(fine)for(let i=0;i<4;i++){
      ox=Math.cos(i*Math.PI*.5+.43)*25.5;oy=Math.sin(i*Math.PI*.5+.43)*25.5
      surface(3.2,2,2.45,3.28,steel,10)
      surface(2.45,3.28,1.41,3.5,silver,10)
      surface(1.41,3.5,0,2.5,dark,6)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3))
  g.setAttribute('normal',new BufferAttribute(new Float32Array(nrm),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),4))
  g.setIndex(idx)
  return g.scale(.001,.001,.001)
}
