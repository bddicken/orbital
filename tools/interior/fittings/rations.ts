import {Build,Random,TAU,type XYZ} from '../mesh'
import {mealCard} from '../atlas'
import {labelPatch,pouch,straw} from './food-wrap'
import {sheet} from './flexible'

const foil=[0xc6c7c7,0xc0beb8,0xaaa397,0xada898,0xaca897,0xd1cbbe,0xbdb9a7,0xd3d2c3]

// Wrinkles taper out under the weight of the contents. Both faces
// meet at one crimped flange and the paper flexes with the foil.
export function ration(b:Build,r:Random,at:XYZ,angle:XYZ,type:number,scale=1){
  const w=(type<2?.113:.14)*scale,h=(type<2?.184:.14)*scale
  const depth=(type<2?.036:.021)*scale
  const phase=r.range(0,TAU)
  b.at(at,()=>{
    const face=pouch(w,h,depth,phase,1)
    sheet(b,16,20,face,foil[type],'metal')
    sheet(b,11,12,pouch(w,h,depth,phase,-1),foil[type],'metal',undefined,true)
    labelPatch(b,face,.1875,.35,.625,type<2?.25:.35,mealCard(type))
    b.detail(()=>{
      for(const s of [.023,.977]){
        const c=0xaeaca3
        const path=(horizontal:boolean)=>Array.from({length:17},(_,i)=>
          horizontal?face(i/16,s):face(s,i/16))
        for(const horizontal of [true,false])
          b.cable(path(horizontal),.00071,c,'metal',16,4)
      }
    })
    if(type<2)straw(b,face(.407,.976),type?0xc7b9a5:0xd39d49,phase)
  },angle)
}
