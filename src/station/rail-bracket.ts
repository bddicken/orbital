import {
  BufferAttribute,BufferGeometry,Color,ExtrudeGeometry,Path,Shape,Vector3,
} from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

// At each end +X points into the grip and +Z points away from the hull.
// All dimensions below are in mm, centred on the shoe. The two families
// have different bearing heights and the truss angles are handed.
export type Bracket='eye'|'left'|'right'
const gold=0xd19a41,edge=0xe5b969,amber=0xb37b31,bronze=0x866331
const steel=0x9f9f98,nickel=0xd0cec3,seal=0x49433d

function outline(path:Path,x:number,y:number,w:number,h:number,b:number){
  const u=w/2,v=h/2
  path.moveTo(x-u+b,y-v)
  path.lineTo(x+u-b,y-v)
  path.lineTo(x+u,y-v+b)
  path.lineTo(x+u,y+v-b)
  path.lineTo(x+u-b,y+v)
  path.lineTo(x-u+b,y+v)
  path.lineTo(x-u,y+v-b)
  path.lineTo(x-u,y-v+b)
  path.closePath()
}

// One indexed drawing for each type of bracket, shared between banks.
function bracket(form:Bracket){
  const xyz:number[]=[],normals:number[]=[],rgb:number[]=[]
  const color=new Color(),p=new Vector3(),axis=new Vector3()
  function add(g:BufferGeometry,hex:number,lug:boolean){
    const {position,normal}=g.attributes
    color.setHex(hex)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      axis.fromBufferAttribute(normal,i)
      let shade=.942+.058*axis.z
      if(lug){
        const x=p.x+65,z=p.z+36,r=Math.hypot(x,z)
        // Smooth only the bore and the outer arch. Keep the chamfer
        // distinct from the flat faces on either side of the eye.
        const inner=r<16
        if(inner||r>19&&z>=-.01){
          const sign=inner?-1:1
          const k=sign*Math.hypot(axis.x,axis.z)/r
          axis.set(x*k,axis.y,z*k)
          if(inner)shade*=.62+.38*Math.abs(axis.y)
        }
      }
      xyz.push(p.x,p.y,p.z)
      normals.push(axis.x,axis.y,axis.z)
      rgb.push(shade*color.r,shade*color.g,shade*color.b)
    }
  }
  function plate(shape:Shape,center:number,t:number,tint:number,b:number,vertical=false){
    const g=new ExtrudeGeometry(shape,{
      depth:t-2*b,steps:1,curveSegments:14,bevelSegments:1,bevelThickness:b,bevelSize:b,
    })
    g.translate(0,0,(vertical?-center:center)-t/2+b)
    if(vertical)g.rotateX(Math.PI*.5)
    add(g,tint,vertical&&form==='eye')
  }
  function pad(x:number,y:number,z:number,w:number,h:number,t:number,tint:number,b=.6){
    const shape=new Shape()
    outline(shape,x,y,w-2*b,h-2*b,Math.min(2.4,b*2))
    plate(shape,z,t,tint,b)
  }
  // Turned washer and pin. The return wall of the Allen socket is
  // visible in grazing light rather than just a painted black mark.
  function bolt(x:number,y:number,z:number,scale:number){
    const strip=(r:number,a:number,s:number,h:number,tint:number,n=16)=>{
      color.setHex(tint)
      function v(k:number,u:number,b:number){
        const theta=k*Math.PI*2/n
        const c=Math.cos(theta),d=Math.sin(theta)
        const nx=n===6?Math.cos(angle):c,ny=n===6?Math.sin(angle):d
        const l=Math.hypot(a-h,r-s)
        xyz.push(x+u*c*scale,y+u*d*scale,z+b*scale)
        normals.push(nx*(h-a)/l,ny*(h-a)/l,(r-s)/l)
        rgb.push(color.r,color.g,color.b)
      }
      let angle=0
      for(let j=0;j<n;j++){
        angle=(j+.5)*Math.PI*2/n
        v(j,r,a);v(j+1,r,a);v(j,s,h)
        if(s){v(j,s,h);v(j+1,r,a);v(j+1,s,h)}
      }
    }
    strip(6.8,-.16,6.2,1.1,seal)
    strip(6.2,1.1,5.8,1.5,steel)
    strip(5.8,1.5,3.9,1.5,nickel)
    strip(4.7,1.5,4,3.3,nickel,6)
    strip(4,3.3,2.25,3.3,0xe4dfcc,6)
    strip(2.25,3.3,2,2,0x746d5c,6)
    strip(2,2,0,2,0x292622,6)
  }
  const loop=form==='eye'
  pad(0,0,.8,29.6,42.4,24.4,gold,1.3)
  pad(0,0,-11.55,28.8,40,1.4,bronze,.28)
  pad(0,0,loop?-17.8:-20.9,29.4,39.1,loop?12.6:18.8,amber,1)
  pad(0,0,13.04,23.8,34.8,.78,edge,.18)
  bolt(0,0,13.41,.91)
  if(loop){
    // The outward lug wraps around a 26 mm through hole. Its flat
    // underside lands flush with the post and the carrier underneath.
    const tab=new Shape(),hole=new Path()
    tab.moveTo(-86,-59)
    tab.lineTo(-86,-36)
    tab.absarc(-65,-36,21,Math.PI,0,true)
    tab.lineTo(-44,-59)
    tab.closePath()
    hole.absarc(-65,-36,13.9,0,Math.PI*2)
    tab.holes.push(hole)
    plate(tab,0,13,gold,.87,true)
    pad(-29.5,0,-40.2,41.8,28.6,39.6,gold,1.4)
    pad(-36,0,-58.3,76,32,3.3,seal,.5)
    pad(-36,0,-56,75.2,32,2.4,steel,.51)
    pad(-25,0,-22,31,26,5.6,edge,.98)
    bolt(-35.8,0,-19.4,1.42)
    bolt(-35.8,0,-15.25,.84)
  }else{
    // The lightening slot is open all the way through the web.
    const side=new Shape(),slot=new Path()
    side.moveTo(-53.35,-138.7)
    side.lineTo(-53.35,-36.1)
    side.lineTo(-48,-30)
    side.lineTo(-4,-30)
    side.lineTo(-4,-138.7)
    side.closePath()
    outline(slot,-32,-60.5,31,48,3)
    side.holes.push(slot)
    plate(side,16.9,8.4,gold,.79,true)
    pad(-7.6,3.5,-84.3,8.3,33.7,111,amber,.81)
    pad(-9.5,0,-29.6,22,38,4,edge,.8)
    pad(-29,16.9,-135.8,50.3,10.5,7.5,bronze,.96)
    pad(-7.6,3.5,-136,10.3,33.3,7.4,bronze,.68)
    bolt(-26.4,16.9,-30,.54)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3))
  g.setAttribute('normal',new BufferAttribute(new Float32Array(normals),3))
  g.setAttribute('color',new BufferAttribute(new Float32Array(rgb),3))
  const indexed=mergeVertices(g)
  if(form==='left'){
    indexed.scale(1,-1,1)
    const a=indexed.index!.array
    for(let i=0;i<a.length;i+=3){
      const t=a[i]
      a[i]=a[i+1]
      a[i+1]=t
    }
  }
  return indexed.scale(.001,.001,.001)
}

export function brackets(){
  return {eye:bracket('eye'),left:bracket('left'),right:bracket('right')}
}
