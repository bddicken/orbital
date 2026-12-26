import {Color} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {sheet} from './flexible'
import {annulus,turned} from './rings'
import {inscription,net,parcel,sides,strap,tan} from './service-wall'

export interface Load {
  at:[x:number,y:number]
  size:[w:number,h:number,d:number]
  tint:Paint
  note?:string[]
  angle?:number
}
// Parcels behind an elastic net. The cord follows the tallest parcel at
// each point and dips into the gaps between them.
export function nettedStowage(b:Build,at:XYZ,w:number,h:number,loads:Load[],serial:number){
  b.fitting('Netted stowage',at,w,h,()=>{
    for(const [i,{at:[x,y],size:[pw,ph,d],tint,note,angle}] of loads.entries())
      parcel(b,[x,y,.002],pw,ph,d,tint,serial*10+i,angle??0,note)
    net(b,w,h,.075,(x,y)=>{
      let z=.016
      for(const {at:[px,py],size:[pw,ph,d]} of loads){
        // Look a little inside the outline, so the cord bridges the hem.
        const u=.9*((Math.abs(x-px)/(pw*.5))**6+(Math.abs(y-py)/(ph*.5))**6)**(1/6)
        const rise=u<.7?1:u<.96?1-.14*((u-.7)/.26)**2:u<1.25?.86*(1-((u-.96)/.29)**1.5):0
        z=Math.max(z,d*rise*1.05+.013*rise)
      }
      const edge=Math.min(1,Math.min(w*.5-Math.abs(x),h*.5-Math.abs(y))/.03)
      return .012+(z-.012)*Math.sqrt(Math.max(0,edge))
    })
  })
}

// Marker pouch: a bound mesh pocket with pens standing in it.
export function penPouch(b:Build,at:XYZ,serial:number,angle=0){
  const r=new Random(serial*2797+5)
  b.fitting('Pen pouch',at,.14,.26,()=>b.at([0,0,0],()=>{
    b.box([0,0,.003],[.118,.2,.006],0x242526,'soft',.002)
    const deep=(u:number,v:number)=>.007+.021*(1-(2*u-1)**4)*(.7+.3*v)
    const rows=Array.from({length:6},(_,j)=>{
      const v=j/5
      return Array.from({length:9},(_,i):XYZ=>[-.054+.108*i/8,-.094+.108*v,deep(i/8,v)])
    })
    for(let j=1;j<6;j++)for(let i=1;i<9;i++)b.quad(rows[j-1][i-1],rows[j-1][i],rows[j][i],rows[j][i-1],0x303233,'soft')
    b.detail(()=>{
      for(let i=0;i<=9;i++)b.cable(rows.filter((_,j)=>j%2===1||j===0).map(row=>{
        const u=i/9
        return [-.054+.108*u,row[0][1],deep(u,(row[0][1]+.094)/.108)+.0006] as XYZ
      }),.0006,0x5a5d5e,'soft',3,3)
      for(let j=0;j<=8;j++){
        const y=-.094+.108*j/8
        b.cable([0,.25,.5,.75,1].map((u):XYZ=>[-.054+.108*u,y,deep(u,j/8)+.0008]),.0006,0x5a5d5e,'soft',7,3)
      }
    })
    const hem=(path:XYZ[])=>b.cable(path,.0037,tan,'soft',18,7)
    hem(rows[5])
    hem([[-.057,.1,.005],[-.058,0,.007],[-.057,-.092,.008],[0,-.098,.01],[.057,-.092,.008],[.058,0,.007],[.057,.1,.005],[0,.102,.005],[-.057,.1,.005]])
    const colors=[0xc13429,0x2f8a4b,0x1b1d1f,0xe3cf3c,0x2a62a6,0xd77a26,0x1b1d1f]
    for(let i=0;i<7;i++){
      const x=-.042+i*.014,y=.028+r.range(-.012,.022),lean=r.range(-.1,.1),fat=i%3!==1
      b.at([x,y,.0125],()=>{
        const q=fat?.0058:.0044
        b.rod([0,-.035,0],[0,.018,0],q,fat?0xe7e4d9:0x2a2c2f,'polymer',10)
        b.rod([0,.018,0],[0,.052,0],q*1.1,colors[i],'polymer',12)
        b.rod([0,.052,0],[0,.055,0],q*.8,colors[i],'polymer',8)
        b.detail(()=>b.box([0,.036,q*1.2],[.0024,.03,.0022],colors[i],'polymer'))
      },[0,0,lean])
    }
    b.box([0,-.05,.0285],[.034,.013,.0014],tan,'soft')
    b.detail(()=>inscription(b,[0,-.05,.0296],.031,.0105,['СМ '+(410+serial)],0xd8c49d))
  },[0,0,angle]))
}

// Ring-bound procedures. Cover, page block and rings are separate, and
// the free corner of the top cover lifts a little.
function binder(b:Build,w:number,h:number,tint:Paint,lines:string[],serial:number){
  const r=new Random(serial*811+3)
  b.box([0,0,.0015],[w,h,.003],tint,'polymer',.001)
  for(let i=0;i<4;i++)b.at([.005+r.range(-.002,.002),r.range(-.002,.002),.0055+i*.0042],()=>
    b.box([0,0,0],[w-.016,h-.012,.0039],[0xece9de,0xe2dfd3][i%2],'soft'),[0,0,r.range(-.008,.008)])
  const front=(u:number,v:number):XYZ=>[(u-.5)*w,(v-.5)*h,.0228+.011*(u*(1-v))**3]
  sheet(b,8,8,front,tint,'polymer')
  inscription(b,[0,h*.16,.0238],w*.8,lines.length*.017,lines,tint)
  b.detail(()=>inscription(b,[-w*.12,h*.4,.0236],w*.6,.0115,['МКС  •  БОРТОВАЯ ДОКУМЕНТАЦИЯ'],tint))
  for(const s of sides){
    b.at([-w*.5+.012,s*h*.3,.012],()=>b.hoop([0,0,0],.0145,.0014,m.silver,'metal',20),[Math.PI/2,0,0])
    b.disc([-w*.5+.012,s*h*.3,.0236],.0034,.0008,m.black,'rubber',12)
  }
}
export function emergencyBooks(b:Build,at:XYZ){
  b.fitting('Emergency books',at,.4,.3,()=>{
    b.box([0,-.125,.03],[.37,.006,.06],m.aluminum,'metal')
    b.box([0,-.113,.0585],[.37,.026,.003],m.aluminum,'metal')
    const books:[number,number,Paint,string[]][]=[[-.1,.02,0xb5372a,['*НЕШТАТНЫЕ','*СИТУАЦИИ']],[.095,-.016,0x3f76a5,['*СИСТЕМЫ','*СЛУЖЕБНОГО','*МОДУЛЯ']]]
    for(const [i,[x,a,tint,lines]] of books.entries())b.at([x,.002,.006],()=>{
      binder(b,.168,.226,tint,lines,i+3)
      if(i===0)b.at([.008,.012,-.004],()=>b.box([0,0,0],[.17,.226,.006],0x4e8d58,'polymer',.001))
    },[.07,0,a])
    strap(b,[[-.2,-.052,.002],[-.186,-.052,.028],[-.1,-.052,.034],[.095,-.052,.033],[.186,-.052,.028],[.2,-.052,.002]],.024,tan,false,.52)
  })
}

// Soft equipment case. The dark zip tape follows the shoulder all the
// way around, with a bar handle on top and a stencilled face.
export function kitCase(b:Build,at:XYZ,w:number,h:number,d:number,tint:Paint,lines:string[],serial:number,angle=0){
  const r=new Random(serial*1709+29),a=r.range(0,TAU),c=r.range(0,TAU)
  b.fitting('Soft equipment case',at,w,h,()=>b.at([0,0,0],()=>{
    const n=40,ring=(scale:number,z:number,slack:number)=>Array.from({length:n},(_,i):XYZ=>{
      const t=TAU*i/n,x=Math.cos(t),y=Math.sin(t),k=1/Math.pow(Math.abs(x)**7+Math.abs(y)**7,1/7)
      const fold=slack*(.004*Math.sin(5*t+a)+.003*Math.sin(11*t+c))
      return [x*k*(w*.5*scale+fold),y*k*(h*.5*scale+fold),z+fold*.6]
    })
    b.loft([ring(.97,0,.2),ring(1,.02,.6),ring(1.006,d*.5,1.3),ring(1,d*.86,.8),ring(.985,d*.955,.3),ring(.95,d,.2)],tint,'soft')
    // The front panel is its own sheet, loose between the tapes.
    const face=(u:number,v:number):XYZ=>{
      const x=u*2-1,y=v*2-1,slack=(1-x**4)*(1-y**4)
      // Round the corners of the sheet to match the shoulder.
      const k=Math.max(Math.abs(x),Math.abs(y))/Math.max(1e-6,(Math.abs(x)**7+Math.abs(y)**7)**(1/7))
      return [x*k*w*.478,y*k*h*.478,d*.995+slack*(.018+.0032*Math.sin(7*x+3*y+a)+.0026*Math.sin(11*y-5*x+c)+.0018*Math.sin(19*x+6*y+c))]
    }
    // A stiff label bridges the ripples of the cloth below it.
    const crest=(x:number,y:number,lw:number,lh:number)=>{
      let z=0
      for(let i=0;i<=8;i++)for(let j=0;j<=6;j++)z=Math.max(z,face((x+(i/8-.5)*lw)/(w*.956)+.5,(y+(j/6-.5)*lh)/(h*.956)+.5)[2])
      return z+.0012
    }
    sheet(b,14,10,face,tint,'canvas')
    const zip=ring(.992,d*.9,.4)
    b.cable([...zip,zip[0]],.0068,0x34302b,'soft',n+8,5)
    b.detail(()=>{
      const teeth=ring(.984,d*.925,.4)
      b.cable([...teeth,teeth[0]],.0022,m.nickel,'metal',n,3)
    })
    const [zx,zy,zz]=zip[4]
    b.box([zx,zy,zz+.008],[.018,.011,.008],m.nickel,'metal',.002)
    b.cable([[zx,zy,zz+.01],[zx+.004,zy-.02,zz+.017],[zx,zy-.045,zz+.012]],.0026,0x2b2b2b,'soft',8,6)
    for(const s of sides){
      strap(b,[[s*w*.3,-h*.5,d*.4],[s*w*.3,-h*.49,d*.93],[s*w*.3,-h*.36,d+.02],[s*w*.3,h*.36,d+.02],[s*w*.3,h*.49,d*.93],[s*w*.3,h*.5,d*.4]],.026,0x4a443b,true,s>0?.62:0)
    }
    b.cable([[-.07,h*.35,d+.012],[-.06,h*.36,d+.045],[0,h*.365,d+.053],[.06,h*.36,d+.045],[.07,h*.35,d+.012]],.009,0x3a362f,'soft',18,9)
    // Dark cloth carries its stencil on a white patch.
    const pale=new Color(tint).getHSL({h:0,s:0,l:0}).l>.38,wide=Math.min(.24,w*.45),tall=lines.length*.021
    const top=crest(0,.02,wide+.012,tall+.01),low=crest(-w*.02,-h*.24,.085,.04)
    b.box([0,.02,top-.0025],[wide+.012,tall+.01,.005],pale?tint:0xd9d5c8,'soft',.001)
    inscription(b,[0,.02,top+.0007],wide,tall,lines,pale?tint:0xe6e2d5,true)
    cover(b,[-w*.02,-h*.24,low],.085,.04,.005,m.tape,'soft',.003)
    inscription(b,[-w*.02,-h*.24,low+.0007],.076,.033,['ИНВ. № 00'+(41230+serial*17),'СМ  '+(420+serial)],0xe4e1d3,true)
  },[0,0,angle]))
}

export function bungee(b:Build,from:XYZ,to:XYZ,sag=.01){
  const mid=(t:number):XYZ=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t-sag*4*t*(1-t),from[2]+(to[2]-from[2])*t]
  b.cable([0,.25,.5,.75,1].map(mid),.0036,0xd9d6ca,'braid',20,8)
  for(const p of [from,to]){
    b.sphere(p,[.007,.007,.007],0x1f2021,'polymer')
    b.disc([p[0],p[1],p[2]-.008],.011,.008,m.nickel,'metal',14)
  }
}

// Unrolled tool wrap. Turned handles stand in sewn pockets and the flap
// ties back over the bits.
export function toolRoll(b:Build,at:XYZ){
  const cloth=0x4b5340,w=.35
  b.fitting('Tool roll',at,w,.3,()=>{
    b.box([0,-.005,.004],[w,.27,.008],cloth,'soft',.003)
    const n=8,pitch=(w-.03)/n
    const point=(u:number,v:number):XYZ=>{
      const t=u*n,swell=Math.abs(Math.sin(Math.PI*t))**.7
      return [-(w-.03)*.5+u*(w-.03),-.135+v*.125,.009+.0125*swell*(.55+.45*v)]
    }
    sheet(b,n*5,3,point,0x59624b,'canvas')
    b.detail(()=>{
      for(let i=0;i<=n;i++){
        const x=-(w-.03)*.5+i*pitch
        b.rod([x,-.133,.0095],[x,-.012,.0095],.0009,0xb4a97f,'soft',4)
      }
      b.cable(Array.from({length:33},(_,i)=>point(i/32,1)),.0019,0xb4a97f,'soft',32,5)
    })
    const kinds:[number,Paint,Paint|undefined,number][]=[[.105,0xb9352a,0xe6c64a,.0092],[.088,0xb9352a,0xe6c64a,.0082],[.12,0x20262d,0x2f78b9,.0102],
      [.078,0x20262d,0x2f78b9,.0075],[.096,0xd8a12f,undefined,.0088],[.11,0x3b7a51,undefined,.0094],[.07,0x20262d,0xb9352a,.007],[.1,m.nickel,undefined,.006]]
    for(const [i,[l,tint,grip,r]] of kinds.entries()){
      const x=-(w-.03)*.5+(i+.5)*pitch,y0=-.03
      b.at([x,y0,.0165],()=>{
        b.rod([0,-.06,-.0075],[0,.004,0],r*.36,m.silver,'metal',10)
        b.at([0,0,0],()=>turned(b,[0,0,0],i===7?[[r*.7,0],[r*.7,l],[r*1.25,l+.004],[r*1.25,l+.016],[r*.6,l+.02],[.0001,l+.02],[.0001,0]]:
          [[r*.55,0],[r*.72,.004],[r*.72,.014],[r,.024],[r,l*.72],[r*.9,l*.86],[r*.93,l*.96],[r*.7,l],[.0001,l],[.0001,0]],tint,i===7?'machined':'polymer',14),[-Math.PI/2,0,0])
        if(grip)for(let k=0;k<6;k++){
          const a=TAU*k/6
          b.rod([r*.95*Math.cos(a),.028,r*.95*Math.sin(a)],[r*.95*Math.cos(a),l*.7,r*.95*Math.sin(a)],r*.17,grip,'rubber',6)
        }
      },[0,0,.02*Math.sin(i*3.1)])
    }
    strap(b,[[-w*.5-.012,.028,.004],[-w*.5+.012,.028,.024],[0,.028,.029],[w*.5-.012,.028,.024],[w*.5+.012,.028,.004]],.016,tan,false,.88)
    cover(b,[0,-.1,.0235],.09,.02,.002,m.tape,'soft',.002)
    inscription(b,[0,-.1,.0241],.082,.0155,['*ОТВЁРТКИ  •  КЛЮЧИ'],0xe4e1d3)
  })
}

// Rolls of tape threaded on a cord between two hooks.
export function tapeRolls(b:Build,at:XYZ){
  b.fitting('Tape rolls',at,.4,.14,()=>{
    const rolls:[number,number,number,Paint,Paint][]=[[-.12,.052,.024,0xa9adaa,0xc5a678],[-.02,.044,.019,0xc88a2b,0xe5e0d2],[.072,.048,.03,0x23272b,0xc5a678],[.15,.036,.018,0xe9e6da,0x8a6e4c]]
    for(const [x,r,h,tint,core] of rolls)b.at([x,0,.004],()=>{
      annulus(b,[0,0,h],r,r*.63,h,tint,'polymer',30)
      annulus(b,[0,0,h+.0004],r*.65,r*.56,h,core,'soft',26)
      b.at([0,0,0],()=>b.box([r*.99,.012,h*.5],[.003,.024,h*.96],tint,'polymer'),[0,0,.6])
    },[0,0,x*9])
    b.cable([[-.185,.02,.008],[-.12,.008,.03],[-.02,.005,.026],[.072,.006,.036],[.15,.008,.026],[.195,.02,.008]],.0036,0xd9d6ca,'braid',26,7)
    for(const s of sides)b.disc([s*.19-.0*s+.003,.02,.005],.011,.01,m.nickel,'metal',14)
  })
}
