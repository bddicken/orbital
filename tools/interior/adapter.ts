import {Vector3,CatmullRomCurve3} from 'three'
import {Build,cornered,Random,TAU,V,Z,palette as p,type XYZ} from './mesh'
import {firePort,rail} from './fittings/node-panel'
import {duct} from './textiles'
import {rivet} from './fittings/fasteners'
import {loadAdapter,type Adapter} from './pma-stowage'
import {label} from './atlas'
import {cover} from './fittings/mechanical'
import {document} from './fittings/papers'
import {ration} from './fittings/rations'
import {stowedHatch} from './pma-hatch'
import {closeout} from './pma-closeout'

const coral=0xd6a28b

// Each rail seats on the flat part of the surround, clear of the
// rolled edge. Plug the two ends visible from inside the hatch.
function grabBar(b:Build,base:XYZ,length:number,vertical=false){
  b.fitting('Aft handrail',base,vertical?.05:length,vertical?length:.05,()=>{
    rail(b,[0,0,0],length,vertical,0x1f689c)
    const end=(d:number):XYZ=>vertical?[0,d,.052]:[d,0,.052]
    for(const s of [-1,1])b.rod(end(s*(length/2-.003)),end(s*length/2),.0094,0x194469,'metal',10)
  })
}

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
  const loop=(size:number,z:number)=>cornered.map((a):XYZ=>{
    const x=Math.cos(a),y=Math.sin(a),k=size*rounded(x,y)
    return [x*k,y*k,z]
  })
  const shell=cornered.map((a):XYZ=>{
    const x=Math.cos(a),y=Math.sin(a),k=1/Math.max(Math.abs(x),Math.abs(y),(Math.abs(x)+Math.abs(y))/1.74)
    return [x*w*k,y*h*k,0]
  })
  b.strip(shell,loop(.837,0),coral)
  const steps=[
    [.837,0,coral],[.817,.024,0xb0765d],[.762,.025,0xcca086],[.737,.053,0xa4a19a],
    [.694,.072,p.silver],[.6895,.069,0xb34e39],[.679,.07,p.alum],[.675,.067,0xb24d3b],
    [.655,.067,p.silver],[.647,.06,p.rubber],[.639,.058,p.alum],[.632,0,p.gray],
  ]
  for(let i=1;i<steps.length;i++){
    const [a,d,c]=steps[i],[a0,d0]=steps[i-1]
    b.loft([loop(a0,d0),loop(a,d)],c,i===5||i===7||i===9?'rubber':'metal')
  }
  for(let i=0;i<40;i++){
    const x=Math.cos(TAU*i/40),y=Math.sin(TAU*i/40),k=.716*rounded(x,y)
    rivet(b,x*k,y*k,.062,.006,true)
  }
  for(const side of [-1,1]){
    grabBar(b,[side*.866,.004,0],1.161,true)
    grabBar(b,[side*.397,1.108,0],.656)
    for(const j of [-1,1]){
      const y=j*.625
      b.box([side*.703,y,.032],[.217,.072,.047],p.silver,'metal',.009)
      b.box([side*.768,y,.063],[.027,.053,.022],p.gray,'metal')
    }
    for(let j=-4;j<=4;j++){
      const y=j*.192
      const x=side*r.range(.981,1.21),shade=r.pick([0xcba290,0xb48772,0xe9c2a9])
      if(y<-.728||side<0)b.box([x,y,.002],[.052,.048,.004],shade,'soft')
    }
    closeout(b,side)
    b.fitting(side<0?'Hatch procedure':'Fire procedure',[side*.925,side<0?.898:.985,0],.18,.22,()=>{
      cover(b,[0,0,.006],.172,.212,.006,side<0?0x8f989c:0xb4392b,'polymer',.01)
      document(b,[0,-.008,.0065],.156,.182,side<0?'CLOSE AFT HATCH':'FIRE IN NODE 1',side<0?
        ['1  CLEAR DUCT AND CABLES','2  SWING LEAF ON HINGE','3  LATCH  CRANK CW X11','4  CHECK SEAL ALL ROUND','5  MPEV CLOSED','*REPORT TO MCC-H']:
        ['1  MASKS ON','2  POWER OFF AT RACK','3  FIND PORT  READ LABEL','4  NOZZLE IN  FULL CAN','5  LEAVE  CLOSE HATCH','*MEET IN SOYUZ'],{hold:'pins',curl:.15,accent:side<0?0x1f4f7d:0xb03a2a})
    })
  }
  stowedHatch(b)
  grabBar(b,[0,-.881,0],.721)
  b.fitting('Aft fire port',[.995,.018,.0001],.157,.079,()=>firePort(b,[0,0,0],'NODE 1 AFT'))
  b.decal([0,-.97,.003],.361,.078,label('To FGB','#e8e5d8','#1a1d22',289,62))
  b.decal([.503,-.949,.004],.236,.048,label('PMA-1   /   ZARYA','#eddabe','#222435',244,42))
  // Leave the end of the drink tube clear of the notice above it.
  for(const [x,y,type] of [[.979,.471,2],[1.004,.312,6],[.966,.157,4],[1.008,.657,1]]){
    const angle=r.range(-.146,.162)
    b.fitting('Snack',[x,y,0],.158,.189,()=>b.at([0,0,0],()=>{
      const height=type===1?.172:.13
      for(const s of [-1,1])b.box([0,s*.028,.006],[.069,.027,.012],0xd8c8b6,'soft')
      ration(b,r,[0,0,.008],[0,0,0],type,.93)
      const tab=type===1?.031:.048
      for(const s of [-1,1]){
        const a=s*tab
        b.quad([a-.011,height/2-.013,.031],[a+.011,height/2-.013,.031],
          [a+.011,height/2+.015,.0003],[a-.011,height/2+.015,.0003],0xe6dec6,'soft')
      }
    },[0,0,angle]))
  }
  b.box([-.974,.59,.039],[.116,.25,.067],0xa63526,'paint',.012)
  b.decal([-.974,.612,.074],.083,.043,label('CUT','#9d1e16','#fff9ee',94,44))
  for(const side of [-1,1]){
    b.rod([-.974+side*.011,.49,.046],[-.974+side*.031,.31,.042],.008,p.silver)
    b.rod([-.974+side*.017,.442,.046],[-.974+side*.039,.31,.042],.013,0x282921,'rubber')
  }
}

export function pma(b:Build,dx:number,dy:number,l:number){
  const path=(t:number,x=0,y=0):XYZ=>[dx*t+x,dy*t+y,-l*t]
  const radius=(t:number)=>.632+.224*Math.sin(Math.PI*t)-.102*t
  const extent=(a:number,t:number,grow=0)=>{
    const rect=rounded(Math.cos(a),Math.sin(a))
    const circular=Math.min(1,t*1.58)
    return (radius(t)+grow)*(rect+(1-rect)*circular)
  }
  // Share every vertex with the rounded hatch lip. Spread the
  // samples evenly as the section becomes circular towards Zarya.
  const first=cornered.indexOf(0)
  const boundary=(t:number,grow=0)=>cornered.map((angle,i)=>{
    const even=TAU*(i-first)/cornered.length
    const a=angle+(even-angle)*Math.min(1,t*1.58),r=extent(a,t,grow)
    return path(t,Math.cos(a)*r,Math.sin(a)*r)
  })
  const wall=(from:number,to:number)=>Array.from({length:2*(to-from)+1},(_,i)=>boundary((from+i/2)/19))
  b.lining(wall(0,2),0x999587,'metal')
  b.lining(wall(2,17),0x999587,'soft')
  b.lining(wall(17,19),0xbab4a6,'metal')
  for(let j=1;j<19;j+=3){
    const a=j/19
    b.strip(boundary(a),boundary(a+.003,-.015),p.gray,'metal')
    b.strip(boundary(a+.003,-.015),boundary(a+.009,-.017),p.alum,'metal')
    b.strip(boundary(a+.009,-.017),boundary(a+.012),p.bolt,'metal')
  }
  const bay={length:l,path,extent}
  loadAdapter(b,bay)
  air(b,bay)
  pmaLights(b,bay,dy)
}

// A red IMV flex duct links the hard collars in the upper corner.
// The smaller bundle across the passage follows a separate run.
function air(b:Build,room:Adapter){
  for(const s of [-1,1]){
    const right=s>0,angle=(t:number)=>(right?122+3.3*Math.sin(9*t):-137+1.72*Math.cos(14*t))*TAU/360
    const point=(t:number,stand:number,offset=0):XYZ=>{
      const a=angle(t)+offset,r=room.extent(a-Math.PI/2,t)-stand
      return room.path(t,Math.sin(a)*r,-Math.cos(a)*r)
    }
    const times=[.042,.048,.066,.116,.158,.224,.317,.4,.535,.644,.716,.822,.88,.914,.936,.95]
    const stand=right?.137:.096
    const run=times.map((t,i)=>point(t,[.008,.058,.107][Math.min(i,times.length-i-1)]??stand))
    const r=right?.067:.038
    if(right)duct(b,run,r,0xa24329,.029)
    else{
      b.cable(run,r,0x8d9093,'soft',52,12)
      for(const j of [-1,1])b.cable(run.map(([x,y,z])=>[x+.031,y+j*.026,z]),.0083,j===1?0x333232:0xdfddd1,'rubber',52,6)
    }
    const curve=new CatmullRomCurve3(run.map(V))
    for(const [i,t] of [.04,.14,.325,.54,.74,.863,.959].entries()){
      const center=curve.getPointAt(t),axis=curve.getTangentAt(t)
      const along=(d:number)=>center.clone().addScaledVector(axis,d).toArray()
      const end=!i||i===6
      const half=end?.048:.016
      const tint=end?0x868887:right?0xe0d8c7:0x4f5963
      b.rod(along(-half),along(half),r+.006,tint,end?'metal':'soft',18)
      if(end)for(const side of [-1,1])b.rod(along(side*.042),along(side*.052),r+.008,0xbabaaf,'metal',18)
      const wall=point(-center.z/room.length,-.006)
      b.rod(wall,center.toArray(),end?.041:.013,p.alum,'metal',9)
    }
  }
}

function pmaLights(b:Build,room:Adapter,rise:number){
  const inward=new Vector3(0,-1,-rise/room.length).normalize()
  for(const t of [.084,.475,.849]){
    const r=room.extent(Math.PI/2,t)-.114
    b.face(room.path(t,0,r),inward,Z,()=>b.fitting('Adapter lamp',[0,0,0],.187,.324,()=>{
      cover(b,[0,0,-.011],.158,.234,.163,0x79797b,'metal')
      cover(b,[0,0,.012],.187,.324,.044,0xaaa79e,'metal',.009)
      cover(b,[0,0,.0145],.165,.251,.0033,0x575355,'rubber')
      cover(b,[0,0,.023],.156,.231,.01,0xffefc9,'lamp',.005)
      b.diffuser([0,0,.0238],.153,.228,.418,[1,.882,.762])
      for(const s of [-1,1]){
        cover(b,[0,.142*s,.018],.078,.009,.008,p.dark,'rubber',.001)
        b.detail(()=>{for(const d of [-1,1])rivet(b,d*.073,.139*s,.012,.0049)})
      }
    }))
  }
}
