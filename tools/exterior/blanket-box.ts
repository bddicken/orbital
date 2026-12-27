import {Matrix4,Quaternion,Vector3} from 'three'
import {Build,type Finish,type XYZ} from '../interior/mesh'
import {Fixture} from '../worksites/machine'
import {faceHalf} from '../../src/station/mast-layout'

// End of the deployable mast. X points out along the mast, Y across
// the two blankets and Z toward their cells. X = 0 is the outside of
// the two lids. The rail seats and lengths were measured in IGOAL.
// S115-E-06184 shows the inner face and S116-E-06858 the open webs.
const {PI,cos,sin}=Math
const aluminum=0xc2c4c1,rim=0xdeceb6,white=0xe4e0d2,steel=0x989c9e,dark=0x39393a
const pale=0xd1d3ce,edge=0xaaa79c,amber=0xb16629,foil=0xeee4d0
const rotation=new Quaternion(),across=new Vector3(0,1,0)
const sides=[-1,1]

export function bar(b:Build,a:XYZ,c:XYZ,w:number,h:number,paint:number,f:Finish='metal'){
  const d=new Vector3(...c).sub(new Vector3(...a)),span=d.length()
  rotation.setFromUnitVectors(across,d.normalize())
  const m=new Matrix4().makeRotationFromQuaternion(rotation).setPosition(new Vector3(...a).lerp(new Vector3(...c),.5))
  b.local(m,()=>b.box([0,0,0],[w,span,h],paint,f))
}

// A turned drum with a rolled lip on both edges. The side openings
// admit the ties of the two outboard carriers. Build the returns at
// each end of a slot so that the wall has thickness in silhouette.
function drum(b:Build){
  const n=80
  const point=(x:number,r:number,i:number):XYZ=>[x,r*cos(i*2*PI/n),r*sin(i*2*PI/n)]
  const ring=(x:number,r:number)=>Array.from({length:n},(_,i)=>point(x,r,i))
  function lip(x:number,sign:number){
    const a=x-sign*.026,c=x-sign*.019
    const rim=(at:number,r:number)=>sign>0?ring(at,r):ring(at,r).reverse()
    b.strip(rim(a,.601),rim(a,.641),steel,'metal')
    b.loft([rim(a,.641),rim(c,.648),rim(x,.648)],pale,'metal')
    b.strip(rim(x,.648),rim(x,.602),aluminum,'metal')
    b.loft([rim(x,.602),rim(x-sign*.006,.595)],white,'metal')
  }
  lip(-.316,-1)
  lip(.015,1)
  const near=-.211,far=-.104
  const slots=[[5,14],[26,35]]
  for(const [a,c] of [[-.31,near],[far,.009]]){
    b.loft([ring(a,.604),ring(c,.604)],pale,'metal')
    b.loft([ring(c,.595),ring(a,.595)],steel,'metal')
  }
  for(const [i,[start,end]] of slots.entries()){
    const next=i===0?slots[1][0]:n+slots[0][0]
    const arc=(x:number,r:number)=>Array.from({length:next-end+1},(_,j)=>point(x,r,end+j))
    b.lining([arc(near,.604),arc(far,.604)],pale,'metal',{open:true})
    b.lining([arc(far,.595),arc(near,.595)],steel,'metal',{open:true})
    for(const k of [start,end]){
      const a=k===start?far:near,c=k===start?near:far
      b.quad(point(a,.604,k),point(c,.604,k),point(c,.595,k),point(a,.595,k),edge,'metal')
    }
    for(let k=start;k<end;k++)for(const x of [near,far]){
      const r=x===near?.595:.604,t=x===near?.604:.595
      b.quad(point(x,r,k),point(x,t,k),point(x,t,k+1),point(x,r,k+1),edge,'metal')
    }
  }
  // Inner web and radial ribs below the four longeron sockets. The
  // end of each 32-bay lattice enters a ferrule on the spider.
  b.rod([-.263,0,0],[-.248,0,0],.597,0xadaca4,'metal',n)
  const h=faceHalf
  b.rod([-.301,0,0],[-.243,0,0],.058,steel,'metal',16)
  for(let k=0;k<4;k++)b.at([0,0,0],()=>{
    b.box([-.277,0,h],[.028,2*h,.017],aluminum,'metal')
    b.box([-.278,0,h*.5],[.03,.016,h],pale,'metal')
    bar(b,[-.279,0,0],[-.279,h,h],.034,.019,aluminum)
    b.rod([-.301,0,h],[-.261,0,h],.033,steel,'metal',10)
    b.rod([-.324,h,h],[-.26,h,h],.029,steel,'metal',10)
    b.rod([-.314,h,h],[-.299,h,h],.036,rim,'metal',10)
    b.box([-.245,0,-.294],[.017,.021,.591],0x95948c,'metal')
  },[k*PI*.5+.164,0,0])
}

// Each side of the drum carries two triangular frames. There are
// separate diagonal stays on the sunward and shaded sides. Their
// height grows toward the rectangular end cap of the honeycomb box.
function brace(b:Build,side:number){
  const span=[.538,.791,1.026]
  const base=.061
  const back=(x:number,i:number):XYZ=>[x,span[i]*side,base]
  const front=(x:number,i:number):XYZ=>[x,span[i]*side,.089+i*.187]
  for(const [i,at] of [back,front].entries()){
    for(const x of [-.208,-.009])bar(b,at(x,0),at(x,2),.022,.022,aluminum)
    for(let k=0;k<2;k++){
      bar(b,at(-.205,k),at(-.009,k+1),.015,.016,white)
      bar(b,at(-.009,k),at(-.205,k+1),.012,.012,i?steel:pale)
    }
    for(let k=0;k<3;k++)bar(b,at(-.219,k),at(0,k),.018,.018,steel)
  }
  for(const x of [-.204,-.008]){
    bar(b,back(x,1),front(x,1),.014,.018,pale)
    bar(b,back(x,1),front(x,2),.014,.015,steel)
    bar(b,front(x,1),back(x,2),.013,.014,aluminum)
  }
  b.box([-.106,side*.566,.069],[.206,.053,.057],steel,'metal')
  b.box([-.105,side*1.03,.266],[.225,.052,.459],edge)
  // The short angled grip lands on a pair of offset lugs.
  bar(b,[-.005,side*.781,.074],[-.005,side*1.01,.23],.03,.044,steel)
  b.box([-.009,side*.795,.076],[.039,.093,.049],pale,'metal')
}

// An extruded, tapered lid closed at each end. The narrow top face
// carries the rail shoes. Inside the broad flange a piano hinge joins
// the end of the blanket to a shallow reflective liner.
function lid(b:Build,side:number){
  const y=side*3.31
  const section=(at:number):XYZ[]=>[
    [-.215,at,.038],[-.215,at,.495],[-.203,at,.495],[-.008,at,.384],
    [0,at,.374],[0,at,.16],[-.008,at,.149],[-.203,at,.038],
  ]
  const a=section(y-2.256),z=section(y+2.256)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    // Give the two chamfers and the broad face a common pitch for
    // their fasteners. Keep the narrow returns plain.
    if(i===2||i===4||i===6)b.quad(a[i],a[j],z[j],z[i],white,'laminate',[2,0,1,1])
    else b.quad(a[i],a[j],z[j],z[i],white)
  }
  for(const [k,line] of [a,z].entries()){
    const end=k?line:line.slice().reverse()
    for(let i=1;i<7;i+=2)b.quad(end[0],end[i],end[i+1],end[i+2],edge)
  }
  // The end plates and rails along the rim stand just proud of the tray.
  for(const h of [.041,.493])
    b.box([-.216,y,h],[.031,4.522,.013],pale,'metal')
  for(const h of [.157,.377])
    b.box([-.005,y,h],[.016,4.52,.017],steel,'metal')
  b.box([-.222,y,.274],[.018,4.504,.433],edge,'metal')
  const liner=(a:number,z:number):XYZ=>[-.2317,y+a*2.25,z]
  b.quad(liner(-1,.076),liner(-1,.487),liner(1,.487),liner(1,.076),foil,'laminate')
  b.box([-.228,y,.057],[.046,4.514,.046],dark,'metal')
  b.box([-.223,y,.034],[.083,4.527,.021],amber,'metal')
  b.box([-.241,y,.081],[.024,4.517,.011],aluminum,'metal')
  // The braided binding steps up from the retainer to the liner.
  const tie=(a:number,t:number):XYZ=>[-.257+t*.0044,y+a*2.22,.045+.034*t]
  b.quad(tie(-1,0),tie(-1,1),tie(1,1),tie(1,0),white,'laminate',[4,0,1,1])
  for(const dy of [-2.252,2.252])
    b.box([-.227,y+dy,.284],[.032,.012,.414],steel,'metal')
  // The rails on either edge of the centre saddle are about 45 cm
  // apart. The two brackets leave a clear passage under each bar.
  for(const s of sides){
    const h=.266+s*.226
    b.box([-.104,side*3.391,h],[.193,.301,.056],pale)
    b.box([-.02,side*3.391,h-s*.064],[.025,.302,.126],steel,'metal')
    for(const j of sides)
      b.box([-.106,side*3.391+j*.143,h-s*.056],[.181,.012,.111],pale)
  }
}

// The folded margin extends beyond the last electrical string. It
// turns over the clamp at each end, with an exposed copper return.
function returnStrip(b:Build,y:number){
  const path=[[-.32,.058],[-.275,.062],[-.259,.079],[-.245,.11],[-.235,.143],[-.235,.217]]
  for(let j=1;j<path.length;j++){
    const point=(i:number,s:number):XYZ=>[path[i][0],y+s*.064,path[i][1]]
    b.quad(point(j-1,-1),point(j,-1),point(j,1),point(j-1,1),j===5?0x955229:0xde822a,'metal')
  }
  b.box([-.237,y,.209],[.008,.13,.014],rim,'metal')
}

export function blanketLid(){
  const b=new Build()
  b.at([0,0,-.139],()=>drum(b))
  b.box([.01,0,.058],[.017,1.159,.034],0xb79857,'metal')
  for(const s of sides){
    brace(b,s)
    lid(b,s)
    for(const y of [1.134,5.483])returnStrip(b,s*y)
  }
  return b
}

// Much smaller than the grips. Batch these together at the centre of
// the travelling lid and omit them in the distant view.
export function lidFittings(){
  const b=new Fixture(0)
  function screw(x:number,y:number,z:number,face=1,r=.007){
    b.bolt(x,y,z,r*1.28,new Vector3(face,0,0))
  }
  for(let i=0;i<40;i++){
    const a=2*PI*(i+.5)/40,y=.624*cos(a),z=.624*sin(a)-.139
    screw(-.316,y,z,-1)
    screw(.015,y,z)
  }
  for(let k=0;k<4;k++)b.at([0,0,-.139],()=>{
    const h=faceHalf
    b.rod([-.304,-.045,h],[-.304,.045,h],.015,rim,'metal',10)
    screw(-.31825,0,h,-1,.008)
    for(const j of sides){
      screw(-.293,h+j*.05,h,-1)
      screw(-.293,h,h+j*.05,-1)
    }
    // Gusset attached to the radial rib under the square end bay.
    const corners:XYZ[]=[[-.293,h-.099,h],[-.293,h,h+.062],[-.293,h+.062,h],[-.293,h,h-.099]]
    b.quad(corners[0],corners[1],corners[2],corners[3],aluminum,'metal')
  },[k*PI*.5+.164,0,0])
  for(const s of sides){
    const at=(y:number)=>s*y
    const bearing=(x:number,y:number,z:number)=>{
      const side=x<-.1?-1:1
      b.rod([x-.013,y,z],[x+.013,y,z],.023,edge,'metal',12)
      screw(side>0&&Math.abs(y)<.6?.0185:x+.013*side,y,z,side)
    }
    for(const x of [-.217,-.003]){
      for(const h of [.064,.282,.459])bearing(x,at(1.009),h)
      for(const h of [.061,.281])bearing(x,at(.79),h)
      bearing(x,at(.574),.074)
    }
    // Two runners under the truss and a plaque on the broad face.
    b.box([.003,at(1.376),.261],[.008,.149,.084],0x71706d,'metal')
    for(const y of [1.316,1.436])screw(.007,at(y),.261,1,.0038)
    for(const h of [.217,.297]){
      b.box([.002,at(1.187),h],[.005,.068,.008],0x996542,'metal')
    }
    for(const h of [.063,.462]){
      b.box([-.236,at(3.31),h],[.009,4.494,.006],rim,'metal')
    }
    for(const y of [1.134,5.483]){
      screw(-.241,at(y),.209,-1,.004)
    }
    for(let i=0;i<=10;i++){
      const y=at(1.212+i*.42)
      if(i>0&&i<10){
        b.box([-.233,y,.28],[.003,.006,.388],0xb29569,'metal')
        screw(-.234,y,.271,-1,.004)
      }
      b.box([-.242,y,.081],[.026,.017,.018],dark,'metal')
      b.box([-.245,y,.09],[.022,.015,.008],pale,'metal')
      for(const h of [.035,.497]){
        const z=h<.2?-1:1
        b.box([-.211,y,h+z*.004],[.04,.028,.019],steel,'metal')
        b.rod([-.191,y,h],[-.225,y,h],.008,edge,'metal',8)
        b.rod([-.21,y,h],[-.21,y,h+z*.018],.006,rim,'metal',6)
      }
    }
    // Six hinge locks per side of the lid, level with the straps.
    for(let i=0;i<6;i++){
      const y=at(1.201+i*.844)
      for(const h of [.156,.378]){
        const z=h<.2?-1:1
        b.box([.004,y,h],[.01,.045,.031],aluminum,'metal')
        b.box([.006,y,h+z*.013],[.019,.022,.016],dark,'metal')
        b.rod([.014,y-.023,h+z*.012],[.014,y+.023,h+z*.012],.007,rim,'metal',8)
        for(const j of sides)screw(.009,y+j*.015,h-z*.005,1,.004)
      }
      b.box([-.211,y,.026],[.071,.05,.009],edge,'metal')
      b.box([-.247,y,.04],[.016,.05,.034],steel,'metal')
    }
  }
  return b
}
