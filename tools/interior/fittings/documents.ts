import {Vector3} from 'three'
import {listCard} from '../atlas'
import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {engrave} from './engraving'
import {sheet,type Point} from './flexible'
import {dash,head,spot,stud} from './small'

const sides=[-1,1],white=0xf4f3ec
export type Paper='sleeve'|'flipbook'|'clipboard'|'taped'

// Height of whatever has already been built at a place on a wall, so that
// a page lies on it. Ignores anything standing further out than the limit.
function resting(b:Build,w:number,h:number,limit:number){
  const inverse=b.matrix.clone().invert(),p=[new Vector3(),new Vector3(),new Vector3()]
  const points:[number,number][]=[]
  for(let i=0;i<5;i++)for(let j=0;j<5;j++)points.push([(i/4-.5)*w,(j/4-.5)*h])
  let top=-Infinity
  const o=b.point([0,0,0]),reach=Math.hypot(w,h)/2+.35
  // Knobs and screws matter as well as the panel they are on.
  for(const {finish,positions,indices} of [b,...b.bays.values()].flatMap(g=>[...g.batches.values()])){
    if(finish==='lamp'||finish==='instrumentGlass')continue
    for(let i=0;i<indices.length;i+=3){
      const k=3*indices[i]
      if(Math.abs(positions[k]-o.x)>reach||Math.abs(positions[k+1]-o.y)>reach||Math.abs(positions[k+2]-o.z)>reach)continue
      for(let j=0;j<3;j++)p[j].fromArray(positions,3*indices[i+j]).applyMatrix4(inverse)
      for(const q of p)if(Math.abs(q.x)<w/2&&Math.abs(q.y)<h/2&&q.z<limit&&q.z>-.12)top=Math.max(top,q.z)
      const [a,c,d]=p,area=(c.x-a.x)*(d.y-a.y)-(c.y-a.y)*(d.x-a.x)
      if(Math.abs(area)<1e-8)continue
      for(const [x,y] of points){
        const u=((c.x-x)*(d.y-y)-(c.y-y)*(d.x-x))/area,v=((d.x-x)*(a.y-y)-(d.y-y)*(a.x-x))/area
        if(u<0||v<0||u+v>1)continue
        const z=u*a.z+v*c.z+(1-u-v)*d.z
        if(z<limit&&z>-.12)top=Math.max(top,z)
      }
    }
  }
  return top>-Infinity?top:0
}

// Spring clip of folded steel, as used to hold procedures to a rail.
function bulldog(b:Build,y:number,w:number,tint:Paint=m.nickel){
  b.at([0,y,.0025],()=>{
    b.loft([-1,1].map(s=>[[0,.006,.0062],[0,.0075,-.0008],[0,.002,-.0024],[0,-.0125,-.0013],[0,-.0125,.0022],[0,-.0005,.0046]].map(([,q,z]):XYZ=>[s*w/2,q,z])),tint,'metal')
    b.rod([-w*.36,.0125,.0052],[w*.36,.0125,.0052],.0021,m.silver,'metal',7)
    for(const s of sides){
      b.rod([s*w*.36,.0125,.0052],[s*w*.27,-.001,.0056],.0016,m.silver,'metal',6)
      b.rod([s*w*.13,.024,.0085],[s*w*.36,.0125,.0052],.0016,m.silver,'metal',6)
    }
    b.rod([-w*.13,.024,.0085],[w*.13,.024,.0085],.0016,m.silver,'metal',6)
  })
}
const page=(w:number,h:number,lift:(u:number,v:number)=>number):Point=>(u,v)=>[(u-.5)*w,(v-.5)*h,lift(u,v)]

/** A schedule in a clear sleeve, clipped at the top and on a lanyard. */
function sleeved(b:Build,kind:number){
  const w=.176,h=.243
  const curve=(u:number,v:number)=>.0028+.011*(1-v)**2.4+.0045*(1-v)*Math.sin(u*2.6+.4)
  sheet(b,6,9,page(w,h,curve),0xffffff,'laminate',listCard(kind))
  b.detail(()=>{
    // Welded rim and pocket opening of the sleeve
    const hem=(at:(t:number)=>[number,number],n:number)=>b.cable(Array.from({length:n+1},(_,i):XYZ=>{
      const [u,v]=at(i/n);return [(u-.5)*(w+.014),(v-.5)*(h+.014),curve(u,v)+.0002]
    }),.0011,0xd9dedd,'polymer',n*2,4)
    hem(t=>[0,t],6);hem(t=>[1,t],6);hem(t=>[t,0],4)
    sheet(b,6,9,page(w+.013,h+.013,(u,v)=>curve(u,v)-.0006),0xe6e9e6,'polymer',undefined,true)
  })
  bulldog(b,h/2+.001,.062)
  b.at([0,h/2+.029,0],()=>{
    stud(b,[0,0,-.0005],.0095,.0034,0x9aa09d,'metal',12)
    b.rod([0,0,.002],[0,0,.0105],.0035,m.silver,'metal',9)
    b.detail(()=>b.cable([[.0045,0,.0075],[.0035,-.0065,.0095],[-.0035,-.0065,.0095],[-.0045,0,.0075],[0,.0045,.0065],[.0045,0,.0075]],.0009,m.silver,'metal',12,4))
  })
  b.detail(()=>b.cable([[.012,h/2-.005,.006],[.045,h/2+.012,.0075],[.071,h/2-.018,.0095],[.086,h/2-.075,.012],[.098,h/2-.128,.007],[.093,h/2-.17,.0045]],.0014,0xc4731d,'soft',18,5))
  b.detail(()=>b.rod([.093,h/2-.168,.0045],[.0905,h/2-.232,.0055],.0036,0x23559b,'polymer',8))
}

/** Bound procedures, turned over the rings at the top. */
function flipbook(b:Build,kind:number){
  const w=.158,h=.205
  cover(b,[0,0,.0032],w+.012,h+.022,.0028,0x3c5a4b,'polymer',.006)
  const leaf=(k:number,color:Paint=white)=>b.box([Math.sin(k*2.3)*.0012,-.004+Math.cos(k*1.7)*.0012,.0042+k*.0013],[w,h,.0012],color,'soft')
  for(let k=0;k<7;k++)leaf(k,k%3===1?0xe3e2d8:white)
  const curl=(u:number,v:number)=>.0147+.017*(1-v)**4*(.35+.65*u)+.0012*Math.sin(5*v)
  sheet(b,6,9,(u,v)=>[(u-.5)*w,(v-.5)*h-.004,curl(u,v)],0xffffff,'print',listCard(kind))
  for(const [i,color] of [0xd2a53a,0x5b88a8,0xb4523f].entries())
    b.box([w/2+.0045,h*.28-i*.036,.0065+i*.0014],[.015,.028,.0009],color,'polymer')
  const top=h/2-.0055
  b.detail(()=>{
    for(let i=0;i<11;i++){
      const x=(i-5)*.0138
      spot(b,[x,top-.004,curl(.5,.97)+.0004],.0021,0x3a3835,'rubber',6)
      b.cable([[x,top-.004,.009],[x,top-.004,.0175],[x,top+.0045,.0205],[x,top+.013,.0135],[x,top+.013,.002],[x,top+.0045,-.0006]],.0011,m.gun,'metal',9,4)
    }
    engrave(b,[0,-h/2-.0068,.0036],'БОРТОВАЯ ДОКУМЕНТАЦИЯ',0x6f8f7e,.0062,w)
  })
  // Webbing keeper across the lower corner stops the pages from fanning.
  for(const s of sides){
    b.box([s*(w/2+.0135),-h*.3,.0035],[.016,.021,.007],0x2b2e30,'polymer',.002)
    b.detail(()=>head(b,s*(w/2+.0155),-h*.3,.007,.0033,s))
  }
  b.box([0,-h*.3,.0252],[w+.03,.0115,.0012],0x45484a,'soft')
  b.detail(()=>{for(const s of sides)b.quad([s*(w/2+.015),-h*.3-.0057,.0252],[s*(w/2+.017),-h*.3-.0057,.007],[s*(w/2+.017),-h*.3+.0057,.007],[s*(w/2+.015),-h*.3+.0057,.0252],0x45484a,'soft')})
}

/** A4 board with a lever clip, several pages and a tethered pencil. */
function clipboard(b:Build,kind:number){
  const w=.214,h=.302
  cover(b,[0,0,.0046],w+.018,h+.034,.0038,0x8b6a43,'polymer',.013)
  for(const [k,[dx,dy]] of [[.0012,-.0011],[-.0016,.0008],[.0009,.0014]].entries())
    b.box([dx,-.007+dy,.0054+k*.0009],[w-.004,h-.006,.0008],k===1?0xe4e3d9:white,'soft')
  const rise=(u:number,v:number)=>.0079+.0135*(1-v)**5*u**1.4+.0016*Math.sin(3.4*v+1.1*u)*(1-v)
  sheet(b,7,10,(u,v)=>[(u-.5)*(w-.004),(v-.5)*(h-.006)-.007,rise(u,v)],0xffffff,'print',listCard(kind))
  b.at([0,h/2-.004,0],()=>{
    b.box([0,.006,.0078],[.112,.031,.0065],m.nickel,'metal',.0022)
    b.box([0,-.0095,.0102],[.118,.0055,.0045],m.silver,'metal',.0015)
    b.rod([-.05,.0125,.0125],[.05,.0125,.0125],.0045,m.silver,'metal',10)
    b.at([0,.0125,.0125],()=>b.box([0,-.011,.0035],[.046,.026,.0016],m.silver,'metal',.0007),[.3,0,0])
    b.detail(()=>{for(const s of sides)stud(b,[s*.043,.0015,.0108],.0042,.0018,m.aluminum,'metal',9)})
  })
  b.detail(()=>{
    b.rod([w/2-.004,-.075,.0125],[w/2+.0015,.052,.0135],.0037,0xc89a2c,'paint',6)
    b.rod([w/2-.0044,-.0855,.0124],[w/2-.004,-.075,.0125],.0019,0xd9b98c,'paint',6)
    b.rod([w/2+.0015,.052,.0135],[w/2+.002,.0585,.0136],.0039,m.aluminum,'metal',8)
    b.cable([[w/2+.0018,.056,.0135],[w/2+.012,.083,.017],[w/2-.002,.114,.018],[w/2-.026,h/2-.004,.012]],.0011,0x393c3e,'soft',14,4)
    // Hook-and-loop squares hold the board to the panel behind.
    for(const s of sides)b.box([s*w*.36,-h*.4,.0004],[.03,.03,.0018],0x35383a,'soft')
  })
}

/** A page stuck up with polyimide tape. Its free corners have curled. */
function taped(b:Build,kind:number){
  const w=.186,h=.257
  const curl=(u:number,v:number)=>.0012+.03*Math.max(0,1-v*3.4)**2*(u*.75+.25)+.019*Math.max(0,1-(1-v)*5)**2*Math.max(0,u*3-2)**2+.0022*Math.sin(4.4*v+2*u)**2
  sheet(b,9,12,(u,v)=>[(u-.5)*w-.012*Math.max(0,1-v*3.4)**2*(u-.5),(v-.5)*h+.011*Math.max(0,1-v*3.4)**2,curl(u,v)],0xffffff,'print',listCard(kind))
  b.detail(()=>{
    for(const [x,y,a,l] of [[-w/2+.011,h/2-.011,.76,.052],[w*.1,h/2-.004,.05,.047],[-w/2+.003,-h*.1,1.54,.049],[w/2-.003,.012,1.6,.047]]){
      b.at([x,y,.0068],()=>{
        b.quad([-l/2,-.0095,-.0022],[l/2,-.0095,-.0022],[l/2,.0095,-.0022],[-l/2,.0095,-.0022],0xb9752a,'polymer')
        for(const s of sides)for(let i=0;i<3;i++)dash(b,s*l/2,(i-1)*.0062,-.0021,.0022,.0041,0xa9671f,'polymer')
      },[0,0,a])
    }
    for(const x of [-.062,.062])spot(b,[x-.01,h/2-.0085,.0034],.0028,0x55534c,'rubber',8)
  })
}

const sizes:Record<Paper,[number,number]>={sleeve:[.19,.3],flipbook:[.19,.24],clipboard:[.24,.34],taped:[.19,.26]}
/** Fastens one document to the surface found behind the given place. */
export function pinned(b:Build,at:XYZ,kind:Paper,page:number,angle=0){
  const [w,h]=sizes[kind]
  b.at(at,()=>{
    const z=resting(b,w*.94,h*.94,.03)
    b.fitting('Papers',[0,0,z+.0006],w,h,()=>{
      if(kind==='sleeve')sleeved(b,page)
      else if(kind==='flipbook')flipbook(b,page)
      else if(kind==='clipboard')clipboard(b,page)
      else taped(b,page)
    })
  },[0,0,angle])
}
