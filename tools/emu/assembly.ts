import {Vector3} from 'three'
import {Build,type XYZ,type Batch,type Finish} from '../interior/mesh'

export type Bind=string|((vertex:Vector3)=>string|[string,string,number])
export interface Seam {
  start:number
  end:number
  bind:Bind
}

/** Piecewise rigid torso, blended pressure garments. Each primitive
 * retains its assigned skin weights when the material batches merge. */
export class Garment {
  b=new Build()
  seams=new Map<Finish,Seam[]>()
  add(bind:Bind,cut:(b:Build)=>void){
    const start=new Map<Finish,number>()
    for(const [type,data] of this.b.batches)start.set(type,data.positions.length/3)
    cut(this.b)
    for(const [type,data] of this.b.batches){
      const end=data.positions.length/3
      if(end===(start.get(type)??0))continue
      if(!this.seams.has(type))this.seams.set(type,[])
      this.seams.get(type)!.push({bind,start:start.get(type)??0,end})
    }
  }
  skin(data:Batch){
    const count=data.positions.length/3
    const joints=new Uint16Array(count*4),weights=new Float32Array(count*4),v=new Vector3()
    const index=(name:string)=>{
      const i=skeleton.findIndex(([label])=>label===name)
      if(i<0)throw Error('Unknown suit joint '+name)
      return i
    }
    for(const {bind,start,end} of this.seams.get(data.finish)!){
      for(let i=start;i<end;i++){
        const vertex=typeof bind==='string'?bind:bind(v.fromArray(data.positions,i*3))
        if(typeof vertex==='string'){
          joints[i*4]=index(vertex)
          weights[i*4]=1
        }else{
          joints[i*4]=index(vertex[0])
          joints[i*4+1]=index(vertex[1])
          weights[i*4]=1-vertex[2]
          weights[i*4+1]=vertex[2]
        }
      }
    }
    return {joints,weights}
  }
}

export const skeleton:[string,string,XYZ][]=[
  ['HUT','',[0,.936,.023]],
  ['Waist','HUT',[0,.936,.023]],
]
export const armDimensions=(s:number)=>({
  shoulder:new Vector3(s*.264,1.303,-.003),
  elbow:new Vector3(s*.337,1.016,-.066),
  wrist:new Vector3(s*.32,.948,-.342),
})
for(const s of [-1,1]){
  const k=s<0?'L':'R'
  const {shoulder,elbow,wrist}=armDimensions(s)
  skeleton.push(
    ['Shoulder'+k,'HUT',shoulder.toArray()],
    ['Elbow'+k,'Shoulder'+k,elbow.toArray()],
    ['Wrist'+k,'Elbow'+k,wrist.toArray()],
    ['Hip'+k,'Waist',[.126*s,.836,.052]],
    ['Knee'+k,'Hip'+k,[.132*s,.513,-.071]],
    ['Ankle'+k,'Knee'+k,[.126*s,.148,.005]],
  )
}
