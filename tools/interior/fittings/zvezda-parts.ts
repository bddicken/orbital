import {BufferGeometry,Float32BufferAttribute,Matrix4,Shape,Vector2} from 'three'
import {Build,TAU,subdivide,type Rect,type Finish,type Paint,type XYZ} from '../mesh'
import type {SKRSContext2D} from '@napi-rs/canvas'
import {tile} from '../atlas'
import {cover,metal as m} from './mechanical'
import {inscription,legend} from './markings'
import {polygon,stamp} from './punch'
import {sheet} from './flexible'
import {roundRect} from './shell'
import {turned} from './rings'
import {toggle} from './ports'

const sides=[-1,1]
// Fastener head for panels that carry dozens of them: six bevelled
// sides round a flat with a darker socket.
const head=(()=>{
  const p:number[]=[],n:number[]=[],index:number[]=[]
  for(let i=0;i<6;i++){
    const a=TAU*i/6,x=Math.cos(a),y=Math.sin(a)
    p.push(x,y,0,x*.8,y*.8,1,x*.8,y*.8,1);n.push(x,y,.4,x,y,.4,0,0,1)
    const j=(i+1)%6
    index.push(i*3,j*3,j*3+1,i*3,j*3+1,i*3+1)
    if(i>1)index.push(2,(i-1)*3+2,i*3+2)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('normal',new Float32BufferAttribute(n,3));g.setIndex(index)
  return g
})()
const flat=(()=>{
  const g=new BufferGeometry(),p:number[]=[],n:number[]=[]
  for(let i=0;i<6;i++){p.push(Math.cos(TAU*i/6),Math.sin(TAU*i/6),0);n.push(0,0,1)}
  g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('normal',new Float32BufferAttribute(n,3))
  g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5])
  return g
})()
/** Countersunk screw or drilled hole, lying in the surface. */
export function flush(b:Build,x:number,y:number,z:number,r:number,color:Paint=m.nickel){
  b.piece(flat,new Matrix4().makeScale(r,r,1).setPosition(x,y,z+.0003),color,'metal')
}
// Low bead for tie posts and ball ends, a fraction of a full sphere.
export function bead(b:Build,p:XYZ,r:number,color:Paint=m.silver,finish:Finish='metal'){
  b.at(p,()=>turned(b,[0,0,0],[[r*.7,-r*.7],[r,0],[r*.7,r*.7],[0,r],[0,-r*.7]],color,finish,10))
}
export function screw(b:Build,x:number,y:number,z:number,r=.0045){
  b.piece(head,new Matrix4().makeScale(r,r,.0026).setPosition(x,y,z),m.nickel,'metal')
  if(r>.004)b.box([x,y,z+.0026],[r*1.25,r*.26,.0006],m.gun,'rubber')
}
// Finishes shared by the furniture of the living compartment. Beige
// cloth over the wall panels, enamel on the removable covers and a pale
// blue for everything electrical.
export const sm={cloth:0xcbbd97,enamel:0xd9c8a2,edge:0x8f8b78,olive:0x83855d,blue:0x86a6bb,slate:0x788893,
  wine:0x4a2129,brown:0x4b3634,orange:0xb8863f,deck:0x9a8884,pleat:0xe3bfb4,shelf:0xa3a68c}

// Artwork drawn at a comfortable size and stored at under two pixels per
// millimetre, which is all a hand-held sheet needs.
export function paper(id:string,w:number,h:number,draw:(g:SKRSContext2D)=>void,k=.68){
  return tile(id,Math.round(w*k),Math.round(h*k),g=>{g.scale(k,k);draw(g)})
}

// Swing-out pull in a pressed steel surround. Every removable panel in
// the module is held by a pair or more of these.
export function pull(b:Build,x:number,y:number,z:number,angle=0,k=1){
  b.at([x,y,z],()=>{
    cover(b,[0,0,.0026],.034*k,.05*k,.004,0x96938a,'metal',.006)
    b.box([0,0,.0029],[.021*k,.034*k,.0009],m.black,'rubber')
    b.box([0,.007*k,.0045],[.0145*k,.0165*k,.0033],m.silver,'metal')
    b.detail(()=>{
      b.box([0,-.009*k,.0037],[.0105*k,.012*k,.0011],m.tungsten,'metal')
      for(const s of sides)for(const t of sides)flush(b,s*.0125*k,t*.0208*k,.0026,.0025)
    })
  },[0,0,angle])
}

// Stamped location plate with the panel number and its barcode.
export function plate(b:Build,x:number,y:number,z:number,n:number,starboard=true,w=.066){
  cover(b,[x,y,z+.0014],w,w*.6,.0022,0xa9aba6,'metal',.004)
  b.decal([x,y,z+.0018],w*.95,w*.56,tile('Panel plate '+starboard,140,83,g=>{
    g.scale(.854,.854)
    g.fillStyle='#b7b9b4';g.fillRect(0,0,164,97)
    g.strokeStyle='#4c4f50';g.lineWidth=2;g.strokeRect(4,4,156,89)
    g.fillStyle='#23272b';g.font='20px Helvetica'
    g.fillText('СМ',10,27);g.fillText('SM',10,49)
    g.fillText(starboard?'Пр':'Л',134,27,22);g.fillText(starboard?'S':'P',137,49)
    g.fillStyle='#e8e8e2';g.fillRect(44,56,80,30)
    g.fillStyle='#1b1d20'
    for(let i=0,x=48;x<119;i++){const s=1+(i*5)%3;g.fillRect(x,59,s,24);x+=s+1.6+(i*7)%3}
  }))
  b.decal([x,y+w*.128,z+.0022],w*.36,w*.2,tile('Panel number '+n,50,28,g=>{
    g.fillStyle='#b7b9b4';g.fillRect(0,0,50,28);g.fillStyle='#23272b';g.font='25px Helvetica';g.textAlign='center'
    g.fillText(String(n),25,23,46)
  }))
}

// A flat plate with a generous corner radius and a rolled front edge.
export function slab(b:Build,p:XYZ,w:number,h:number,r:number,depth:number,color:Paint,finish:Finish='paint',steps=4,bevel=.003){
  b.at(p,()=>{
    const ring=(inset:number,z:number)=>roundRect(w-2*inset,h-2*inset,Math.max(.0005,r-inset),z,steps)
    b.strip(ring(0,-depth),ring(0,-bevel),color,finish)
    b.strip(ring(0,-bevel),ring(bevel,0),color,finish)
    stamp(b,polygon(ring(bevel,0)),0,0,color,finish)
  })
}

// Oval frame with an open middle.
export function bezel(b:Build,p:XYZ,w:number,h:number,r:number,lip:number,depth:number,color:Paint,finish:Finish='metal',steps=5){
  const v=Math.min(.002,lip*.25,depth*.3)
  const ring=(inset:number,z:number)=>roundRect(w-2*inset,h-2*inset,Math.max(.001,r-inset),z,steps)
  b.at(p,()=>{
    const rows=[ring(0,-depth),ring(0,-v),ring(v,0),ring(lip-v,0),ring(lip,-v),ring(lip,-depth)]
    for(let i=0;i<5;i++)b.strip(rows[i],rows[i+1],color,finish)
  })
}

// Dust screen. The pleated paper sits proud of a quilted cloth surround
// that is pressed on all round with hook tape. The pleats stop at the
// hem: light is stored per vertex, and ends tucked under it went black.
export function screen(b:Build,p:XYZ,w:number,h:number,seed=1,pleat:Paint=sm.pleat){
  b.at(p,()=>{
    const lip=.034,n=Math.max(8,Math.round((w-2*lip)/.0145))
    const x0=-w/2+lip*.7,pitch=(w-1.4*lip)/n,H=h/2-lip-.0005
    b.box([0,0,.003],[w-.02,h-.02,.006],0x9c6a62,'soft')
    for(let i=0;i<n;i++){
      const a=x0+i*pitch,c=a+pitch,mid=a+pitch*(.5+.07*Math.sin(i*2.3+seed))
      const lean=.0009*Math.sin(i*1.7+seed),front=.0185+.0016*Math.sin(i*.9+seed)
      b.quad([a,-H,.0095],[mid+lean,-H,front],[mid-lean,H,front],[a,H,.0095],pleat,'soft')
      b.quad([mid+lean,-H,front],[c,-H,.0095],[c,H,.0095],[mid-lean,H,front],pleat,'soft')
    }
    const base=subdivide(roundRect(w,h,.009,0,1),3)
    const row=(inset:number,z:number,k:number)=>base.map(([x,y],i):XYZ=>{
      const f=.0022*Math.sin(i*1.31+k*2+seed)+.0014*Math.sin(i*2.7-k+seed*3)
      return [x*(1-2*(inset+f)/w),y*(1-2*(inset+f)/h),z+(k>0&&k<4?f*1.6:0)]
    })
    b.loft([row(0,-.002,0),row(-.002,.016,1),row(.009,.027,2),row(.026,.026,3),row(lip,.008,4)],sm.orange,'soft')
    b.detail(()=>{
      for(const s of [.3,.72])b.cable([...row(lip*s,.0276,2),row(lip*s,.0276,2)[0]],.0007,0x8d4a12,'soft',base.length,4)
    })
  })
}

// Pale blue plate carrying two rows of screw-in fuses.
export function fuses(b:Build,p:XYZ,name:string,count=14,w=.166,h=.09){
  b.at(p,()=>{
    slab(b,[0,0,.013],w,h,.012,.013,sm.blue,'paint',3)
    b.box([-.35*w,.35*h,.0132],[w*.24,h*.14,.0012],m.ceramic,'soft')
    b.disc([-.05*w,.13*h,.0165],.0052,.008,m.silver,'metal',12)
    b.detail(()=>{
      inscription(b,[.1*w,.34*h,.0134],w*.42,h*.13,['ПРЕДОХРАНИТЕЛИ'],sm.blue)
      inscription(b,[.12*w,.05*h,.0134],w*.24,h*.13,[name],sm.blue)
      const n=count/2
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*w*.84/(n-1),y=-h*(.17+.2*j)
        b.piece(head,new Matrix4().makeScale(.0056,.0056,.003).setPosition(x,y,.013),m.silver,'metal')
        b.disc([x,y,.0163],.0036,.0016,(i*3+j)%7===2?0x6c5a2c:0xc9a24c,'metal',6)
      }
      for(const s of sides)for(const t of sides)screw(b,s*(w*.5-.008),t*(h*.5-.008),.013,.0028)
    })
  })
}

// Load switches behind a welded wire guard, as on the forward and aft
// distribution boards. Rows are labelled only by circuit number.
export function switchboard(b:Build,p:XYZ,w:number,h:number,name:string,columns:number,rows:number,first=1){
  b.at(p,()=>{
    slab(b,[0,0,.011],w,h,.014,.011,sm.blue,'paint',3)
    const top=h*.5-.024,dx=(w-.034)/columns,dy=(h-.052)/rows
    // The name hangs on the guard, where its top wire cannot hide it.
    b.detail(()=>caption(b,[0,top-.004,.0364],Math.min(w-.05,name.length*.0088+.012),.0125,name,'light'))
    for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const x=(i-(columns-1)/2)*dx,y=top-(j+.62)*dy
      toggle(b,[x,y,.011],.0044,(i*5+j*3+first)%6!==0,false)
      b.detail(()=>inscription(b,[x,y+dy*.42,.0114],dx*.62,.0078,[String(first+j*columns+i)],sm.blue))
    }
    for(const s of sides){
      b.rod([s*(w*.5-.009),-h*.5+.02,.034],[s*(w*.5-.009),top-.004,.034],.0032,sm.blue,'paint',8)
      for(const y of [-h*.5+.02,top-.004])b.rod([s*(w*.5-.009),y,.009],[s*(w*.5-.009),y,.0355],.0032,sm.blue,'paint',8)
    }
    for(let j=0;j<=rows;j++){
      const y=top-.004-(h-.044)*j/rows
      b.rod([-w*.5+.009,y,.034],[w*.5-.009,y,.034],.0026,sm.blue,'paint',7)
    }
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*(w*.5-.009),t*(h*.5-.009),.011,.0031)})
  })
}

// Square extruded rail on cast stand-offs. Local X or Y is its length.
export function extrusion(b:Build,p:XYZ,length:number,vertical=false,stand=.045,size=.026){
  b.at(p,()=>{
    b.box([0,0,0],[length,size,size],0xc3c5c0,'anodized',.003)
    for(const s of sides){
      const x=s*(length*.5-.021)
      b.box([x,0,-.002],[.046,size+.013,size+.011],sm.brown,'anodized',.004)
      b.box([x,0,-stand*.5-.006],[.026,size*.8,stand],sm.brown,'anodized')
      b.box([x,0,-stand-.002],[.06,size+.012,.007],sm.brown,'anodized')
      b.disc([x,0,size*.5+.0055],.0072,.004,m.silver,'metal',12)
      b.box([x,0,size*.5+.0077],[.011,.0017,.0009],m.black,'rubber')
      b.detail(()=>{
        for(const t of sides)screw(b,x+t*.024,0,-stand+.0015,.0036)
        b.box([s*(length*.5+.0008),0,0],[.0016,size*.72,size*.72],m.gun,'rubber')
      })
    }
  },[0,0,vertical?Math.PI/2:0])
}

// Fleece wrapped round a foot bar along local X, bound with grey tape
// where it meets the stand-offs and wherever it had started to slip.
export function footbar(b:Build,p:XYZ,length:number,angle=0,seed=1,r=.02){
  b.at(p,()=>{
    const n=24,taped=(j:number)=>j<2||j>=n-2||(j+seed)%9<2
    const rows=Array.from({length:n+1},(_,j)=>{
      const x=length*(j/n-.5),rad=j===0||j===n?r*.55:r*(taped(j)?.86:1+.1*Math.sin(j*1.9+seed)+.06*Math.sin(j*4.1+seed))
      return Array.from({length:11},(_,i):XYZ=>{
        const q=TAU*i/11,k=rad*(1+.05*Math.sin(i*2+j*1.3+seed))
        return [x,-k*Math.cos(q),k*Math.sin(q)]
      })
    }).reverse()
    b.loft(rows,j=>taped(n-1-j)?0x8f969b:0xe2e0d6,'soft')
    for(const s of sides){
      b.rod([s*length*.49,0,0],[s*(length*.5+.02),0,0],r*.6,0xb9bcb8,'metal',12)
      b.box([s*(length*.5+.024),0,-.022],[.022,.034,.066],sm.brown,'anodized')
      b.box([s*(length*.5+.024),0,-.053],[.034,.056,.006],sm.brown,'anodized')
      b.disc([s*(length*.5+.024),0,.012],.007,.004,m.silver,'metal',10)
      b.detail(()=>{for(const t of sides)screw(b,s*(length*.5+.024),t*.021,-.05,.0034)})
    }
  },[0,0,angle])
}

// Brass bulldog clip faced with a square of hook tape.
export function clip(b:Build,p:XYZ,angle=0,color:Paint=0xb58a35,tape:Paint=0x7ea6bd){
  b.at(p,()=>{
    slab(b,[0,0,.007],.034,.044,.004,.0016,color,'metal',2,.0006)
    b.box([0,-.001,.0077],[.022,.024,.0016],tape,'soft')
    b.box([0,.017,.0035],[.034,.009,.0065],color,'metal')
    b.detail(()=>{
      b.rod([-.017,.012,.0035],[.017,.012,.0035],.0028,m.silver,'metal',8)
      for(const s of sides)b.box([s*.0158,-.004,.005],[.0014,.03,.0036],color,'metal')
    })
  },[0,0,angle])
}

// Short elastic strap with a cam buckle and a stitched tail.
export function strap(b:Build,a:XYZ,c:XYZ,w=.024,color:Paint=0xb29a7c,lift=.006,buckle=.5){
  const dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy)
  b.at(a,()=>{
    const dz=c[2]-a[2]
    const z=(u:number)=>dz*u+lift*Math.sin(Math.PI*u)**.6
    sheet(b,12,2,(u,v)=>[u*L,(v-.5)*w,z(u)+.0012*Math.sin(u*31+v*3)],color,'canvas')
    for(const s of [0,1])b.box([s*L,0,z(s)+.001],[.016,w*1.25,.005],m.nickel,'metal')
    if(buckle>0){
      const x=buckle*L,h=z(buckle)
      b.box([x,0,h+.005],[.036,w*1.3,.009],m.nickel,'metal',.003)
      b.box([x-.004,0,h+.0106],[.021,w*1.02,.004],m.gun,'metal')
      b.detail(()=>{
        b.rod([x+.014,-w*.62,h+.0085],[x+.014,w*.62,h+.0085],.0025,m.silver,'metal',8)
        b.box([x-.045,.001,h+.0036],[.055,w*.86,.0018],color,'soft')
      })
    }
  },[0,0,Math.atan2(dy,dx)])
}

// Webbing drawn tight over whatever it holds. The profile runs along
// local X, or along Y when vertical, as pairs of position and height.
export function belt(b:Build,at:number,profile:[number,number][],w:number,color:Paint,vertical=false,buckle=-1){
  const place=(s:number,c:number,z:number):XYZ=>vertical?[at-c,s,z]:[s,at+c,z]
  const n=profile.length-1
  const f=(u:number,v:number):XYZ=>{
    const k=Math.min(n-1,Math.floor(u*n)),t=u*n-k,[a,z0]=profile[k],[c,z1]=profile[k+1]
    return place(a+(c-a)*t,(v-.5)*w,z0+(z1-z0)*t)
  }
  sheet(b,n,1,f,color,'soft')
  sheet(b,n,1,(u,v)=>{const p=f(u,v);p[2]-=.0016;return p},color,'soft',undefined,true)
  for(const [s,z] of [profile[0],profile[n]]){
    const [x,y]=place(s,0,0)
    b.box([x,y,z+.001],vertical?[w*1.25,.016,.006]:[.016,w*1.25,.006],m.nickel,'metal')
  }
  if(buckle<0)return
  const [x,y,z]=f(buckle,.5)
  b.box([x,y,z+.004],vertical?[w*1.3,.036,.008]:[.036,w*1.3,.008],m.nickel,'metal',.003)
  b.box([x,y,z+.0088],vertical?[w,.021,.003]:[.021,w,.003],m.gun,'metal')
}
// Flat-topped load with rounded shoulders.
export const over=(a:number,c:number,z0:number,z1:number,ease=.03):[number,number][]=>[[a,z0],[a+ease*.45,z0+(z1-z0)*.45],
  [a+ease*.8,z0+(z1-z0)*.86],[a+ease*1.5,z1],[(a+c)/2,z1+.002],[c-ease*1.5,z1],[c-ease*.8,z0+(z1-z0)*.86],[c-ease*.45,z0+(z1-z0)*.45],[c,z0]]

/** Text block for labels that have to bend round something. */
export function stencil(lines:string[],w:number,h:number,bg='#eceae0',ink='#23282c'){
  const W=Math.round(w*1450),H=Math.round(h*1450)
  return tile('Stencil '+W+' '+H+bg+lines.join('|'),W,H,g=>{
    g.fillStyle=bg;g.fillRect(0,0,W,H);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
    const gap=H*.9/lines.length
    for(const [i,line] of lines.entries()){
      const strong=line.startsWith('*')
      g.font=(strong?'bold ':'')+Math.round(gap*.8)+'px Helvetica';g.fillText(strong?line.slice(1):line,W/2,H/2+gap*(i+.5-lines.length/2)+gap*.05,W*.93)
    }
  })
}

// Use the same angular cuts as the turned wall beneath the paper. An
// independent polygon can cut into a can at its corners, even with a
// larger radius. A tapered wall has a radius at each end of the label.
export function wrapLabel(b:Build,p:XYZ,r:number|[number,number],h:number,from:number,to:number,graphic:Rect,sides:number){
  const step=TAU/sides,start=Math.round(from/step),count=Math.round(to/step)-start
  b.at(p,()=>sheet(b,count,1,(u,v)=>{
    const a=(start+Math.round(count*u))*step
    const radius=(typeof r==='number'?r:r[0]+(r[1]-r[0])*v)+.0006
    return [radius*Math.cos(a),radius*Math.sin(a),h*(v-.5)]
  },0xffffff,'print',graphic))
}

const contents=[['СУДАК','в томате','#7fa9c4'],['ТВОРОГ','с орехами','#d8c06a'],['ГОВЯДИНА','тушёная','#b2553d'],
  ['КАША','гречневая','#8f9a5d'],['МЯСО','с картофелем','#9d6a48'],['СЫР','плавленый','#e0cf9a']]
export function canLabel(i:number){
  const [name,sub,band]=contents[i%contents.length]
  return tile('Zvezda can '+i%contents.length,165,72,g=>{
    g.fillStyle='#e9e6da';g.fillRect(0,0,165,72)
    g.fillStyle=band;g.fillRect(0,0,165,15);g.fillRect(0,63,165,9)
    g.textAlign='center'
    g.fillStyle='#22262b';g.font='bold 23px Helvetica';g.fillText(name,82,38,150)
    g.font='15px Helvetica';g.fillText(sub+'  100 г',82,56,150)
  })
}

// Food tin standing on the local XY plane. The open state shows the
// contents below the rim and a curled lid.
export function can(b:Build,p:XYZ,r:number,h:number,label:number,open?:Paint){
  b.at(p,()=>{
    const gold=0xcdb67c
    turned(b,[0,0,0],[[r*.96,0],[r,.002],[r*1.02,.004],[r,.006],[r,h-.005],[r*1.03,h-.003],[r*1.02,h],[r*.96,h],[r*.94,h-.004],[r*.94,open===undefined?h-.004:h*.35],[0,open===undefined?h-.004:h*.35],[0,0]],gold,'metal',22)
    for(const s of [0,1])wrapLabel(b,[0,0,h*.49],r,h-.016,label+s*Math.PI,label+(s+1)*Math.PI,canLabel(label),22)
    if(open!==undefined){
      sheet(b,14,4,(u,v)=>{
        const a=TAU*u,q=1-v
        return [Math.cos(a)*r*.935*q,Math.sin(a)*r*.935*q,h*.78+.0035*Math.sin(a*5+v*9+label)*Math.min(1,v*3)+.004*Math.sin(q*14+a*3)*Math.min(1,v*3)]
      },open,'polymer')
      b.at([r*.94,0,h],()=>{
        // Lid bent back past upright, still joined by a sliver of rim.
        const from=1.05,turn=1.15,R=r*.96
        const fold=(s:number,y:number):XYZ=>{
          const t=from+turn*s/(2*R),k=turn/(2*R)
          return [(Math.sin(t)-Math.sin(from))/k,y,(Math.cos(from)-Math.cos(t))/k]
        }
        sheet(b,18,3,(u,v)=>fold(R*(1+Math.cos(TAU*u)*v),R*Math.sin(TAU*u)*v),0xd6cba4,'metal')
        for(const k of [1,.7])b.cable(Array.from({length:19},(_,i)=>fold(R*(1+Math.cos(TAU*i/18)*k),R*Math.sin(TAU*i/18)*k)),k===1?.0011:.0007,gold,'metal',22,5)
      })
    }else b.detail(()=>{
      b.hoop([0,0,h-.0035],r*.72,.0009,gold,'metal',22)
      b.cable([[r*.2,0,h-.002],[r*.42,.008,h+.0005],[r*.62,.006,h+.001],[r*.62,-.006,h+.001],[r*.42,-.008,h+.0005],[r*.2,0,h-.002]],.0014,m.silver,'metal',12,5)
      b.disc([r*.16,0,h-.0025],.004,.003,m.silver,'metal',8)
    })
  })
}

// Straight aluminium tube with a screw cap, pinched and folded at the
// foot. Honey, cheese and fruit sauce are packed this way.
export function squeezeTube(b:Build,p:XYZ,angle:XYZ,name:string,body:Paint,L=.13,r=.016){
  b.at(p,()=>{
    const rows=Array.from({length:9},(_,j)=>{
      const t=j/8,flat=t**1.6
      return Array.from({length:18},(_,i):XYZ=>{
        const a=TAU*i/18
        return [r*(1+.5*flat)*Math.cos(a),L*(.5-t),r*Math.sin(a)*(1-.93*flat)]
      })
    })
    b.loft(rows,body,'metal')
    b.box([0,-L*.5-.002,0],[r*3,.009,.005],body,'metal')
    b.rod([0,L*.5-.001,0],[0,L*.5+.006,0],r*.96,body,'metal',18)
    b.rod([0,L*.5+.005,0],[0,L*.5+.024,0],r*.62,m.ceramic,'polymer',14)
    sheet(b,12,6,(u,v)=>{
      const t=.5-(v-.5)*.62,a=2.79-u*2.44,flat=t**1.6
      return [(r*(1+.5*flat)+.0007)*Math.cos(a),L*(.5-t),(r*(1-.93*flat)+.0009)*Math.sin(a)]
    },0xffffff,'print',tile('Tube '+name,64,152,g=>{
      g.fillStyle='#f0ece0';g.fillRect(0,0,64,152)
      g.fillStyle='#a4502b';g.fillRect(0,0,64,17);g.fillRect(0,135,64,17)
      g.save();g.translate(41,76);g.rotate(-Math.PI/2);g.textAlign='center'
      g.fillStyle='#26282b';g.font='bold 25px Helvetica';g.fillText(name,0,0,112);g.restore()
    }))
  },angle)
}

// A ribbed band rolled into the cap. The two bevels tuck into the
// smooth barrel so the same cap is intact without the fine fittings.
export function capGrip(b:Build,z:number,r:number,h:number,color:Paint){
  b.detail(()=>{
    const n=36
    b.loft([0,.09,.91,1].map(t=>Array.from({length:n},(_,i):XYZ=>{
      const a=TAU*i/n,rad=r+(t===0||t===1?-.0006:i%2?.0002:.00085)
      return [rad*Math.cos(a),rad*Math.sin(a),z+t*h]
    })),color,'polymer')
  })
}

// Screw-top dropper bottle for spice solutions.
export function dropper(b:Build,p:XYZ,angle:XYZ,liquid:Paint,name:string,k=1){
  b.at(p,()=>b.local(new Matrix4().makeScale(k,k,k),()=>{
    turned(b,[0,0,0],[[.013,0],[.0155,.002],[.016,.006],[.016,.046],[.0145,.052],[.0095,.057],[.0095,.06],[0,.06],[0,0]],liquid,'polymer',18)
    turned(b,[0,0,.057],[[.0102,0],[.0102,.012],[.0085,.014],[.0055,.016],[.0032,.03],[.0022,.032],[0,.032],[0,0]],m.ceramic,'polymer',14)
    capGrip(b,.058,.0102,.01,m.ceramic)
    wrapLabel(b,[0,0,.027],.016,.028,.3,3.6,tile('Bottle '+name,130,70,g=>{
      g.fillStyle='#f3f1e8';g.fillRect(0,0,130,70)
      g.fillStyle='#24272a';g.textAlign='center';g.font='bold 25px Helvetica';g.fillText(name,65,34,122)
      g.font='14px Helvetica';g.fillText('раствор 20 мл',65,55,118)
    }),18)
  }),angle)
}

// Spoon with a long flat handle and a pressed bowl. Local Y is length.
export function spoon(b:Build,p:XYZ,angle:XYZ,L=.165){
  b.at(p,()=>{
    b.loft([-.5,-.46,-.2,.12,.26].map((t,j)=>{
      const w=[.0035,.0062,.0045,.0028,.0034][j],z=[0,0,.001,.004,.003][j]
      return [[w,t*L,z+.0011],[-w,t*L,z+.0011],[-w,t*L,z-.0011],[w,t*L,z-.0011]] as XYZ[]
    }).reverse(),m.silver,'metal')
    sheet(b,16,4,(u,v)=>{
      const a=TAU*u,q=1-v*.98
      return [Math.sin(a)*.0145*q,L*.39+Math.cos(a)*.0235*q,.004-.0065*(1-q*q)]
    },m.silver,'metal')
  },angle)
}

// Folded paper with a slight belly, held by the thing that covers its
// top edge. The text is real and the page has a visible thickness.
export function page(b:Build,p:XYZ,w:number,h:number,angle:number,graphic:[number,number,number,number],curl=.012,seed=0){
  b.at(p,()=>{
    const f=(u:number,v:number):XYZ=>{
      const t=1-v
      return [(u-.5)*w,(v-.5)*h,.0012+curl*t**2.2*(.75+.35*Math.sin(u*3+seed))+.0014*Math.sin(t*9+seed)*t]
    }
    sheet(b,5,8,f,0xffffff,'print',graphic)
    sheet(b,5,8,(u,v)=>{const q=f(u,v);q[2]-=.0008;return q},0xd9d7cd,'soft',undefined,true)
  },[0,0,angle])
}

export function caption(b:Build,p:XYZ,w:number,h:number,text:string,style:Parameters<typeof legend>[5]='light'){
  b.box([p[0],p[1],p[2]+.0004],[w+.003,h+.003,.0011],style==='dark'?0x2a2d2f:0xe3e0d4,'polymer')
  legend(b,[p[0],p[1],p[2]+.0013],w,h,text,style)
}

// Hook-and-loop squares get stuck on wherever something is parked.
export function tapes(b:Build,z:number,at:[number,number,number,number][],color:Paint=0xd9d6cb){
  b.detail(()=>{for(const [x,y,w,h] of at)b.box([x,y,z+.0008],[w,h,.0022],color,'soft')})
}

// Wall sheet with a rectangular compartment let into it. Everything is
// open from the front, so the box behind gets its own light.
export function niche(b:Build,w:number,h:number,hole:[number,number,number,number],back:number,front:number,wall:Paint,inside:Paint){
  const [x,y,nw,nh]=hole
  const corners=[[-w/2+.006,-h/2+.002],[w/2-.006,-h/2+.002],[w/2-.006,h/2-.002],[-w/2+.006,h/2-.002]]
  const face=new Shape(corners.map(([x,y])=>new Vector2(x,y)))
  const lip=(z:number)=>roundRect(nw,nh,.02,z,3).map(([u,v,q]):XYZ=>[u+x,v+y,q])
  face.holes.push(new Shape(lip(0).map(([u,v])=>new Vector2(u,v)).reverse()))
  stamp(b,face,front,0,wall,'paint')
  b.strip(corners.map(([x,y]):XYZ=>[x,y,-.06]),corners.map(([x,y]):XYZ=>[x,y,front]),0x5e5f4b,'metal')
  b.strip(lip(front),lip(back),inside,'paint')
  b.box([x,y,back-.01],[nw,nh,.02],inside,'paint')
  bezel(b,[x,y,front+.008],nw+.018,nh+.018,.026,.017,.02,0x9a9b86,'metal',4)
}
