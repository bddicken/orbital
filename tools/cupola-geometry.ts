import {Vector3,Matrix4,BufferGeometry,Float32BufferAttribute} from 'three'
import {Build,TAU,type Finish,type XYZ,type Paint} from './interior/mesh'
import {domeStep,paneNormal,paneVertical,cos30,domeGlass as window} from '../src/station/cupola'

export function sideFrame(b:Build,run:()=>void){
  b.face([0,0,0],paneNormal,paneVertical,run)
}
export function round(r:number,z:number,n=96):XYZ[]{
  return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n
    return [r*Math.cos(a),r*Math.sin(a),z]
  })
}
export function hex(r:number,z:number,n=96):XYZ[]{
  return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n,s=TAU/6
    const d=r/Math.cos(a-s*Math.round(a/s))
    return [d*Math.cos(a),d*Math.sin(a),z]
  })
}

// Tangent arcs at the four corners of a trapezoid. Arc endpoints
// follow the slope so a gasket never crosses the glazing.
export function bevel(bottom:number,top:number,lo:number,hi:number,z:number,r:number,arcs=9){
  const v=[[-bottom,lo],[bottom,lo],[top,hi],[-top,hi]]
  const points:XYZ[]=[]
  for(let i=0;i<4;i++){
    const [x,y]=v[i],a=v[(i+3)%4],d=v[(i+1)%4]
    const p=Math.atan2(a[1]-y,a[0]-x),q=Math.atan2(d[1]-y,d[0]-x)
    const theta=(p-q+TAU)%TAU
    const mid=q+theta*.5
    const f=r/Math.sin(theta*.5)
    const cx=x+f*Math.cos(mid),cy=y+f*Math.sin(mid)
    for(let k=0;k<=arcs;k++){
      const angle=p+Math.PI*.5+(Math.PI-theta)*k/arcs
      points.push([cx+r*Math.cos(angle),cy+r*Math.sin(angle),z])
    }
  }
  return points
}
export function pane(z:number,margin=0){
  const bottom=window.lowerWidth*.5,top=window.upperWidth*.5,h=window.sideHeight
  const d=(bottom-top)/h
  const grow=margin*Math.sqrt(1+d*d)
  return bevel(bottom+grow+margin*d,top+grow-margin*d,window.tangent-h*.5-margin,
    window.tangent+h*.5+margin,z,window.fillet+margin)
}
export function disc(b:Build,vertices:XYZ[],paint:Paint,finish:Finish='paint',reverse=false){
  const shape=new BufferGeometry()
  const n=vertices.length
  shape.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3))
  const indices=[]
  for(let j=1;j<n-1;j++)indices.push(0,reverse?j+1:j,reverse?j:j+1)
  shape.setIndex(indices)
  shape.computeVertexNormals()
  b.piece(shape,new Matrix4(),paint,finish)
  shape.dispose()
}

// Fill as far as the hexagonal seams. Use one shared point for
// each corner of the hull, and many for the round window corners.
export function surround(b:Build,aperture:XYZ[],d:number,lower:number,upper:number,color:Paint,finish:Finish,inside=false){
  const wb=(d*cos30-lower*.5)/Math.sqrt(3)
  const wt=(d*cos30-upper*.5)/Math.sqrt(3)
  const corners:XYZ[]=[[-wb,lower,d],[wb,lower,d],[wt,upper,d],[-wt,upper,d]]
  const outer=aperture.map((_,i)=>corners[Math.floor(i*4/aperture.length)])
  // With repeated outer points put the non-degenerate edge first.
  for(let i=0;i<aperture.length;i++){
    const j=(i+1)%aperture.length
    if(inside)b.quad(aperture[i],aperture[j],outer[j],outer[i],color,finish)
    else b.quad(aperture[j],aperture[i],outer[i],outer[j],color,finish)
  }
}

export function around(points:XYZ[],spacing:number,fn:(x:number,y:number,z:number,angle:number,index:number)=>void){
  const edges=points.map((p,i)=>new Vector3(...points[(i+1)%points.length]).distanceTo(new Vector3(...p)))
  const length=edges.reduce((a,b)=>a+b,0)
  const count=Math.max(1,Math.round(length/spacing))
  let distance=0
  for(let j=0,k=0;k<count;k++){
    const s=(k+.5)*length/count
    while(distance+edges[j]<s)distance+=edges[j++]
    const a=points[j],b=points[(j+1)%points.length]
    const t=(s-distance)/edges[j]
    fn(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,Math.atan2(b[1]-a[1],b[0]-a[0]),k)
  }
}


// Retaining walls from the outer debris pane to the crew-side scratch
// pane. The pressure panes are separated by a monitored gap. A single
// optical surface at the relevant end stands in for all eight interfaces.
export const sideGlass=window.sideExterior-window.sideThickness
export const ringGlass=window.exterior-window.thickness
export const darkPlates=0x202226
export const plate=.592,low=-.437,high=.221
const black=0x121419,gasket=0xa64c30,steel=0x797d82,nickel=0xb2ada6
function bore(b:Build,top:boolean,inside:boolean){
  const front=top?window.exterior:window.sideExterior
  const back=top?ringGlass:sideGlass
  const ring=(z:number,margin=0)=>top?round(window.radius+margin,z):pane(z,margin)
  if(inside)disc(b,ring(back),0xffffff,'window',true)
  const thickness=top?.0368:.0254
  const primary=back+.032+thickness
  const second=primary+.024+thickness
  const steps:[number,number,Paint,Finish?][]=[
    [front,0,black],[front-.0094,0,0x434b54],[front-.0117,.002,0x18181a],
    [front-.021,.002,0x404043],[second+.007,.008,0x191e29,'rubber'],
    [second,.001,steel],[second-thickness,.001,0x373846],[second-thickness-.004,.002,0x1e2028],
    [primary+.008,.006,0x262730],[primary-.001,.001,steel],
    [primary-thickness,.001,0x3d4853],[primary-thickness-.002,.002,black],
    [back+.023,.003,0x7c3e32],[back+.019,.003,0xc56743],
    [back+.014,.005,black,'rubber'],[back+.0112,0,aluminum],[back,0,0x54585b],
    [back-.003,.003,0xb4b6b6],[back-.003,.007,0x3e4347],
    [back-.002,.008,nickel],[back-.002,.012,gasket,'rubber'],
    [back-.005,.014,0x1c1d1f,'rubber'],[back-.006,.018,black],
    [back-.005,.02,steel],[back-.002,.021,0x1c2023],
  ]
  let prev=ring(front)
  for(let i=1;i<steps.length;i++){
    const [z,offset,color,finish]=steps[i]
    const now=ring(z,offset)
    b.strip(prev,now,color,finish??'metal')
    prev=now
  }
  if(top){
    const z=plate*.5+cos30*high,r=plate*cos30-high*.5
    b.strip(prev,round(.392,back-.002),darkPlates,'metal')
    b.strip(round(.392,back-.002),round(.396,back+.018),black,'metal')
    b.strip(round(.396,back+.018),hex(r,z),darkPlates,'metal')
  }else{
    const inner=pane(back-.002,.0355)
    b.strip(prev,inner,darkPlates,'metal')
    b.strip(inner,pane(plate,.0415),0x121316,'metal')
    surround(b,pane(plate,.0415),plate,low,high,darkPlates,'paint',true)
  }
}
const aluminum=0xa7a9aa
export function domeFrame(b:Build,inside:boolean){
  bore(b,true,inside)
  const flange=hex(plate*cos30-low*.5,plate*.5+cos30*low)
  const waist=hex(.769,-.184)
  b.strip(flange,waist,0x2f3136,'metal')
  b.strip(waist,round(.881,-.318),0x1a1b1e,'paint')
  b.strip(round(.881,-.318),round(.985,-.576),0x333438,'soft')
  b.strip(round(.985,-.576),round(.837,-.616),0x43454a,'metal')
  b.strip(round(.837,-.616),round(.713,-.631),0x55575a,'metal')
  for(let i=0;i<6;i++)b.at([0,0,0],()=>sideFrame(b,()=>bore(b,false,inside)),[0,0,i*domeStep])
}

