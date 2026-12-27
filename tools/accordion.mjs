import {lidReach,tensionEdge} from '../src/station/mast-layout.ts'

// Shape the original blanket around the 82 cable retainers in IGOAL.
// Recover the actual pitch, skew and margin at both ends. The guides
// land on explicit vertices on every other fold (blanket-guides.ts).
const {abs,cos,sin,sign,PI}=Math
const middle=(p,d)=>(p.lo[d]+p.hi[d])*.5
const lerp=(a,b,t)=>a+(b-a)*t

export function accordion(sheet,pivot,tabs,lid,columns=[.028,.045,.219,.407,.5,.593,.781,.955,.972]){
  const side=sign(middle(sheet,1)),along=sign(pivot[0]),sunward=-sign(pivot[2])
  const supports=tabs.filter(p=>sign(middle(p,1))===side).sort((a,b)=>middle(a,0)-middle(b,0))
  if(supports.length!==82)throw Error('Expected one cable retainer per active panel')
  const {lo,hi}=sheet
  const first=supports[0],last=supports.at(-1)
  const pitch=(middle(last,0)-middle(first,0))/81
  const seat=p=>side>0?p.lo[1]:p.hi[1]
  const root=seat(first),tip=seat(last),width=hi[1]-lo[1]-abs(tip-root)
  if(abs(pitch-.385)>.001||abs(width-4.5)>.02)throw Error('Unexpected solar blanket dimensions')
  const points=[],normals=[],uv=[],faces=[]
  const seed=lo[1]*34+lo[0]*152+pivot[2]*.38
  // IGOAL extends the sheet all the way to the base. Reserve space
  // for the suspended distribution bar and its springs (ISS065-E-145092).
  // Scale the pitch and the retainers together, anchoring the last
  // fold at the lid. Meet the lower clamp across the entire canted edge.
  const reach=Math.hypot(...lid)*.001
  const c=lid[0]/(1000*reach),k=lid[1]/(1000*reach)
  const start=reach-lidReach+tensionEdge
  function vertex(x,y,z,s,v,dx=0,dy=0){
    const shift=(start-lo[0]*c-y*k)*(hi[0]-x)/(hi[0]-lo[0])
    x+=c*shift
    y+=k*shift
    points.push(pivot[0]+along*x,pivot[1]+y,pivot[2]+sunward*z)
    const len=Math.hypot(1,dx,dy)
    normals.push(-along*dx/len,-dy/len,sunward/len)
    uv.push(s/84,v)
    return uv.length/2-1
  }
  function face(a,b,c,order=1){
    if(along*sunward===order)faces.push(a,b,c)
    else faces.push(a,c,b)
  }
  const folds=[]
  for(let i=0;i<=84;i++){
    const x=i===0?lo[0]:i===84?hi[0]:middle(first,0)+(i-1.5)*pitch
    const y=lerp(root,tip,(i-1.5)/81)-(side>0?width:0)
    const wave=i===0||i===84?0:i%2?1:-1
    const height=v=>middle(sheet,2)+wave*(.009+.0014*sin(i*.43+seed+v*3))
      -sin(PI*i/84)*(.008+.014*sin(v*PI))+.0042*sin(i*.85+seed+v*4)
    const row=columns.map(v=>vertex(x,y+width*v,height(v),i,v))
    if(i){
      const before=folds.at(-1).row
      for(let j=1;j<row.length;j++){
        face(before[j-1],row[j-1],before[j])
        face(before[j],row[j-1],row[j])
      }
    }
    folds.push({x,y,height,row,wave})
  }

  // The ribbon on either edge is freer to flex than the silicon. Join
  // its rounded crests to the same vertices as the cells, with one lip
  // folded over the outer edge only. There are no overlapping decals.
  for(const edge of [-1,1]){
    const v=edge>0?.972:.028
    const land=edge>0?.992:.008
    const seam=fold=>fold.row.at(edge>0?-1:0)
    const rim=fold=>fold.y+(edge>0?width:0)
    const rise=(fold,i)=>fold.wave*(.021+.0035*sin(i*.37+edge+seed))
    let lastRim
    for(let i=0;i<84;i++){
      const a=folds[i],b=folds[i+1]
      const h=a.height(v),k=b.height(v),m=rise(a,i),n=rise(b,i+1)
      const path=t=>lerp(m,n,.5-.5*cos(t*PI))
      const slope=t=>(k-h+(n-m)*.5*PI*sin(t*PI))/(b.x-a.x)
      const point=(t,turn=0,lip=0)=>{
        const x=lerp(a.x,b.x,t),y=lerp(rim(a),rim(b),t)+turn*edge
        const z=lerp(h,k,t)+path(t)+lip
        return vertex(x,y,z,i+t,land+edge*turn*.16,slope(t),edge*(path(t)/.127+lip*33))
      }
      const p=lastRim??point(0),q=point(.2),r=point(.8),s=point(1)
      const start=seam(a),end=seam(b)
      face(start,q,p,edge)
      face(start,end,q,edge)
      face(q,end,r,edge)
      face(r,end,s,edge)
      lastRim=s
      if(edge!==side||i===0||i===83)continue
      const tab=supports[i-1]
      const depth=tab.hi[1]-tab.lo[1]
      if(abs(middle(tab,0)-(a.x+b.x)*.5)>.002)throw Error('Unseated ribbon tab')
      // The folded return has a central registration notch. It bends
      // towards alternate faces as the blanket concertinas.
      const curl=a.wave*(.009+.002*sin(i*.88+seed))
      const j=point(.2,.029,curl*.28),l=point(.8,.029,curl*.28)
      const a1=point(.22,depth,curl),a2=point(.445,depth,curl)
      const cut=point(.5,depth-.011,curl*.61)
      const b2=point(.555,depth,curl),b1=point(.78,depth,curl)
      face(q,r,l,edge)
      face(q,l,j,edge)
      face(j,a2,a1,edge)
      face(j,cut,a2,edge)
      face(j,l,cut,edge)
      face(l,b2,cut,edge)
      face(l,b1,b2,edge)
    }
  }
  return {points,normals,uv,faces}
}
