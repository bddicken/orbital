import {CylinderGeometry,Matrix4} from 'three'
import {Build,type XYZ} from '../interior/mesh'

// Common Russian-panel construction as seen in ISS035-E-013902,
// ISS055-E-006234, ISS065-E-349034 and ISS065-E-214029. In a deployed
// section +Z is outboard, X spans the chord and +Y is the cover glass.
const rim=0xd6cfc0,edge=0xada698,ivory=0xeae4d8
const steel=0x888887,brass=0xb18a53,shadow=0x423b31,aluminum=0xc7c7c2
const signs=[-1,1] as const
function glass(b:Build,x0:number,x1:number,z0:number,z1:number,rows:number,cols:number,u:number,v:number,notch=0){
  // UVs are in string units. Split the cover glass at the string
  // boundaries so the cut-away corner keeps the full cell pitch.
  const batch=b.batch('service')
  const dx=(x1-x0)/rows,dz=(z1-z0)/cols
  for(let j=0;j<cols;j++)for(let i=0;i<rows;i++){
    const lo=x0+i*dx,hi=lo+dx,s=z0+j*dz,t=s+dz
    const cut=notch&&j===0?notch>0?Math.max(0,hi-x1+notch):Math.max(0,x0-lo-notch):0
    const a=notch<0?cut:0,c=notch>0?cut:0
    const at=(x:number,z:number)=>b.point([x,.001,z])
    batch.quad(at(lo,s+a),at(lo,t),at(hi,t),at(hi,s+c),0xffffff,[u+j,v+i+1,1,-1])
    if(cut){
      const data=batch.uv
      data[data.length-8]+=a/dz
      data[data.length-2]+=c/dz
    }
  }
}
function plate(b:Build,sign:number,x:number,z:number,turn:number){
  // Small strain relief / terminal box. On the rear a dark inset
  // surrounds the two ribbon-cable contact points.
  b.at([sign*x,0,z],()=>{
    b.box([0,0,0],[.088,.024,.133],ivory)
    b.box([0,-.013,0],[.049,.006,.081],shadow)
    b.box([-.004,-.015,.003],[.025,.008,.074],steel,'metal')
    for(const j of signs){
      const k=j*.031
      b.quad([k-.004,-.0125,-.054],[k+.004,-.0125,-.054],[k+.004,-.0125,-.047],[k-.004,-.0125,-.047],steel,'metal')
      b.box([0,-.02,.03*j],[.018,.005,.011],aluminum,'metal')
    }
    b.box([0,.014,0],[.062,.006,.097],rim)
    b.box([0,-.018,.076],[.029,.012,.061],brass,'metal')
    b.box([.006,-.018,.107],[.047,.014,.012],edge,'metal')
  },[0,turn===1?Math.PI:0,0])
}

function leaf(b:Build,sign:number,inside:number,outside:number,z0:number,z1:number,
  rows:number,cols:number,u:number,v:number,notch=0){
  const w=outside-inside,m=(outside+inside)*.5,len=z1-z0
  const low=sign>0?inside:-outside,high=sign>0?outside:-inside
  glass(b,low+.009,high-.009,z0+.01,z1-.01,rows,cols,u,sign>0?v:-v-rows,sign*notch)
  const middle=(z1+z0)*.5
  for(const s of signs){
    const cut=s>0?notch:0
    b.box([sign*(m+s*(w*.5-.006)),0,middle+cut*.5],[.012,.025,len-cut],rim)
    const shorten=s<0?notch:0
    b.box([sign*(m-shorten*.5),0,middle+s*(len*.5-.006)],[w-shorten,.026,.012],rim)
  }
  if(notch){
    b.at([sign*(outside-notch*.5-.006),0,z0+notch*.5+.006],()=>{
      b.box([0,0,0],[notch*Math.SQRT2+.005,.026,.016],rim)
    },[0,-sign*Math.PI*.25,0])
  }
  // Slender mullions span the gaps between the framed cell strings.
  // Once they are thinner than a pixel, the glass shader draws them.
  for(let i=1;i<cols;i++){
    const z=z0+.01+i*(len-.02)/cols
    b.box([sign*m,-.002,z],[w-.016,.017,.01],i%2===0?edge:rim,'mullion')
  }
  for(let i=1;i<rows;i++){
    const x=inside+.009+i*(w-.018)/rows
    b.box([sign*x,-.001,middle],[.007,.013,len-.018],rim,'mullion')
  }
}

function hinge(b:Build,x:number,z:number,y=0,scale=1){
  b.box([x,y,z],[.071*scale,.06,.079],edge,'metal')
  b.rod([x-.054*scale,y-.011,z],[x+.054*scale,y-.011,z],.021,brass,'metal',7)
  for(const sign of signs)b.box([x+sign*.035*scale,y-.014,z],[.012,.049,.056],ivory)
}

function joint(b:Build,z:number,inner:boolean){
  const r=inner?.117:.141
  for(const side of signs){
    const x=side*r
    hinge(b,x,z,-.018)
    b.box([x,-.041,z],[.041,.054,.17],aluminum,'metal')
    b.box([x,-.042,z],[.051,.066,.047],shadow)
    for(const d of signs){
      b.box([x-side*.018,-.032,z+d*.113],[.062,.045,.051],edge,'metal')
      b.box([x-side*.019,-.047,z+d*.104],[.069,.019,.018],ivory)
    }
    b.rod([x+side*.022,-.054,z],[x+side*.058,-.054,z],.016,steel,'metal',6)
    // Bundles run clear of the hinge pin in a loop below the frame.
    for(let j=0;j<3;j++){
      const w=x-side*(.007+.013*j)
      b.cable([[w,-.032,z-.116],[w,-.061,z-.074],[w,-.098,z-.023],[w,-.098,z+.032],
        [w,-.066,z+.068],[w,-.032,z+.109]],.006,j===1?0x6b513f:0x99745b,'paint',9,5)
    }
  }
  b.box([0,-.047,z],[2*r,.036,.069],rim)
  b.box([0,-.064,z],[.13,.022,.062],steel,'metal')
}
function bearing(b:Build,start:number,z:number,inner:number){
  b.disc([0,0,(start+z)*.5],.087,z-start,steel,'metal',14)
  for(const [at,size]of [[start+.022,.138],[start+.061,.111],[z-.056,.102],[z-.014,.135]]){
    b.disc([0,0,at],size,.022,aluminum,'metal',16)
  }
  for(const s of signs){
    b.box([s*inner*.5,0,z],[inner+.011,.059,.044],rim)
    b.rod([0,0,start+.065],[s*inner,0,z+.097],.016,edge,'metal',6)
  }
}
function zvezda(){
  const b=new Build()
  bearing(b,1.503,1.775,.171)
  const joints=[...Array.from({length:5},(_,i)=>1.775+1.448*i),...Array.from({length:5},(_,i)=>9.015+1.4625*i)]
  for(let i=0;i<9;i++){
    const z0=joints[i]+.012,z1=joints[i+1]-.012,m=(z0+z1)*.5
    const long=i>=5,chord=long?1.937:1.664
    const inside=.181,split=long?1.058:1.027
    for(const s of signs){
      leaf(b,s,inside,split-.008,z0,z1,4,2,2*i,1)
      leaf(b,s,split+.008,chord,z0,z1,long?4:3,2,2*i,5,i===0?.189:0)
      for(const x of [inside+.063,split+.071])plate(b,s,x,z0+.145,1)
      for(const x of [split-.06,chord-.077])if(i>0&&!(i===5&&x>split))hinge(b,s*x,joints[i],-.004,.57)
      for(const z of [z0+.072,m,z1-.072])b.box([s*split,0,z],[.045,.017,.031],brass,'metal')
      b.box([s*.146,-.014,m],[.029,.053,z1-z0],rim)
      b.box([s*.146,-.042,m],[.022,.005,z1-z0],edge,'metal')
      b.box([s*.116,-.022,m],[.012,.024,z1-z0],shadow)
      b.box([s*.13,-.058,m],[.013,.014,z1-z0],0x8a6449)
      for(let j=0;j<5;j++){
        b.box([s*.159,-.005,z0+.063+j*.323],[.05,.025,.019],aluminum,'metal')
      }
    }
    // Short additional string down the centre, between the two longerons.
    const a=z0+.142,d=z1-.139
    glass(b,-.099,.099,a,d,1,2,i*2,0)
    b.box([0,-.006,m],[.017,.018,.016],rim)
    for(const end of [a,d])b.box([0,-.01,end],[.224,.027,.022],rim)
    for(const sign of signs){
      b.box([sign*.103,-.006,m],[.009,.018,d-a],rim)
      b.box([sign*.044,-.014,a+.027],[.069,.034,.056],ivory)
    }
    b.box([0,-.006,m],[.2,.012,.007],rim,'mullion')
    if(!i)joint(b,joints[0],false)
    joint(b,joints[i+1],false)
  }
  // Separate tip-mounted instruments and their stay brackets.
  for(const s of signs){
    const x=1.491*s
    b.box([x,0,14.884],[.147,.066,.041],aluminum,'metal')
    for(const d of signs)b.rod([x+d*.065,0,14.85],[x,0,14.98],.009,rim,'paint',6)
    b.disc([x,0,14.966],.065,.074,ivory,'paint',12)
    if(s===1){
      b.disc([x,0,15.011],.09,.023,brass,'metal',16)
      b.piece(new CylinderGeometry(.012,.099,.193,16),new Matrix4().makeRotationX(Math.PI/2).setPosition(x,0,15.119),rim)
      b.disc([x,0,15.219],.016,.014,shadow)
    }else for(const a of [-1,0,1])b.box([x+.052*a,0,15.033],[.025,.031,.073],edge,'metal')
  }
  b.rod([.131,0,14.867],[.211,0,15.135],.022,steel,'metal')
  b.rod([-.106,0,14.88],[.202,0,15.058],.012,rim,'metal')
  b.disc([.211,0,15.139],.064,.022,brass)
  b.disc([.211,0,15.164],.112,.016,ivory,'paint')
  b.disc([.211,0,15.195],.065,.055,edge)
  b.piece(new CylinderGeometry(.029,.062,.123,16),new Matrix4().makeRotationX(Math.PI/2).setPosition(.211,0,15.283),ivory)
  b.disc([.211,0,15.361],.022,.033,steel)
  return b
}

// The FGB and MLM share the short inboard section and three long
// panels on each wing. The folding four-bar links leave a small angular
// offset between the plane of each panel and the drive axis on Nauka.
function laboratory(stowed:boolean){
  const b=new Build()
  const start=stowed?1.752:1.632
  const first=stowed?2.247:3.075
  const repeat=stowed?1.047:2.984
  const rise=stowed?-2.782:.207
  const y0=stowed?1.39:-.104
  const x=.067
  const screw=(y:number,z:number)=>{
    b.rod([-.105,y,z],[.105,y,z],.024,steel,'metal',7)
    for(const s of signs){
      b.box([.081*s,y,z],[.033,.057,.054],brass,'metal')
      b.box([.099*s,y,z],[.007,.024,.026],ivory)
    }
  }
  const end=stowed?1.555:1.462
  bearing(b,end,start,.104)
  const links=(z:number,short:boolean,last=false)=>{
    const a:XYZ=[0,short?0:y0,z]
    const c:XYZ=[0,y0+rise,z+(short?first-start:repeat)]
    const d:XYZ=[0,y0,c[2]]
    const h:XYZ=[0,(a[1]+c[1])*.5,(a[2]+c[2])*.5]
    const spar=(x:number,from:XYZ,to:XYZ,w:number,t:number,color:number)=>{
      const y=to[1]-from[1],z=to[2]-from[2]
      b.at([x,(from[1]+to[1])*.5,(from[2]+to[2])*.5],()=>{
        b.box([0,0,0],[w,t,Math.hypot(y,z)],color)
      },[-Math.atan2(y,z),0,0])
    }
    for(const sign of signs){
      spar(x*sign,a,c,.028,.071,ivory)
      spar(x*sign,a,c,.03,.027,edge)
      const low:XYZ=short?h:[0,y0+rise,z]
      spar(sign*.029,low,last?h:d,.026,.068,rim)
      spar(sign*.029,low,last?h:d,.028,.022,steel)
      for(let j=1;j<10;j++){
        const v=j*.1
        b.box([sign*.067,a[1]+(c[1]-a[1])*v,z+v*(c[2]-z)],[.032,.021,.022],shadow)
      }
    }
    screw(h[1],h[2])
    screw(c[1],c[2])
    if(!last)screw(d[1],d[2])
    const pitch=-Math.atan2(c[1]-a[1],c[2]-a[2])
    const dz=Math.hypot(c[1]-a[1],c[2]-a[2])*.5-(short?.009:.012)
    b.at(h,()=>{
      const cols=short?2:4,offset=(stowed?42:24)+(short?0:2+4*Math.round((z-first)/repeat))
      for(const s of signs){
        leaf(b,s,.101,.971,-dz,dz,4,cols,offset,1)
        if(!short)leaf(b,s,.986,1.856,-dz,dz,4,cols,offset,5)
        for(const side of short?[-1]:signs){
          plate(b,s,.175,side*(dz-.168),side)
          if(!short)plate(b,s,1.06,side*(dz-.174),side)
          b.box([.082*s,-.006,side*(dz-.074)],[.084,.037,.052],ivory)
        }
        for(let j=0;j<cols;j++){
          const at=(j*2+1-cols)*dz/cols
          b.box([.091*s,-.002,at],[.042,.012,.021],brass,'metal')
          if(!short)hinge(b,s*.979,at,-.012,.66)
        }
      }
    },[pitch,0,0])
  }
  links(start,true)
  for(let j=0;j<3;j++)links(first+j*repeat,false,j===2)
  if(stowed)b.rod([0,-1.379,5.389],[0,-1.572,5.428],.025,rim)
  else b.rod([0,.096,11.968],[0,.097,12.179],.015,edge,'metal')
  return b
}

export function serviceWings(){
  return new Map<string,Build>([
    ['Zvezda',zvezda()],
    ['Nauka',laboratory(false)],
    ['Zarya',laboratory(true)],
  ])
}
