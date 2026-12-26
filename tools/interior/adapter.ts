import {Vector3} from 'three'
import {Build,outline,Random,TAU,Z,palette as p,type XYZ} from './mesh'
import {bag,handle} from './equipment'
import {duct,ratchet} from './textiles'
import {label} from './atlas'
import {cover} from './fittings/mechanical'
import {document} from './fittings/papers'
import {ration} from './fittings/rations'
import {write} from './fittings/thread'
import {terminal} from './harness'

const coral=0xd6a28b
const rail=0x216188
const n=80
// Distance from the centre to the edge of a unit square with round corners.
function rounded(x:number,y:number,corner=.4){
  const c=Math.abs(x),s=Math.abs(y),flat=1/Math.max(c,s),o=1-corner
  if(flat*Math.min(c,s)<=o)return flat
  const d=(c+s)*o
  return d+Math.sqrt(Math.max(0,d*d-2*o*o+corner*corner))
}

// Unity's aft hatch is a US common berthing mechanism. The diameter
// decreases along the sloped adapter, ending in a round docking ring.
export function aftBulkhead(b:Build,r:Random,w:number,h:number){
  const loop=(size:number,z:number)=>Array.from({length:n},(_,i):XYZ=>{
    const x=Math.cos(TAU*i/n),y=Math.sin(TAU*i/n),k=size*rounded(x,y)
    return [x*k,y*k,z]
  })
  const shell=outline(w,h,0,.26,n)
  b.strip(shell,loop(.837,0),coral)
  const steps=[
    [.837,0,coral],[.817,.024,0xb0765d],[.762,.025,0xcca086],[.737,.053,0xa4a19a],
    [.696,.072,p.silver],[.677,.063,p.rubber],[.658,.057,0x694d45],[.64,.068,p.silver],[.632,-.012,p.gray],
  ]
  for(let i=1;i<steps.length;i++){
    const [a,d,c]=steps[i],[a0,d0]=steps[i-1]
    b.strip(loop(a0,d0),loop(a,d),c,i===5?'rubber':'metal')
  }
  for(const pt of loop(.716,.069).filter((_,i)=>i%2===0))b.disc(pt,.007,.009,p.bolt,'metal',7)
  for(const side of [-1,1]){
    const x=side*.835
    handle(b,x,.008,.025,1.05,rail,true,.015)
    handle(b,side*.397,1.108,.034,.66,rail)
    for(const j of [-1,1]){
      const y=j*.625
      b.box([side*.703,y,.032],[.217,.072,.047],p.silver,'metal',.009)
      b.box([side*.768,y,.063],[.027,.053,.022],p.gray,'metal')
    }
    for(let j=-4;j<=4;j++){
      const y=j*.192
      b.box([side*r.range(.981,1.21),y,.006],[.052,.048,.012],r.pick([0xcba290,0xb48772,0xe9c2a9]),'soft')
    }
    b.box([side*1.07,-.413,.064],[.267,.539,.127],p.padded,'soft',.043)
    b.box([side*1.07,-.39,.132],[.271,.023,.021],p.gray,'soft')
    terminal(b,[side*.768,-.804,.014],.019,p.gray)
    b.cable([[side*1.19,-.39,.138],[side*.944,-.545,.159],[side*.833,-.731,.052],[side*.768,-.804,.055]],.006,p.black)
    b.fitting(side<0?'Hatch procedure':'Fire procedure',[side*.925,.898,.01],.18,.22,()=>{
      cover(b,[0,0,.006],.172,.212,.006,side<0?0x8f989c:0xb4392b,'polymer',.01)
      document(b,[0,-.008,.0065],.156,.182,side<0?'CLOSE AFT HATCH':'FIRE IN NODE 1',side<0?
        ['1  CLEAR DUCT AND CABLES','2  SWING LEAF ON HINGE','3  LATCH  CRANK CW X11','4  CHECK SEAL ALL ROUND','5  MPEV CLOSED','*REPORT TO MCC-H']:
        ['1  MASKS ON','2  POWER OFF AT RACK','3  FIND PORT  READ LABEL','4  NOZZLE IN  FULL CAN','5  LEAVE  CLOSE HATCH','*MEET IN SOYUZ'],{hold:'pins',curl:.15,accent:side<0?0x1f4f7d:0xb03a2a})
    })
  }
  // Stowed hatch leaf and geared opener above the entrance.
  b.box([0,.883,.083],[1.253,.439,.162],0x939599,'metal',.077)
  b.box([0,.904,.149],[1.131,.341,.059],0x939599,'metal',.026)
  b.box([-.071,.875,.184],[.308,.157,.032],0x51565b,'metal',.012)
  b.box([-.071,.875,.204],[.267,.118,.012],0x252d32,'rubber')
  handle(b,-.073,.888,.206,.195,p.silver,false,.019)
  b.disc([.396,.897,.194],.067,.036,p.alum)
  b.disc([.396,.897,.219],.055,.018,0x1a1c1e,'rubber')
  b.hoop([.396,.897,.231],.046,.006,p.bolt)
  for(const x of [-.421,-.171,.055,.248])b.disc([x,.771,.184],.027,.009,0xd4c483,'soft',12)
  b.decal([0,1.027,.182],.112,.061,label('EXIT','#f7f3ed','#a12c24',112,54))
  b.fitting('Hatch placard',[-.4,.925,.178],.17,.13,()=>{
    cover(b,[0,0,.003],.16,.125,.003,0xbfc2be,'metal',.005)
    b.detail(()=>{
      write(b,[0,.045,.0032],.0105,'CLOSING HATCH',0x20262b,{lift:.0001,weight:.19})
      for(const [i,text] of ['PULL LEAF DOWN','GUIDE INTO TRACK','TURN CRANK FULLY','CHECK BOTH FLAGS'].entries())
        write(b,[-.068,.02-i*.0205,.0032],.0082,(i+1)+'  '+text,0x20262b,{align:'left',lift:.0001})
    })
  })
  b.box([0,-.852,.026],[.885,.038,.052],p.gray,'metal')
  handle(b,0,-.856,.053,.69,rail)
  b.decal([0,-.97,.003],.361,.078,label('To FGB','#e8e5d8','#1a1d22',289,62))
  b.decal([.503,-.949,.004],.236,.048,label('PMA-1   /   ZARYA','#eddabe','#222435',244,42))
  for(let j=0;j<4;j++){
    const x=1.011+(j%2)*.146,y=.79-Math.floor(j/2)*.196-.36*(j%2)
    // Snacks taped up within reach of the table.
    b.fitting('Snack',[x,y,.034],.15,.18,()=>ration(b,r,[0,0,0],[.039,.042,r.range(-.184,.181)],[2,6,4,1][j],1.05))
    b.at([x,y+.085,.012],()=>b.box([0,0,0],[.17,.024,.0012],0xe2ddcb,'soft'),[-.5,0,.05*Math.sin(j*3)])
  }
  b.box([-.974,.59,.039],[.116,.25,.067],0xa63526,'paint',.012)
  b.decal([-.974,.612,.074],.083,.043,label('CUT','#9d1e16','#fff9ee',94,44))
  for(const side of [-1,1]){
    b.rod([-.974+side*.011,.49,.046],[-.974+side*.031,.31,.042],.008,p.silver)
    b.rod([-.974+side*.017,.442,.046],[-.974+side*.039,.31,.042],.013,0x282921,'rubber')
  }
  b.light([-.71,.442,.512],.519,[1,.75,.518])
}

export function pma(b:Build,dx:number,dy:number,l:number){
  const r=new Random(514128)
  const path=(t:number,x=0,y=0):XYZ=>[dx*t+x,dy*t+y,-l*t]
  const radius=(t:number)=>.632+.224*Math.sin(Math.PI*t)-.102*t
  const extent=(a:number,t:number,grow=0)=>{
    const rect=rounded(Math.cos(a),Math.sin(a))
    const circular=Math.min(1,t*1.58)
    return (radius(t)+grow)*(rect+(1-rect)*circular)
  }
  const boundary=(t:number,grow=0)=>Array.from({length:n},(_,i)=>{
    const a=TAU*i/n,r=extent(a,t,grow)
    return path(t,Math.cos(a)*r,Math.sin(a)*r)
  })
  const wall=(from:number,to:number)=>Array.from({length:2*(to-from)+1},(_,i)=>boundary((from+i/2)/19))
  b.lining(wall(0,2),0x999587,'metal')
  b.lining(wall(2,17),0x999587,'soft')
  b.lining(wall(17,19),0xbab4a6,'metal')
  for(let j=0;j<19;j++){
    const a=j/19
    if(j%3===1){
      b.strip(boundary(a),boundary(a+.003,-.015),p.gray,'metal')
      b.strip(boundary(a+.003,-.015),boundary(a+.009,-.017),p.alum,'metal')
      b.strip(boundary(a+.009,-.017),boundary(a+.012),p.bolt,'metal')
    }
  }
  // The pack rails follow the centre line. Keep the cabin-side opening
  // clear so that the crew can float through either way.
  for(let j=0;j<6;j++){
    const t=(j+.5)/6
    const k=j===0||j===5?8:9
    for(let i=0;i<k;i++){
      const a=TAU*i/k+(j%2===0?.14:0)+r.range(-.058,.058)
      const c=Math.cos(a),s=Math.sin(a)
      if(c>.431&&s>-.09||c<-.741&&s>0)continue
      const R=extent(a,t,-.038)
      const depth=Math.min(.277,Math.max(.114,R-.488))*r.range(.867,1.079)
      const at=path(t,c*R,s*R)
      const inward=new Vector3(-c,-s,-s*dy/l).normalize()
      b.face(at,inward,Z,()=>{
        const w=r.range(.378,.481),off=r.range(-.033,.028),h=r.range(.464,.565)
        b.box([0,0,-.034],[w*.862,h*.878,.127],0x918c7e,'soft',.043)
        bag(b,r,[0,off,.018],w,h,depth,r.range(-.212,.25))
        const lift=depth+.043
        if(j%2===0||i%2===0){
          const a=w*.495,y=r.range(-.163,.138)
          ratchet(b,[[-a,y,-.039],[-a*.96,y,lift*.676],[-a*.6,y,lift],[.018,y,lift],[a*.67,y,lift*.979],[a*.91,y,lift*.711],[a,y,-.027]],r.range(.019,.036),r.pick([0xb1b5ae,0xb2af9b,0x495164,0xa18e6d]),true,r.range(.28,.69))
        }
      })
    }
  }
  for(const side of [-1,1]){
    const route:XYZ[]=Array.from({length:9},(_,i)=>{
      const t=(i+.213)/8.43
      const a=(side>0?.417:2.693)+Math.sin(1+i*1.1)*.094
      const R=extent(a,t,-.118)
      return path(t,Math.cos(a)*R,Math.sin(a)*R)
    })
    const first=path(.076,side*.651,.33),last=path(.963,side*.534,.18)
    for(const t of [.083,.329,.621,.888]){
      const a=(side>0?.417:2.693)+Math.sin(1+(8.43*t-.213)*1.1)*.094
      const R=extent(a,t)
      const rail=(r:number)=>path(t,Math.cos(a)*r,Math.sin(a)*r)
      b.rod(rail(R+.015),rail(R-.126),.023,p.silver)
    }
    if(side>0)duct(b,[first,...route,last],.065,0xac422a,.022)
    else{
      duct(b,[first,...route,last],.041,0x96999a,.024)
      b.cable([first,...route.map(([x,y,z]):XYZ=>[x,y+.08,z]),last],.013,0x25262a,'rubber',48)
    }
  }
  for(const t of [.063,.532,.874]){
    const at=path(t,0,radius(t)-.137)
    b.at(at,()=>{
      b.box([0,.102,0],[.244,.177,.221],p.gray,'metal')
      b.box([0,0,0],[.279,.082,.317],0xc4b694,'paint',.016)
      b.box([0,-.046,-.007],[.217,.018,.233],0xf6ddac,'lamp',.006)
      b.light([0,-.238,.009],.282,[1,.812,.566])
    })
  }
}
