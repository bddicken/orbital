import {BufferGeometry,Float32BufferAttribute,Matrix4,ShapeUtils,Vector2} from 'three'
import {Build,V,type XYZ} from '../mesh'
import {spot} from './lettering'

// Block stencils on the dark pressure liner (ISS050-E-037906). Each
// outline is 20 by 32, followed by the counters cut out of its face.
const top=[7,6,13,6,13,13,7,13],bottom=[7,19,13,19,13,26,7,26]
const letters:Record<string,number[][]>={
  B:[[0,0,16,0,20,4,20,12,17,16,20,19,20,28,16,32,0,32],top,bottom],
  W:[[0,0,6,0,7,18,9,7,13,7,15,18,16,0,22,0,19,32,13,32,11,21,9,32,3,32]],
  1:[[3,6,10,0,15,0,15,26,19,26,19,32,3,32,3,26,8,26,8,9,3,13]],
  2:[[0,4,4,0,16,0,20,4,20,14,7,24,7,26,20,26,20,32,0,32,0,21,13,11,13,6,7,6,7,11,0,11]],
  3:[[0,4,4,0,16,0,20,4,20,13,17,16,20,19,20,28,16,32,4,32,0,28,0,22,7,22,7,26,13,26,13,19,7,19,7,13,13,13,13,6,7,6,7,10,0,10]],
  4:[[10,0,18,0,18,19,21,19,21,25,18,25,18,32,11,32,11,25,0,25,0,19],[6,19,11,9,11,19]],
  5:[[0,0,20,0,20,6,7,6,7,12,16,12,20,16,20,28,16,32,4,32,0,28,0,23,7,23,7,26,13,26,13,18,0,18]],
  6:[[0,4,4,0,16,0,20,4,20,9,13,9,13,6,7,6,7,13,16,13,20,17,20,28,16,32,4,32,0,28],bottom],
  7:[[0,0,20,0,20,6,10,32,3,32,13,6,0,6]],
  8:[[0,4,4,0,16,0,20,4,20,13,17,16,20,19,20,28,16,32,4,32,0,28,0,19,3,16,0,13],top,bottom],
}

// Cut the ink at every change of slope, in the row and column
// coordinates of Build.lining. Interpolate on its actual triangles.
function clip(poly:Vector2[],side:(q:Vector2)=>number){
  const next:Vector2[]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],c=poly[(i+1)%poly.length],s=side(a),t=side(c)
    if(s>=0)next.push(a)
    if(s*t<0)next.push(a.clone().lerp(c,s/(s-t)))
  }
  return next
}

export function wallCode(b:Build,rows:XYZ[][],text:string){
  const positions:number[]=[]
  for(const [k,letter] of [...text].entries()){
    const [outline,...holes]=letters[letter].map(path=>Array.from({length:path.length/2},(_,i)=>
      new Vector2(7+(53-k*28-path[2*i])*.053,38+(path[2*i+1]-16)*.084)))
    const points=[outline,...holes].flat()
    for(const ids of ShapeUtils.triangulateShape(outline,holes)){
      const tri=ids.map(i=>points[i])
      const lo=new Vector2(Infinity,Infinity),hi=lo.clone().negate()
      for(const p of tri){lo.min(p);hi.max(p)}
      for(let j=Math.floor(lo.y);j<hi.y;j++)for(let i=Math.floor(lo.x);i<hi.x;i++){
        const box=clip(clip(clip(clip(tri,p=>p.x-i),p=>i+1-p.x),p=>p.y-j),p=>j+1-p.y)
        if(box.length<3)continue
        const a=V(rows[j][i]),c=V(rows[j+1][i+1])
        for(const upper of [false,true]){
          const other=V(upper?rows[j+1][i]:rows[j][i+1])
          const poly=clip(box,p=>(p.y-j-p.x+i)*(upper?1:-1))
          const vertices=poly.map(({x,y})=>{
            const u=x-i,v=y-j
            const p=a.clone().multiplyScalar(1-Math.max(u,v)).addScaledVector(c,Math.min(u,v)).addScaledVector(other,Math.abs(u-v))
            const inset=1-.001/Math.hypot(p.x,p.y)
            return [inset*p.x,inset*p.y,p.z]
          })
          for(let t=2;t<poly.length;t++){
            const cross=poly[t-1].clone().sub(poly[0]).cross(poly[t].clone().sub(poly[0]))
            if(Math.abs(cross)<1e-6)continue
            positions.push(...vertices[0],...vertices[cross>0?t-1:t],...vertices[cross>0?t:t-1])
          }
        }
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(positions.length/3*2).fill(.5),2))
  g.computeVertexNormals()
  b.piece(g,new Matrix4(),0x08090c,'print',spot())
  g.dispose()
}
