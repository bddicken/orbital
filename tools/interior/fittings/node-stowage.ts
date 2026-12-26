import {CatmullRomCurve3,Vector3} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {cover,grab,latch,metal as m,screw} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {pad,webbing} from './restraints'
import {sheet} from './flexible'
import {line} from './lines'
import {marking,printed} from './node-panel'
import {script,write} from './thread'

const pair=[-1,1]

/** A strip of tape with a note in marker. One end has begun to lift. */
export function tapeNote(b:Build,p:XYZ,text:string,h=.011,turn=0,tint:Paint=0xe9e5d6,ink:Paint=printed){
  b.at(p,()=>b.detail(()=>{
    const w=h*(script(text).width+3),k=h*1.75
    sheet(b,8,1,(u,v)=>[(u-.5)*w,(v-.5)*k,.0005+.0035*Math.max(0,u-.95)**1.4*16],tint,'soft')
    write(b,[-.4*h,0,.0008],h,text,ink,{weight:.13,lift:.00015,slant:.8})
  }),[0,0,turn])
}

/** Height of the middle of a filled bag above its base. */
export const crown=(depth:number)=>.916*depth+.034
/** Elastic across a row of bags, riding over each and dipping between. */
export function lash(b:Build,y:number,z:number,half:number,bags:[number,number,number][],r=.0048){
  const path:XYZ[]=[[-half,y,z]]
  for(const [x,w,d] of bags)for(const [k,q] of [[-.475,.72],[-.37,.97],[0,1.01],[.37,.97],[.475,.72]])
    path.push([x+k*w,y+.006*Math.sin(11*x+9*k),z+crown(d)*q+.006])
  bungee(b,[...path,[half,y,z]],r)
}

/** Sewn tab on a cargo bag with its number written in marker. */
export function bagTag(b:Build,p:XYZ,text:string,turn=0){
  b.at(p,()=>{
    const w=.022*script(text).width+.026
    b.box([0,0,0],[w,.044,.011],0xf0ede2,'soft',.002)
    b.detail(()=>{
      write(b,[-.002,0,.0057],.022,text,0x24272b,{weight:.1,slant:.7,lift:.0003})
      for(const s of pair)b.box([0,s*.0185,.0057],[w-.008,.0008,.0005],0xb9b4a5,'soft')
    })
  },[0,0,turn])
}

/** One padded fabric door on a stowage rack: binding, zip, clear pocket. */
export function fabricDoor(b:Build,p:XYZ,w:number,h:number,seed:number,name:string,tint:Paint=0xb9bcb9){
  b.at(p,()=>{
    const r=new Random(4021+seed*911),phase=r.range(0,TAU),puff=r.range(.016,.034),s=r.pick(pair)
    const skin=(x:number,y:number,lift=0):XYZ=>{
      const slack=Math.max(0,(1-x**4)*(1-y**4))
      const crease=.0022*Math.sin(17*x+7*y+phase)+.0017*Math.cos(12*y-15*x+2*phase)
      return [w*.492*x,h*.488*y-.005*(1-x*x)*y**4,.006+lift+puff*slack+crease*(1.2-.7*slack)]
    }
    sheet(b,16,10,(u,v)=>skin(2*u-1,2*v-1),tint,'canvas')
    const ring:XYZ[]=[]
    for(const t of [1,-1]){
      for(let j=0;j<16;j++)ring.push(skin((j/8-1)*t,-t))
      for(let j=0;j<10;j++)ring.push(skin(t,(j/5-1)*t))
    }
    b.strip(ring.map(([x,y])=>[x,y,-.03]),ring,0x8e9290,'soft')
    // The zip runs just inside the binding on three sides.
    const zip=[[-.9,.82],[-.9,-.84],[-.6,-.9],[.6,-.9],[.9,-.84],[.9,.82]].map(([x,y])=>skin(x,y,.0016))
    b.cable(zip,.0024,0x4d5356,'rubber',34,5)
    const slider=skin(s*.9,-.2,.0035)
    b.box(slider,[.009,.015,.005],m.nickel,'metal',.0015)
    webbing(b,[slider[0]-s*.004,slider[1]-.024,slider[2]+.003],.036,.008,Math.PI/2+.2*s,0x2f577f,.002)
    // Clear pocket with the contents list, held by a sewn edge.
    const u=.2*s,at=(a:number,c:number,l:number)=>skin(u+a*.105/(w*.5),.12+c*.062/(h*.5),l)
    sheet(b,12,8,(a,c)=>at(2*a-1,2*c-1,.0034),0xf1efe6,'soft')
    b.detail(()=>{
      const edge=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].flatMap(([x,y],i,all)=>i===4?[at(x,y,.0036)]:
        [0,.33,.66].map(t=>at(x+(all[i+1][0]-x)*t,y+(all[i+1][1]-y)*t,.0036)))
      b.cable(edge,.0011,0x6b7376,'soft',22,5)
      const [x,y]=at(0,0,0),z=Math.max(at(0,0,.0054)[2],at(-.8,.6,.0054)[2],at(.8,.6,.0054)[2],at(-.8,-.7,.0054)[2])
      write(b,[x,y+.034,z],.0165,name,0x1f4d7c,{weight:.19,lift:.0002})
      b.box([x,y+.019,z],[.17,.0012,.0003],printed)
      const list=['P/N '+(33101+seed*173),'QTY '+(1+seed%6)+'   LOC '+(seed+1)+'A','BAR '+(400210+seed*37)]
      for(const [i,text] of list.entries())write(b,[x-.082,y+.006-i*.0165,z],.0092,text,printed,{align:'left',lift:.00015})
      for(const x of [-.55,.55]){
        const q=skin(x,.9,.002)
        b.at(q,()=>pad(b,[0,0,0],.05,.02,0x8f9596))
      }
    })
  })
}

/** Portable fire extinguisher in its open bracket, with a spare cone. */
export function extinguisher(b:Build,p:XYZ){
  b.at(p,()=>{
    const red=0xa82a20,steel=0xb9bcba
    b.at([0,0,.078],()=>{
      turned(b,[0,0,0],[[0,-.2],[.03,-.2],[.058,-.18],[.067,-.15],[.067,.12],[.058,.15],[.03,.168],[.022,.176],[.022,.196],[0,.196]],red,'paint',36)
      turned(b,[0,0,.02],[[.0676,-.045],[.0676,.035],[.0675,.035],[.0675,-.045]],0xe8e5da,'polymer',36)
      b.disc([0,0,.21],.026,.03,steel,'metal',22)
      turned(b,[0,0,.226],[[.013,0],[.016,.012],[.024,.06],[.0275,.082],[.0255,.082],[.021,.06],[.01,.012],[0,.01],[0,0]],0x23262a,'polymer',24)
      b.box([.031,0,.205],[.05,.02,.012],m.black,'polymer',.004)
    },[-Math.PI/2,0,0])
    b.at([0,-.012,.1465],()=>b.detail(()=>{
      write(b,[0,.012,.0004],.0135,'FIRE',red,{weight:.2,lift:.0002})
      write(b,[0,-.006,.0004],.0062,'EXTINGUISHER',printed,{lift:.0002})
      write(b,[0,-.018,.0004],.0055,'CO2  2.7 KG',printed,{lift:.0002})
    }))
    for(const y of [-.12,.085]){
      const arc=Array.from({length:15},(_,i):XYZ=>{const a=Math.PI*(1.16-1.32*i/14);return [.0705*Math.cos(a),y,.078+.0705*Math.sin(a)]})
      for(const t of pair)b.cable(arc.map(([x,v,z]):XYZ=>[x,v+t*.008,z]),.0035,0x33454f,'soft',28,6)
      b.box([.052,y,.128],[.027,.029,.012],m.nickel,'metal',.003)
    }
    cover(b,[0,-.02,.014],.12,.33,.014,m.aluminum,'metal')
    b.detail(()=>{for(const s of pair)for(const t of [-.15,.11])screw(b,.047*s,t,.013,.0045)})
    b.disc([-.012,.152,.151],.0155,.008,steel,'metal',22)
    b.disc([-.012,.152,.1555],.0125,.001,0xecebe3,'paint',22)
    b.detail(()=>b.at([-.012,.152,.1563],()=>b.box([.004,0,0],[.011,.0014,.0006],red),[0,0,.8]))
  })
}

/** Elastic cargo net drawn over soft goods. `rise` is the height below it. */
export function net(b:Build,w:number,h:number,cols:number,rows:number,rise:(x:number,y:number)=>number,tint:Paint=0x33527a){
  const r=new Random(cols*911+rows)
  const node=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i):XYZ=>{
    const edge=i===0||j===0||i===cols||j===rows
    const x=w*(i/cols-.5)+(edge?0:r.range(-.012,.012)),y=h*(j/rows-.5)+(edge?0:r.range(-.012,.012))
    return [x,y,rise(x,y)]
  }))
  const run=(points:XYZ[],thick:number)=>{
    // Follow the load between knots instead of cutting through it.
    const path=points.flatMap((p,i)=>{
      if(!i)return [p]
      const q=points[i-1],x=(p[0]+q[0])/2,y=(p[1]+q[1])/2
      return [[x,y,Math.max((p[2]+q[2])/2,rise(x,y))] as XYZ,p]
    })
    b.cable(path,thick,tint,'soft',path.length*2,6)
  }
  for(const row of node)run(row,row===node[0]||row===node[rows]?.0052:.003)
  for(let i=0;i<=cols;i++)run(node.map(row=>row[i]),i&&i<cols?.003:.0052)
  b.detail(()=>{for(let j=1;j<rows;j++)for(let i=1;i<cols;i++)b.sphere(node[j][i],[.0056,.0056,.0048],tint,'soft')})
  for(const s of pair)for(const t of pair){
    const x=s*w/2,y=t*h/2,z=rise(x,y)
    line(b,[[x,y,z],[x+s*.012,y+t*.012,z*.7],[x+s*.02,y+t*.02,.022]],.0036,{jacket:'fabric',color:tint})
    b.at([x+s*.022,y+t*.022,.012],()=>{b.hoop([0,0,0],.012,.0032,m.silver,'metal',18);b.disc([0,0,-.008],.013,.006,m.aluminum,'metal',12)},[.5,.3*s,0])
  }
}

/** Hard drawer with a recessed pull, a card slot and two quarter-turns. */
export function drawer(b:Build,p:XYZ,w:number,h:number,name:string,serial:number,tint:Paint=0xaeb3b3){
  b.at(p,()=>{
    cover(b,[0,0,-.006],w,h,.03,m.iron,'metal')
    cover(b,[0,0,.012],w-.008,h-.008,.02,tint,'paint',.01)
    const g=Math.min(.12,w*.34)
    b.box([0,-h*.17,.0125],[g,h*.27,.0014],0x2c3236,'rubber')
    b.box([0,-h*.17+h*.1,.0195],[g+.006,.013,.017],m.aluminum,'metal',.004)
    const card=Math.min(w*.7,.22),size=Math.min(.0135,(card-.02)/script(name).width)
    b.box([0,h*.27,.0128],[card,.03,.002],0xe9e6da,'polymer',.001)
    b.detail(()=>{
      write(b,[0,h*.27,.0139],size,name,printed,{lift:.0002,weight:.18})
      for(const s of pair){
        latch(b,s*(w/2-.032),-h*.17,.012,s>0?Math.PI*.5:-Math.PI*.5,.0105)
        for(const t of pair)screw(b,s*(w/2-.013),t*(h/2-.013),.0115,.0034)
      }
      write(b,[w*.5-.045,h*.5-.02,.0124],.0072,'0'+(41+serial),marking,{lift:.0001})
    })
  })
}

/** Wide elastic with a hook at each end, bowed over whatever it holds. */
export function bungee(b:Build,path:XYZ[],r=.0042,tint:Paint=0x25476e){
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  line(b,path,r,{jacket:'tracer',color:tint})
  for(const t of [0,1]){
    const p=curve.getPointAt(t),d=curve.getTangentAt(t).multiplyScalar(t?1:-1)
    const q=p.clone().addScaledVector(d,.02)
    b.rod(p.toArray(),q.toArray(),r*1.55,m.black,'rubber',10)
    b.cable([q.toArray(),q.clone().addScaledVector(d,.012).toArray(),q.clone().addScaledVector(d,.016).add(new Vector3(0,0,-.008)).toArray(),
      q.clone().addScaledVector(d,.006).add(new Vector3(0,0,-.013)).toArray()],.0018,m.silver,'metal',9,6)
  }
}

/** DC converter on its cold plate: a finned case, handles and power leads. */
export function converter(b:Build,p:XYZ,w:number,h:number,name:string,serial:number){
  b.at(p,()=>{
    cover(b,[0,0,-.05],w,h,.02,0x9aa09f,'metal')
    cover(b,[0,0,0],w-.03,h-.03,.055,0xc3c6c2,'metal',.012)
    cover(b,[0,.1*h,.006],w-.075,h*.6,.007,0xd2d2ca,'paint',.008)
    for(const s of pair)grab(b,[s*(w/2-.034),.06*h,.0005],h*.52,.044,.0066,m.aluminum,true)
    const n=Math.round(w/.018)
    for(let i=0;i<n;i++)b.box([(i-(n-1)/2)*(w-.09)/n,h/2-.045,.008],[.004,.05,.018],0xb1b5b2,'metal')
    b.detail(()=>{
      const c=w-.05,k=h-.05
      for(const s of pair){
        for(let i=0;i<=6;i++)screw(b,(i/6-.5)*c,s*k/2,.0005,.0048)
        for(let i=1;i<5;i++)screw(b,s*c/2,(i/5-.5)*k,.0005,.0048)
      }
      write(b,[-.03,.17*h,.0063],.0225,name,printed,{lift:.0002,weight:.19})
      write(b,[-.03,.17*h-.031,.0063],.0105,'DC TO DC CONVERTER UNIT',printed,{lift:.0002})
      write(b,[-.03,.17*h-.05,.0063],.0085,'P/N R0'+(75410+serial*31)+'-2   S/N 00'+(12+serial),printed,{lift:.0002})
      b.box([w*.29,.19*h,.0063],[.062,.05,.0008],0xe6b92a)
      write(b,[w*.29,.19*h+.011,.0068],.0092,'WARNING',printed,{lift:.0002})
      write(b,[w*.29,.19*h-.006,.0068],.0072,'160 VDC',printed,{lift:.0002})
      ringBolts(b,[w*.29,-.02*h,.006],.021,6,.003)
      annulus(b,[w*.29,-.02*h,.009],.016,.009,.004,m.nickel,'metal',18)
    })
  })
}
