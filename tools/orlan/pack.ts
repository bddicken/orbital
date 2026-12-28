import {Build,TAU,type XYZ,V,Y} from '../interior/mesh'
import {alu,steel,thread,teflon,ivory,edge,gauss,smoothstep,sgnPow} from '../emu/textile'
import {folds} from './cloth'
import {idTag} from '../emu/insignia'

const {sin,cos,sqrt,abs}=Math
const red=0xb42b36,kapton=0xb66725
// ISS074-E-0619702. The hatch and the life support unit form one long
// rounded back. The red tape follows the return edge of the opening.
const bottom=.745,height=1.024,n=128,m=76
const creases=folds(934,48)
const low=34,high=50,left=54,right=60
function cover(t:number,j:number,lift=0):XYZ{
  const a=j*TAU/m,c=cos(a),s=-sin(a),rear=s>0
  const end=Math.max(0,(t-.862)/.14,(.096-t)/.098)
  const radius=sqrt(1-end*end)
  const y=bottom+t*height
  const lip=smoothstep(t,.007,.051)*(1-smoothstep(t,.111,.155))
  const top=smoothstep(t,.865,.998)
  const side=smoothstep(abs(c),.54,.95)
  const fold=creases(t,a)+.68*creases(1-t,a+2.7)
  const tuck=gauss((t-.147)/.011)+gauss((t-.066)/.009)
  const seam=gauss((j-57)/.48)+gauss((abs(j-57)-11)/.53)
  const f=.0029*cos(6*a+8*t)+.00145*sin(17*a+23*t)+(.00165+.0051*side)*fold
  const d=(f-.0031*tuck-.00128*seam)*(1-.49*lip)*(1-.42*top)+lift
  const x=sgnPow(c,.76)*radius*(.231+.009*lip+d)
  const z=.192+sgnPow(s,rear?.752:.43)*radius*((rear?.202:.084)+d+.014*lip)
  return [x,y,z]
}

function screen(b:Build){
  // A real cutout with a lowered silver grid and a rolled thermal lip.
  const lo=cover(low/n,left)[1],hi=cover(high/n,right)[1]
  const half=cover(low/n,right)[0]
  b.box([0,(lo+hi)/2,.348],[2*half+.017,hi-lo+.015,.028],0x515253,'metal',.004)
  b.box([0,(lo+hi)/2,.363],[2*half,hi-lo,.006],0x616565,'paint')
  for(let i=0;i<=24;i++){
    const u=i/24
    b.rod([-half,lo+(hi-lo)*u,.369],[half,lo+(hi-lo)*u,.369],.00153,0xc2c6c4,'paint',5)
    b.rod([half*(u*2-1),lo,.370],[half*(u*2-1),hi,.370],.00136,0xc8ceca,'paint',5)
  }
  const step:XYZ[]=[]
  for(let j=left;j<right;j++)step.push(cover(low/n,j))
  for(let i=low;i<high;i++)step.push(cover(i/n,right))
  for(let j=right;j>left;j--)step.push(cover(high/n,j))
  for(let i=high;i>low;i--)step.push(cover(i/n,left))
  b.loft([[.927,0],[.93,.52],[.98,.95],[1,1]].map(([w,t])=>step.map(([x,y,z]):XYZ=>
    [w*x,(lo+hi)*.5+w*(y-(lo+hi)*.5),.35+t*(z-.35)])),0xbebdb4,'metal')
  // Pad the four edges as one closed seam.
  b.cable([...step,step[0]],.0097,0xe0d7c5,'soft',108,8)
  for(const k of [1,3,5,10,14,18,23,25,27,32,36,40]){
    const [x,y,z]=step[k]
    b.disc([x,y,z+.0084],.0036,.0043,alu,'metal',10)
    b.disc([x,y,z+.0108],.0018,.0009,0x424343,'metal',6)
  }
}

function hinge(b:Build,s:number){
  b.face([s*.225,1.178,.181],V([s,0,0]),Y,()=>{
    b.box([0,0,-.009],[.113,.165,.036],alu,'metal',.009)
    b.box([0,.057,.012],[.093,.04,.021],0xdcd9cd,'paint',.007)
    b.rod([0,-.072,.014],[0,.046,.014],.017,0x5f635d,'metal',14)
    b.box([0,-.052,.016],[.067,.072,.026],0xd6d7d1,'paint',.01)
    for(const x of [-.024,.024]){
      b.disc([x,-.074,.029],.005,.006,steel,'metal',10)
      b.disc([x,.057,.023],.0047,.004,steel,'metal',10)
    }
    b.rod([s*.018,-.03,.004],[s*.098,-.131,.001],.011,steel,'metal',10)
    b.rod([s*.096,-.127,.001],[s*.121,-.171,.001],.018,alu,'metal',10)
    b.box([s*.114,-.159,0],[.047,.04,.028],0x5f605d,'metal',.004)
  })
}

export function pack(b:Build){
  const rows=Array.from({length:n+1},(_,i)=>Array.from({length:m},(_,j)=>cover(i/n,j)))
  b.loft(rows,(i,j)=>{
    if(i>=low&&i<high&&j>=left&&j<right)return
    if(i===3||i===4||i===16||i===17)return kapton
    if(i<20)return i===19?0x96866b:0xcabc9e
    if(j===38||j===m-1||i===83||i===111)return thread
    return 0xe9e4d9
  },color=>color===kapton?'paint':'soft',undefined,ivory)
  // Close the underside with a short padded flap.
  b.box([0,.753,.201],[.11,.022,.1],0xb3a58d,'soft',.011)
  for(const j of [46,57,68]){
    const intervals=j===57?[[20,low],[high,n-5]]:[[20,n-5]]
    for(const [a,c] of intervals)
      edge(b,t=>cover((a+(c-a)*t)/n,j,.00086),c-a,.00133,thread)
  }
  for(const i of [20,82,111])edge(b,t=>cover(i/n,t*m,.0013),m,.00163,thread)
  screen(b)
  for(const s of [-1,1]){
    hinge(b,s)
    // Sew the tape down the edge, returning it over the hinge cover.
    const span=Array.from({length:98},(_,i)=>{
      const t=(i+19)/n,j=s<0?m/2-.31:m+.31
      return (s<0?[0,1]:[1,0]).map(k=>{
        const p=cover(t,j+(s<0?1:-1)*k,.0019)
        p[0]+=s*(.033*gauss((t-.37)/.042)+.026*gauss((t-.467)/.041))
        return p
      })
    })
    const strip=span.map(([a,d])=>[a,d,[d[0]-.004*s,d[1],d[2]] as XYZ,[a[0]-.004*s,a[1],a[2]] as XYZ])
    b.loft(strip,red)
    b.cable([span[97][0],[s*.208,1.714,.175],[s*.139,1.752,.16],[s*.06,1.767,.165],[0,1.767,.17]],.0093,red,'soft',24,7)
    // White return tabs holding the lower cover closed.
    b.at([s*.197,.815,.307],()=>b.box([0,0,0],[.023,.137,.006],teflon,'soft'),[.022,s*.861,s*.21])
  }
  b.at([0,.834,.412],()=>{
    b.box([0,0,-.007],[.127,.037,.013],0xc3b9a0,'soft',.004)
    b.decal([0,0,0],.118,.026,idTag('ОРЛАН-МКС  № 5','#c3b79c','#534f48'))
  },[-.08,0,0])
}
