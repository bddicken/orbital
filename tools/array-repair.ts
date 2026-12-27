import {Ray,Vector3} from 'three'
import {Build,type XYZ} from './interior/mesh'

// P6, 4B, rear face of the right blanket. In the unrotated station
// this wing deploys along -X and the active surface faces +Z. See the
// STS-120 EVA 4 checklist in Operating an Outpost, fig. 19, and the
// tensioned blanket during the fly-around in S120-E-008602.
interface Sheet {
  points:number[]
  normals:number[]
  uv:number[]
  faces:number[]
}

// Sample the stiffeners and the ends of the two damaged hinge lines.
export const repairColumns=[.028,.032,.045,.2192,.4064,.5,.5936,.646,.682,.731,.7808,
  .808,.85,.892,.93,.955,.968,.972]

function partHinges({points,normals,uv,faces}:Sheet){
  const count=uv.length/2,upper=new Map<number,number>()
  for(let i=0;i<count;i++){
    const fold=uv[2*i]*84,v=uv[2*i+1]
    const distance=Math.abs(fold-36.5)
    if(distance>=4.5||v<.5936)continue
    // Some of the sheet still stands proud of the regular accordion.
    // The repair draws the edges together. Only a narrow slit remains.
    const weight=Math.min(1,(v-.5936)*4.5)*(1-distance/4.5)
    points[3*i+2]+=weight*(.014*Math.sin(v*33+fold*1.43)-.013)
    const big=fold===36
    if(!big&&fold!==38)continue
    const start=big?.646:.808,end=.972
    if(v<=start||v>=end)continue
    const t=(v-start)/(end-start),open=Math.sin(t*Math.PI)
    const gap=open*(big?.013:.007),lift=open*(big?.019:.008)
    // Split the shared edge. The detached half has lost some of its
    // silver hinge strip, exposing the darker insulation underneath.
    upper.set(i,uv.length/2)
    points.push(points[3*i]-gap*.5,points[3*i+1],points[3*i+2]-lift)
    points[3*i]+=gap*.5
    points[3*i+2]+=.32*lift
    normals.push(normals[3*i],normals[3*i+1],normals[3*i+2])
    uv.push((fold+open*.049)/84,v)
  }
  for(let i=0;i<faces.length;i+=3){
    const span=(uv[2*faces[i]]+uv[2*faces[i+1]]+uv[2*faces[i+2]])/3
    for(let k=i;k<i+3;k++){
      const index=faces[k],other=upper.get(index)
      if(other!==undefined&&span>uv[2*index])faces[k]=other
    }
  }
}

export function stabilize(sheet:Sheet){
  partHinges(sheet)
  const b=new Build()
  const {points,uv}=sheet
  const corners=Array.from({length:uv.length/2},(_,i)=>new Vector3().fromArray(points,i*3))
  const surface=sheet.faces.map(i=>corners[i])
  const ray=new Ray(),hit=new Vector3()
  ray.direction.set(0,0,1)
  const wire=0xece8dc,tape=0xe3dfcf,metal=0xbcc1c0
  // The active panel centres are 1.5 to 82.5. A launch hole alternates
  // with a solid pad. Match the offset on both faces in launch-pins.glsl.
  const offset=.1375/.456
  function pin(panel:number,column:number,end:number){
    const v=.032+column*(.936/5)
    const start=uv.findIndex((u,i)=>!(i%2)&&Math.abs(u*84-panel)<1e-6&&Math.abs(uv[i+1]-v)<1e-6)
    if(start<0)throw Error('Missing launch pin seat at panel '+panel)
    const index=start/2
    const a=corners[index].clone()
    const d=corners[index+repairColumns.length].clone().sub(a)
    const p=a.addScaledVector(d,.5-end*offset)
    // A 4 × 3/4 inch aluminium strip turned sideways behind the hole.
    // Both wire ends project through the reinforced opening.
    b.at(p.toArray(),()=>{
      // The end plates straddle the curled edge of the blanket. Seat
      // each cross-section on the triangles there. The binding and
      // aluminium form one shell so their back faces never poke through.
      function seat(x:number,y:number){
        ray.origin.copy(b.point([x,y,-.1]))
        for(let i=0;i<surface.length;i+=3){
          if(ray.intersectTriangle(surface[i],surface[i+1],surface[i+2],false,hit))return hit.z-p.z+.0025
        }
        throw Error('Repair plate misses blanket')
      }
      let last:XYZ[]|undefined
      const stops=[-.0508,-.048,-.035,-.029,-.019,-.017,.017,.019,.029,.035,.048,.0508]
      for(const y of stops){
        const end=Math.abs(y),wrapped=end<.018
        const w=wrapped?.0105:end>.049?.0068:.0095,h=wrapped?.005:.0032
        const l=seat(-w,y),r=seat(w,y)
        const ring:XYZ[]=[[-w,y,l],[-w,y,l+h],[w,y,r+h],[w,y,r]]
        if(!last)b.quad(ring[3],ring[2],ring[1],ring[0],metal,'metal')
        else{
          const mid=Math.abs((y+last[0][1])/2)
          const color=mid<.019?tape:mid>.029&&mid<.035?0xc9c3b2:metal
          b.strip(last,ring,color,'metal')
        }
        last=ring
      }
      b.quad(last![0],last![1],last![2],last![3],metal,'metal')
      for(const y of [-.006,.006])b.disc([0,y,seat(0,y)+.0055],.0035,.003,0x919393,'metal',8)
      b.disc([0,0,-.0015],.0062,.012,tape,'metal',8)
    },[0,0,end*.12*Math.cos(column*7+.81)])
    return p
  }

  // The crew left the fourth stiffener clear. Five paired wires bridge
  // the two tears, with the shorter spans set one panel in at each end.
  for(const column of [0,1,3,4,5]){
    const short=column===1||column===4
    const left=pin(short?35:34,column,-1),right=pin(short?38:39,column,1)
    const length=left.distanceTo(right)
    const centre=(t:number)=>{
      const p=left.clone().lerp(right,t)
      const turn=Math.min(1,Math.min(t,1-t)*length/.11)
      const bow=Math.sin(t*Math.PI)
      p.y+=bow*(.005*Math.cos(column*9+t*13)+.004*Math.sin(t*19))
      p.z-=.012+.024*turn+bow*((column>=3?.027:.011)+.004*Math.sin(16*t+column))
      return p
    }
    // Wire exits the hole almost normally before bending round into
    // the long run. White tape binds the pair at the central loop.
    for(const side of [-1,1]){
      const path:XYZ[]=[]
      const point=(t:number)=>{
        const p=centre(t),turn=Math.PI*(t*5+.2*column)
        p.y+=side*.00275*Math.cos(turn)
        p.z+=side*.00275*Math.sin(turn)
        return p.toArray()
      }
      for(let i=0;i<=16;i++)path.push(point(i/16))
      const ends=[left,right].map(p=>[p.x,p.y+side*.0026,p.z-.004] as XYZ)
      for(let k=0;k<2;k++){
        const q=path[k===0?0:16]
        b.rod(ends[k],q,.00255,wire,'metal',6)
      }
      b.cable(path,.0022,side<0?wire:0xf6f2e8,'metal',40,6)
    }
    const p=centre(.5)
    const bridge=(a:number,c:number,r:number,color:number)=>
      b.rod(centre(.5+a/length).toArray(),centre(.5+c/length).toArray(),r,color,'metal',9)
    bridge(-.036,.036,.0061,tape)
    bridge(-.013,.014,.0066,wire)
    const angle=column*1.91
    const loop=(x:number,d:number):XYZ=>[p.x+x,p.y+d*Math.cos(angle),p.z-d*(.73+.2*Math.sin(angle))]
    b.cable([loop(-.021,0),loop(-.024,.033),loop(-.009,.049),loop(.013,.047),loop(.018,.027),loop(.005,0)],
      .0025,wire,'metal',15,6)
  }
  return b.batch('metal')
}
