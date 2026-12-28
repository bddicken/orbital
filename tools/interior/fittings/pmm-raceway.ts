import {Build,type XYZ,palette as p} from '../mesh'
import {cargoTag} from '../atlas'
import {rivet} from './fasteners'
import {cover,metal as m} from './mechanical'

const sides=[-1,1]

// A removable quilt between the two seat tracks. The fasteners pull
// its edges down and the long central seam lies below the two lobes.
export function racewayCover(b:Build,y:number,length:number,seed:number){
  const rows=25,columns=10,w=.302,l=length-.113
  b.fitting('PMM closeout',[0,y,.055],w,l,()=>{
    const at=(u:number,v:number):XYZ=>{
      const x=u-.5,a=seed*7
      const depth=Math.abs(Math.sin(2*Math.PI*u)*Math.sin(5*Math.PI*v))**.54
      const fold=.004*Math.sin(35*v+6*u+a)*Math.cos(5*v-11*u)
      return [x*w+.004*Math.sin(26*v+a)*x,(v-.5)*l,.009+.034*depth+fold]
    }
    const grid=Array.from({length:rows+1},(_,j)=>Array.from({length:columns+1},(_,i)=>at(i/columns,j/rows)))
    b.lining(grid,seed%3?0xe5e3d9:0xf0eee5,'soft',{open:true,stitched:true})
    for(const s of sides){
      b.box([s*w*.49,0,.005],[.011,l,.013],0xcccabc,'soft')
      b.box([0,s*(l-.009)/2,.005],[w,.014,.013],0xd3d0c1,'soft')
      for(const t of [-.44,-.005,.44]){
        b.box([s*w*.486,t,.01],[.026,.03,.016],p.cream,'soft')
        b.detail(()=>rivet(b,s*w*.486,t,.018,.0062))
      }
    }
    b.detail(()=>{
      b.cable(grid.map(row=>row[columns/2]),.0015,0xbbb8a7,'soft',rows,4)
      for(let j=5;j<rows;j+=5)b.cable(grid[j],.0013,0xc7c4b5,'soft',columns,4)
      // Split the print on the same diagonals as the quilt underneath.
      const [u,v,du,dv]=cargoTag(seed),start=seed%2?6:1
      const on=(j:number,i:number):XYZ=>{
        const [x,y,z]=grid[j][i+start]
        return [x,y,z+.0015]
      }
      for(let i=0;i<3;i++)b.quad(on(12,i),on(12,i+1),on(13,i+1),on(13,i),0xfffff8,'print',
        [u+i*du/3,v,du/3,dv])
    })
  })
}

// The long rails terminate on the structure before the end blankets.
// Brackets and collars support both ends, including the dark side of
// each standoff where the short bars are easy to see from the hatch.
export function racewayRails(b:Build,x:number,length:number){
  const end=length*.5-.177
  for(const s of sides){
    b.rod([s*x,-end,.138],[s*x,end,.138],.0146,s>0?0x2479a7:0x81949e,'metal',10)
    for(const t of sides){
      b.fitting('PMM rail attachment',[s*x,t*end,0],.064,.147,()=>{
        cover(b,[0,0,.023],.061,.113,.024,m.iron,'metal',.009)
        b.box([0,0,.079],[.026,.04,.112],m.nickel,'metal')
        b.rod([0,-.027,.138],[0,.027,.138],.0215,m.aluminum,'metal')
        b.rod([0,.026*t,.138],[0,.043*t,.138],.019,0x303c41,'rubber')
        b.detail(()=>{
          for(const d of sides)rivet(b,0,d*.043,.023,.005)
          b.disc([0,0,.159],.008,.004,m.iron,'metal',8)
          b.disc([0,0,.162],.004,.005,m.silver,'metal',6)
        })
      })
    }
  }
}
