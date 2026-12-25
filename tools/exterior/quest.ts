import {Build,V,Y,Z,TAU,outline,palette as p,type XYZ} from '../interior/mesh'
import {questOrigin,cutDepth} from '../../src/station/quest'
import {label} from './graphics'

const barrel=.901
const seam=0x888986,steel=0xbcc0c2
const circle=(r:number,z:number)=>outline(r,r,z,1,112)
const D=(r:number,z:number)=>circle(r,z).map(([x,y])=>[x,Math.min(y,r-cutDepth),z] as XYZ)
const up=V([0,0,1])
const first=-.662,last=1.17
const radial=(a:number,t:number,r=barrel):XYZ=>[Math.sin(a)*r,t,Math.cos(a)*r]
const corner=Math.PI/3

function endPlate(b:Build){
  b.disc([0,0,0],barrel,.027,0xb8babc,'metal',96)
  b.hoop([0,0,.024],.864,.021,steel,'metal',96)
  b.hoop([0,0,.031],.835,.008,p.gray,'rubber',96)
  b.hoop([0,0,.038],.817,.014,0xdcdcd8,'metal',96)
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    const sector=(r:number,k:number,z:number):XYZ[]=>{
      const start=Math.asin(k/r)
      const outer=Array.from({length:25},(_,j):XYZ=>{
        const a=start+j*(Math.PI/2-2*start)/24
        return [Math.cos(a)*r,Math.sin(a)*r,z]
      })
      const inner=Array.from({length:8},(_,j):XYZ=>{
        const a=Math.PI/2-j*Math.PI/14
        return [k+.088*Math.cos(a),k+.088*Math.sin(a),z]
      })
      return [...outer,...inner]
    }
    const profiles=[[.827,.035,.025],[.823,.039,.055],[.804,.047,.065],[.747,.101,.065],
      [.738,.112,.074],[.724,.127,.077],[.711,.141,.062],[.703,.149,.058],[.469,.217,.058],[.443,.225,.058]]
    for(let j=1;j<profiles.length;j++){
      const ring=(a:number[])=>sector(a[0],a[1],a[2])
      b.strip(ring(profiles[j-1]),ring(profiles[j]),j===1?0x999989:j===4?0xe4dfd1:0xc8c9c6,'paint')
    }
    const edge=sector(.443,.225,.058)
    for(let j=0;j<edge.length;j++)b.quad(edge[j],edge[(j+1)%edge.length],[.267,.267,.058],[.267,.267,.058],0xc8c9c6)
    b.box([.412,0,.046],[.638,.058,.044],0x87744d,'metal')
    for(const x of [.146,.729]){
      b.box([x,0,.074],[.067,.05,.049],0xb79353,'metal',.006)
      b.disc([x,0,.102],.009,.008,p.bolt,'metal',8)
    }
    for(let j=0;j<14;j++){
      const a=(j+.5)*Math.PI/28
      b.disc([.85*Math.cos(a),.85*Math.sin(a),.047],.0063,.009,p.bolt,'metal',6)
    }
    b.at([.729,.222,.076],()=>b.decal([0,0,.001],.134,.028,label('A/L • '+(i+1))),[0,0,1.879])
  },[0,0,Math.PI/4+TAU*i/4])
  b.disc([0,0,.083],.13,.063,p.alum,'metal',32)
  b.disc([0,0,.12],.108,.027,p.white,'paint',32)
  for(let i=0;i<8;i++)b.disc([.104*Math.cos(i*TAU/8),.104*Math.sin(i*TAU/8),.14],.009,.021,p.bolt,'metal',6)
}

function panel(b:Build,i:number,j:number,y0:number,y1:number){
  const a0=corner+i*Math.PI/6
  const a1=a0+Math.PI/6
  const curve=(a:number,y:number,z=0)=>radial(a,y,barrel+z)
  const x=(t:number)=>a0+(a1-a0)*t
  const y=(t:number)=>y0+(y1-y0)*t
  const shell=(a0:number,a1:number,y0:number,y1:number,z:number,r:number,c:number,n=9)=>{
    for(let k=0;k<n;k++){
      const a=x(a0+(a1-a0)*k/n),d=x(a0+(a1-a0)*(k+1)/n)
      b.quad(curve(a,y(y0),z),curve(d,y(y0),z),curve(d,y(y1),r),curve(a,y(y1),r),c,'metal')
    }
  }
  shell(0,1,0,1,-.004,-.004,0x716d63)
  shell(.013,.987,.01,.99,0,0,0xbdbfbe)
  shell(.062,.938,.059,.084,0,.008,0xd1d0ca)
  shell(.062,.938,.916,.942,.008,0,0xd1d0ca)
  shell(.062,.938,.084,.916,.008,.008,(i+j)%3===0?0xc6c6c3:0xc3c4c4)
  for(const s of [.064,.936]){
    const z=s>.5?1:-1
    for(let k=0;k<2;k++){
      const a=x(s),d=x(s-z*.026)
      const t=k===0?.059:.51,f=k===0?.51:.941
      b.quad(curve(a,y(t),0),curve(d,y(t),.008),curve(d,y(f),.008),curve(a,y(f),0),0xbdbcb9,'metal')
    }
  }
  for(const s of [.036,.964])for(const t of [.036,.964]){
    const a=x(s)
    b.rod(curve(a,y(t),-.001),curve(a,y(t),.004),.0053,p.bolt,'metal',6)
  }
  if((i+2*j)%4===1)b.face(curve(x(.5),y(.757),.01),V(curve(x(.5),0)),Y,()=>{
    b.decal([0,0,.001],.133,.032,label('A/L C'+(j+1)+'–'+(i+1)))
  })
}
function threshold(b:Build){
  const h=barrel*Math.sin(corner)
  const apron=outline(h,(last-first)/2,0,0,112).map(([x,y])=>[x,y+(last+first)/2,Math.sqrt(barrel*barrel-x*x)] as XYZ)
  const foot=D(.653,0).map(([x,y])=>[x,y,Math.sqrt(barrel*barrel-x*x)] as XYZ)
  let prior=apron
  for(let j=1;j<=10;j++){
    const row=apron.map(([x,y],n):XYZ=>{
      const u=x+(foot[n][0]-x)*j/10,v=y+(foot[n][1]-y)*j/10
      return [u,v,Math.sqrt(barrel*barrel-u*u)]
    })
    b.strip(prior,row,0xbfc0bf,'metal')
    prior=row
  }
  b.strip(foot,D(.641,.944),0x9c9c93,'metal')
  const sections=[
    [.641,.944,steel],[.637,.957,0xc7c9cc],[.628,.971,0xdedbd0],[.621,.984,0x737778],
    [.619,1.016,0xcbd0d1],[.615,1.032,p.alum],[.606,1.039,0xe6e6df],
    [.581,1.039,p.alum],[.576,1.027,p.rubber],[.567,1.027,0x68584e],[.564,1.037,p.alum],
    [.534,1.037,0xd7cba8],[.527,1.033,0xe6e0d3],[.519,1.011,0xd0c7ae],
    [.519,.969,0xc8c5b4],[.51,.963,0x70665d],[.51,.951,p.alum],
    [.512,.902,0x9b9c98],[.516,.898,p.bolt],[.518,.877,p.silver],
    [.518,.72,0xbcb8ab],[.511,.714,0x4d5559],[.509,.663,0xb5b6b2],[.507,.656,p.gray],
    [.503,.656,0x77756d],
  ]
  for(let i=1;i<sections.length;i++){
    const [r0,z0]=sections[i-1],[r,z,c]=sections[i]
    b.strip(D(r0,z0),D(r,z),c,'metal')
  }
  for(const [k,[x,y]] of D(.593,1.041).entries())if(k%2===0){
    b.disc([x,y,1.039],.009,.005,p.alum,'metal',12)
    b.disc([x,y,1.043],.0053,.004,0x66564a,'metal',6)
  }
  for(const s of [-1,1]){
    b.rod([s*.328,.515,1.056],[s*.077,.515,1.056],.016,p.gray,'metal',18)
    for(const v of [.098,.165,.235,.305]){
      b.box([s*v,.546,1.019],[.049,.11,.036],p.alum,'metal',.008)
      b.disc([s*v,.577,1.04],.009,.013,p.bolt,'metal',6)
    }
    b.at([s*.671,.185,.897],()=>{
      b.box([0,0,0],[.095,.114,.059],0x808586,'metal',.008)
      b.box([0,0,.041],[.081,.077,.038],p.alum,'metal',.006)
      b.hoop([0,0,.069],.023,.005,p.gray)
    },[0,s*.641,0])
  }
  b.decal([0,.746,.91],.196,.052,label('CREW LOCK','#9f3822','#efe2c0'))
  for(const y of [.644,1.102])for(let k=-6;k<6;k++){
    const x=corner*k/6
    b.rod(radial(x,y,.903),radial(x+corner/6,y,.903),.006,0xc6c7c3,'metal',8)
  }
}
export function crewBarrel(b:Build){
  b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    threshold(b)
    const edges=[first,-.18,.295,.693,last]
    for(let i=0;i<8;i++)for(let j=0;j<4;j++)panel(b,i,j,edges[j],edges[j+1])
    for(const y of [first+.058,.691,last-.045,last-.021]){
      b.face([0,y,0],Y,up,()=>b.hoop([0,0,0],.897,.009,0x969997,'metal',88))
    }
    b.face([0,last,0],Y,up.clone().negate(),()=>endPlate(b))
  })
}

function surface(x:number,y:number,face:number):XYZ {
  const k=Math.min(1,Math.hypot(x,y)/.601)
  const edges=Math.max(k,1-(.501-y)*7)
  const v=y+.013*Math.sin(2.1+3.5*x+y)
  const crease=.0061*Math.sin(21*v+2.8*x)+.0036*Math.sin(31*x+5*v)+.0021*Math.sin(62*x-15*v)
    +.0022*Math.sin(73*v+Math.sin(x*17))+.0016*Math.sin(63*x+46*y+1.7*Math.cos(24*v))
  const bunch=.0045*Math.sin(93*y+38*x)*Math.pow(k,3)
  const height=.011+(.011+crease)*(1-.782*edges)+bunch
  return [x,y,1.064+face*height]
}

function sewing(b:Build,face:number){
  for(const side of [-1,1]){
    const x=side*.227
    const w=.039
    const length=.477
    const p=(x:number,y:number):XYZ=>{
      const [u,v,z]=surface(x,y,face)
      return [u,v,z+face*.0028]
    }
    for(let i=0;i<66;i++){
      const lo=-length+2*length*i/66
      const hi=lo+2*length/66
      b.quad(p(x-w,lo),p(x+w,lo),p(x+w,hi),p(x-w,hi),face===1?0xdbd7c9:0xd5cbbb,'soft')
      for(const s of [-1,1]){
        const sx=x+s*(w-.005)
        b.rod(p(sx,lo),p(sx,hi-.0025),.00068,0xaca58f,'soft',4)
      }
    }
    for(const s of [-1,1]){
      const y=s*.379
      const [,,z]=surface(x,y,face)
      b.box([x,y,z+.003*face],[.083,.012,.005],0xafa698,'soft',.002)
    }
  }
  for(const t of [.98,.93]){
    const path=D(.597*t,0).map(([x,y])=>{
      const [u,v,z]=surface(x,y,face)
      return [u,v,z+face*.003] as XYZ
    })
    path.push(path[0])
    b.cable(path,.0034,t>.95?0xd9d1b7:0xded9c9,'soft',152,6)
  }
}
export function thermalCover(b:Build){
  b.face(questOrigin.toArray(),Y.clone().negate(),Z,()=>{
    let outside:XYZ[][]=[]
    for(const face of [1,-1]){
      const rows:XYZ[][]=[]
      for(let j=0;j<=47;j++){
        const k=1-j/47
        const row=D(.598,0).map(([x,y])=>surface(x*k,y*k,face))
        rows.push(face===1?row:row.reverse())
      }
      b.loft(rows,(i,j)=>i<4?0xddd8cc:i===12||j%12===0?0xe0dace:0xe6e4dd)
      outside.push(rows[0])
      sewing(b,face)
    }
    b.strip(outside[0],outside[1].reverse(),0xaca693,'soft')
    b.hoop([0,0,1.09],.032,.005,0xc7b99c,'soft')
    b.box([0,-.486,1.094],[.119,.202,.012],p.padded,'soft',.005)
    b.box([0,-.514,1.105],[.095,.053,.012],0xb6ad98,'soft')
    b.decal([0,-.486,1.114],.082,.022,label('A/L','#ece1ca','#443428'))
    for(const side of [-1,1]){
      if(side===1)b.cable([[side*.059,-.532,1.105],[side*.085,-.559,1.168],[side*.067,-.603,1.191],
        [0,-.616,1.197],[-side*.067,-.603,1.191],[-side*.085,-.559,1.168],[-side*.059,-.532,1.105]],.008,p.white,'soft',24,8)
      b.box([side*.237,.467,1.083],[.167,.057,.021],0xb1a582,'soft',.005)
      b.rod([side*.081,.518,1.061],[side*.319,.518,1.061],.02,steel,'metal',24)
      b.box([side*.185,.461,1.088],[.041,.139,.018],0xddd9d0,'metal',.005)
      for(const y of [.431,.478])b.disc([side*.185,y,1.099],.009,.009,p.bolt,'metal',8)
      b.box([side*.339,.223,1.086],[.059,.118,.015],0xe4ddc9,'soft',.004)
      b.box([side*.339,.223,1.097],[.023,.119,.009],0xc7bca7,'soft')
    }
  })
}
