import type {Room} from '../../../src/station/layout'
import {Build,TAU,palette as p,type XYZ} from '../mesh'
import {label} from '../atlas'
import {flag,handle} from '../equipment'
import {sheet} from './flexible'
import {handrail} from './handrail'
import {rivet} from './fasteners'
import {legend} from './markings'
import {cover,metal as m} from './mechanical'
import {nameplate} from './nameplate'

const both=[-1,1],blue=0x177bb4,linen=0xedece6,thread=0xc6c3b7
const sin=Math.sin,cos=Math.cos

// The closeout is stitched through the padding at every grid line.
// The hem lies on the metal lip, leaving the full seal exposed.
function pad(b:Build,x:number,y:number,w:number,h:number,n:number,k:number){
  const seed=x*17+y*13
  const at=(u:number,v:number):XYZ=>{
    const puff=Math.sqrt(Math.abs(sin(Math.PI*n*u)*sin(Math.PI*k*v)))
    const crease=.0021*sin(29*u+23*v+seed)*cos(17*v-31*u)
    return [x+(u-.5)*w,y+(v-.5)*h,.043+(.019+crease)*puff+.002*sin(12*u+9*v+seed)]
  }
  const rows=Array.from({length:k*5+1},(_,j)=>Array.from({length:n*5+1},(_,i)=>at(i/(n*5),j/(k*5))))
  b.lining(rows,linen,'soft',{open:true,stitched:true})
  for(const s of [0,1]){
    const hem=(t:number)=>[at(t,s),at(s,t)]
    for(let j=0;j<2;j++){
      const a=hem(0)[j],c=hem(1)[j]
      b.rod(a,c,.0054,thread,'soft',7)
      b.box([(a[0]+c[0])*.5,(a[1]+c[1])*.5,.021],
        [j?.007:w,j?h:.007,.043],p.cream,'soft')
    }
  }
  b.detail(()=>{
    for(let j=1;j<k;j++)b.cable(Array.from({length:n+1},(_,i)=>at(i/n,j/k)),.0011,thread,'soft',n*2,4)
    for(let i=1;i<n;i++)b.cable(Array.from({length:k+1},(_,j)=>at(i/n,j/k)),.0011,thread,'soft',k*2,4)
  })
}

// Amber film folds around the two upper hinge pockets. The inner
// edge is concentric with the corner radius of the CBM sealing land.
function foil(b:Build,s:number){
  const at=(u:number,v:number):XYZ=>{
    const a=.061+u*(Math.PI/2-.122),x=sin(a),y=cos(a)
    const edge=.384/Math.max(x,y),r=.361+(edge-.361)*v
    const fold=sin(39*u+2*v)*.0062+cos(16*u-9*v)*.004+sin(45*u-5*v)*.0026
    return [s*(.352+r*x),.352+r*y,.046+sin(Math.PI*v)*(.023+fold)]
  }
  sheet(b,24,7,at,(u,v)=>v>.84?0xb46222:cos(21*u+4*v)>.66?0xe49a46:0xce7b30,'metal',undefined,s<0)
  for(const v of [0,1])b.cable(Array.from({length:25},(_,i)=>at(i/24,v)),.0051,0x9b5c29,'metal',26,6)
  for(const u of [.048,.519,.953])rivet(b,...at(u,0),.007)
  b.detail(()=>{
    for(const u of [.28,.61,.74])b.cable([at(u,0),at(u+.018,.55),at(u+.026,1)],.0021,0xf8c480,'metal',6,4)
  })
}

function grip(b:Build,s:number){
  // The handhold is flattened across its crown, widening at both feet.
  const profile=[[-.017,-.007],[-.013,.004],[0,.007],[.013,.004],[.017,-.007],[.011,-.014],[-.011,-.014]]
  const section=(y:number,z:number,k:number)=>profile.map(([dx,dz]):XYZ=>[s*(.699+.029*(y/.51)**6)+dx*k,y,z+dz*k])
  const foot=[[.315,.136,1],[.423,.134,1.04],[.47,.123,1.19],[.493,.097,1.36],[.514,.037,1.5]]
  const rows=foot.map(([y,z,k])=>section(-y,z,k)).reverse()
  rows.push(...foot.map(([y,z,k])=>section(y,z,k)))
  b.loft(rows,0x969052,'metal')
  for(const t of both){
    cover(b,[s*.728,t*.51,.043],.071,.076,.032,m.nickel,'metal',.009)
    for(const u of both)rivet(b,s*.728+u*.023,t*.527,.043,.0048)
    b.detail(()=>{
      b.rod([s*.699,t*.313,.143],[s*.699,t*.383,.143],.0021,0xb5ab66,'metal',6)
    })
  }
}

// Stow the white cargo barrier beside the opening. The side ring cinches
// the folds together, leaving the rest of the fabric free to fan out.
function barrier(b:Build){
  const at=(u:number,v:number):XYZ=>{
    const tie=Math.exp(-((v-.55)**2)*58)
    const theta=TAU*(5*u+.07*sin(11*v)+.024*sin(18*v+9*u))
    const sag=.011*sin(27*u+v*14)+.018*cos(9*u+4*v)
    return [-.904+(u-.5)*(.294-.112*tie)+sag*(1-.75*tie),
      (v-.5)*1.508+.014*cos(6*u-2*v)+.004*sin(theta),
      .147+.036*cos(theta)+.012*sin(2*theta-1.1)+.011*cos(15*v+u*5)-.018*tie]
  }
  const rows=Array.from({length:23},(_,i)=>Array.from({length:41},(_,j)=>at(j/40,i/22)))
  b.lining(rows,0xf3f2ed,'soft',{open:true,stitched:true})
  for(const j of [0,40])b.cable(rows.map(row=>row[j]),.0041,0xdcdacc,'soft',28,6)
  // The folds are double sided. Return the hem to the backing panel.
  for(const i of [0,22]){
    const bound=rows[i]
    b.cable(bound,.004,thread,'soft',48,5)
    sheet(b,40,1,(u,v)=>{
      const [x,y,z]=bound[Math.round(40*u)]
      return [x,y+(1-v)*(i?-.024:.023),v?z:.046]
    },0xdddacf,'soft',undefined,i>0)
  }
  for(const s of both){
    const y=s*.718
    b.box([-.903,y,.08],[.336,.024,.068],m.nickel,'metal')
    b.box([-.915,y,.175],[.065,.032,.039],0xeae7de,'soft',.007)
  }
  // A tape loop runs round the gathered material and through a small
  // brass snap. Keep the snap out of the recessed handhold.
  const line=[[-1.023,.082,.057],[-1.002,.08,.155],[-.976,.078,.189],[-.851,.075,.192],[-.811,.072,.174],[-.783,.071,.06]]
  b.loft(line.map(([x,y,z])=>[[x,y+.016,z],[x,y-.016,z],[x,y-.016,z-.003],[x,y+.016,z-.003]]),0xe2ddce)
  b.cable([[-.928,.086,.19],[-.918,.103,.204],[-.893,.091,.214],[-.89,.061,.211],[-.916,.054,.21],
    [-.921,.066,.2]],.0046,p.gold,'metal',18,8)
  b.rod([-.922,.085,.196],[-.922,.056,.208],.003,m.silver,'metal',8)
}

function reel(b:Build){
  cover(b,[.926,-.259,.088],.216,.319,.048,0xe5e4de,'paint',.018)
  b.disc([.926,-.291,.095],.072,.024,m.nickel,'metal',32)
  b.disc([.926,-.291,.11],.063,.011,0x353738,'rubber',32)
  b.disc([.926,-.291,.12],.045,.01,m.iron,'metal',28)
  b.disc([.926,-.291,.129],.022,.016,m.aluminum,'metal',16)
  legend(b,[.926,-.147,.089],.177,.022,'CHECK HATCH FIRST','red')
  for(const s of both)for(const t of both)rivet(b,.926+s*.086,-.259+t*.135,.089,.0045)
  const path:XYZ[]=[[.929,-.358,.108],[.959,-.409,.124],[.986,-.512,.131],[.94,-.604,.145],
    [.833,-.629,.143],[.736,-.534,.085]]
  b.cable(path,.0078,0x276c9e,'soft',30)
  b.detail(()=>{
    b.rod([.929,-.358,.108],[.944,-.389,.118],.011,m.gun,'metal',8)
    b.cable([[.749,-.553,.101],[.723,-.527,.084],[.713,-.508,.092],[.735,-.492,.106],
      [.758,-.51,.109],[.747,-.551,.106]],.0038,m.silver,'metal',12,6)
    for(const s of both)rivet(b,.926+s*.012,-.291,.137,.0035)
  })
}

export function pmmPort(b:Build,dest:Room){
  b.fitting('PMM entrance',[0,0,0],2.26,2.26,()=>{
    for(const s of both){
      pad(b,0,s*.922,1.495,.345,8,2)
      pad(b,s*.923,0,.344,1.489,2,8)
      foil(b,s)
      grip(b,s)
    }
    handrail(b,[0,.984,.059],.986,false,blue,.083)
    b.box([0,.983,.148],[.072,.041,.039],0x4b5155,'rubber',.006)
    nameplate(b,[-.026,.835,.078],.535,.085,.039,label(dest.name.toUpperCase(),'#15405b','#f7f6f1',392,68))
    flag(b,.367,.833,.065,dest.mark,.117)
    handle(b,0,-.821,.061,.56,blue)
    nameplate(b,[0,-.963,.076],.414,.071,.035,label('NO STEP  /  KEEP CLEAR','#efc142','#2c2621'))
    barrier(b)
    reel(b)
  })
}
