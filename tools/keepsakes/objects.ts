import {BufferGeometry,Color,Float32BufferAttribute,LatheGeometry,Matrix4,PlaneGeometry,TorusGeometry,Vector2,Vector3} from 'three'
import {Build,Random,TAU,type Paint,type XYZ,type Finish} from '../interior/mesh'
import {blend,capsule,carve,chain,ellipsoid,mesh,noise,slab} from './solid'
import type {Part} from './export'

const still=new Matrix4()
const rgb=(hex:number):XYZ=>new Color(hex).toArray() as XYZ
const mix=(a:XYZ,b:XYZ,t:number):XYZ=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*Math.max(0,Math.min(1,t))) as XYZ
const lathe=(b:Build,profile:[number,number][],paint:Paint,finish:Finish,at:XYZ=[0,0,0],sides=48)=>
  b.piece(new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),sides),new Matrix4().makeTranslation(...at),paint,finish)

// The Larrivée Parlor: a short-scale body, spruce top and dark sides.
export function guitar():Part[]{
  const b=new Build(true)
  const length=.455,depth=.094
  // Half width along the body, from the tail to the neck joint.
  const half=(t:number)=>{
    const lower=.171*Math.sqrt(Math.max(0,1-((t-.29)/.29)**2))
    const upper=.123*Math.sqrt(Math.max(0,1-((t-.79)/.21)**2))
    const waist=.108
    const s=(a:number,c:number,x:number)=>{const u=Math.max(0,Math.min(1,(x-a)/(c-a)));return u*u*(3-2*u)}
    if(t<.29)return lower
    if(t>.79)return upper
    const mid=t<.57?.171+(waist-.171)*s(.29,.57,t):waist+(.123-waist)*s(.57,.79,t)
    return mid
  }
  const steps=72,cols=36
  const plate=(z:number,color:(x:number,y:number)=>XYZ,finish:Finish)=>{
    const pos:number[]=[],col:number[]=[],norm:number[]=[],index:number[]=[]
    for(let i=0;i<=steps;i++){
      // Crowd the rows at both ends, where the outline turns quickly.
      const t=.5-.5*Math.cos(Math.PI*i/steps),w=half(t),y=t*length-.24
      for(let j=0;j<=cols;j++){
        const x=(j/cols*2-1)*w
        pos.push(x,y,z);norm.push(0,0,Math.sign(z));col.push(...color(x,y))
      }
    }
    for(let i=0;i<steps;i++)for(let j=0;j<cols;j++){
      const a=i*(cols+1)+j,c=a+cols+1
      index.push(a,a+1,c+1,a,c+1,c)
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new Float32BufferAttribute(norm,3))
    g.setAttribute('color',new Float32BufferAttribute(col,3))
    g.setIndex(index)
    b.piece(g,still,0xffffff,finish)
  }
  const spruce=(x:number,y:number):XYZ=>{
    const grain=.5+.5*Math.sin(x*1900+noise(x*40,y*3,2)*2.4)
    return mix(rgb(0xd9a257),rgb(0xbb7c35),.34*grain+.22*(noise(x*30,y*7,0)*.5+.5))
  }
  const mahogany=(x:number,y:number):XYZ=>mix(rgb(0x5b2813),rgb(0x3a180c),noise(x*160,y*9,4)*.5+.5)
  plate(depth/2,spruce,'varnish')
  plate(-depth/2,mahogany,'varnish')
  const rim=(z:number,grow=0):XYZ[]=>{
    const out:XYZ[]=[]
    const n=60
    for(let i=0;i<=n;i++){const t=.5-.5*Math.cos(Math.PI*i/n);out.push([half(t)+grow,t*length-.24,z])}
    for(let i=n-1;i>0;i--){const t=.5-.5*Math.cos(Math.PI*i/n);out.push([-half(t)-grow,t*length-.24,z])}
    return out
  }
  b.loft([rim(-depth/2),rim(-depth/6),rim(depth/6),rim(depth/2)],0x57260f,()=>'varnish')
  for(const s of [-1,1]){
    const z=s*depth/2
    b.strip(rim(z,.0012),rim(z-s*.0035,.0012),0xe9dfc4,'varnish')
    b.strip(rim(z+s*.0006,.0012),rim(z+s*.0006,-.0025),0xe9dfc4,'varnish')
  }
  const hole=.112
  b.disc([0,hole-.03,depth/2+.0004],.0405,.0006,0x0c0705,'felt',48)
  for(const [r,t,c] of [[.0455,.0012,0x25130b],[.0505,.0022,0xe5d4ab],[.0545,.0011,0x25130b]] as const)
    b.hoop([0,hole-.03,depth/2+.0005],r,t*.55,c,'varnish',60)
  // Bridge, saddle and pins.
  const bridge=-.105
  b.box([0,bridge,depth/2+.0045],[.142,.026,.009],0x2a1711,'varnish',.0035)
  b.box([0,bridge+.006,depth/2+.0105],[.066,.0026,.006],0xefe7d2,'varnish')
  for(let i=0;i<6;i++)b.sphere([(i-2.5)*.0104,bridge-.006,depth/2+.0105],[.0024,.0024,.0024],0xf2ead5,'gloss')
  // Neck and fretboard.
  const joint=length-.24,nut=joint+.295,face=depth/2+.0062
  const neck=mesh(carve(.002,chain([[0,joint-.06,.033],[0,joint+.03,.036],[0,nut,.039]],[.026,.0235,.0205],.01),
    slab([0,joint+.15,depth/2+.027],[.1,.6,.054])),[-.05,joint-.1,-.02],[.05,nut+.02,.07],.004,q=>mahogany(q.x,q.y))
  b.piece(neck,still,0xffffff,'varnish')
  const board=(y:number)=>.0278-.006*(y-(hole+.005))/(nut-hole)
  const y0=hole+.012
  b.quad([-board(y0),y0,face],[board(y0),y0,face],[board(nut),nut,face],[-board(nut),nut,face],0x24130d,'varnish')
  for(const s of [-1,1])b.quad([s*board(y0),y0,face],[s*board(y0),y0,depth/2-.002],[s*board(nut),nut,depth/2-.002],[s*board(nut),nut,face],0x24130d,'varnish')
  b.quad([-board(y0),y0,depth/2],[board(y0),y0,depth/2],[board(y0),y0,face],[-board(y0),y0,face],0x24130d,'varnish')
  const scale=nut-bridge-.006
  for(let i=1;i<19;i++){
    const y=nut-scale*(1-2**(-i/12))
    if(y<y0)break
    b.rod([-board(y)+.001,y,face+.0003],[board(y)-.001,y,face+.0003],.0009,0xc9ccc8,'metal',6)
    if([5,7,9,12].includes(i)){
      const mid=y+scale*(2**(-(i-1)/12)-2**(-i/12))/2
      for(const x of i===12?[-.01,.01]:[0])b.disc([x,mid,face+.0002],.0026,.0006,0xe4e3db,'gloss',14)
    }
  }
  b.box([0,nut+.002,face+.0006],[board(nut)*2,.0045,.006],0xefe7d2,'varnish')
  // Slotted headstock with six tuners.
  b.at([0,nut+.076,depth/2-.012],()=>{
    b.box([0,0,0],[.066,.148,.0145],0x4c2110,'varnish',.004)
    b.box([0,.001,.0078],[.064,.145,.0012],0x20100a,'varnish')
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const y=.045-i*.04
      b.disc([s*.017,y,.012],.0034,.013,0xd6d6cf,'metal',12)
      b.rod([s*.031,y,-.002],[s*.044,y,-.002],.0021,0xcfcfc7,'metal',8)
      b.box([s*.0475,y,-.002],[.0068,.0165,.0105],0xe8e3d3,'gloss',.003)
    }
  },[-.23,0,0])
  for(let i=0;i<6;i++){
    const u=(i-2.5)/2.5,r=[.00105,.0009,.00078,.0007,.0006,.00055][i]
    const a:XYZ=[u*.026,bridge+.006,depth/2+.0137],c:XYZ=[u*.0178,nut,face+.0031]
    b.rod(a,c,r,i<4?0x9c6b35:0xb9bab6,'varnish',6)
    const s=u<0?-1:1,k=u<0?i:5-i
    b.rod(c,[s*.0165,nut+.125-(2-k)*.0385-.041,face+.0005-.018*(k+1)/3],r,i<4?0x9c6b35:0xb9bab6,'varnish',6)
  }
  // A strip of Velcro on the lower bout, as on everything else aboard.
  b.box([.098,-.17,depth/2+.0012],[.05,.024,.002],0xe9e5d6,'felt',.0008)
  return [{name:'guitar',build:b}]
}

export function bell():Part[]{
  const mount=new Build(true),swing=new Build(true)
  const brass=0xd0953c
  lathe(swing,[[.001,.004],[.011,.004],[.017,0],[.029,-.006],[.0345,-.02],[.037,-.042],[.041,-.062],[.05,-.081],[.063,-.0955],[.0665,-.1],
    [.0655,-.1032],[.0615,-.1025],[.0475,-.083],[.0385,-.063],[.0345,-.042],[.032,-.021],[.026,-.009],[.001,-.006]],brass,'brass',[0,0,0],72)
  for(const [r,y] of [[.0358,-.024],[.0525,-.0835]] as const)swing.piece(new TorusGeometry(r,.0011,6,72),
    new Matrix4().makeRotationX(Math.PI/2).setPosition(0,y,0),brass,'brass')
  swing.hoop([0,.0095,0],.0072,.0026,brass,'brass',22)
  swing.rod([0,-.004,0],[0,-.093,0],.0017,0x6a5a42,'metal',8)
  swing.sphere([0,-.094,0],[.0088,.0088,.0088],0x8f6b35,'brass')
  // Fancy-work rope: a braided lanyard with three Turk's heads.
  const drop=(t:number):XYZ=>[.0035*Math.sin(t*5),-.103-t*.135,.004*Math.sin(t*3.2)]
  for(let k=0;k<3;k++)swing.cable(Array.from({length:34},(_,i)=>{
    const t=i/33,[x,y,z]=drop(t),a=t*46+k*TAU/3
    return [x+.0026*Math.cos(a),y,z+.0026*Math.sin(a)] as XYZ
  }),.0021,k?0xe9e2cf:0x2d4b74,'felt',130,6)
  for(const t of [.18,.62,.98]){
    const [x,y,z]=drop(t)
    for(let k=-1;k<=1;k++)swing.piece(new TorusGeometry(.0055,.0024,7,18),new Matrix4().makeRotationX(Math.PI/2+k*.16).setPosition(x,y+k*.0036,z),0xe9e2cf,'felt')
  }
  mount.box([0,-.02,-.083],[.074,.115,.009],0x5b3219,'varnish',.003)
  mount.box([0,-.02,-.0775],[.05,.09,.005],brass,'brass',.002)
  for(const x of [-1,1])for(const y of [-1,1])mount.disc([x*.029,-.02+y*.047,-.0775],.0036,.003,0xc3bfae,'metal',10)
  mount.cable([[0,-.05,-.075],[0,-.018,-.05],[0,.015,-.026],[0,.022,0]],.0046,brass,'brass',20,10)
  mount.sphere([0,.022,.002],[.0062,.0062,.0062],brass,'brass')
  return [{name:'mount',build:mount},{name:'swing',build:swing,pivot:[0,.017,0]}]
}

export function tomatoes():Part[]{
  const fruit=new Build(true),bag=new Build(true)
  const random=new Random(9)
  for(const [at,r,seed] of [[[-.017,-.022,.001],.0142,3],[[.017,-.029,-.001],.0128,8]] as [XYZ,number,number][]){
    const field=(x:number,y:number,z:number)=>{
      const u=x-at[0],v=y-at[1],w=(z-at[2])*1.45
      const a=Math.atan2(u,v),d=Math.hypot(u,v,w)
      const fold=.0016*Math.sin(a*9+seed+noise(u*150,v*150,w*150)*2.6)+.0013*noise(u*330+seed,v*330,w*330)+.0021*noise(u*110,v*110,w*110+seed)
      return (d-r-fold)*.62
    }
    fruit.piece(mesh(field,[at[0]-.022,at[1]-.022,-.017],[at[0]+.022,at[1]+.022,.017],.00095,q=>{
      const crease=noise(q.x*330+seed,q.y*330,q.z*330)
      return mix(rgb(0x8f1f10),rgb(0x3a0d08),.45-crease*.55+.2*noise(q.x*120,q.y*120,seed))
    }),still,0xffffff,'skin')
    for(let i=0;i<5;i++){
      const a=i*TAU/5+seed
      fruit.cable([[at[0],at[1]+r*.86,at[2]+.002],[at[0]+.004*Math.cos(a),at[1]+r*1.02,at[2]+.004*Math.sin(a)],[at[0]+.0085*Math.cos(a),at[1]+r*.92,at[2]+.0075*Math.sin(a)]],.0007,0x4d4a21,'skin',6,5)
    }
  }
  // Two sheets that meet at the welded edges.
  const w=.128,h=.142
  for(const s of [-1,1]){
    const g=new PlaneGeometry(w,h,56,62),pos=g.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),u=2*x/w,v=2*y/h
      const swell=Math.max(0,(1-u*u)*(1-v*v))**.55
      const lump=.0165*Math.exp(-(((x)/.036)**2+((y+.025)/.03)**2))
      const crumple=.0032*noise(x*52+s*3,y*52,s*9)+.0018*Math.abs(noise(x*120,y*120+s*5,2))
      pos.setZ(i,s*(.0005+swell*(.0045+lump+crumple)))
      pos.setX(i,x*(1-.025*swell)+.0016*noise(y*60,s,1))
    }
    g.computeVertexNormals()
    bag.piece(g,still,0xffffff,'film')
  }
  for(const y of [.0555,.0588])bag.box([0,y,0],[w-.004,.0016,.0024],y<.057?0x2f6fb4:0xdfe6ea,'gloss')
  fruit.box([.026,.03,.0082],[.05,.022,.0006],0xf1eee2,'felt')
  for(let i=0;i<3;i++)fruit.box([.026-(i===2?.006:0)+random.range(-.001,.001),.0355-i*.0056,.0087],[i===2?.026:.039,.0011,.0002],0x27313d,'felt')
  return [{name:'fruit',build:fruit},{name:'bag',build:bag}]
}

export function intBall():Part[]{
  const b=new Build(true),eyes=new Build(true)
  const R=.1
  // A white shell with an equatorial band and fan inlets set into it.
  const dirs:XYZ[]=[]
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])dirs.push([x*.62,y*.6,z*.5])
  const holes=dirs.map(d=>{const l=Math.hypot(...d);return d.map(v=>v/l*(R+.004)) as XYZ})
  const shell=carve(.0022,ellipsoid([0,0,0],[R,R,R]),
    ...holes.map(at=>ellipsoid(at,[.0205,.0205,.0205])),
    (x,y,z)=>Math.max(Math.abs(y)-.0008,-(Math.hypot(x,y,z)-(R-.0012))),
    (x,y,z)=>Math.max(Math.abs(z-.062)-.0008,-(Math.hypot(x,y,z)-(R-.0012))))
  b.piece(mesh(shell,[-.108,-.108,-.108],[.108,.108,.108],.0031,q=>{
    const back=q.z<-.06
    const deep=Math.hypot(q.x,q.y,q.z)<R-.0032
    return deep?rgb(0x24282c):back?rgb(0xb9c0c5):rgb(0xe9ebe8)
  }),still,0xffffff,'shell')
  for(const at of holes){
    const n=[at[0],at[1],at[2]].map(v=>v/(R+.004)) as XYZ
    const c=n.map(v=>v*(R-.0085)) as XYZ
    b.rod(c,n.map((v,i)=>c[i]+v*.0022) as XYZ,.0165,0x15181a,'gloss',20)
    b.rod(c,n.map((v,i)=>c[i]+v*.0045) as XYZ,.0044,0x53595e,'gloss',14)
    const l=Math.hypot(n[2],n[0])
    const u:XYZ=[n[2]/l,0,-n[0]/l],v:XYZ=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
    // A moulded rim hides the edge where the inlet meets the shell.
    b.piece(new TorusGeometry(.0192,.0016,8,34),new Matrix4().makeBasis(new Vector3(...u),new Vector3(...v),new Vector3(...n))
      .setPosition(...n.map(q=>q*(R-.0016)) as XYZ),0xcfd4d5,'shell')
    for(let k=0;k<5;k++){
      const a=k*TAU/5,e=[0,1,2].map(i=>c[i]+n[i]*.0032+(u[i]*Math.cos(a)+v[i]*Math.sin(a))*.0145) as XYZ
      b.rod(n.map((q,i)=>c[i]+q*.0032) as XYZ,e,.0017,0x6b7278,'gloss',5)
    }
  }
  // Glossy face plate, camera and the two ring lights.
  const plate=mesh((x,y,z)=>Math.max(Math.abs(Math.hypot(x,y,z)-R)-.0016,Math.hypot(x/.066,(y-.012)/.039)*.05-.05,-z),
    [-.075,-.04,.05],[.075,.06,.108],.0019,()=>rgb(0x0d1013))
  b.piece(plate,still,0xffffff,'gloss')
  const ring=(x:number)=>{
    const y=.012,z=Math.sqrt(R*R-x*x-y*y)+.0012
    return {at:[x,y,z] as XYZ,turn:[-Math.asin(y/R),Math.asin(x/R),0] as XYZ}
  }
  for(const s of [-1,1]){
    const {at,turn}=ring(s*.036)
    eyes.at(at,()=>eyes.hoop([0,0,.0006],.0132,.0026,0x9fdcff,'glow',40),turn)
  }
  b.at([0,.012,R+.0002],()=>{
    b.disc([0,0,.001],.0112,.005,0x2a2e32,'metal',30)
    b.disc([0,0,.0038],.0084,.0012,0x07080c,'gloss',30)
    b.sphere([0,0,.0028],[.0072,.0072,.0032],0x10131f,'gloss')
  },[-.12,0,0])
  b.disc([0,-.052,.0855],.0024,.002,0x101214,'gloss',12)
  b.box([0,-.072,.0705],[.026,.0055,.001],0x2b5ea6,'felt')
  return [{name:'ball',build:b},{name:'eyes',build:eyes}]
}

const stud=.008
/** Plastic bricks in their own grid: 8 mm wide and 9.6 mm tall. */
export function bricks():Part[]{
  const b=new Build(true)
  const white=0xeceee9,gray=0x9aa1a5,dark=0x565c62,gold=0xc98a2a,navy=0x1d2f52
  const brick=(x:number,y:number,z:number,w:number,l:number,paint:Paint,plates=3,studs=true)=>{
    const h=.0032*plates
    b.box([x*stud,y*.0032+h/2,z*stud],[w*stud-.0002,h-.0001,l*stud-.0002],paint,'brick',.0003)
    if(studs)for(let i=0;i<w;i++)for(let j=0;j<l;j++)
      b.rod([(x+i-(w-1)/2)*stud,y*.0032+h,(z+j-(l-1)/2)*stud],[(x+i-(w-1)/2)*stud,y*.0032+h+.0017,(z+j-(l-1)/2)*stud],.0024,paint,'brick',12)
  }
  // Truss across Z, modules along X, matching the station's own axes.
  for(let i=-4;i<=4;i++)brick(0,0,i*8,2,8,i%2?gray:white,2)
  for(let i=-17;i<=17;i++)brick(0,2,i*2,1,2,i%3?gray:dark,1)
  const wing=(x:number,z:number)=>{
    b.rod([Math.sign(x)*stud,.0055,z*stud],[x*stud,.0055,z*stud],.0016,gray,'brick',8)
    for(const s of [-1,1]){
      const cx=Math.sign(x)*13.5
      brick(cx,1,z+s*1.55,21,3,gold,1,false)
      for(let i=0;i<10;i++)b.box([(cx-9.4+i*2.08)*stud,.0065,(z+s*1.55)*stud],[stud*1.95,.0006,stud*2.8],i%2?navy:0x243a63,'brick')
      b.rod([(cx-10.5)*stud,.0072,(z+s*1.55)*stud],[(cx+10.5)*stud,.0072,(z+s*1.55)*stud],.0009,0xd9d4c2,'brick',6)
    }
  }
  for(const z of [-32,-24.5,24.5,32])for(const x of [-14,14])wing(x,z)
  for(const z of [-11,11])for(let i=0;i<3;i++){
    brick(-6.4,1,z+(i-1)*2.1,11,2,white,1,false)
    for(let k=0;k<5;k++)b.box([(-10.4+k*2.1)*stud,.00655,(z+(i-1)*2.1)*stud],[.0006,.0004,stud*1.9],gray,'brick')
  }
  const round=(a:XYZ,c:XYZ,r:number,paint:Paint)=>{
    b.rod(a.map(v=>v*stud) as XYZ,c.map(v=>v*stud) as XYZ,r*stud,paint,'brick',26)
    const dir=[0,1,2].map(i=>c[i]-a[i]),l=Math.hypot(...dir),n=Math.round(l/1.2)
    for(let k=1;k<n;k++){
      const m=a.map((v,i)=>v+dir[i]*k/n),e=.05/l
      b.rod(m.map((v,i)=>(v-dir[i]*e)*stud) as XYZ,m.map((v,i)=>(v+dir[i]*e)*stud) as XYZ,r*stud*1.012,0xb7bcbd,'brick',26)
    }
  }
  const y=-2.2
  round([-20,y,0],[-13.6,y,0],1.05,0xd8d9d1)
  round([-13.4,y,0],[-7.2,y,0],1.05,0xc9ccc4)
  round([-7,y,0],[-5.8,y,0],.7,dark)
  round([-5.6,y,0],[-3,y,0],1.2,white)
  round([-2.8,y,0],[2.2,y,0],1.2,white)
  round([2.4,y,0],[5.6,y,0],1.2,white)
  round([5,y,1.3],[5,y,5.4],1.2,white)
  round([5,y,-1.3],[5,y,-7.4],1.25,white)
  round([5,y+1.2,-5.2],[5,y+3.4,-5.2],1.15,white)
  round([-4.4,y,1.2],[-4.4,y,4.2],1,white)
  round([-4.4,y,-1.2],[-4.4,y,-4.8],1.2,white)
  round([-4.4,y-1.1,-3.4],[-4.4,y-2,-3.4],.9,dark)
  round([-13.4,y-1,0],[-13.4,y-7,0],1,0xd3d3c8)
  round([-13.4,y+1,0],[-13.4,y+2.8,0],.8,0xc3c6bd)
  round([-23.2,y,0],[-20.2,y,0],.75,0x7e8a72)
  brick(-1,-6,0,2,2,gray,5,false)
  brick(5,-6,-9.4,4,3,gray,2)
  b.rod([1.4*stud,.012,1*stud],[4*stud,.034,2.2*stud],.0022,0xf0efe8,'brick',10)
  b.rod([4*stud,.034,2.2*stud],[8.5*stud,.021,3*stud],.0022,0xf0efe8,'brick',10)
  for(const at of [[1.4*stud,.012,1*stud],[4*stud,.034,2.2*stud],[8.5*stud,.021,3*stud]] as XYZ[])b.sphere(at,[.0034,.0034,.0034],dark,'brick')
  return [{name:'station',build:b}]
}

const square=.0264
export const chessSquare=square
function piece(kind:string,light:boolean):Build{
  const b=new Build(true),c=light?0xe6d9b8:0x2b1a12
  const foot:[number,number][]=[[0,0],[.0094,0],[.0096,.0016],[.0086,.003],[.0078,.0036],[.0084,.0048],[.0062,.0064]]
  const turn=(rest:[number,number][],scale=1)=>lathe(b,[...foot,...rest].map(([r,y])=>[r*scale,y] as [number,number]),c,'varnish',[0,0,0],28)
  b.rod([0,-.0012,0],[0,.0002,0],.0085,0xdeded6,'felt',20)
  if(kind==='P')turn([[.004,.0105],[.0036,.0148],[.0056,.0158],[.0034,.0168],[.0054,.0196],[.0058,.0222],[.0046,.0248],[0,.0262]],.88)
  if(kind==='R'){
    turn([[.0052,.012],[.005,.0188],[.0068,.0204],[.0072,.0262],[.0052,.0262],[.005,.0238],[0,.0236]])
    for(let i=0;i<4;i++)b.box([.0058*Math.cos(i*TAU/4),.0268,.0058*Math.sin(i*TAU/4)],[.0036,.0028,.0036],c,'varnish')
  }
  if(kind==='B'){
    turn([[.0046,.013],[.0036,.0212],[.0062,.0226],[.0034,.0238],[.0054,.0276],[.0056,.0304],[.0036,.035],[.0012,.0366],[.0022,.0382],[0,.04]])
  }
  if(kind==='Q'){
    turn([[.005,.0142],[.0038,.0262],[.0068,.028],[.0036,.0294],[.0052,.035],[.0076,.0404],[.0052,.0402],[.003,.0424],[0,.0428]])
    for(let i=0;i<8;i++)b.sphere([.0068*Math.cos(i*TAU/8),.0408,.0068*Math.sin(i*TAU/8)],[.0014,.0014,.0014],c,'varnish')
    b.sphere([0,.044,0],[.0021,.0021,.0021],c,'varnish')
  }
  if(kind==='K'){
    turn([[.0052,.0146],[.004,.0278],[.007,.0296],[.0038,.031],[.0054,.0372],[.0068,.0424],[.003,.0444],[0,.0452]])
    b.box([0,.0494,0],[.0021,.0092,.002],c,'varnish')
    b.box([0,.0502,0],[.0068,.0021,.002],c,'varnish')
  }
  if(kind==='N'){
    turn([[.0058,.0082],[0,.0084]])
    const head=blend(.004,chain([[0,.007,.0005],[0,.0145,-.0022],[0,.0225,-.0012],[0,.0262,.0014]],[.0062,.0055,.0046,.0038],.002),
      chain([[0,.0252,.002],[0,.0222,.0072],[0,.0202,.0098]],[.0036,.003,.0025],.002),
      capsule([-.0018,.0272,-.0006],[-.0021,.0312,-.0016],.0012,.0005),capsule([.0018,.0272,-.0006],[.0021,.0312,-.0016],.0012,.0005))
    b.piece(mesh(carve(.001,head,capsule([-.004,.0196,.0112],[.004,.0196,.0112],.0006)),[-.01,0,-.012],[.01,.034,.015],.0009,()=>rgb(c)),still,0xffffff,'varnish')
  }
  return b
}
export function chess():Part[]{
  const b=new Build(true),w=square*8
  b.box([0,-.0045,0],[w+.026,.008,w+.026],0x4a2816,'varnish',.0025)
  b.box([0,-.0008,0],[w+.004,.0022,w+.004],0x1c1611,'felt')
  for(let i=0;i<8;i++)for(let j=0;j<8;j++)
    b.box([(i-3.5)*square,.0004,(j-3.5)*square],[square-.0008,.0016,square-.0008],(i+j)%2?0xe0dac4:0x2f5b41,'felt')
  // Elastic across the corners holds the board to the wall.
  for(const s of [-1,1])for(const t of [-1,1])
    b.rod([s*(w/2+.012),.0004,t*(w/2-.024)],[s*(w/2-.024),.0004,t*(w/2+.012)],.0014,0x14171a,'felt',6)
  const parts:Part[]=[{name:'board',build:b}]
  for(const kind of 'PNBRQK')for(const light of [true,false])parts.push({name:(light?'w':'b')+kind,build:piece(kind,light),repeated:true})
  return parts
}

export function spatula():Part[]{
  const b=new Build(true)
  const blade=(z:number)=>[[-.016,.0,z],[-.026,.034,z],[-.038,.05,z],[-.038,.135,z],[.038,.135,z],[.038,.05,z],[.026,.034,z],[.016,0,z]] as XYZ[]
  b.strip(blade(-.0006),blade(.0006),0xc9ccca,'metal')
  for(const z of [-.0006,.0006]){
    const q=blade(z)
    b.quad(q[2],q[3],q[4],q[5],0xd2d5d3,'metal')
    b.quad(q[1],q[2],q[5],q[6],0xd2d5d3,'metal')
    b.quad(q[0],q[1],q[6],q[7],0xd2d5d3,'metal')
  }
  // A smear of the gray repair paste it was testing.
  b.piece(mesh((x,y,z)=>Math.max(Math.abs(z-.0012)-.0016-.0011*noise(x*90,y*90,1),Math.hypot((x-.006)/.027,(y-.104)/.024)*.02-.02+.005*noise(x*80,y*80,3)),
    [-.04,.07,-.004],[.045,.135,.008],.0012,()=>rgb(0x4a4d4f)),still,0xffffff,'felt')
  b.rod([0,.004,0],[0,-.03,0],.0065,0xb5babb,'metal',16)
  b.piece(mesh(blend(.006,chain([[0,-.024,0],[0,-.08,0],[0,-.15,0],[0,-.208,0]],[.0135,.0165,.0145,.0165],.006)),[-.025,-.235,-.025],[.025,0,.025],.0024,
    q=>Math.abs((q.y+.115)%.016)<.0032&&q.y>-.18&&q.y<-.05?rgb(0x20262d):rgb(0x245a94)),still,0xffffff,'grip')
  b.hoop([0,-.234,0],.0105,.0022,0xc4c8c8,'metal',24)
  // The end of the tether that should have held it.
  b.cable([[0,-.245,0],[.012,-.275,.01],[-.008,-.31,.026],[.02,-.345,.022],[.038,-.35,-.004]],.0024,0xd9c9a2,'felt',36,6)
  return [{name:'spatula',build:b}]
}

export function toolbag():Part[]{
  const b=new Build(true)
  const white=(q:{x:number;y:number;z:number}):XYZ=>mix(rgb(0xe7e4da),rgb(0xc7c2b3),noise(q.x*9,q.y*9,q.z*9)*.35+.25)
  const body=(x:number,y:number,z:number)=>slab([0,0,0],[.56,.31,.25],.052)(x,y,z)+.011*noise(x*9,y*10,z*9)+.0048*noise(x*24,y*22,z*24)
  b.piece(mesh(body,[-.32,-.2,-.17],[.32,.2,.17],.0115,white),still,0xffffff,'cloth')
  const lid=(x:number,y:number,z:number)=>Math.max(body(x,y,z)-.011,.055+.012*Math.sin(x*12)-y)
  b.piece(mesh(lid,[-.33,.02,-.19],[.33,.21,.19],.0105,q=>white(q).map(v=>v*.96) as XYZ),still,0xffffff,'cloth')
  for(const x of [-.17,.17]){
    const ring:XYZ[]=[]
    for(let i=0;i<=26;i++){
      const a=i/26*TAU,c=Math.cos(a),s=Math.sin(a),k=1/Math.max(Math.abs(c)/.146,Math.abs(s)/.176)
      const r=k*.93+.012
      ring.push([x+.004*Math.sin(a*3),s*r,c*r])
    }
    for(let i=0;i<26;i++){
      const [p0,p1]=[ring[i],ring[i+1]]
      b.quad([p0[0]-.017,p0[1],p0[2]],[p0[0]+.017,p0[1],p0[2]],[p1[0]+.017,p1[1],p1[2]],[p1[0]-.017,p1[1],p1[2]],0xb8b09a,'cloth')
    }
    b.box([x,.05,.152],[.046,.034,.014],0x9da3a5,'metal',.004)
  }
  b.cable([[-.17,.168,0],[-.1,.225,.012],[.02,.236,.014],[.12,.222,.004],[.17,.166,0]],.011,0xc6bea8,'cloth',30,10)
  for(const s of [-1,1]){
    b.hoop([s*.31,.05,0],.027,.0048,0xb4b9ba,'metal',26)
    b.at([s*.337,.026,.004],()=>{
      b.hoop([0,-.03,0],.02,.0042,0x9b8f63,'metal',22)
      b.box([0,-.062,0],[.02,.04,.012],0x8f959a,'metal',.004)
    },[0,.6,s*.5])
  }
  // The tether that was not hooked to anything.
  b.cable([[.337,-.06,.004],[.39,-.14,.05],[.36,-.25,.11],[.44,-.33,.07],[.56,-.35,.1],[.6,-.27,.16]],.0058,0xd8cba5,'cloth',60,7)
  for(let i=0;i<4;i++)b.box([-.09+i*.06,-.03,.141+.004*(i%2)],[.047,.105,.02],i%2?0xd6d2c5:0xcac5b5,'cloth',.007)
  b.rod([-.09,.04,.15],[-.092,-.02,.15],.008,0xd6a13a,'metal',12)
  b.rod([.03,.05,.152],[.029,-.02,.151],.0065,0x2f6faa,'grip',12)
  return [{name:'bag',build:b}]
}

export function stockings():Part[]{
  const cord=new Build(true)
  const parts:Part[]=[{name:'cord',build:cord}]
  const n=7,span=1.16
  const sag=(x:number)=>.018-.052*(1-(2*x/span)**2)+.004*Math.sin(x*19)
  const line:XYZ[]=Array.from({length:30},(_,i)=>{const x=(i/29-.5)*(span+.07);return [x,sag(x),0]})
  cord.cable(line,.0028,0x28442d,'felt',110,6)
  const colors=[0xb3202a,0x1f6b42,0xe6dfd0,0xb3202a,0x2a558c,0x1f6b42,0xb3202a]
  const bulbs=[0xffc36b,0xff5a48,0x7de08a,0x72b7ff]
  for(let i=0;i<25;i++){
    const x=(i/24-.5)*span
    cord.sphere([x,sag(x)-.011,.004],[.0042,.0074,.0042],bulbs[i%4],'glow')
    cord.rod([x,sag(x),0],[x,sag(x)-.005,.004],.0032,0x223d29,'gloss',8)
  }
  for(let i=0;i<n;i++){
    const b=new Build(true),x=(i-(n-1)/2)*span/n,y=sag(x)-.006
    const toe=1
    const shape=blend(.02,chain([[0,-.028,0],[0,-.085,0],[toe*.004,-.128,.001]],[.0315,.0295,.029],.012),
      chain([[toe*.004,-.13,.001],[toe*.036,-.15,.001],[toe*.062,-.152,.001]],[.029,.0265,.024],.014))
    const flat=(q:number,r:number,s:number)=>shape(q,r,s*1.65)*.72+.0016*noise(q*70+i*9,r*60,s*70)
    const main=rgb(colors[i]),trim=rgb(colors[i]===0xe6dfd0?0xb3202a:0xe9e5d8)
    b.piece(mesh((q,r,s)=>flat(q-x,r-y,s),[x-.1,y-.195,-.03],[x+.1,y-.012,.03],.0046,q=>{
      const u=(q.x-x)*toe,v=q.y-y
      const knit=1+.13*noise(q.x*210,q.y*330,q.z*210)
      const patch=u>.056||Math.hypot(u+.02,v+.146)<.021
      const band=i%3===1&&Math.abs(((v+1)%.026)-.013)<.0042&&v>-.11
      return (patch||band?trim:main).map(c=>c*knit) as XYZ
    }),still,0xffffff,'felt')
    b.piece(mesh((q,r,s)=>blend(.008,capsule([x-.026,y-.022,0],[x+.026,y-.022,0],.0165))(q,r,s*.92)+.0035*noise(q*150,r*150,s*150+i),
      [x-.055,y-.05,-.026],[x+.055,y+.008,.026],.0046,()=>rgb(0xf0ede3)),still,0xffffff,'felt')
    b.piece(new TorusGeometry(.0085,.0018,6,18),new Matrix4().makeTranslation(x-.028*toe,y+.0045,0),0xe9e5d8,'felt')
    if(i===1||i===5){
      // A striped cane made of short alternating segments.
      const cane:XYZ[]=Array.from({length:19},(_,k)=>{
        const t=k/18
        return t<.6?[x+.012*toe,y-.03+t*.115,.002]:[x+(.012-.0125*(1-Math.cos((t-.6)*7.8)))*toe,y+.039+.0125*Math.sin((t-.6)*7.8),.002]
      })
      for(let k=0;k<18;k++)b.rod(cane[k],cane[k+1],.0034,k%2?0xf3f0e9:0xc02a30,'gloss',9)
    }
    if(i===3)b.box([x+.006,y+.01,0],[.03,.034,.017],0xc58f3a,'gloss',.002)
    parts.push({name:'sock '+i,build:b,pivot:[x,y+.004,0]})
  }
  return parts
}
