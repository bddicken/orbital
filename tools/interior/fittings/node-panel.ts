import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {hole,polygon,stamp} from './punch'
import {annulus,ringBolts,turned} from './rings'
import {pad} from './restraints'
import {write} from './thread'

// Parts that recur on the closeout panels of all three nodes. Proportions
// follow ISS016-E-007932, S132-E-012952 and ISS059-E-088952: bare white
// sheets with a border of fasteners, a fire port, small black legends and
// blue rails held clear of the wall on seat track.
const pair=[-1,1]
export const enamel=0xdcdcd6,railBlue=0x155a9c,printed=0x20262b,marking=0xc2482f,hook=0xd3ccb6

// Low domed head with a slot. Hundreds of these border the panels, so
// spend no more on each than its bright rim and dark slot need.
const six=Array.from({length:6},(_,i)=>[Math.cos(TAU*(i+.5)/6),Math.sin(TAU*(i+.5)/6)])
export function stud(b:Build,x:number,y:number,z:number,r=.0058,turn=0){
  const ring=(k:number,up:number)=>six.map(([u,v]):XYZ=>[x+u*r*k,y+v*r*k,z+up])
  const top=ring(.8,r*.26)
  b.strip(ring(1,0),top,m.nickel,'metal')
  b.quad(top[0],top[1],top[2],top[3],m.aluminum,'metal');b.quad(top[0],top[3],top[4],top[5],m.aluminum,'metal')
  const c=Math.cos(turn)*r*.66,s=Math.sin(turn)*r*.66,k=.18
  b.quad([x-c+s*k,y-s-c*k,z+r*.3],[x+c+s*k,y+s-c*k,z+r*.3],[x+c-s*k,y+s+c*k,z+r*.3],[x-c-s*k,y-s+c*k,z+r*.3],m.gun,'metal')
}

/** A flat closeout with rolled edges, holes and a border of quarter-turns. */
export function sheetPanel(b:Build,p:XYZ,w:number,h:number,{color=enamel,bores=[],pitch=.17,depth=.018,edge=.018}:
  {color?:Paint;bores?:[number,number,number][];pitch?:number;depth?:number;edge?:number}={}){
  b.at(p,()=>{
    if(bores.length){
      const x=w/2,y=h/2,k=.009
      const shape=polygon([[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k],[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k]])
      for(const [u,v,r] of bores)hole(shape,u,v,r)
      stamp(b,shape,0,depth,color,'paint',18)
    }else cover(b,[0,0,0],w,h,depth,color,'paint',.009)
    b.detail(()=>{
      const run=(length:number,place:(t:number)=>[number,number])=>{
        const n=Math.max(1,Math.round(length/pitch))
        for(let i=0;i<=n;i++){
          const [x,y]=place(i/n-.5)
          if(bores.some(([u,v,r])=>Math.hypot(u-x,v-y)<r+.03))continue
          stud(b,x,y,0,.0058,i*1.7+x*9)
        }
      }
      for(const s of pair){
        run(w-2*edge,t=>[t*(w-2*edge),s*(h/2-edge)])
        const inner=h-2*edge-2*pitch*.7
        if(inner>.05)run(inner,t=>[s*(w/2-edge),t*inner])
      }
    })
  })
}

/** Aluminium seat track with its row of keyhole cut-outs. */
export function seatTrack(b:Build,p:XYZ,length:number,vertical=true){
  b.at(p,()=>{
    b.box([0,0,.006],[length,.031,.012],0x9da1a2,'metal')
    for(const s of pair)b.box([0,s*.0108,.0135],[length,.0062,.0034],0xb9bcbb,'metal')
    b.box([0,0,.0121],[length,.0149,.0006],0x2b2f33,'metal')
    b.detail(()=>{
      const n=Math.floor(length/.0254)
      for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*.0254,at=(k:number):XYZ=>[x+.0087*six[k][0],.0087*six[k][1],.0127]
        b.quad(at(0),at(1),at(2),at(3),0x16191c,'metal');b.quad(at(0),at(3),at(4),at(5),0x16191c,'metal')
      }
    })
  },[0,0,vertical?Math.PI/2:0])
}

/** The oval blue rail. Clamps grip it above two feet locked in the track. */
export function rail(b:Build,p:XYZ,length:number,vertical=true,color:Paint=railBlue,reach=.052){
  b.at(p,()=>{
    const ring=(x:number,k=1):XYZ[]=>Array.from({length:16},(_,i)=>{
      const a=TAU*i/16
      return [x,.0168*k*Math.cos(a),reach+.0112*k*Math.sin(a)]
    })
    const l=length/2
    b.loft([ring(-l,.55),ring(-l+.004,.94),ring(-l+.009),ring(l-.009),ring(l-.004,.94),ring(l,.55)],color,'metal')
    for(const s of pair){
      const x=s*(l-.043)
      cover(b,[x,0,.009],.064,.048,.009,m.aluminum,'metal',.007)
      b.box([x,0,.026],[.034,.03,.034],0xa9acab,'metal',.005)
      cover(b,[x,0,reach+.0165],.036,.043,.034,0xbcbfbd,'metal',.008)
      b.detail(()=>{
        for(const t of pair)screw(b,x+t*.023,0,.0085,.0046)
        b.disc([x,0,reach+.0172],.0065,.002,m.nickel,'metal',12)
        b.box([x,0,reach+.0184],[.008,.0014,.0006],m.gun,'metal')
        b.box([s*(l-.012),0,reach],[.003,.0345,.0233],0x0f3f70,'metal')
      })
    }
  },[0,0,vertical?Math.PI/2:0])
}

/** A capped port where a fire extinguisher nozzle fits, with its notice. */
export function firePort(b:Build,p:XYZ,id:string,side=1){
  b.at(p,()=>{
    turned(b,[side*.076,0,0],[[.0165,0],[.0165,.0025],[.0142,.0042],[.0118,.0042],[.0112,.0018],[0,.0018]],0x7f3a34,'rubber',22)
    b.detail(()=>{
      for(let i=0;i<4;i++)b.at([side*.076,0,.0021],()=>b.box([.0052,0,0],[.0094,.0009,.0006],0x4d211e,'rubber'),[0,0,i*Math.PI/2+.4])
      const w=.107,h=.074
      b.box([0,0,.0003],[w,h,.0006],0xeae7de)
      // Slanted hazard bars on all four sides of the notice.
      const bar=(x:number,y:number,horizontal:boolean)=>{
        const q=horizontal?[[x-.0045,y-.0035],[x+.001,y-.0035],[x+.0045,y+.0035],[x-.001,y+.0035]]:
          [[x-.0035,y-.0045],[x+.0035,y-.001],[x+.0035,y+.0045],[x-.0035,y+.001]]
        const [a,c,d,e]=q.map(([u,v]):XYZ=>[u,v,.00078])
        b.quad(a,c,d,e,marking)
      }
      for(let i=0;i<10;i++)for(const s of pair)bar((i-4.5)*.0101,s*(h/2-.0045),true)
      for(let i=0;i<5;i++)for(const s of pair)bar(s*(w/2-.0045),(i-2)*.0113,false)
      const ink={lift:.00012,weight:.17}
      write(b,[0,.0165,.0008],.0074,'EMERGENCY USE',marking,ink)
      write(b,[0,-.0005,.0008],.0125,'FIRE PORT',marking,{...ink,weight:.2})
      write(b,[0,-.018,.0008],.0072,id,marking,ink)
    })
  })
}

/** Inventory squares: four orange digits printed straight on the panel. */
export function stowTag(b:Build,x:number,y:number,z:number,code:string){
  b.detail(()=>{
    write(b,[x,y+.0085,z+.0003],.0105,code,0xc5562b,{lift:.00012,weight:.18})
    write(b,[x,y-.0085,z+.0003],.0105,code,0xc5562b,{lift:.00012,weight:.18})
  })
}

/** Black way-finding legend, with an arrow in one of four directions. */
export function wayTo(b:Build,p:XYZ,h:number,text:string,turn:number){
  b.detail(()=>{
    const width=write(b,p,h,text,printed,{lift:.0001,weight:.2})
    b.at([p[0]-width/2-h*1.25,p[1],p[2]],()=>stamp(b,polygon([[h*.62,0],[0,h*.55],[0,h*.2],[-h*.55,h*.2],
      [-h*.55,-h*.2],[0,-h*.2],[0,-h*.55]]),.0001,0,printed,'paint'),[0,0,turn])
  })
}

/** Blue compass board: DECK, OVHD, PORT or STBD. */
export function compass(b:Build,p:XYZ,text:string,turn=0,h=.05){
  b.at(p,()=>{
    const w=h*(.62*text.length+.75)
    cover(b,[0,0,.0016],w,h,.0016,0x1c4f86,'polymer',.003)
    b.detail(()=>write(b,[0,0,.0017],h*.58,text,0xf0f1ec,{lift:.00015,weight:.2}))
  },[0,0,turn])
}

// Interior of a valve port. The motor and its yellow override handle sit
// in a dark well behind the glass, so pass the well to the panel as a bore.
export function valvePort(b:Build,p:XYZ,r:number,caption:string){
  b.at(p,()=>{
    turned(b,[0,0,0],[[r*1.2,0],[r*1.2,.0055],[r*1.15,.0075],[r*1.03,.0075],[r*.98,.0045],[r*.98,-.052],[r,-.054],[r,0]],0x8c9092,'metal',40)
    b.disc([0,0,-.053],r,.003,0x2a2d30,'rubber',32)
    b.disc([0,0,-.041],r*.55,.022,m.iron,'metal',24)
    b.disc([0,0,-.027],r*.34,.009,m.aluminum,'machined',24)
    b.box([0,0,-.022],[r*1.42,r*.26,.008],0xcc9a2c,'metal',.003)
    b.detail(()=>{
      ringBolts(b,[0,0,.0072],r*1.09,12,.0038)
      for(const s of pair){
        b.disc([s*r*.58,0,-.0165],r*.1,.004,m.gun,'metal',10)
        b.rod([s*r*.66,-r*.46,-.05],[s*r*.66,-r*.46,-.024],r*.09,0x3b6b8c,'metal',10)
      }
      b.cable([[r*.3,-r*.42,-.034],[r*.62,-r*.5,-.03],[r*.7,-.1*r,-.036],[r*.88,.2*r,-.04]],.0026,m.tape,'rubber',12,6)
      write(b,[0,r*1.2+.0135,.0004],.0072,caption,printed,{lift:.0001,weight:.18})
    })
    b.disc([0,0,.0012],r*.98,.0012,0xdfe6e6,'instrumentGlass',32)
  })
}

/** Loose squares of hook tape that crews add wherever they hang things. */
export function hooks(b:Build,at:[number,number][],z:number,size=.036){
  for(const [i,[x,y]] of at.entries())b.at([x,y,z],()=>pad(b,[0,0,0],size,size*(i%3===1?.72:1),i%4===2?0xbdb8a8:hook),[0,0,.05*Math.sin(i*2.4)])
}

/** Small round window plug, vent disc or accessory cap on a panel. */
export function plug(b:Build,p:XYZ,r:number,color:Paint=0xb7bab8){
  b.at(p,()=>{
    annulus(b,[0,0,.005],r,r*.78,.007,m.aluminum,'metal',26)
    b.disc([0,0,.002],r*.79,.003,color,'metal',24)
    b.detail(()=>{
      ringBolts(b,[0,0,.0048],r*.89,8,.0028)
      b.box([0,0,.0042],[r*.8,r*.13,.0014],m.gun,'metal')
    })
  })
}
