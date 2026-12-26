import {luminaire} from './luminaire'
import {aisleHalf,berths,hatchX,hatchY,leaves,quarterWidth,type Berth} from '../../src/station/berths'
import {Build,Random,TAU,X,Y,palette as p,type Paint,type XYZ} from './mesh'
import {bolts,handle,laptop,vent} from './equipment'
import {label} from './atlas'
import {bedside,doorCard,headset,meshPocket,pinBoard,quilt} from './fittings/quarters-kit'
import {write} from './fittings/thread'

const half=quarterWidth/2
const fabric=0xd9d8ce
const accent=0x266b96

// A suspended sleep restraint. The attachment tabs flatten the side seams
// while the foot box, lining and the folded collar remain free to loft.
export function sleepRestraint(b:Build,r:Random,color:Paint,columns=36,rows=66){
  const phase=r.range(.3,3.5)
  const shape=(t:number,angle:number):XYZ=>{
    const y=t*1.56-.77
    const c=Math.cos(angle),s=-Math.sin(angle)
    const collar=Math.exp(-((t-.956)**2)*530)
    const swell=Math.pow(Math.min(1,Math.max(.015,t*.164*95)),.49)
    const rib=Math.sin(67*t+c*2+phase)
    const pinch=.93+.05*(1-rib**4)+.018*Math.sin(21*t+c*8)
    const wrinkle=.006*Math.cos(57*t+angle*4+phase)+.0037*Math.sin(93*t-6*c)+.002*Math.sin(39*t+11*angle)
    const x=(.189+.123*Math.sin(t*1.7)+.012*Math.cos(5*t+2))*swell*c*pinch+wrinkle*.61
    const z=(.093+.036*collar+.012*Math.sin(t*7))*swell*s*pinch+wrinkle
    return [x+.016*Math.sin(6*t),y+.017*c*Math.cos(12*t+angle)-.117*(1-s*s*.19)*Math.max(0,s)*t**8,z]
  }
  const ring=(t:number)=>Array.from({length:columns},(_,j)=>shape(t,TAU*j/columns))
  const mesh=Array.from({length:rows+1},(_,i)=>ring(i/rows))
  b.loft(mesh,i=>i<3||i>rows-3?0x253448:color,'soft')
  const edge=ring(1)
  const lining=edge.map(([x,y,z]):XYZ=>[x*.914,y-.006,z*.82])
  b.strip(edge,lining,p.silver,'soft')
  b.loft([lining,lining.map(([x,y,z]):XYZ=>[x*.721,y-.245,z*.37])],0x222732,'soft')
  const cap:XYZ=[0,-.78,0]
  b.strip(mesh[0],Array(columns).fill(cap),0x21334c,'soft')
  for(const k of [0,Math.PI,Math.PI*1.51]){
    const path=Array.from({length:42},(_,j)=>shape(.036+.946*j/41,k))
    b.cable(path,k>4?.006:.003,k>4?0xc8c7bf:0x172d45,'soft',42)
  }
  const at=shape(.876,Math.PI*1.51)
  b.box([at[0],at[1],at[2]+.007],[.015,.033,.009],p.silver,'metal',.003)
  b.cable([at,[at[0]+.008,at[1]-.034,at[2]+.014],[at[0]+.015,at[1]-.062,at[2]+.022]],.004,p.red,'soft')
  for(const y of [-.513,.016,.486]){
    const t=(y+.77)/1.56
    for(const s of [-1,1]){
      const contact=shape(t,s>0?0:Math.PI)
      b.cable([contact,[s*.31,y+.015,-.037],[s*.34,y+.013,-.118]],.006,0x949494,'soft',6)
      b.hoop([s*.33,y+.014,-.124],.016,.004,p.silver,'metal',10)
    }
  }
}

// The four berths touch diagonally at the aisle corners. Mitre the
// padding back to the common diagonal, leaving a narrow seam between
// neighbours instead of two square end caps in the same plane.
function bolster(b:Build,x:number){
  const reach=.92,front=.038,lip=aisleHalf+front-.001,join=reach-aisleHalf+.001
  const edge=(u:number):XYZ[]=>[
    [u,-reach,-.384],[u,reach,-.384],[u,reach,-join],
    [u,lip,-front],[u,-lip,-front],[u,-reach,-join],
  ]
  const a=edge(x-.028),d=edge(x+.028)
  b.strip(a,d,fabric,'soft')
  for(const [i,j,k,l] of [[0,1,2,5],[5,2,3,4]]){
    b.quad(a[l],a[k],a[j],a[i],fabric,'soft')
    b.quad(d[i],d[j],d[k],d[l],fabric,'soft')
  }
}

function backWall(b:Build,r:Random,n:number){
  // Reflect the cylindrical pressure hull behind a blanket of acoustic
  // padding. Keep the stowage pockets clear of the sleeping bag.
  const arc=(y:number)=>.762-Math.sqrt(1.987**2-y*y)
  const edge=Array.from({length:17},(_,i)=>-.951+i*.118875)
  for(let i=0;i<edge.length-1;i++){
    const lo=edge[i],hi=edge[i+1],a=arc(lo),d=arc(hi)
    b.quad([-half,lo,a],[half,lo,a],[half,hi,d],[-half,hi,d],i===10?0xb3b6ae:0xcac8ba,'soft')
    for(const s of [-1,1]){
      const x=s*half
      b.quad([x,lo,a],[x,lo,-.299],[x,hi,-.299],[x,hi,d],0xbbbbae,'soft')
    }
    for(const j of [-3,-1,1,3]){
      if(i%2===1)b.box([j*.127,(lo+hi)/2,(a+d)/2+.013],[.047,.047,.008],0x9e9f99,'soft')
    }
  }
  for(const s of [-1,1]){
    b.box([0,s*.945,-.673],[quarterWidth-.006,.036,.759],0xb6b9b1,'soft')
    bolster(b,s*(half-.029))
    b.box([s*(half-.046),0,-.662],[.038,1.803,.852],0xccc8ba,'soft',.012)
    for(const j of [-3,-2,-1,0,1,2,3]){
      const y=j*.221
      b.box([s*.518,y,-.784],[.011,.051,.052],0xb8b6aa,'soft')
    }
  }
  b.at([.36,0,-.698],()=>{
    b.box([0,0,-.132],[.679,1.706,.042],0x9b9a90,'soft',.019)
    b.box([0,.652,-.089],[.528,.32,.104],0xe2dfd0,'soft',.041)
    sleepRestraint(b,r,[0x20589e,0x956347,0x657589,0x2f6581][n])
  },[0,-1.45,0])
  b.fitting('Personal items',[-.051,0,-1.1],.7,1.7,()=>b.at([.051,0,1.1],()=>{
    meshPocket(b,[-.09,-.45,-1.128],.46,.36,n)
    b.box([-.051,.328,-1.127],[.601,.448,.036],[0x8b998e,0x7f8fa0,0xa09684,0x8f8b98][n],'soft',.017)
    b.detail(()=>{for(let j=0;j<4;j++)for(const s of [-1,1])b.box([-.051+(j-1.5)*.135,.328+s*.2,-1.107],[.032,.024,.003],0xd6d8ca,'soft')})
    b.at([-.051,.328,-1.109],()=>pinBoard(b,n))
    bedside(b,[-.12,-.09,-1.146],n)
    if(n%2)headset(b,[-.2,-.7,-1.05],[.3,.2,.4],[0x739383,0x46505c,0x739383,0x8a6a4c][n])
  }))
  for(const x of [-.352,.231]){
    b.disc([x,.061,-1.156],.012,.107,p.silver,'metal',9)
    b.hoop([x,.061,-1.108],.014,.004,p.gray,'metal',12)
  }
  b.cable([[-.352,.065,-1.115],[-.215,.042,-1.08],[.036,.037,-1.085],[.231,.058,-1.117]],.005,p.black,'rubber')
  b.face([-.494,0,-.671],X,Y,()=>{
    b.box([0,0,-.021],[.739,1.526,.051],0x38577a,'soft',.023)
    for(const s of [-1,1]){
      const x=s*.244
      b.box([x,.126,.013],[.023,1.097,.025],0xb4bac0,'metal')
      for(let j=-5;j<=5;j++)b.disc([x,j*.085+.116,.028],.007,.004,p.black,'rubber',8)
    }
    b.box([0,-.371,.032],[.46,.299,.061],0xc2af91,'paint',.016)
    vent(b,0,-.424,.067,.32,.102,8)
    for(let j=-2;j<=2;j++){
      b.disc([j*.081,-.31,.07],.025,.022,p.gray)
      b.disc([j*.081,-.31,.082],.02,.01,p.black)
    }
    luminaire(b,[0,.609,.073],0,.423,[1,.962,.914],n+11)
    b.cable([[.162,-.312,.087],[.248,-.183,.094],[.266,.071,.064],[.15,.122,.094]],.005,p.black)
    // Wall-mounted personal computer on the two slotted tracks.
    b.rod([-.238,.144,.014],[-.049,.109,.103],.017,p.silver)
    laptop(b,[0,.214,.105],[-.033,.134,.027],n,.83,-.469)
    b.decal([.067,-.25,.064],.204,.031,label('PERSONAL POWER','#ece8dc','#282824',190,28))
  })
}

function front(b:Build,berth:Berth){
  // Sloping returns leave a clear 1.52 m square aisle through the ring.
  const limit=.699,angle=Math.atan2(.299,.255)
  for(const s of [-1,1]){
    b.at([0,s*.826,-.15],()=>{
      b.box([0,0,-.034],[quarterWidth,.394,.067],p.white,'paint',.018)
      b.box([0,0,.003],[quarterWidth-.049,.353,.016],p.padded,'soft',.007)
      for(const j of [-1,1]){
        b.box([j*.421,0,.013],[.064,.243,.01],0xb8b9b2,'soft')
        b.box([j*.428,s*.117,.021],[.048,.029,.007],0xa09d94,'soft')
      }
      for(let j=-2;j<=2;j++)b.box([j*.119,.104,.017],[.036,.042,.008],0x979d99,'soft')
      if(s>0){
        b.decal([0,-.036,.013],.304,.048,label('CREW QUARTERS','#24506f','#e4e8eb',260,38))
        b.decal([0,-.108,.014],.16,.045,label('N2'+berth.name[0]+'5','#e8e8db','#202933',145,34))
      }else vent(b,0,0,.014,.578,.179,14)
      bolts(b,.521,.14,.014)
    },[-s*angle,0,0])
    b.box([0,s*.952,-.409],[quarterWidth-.012,.025,.232],fabric,'soft')
    b.box([s*(half-.016),0,-.203],[.031,1.475,.401],0x999b9c,'metal')
    b.box([s*(half-.023),0,.004],[.047,1.421,.023],p.silver,'metal')
    for(let j=-5;j<=5;j++)b.disc([s*(half-.023),j*.124,.019],.006,.008,p.bolt,'metal',8)
    const z=-.05
    const y=s>0?hatchY+.522:hatchY-.522
    b.box([0,(s*limit+y)*.5,z],[quarterWidth-.048,limit-Math.abs(y)+.006,.111],p.white,'soft',.014)
    b.box([.025,y+.012*s,.01],[.613,.031,.026],p.silver,'metal')
    for(const x of [-.167,.223])b.box([x,y+s*.052,.011],[.097,.021,.009],0xb2b0a7,'soft')
    for(const i of [-1,1]){
      b.box([i*.222+.025,y-s*.012,-.027],[.033,.017,.069],0xa9aaac,'metal',.003)
    }
    if(s<0)b.decal([0,-.618,.008],.305,.042,label('KEEP AIR RETURN CLEAR','#e2dac6','#954225',280,36))
  }
  for(const [i,leaf] of leaves.entries()){
    const s=i===0?-1:1
    const x0=s*.54,x1=leaf.x+.008*s
    const w=Math.abs(x1-x0),x=(x0+x1)/2
    b.box([x,hatchY,-.084],[w,1.053,.177],0xccc8be,'soft',.014)
    b.box([x,hatchY,-.237],[w-.01,1.044,.141],p.padded,'soft',.015)
    b.box([leaf.x+.016*s,hatchY,-.025],[.032,1.055,.075],p.silver,'metal')
    b.box([leaf.x+.034*s,hatchY,.01],[.016,1.055,.019],0xa3a6a6,'soft')
    for(const j of [-2,-1,0,1,2]){
      b.rod([leaf.x,j*.212-.019+hatchY,-.019],[leaf.x,j*.212+.019+hatchY,-.019],.008,p.silver,'metal')
    }
    if(!i){
      vent(b,x,-.047,.013,.167,.702,40)
      handle(b,x,.421,.012,.212,accent,true,.011)
      b.decal([x,-.443,.007],.16,.035,label('AIR INLET','#f4ede4','#5c2825',156,36))
    }else{
      b.fitting('Door notice',[x,.343,0],.14,.26,()=>doorCard(b,[0,-.005,.004],berth.name==='Overhead'?'OVERHEAD 5':berth.name.toUpperCase()+' 5'))
      b.decal([x,.531,.009],.131,.04,label(berth.name.toUpperCase(),'#e9e7e2','#203146',128,32))
      for(const h of [-.29,-.218,-.014,.052])b.box([x+.009,h,.011],[.065,.046,.01],0x939891,'soft')
      for(const h of [-.291,.193])b.rod([x+.062,h,.015],[x+.033,h,.034],.009,p.gray)
      b.rod([x+.033,-.291,.034],[x+.033,.193,.034],.011,accent,'metal')
    }
  }
  // A red egress marker and a padded thumb latch at both sides of the frame.
  b.box([hatchX,hatchY+.566,-.11],[.339,.101,.048],p.silver,'metal')
  b.box([hatchX,hatchY+.565,-.138],[.235,.021,.011],0xff8866,'lamp')
  for(const s of [-1,1]){
    const x=hatchX+s*.347
    b.box([x,hatchY,-.303],[.072,.169,.043],p.white,'paint',.01)
    b.box([x,hatchY,-.327],[.033,.087,.016],p.gold,'rubber',.005)
  }
}

export function quarters(b:Build,r:Random){
  berths.forEach((berth,i)=>b.local(berth.transform,()=>{
    backWall(b,r,i)
    front(b,berth)
    // Lateral closeouts between the aisle and the rack structure.
    for(const s of [-1,1]){
      const x=s*(half-.01)
      b.box([x,0,-.246],[.017,1.407,.499],p.padded,'soft')
      for(const j of [-1,1])b.quad([x,j*.698,-.003],[x,j*.949,-.296],[x,j*.949,-.521],[x,j*.698,-.521],fabric,'soft')
    }
  }))
}

// One left and one right panel are shared across all four installations.
// Their origins are the two actual hinge axes.
export function quarterLeaf(b:Build,i:number){
  const sign=i===0?1:-1,w=leaves[i].width,x=sign*w/2
  b.box([x,0,0],[w-.005,1.03,.041],0xa0a29c,'paint',.007)
  for(const s of [-1,1]){
    // Square pillows of white cloth inside a bound edge, as on the doors in
    // ISS073-E-0982921. The hinge side keeps a plain strip of webbing.
    quilt(b,[x-sign*.004,0,s*.0202],w-.046,.972,3,10,.0105,s>0?0xdedfd8:0xcfcec4,s<0)
    for(const t of [-1,1])b.box([x,t*.5,s*.023],[w-.02,.02,.007],0xb9bab2,'soft',.002)
    for(const t of [0,1])b.box([sign*(t?w-.012:.013),0,s*.023],[.016,1.012,.007],t?0xa9aba5:0xc5c6bc,'soft',.002)
    const dx=sign*(w-.066)
    b.box([dx,0,s*.031],[.075,.137,.006],0xb9bab2,'soft',.002)
    b.box([dx,0,s*.0345],[.063,.119,.008],p.gray,'rubber',.004)
    b.box([dx,0,s*.0385],[.052,.106,.007],0x222c32,'rubber',.003)
    b.box([dx+sign*.018,0,s*.0455],[.021,.099,.01],p.gold,'metal',.003)
  }
  b.box([x,.342,.0325],[.15,.044,.002],0xe9e8e0,'polymer',.0008)
  write(b,[x,.342,.0337],.0175,i===0?'PUSH':'TO OPEN',0x22374a,{lift:.0002,weight:.18})
  b.box([x,-.36,.0325],[.05,.05,.003],0xb7b6a9,'soft')
}
