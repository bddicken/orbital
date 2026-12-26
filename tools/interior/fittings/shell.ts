import {Matrix4} from 'three'
import {Build,type Paint,type Finish,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {dataSocket,port} from './ports'

const sides=[-1,1]

// Fold the sides back from the rack rails to the recessed equipment
// tray. A back plate alone leaves a line of sight into the next bay.
export function rackSides(b:Build,w:number,h:number,depth:number){
  const edge=(inset:number,z:number):XYZ[]=>{
    const x=w*.5-inset,y=h*.5-inset
    return [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]
  }
  b.strip(edge(0,0),edge(.006,-depth-.012),0x747a7e,'metal')
}

export function roundRect(w:number,h:number,r:number,z:number,steps=6):XYZ[]{
  const path:XYZ[]=[]
  r=Math.min(w*.499,h*.499,r)
  for(let i=0;i<4;i++){
    const cx=(i===0||i===3?1:-1)*(.5*w-r)
    const cy=(i<2?1:-1)*(.5*h-r)
    for(let j=0;j<=steps;j++){
      const a=(i+j/steps)*Math.PI/2
      path.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r,z])
    }
  }
  return path
}

// A through-opening, with a real inner wall and bevels on both lips.
// There are no polygons across the opening, even in the simpler mesh.
export function rim(b:Build,p:XYZ,w:number,h:number,r:number,lip:number,depth:number,
  color:Paint=m.aluminum,finish:Finish='metal',steps=6){
  const bevel=Math.min(.00182,depth*.234,lip*.282,r*.443)
  const outline=(inset:number,z:number)=>roundRect(w-inset*2,h-inset*2,Math.max(.001,r-inset),z,steps)
  b.at(p,()=>{
    const rings=[outline(0,-depth),outline(0,-bevel),outline(bevel,0),outline(lip-bevel,0),
      outline(lip,-bevel),outline(lip,-depth)]
    for(let i=0;i<rings.length;i++)b.strip(rings[i],rings[(i+1)%rings.length],color,finish)
  })
}

// Mounting tray common to the two Fluids and Combustion Facility racks.
// The experiment is built over a recessed frame, not a wall at the lip.
export function scienceBay(b:Build,name:string,w:number,h:number,run:()=>void){
  b.fitting(name,[0,0,.062],w,h,()=>{
    b.local(new Matrix4().makeScale(w/.94,h/1.62,1),()=>{
      b.box([0,0,0],[.94,1.62,.011],0x313437,'metal')
      cover(b,[-.094,.051,.014],.715,1.471,.017,0x6a6964,'metal')
      for(const s of sides){
        b.box([s*.432,0,.019],[.071,1.602,.033],m.seal,'metal')
        b.box([s*.451,0,.025],[.015,1.602,.052],m.tungsten,'metal')
        b.box([0,s*.79,.018],[.923,.032,.044],0xb6a387,'metal')
        for(let i=0;i<4;i++){
          const y=(i-1.5)*.385
          cover(b,[s*.377,y,.039],.098,.379,.022,i%2===0?m.iron:m.gun,'metal',.008)
          b.box([s*.405,y,.043],[.052,.131,.01],m.black,'metal')
          b.detail(()=>{
            for(const j of sides)screw(b,s*.403,y+.052*j,.047,.0048)
            if(i===2)stock(b,[s*.395,y,.04838],.049,4)
          })
        }
        for(let j=-5;j<=5;j++)b.disc([s*.435,j*.123,.038],.0051,.008,
          j%4===0?m.blue:m.nickel,'metal',7)
      }
      b.detail(()=>{
        for(const s of sides){
          for(let j=-10;j<=10;j++)screw(b,s*.452,j*.073,.052,.0039)
          for(let j=-4;j<=4;j++)screw(b,.091*j,s*.79,.041,.0044)
        }
      })
      run()
    })
  })
}

// Lower utility tray with removable data and power jumpers. The open
// sockets and blanking caps share the same fixing pattern as the plugs.
export function junction(b:Build,filled:number[],upper=.071){
  for(const s of sides){
    cover(b,[s*.223,-.688,upper-.005],.439,.176,upper,m.tungsten,'metal')
    cover(b,[s*.223,-.688,upper],.435,.17,.013,s===-1?0xcccabf:0xc1bdb1)
    for(const k of sides){
      b.disc([s*.223+k*.201,-.752,upper+.002],.0096,.008,m.black,'rubber',10)
      b.disc([s*.223+k*.201,-.623,upper+.002],.0078,.007,m.iron,'metal',9)
    }
  }
  for(let i=0;i<12;i++){
    const x=(i%6-2.5)*.064-.219,y=i<6?-.653:-.722
    if(!filled.includes(i))port(b,[x,y,upper],.0165,[5,7,8].includes(i)?'signal':'blank',i%2?1:-1)
    b.detail(()=>legend(b,[x,y+.026,upper+.00054],.039,.0094,'JEPC'+(11+i),'foil'))
  }
  for(const i of [0,1])for(const j of [0,1]){
    const y=-.65-i*.069
    cover(b,[.094+j*.162,y,upper+.003],.137,.057,.006,0xc8c0ab)
    dataSocket(b,[.094+j*.162,y,upper+.004],.067,15)
    if(i===j)stock(b,[.144+j*.16,y+.007,upper+.004],.024,i+j)
  }
  for(const j of [0,1])if(!filled.includes(12+j))
    port(b,[.382,-.655-.07*j,upper],.0188,j===0?'supply':'return')
}

export function endplate(b:Build,p:XYZ,r:number,color:Paint,angle=0,volume=1){
  b.at(p,()=>{
    const profile=[[-.26,.024],[-.254,.232],[-.211,.461],[-.164,.627],[-.08,.835],[0,.979],[.034,1]]
    const verts=profile.map(([z,rad])=>Array.from({length:24},(_,i):XYZ=>{
      return [r*rad*Math.cos(i*Math.PI/12),r*rad*Math.sin(i*Math.PI/12),z*r*volume]
    }))
    b.loft(verts,color,'metal')
    b.disc([0,0,-.259*r*volume],r*.049,.003,color,'metal',8)
  },[0,angle,0])
}
