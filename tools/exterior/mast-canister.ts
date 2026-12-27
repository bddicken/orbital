import {CatmullRomCurve3,Quaternion,Vector3} from 'three'
import {Build,V,X,Y,Z,type XYZ} from '../interior/mesh'
import {Fixture} from '../worksites/machine'
import {bay,bays,faceHalf,lidReach} from '../../src/station/mast-layout'

// The outer FAST mast bay runs back into the insulated canister. A
// second box under its cover and two pairs of red conduits are visible
// in S116-E-06957. Angles here are measured from the back of the wing.
const {PI,cos,sin}=Math
const both=[-1,1]
const ivory=0xe5dec9,white=0xe6e5dc,light=0xc8cbcb,metal=0xb2b3af
const steel=0x888986,dark=0x353639,bronze=0x997344
const barrelZ=-.127
const mastSeat=lidReach-.303-bays*bay
const count=80

function ring(x:number,r:number):XYZ[]{
  return Array.from({length:count},(_,i)=>[x,r*cos(i*2*PI/count),r*sin(i*2*PI/count)])
}

export function canister(b:Build){
  // Exposed white drum, recessed throat and rolled rims. The throat
  // clears the diagonal of the last square bay, including its knuckles.
  b.at([0,0,barrelZ],()=>{
    const wall=(x:number,end:number,r:number,color:number)=>{
      b.loft([ring(x,r),ring(end,r)],color,'metal')
    }
    b.lining([ring(-.938,.597),ring(-.27,.597),ring(.478,.597),ring(.53,.597)],ivory,'shield')
    wall(.523,1.25,.596,metal)
    wall(1.25,1.322,.596,white)
    b.loft([ring(1.322,.596),ring(1.327,.594),ring(1.329,.588)],ivory,'metal')
    b.strip(ring(1.329,.588),ring(1.329,.578),light,'metal')
    wall(1.329,1.18,.578,0xc4b89e)
    wall(1.18,.615,.578,0xb4976d)
    b.rod([.591,0,0],[.618,0,0],.584,0x716456,'metal',count)
    b.rod([.613,0,0],[.645,0,0],.434,0x64594d,'metal',56)
    for(const x of [-.245,.508,.981,1.242]){
      const rear=x-.014,front=x+.014,top=x>1.2
      const r=top?.644:.635
      b.strip(ring(rear,.591),ring(rear,r-.005),steel,'metal')
      b.loft([ring(rear,r-.005),ring(rear+.006,r),ring(front-.004,r),ring(front,r-.004)],white,'metal')
      b.strip(ring(front,r-.004),ring(front,top?.596:.59),light,'metal')
    }
    for(const x of [.693,1.189]){
      b.strip(ring(x+.011,.58),ring(x+.011,.574),bronze,'metal')
      wall(x+.011,x-.011,.574,0xa58865)
      b.strip(ring(x-.011,.574),ring(x-.011,.58),bronze,'metal')
    }
    // Two sewn covers wrap the deployment motor and the guide ring.
    // Pull the hems tight against the metal, letting the centre billow.
    for(const [x,end] of [[.519,.969],[.993,1.234]]){
      const rows=[0,.018,.064,.19,.37,.52,.73,.927,.984,1].map(t=>
        ring(x+(end-x)*t,.603).map(([xx,y,z],i):XYZ=>{
          const a=i*PI*2/count
          const loose=Math.sin(t*PI)**.45
          const r=1+loose*(.015+.006*sin(a*12+9*t)+.006*sin(23*a-6*t)+.003*cos(28*a-15*t))
          return [xx+.005*loose*cos(a*9+4*t),r*y,r*z]
        }))
      const chart=b.batch('shield').uv,start=chart.length
      b.lining(rows,white,'shield')
      for(let k=start;k<chart.length;k+=2)chart[k]+=2
    }
    // Bearing seats below the two original yellow handrails.
    for(const s of both)b.at([0,0,0],()=>{
      for(const x of [-.191,.457,1.028]){
        b.box([x,0,.623],[.083,.087,.061],steel,'metal')
        b.box([x,0,.654],[.087,.089,.006],light,'metal')
      }
    },[s*PI*.75,0,0])
  })
  motor(b)
  trunks(b)
  for(let i=0;i<4;i++)b.at([0,0,-.139],()=>{
    const h=faceHalf
    b.box([mastSeat-.032,h,h],[.079,.064,.064],steel,'metal')
    b.rod([mastSeat-.034,h,h],[mastSeat+.013,h,h],.038,0xc0aa86,'metal',10)
    b.rod([mastSeat-.055,-h,h],[mastSeat-.055,h,h],.022,0x9d896e,'metal',8)
  },[.164+PI*.5*i,0,0])
}

// Keep each connector and tie at its measured point along the path.
// Uniform samples of arc length flatten the tight elbows. Subdivide at
// changes in tangent, parallel transporting the section through turns.
// The texture uses distance down the surface so its rib pitch is fixed.
export function conduit(b:Build,path:XYZ[],radius:number,wrapped=false){
  const curve=new CatmullRomCurve3(path.map(V))
  const sample=(t:number)=>({t,p:curve.getPoint(t),dir:curve.getTangent(t)})
  const start=sample(0),points=[start]
  function step(a:typeof start,c:typeof start,limit:number){
    const m=sample((a.t+c.t)*.5)
    const chord=c.p.clone().sub(a.p).normalize()
    if(limit&&Math.min(chord.dot(a.dir),chord.dot(m.dir),chord.dot(c.dir))<.991){
      step(a,m,limit-1)
      step(m,c,limit-1)
    }else points.push(c)
  }
  for(let i=1;i<path.length;i++)step(points.at(-1)!,sample(i/(path.length-1)),4)
  const turn=new Quaternion(),t=start.dir
  const radial=new Vector3().crossVectors(t,Math.abs(t.y)>.9?Z:Y).normalize()
  const uv:number[]=[]
  let length=0
  const rows=points.map(({p,dir},i)=>{
    if(i){
      const prev=points[i-1]
      length+=p.distanceTo(prev.p)
      radial.applyQuaternion(turn.setFromUnitVectors(prev.dir,dir))
    }
    const normal=new Vector3().crossVectors(dir,radial)
    return Array.from({length:8},(_,j)=>{
      const a=PI*j/4
      // The folded coordinate wraps the protective tape without a
      // seam across the closing triangles of the octagonal section.
      uv.push(wrapped?20+.5*cos(a):8,length)
      return p.clone().addScaledVector(radial,radius*cos(a)).addScaledVector(normal,radius*sin(a)).toArray()
    })
  })
  b.loft(rows,wrapped?0xe1e1d8:0x913b27,'laminate',uv)
}

const ties=[-70,-30,2.5,30,70,98]
function cableRun(x:number,angle:number,r=.625):XYZ{
  const a=angle*PI/180
  return [x,r*sin(a),barrelZ-r*cos(a)]
}

function ferrules(b:Fixture){
  for(const angle of ties){
    const base=cableRun(.343,angle,.616)
    b.at(base,()=>{
      b.box([0,0,.004],[.092,.021,.018],metal,'metal')
      b.box([0,0,-.03],[.096,.019,.007],light,'metal')
      for(const x of [-.045,0,.045]){
        b.box([x,0,-.014],[.006,.019,.032],steel,'metal')
        b.bolt(x,0,-.0335,.005,Z.clone().negate())
      }
    },[angle*PI/180,0,0])
  }
  for(const j of both){
    const x=.343+j*.024
    for(const a of [-69,-53,-29,2.5,30,54,70,89]){
      const p=cableRun(x,a-1.5),q=cableRun(x,a+1.5)
      b.rod(p,q,.0176,Math.abs(a)<53?light:white,'metal',10)
    }
  }
}

const degrees=PI/180
const leadAngle=(s:number,j:number)=>22+s*(2-j)*1.77

function trunks(b:Build){
  // Each half of the box feeds two conduits under the long handrail.
  // Four parallel sections share two cross-clips at 22 degrees. The
  // inner pair turns to the connector, the other continues to the base.
  for(const s of both)for(const j of both){
    const x=.343+j*.024
    const path:XYZ[]=[
      [1.041,s*.742,.006-j*.023],[.966,s*.719,.024-j*.024],[.831,s*.671,.062-j*.024],
      [.567,s*.656,.072-j*.024],[.472,s*.648,.074-j*.024],[x+.023,s*.628,.056-j*.019],
      [x,s*.61,.002-j*.019],
    ]
    const a=leadAngle(s,j),r=x-.278
    const stop=a+s*r/(.625*degrees)
    for(let p=s*94;s*(p-stop)>5;p-=s*8)path.push(cableRun(x,p))
    for(let k=0;k<=5;k++){
      const t=PI*k/10
      path.push(cableRun(.278+r*cos(t),a+s*r*(1-sin(t))/(.625*degrees)))
    }
    path.push(cableRun(.221,a),cableRun(.049,a),cableRun(-.102,a),cableRun(-.17,a,.635))
    if(s<0){
      const distance=.106+j*.024
      for(let k=0;k<=4;k++){
        const t=PI*k/8
        path.push(cableRun(-.21-distance*sin(t),a-distance*(1-cos(t))/(.663*degrees),.663))
      }
      const m=-.316-j*.024
      path.push(cableRun(m,7,.646),cableRun(m,3.6,.639))
    }else{
      const q=56-j*1.85
      path.push(cableRun(-.238,a+1,.666),cableRun(-.285-j*.015,a+4,.668),
        cableRun(-.326-j*.024,34,.66),cableRun(-.341-j*.024,38,.652),
        cableRun(-.347-j*.024,46,.635),cableRun(-.367-j*.015,52-j*1.41,.627),
        cableRun(-.416-j*.006,55.5-j*1.84),cableRun(-.458,q),cableRun(-.786,q),
        cableRun(-.894,q,.629),cableRun(-.956,q,.631))
    }
    conduit(b,path,.0158)
  }
  // Insulated take-off just above the pair of cross-clips.
  conduit(b,[cableRun(.539,23,.756),cableRun(.487,23,.751),cableRun(.47,23,.708),
    cableRun(.442,23,.662),cableRun(.401,23,.642),cableRun(.366,22,.629),
    cableRun(.343,22,.599)],.013)
  // Strain relief at the aft harness and the small finned connector
  // below the first flange. The imported connector body is absent
  // on some of the wings. The same cover fits over either version.
  b.at(cableRun(-.938,56,.622),()=>{
    b.box([0,0,0],[.069,.141,.081],light,'metal')
    for(const j of both){
      const y=j*.021
      b.rod([.032,y,-.007],[.055,y,-.007],.02,steel,'metal',10)
    }
  },[56*degrees,0,0])
  b.box([-.316,-.009,-.757],[.132,.147,.081],steel,'metal')
  b.box([-.316,-.006,-.799],[.142,.159,.008],white,'metal')
  for(const j of both)b.rod([-.316+j*.024,.059,-.768],[-.316+j*.024,.081,-.768],.023,metal,'metal',8)
}

// A padded, sewn bag over the projecting motor. Lay out the seams on
// the curved envelope, not on the rectangular volume that it encloses.
function motor(b:Build){
  b.at([0,0,barrelZ],()=>{
    const chart=b.batch('shield').uv,start=chart.length
    const ring=(h:number,u:number,v:number,t:number):XYZ[]=>{
      const seam=(j:number,k:number)=>{
        const a=(j+k)*PI*.5
        const rise=.004*sin(a*5.+5*h)+.006*cos(9*a+13*h)
        return t*rise
      }
      const outline:XYZ[]=[]
      for(let j=0;j<4;j++){
        for(const k of [-.93,-.67,-.29,.22,.72,.93]){
          const q=(1-k*k)*seam(j,k)
          const a=cos(j*PI*.5),c=sin(j*PI*.5)
          outline.push([.641+u*(a-c*k)+a*q,v*(c+a*k)+c*q,-h+q*.54])
        }
      }
      return outline
    }
    const rows=[ring(.594,.107,.079,0),ring(.614,.116,.092,.26),ring(.643,.119,.094,.66),
      ring(.698,.123,.093,1),ring(.755,.124,.09,1),ring(.793,.119,.093,.7),
      ring(.812,.114,.09,.48),ring(.817,.103,.082,.36),ring(.821,.054,.039,.24)]
    b.lining(rows,white,'shield')
    for(let j=start;j<chart.length;j+=2)chart[j]+=2
    // Close the soft crown and turn the loose flap down over its side.
    const rim=rows.at(-1)!
    for(let i=0;i<rim.length;i+=2)b.quad(rim[i],rim[i+1],rim[(i+2)%rim.length],
      [.641,0,-.825],white,'shield',[2.2,.44,.16,.1])
    b.box([.528,0,-.778],[.047,.225,.076],white,'shield',.008)
    for(let j=start;j<chart.length;j+=2)if(chart[j]<1.5)chart[j]+=2
    b.box([.863,0,-.642],[.148,.124,.112],light,'metal')
    b.box([.866,0,-.699],[.132,.113,.008],steel,'metal')
    b.disc([.867,0,-.709],.037,.014,white,'metal',16)
    b.disc([.867,0,-.723],.024,.018,bronze,'metal',10)
    b.disc([.867,0,-.732],.016,.004,dark,'metal',10)
    b.disc([.777,0,-.681],.026,.036,steel,'metal',12)
    b.rod([.73,0,-.682],[.81,0,-.682],.016,light,'metal',10)
  },[25*degrees,0,0])
}

export function canisterFittings(b:Fixture){
  ferrules(b)
  const rear=Z.clone().negate()
  b.at(cableRun(-.938,56,.622),()=>{
    b.panel([0,0,-.043],[.072,.148,.008],white,.008,.001,'metal')
    for(const j of both){
      b.rod([.041,j*.021,-.007],[.05,j*.021,-.007],.023,bronze,'metal',6)
      for(const k of both)b.bolt(k*.025,j*.06,-.047,.005,rear)
    }
  },[56*degrees,0,0])
  for(const x of [-.382,-.35,-.316,-.282,-.25])
    b.box([x,-.007,-.819],[.007,.128,.034],light,'metal')
  for(const j of both){
    b.box([-.316,-.007+j*.066,-.82],[.139,.008,.033],ivory,'metal')
    for(const k of both)b.bolt(-.316+j*.058,-.007+k*.074,-.803,.004,rear)
  }
  // Split clips hold the conduits to the bracket pairs already present
  // on the cylinder. Leave space in the comb for each individual lead.
  for(const x of [-.787,-.458,-.102,.218]){
    const pair=x<-.4,a=pair?56:22
    b.at(cableRun(x,a,.61),()=>{
      b.box([0,0,-.034],[.021,.164,.006],light,'metal')
      for(const i of [-2,-1,0,1,2]){
        if(pair&&Math.abs(i)===1)continue
        b.box([0,i*.038,-.016],[.019,.006,.037],steel,'metal')
        b.bolt(0,i*.038,-.037,.005,rear)
      }
    },[a*degrees,0,0])
  }
  for(const s of both)for(const j of both){
    const a=leadAngle(s,j)
    for(const [x,l] of [[-.082,.019],[.196,.018],[s===j?.011:.116,s===j?.037:.013]]){
      b.rod(cableRun(x-l,a),cableRun(x+l,a),.0169,l>.024?white:metal,'metal',10)
    }
    for(const x of [-.806,-.475,-.552]){
      const q=56+j*1.85
      if(s>0)b.rod(cableRun(x-.014,q),cableRun(x+.014,q),.0178,x===-.552?white:light,'metal',10)
    }
    if(s<0){
      const x=-.316-j*.024
      b.rod(cableRun(x,5,.644),cableRun(x,7.6,.648),.021,steel,'metal',12)
      b.rod(cableRun(x,6,.646),cableRun(x,6.9,.647),.024,bronze,'metal',6)
    }
  }
  b.at([0,0,barrelZ],()=>{
    b.panel([.867,0,-.705],[.113,.096,.006],ivory,.008,.001,'metal')
    for(const x of [.823,.911])for(const j of both)b.bolt(x,j*.037,-.708,.006,rear)
    b.panel([.501,0,-.776],[.008,.184,.05],light,.003,.001,'metal')
    for(const j of both){
      b.bolt(.497,j*.082,-.77,.005,X.clone().negate())
      b.rod([.488,j*.089,-.741],[.506,j*.089,-.741],.009,steel,'metal',8)
    }
    b.rod([.467,-.027,-.757],[.506,-.027,-.757],.023,metal,'metal',10)
  },[25*degrees,0,0])
  // Rolled upper rim. Place the radial screw heads on the flats of
  // the cylinder, with a second row on the overhanging flange.
  for(let i=0;i<count;i++){
    const a=(i+.5)*2*PI/count
    const dir=Z.clone().set(0,cos(a),sin(a))
    const r=.596*cos(PI/count)
    b.bolt(1.3,r*cos(a),barrelZ+r*sin(a),.0049,dir)
    b.bolt(1.256,.622*cos(a),barrelZ+.622*sin(a),.006,X)
  }
}
