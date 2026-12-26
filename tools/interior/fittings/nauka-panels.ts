import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three'
import {Build,Random,TAU,V,Z,square,type Finish,type Paint,type XYZ} from '../mesh'
import type {SKRSContext2D} from '@napi-rs/canvas'
import {tile} from '../atlas'
import {led,metal as m} from './mechanical'
import {Sweep} from './sweep'

// The common hardware of Nauka's walls, deck and overhead, after
// ISS066-E-129780, ISS068-E-017239, ISS073-E-0422705 and ISS075-E-0011835:
// cream sheet panels on grey-green frames, slotted captive screws, recessed
// draw latches, square fixture sockets, engraved plates and blue handrails.
export const cream=0xdccb9b,butter=0xe2d3a6,primer=0x8b9077,alloy=0xb2b4ae,slate=0x8b9aa5
export const deckGreen=0x245f33,railBlue=0x2e4d9c,amber=0xa5742f,lacing=0xc4561f,pitch=0x25282a
const sides=[-1,1]

// The room holds some thousand small fasteners, clips and collars. Each of
// these shapes leaves out the faces that lie against its mounting.
function shape(pos:number[],nor:number[],idx:number[]){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(nor,3))
  g.setIndex(idx)
  return g
}
const head=(()=>{
  const pos=[0,0,.5],nor=[0,0,1],idx:number[]=[]
  for(let i=0;i<7;i++){
    const x=Math.cos(TAU*i/7),y=Math.sin(TAU*i/7)
    pos.push(x,y,.16);nor.push(x*.72,y*.72,.69)
    idx.push(0,1+i,1+(i+1)%7)
  }
  return shape(pos,nor,idx)
})()
/** Slotted head of a captive screw. */
export function stud(b:Build,x:number,y:number,z:number,r=.0056,tint:Paint=pitch,turn=x*37+y*53){
  b.piece(head,new Matrix4().makeScale(r,r,r).setPosition(x,y,z),tint,'metal')
  if(r>.0043)b.at([x,y,z+r*.51],()=>b.quad([-r*.62,-r*.11,0],[r*.62,-r*.11,0],[r*.62,r*.11,0],[-r*.62,r*.11,0],0x8e9190,'metal'),[0,0,turn])
}
// Folded cover with a bevelled edge. Corners are clipped only where the
// clip is wide enough to see.
export function cover(b:Build,p:XYZ,w:number,h:number,depth:number,paint:Paint=cream,finish:Finish='paint',cut=.008){
  const v=Math.min(.0021,depth*.41,w*.12,h*.12)
  b.at(p,()=>{
    if(cut<.0055){
      const at=(k:number,z:number):XYZ[]=>[[w/2-k,h/2-k,z],[-w/2+k,h/2-k,z],[-w/2+k,-h/2+k,z],[w/2-k,-h/2+k,z]]
      const edge=at(0,-v),face=at(v,0)
      b.strip(at(0,-depth),edge,paint,finish);b.strip(edge,face,paint,finish)
      b.quad(face[0],face[1],face[2],face[3],paint,finish)
      return
    }
    const ch=Math.min(cut,w*.17,h*.17),edge=square(w/2,h/2,-v,ch),f=square(w/2-v,h/2-v,0,ch-v*.46)
    b.strip(square(w/2,h/2,-depth,ch),edge,paint,finish);b.strip(edge,f,paint,finish)
    for(const [i,j,k,l] of [[0,1,2,7],[2,3,6,7],[3,4,5,6]])b.quad(f[i],f[j],f[k],f[l],paint,finish)
  })
}
/** Block standing on its back face, with bevels on the exposed edges. */
export function box(b:Build,p:XYZ,size:XYZ,c:Paint,f:Finish='paint',round=0){
  if(!round||f==='soft'||f==='lamp')return b.box(p,size,c,f,round)
  const [x,y,z]=size.map(v=>v/2),k=Math.min(round,x*.6,y*.6,z*.6),q=Math.min(k,.0045)
  b.at(p,()=>{
    const ring=(i:number,d:number):XYZ[]=>i<=0||k<.0045?[[x-i,y-i,d],[-x+i,y-i,d],[-x+i,-y+i,d],[x-i,-y+i,d]]:square(x-i,y-i,d,k)
    if(k<.0045){
      const back=ring(0,-z),edge=ring(0,z-k),face=ring(k,z)
      b.strip(back,edge,c,f);b.strip(edge,face,c,f);b.quad(face[0],face[1],face[2],face[3],c,f)
    }else{
      const back=square(x,y,-z,k),edge=square(x,y,z-q,k),face=square(x-q,y-q,z,k-q*.42)
      b.strip(back,edge,c,f);b.strip(edge,face,c,f)
      for(const [i,j,g,l] of [[0,1,2,7],[2,3,6,7],[3,4,5,6]])b.quad(face[i],face[j],face[g],face[l],c,f)
    }
  })
}
const around=(r:number)=>Math.round(Math.min(40,9+r*165))
/** Turned part. Facets follow its size, and closed ends are plain fans. */
export function lathe(b:Build,at:XYZ,sections:number[][],color:Paint,finish:Finish='metal',n?:number){
  n??=around(Math.max(...sections.map(s=>s[0])))
  const pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<sections.length;i++){
    const a=sections[i],c=sections[(i+1)%sections.length],dr=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dr,dz)
    if(length<1e-8||a[0]<1e-5&&c[0]<1e-5)continue
    const base=pos.length/3,wall=Math.abs(dz)>Math.abs(dr)
    for(let k=0;k<n;k++){
      const x=Math.cos(TAU*k/n),y=Math.sin(TAU*k/n)
      for(const [r,z] of [a,c]){
        pos.push(x*r,y*r,z);nor.push(dz*x/length,dz*y/length,-dr/length)
        uv.push(wall?.114+x*r*.016:.62+x*r,.5+(wall?z:y*r))
      }
      const j=base+2*k,q=base+2*((k+1)%n)
      if(a[0]>1e-5)idx.push(j,q,q+1)
      if(c[0]>1e-5)idx.push(j,q+1,j+1)
    }
  }
  const g=shape(pos,nor,idx)
  if(finish==='machined')g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  b.piece(g,new Matrix4().makeTranslation(...at),color,finish)
  g.dispose()
}
export function annulus(b:Build,at:XYZ,outer:number,inner:number,h:number,color:Paint=alloy,finish:Finish='metal',n?:number){
  const cut=Math.min((outer-inner)*.224,h*.278,.00245)
  lathe(b,at,[[outer,-h],[outer,-cut],[outer-cut,0],[inner+cut,0],[inner,-cut],[inner,-h],[outer,-h]].slice(0,6),color,finish,n)
}
export function ringBolts(b:Build,at:XYZ,r:number,n:number,size=.0047){
  b.detail(()=>{for(let i=0;i<n;i++){const a=TAU*(i+.5)/n;stud(b,at[0]+r*Math.cos(a),at[1]+r*Math.sin(a),at[2],size,m.nickel)}})
}
/** Raised rib round a barrel: the outer half of a torus. */
export function rib(b:Build,z:number,r:number,t:number,color:Paint,finish:Finish='metal'){
  const n=around(r),pos:number[]=[],nor:number[]=[],idx:number[]=[]
  for(let i=0;i<n;i++)for(let k=0;k<4;k++){
    const a=TAU*i/n,q=(k/3-.5)*Math.PI,c=Math.cos(q)
    pos.push((r+t*c)*Math.cos(a),(r+t*c)*Math.sin(a),z+t*Math.sin(q));nor.push(c*Math.cos(a),c*Math.sin(a),Math.sin(q))
    if(k<3){const s=4*i+k,e=4*((i+1)%n)+k;idx.push(s,e,e+1,s,e+1,s+1)}
  }
  const g=shape(pos,nor,idx);b.piece(g,new Matrix4(),color,finish);g.dispose()
}
const hollow=new Map<number,BufferGeometry>()
/** Open sleeve round a cable or hose. */
export function band(b:Build,a:Vector3,c:Vector3,r:number,color:Paint,finish:Finish='soft',n=8){
  if(!hollow.has(n)){
    const pos:number[]=[],nor:number[]=[],idx:number[]=[]
    for(let i=0;i<n;i++){
      const x=Math.cos(TAU*i/n),y=Math.sin(TAU*i/n),s=2*i,e=2*((i+1)%n)
      pos.push(x,y,0,x,y,1);nor.push(x,y,0,x,y,0);idx.push(s,e,e+1,s,e+1,s+1)
    }
    hollow.set(n,shape(pos,nor,idx))
  }
  const axis=c.clone().sub(a),span=axis.length()
  b.piece(hollow.get(n)!,new Matrix4().compose(a,new Quaternion().setFromUnitVectors(Z,axis.normalize()),new Vector3(r,r,span)),color,finish)
}
/** Elastic web lying over a part, its ends turned down to the backing. */
export function webbing(b:Build,p:XYZ,length:number,w:number,angle:number,tint:Paint=0x2a2e31,bow=.004){
  b.at(p,()=>{
    const n=Math.max(4,Math.min(10,Math.round(length/.05)))
    const rows=Array.from({length:n+1},(_,i):XYZ[]=>{
      const t=i/n,x=length*(t-.5),z=bow*Math.sin(Math.PI*t)
      return [[x,w/2,z-.0022],[x,w/2,z],[x,0,z+w*.03],[x,-w/2,z],[x,-w/2,z-.0022]]
    })
    for(let i=0;i<n;i++)for(let j=0;j<4;j++)b.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j],tint,'soft')
  },[0,0,angle])
}
export function studRow(b:Build,w:number,h:number,z:number,step=.24,inset=.013,tint:Paint=pitch){
  b.detail(()=>{
    const nx=Math.max(1,Math.round(w/step)),ny=Math.max(1,Math.round(h/step))
    for(let i=0;i<=nx;i++)for(const s of sides)stud(b,(i/nx-.5)*(w-2*inset),s*(h/2-inset),z,.0052,tint)
    for(let i=1;i<ny;i++)for(const s of sides)stud(b,s*(w/2-inset),(i/ny-.5)*(h-2*inset),z,.0052,tint)
  })
}

// Pressed sheet with its turned edge, standing proud of the frame. The
// dark gap around it is the open joint between two panels.
export function panel(b:Build,x:number,y:number,w:number,h:number,z=.092,tint:Paint=cream,step=.24){
  b.at([x,y,0],()=>{
    cover(b,[0,0,z-.004],w-.002,h-.002,.03,0x66684f,'metal',.004)
    cover(b,[0,0,z],w-.009,h-.009,.02,tint,'paint',.006)
    if(step)studRow(b,w-.009,h-.009,z,step)
  })
}

// Recessed draw latch in a pressed plate, with the wire bail that a
// cosmonaut's finger lifts. It bridges the joint it holds shut.
export function paddle(b:Build,x:number,y:number,z:number,angle=0,r=1,ring=false){
  b.at([x,y,z],()=>{
    const w=.066*r,h=.04*r
    cover(b,[0,0,.0022],w,h,.0034,alloy,'metal',.007*r)
    box(b,[.002*r,0,.0026],[w*.62,h*.62,.0014],0x3e4240,'metal')
    b.at([.004*r,0,.0046],()=>box(b,[0,0,0],[w*.45,h*.46,.0026],0xc7c8c0,'metal',.0011),[0,.14,0])
    box(b,[-w*.23,0,.0044],[w*.1,h*.5,.004],m.nickel,'metal')
    b.detail(()=>{
      for(const i of sides)for(const j of sides)stud(b,i*w*.41,j*h*.36,.0021,.0026*r,m.nickel)
      if(ring)b.cable([[-w*.2,-h*.2,.006],[-w*.46,-h*.55,.007],[-w*.76,-h*.2,.004],[-w*.76,h*.24,.004],[-w*.44,h*.5,.007],[-w*.2,h*.2,.006]],
        .0009,m.nickel,'metal',8,3)
    })
  },[0,0,angle])
}

// Square socket for a camera bracket, a handrail foot or a foot loop.
export function mount(b:Build,x:number,y:number,z:number,r=1,tint:Paint=0xc9cac2,angle=0){
  b.at([x,y,z],()=>{
    const w=.052*r,k=.0085*r
    cover(b,[0,0,.003],w,w,.004,tint,'metal',.004)
    box(b,[0,0,.0034],[k*2.5,k*2.5,.0012],0x23261f,'rubber')
    for(const s of sides){
      box(b,[s*k*1.42,0,.0038],[k*.36,k*3.2,.002],m.nickel,'metal')
      box(b,[0,s*k*1.42,.0038],[k*2.5,k*.36,.002],m.nickel,'metal')
    }
    b.detail(()=>{for(const i of sides)for(const j of sides)stud(b,i*w*.37,j*w*.37,.003,.0034*r,m.nickel)})
  },[0,0,angle])
}

/** Artwork drawn on a comfortable canvas and stored at the size its
 * printed area needs, because every room shares one sheet of labels. */
export function art(id:string,w:number,h:number,scale:number,draw:(g:SKRSContext2D)=>void){
  return tile(id,Math.round(w*scale),Math.round(h*scale),g=>{g.scale(scale,scale);draw(g)})
}
// Printed legend whose letters keep their proportions on any plate.
const inks={light:['#efede2','#1b1f22'],dark:['#24282b','#efece0'],foil:['#c9cbc6','#1d2225'],yellow:['#efc23a','#1a1509'],
  blue:['#2c5488','#f3f3ec'],red:['#ab2f22','#f7f0e4']}
export function legend(b:Build,p:XYZ,w:number,h:number,text:string,style:keyof typeof inks='light'){
  const H=30,W=Math.round(Math.min(330,H*w/h)/12)*12,k=Math.min(1,Math.max(.6,h/.0165)),[bg,ink]=inks[style]
  b.decal(p,w,h,art('Nauka legend '+style+W+text,W,H,k,g=>{
    g.fillStyle=bg;g.fillRect(0,0,W,H);g.fillStyle=ink;g.textAlign='center'
    let size=24
    do g.font='600 '+size+'px Helvetica';while(g.measureText(text).width>W-6&&--size>9)
    g.fillText(text,W/2,H/2+size*.36,W-5)
  }))
}
/** Hazard plate with striped ends. */
export function warning(b:Build,p:XYZ,w:number,kind:'hot'|'cold'|'vent'|'power'){
  const [top,line]={hot:['ОСТОРОЖНО','ГОРЯЧО'],cold:['ОСТОРОЖНО','ХОЛОД'],vent:['ВНИМАНИЕ','НЕ ЗАКРЫВАТЬ'],power:['ВНИМАНИЕ','ПОД ТОКОМ']}[kind]
  b.decal(p,w,w*.46,tile('Nauka hazard '+kind,176,81,g=>{
    g.fillStyle='#efc02c';g.fillRect(0,0,176,81);g.fillStyle='#17150e'
    for(let i=-1;i<8;i++)for(const y of [0,68]){const x=26*i;g.beginPath();g.moveTo(x,y+13);g.lineTo(x+12,y);g.lineTo(x+25,y);g.lineTo(x+13,y+13);g.closePath();g.fill()}
    g.textAlign='center';g.font='bold 22px Helvetica';g.fillText(top,88,37,164);g.font='bold 19px Helvetica';g.fillText(line,88,60,164)
  }))
}
/** Pointer instrument with a metric scale and a glass rim. */
export function dial(b:Build,p:XYZ,r:number,reading:number,full:number,unit:string){
  b.at(p,()=>{
    lathe(b,[0,0,0],[[r,0],[r,.012],[r*.94,.0165],[r*.86,.0165],[r*.84,.012],[r*.84,0]],0x3a4043,'metal',24)
    const N=20,print=art('Nauka dial '+full+unit,150,150,.72,g=>{
      g.fillStyle='#ecebe0';g.fillRect(0,0,150,150);g.translate(75,75);g.fillStyle='#17191b';g.textAlign='center'
      g.font='bold 16px Helvetica';g.fillText(unit,0,38)
      for(let j=0;j<=40;j++){
        const a=(.76+1.48*j/40)*Math.PI;g.save();g.rotate(a);const big=j%8===0
        if(j>=34){g.fillStyle='#b23323';g.fillRect(62,-3,5,6);g.fillStyle='#17191b'}
        g.fillRect(big?48:55,-.9,big?14:7,big?2.6:1.5);g.restore()
        if(big){g.font='bold 13px Helvetica';g.fillText(String(+(full*j/40).toPrecision(3)),36*Math.cos(a),36*Math.sin(a)+5,26)}
      }
    }),at=(i:number):XYZ=>[r*.85*Math.cos(TAU*i/N),r*.85*Math.sin(TAU*i/N),.0105]
    const face=b.batch('print'),base=face.positions.length/3
    face.pieces.push({vertex:base,index:face.indices.length})
    const n=b.point([0,0,1]).sub(b.point([0,0,0])).normalize()
    for(let i=-1;i<N;i++){
      const q:XYZ=i<0?[0,0,.0105]:at(i),v=b.point(q)
      face.positions.push(v.x,v.y,v.z);face.normals.push(n.x,n.y,n.z);face.colors.push(1,1,1)
      face.uv.push(print[0]+(.5+q[0]/(r*1.7))*print[2],print[1]+(.5-q[1]/(r*1.7))*print[3])
      if(i>=0)face.indices.push(base,base+1+i,base+1+(i+1)%N)
    }
    b.at([0,0,.0125],()=>{b.box([r*.22,0,0],[r*.76,r*.05,.0015],0xa52a1c);b.disc([0,0,.0006],r*.11,.003,m.gun,'metal',8)},[0,0,(-.76-1.48*reading)*Math.PI])
  })
}

function bars(g:SKRSContext2D,r:Random,x:number,y:number,w:number,h:number){
  for(let i=0;i<w;){
    const s=r.pick([1,1,2,3])
    g.fillRect(x+i,y,s,h)
    i+=s+r.pick([1,2,2])
  }
}
// Engraved location plate with the bar code strip used on board.
export function tag(b:Build,x:number,y:number,z:number,number:string,{w=.078,angle=0,face=0xbfc0a2 as Paint,prefix='МЛМ'}={}){
  const h=w*.47
  b.at([x,y,z],()=>{
    cover(b,[0,0,.0016],w,h,.002,face,'metal',.0022)
    b.decal([0,0,.00185],w*.9,h*.88,tile('Nauka plate '+prefix,152,74,g=>{
      g.fillStyle='#fdfdf4';g.fillRect(0,0,152,74)
      g.fillStyle='#23271f'
      g.font='bold 15px Helvetica';g.fillText(prefix,6,24,38);g.fillText(prefix==='УМ'?'UM':'MLM',6,41,38)
      bars(g,new Random(4177),42,50,72,19)
    }),face)
    b.decal([w*.12,h*.17,.0023],w*.5,h*.44,tile('Nauka number '+number,58,24,g=>{
      g.fillStyle='#fdfdf4';g.fillRect(0,0,58,24);g.fillStyle='#23271f';g.textAlign='center';g.font='bold 26px Helvetica';g.fillText(number,29,21.5,56)
    }),face)
    b.detail(()=>{for(const s of sides)stud(b,s*w*.455,h*.36,.0016,.0021,m.nickel)})
  },[0,0,angle])
}
// Long engraved strip riveted at both ends.
export function strip(b:Build,x:number,y:number,z:number,w:number,h:number,text:string,tint:Paint=0xb9bb9d,angle=0){
  b.at([x,y,z],()=>{
    cover(b,[0,0,.0016],w,h,.0022,tint,'metal',h*.24)
    const px=Math.min(380,Math.round(48*w/h))
    b.decal([0,0,.00185],w*.86,h*.8,art('Nauka strip '+text+px,px,48,.7,g=>{
      g.fillStyle='#fff';g.fillRect(0,0,px,48)
      g.fillStyle='#22261f';g.textAlign='center';g.font='600 37px Helvetica'
      g.fillText(text,px/2,38,px-8)
    }),tint)
    b.detail(()=>{for(const s of sides)stud(b,s*(w*.5-h*.22),0,.0016,Math.min(.0032,h*.13),m.nickel)})
  },[0,0,angle])
}
export const velcro=(b:Build,x:number,y:number,z:number,w=.04,h=w,tint:Paint=0xe8e6dc)=>cover(b,[x,y,z+.0024],w,h,.0036,tint,'soft',.002)

// Blue tube carried in machined end blocks. The bolted feet and the way
// the block wraps the tube are what the crew's hands and knees meet.
export function rail(b:Build,x:number,y:number,z:number,span:number,vertical=false,lift=.058,r=.0125,tint:Paint=railBlue){
  b.at([x,y,z],()=>{
    b.rod([-span/2,0,lift],[span/2,0,lift],r,tint,'paint',14)
    for(const s of sides)b.at([s*span/2,0,0],()=>{
      cover(b,[0,0,.005],.05,.046,.006,0xc3c4bd,'metal',.004)
      box(b,[0,0,lift*.5+.002],[.017,.021,lift-.004],0xb7b9b3,'metal',.003)
      box(b,[0,0,lift],[.029,.033,.034],0xc6c7c1,'metal',.004)
      b.disc([s*.016,0,lift],.004,.005,m.nickel,'metal',6)
      b.detail(()=>{
        for(const i of sides)for(const j of sides)stud(b,i*.018,j*.0165,.005,.004,m.nickel)
        b.at([s*.0147,0,lift],()=>stud(b,0,0,0,.005,m.iron),[0,s*Math.PI/2,0])
      })
    })
  },[0,0,vertical?Math.PI/2:0])
}

// Hinged locker door in the cream sheet, with a piano hinge on one side
// and draw latches across the opposite joint.
export function door(b:Build,x:number,y:number,w:number,h:number,number:string,{side=1,z=.092,tint=cream as Paint,latches=2,fold=true}={}){
  panel(b,x,y,w,h,z,tint,.25)
  b.at([x,y,z],()=>{
    if(fold){
      // Pressed stiffening field.
      const u=w-.11,v=h-.1
      if(u>.12&&v>.1)for(const s of sides){
        box(b,[0,s*v/2,.0012],[u,.007,.0026],tint,'paint',.0012)
        box(b,[s*u/2,0,.0012],[.007,v,.0026],tint,'paint',.0012)
      }
    }
    const e=side*(w/2-.006)
    b.rod([-e,-h*.46,.001],[-e,h*.46,.001],.0048,m.nickel,'metal',8)
    b.detail(()=>{for(let i=0;i<Math.round(h/.085);i++)band(b,new Vector3(-e,h*-.45+i*.085,.001),new Vector3(-e,h*-.45+i*.085+.004,.001),.0057,m.iron,'metal',6)})
    for(let i=0;i<latches;i++)paddle(b,side*(w/2-.034),h*((i+.5)/latches-.5)*1.3,0,side>0?0:Math.PI,1,i===0)
    tag(b,-side*w*.2,h*.5-.085,0,number)
  })
}

// Section distribution board: recessed breakers down both sides and
// along the foot of a removable cover held by four quarter-turn studs.
export function breakerBoard(b:Build,x:number,y:number,z:number,w=.36,h=.3,name='РШП-А1',seed=1){
  b.at([x,y,z],()=>{
    const r=new Random(9127*seed+61)
    cover(b,[0,0,.004],w+.036,h+.036,.008,cream,'paint',.006)
    cover(b,[0,0,.006],w,h,.006,slate,'paint',.006)
    cover(b,[0,h*.11,.0105],w*.62,h*.62,.006,0x95a4ae,'paint',.012)
    cover(b,[0,h*.11,.0122],w*.5,h*.42,.003,0x8c9ba6,'paint',.01)
    legend(b,[0,h*.25,.0128],w*.3,.018,name,'foil')
    const slot=(px:number,py:number,sw:number,sh:number,k:number)=>b.at([px,py,.006],()=>{
      cover(b,[0,0,.0014],sw+.006,sh+.006,.002,0x7a8994,'metal',.002)
      box(b,[0,0,.0012],[sw,sh,.0018],0x14171a,'rubber')
      const on=!r.chance(.2)
      box(b,[sw*(on?.22:-.22),0,.0034],[sw*.3,sh*.6,.0036],k===3?0xa8402c:0xd9dad2,'polymer')
      b.detail(()=>{
        box(b,[-sw*(on?.22:-.22),0,.0022],[sw*.2,sh*.45,.0008],on?0x4b7a4d:0x9c3524)
        legend(b,[0,-sh*.95,.0003],sw*1.02,.0072,'ОТКЛЮЧЕНО','foil')
      })
    })
    for(let i=0;i<5;i++)slot((i-2)*w*.185,-h*.37,.042,.017,i)
    for(const s of sides)for(let j=0;j<4;j++)slot(s*w*.41,h*(.37-j*.17),.036,.015,j+5)
    for(const i of sides)for(const j of sides){
      b.disc([i*w*.475,j*h*.465,.0075],.0074,.005,m.silver,'metal',12)
      b.detail(()=>stud(b,i*w*.475,j*h*.465,.01,.005,m.nickel))
    }
    studRow(b,w+.036,h+.036,.004,.13,.009)
  })
}

// Bent-wire guard over a connector, as fitted to every payload outlet.
export function wireGuard(b:Build,x:number,y:number,z:number,w:number,h:number,angle=0){
  b.at([x,y,z],()=>{
    b.cable([[-w/2,0,0],[-w/2,0,h*.72],[-w*.36,0,h*.96],[0,0,h],[w*.36,0,h*.96],[w/2,0,h*.72],[w/2,0,0]],.0023,m.silver,'metal',14,6)
    b.detail(()=>{for(const s of sides)b.disc([s*w/2,0,.001],.0045,.004,m.nickel,'metal',8)})
  },[0,0,angle])
}

function turnedPlug(b:Build,r:number,mated:boolean){
  b.disc([0,0,.004],r*1.22,.008,m.nickel,'metal',10)
  if(!mated){
    b.disc([0,0,.0105],r,.007,m.aluminum,'metal',11)
    b.disc([0,0,.0141],r*.78,.0012,m.black,'rubber',12)
    b.detail(()=>{for(let i=0;i<5;i++)b.disc([r*.42*Math.cos(i*TAU/5),r*.42*Math.sin(i*TAU/5),.0149],r*.09,.0014,0xd8b76c,'metal',5)})
  }else{
    b.disc([0,0,.016],r*1.05,.017,0x6b6f66,'metal',11)
    b.disc([0,0,.03],r*.8,.013,m.gun,'metal',12)
    b.detail(()=>{for(let i=0;i<3;i++)band(b,new Vector3(0,0,.0102+i*.0045),new Vector3(0,0,.0118+i*.0045),r*1.1,m.nickel,'metal',12)})
  }
}
/** Round connector with an optional mated plug. The plug ends at z+.036. */
export function connector(b:Build,x:number,y:number,z:number,r=.013,mated=false,name?:string){
  b.at([x,y,z],()=>{
    box(b,[0,0,.001],[r*3,r*3,.003],alloy,'metal')
    turnedPlug(b,r,mated)
    b.detail(()=>{
      for(const i of sides)for(const j of sides)stud(b,i*r*1.22,j*r*1.22,.0025,.0021,m.nickel)
      if(name)legend(b,[0,r*1.9,.0004],Math.min(.05,.0065*name.length+.008),.0085,name,'foil')
    })
  })
}
// Payload power outlets and their switch rows, pale blue key caps.
export function powerBoard(b:Build,x:number,y:number,z:number,name='БПС-2',seed=1){
  b.at([x,y,z],()=>{
    const w=.188,h=.29
    cover(b,[0,0,.007],w,h,.011,slate,'paint',.007)
    for(let i=0;i<3;i++){
      connector(b,(i-1)*.054,.098,.007,.0115,(i+seed)%3===0,'X'+(i+1))
      wireGuard(b,(i-1)*.054,.098,.007,.046,.037)
    }
    for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      const on=(i*3+j*5+seed)%7!==0
      b.at([(i-2)*.031,.014-j*.043,.007],()=>{
        box(b,[0,0,.002],[.02,.025,.004],0x4c565e,'metal')
        b.at([0,0,.006],()=>box(b,[0,0,0],[.0145,.021,.0085],0xa9c2d4,'polymer',.002),[on?-.24:.24,0,0])
      })
    }
    led(b,-.07,-.107,.007,true,0x5bc27a,.0032)
    led(b,-.055,-.107,.007,false,0xe3a02c,.0032)
    legend(b,[.024,-.108,.0074],.092,.014,name,'foil')
    b.detail(()=>{
      for(let j=0;j<3;j++)legend(b,[0,.0345-j*.043,.0074],.13,.0072,['КАНАЛ 1 – 5','КАНАЛ 6 – 10','КАНАЛ 11 – 15'][j],'foil')
      for(const i of sides)for(const j of sides)stud(b,i*.086,j*.137,.007,.0046,m.nickel)
    })
  })
}

// Harness served with waxed orange lacing over glass cloth, clamped to
// the frame at intervals and breaking out to pale leads at its ends.
export function laced(b:Build,path:XYZ[],r=.017,clamps:number[]=[],tint:Paint=lacing,fan:XYZ[][]=[],pitch=.06){
  const curve=new CatmullRomCurve3(path.map(V)),length=curve.getLength()
  // The long corner runs are straight. The others turn within a hand's
  // width, and their rings fall between the ties, which would shade them.
  const n=Math.floor(length/pitch)
  b.cable(path,r,tint,'soft',pitch<.1?n*3:Math.ceil(length*11),8)
  const wrap=(t:number,w:number,rad:number,c:Paint,f:Finish='soft')=>{
    const p=curve.getPointAt(t),a=curve.getTangentAt(t).multiplyScalar(w/2)
    band(b,p.clone().sub(a),p.add(a),rad,c,f)
  }
  b.detail(()=>{
    for(let i=0;i<n;i++)wrap((i+.5)/n,.006,r*1.1,0x8d3b16)
  })
  for(const t of clamps)wrap(t,.014,r*1.17,0xb7b495,'metal')
  for(const run of fan)b.cable(run,.0046,0xdcdacd,'rubber',26,6)
  // Shrink boots close the serving where the leads leave it.
  if(pitch<.1)for(const e of [0,1]){
    const p=curve.getPointAt(e),t=curve.getTangentAt(e).multiplyScalar(e?1:-1)
    b.rod(p.clone().addScaledVector(t,-.022).toArray(),p.clone().addScaledVector(t,.012).toArray(),r*1.16,0x2b2f31,'rubber',12)
    b.rod(p.toArray(),p.clone().addScaledVector(t,.024).toArray(),r*.72,0x2b2f31,'rubber',10)
  }
}

// Steel-braided hose with white serving and a gilt ring at both ferrules.
export function flexHose(b:Build,path:XYZ[],r=.0095){
  const curve=new CatmullRomCurve3(path.map(V)),length=curve.getLength()
  new Sweep(curve,r,false).core(b,r,0x8b897c,'braid',8)
  const sleeve=(d:number,w:number,rad:number,c:Paint,f:Finish='soft')=>{
    const p=curve.getPointAt(Math.min(1,Math.max(0,d/length))),a=curve.getTangentAt(Math.min(1,Math.max(0,d/length))).multiplyScalar(w/2)
    band(b,p.clone().sub(a),p.add(a),rad,c,f,10)
  }
  for(const e of [0,1]){
    const at=(d:number)=>e?length-d:d
    sleeve(at(.036),.046,r*1.24,0xe6e3d6);sleeve(at(.007),.018,r*1.36,m.nickel,'metal')
    b.detail(()=>{for(const d of [.016,.056])sleeve(at(d),.003,r*1.31,0xc9a955)})
  }
}

// Convoluted air duct with a fine wire pitch. A ridge has one row on its
// crest and one on either side of the crease, whose normals lean along the
// hose, so it stays round up close.
export function airHose(b:Build,path:XYZ[],r=.07,tint:Paint=0xdcd8ca,pitch=.041,sides=14,cuffs=true){
  const curve=new CatmullRomCurve3(path.map(V)),n=Math.ceil(curve.getLength()/pitch)
  const rows=n*3,frame=curve.computeFrenetFrames(rows,false)
  const pos:number[]=[],nor:number[]=[],idx:number[]=[]
  for(let i=0;i<=rows;i++){
    const k=i%3,u=Math.min(1,(Math.floor(i/3)+[.08,.5,.92][k])/n)
    const c=curve.getPointAt(u),t=curve.getTangentAt(u)
    // Interpolate the parallel transported frame at the uneven station.
    const f=Math.min(rows,Math.round(u*rows)),lean=[-.8,0,.8][k]
    const rad=k===1?r*1.03:r*.955
    for(let j=0;j<sides;j++){
      const a=TAU*j/sides
      const ray=frame.normals[f].clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[f],Math.sin(a))
      ray.addScaledVector(t,-ray.dot(t)).normalize()
      const p=c.clone().addScaledVector(ray,rad)
      pos.push(p.x,p.y,p.z)
      const q=ray.addScaledVector(t,lean).normalize()
      nor.push(q.x,q.y,q.z)
      if(i<rows){
        const s=i*sides+j,e=i*sides+(j+1)%sides
        idx.push(s,e,e+sides,s,e+sides,s+sides)
      }
    }
  }
  const g=shape(pos,nor,idx)
  b.piece(g,new Matrix4(),tint,'polymer')
  g.dispose()
  if(cuffs)for(const e of [0,1]){
    const p=curve.getPointAt(e),t=curve.getTangentAt(e)
    const ringAt=(d:number,w:number,rad:number,c:Paint,f:Finish)=>b.rod(p.clone().addScaledVector(t,d-w/2).toArray(),p.clone().addScaledVector(t,d+w/2).toArray(),rad,c,f,24)
    ringAt(0,.05,r*1.06,alloy,'metal')
    ringAt(e?-.012:.012,.014,r*1.1,0x3b403f,'rubber')
    b.detail(()=>{
      const side=frame.normals[e?rows:0]
      const q=p.clone().addScaledVector(side,r*1.12)
      b.rod(q.clone().addScaledVector(t,-.004).toArray(),q.clone().addScaledVector(t,.03*(e?-1:1)).toArray(),.005,m.nickel,'metal',8)
    })
  }
}

/** Coil of spare lead hung on a hook with a black fastening loop. */
export function hank(b:Build,x:number,y:number,z:number,r:number,tint:Paint=0xe5e4dc,turns=5,seed=1){
  const q=new Random(3301*seed+17)
  b.at([x,y,z],()=>{
    for(let k=0;k<turns;k++){
      const a=q.f()*TAU,s=q.range(.86,1.06),pts:XYZ[]=[]
      for(let i=0;i<=10;i++){
        const t=TAU*i/10
        pts.push([r*s*Math.cos(t)*(1+.05*Math.sin(3*t+a)),r*s*Math.sin(t)*(1.06+.05*Math.cos(2*t+a)),.007+.006*k+.005*Math.sin(2*t+a)])
      }
      b.cable(pts,.0032,tint,'rubber',16,5)
    }
    box(b,[0,r*1.0,.006+turns*.003],[.021,.034,.012+turns*.0072],0x1d1f21,'soft',.005)
    b.disc([0,r*1.14,.012],.006,.03,m.nickel,'metal',10)
  })
}

/** Ball pen held flat, its clip uppermost. */
export function pen(b:Build,p:XYZ,tint:Paint,angle=0){
  b.at(p,()=>{
    b.rod([-.07,0,0],[-.012,0,0],.0056,tint,'polymer',8);b.rod([-.012,0,0],[.062,0,0],.0048,0x33373a,'polymer',8)
    b.rod([.062,0,0],[.072,0,0],.0021,m.silver,'metal',6);b.box([-.045,0,.0068],[.042,.0032,.0018],m.silver,'metal')
  },[0,0,angle])
}
