// The tank and toolbox solids live in worksites.glb. Give the rail
// exporter their exact bearing planes when the stock covers are absent.
import {Matrix4,Vector3} from 'three'

export const tanks=[
  {x:-3.1393,y:-2.7571,angle:-32,label:'N2 TANK-0004'},
  {x:-5.967,y:-2.905,angle:38,label:'O2 TANK-0005'},
  {x:-6.3922,y:-6.3699,angle:128,label:'O2 TANK'},
  {x:-4.9605,y:-7.2646,angle:168,label:'O2 TANK'},
  {x:-3.2881,y:-7.0297,angle:-152,label:'N2 TANK'},
].map(({x,y,angle,label})=>({frame:new Matrix4().makeRotationZ(angle*Math.PI/180).setPosition(x,y,4.3592),label}))

export const pads:Matrix4[]=[]
const up=new Vector3(0,1,0),out=new Vector3(0,0,1)
function pad(x:number,y:number,z:number,normal=out,vertical=up){
  const u=vertical.clone().cross(normal).normalize()
  const v=normal.clone().cross(u)
  const p=new Vector3(x,y,z).addScaledVector(normal,.0025)
  pads.push(new Matrix4().makeBasis(u,v,normal).setPosition(p))
}
for(const s of [-1,1]){
  const side=new Vector3(s,0,0),roof=new Vector3(s,1,0).normalize()
  for(const y of [-.135,.531])pad(s*.521,y,-.012)
  for(const y of [-.096,.519])pad(s*.632,y,-1.456,side)
  for(const z of [-1.332,-.666])pad(s*.632,.491,z,side)
  for(const x of [.36,.52])pad(s*x,1.192-x,-1.456,roof,out)
  for(const z of [-1.332,-.666])pad(s*.37,.822,z,roof,out)
}
export const toolboxes=[6.5557,5.6012]
export const toolFace=-3.066

const bearings=tanks.flatMap(({frame})=>pads.map(pad=>{
  const pose=frame.clone().multiply(pad)
  return {point:new Vector3().setFromMatrixPosition(pose),normal:out.clone().transformDirection(pose)}
}))
for(const z of toolboxes)for(const x of [-.118,.118])for(const y of [-.217,.217])
  bearings.push({point:new Vector3(toolFace+.0015,-4.85+y,z+x),normal:new Vector3(1,0,0)})

export function equipmentSeats(rail:{ends:{position:Vector3}[];normal:Vector3}){
  const depth:number[]=[],delta=new Vector3()
  for(const {position} of rail.ends){
    for(const {point,normal} of bearings){
      if(rail.normal.dot(normal)>-.995)continue
      delta.subVectors(position,point)
      const d=delta.dot(normal)
      if(d<.055||d>.078||delta.addScaledVector(normal,-d).lengthSq()>.014**2)continue
      // fitSupports allows for three millimetres of bedding on the skin.
      depth.push(d+.003)
      break
    }
  }
  if(depth.length===2)return {depth,lift:0}
}
