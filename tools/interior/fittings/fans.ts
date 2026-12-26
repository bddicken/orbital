import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {head,stud,wire} from './small'
import {annulus} from './rings'

// Axial cabin fan. Twisted blades turn in a short duct behind a guard of
// thin wire, which is all that shows from the aisle.
export function airFan(b:Build,r:number){
  cover(b,[0,0,.0125],2.3*r,2.3*r,.025,m.aluminum,'metal',.012)
  annulus(b,[0,0,.0245],r*1.045,r*.985,.012,0x9ea19b,'metal',36)
  b.disc([0,0,.0128],r*.985,.002,m.black,'rubber',36)
  b.disc([0,0,.0195],r*.26,.014,0x282b2e,'rubber',24)
  for(let i=0;i<7;i++)b.at([0,0,.0195],()=>{
    const blade:XYZ[][]=[]
    for(let j=0;j<=4;j++){
      const d=r*(.24+.7*j/4),half=r*(.1+.055*j/4),tilt=.86-.36*j/4
      blade.push([[half,1],[0,1.25],[-half,1],[-half,-1],[0,-.75],[half,-1]].map(([w,s]):XYZ=>
        [d,w*Math.cos(tilt)-.0007*s*Math.sin(tilt),w*Math.sin(tilt)*.55+.0007*s]))
    }
    b.loft(blade,0x4b5358,'metal')
  },[0,0,TAU*i/7])
  b.fitting('Fan guard',[0,0,.031],2.3*r,2.3*r,()=>b.detail(()=>{
    for(const f of [.36,.63,.9])wire(b,[0,0,0],r*f,.0015)
    for(let i=0;i<4;i++){
      const a=TAU*i/8,c=Math.cos(a)*r*1.05,s=Math.sin(a)*r*1.05
      b.rod([-c,-s,-.0016],[c,s,-.0016],.0017,m.silver,'metal',4)
    }
    stud(b,[0,0,0],r*.17,.0025,m.nickel,'metal',16)
    for(const x of [-1,1])for(const y of [-1,1])head(b,x*r*1.02,y*r*1.02,-.0185,.0046)
  }))
}
