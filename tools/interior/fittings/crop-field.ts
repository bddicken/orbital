import {Matrix4,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Random,TAU} from '../mesh'
import {harvest} from './chile'
import {Blade} from './leaf-blade'

interface Site{
  center:Vector3
  r2:number
  hard:boolean
}

const step=18
const cell=(v:number)=>Math.floor(v/step)
const key=(i:number,j:number,k:number)=>i+64*j+4096*k
const p=new Vector3(),identity=new Matrix4()

// Build-time space allocation for the canopy. Hard limits keep fruit
// and chamber hardware clear. A softer penalty discourages foliage from
// occupying the same air while still allowing blades to brush each other.
export class Field{
  private surfaces:MeshBVH[]=[]
  private grid=new Map<number,Site[]>()
  private r=new Random(15691)
  readonly leaves:Blade[]=[]
  constructor(){
    for(const chile of harvest)for(const {center,radius} of chile.contacts)
      this.add(center,radius+2.5,true)
    // Flex nozzle, rear camera and return screen leave different
    // amounts of space at each level in the growth chamber.
    // Swept clearance for the fixed blue nozzle as the carrier slides
    // toward the door. Reserve a margin for the free tips in moving air.
    for(let k=-.218;k<=-.092;k+=.014){
      this.add(new Vector3(37,322,k*1000),14,true)
      this.add(new Vector3(25,339,k*1000),23,true)
    }
    for(let j=0;j<8;j++){
      this.add(new Vector3(-3,198+21*j,-209),31,true)
      this.add(new Vector3(-190,273+15*j,163),19,true)
    }
  }
  add(center:Vector3,r:number,hard=false){
    const {x,y,z}=center,site={center:center.clone(),r2:r*r,hard}
    for(let i=cell(x-r);i<=cell(x+r);i++)
      for(let j=cell(y-r);j<=cell(y+r);j++)
        for(let k=cell(z-r);k<=cell(z+r);k++){
          const index=key(i,j,k)
          let bin=this.grid.get(index)
          if(!bin)this.grid.set(index,bin=[])
          bin.push(site)
        }
  }
  cost(q:Vector3){
    if(q.y<17||q.y>364||Math.abs(q.x)>215||Math.abs(q.z)>211)return Infinity
    const bin=this.grid.get(key(cell(q.x),cell(q.y),cell(q.z)))
    if(!bin)return 0
    let cost=0
    for(const site of bin){
      const d=site.center.distanceToSquared(q)
      if(d>=site.r2)continue
      if(site.hard)return Infinity
      cost+=.22+1-d/site.r2
    }
    return cost
  }
  private check(blade:Blade){
    let cost=0
    for(let j=0;j<=9;j++){
      for(let i=0;i<=4;i++){
        blade.point(p,i/4,j/9)
        const c=this.cost(p)
        if(!Number.isFinite(c))return Infinity
        cost+=c
      }
    }
    return cost
  }
  leaf(at:Vector3,angle:number,length:number,angleY:number){
    const r=this.r
    const trials:{score:number;blade:Blade}[]=[]
    for(let j=0;j<31;j++){
      const broad=j>9
      const yaw=angle+r.range(-1,1)*(broad?Math.PI:1.025)
      const l=length*(broad?r.range(.601,1.025):r.range(.855,1.092))
      const incline=angleY+r.range(-.431,.421)
      const blade=new Blade(at,l,yaw,incline,r.f()*TAU,r)
      const score=this.check(blade)+12*(1-l/length)+.67*Math.abs(yaw-angle)
      if(Number.isFinite(score))trials.push({score,blade})
      if(score<.04&&j>=4)break
    }
    const best=trials.sort((a,b)=>a.score-b.score).find(({blade})=>{
      const mesh=blade.hull()
      const shape=new MeshBVH(mesh,{indirect:true,verbose:false,targetLeafSize:7})
      for(const other of this.surfaces){
        if(!other.geometry.boundingBox!.intersectsBox(mesh.boundingBox!))continue
        if(shape.bvhcast(other,identity,{intersectsTriangles:(a,b)=>a.intersectsTriangle(b)})){
          mesh.dispose()
          return false
        }
      }
      this.surfaces.push(shape)
      return true
    })?.blade
    if(!best)return
    this.leaves.push(best)
    for(let j=1;j<=7;j++){
      for(let i=0;i<3;i++){
        best.point(p,i*.394+.106,j/7)
        this.add(p,8.9)
      }
    }
  }
}
