import {Build,type Paint,type Rect,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'

// The given point is the ink surface, with the back of the plate let
// into the wall. Two ears leave the fixings clear of the lettering.
export function nameplate(b:Build,p:XYZ,w:number,h:number,depth:number,ink:Rect,metal:Paint=m.aluminum){
  const stud=Math.min(.004,h*.085),margin=stud*2.67
  b.at(p,()=>{
    cover(b,[0,0,-.00076],w+4*margin,h+2*stud,depth,metal,'metal',margin*.7)
    for(const s of [-1,1])screw(b,s*(w*.5+margin),0,-.00076,stud)
    b.decal([0,0,0],w,h,ink)
  })
}
