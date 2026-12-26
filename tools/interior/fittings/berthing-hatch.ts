import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {pad} from './restraints'
import {marking,printed,stud} from './node-panel'
import {script,sew,write} from './thread'

const pair=[-1,1],n=96
// Rounded square through any size, with a corner that keeps its shape.
function loop(r:number,z:number,corner=.235):XYZ[]{
  const k=Math.min(corner,r),o=r-k
  return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n,c=Math.cos(a),s=Math.sin(a)
    const flat=r/Math.max(Math.abs(c),Math.abs(s))
    if(flat*Math.min(Math.abs(c),Math.abs(s))<=o)return [flat*c,flat*s,z]
    const d=(Math.abs(c)+Math.abs(s))*o,t=d+Math.sqrt(Math.max(0,d*d-2*o*o+k*k))
    return [c*t,s*t,z]
  })
}

function porthole(b:Build,cover_:boolean){
  // The window is about 20 cm across. Its inner pane carries a removable
  // cover when the vestibule outside is dark or unpressurized.
  turned(b,[0,0,0],[[.142,0],[.142,.009],[.138,.012],[.108,.012],[.105,.009],[.101,-.012],[.142,-.012]],0xc3c4bf,'metal',56)
  annulus(b,[0,0,.0095],.106,.1,.02,m.seal,'rubber',48)
  b.disc([0,0,-.008],.101,.003,0x10151a,'rubber',44)
  b.disc([0,0,.0025],.101,.004,0xc8d8d8,'instrumentGlass',44)
  b.detail(()=>{
    for(let i=0;i<16;i++){
      const a=TAU*(i+.5)/16
      b.disc([.123*Math.cos(a),.123*Math.sin(a),.0135],.0072,.004,m.nickel,'metal',6)
      b.disc([.123*Math.cos(a),.123*Math.sin(a),.016],.0036,.0014,m.gun,'metal',6)
    }
    for(const [i,a] of [.5,2.7,4.4].entries())b.box([.133*Math.cos(a),.133*Math.sin(a),.0126],[.013,.011,.001],i?0x4c8a5d:0xb8452f)
  })
  if(cover_){
    turned(b,[0,0,.0125],[[.097,0],[.097,.003],[.093,.006],[0,.0075],[0,0]],0xa9aca9,'metal',44)
    b.detail(()=>{
      grab(b,[0,-.036,.0188],.062,.022,.0042,m.aluminum)
      write(b,[0,.034,.0201],.0105,'WINDOW COVER',printed,{lift:.0001})
      write(b,[0,.016,.0202],.0085,'REMOVE TO VIEW',printed,{lift:.0001})
      ringBolts(b,[0,0,.017],.084,6,.0036)
    })
  }
}

function opener(b:Build,p:XYZ){
  // Folding bail that throws the latches, on its hinged bracket.
  b.at(p,()=>{
    cover(b,[0,0,.007],.157,.118,.007,0xb5b8b6,'metal',.012)
    for(const s of pair){
      b.box([s*.057,.018,.022],[.017,.047,.031],0xa4a8a7,'metal',.004)
      b.rod([s*.046,.02,.031],[s*.069,.02,.031],.0085,m.silver,'metal',16)
      b.cable([[s*.05,.02,.031],[s*.05,-.045,.036],[s*.047,-.062,.038],[s*.036,-.068,.038]],.0056,m.silver,'metal',12,10)
    }
    b.rod([-.037,-.068,.038],[.037,-.068,.038],.0056,m.silver,'metal',12)
    b.rod([-.06,.02,.031],[.06,.02,.031],.0052,m.nickel,'metal',12)
    b.box([0,.005,.014],[.052,.052,.014],0x9b9f9e,'metal',.004)
    b.detail(()=>{
      for(const s of pair)for(const t of pair)screw(b,s*.069,t*.048,.0068,.0048)
      write(b,[0,-.036,.0074],.0085,'LATCH',printed,{lift:.0001})
      b.disc([0,.005,.0225],.013,.004,m.gun,'metal',20)
      b.box([0,.005,.025],[.021,.004,.0014],m.silver,'metal')
    })
  })
}

function crank(b:Build,p:XYZ){
  // Geared drive with its folding crank and black knob.
  b.at(p,()=>{
    turned(b,[0,0,0],[[.067,0],[.067,.012],[.061,.018],[.045,.02],[.043,.031],[.036,.035],[0,.035],[0,0]],0xb1b5b4,'metal',40)
    b.disc([0,0,.041],.019,.014,m.nickel,'metal',24)
    b.at([0,0,.05],()=>{
      cover(b,[.029,0,.0045],.09,.021,.009,m.silver,'metal',.009)
      b.disc([.064,0,.012],.0065,.018,m.nickel,'metal',14)
      turned(b,[.064,0,.017],[[.0095,0],[.0145,.006],[.0155,.017],[.0125,.026],[0,.028],[0,0]],m.black,'rubber',22)
    },[0,0,2.2])
    b.detail(()=>{
      ringBolts(b,[0,0,.017],.053,8,.0042)
      for(let i=0;i<9;i++){
        const a=-.4-i*.31
        b.at([.0755*Math.cos(a),.0755*Math.sin(a),.0006],()=>b.box([0,0,0],[.009,.0016,.0014],printed),[0,0,a])
      }
    })
  })
}

/** Pressure equalization valve. Three lobes make it easy to turn in a mask. */
function equalizer(b:Build,p:XYZ){
  b.at(p,()=>{
    turned(b,[0,0,0],[[.05,0],[.05,.008],[.046,.012],[.031,.012],[.028,.017],[0,.017],[0,0]],0x9aa0a0,'metal',34)
    b.disc([0,0,.024],.012,.016,m.nickel,'metal',18)
    for(let i=0;i<3;i++)b.at([0,0,.031],()=>{
      b.box([.015,0,0],[.03,.0095,.007],0x272a2d,'polymer',.0025)
      b.disc([.03,0,0],.0078,.0082,0x272a2d,'polymer',14)
    },[0,0,i*TAU/3+.3])
    b.detail(()=>{
      ringBolts(b,[0,0,.0115],.039,6,.0038)
    })
  })
}

function placard(b:Build,p:XYZ,title:string,lines:string[],turn=0){
  b.at(p,()=>{
    const w=.166,h=.032+lines.length*.0145
    cover(b,[0,0,.0012],w,h,.0012,0xb9bdbc,'metal',.004)
    b.detail(()=>{
      write(b,[0,h/2-.0125,.0013],.0098,title,printed,{lift:.0001,weight:.19})
      b.box([0,h/2-.021,.0014],[w-.014,.0009,.0002],printed)
      for(const [i,line] of lines.entries())
        write(b,[-w/2+.009,h/2-.031-i*.0145,.0013],.0066,line,printed,{lift:.0001,align:'left'})
      for(const s of pair)for(const t of pair)screw(b,s*(w/2-.006),t*(h/2-.006),.001,.0024)
    })
  },[0,0,turn])
}

export interface Leaf {name:string;shaded?:boolean;color?:Paint}
/** Inner face of a shut CBM hatch, as in ISS059-E-088952. The leaf rides on
 * its own rails under the panels when open. Here it is latched home. */
export function hatchLeaf(b:Build,at:XYZ,r:number,{name,shaded=false,color=0x9c9f9e}:Leaf){
  const sizes=[r-.041,r-.09,r*.72,r*.5,r*.32,.142],rise=(i:number)=>-.006+.021*Math.sin(i/5*Math.PI/2)
  // Height of the crown under a part, so that nothing floats or sinks.
  const z=(x:number,y:number)=>{
    const q=Math.max(Math.abs(x),Math.abs(y),Math.hypot(x,y)-.13)
    const i=sizes.findIndex(s=>s<=q)
    if(i<0)return rise(5)
    if(!i)return rise(0)
    return rise(i)+(rise(i-1)-rise(i))*(q-sizes[i])/(sizes[i-1]-sizes[i])
  }
  b.at(at,()=>{
    // A shallow crown carries the pressure. The rim is a machined frame.
    b.strip(loop(r+.004,-.03),loop(r,-.006),m.nickel,'metal')
    // The bore between the seal and the leaf, which stands in shadow.
    b.strip(loop(r+.0032,.0312,.283),loop(r+.0032,.004,.283),0x8b8f8e,'metal')
    b.strip(loop(r+.0032,.004,.283),loop(r+.0008,-.012,.25),0x3b3f41,'rubber')
    b.strip(loop(r,-.006),loop(r-.006,0),0xb2b4b1,'metal')
    b.strip(loop(r-.006,0),loop(r-.036,0),0xa7aaa7,'metal')
    b.strip(loop(r-.036,0),loop(r-.041,-.006),0x6c7071,'metal')
    b.lining(sizes.map((q,i)=>loop(q,rise(i),Math.min(q,.23+.02*i))),color,'metal')
  })
  b.fitting(name,at,2*r,2*r,()=>{
    const on=(x:number,y:number,draw:(p:XYZ)=>void,lift=0)=>draw([x,y,z(x,y)+lift])
    const text=(x:number,y:number,h:number,words:string,ink:Paint=printed)=>b.detail(()=>{
      const {runs,width}=script(words)
      sew(b,runs,(u,v)=>{const X=x+(u-width/2)*h,Y=y+(v-.5)*h;return [X,Y,z(X,Y)+.0009]},h*.17,.0001,ink,'paint')
    })
    b.at([0,0,rise(5)],()=>porthole(b,shaded))
    on(0,-r*.55,p=>opener(b,p),.0012)
    on(r*.52,-r*.42,p=>crank(b,p))
    on(-r*.5,-r*.46,p=>equalizer(b,p))
    text(r*.52-.056,-r*.42-.088,.012,'OPEN');text(r*.52+.057,-r*.42-.088,.012,'CLOSE')
    text(-r*.5,-r*.46+.068,.012,'MPEV');text(-r*.5,-r*.46-.066,.0085,'EQUALIZE BEFORE OPENING',marking)
    text(0,r*.66,.036,name)
    on(-r*.42,r*.42,p=>placard(b,p,'CLOSING HATCH',['1. CLEAR THE SEAL AREA','2. LOWER LEAF ON GUIDES','3. TURN CRANK TO CLOSE','4. LATCH DOWN AND CHECK']),.0035)
    on(r*.42,r*.42,p=>placard(b,p,'OPENING HATCH',['1. READ DELTA PRESSURE','2. EQUALIZE WITH MPEV','3. LATCH UP','4. TURN CRANK TO OPEN']),.0035)
    // Rub strips that keep the leaf off its tracks, two pull tabs and the
    // glow spots that mark the hatch when the lights fail.
    for(const s of pair){
      b.box([s*(r-.021),0,.0012],[.018,r*1.1,.004],0xd7d5ca,'polymer',.0016)
      on(s*r*.74,r*.12,p=>pad(b,p,.038,.05,0xcfc9b6),.0004)
      b.detail(()=>{
        for(const t of [-.36,0,.36])screw(b,s*(r-.021),t*r,.0032,.0034)
        for(const [x,y] of [[.27,.76],[.72,-.05]])on(s*r*x,r*y,p=>b.disc(p,.0165,.0024,0xc7cf8a,'soft',20))
      })
    }
    b.detail(()=>{
      for(const [i,p] of loop(r-.021,.0002).entries())if(i%4===2)stud(b,...p,.0046,i)
    })
  })
}
