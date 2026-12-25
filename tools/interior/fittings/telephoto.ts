import {Matrix4,SphereGeometry} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend} from './markings'
import {annulus,turned} from './rings'

const black=0x111315,body=0x232529,grip=0x1b1c1d
const sides=[-1,1]
export const flange=.0465
export const primeLength=.358,zoomLength=.203

// Positive Z is toward the observer of a convex optical surface. The
// outer edge of the cap is flush with its seat, independently of sag.
export function glass(b:Build,p:XYZ,r:number,sag:number,n=32){
  const radius=(r*r+sag*sag)/(2*sag)
  const cap=new SphereGeometry(radius,n,7,0,TAU,0,Math.asin(r/radius))
  const matrix=new Matrix4().makeRotationX(Math.PI/2).setPosition(p[0],p[1],p[2]+sag-radius)
  b.piece(cap,matrix,0xffffff,'optical')
  cap.dispose()
}

function xy(r:number,t:number,z:number):XYZ{return [r*Math.cos(t),r*Math.sin(t),z]}

// The raised ribs are retained as a single connected mesh with a
// continuous silhouette. The unknurled core remains on smaller devices.
export function knurl(b:Build,p:XYZ,r:number,h:number,count:number,color:Paint=grip){
  b.at(p,()=>{
    b.disc([0,0,0],r-.00046,h,color,'grip',count>55?40:20)
    b.detail(()=>{
      const rows=[-.5,-.454,.454,.5].map((u,i)=>{
        const d=i===0||i===3?.00014:.00077
        return Array.from({length:count*3},(_,j)=>xy(r-.00048+(j%3===0?-.0001:d),TAU*j/(count*3),h*u))
      })
      b.loft(rows,color,'grip')
    })
  })
}

// Concentric anti-reflection baffles, nine overlapping iris leaves and
// a dark pupil. None of the detail on the front element is an image.
function optics(b:Build,r:number){
  const mount=r*.941
  b.disc([0,0,-.034],mount,.003,0x030609,'rubber',40)
  for(let i=0;i<9;i++){
    const a=TAU*i/9,t=a+TAU/9,z=-.028+i*.000048
    b.quad(xy(.287*r,a,z),xy(.898*r,a+.407,z),xy(.898*r,t+.407,z),xy(.287*r,t,z),
      i%2===0?0x23202b:0x181b21,'anodized')
    b.detail(()=>b.rod(xy(.287*r,a,z+.00012),xy(.79*r,a+.412,z+.00012),.000394,0x343338,'metal',6))
  }
  for(let i=0;i<4;i++){
    const a=r*(.79+i*.035)
    annulus(b,[0,0,-.023+i*.004],a+.049*r,a,.00485,i===1?0x182021:black,'anodized',32)
  }
  glass(b,[0,0,-.011],r*.914,.0093,48)
  annulus(b,[0,0,-.004],r*.984,r*.905,.009,m.gun,'anodized',48)
  annulus(b,[0,0,0],r,r*.933,.006,black,'rubber',48)
  b.detail(()=>{
    for(let i=0;i<4;i++)screw(b,...xy(r*.95,TAU*i/4,-.003),.00153,true)
  })
}

function switches(b:Build,r:number,l:number){
  b.at([0,0,0],()=>b.at([0,r+.0004,.197*l],()=>{
    cover(b,[0,0,.002],.036,.042,.006,body,'polymer',.0026)
    for(let i=0;i<3;i++){
      const y=.011-i*.011
      b.box([-.006,y,.0023],[.014,.0048,.002],black,'rubber')
      b.box([-.006+(i===1?.003:-.003),y,.0042],[.008,.005,.0037],m.gun,'grip',.001)
      legend(b,[.008,y,.00225],.012,.0048,['A/M','FULL','VR'][i],'black')
    }
  },[-Math.PI/2,0,0]),[0,0,-1.24])
}
function scale(b:Build,r:number,l:number,prime:boolean){
  b.at([0,r+.0008,.175*l],()=>{
    cover(b,[0,0,0],.045,.026,.006,black,'polymer',.003)
    cover(b,[0,0,.0015],.042,.022,.004,m.gun,'anodized',.0023)
    legend(b,[0,.004,.00173],.038,.007,prime?'10    20    50   ∞':' 5   10   20   ∞','black')
    legend(b,[0,-.005,.00173],.038,.006,prime?'400 mm  1:2.8':'80—400  VR','black')
    for(const s of sides)b.box([s*.003,0,.00196],[.00064,.005,.00065],m.tape)
    b.box([0,0,.00248],[.038,.016,.0006],0xffffff,'optical')
  },[-Math.PI/2,0,0])
}

// Barrel dimensions in metres from the mount. The long prime and the
// retracted zoom have different shoulder, focus and front bell shapes.
export function lens(b:Build,prime:boolean){
  const r=prime?.07975:.04775,l=prime?primeLength:zoomLength
  const shoulder=prime?.045:.041
  b.at([0,0,-flange],()=>{
    const profile=prime?[
      [.032,-.004],[.033,.017],[.043,.033],[.044,.064],[.048,.082],
      [.048,.169],[.052,.188],[.053,.214],[.062,.249],[.071,.273],
      [.077,.281],[.077,.347],[.075,.352],
    ]:[
      [.03,-.004],[.03,.008],[.035,.016],[.041,.029],[.041,.052],
      [.043,.055],[.043,.113],[.046,.128],[.046,.165],[.045,.196],[.043,.199],
    ]
    turned(b,[0,0,0],[...profile,[r*.914,l-.006],[r*.765,l-.041],[.027,.013],[.027,-.004]],
      body,'polymer',40)
    b.disc([0,0,.004],.032,.009,m.aluminum,'metal',32)
    annulus(b,[0,0,.014],.034,.029,.006,black,'rubber',28)
    for(const [dist,rad,h] of prime?[[.046,.044,.007],[.141,.05,.044],[.194,.054,.013],
      [.226,.057,.008],[.292,.078,.017]]:[[.024,.041,.004],[.072,.0445,.025],
      [.121,.046,.029],[.165,.047,.008]]){
      knurl(b,[0,0,dist],rad,h,Math.ceil(rad*1752))
    }
    const mount=prime?.108:.091
    const ring=prime?.0525:.047
    annulus(b,[0,0,mount+.0095],ring,ring-.006,.022,black,'anodized')
    b.rod([ring-.005,0,mount],[ring+.011,0,mount],.005,black,'metal',10)
    b.at([ring+.01,0,mount],()=>knurl(b,[0,0,0],.009,.01,19),[0,Math.PI/2,0])
    cover(b,[0,-ring-.007,mount+.007],.028,.032,.021,body,'anodized',.004)
    b.box([0,-ring-.025,mount+.009],[.036,.011,.069],black,'anodized',.004)
    b.box([0,-ring-.031,mount+.009],[.031,.003,.067],m.iron,'rubber')
    for(const t of [-1,0,1]){
      b.at([0,-ring-.032,mount+.01+t*.021],()=>screw(b,0,0,0,.0032),[Math.PI/2,0,0])
    }
    for(const [z,rad] of prime?[[.175,.05],[.271,.072],[.309,.078]]:[[.061,.044],[.145,.047],[.186,.046]]){
      annulus(b,[0,0,z],rad,rad-.003,.0025,z>.18?0xb19455:m.gun,'metal',36)
    }
    for(const s of sides)b.at([0,0,prime?.208:.157],()=>{
      const y=prime?.052:.045
      b.rod([0,y-.002,0],[0,y+.004,0],.0082,black,'polymer',18)
      b.rod([0,y+.003,0],[0,y+.006,0],.0067,m.gun,'grip',18)
    },[0,0,.467+s*1.57])
    scale(b,shoulder,l,prime)
    switches(b,shoulder,l)
    b.at([0,0,l],()=>optics(b,r))
  },[0,Math.PI,0])
}

