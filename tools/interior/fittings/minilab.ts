import {Color} from 'three'
import {Build,Random,TAU,V,type Paint,type Rect,type XYZ} from '../mesh'
import {label,tile} from '../atlas'
import {cover,led,metal as m,screw} from './mechanical'
import {annulus,turned} from './rings'
import {inkFor,plaque,spot,write} from './lettering'
import {facets,sheet} from './flexible'
import {stock} from './markings'

// Hardware common to the two mini research modules. The proportions come
// from NASA photographs of the panels, clips and instruments on board.
const pair=[-1,1]
export const felt=0xd9cfae,enamel=0xd6d7d2,plate=0xa7aaa8,tide=0x7da2b4,bakelite=0x84482c,orange=0xe2521d,dacron=0xece9dd

export function tag(b:Build,p:XYZ,w:number,h:number,text:string,bg='#dcdcd4',fg='#1d2022'){
  // Coloured lettering and coloured plates keep a tile of their own.
  const ink=inkFor(bg,fg)
  if(ink)return plaque(b,p,w,h,text,ink==='dark'?bg:0xffffff,ink)
  const H=Math.max(18,Math.min(26,Math.round(h/.0006)))
  b.decal(p,w,h,label(text,bg,fg,Math.min(240,Math.round(H*w/h)),H))
}

// Pan-head screw seen from arm's length. Far cheaper than a slotted one,
// for the hundreds that only need to catch the light.
export function pin(b:Build,x:number,y:number,z:number,r=.0045,c:Paint=m.nickel){
  b.disc([x,y,z+.001],r,.003,c,'metal',5)
}

// Print on a round plate, cut to the circle instead of leaving corners.
export function dial(b:Build,p:XYZ,r:number,print:Rect,n=26){
  const out=b.batch('print'),base=out.positions.length/3
  out.pieces.push({vertex:base,index:out.indices.length})
  const normal=b.point([p[0],p[1],p[2]+1]).sub(b.point(p)).normalize()
  for(let i=-1;i<n;i++){
    const u=i<0?0:Math.cos(TAU*i/n),v=i<0?0:Math.sin(TAU*i/n)
    out.positions.push(...b.point([p[0]+u*r,p[1]+v*r,p[2]]).toArray())
    out.normals.push(normal.x,normal.y,normal.z)
    out.colors.push(1,1,1)
    out.uv.push(print[0]+(.5+u*.5)*print[2],print[1]+(.5-v*.5)*print[3])
    if(i>=0)out.indices.push(base,base+1+i,base+1+(i+1)%n)
  }
}

// White elastic stowage strap. A folded steel keeper and a wire link hold
// each end to a stud, and the webbing stands off the panel between them.
export function strap(b:Build,a:XYZ,c:XYZ,w=.021,tint:Paint=dacron,lift=.012){
  const start=V(a),axis=V(c).sub(start),length=axis.length()
  b.at(start.clone().addScaledVector(axis,.5).toArray(),()=>{
    const half=length/2-.048,n=length>.4?7:5
    const rows:XYZ[][]=[]
    for(let i=0;i<=n;i++){
      const t=i/n*2-1,z=lift+.003*(1-t*t)
      rows.push([[t*half,-w/2,z],[t*half,w/2,z],[t*half,w/2,z-.0022],[t*half,-w/2,z-.0022]])
    }
    b.loft(rows.reverse(),tint,'soft')
    b.detail(()=>{
      for(const s of pair)b.at([s*half,0,0],()=>{
        b.box([s*.004,0,lift],[.03,w+.007,.0075],m.gun,'metal')
        b.box([s*.004,0,lift+.0046],[.014,w-.004,.0022],m.iron,'metal')
        for(const k of pair)b.rod([s*.016,k*w*.5,lift],[s*.043,k*.003,lift>.02?.009:lift-.004],.0013,m.silver,'metal',4)
        b.disc([s*.046,0,.005],.0066,.011,m.tungsten,'metal',6)
      })
    })
  },[0,0,Math.atan2(axis.y,axis.x)])
}

// Quarter-turn fastener on its own steel plate at the edge of a panel.
export function keeper(b:Build,x:number,y:number,z:number,turn=0,tall=false){
  b.at([x,y,z],()=>{
    b.box([0,0,.0015],tall?[.041,.062,.003]:[.05,.041,.003],plate,'metal')
    b.disc([0,tall?-.009:0,.004],.0112,.004,m.nickel,'metal',7)
    b.box([0,tall?-.009:0,.0063],[.0145,.0028,.0012],m.gun,'metal')
  },[0,0,turn])
}

// Twin receptacles that take the pins of a payload bracket.
export function sockets(b:Build,x:number,y:number,z:number,upright=false){
  b.at([x,y,z],()=>{
    b.box([0,0,.0008],[.022,.048,.0018],0xe0d6b7)
    for(const s of pair){
      b.box([0,s*.0125,.0019],[.0145,.0145,.0014],m.gun,'metal')
      b.box([0,s*.0125,.003],[.0065,.0065,.002],m.silver,'metal')
    }
  },[0,0,upright?0:Math.PI/2])
}

export function number(b:Build,x:number,y:number,z:number,text:string,serial:number,w=.078){
  b.at([x,y,z],()=>{
    b.box([0,0,.0013],[w,.052,.0026],plate,'metal')
    tag(b,[0,.0065,.0029],w*.74,.027,text,'#a9aca9','#1b1d1e')
    b.at([0,-.0155,.0029],()=>stock(b,[0,0,0],.036,serial))
    for(const s of pair)b.disc([s*(w*.5-.005),.02,.003],.002,.0015,m.tungsten,'metal',5)
  })
}

// Open wire guard: two long rails with bowed ribs between them.
export function cage(b:Build,at:XYZ,w:number,h:number,z:number,ribs:number,rise=.03){
  b.at(at,()=>b.detail(()=>{
    for(const s of pair)b.rod([s*w*.36,-h/2,z],[s*w*.36,h/2,z],.0016,m.silver,'metal',5)
    for(let i=0;i<ribs;i++){
      const y=h*((i+.5)/ribs-.5)*(1-.6/ribs)
      b.cable([[-w/2,y,z-rise],[-w*.47,y,z-.007],[-w*.36,y,z],[w*.36,y,z],[w*.47,y,z-.007],[w/2,y,z-rise]],.0016,m.silver,'metal',7,4)
    }
    for(const s of pair)for(const k of pair){
      b.disc([s*w*.36,k*h/2,z-.006],.006,.012,m.nickel,'metal',7)
    }
  }))
}

// Folded triangular bracket where a ceiling panel meets the frame.
export function gusset(b:Build,at:XYZ,w:number,h:number,angle=0){
  b.at(at,()=>{
    const cut=w*.1
    const outer:XYZ[]=[[-w/2,h/2,0],[-cut,-h/2,0],[cut,-h/2,0],[w/2,h/2,0]]
    b.quad(outer[0],outer[1],outer[2],outer[3],0xb9b295,'metal')
    b.strip(outer.map(([x,y,z])=>[x,y,z-.022]),outer,0xa49d82,'metal')
    b.detail(()=>{
      b.disc([0,h*.05,.0008],.018,.002,0x8f8972,'metal',12)
      b.disc([0,h*.05,.0016],.012,.0014,0x2f2e29,'rubber',12)
      for(const s of pair)pin(b,s*w*.33,h*.33,.0006,.0065)
    })
  },[0,0,angle])
}

// Flat-bar handrail on two cast feet.
export function rail(b:Build,at:XYZ,length:number,height=.07,vertical=true,tint:Paint=0x7f878a){
  b.at(at,()=>{
    cover(b,[0,0,height+.0065],length,.022,.013,tint,'metal',.005)
    for(const s of pair){
      const x=s*(length/2-.007)
      b.box([x,0,height*.5],[.014,.021,height],tint,'metal')
      cover(b,[x-s*.012,0,.008],.052,.034,.008,m.aluminum,'metal',.005)
      b.detail(()=>{
        for(const k of pair)pin(b,x-s*.012+k*.017,0,.008,.005)
        b.box([s*(length/2-.036),0,height+.0068],[.03,.0225,.001],m.tape,'soft')
      })
    }
  },[0,0,vertical?Math.PI/2:0])
}

// Compact bat-handle switch. The boot, nut and lever are separate parts.
export function lever(b:Build,x:number,y:number,z:number,on=true){
  b.disc([x,y,z+.002],.0062,.004,m.nickel,'metal',6)
  b.rod([x,y,z+.003],[x,y+(on?.007:-.007),z+.0165],.0023,m.silver,'metal',5)
}

// Russian fuse and switch blocks: pale blue cast boxes with ears.
export function fuses(b:Build,at:XYZ,w:number,h:number,name:string,serial:number,mode:'fuse'|'switch'|'jack'='fuse'){
  b.at(at,()=>{
    const d=.034
    b.box([0,0,d/2],[w,h,d],tide,'paint',.005)
    for(const s of pair)for(const k of pair){
      b.box([s*(w/2+.007),k*(h/2-.018),.003],[.018,.022,.006],tide)
    }
    b.detail(()=>{
      for(const s of pair)for(const k of pair)pin(b,s*(w/2+.008),k*(h/2-.018),.006,.0045)
      const nx=Math.max(2,Math.round(w/.03)-1),rows=Math.max(1,Math.round((h-.03)/.046))
      for(let j=0;j<rows;j++){
        const y=h/2-.029-j*((h-.028)/rows)
        for(let i=0;i<nx;i++){
          const x=(i-(nx-1)/2)*(w-.022)/nx
          if(mode==='switch')lever(b,x,y,d,(i*5+j+serial)%4!==0)
          else if(mode==='jack'){
            b.disc([x,y,d+.005],.0092,.01,m.nickel,'metal',8)
            b.disc([x,y,d+.0105],.0066,.002,(i+j+serial)%3?0x2b2c2b:0x3c6b4c,'rubber',8)
          }else{
            b.disc([x,y,d+.0025],.0077,.005,m.ceramic,'polymer',9)
            b.disc([x,y,d+.0055],.0036,.002,0xc6772e,'metal',6)
          }
        }
        if(j<rows)b.box([0,y-.0175,d+.0003],[w*.86,.0009,.0006],0x46606c)
      }
      tag(b,[0,-h/2+.0105,d+.0004],w*.84,.0125,name,'#7fa3b4','#172128')
    })
  })
}

// Bank of steel wire guards over a blue switch board.
export function guard(b:Build,at:XYZ,w:number,h:number,z:number,n:number){
  b.at(at,()=>{
    b.detail(()=>{
      for(let i=0;i<n;i++){
        const x=w*(i/(n-1)-.5)
        b.cable([[x,-h/2,0],[x,-h/2,z*.8],[x,-h*.46,z],[x,h*.46,z],[x,h/2,z*.8],[x,h/2,0]],.0022,m.tungsten,'metal',10,5)
      }
      for(const k of pair)b.rod([-w/2,k*h*.3,z-.0035],[w/2,k*h*.3,z-.0035],.0018,m.tungsten,'metal',5)
    })
  })
}

// Lobed phenolic handwheel over a stamped position plate.
export function handwheel(b:Build,at:XYZ,r:number,text:string,turn=0,tint:Paint=bakelite){
  b.at(at,()=>{
    b.disc([0,0,.004],r*1.42,.008,m.aluminum,'metal',26)
    b.disc([0,0,.0082],r*1.36,.0008,0xdad9d0,'paint',26)
    b.detail(()=>{
      for(const [word,a] of [['ОТКР',0],['ЗАКР',Math.PI]] as const)b.at([0,0,.0093],()=>
        write(b,word,(u,v)=>{const q=r*1.18+v,k=u/(r*1.18);return [q*Math.sin(k),q*Math.cos(k),0]},r*1.5,r*.2,0xdad9d0),[0,0,a])
      const width=Math.max(.03,text.length*.0085)
      b.at([0,-r*1.55-.012,0],()=>{
        cover(b,[0,0,.0022],width+.009,.02,.003,m.aluminum,'metal',.0025)
        plaque(b,[0,0,.0029],width,.0125,text)
      })
      for(const s of pair)for(let i=0;i<4;i++)b.at([0,0,.0093],()=>
        b.quad([s*r*1.13,0,0],[s*r*1.19,0,0],[s*r*1.19,r*.11,0],[s*r*1.13,r*.11,0],0x1d1f20,'print',spot()),[0,0,s*(.75+i*.13)])
    })
    b.disc([0,0,.0254],r*.42,.034,m.nickel,'metal',10)
    const lobes:XYZ[][]=[]
    for(const [k,z] of [[.86,.024],[.98,.028],[1,.036],[.93,.043],[.7,.046]])
      lobes.push(Array.from({length:32},(_,i)=>{
        const a=TAU*i/32,q=r*k*(1+.085*Math.cos(8*a))
        return [q*Math.cos(a+turn),q*Math.sin(a+turn),z]
      }))
    b.loft(lobes,tint,'polymer')
    b.disc([0,0,.0445],r*.72,.004,tint,'polymer',16)
    b.detail(()=>{
      b.disc([0,0,.048],r*.36,.004,m.silver,'metal',12)
      screw(b,0,0,.0495,r*.16)
      b.box([Math.cos(turn)*r*.56,Math.sin(turn)*r*.56,.0469],[.006,.006,.001],m.ceramic)
    })
  })
}

export type Scale={unit:string;top:number;name:string;red?:number;low?:number}
// Divisions, figures and coloured bands are laid on a plain white face.
function gaugeFace(b:Build,r:number,{unit,top,name,red,low}:Scale){
  const angle=(t:number)=>-(.75+1.5*t)*Math.PI
  const tick=(t:number,q0:number,q1:number,w:number,c:Paint)=>b.at([0,0,0],()=>
    b.quad([q0*r,-w*r,0],[q1*r,-w*r,0],[q1*r,w*r,0],[q0*r,w*r,0],c,'print',spot()),[0,0,angle(t)])
  // A 0.6 kgf/cm² dial has six labelled intervals. On the larger
  // manometers each span between numbers has a longer halfway mark.
  const spans=top===.6?6:top===20?4:5,divisions=r<.024||top===25?5:10
  for(let i=0;i<=spans*divisions;i++){
    const major=i%divisions===0,half=i%divisions===divisions/2
    tick(i/(spans*divisions),major?.705:half?.773:.834,.944,major?.014:half?.01:.007,0x17191b)
  }
  // Join the coloured sectors edge to edge outside the scale.
  const arc=(i:number,q:number):XYZ=>[r*q*Math.cos(angle(i/60)),r*q*Math.sin(angle(i/60)),0]
  for(let i=0;i<60;i++){
    const t=(i+.5)/60,c=low!==undefined&&t<low?0xc89a2a:red!==undefined&&t>red?0xb8372a:0
    if(c)b.quad(arc(i,.952),arc(i+1,.952),arc(i+1,.977),arc(i,.977),c,'print',spot())
  }
  // Screen-print the figures together on a single circular insert. The
  // fine tick marks sit above this sheet, below the moving parts.
  const lettering=tile('Dial text '+top+' '+unit+' '+name,180,180,g=>{
    g.fillStyle='#eceae0'
    g.fillRect(0,0,180,180)
    g.translate(90,90)
    g.textAlign='center'
    g.textBaseline='middle'
    g.fillStyle='#17191b'
    g.font='bold 15px Helvetica, sans-serif'
    for(let i=0;i<=spans;i++){
      const a=angle(i/spans),v=top*i/spans
      const text=top<10?v.toFixed(1).replace('.',','):String(Math.round(v))
      g.fillText(text,47*Math.cos(a),-47*Math.sin(a),30)
    }
    g.font='bold 12px Helvetica, sans-serif'
    g.fillText(unit,0,22,58)
    g.font='bold 10px Helvetica, sans-serif'
    g.fillText(name,0,60,68)
  })
  dial(b,[0,0,-.00058],r*.994,lettering,28)
}
// Pressure gauge with a real bezel, glass, pointer and hub.
export function manometer(b:Build,at:XYZ,r:number,reading:number,scale:Scale,ring:Paint=m.gun){
  b.at(at,()=>{
    // Seat the glass and the dial on separate shoulders. The inner
    // rim follows the scale even at the coarsest cabin reduction.
    turned(b,[0,0,0],[[r,0],[r,.026],[r*.97,.03],[r*.86,.03],[r*.86,.0231],[r*.84,.0231],
      [r*.84,.0135],[r*.858,.0123],[r*.858,.0107],[r*.76,.0107],[r*.76,.005],[0,.005],[0,0]],ring,'metal',28)
    b.disc([0,0,.0115],r*.85,.002,0xeceae0,'paint',28)
    b.detail(()=>b.at([0,0,.0137],()=>gaugeFace(b,r*.84,scale)))
    b.at([0,0,.0155],()=>{
      b.box([r*.27,0,0],[r*.82,r*.034,.0012],0x18191a)
      b.disc([0,0,0],r*.09,.0068,m.gun,'metal',12)
      b.detail(()=>screw(b,0,0,.0034,r*.056))
    },[0,0,-(.75+1.5*reading)*Math.PI])
    b.detail(()=>b.disc([0,0,.0235],r*.85,.0012,0xd7dcda,'instrumentGlass',28))
  })
}

// Circular electrical connector. The green caps are the common
// protective covers on the Russian service panels.
export function connector(b:Build,at:XYZ,r:number,cap:'green'|'open'|'mated'|'steel'='green'){
  b.at(at,()=>{
    b.box([0,0,.0015],[r*2.9,r*2.9,.003],m.aluminum,'metal')
    b.disc([0,0,.008],r*1.05,.013,m.nickel,'metal',12)
    if(cap==='green')b.disc([0,0,.018],r*1.22,.014,0x3e7553,'polymer',12)
    else if(cap==='steel')b.disc([0,0,.018],r*1.18,.013,m.straw,'metal',12)
    else if(cap==='mated'){
      b.disc([0,0,.021],r*1.24,.02,0x9a8a5d,'metal',10)
      b.disc([0,0,.037],r*.86,.014,0x5a5648,'metal',10)
    }
    b.detail(()=>{
      for(const s of pair)b.box([s*r*1.16,s*r*1.16,.0034],[r*.26,r*.26,.0014],m.tungsten,'metal')
      if(cap==='open'){
        b.disc([0,0,.0148],r*.84,.0012,0x1b1c1c,'rubber',12)
        for(let i=0;i<7;i++){
          const a=TAU*i/6,q=i===6?0:r*.5
          b.disc([q*Math.cos(a),q*Math.sin(a),.0158],r*.09,.002,0xd6b56c,'metal',4)
        }
      }else if(cap!=='mated')b.disc([0,0,.0256],r*.42,.0022,cap==='green'?0x2e5c40:0xb99546,'polymer',8)
    })
  })
}

// Cable with a plug on either end. The path begins and ends at the
// connector faces so nothing stops in mid-air.
export function lead(b:Build,from:XYZ,to:XYZ,via:XYZ[],r=.0038,tint:Paint=dacron,n=22){
  const out=(p:XYZ,k:number):XYZ=>[p[0],p[1],p[2]+k]
  b.cable([out(from,.026),out(from,.05),...via,out(to,.05),out(to,.026)],r,tint,'rubber',n,6)
  b.detail(()=>{for(const p of [from,to])b.rod(out(p,.024),out(p,.05),r*1.7,m.gun,'rubber',7)})
}

// Hanks of data cable held flat by a couple of ties.
export function hank(b:Build,at:XYZ,rx:number,ry:number,turns:number,tint:Paint,seed:number,r=.0034,standOff=0){
  const q=new Random(seed)
  b.at(at,()=>{
    for(let i=0;i<turns;i++){
      const a=q.range(.9,1.05),c=q.range(.92,1.04),t=q.range(0,TAU),z=.006+(i%3)*.006
      const pts:XYZ[]=[]
      // Overlap the ends so the loop closes without a corner.
      for(let j=0;j<=9;j++){
        const u=TAU*j/8+t
        pts.push([rx*a*Math.cos(u)+.004*Math.sin(3*u),ry*c*Math.sin(u)+.004*Math.cos(2*u+t),z+.004*Math.sin(2*u+t)+.0004*j])
      }
      const loop=()=>b.cable(pts,r,tint,'rubber',standOff?24:32,i>1?4:5)
      if(standOff&&i<2)loop()
      else b.detail(loop)
    }
    for(const s of pair){
      const x=s*rx*.35,y=ry*.93
      b.box([x,y,.012],[.012,.03,.028],m.black,'soft')
      if(standOff){
        b.box([x,y,-standOff/2],[.016,.025,standOff+.004],m.iron,'metal')
        b.detail(()=>b.box([x,y,.026],[.014,.009,.004],m.nickel,'metal'))
      }
    }
  })
}

// Sewn cargo pouch. The cloth bellies between its seams, and the lid
// flap, handle and label follow the same surface.
export function pouch(b:Build,at:XYZ,size:XYZ,tint:Paint,seed:number,title:string,dark=false,marking:'close'|'fixed'='close'){
  const shade=(k:number)=>new Color(tint).multiplyScalar(k)
  const [w,h,d]=size,q=new Random(seed),phase=q.range(0,6)
  const skin=(u:number,v:number,lift=0):XYZ=>{
    const x=u*2-1,y=v*2-1,edge=(1-x**6)*(1-y**6)
    const fold=.0035*Math.sin(9*x+5*y+phase)+.0028*Math.sin(13*y-6*x+2*phase)
    return [x*w*.5*(1-.03*y*y),y*h*.5*(1-.03*x*x),d*(.72+.28*edge)+fold*(.3+.7*Math.max(x*x,y*y))+lift]
  }
  b.at(at,()=>{
    const n=12,k=10
    sheet(b,n,k,(u,v)=>skin(u,v),tint,'canvas')
    const ring:XYZ[]=[]
    for(let i=0;i<n;i++)ring.push(skin(i/n,0))
    for(let i=0;i<k;i++)ring.push(skin(1,i/k))
    for(let i=n;i>0;i--)ring.push(skin(i/n,1))
    for(let i=k;i>0;i--)ring.push(skin(0,i/k))
    const mid=ring.map(([x,y,z],i):XYZ=>[x*(1.035+.012*Math.sin(i*1.7+phase)),y*(1.035+.012*Math.cos(i*1.3)),z*.5])
    const low=ring.map(([x,y]):XYZ=>[x*.98,y*.98,0])
    b.loft([low,mid,ring],tint,'soft')
    const seam=dark?0x151719:shade(1.35)
    b.cable([...ring,ring[0]],.0024,shade(.62),'soft',44,4)
    b.detail(()=>{
      const run=(v:number,t:Paint,r:number)=>b.cable(Array.from({length:9},(_,i)=>skin(.04+.92*i/8,v,.001)),r,t,'soft',12,4)
      run(.8,seam,.0011);run(.83,seam,.0011)
      for(const s of pair)b.box([s*w*.26,h*.31,skin(.5+s*.26,.81)[2]+.002],[.03,.045,.006],shade(.78),'soft')
    })
    const grip=[[-.17,0],[-.15,.03],[0,.043],[.15,.03],[.17,0]].map(([x,z]):XYZ=>[x*w,h*.12,skin(.5+x,.62)[2]+z+.002])
    b.cable(grip,.0065,dark?0x3b4046:dacron,'soft',12,6)
    // The label is a stitched strip, so the letters ride on its folds.
    if(marking==='fixed'){
      const mounted=facets(skin,n,k)
      const strip=(x:number,y:number,z:number):XYZ=>{
        const p=mounted(.5+x/w,.3+y/h)
        return [p[0],p[1],p[2]+z]
      }
      sheet(b,12,4,(u,v)=>strip((u-.5)*.64*w,(v-.5)*.036,.0013),0xf1efe6,'print',spot())
      write(b,title,(u,v)=>strip(u,v,.0022),.58*w,.021,0xf1efe6)
    }else{
      const strip=(u:number,v:number,lift:number):XYZ=>{const [x,,z]=skin(.5+u/w,.31+v*.14/.036,lift);return [x,v-h*.2,z]}
      sheet(b,14,2,(u,v)=>strip((u-.5)*.64*w,(v-.5)*.036,.0022),0xf1efe6,'print',spot())
      b.detail(()=>write(b,title,(u,v)=>strip(u,v,.0037),.58*w,.021,0xf1efe6))
    }
  })
}

// Terry towel folded over a line, with a hem and slack corners.
export function towel(b:Build,at:XYZ,w:number,h:number,seed:number,tint:Paint=0xe7e2d2){
  const q=new Random(seed),a=q.range(0,6)
  b.at(at,()=>{
    const drape=(side:number)=>(u:number,v:number):XYZ=>{
      const y=-v*h*(side>0?1:.82),x=(u-.5)*w*(1-.05*v)
      const wave=.013*v*Math.sin(u*9+a+v*2)+.006*v*Math.sin(u*19-a)
      return [x+.008*v*Math.sin(5*v+a),y+.007*Math.sin(u*7+a)*v,side*(.007+.006*Math.sqrt(v))+wave+.012]
    }
    for(const s of pair)sheet(b,14,8,drape(s),s>0?tint:0xcfcab9,'canvas',undefined,s>0)
    b.detail(()=>{
      for(const v of [.94,.97])b.cable(Array.from({length:13},(_,i)=>{const p=drape(1)(i/12,v);return [p[0],p[1],p[2]+.0014]}),.0011,0xc9c1a8,'soft',16,4)
    })
  })
}

// Ducted fan in a dark flanged barrel.
export function blower(b:Build,at:XYZ,r:number,d=.07){
  b.at(at,()=>{
    annulus(b,[0,0,.011],r*1.3,r*1.02,.011,0xc7c3b0,'metal',30)
    turned(b,[0,0,0],[[r*1.04,0],[r*1.04,d*.8],[r,d],[r*.9,d],[r*.87,d*.8],[r*.87,.012],[0,.012],[0,0]],0x232527,'polymer',30)
    b.disc([0,0,d*.56],r*.34,d*.5,0x17191a,'polymer',18)
    for(let i=0;i<9;i++)b.at([0,0,d*.45],()=>b.at([r*.58,0,0],()=>b.box([0,0,0],[r*.52,r*.24,.004],0x3a3d40,'polymer'),[.62,0,0]),[0,0,TAU*i/9])
    b.detail(()=>{
      for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/8
        screw(b,r*1.17*Math.cos(a),r*1.17*Math.sin(a),.011,.005)
      }
      for(let i=0;i<4;i++)b.at([0,0,0],()=>b.box([r*.6,0,d*.93],[r*.62,.009,.004],0x1d1f20,'polymer'),[0,0,TAU*i/4+.4])
      tag(b,[0,0,d*.813],r*.44,r*.16,'ВЕНТ','#1b1d1e','#d6d4ca')
    })
  })
}

// Status lamps in a row under their legend.
export function lamps(b:Build,at:XYZ,pitch:number,names:string[],lit:number,tint:Paint=0x8cc152){
  for(const [i,name] of names.entries()){
    const x=at[0]+(i-(names.length-1)/2)*pitch
    led(b,x,at[1],at[2],!!((lit>>i)&1),tint,.004)
    b.detail(()=>tag(b,[x,at[1]-.0125,at[2]+.0004],pitch*.86,.0085,name,'#b9bdb9','#191b1c'))
  }
}

// Thin rubber glove with a rolled cuff, open at the wrist. Fingers point
// along -y and the palm faces +z.
export function rubberGlove(b:Build,side:number,tint:Paint,curl=.35,clamped=false){
  const tube=(at:[number,number,number,number,number][],n:number)=>{
    const rows=at.map(([x,y,z,u,v])=>Array.from({length:n},(_,i):XYZ=>{
      const a=TAU*i/n
      return [x+u*Math.cos(a),y,z-v*Math.sin(a)]
    }))
    b.loft(rows,tint,'rubber')
    // Close each rounded fingertip and the end of the palm between
    // the fingers. The far end opens into the next part of the glove.
    const end=rows[0]
    for(let i=1;i<n-2;i+=2)b.quad(end[0],end[i+2],end[i+1],end[i],tint,'rubber')
  }
  const palm:[number,number,number,number,number][]=[[0,-.112,.003,.03,.007],[0,-.1,.002,.042,.012],[0,-.07,0,.046,.015],[0,-.035,0,.043,.016],
    [0,-.005,0,.036,.017],[0,.02,0,.037,.02],[0,.05,0,.043,.028],[0,.054,0,.046,.031],[0,.058,0,.043,.028]]
  if(clamped)palm.push([0,.063,0,.044,.036],[0,.0675,0,.045,.045])
  tube(palm,14)
  const spread=[-.031,-.0105,.0105,.031]
  for(const [i,x] of spread.entries()){
    const l=[.066,.078,.073,.055][i],lean=x*.22
    tube([1,.96,.75,.45,.15,0].map((t):[number,number,number,number,number]=>{
      const q=t===1?.25:t>.9?.72:1
      return [side*(x+lean*t),-.1-l*t,.003+curl*.06*t*t,.0098*q,.0092*q]
    }),8)
  }
  tube([1,.95,.7,.35,0].map((t):[number,number,number,number,number]=>{
    const q=t===1?.25:t>.9?.72:1
    return [side*(-.034-.03*Math.sin(t*1.4)),-.03-.062*t,.006+.022*t,.0118*q,.011*q]
  }),8)
}

export function torch(b:Build,at:XYZ,angle:number,tint:Paint=0x2a63a0){
  b.at(at,()=>{
    b.rod([0,-.075,0],[0,.045,0],.0112,tint,'anodized',12)
    b.rod([0,.043,0],[0,.075,0],.0172,tint,'anodized',14)
    b.rod([0,.0745,0],[0,.0765,0],.0145,0xdfe5e6,'polymer',12)
    b.rod([0,-.02,0],[0,.005,0],.0118,m.black,'rubber',12)
    b.box([0,.022,.0115],[.007,.013,.003],m.gun,'rubber')
    b.hoop([0,-.08,0],.006,.0012,m.silver,'metal',10)
  },[0,0,angle])
}
