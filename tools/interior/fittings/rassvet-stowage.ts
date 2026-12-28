import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {facets,sheet,type Point} from './flexible'
import {cover,metal as m} from './mechanical'
import {dacron,pin,torch} from './minilab'

const pair=[-1,1]

// ISS059-E-035831. Two orange emergency kits beside a deeper carrier.
// The laminated inserts, fabric name tape and small inventory sticker
// all lie on the bag, even where the corners have pulled in.
function cartridge(b:Build,w:number,h:number,d:number,serial:number){
  const carrier=serial===0,cloth=carrier?0xf66c2c:0xff7229
  const face:Point=(u,v)=>{
    const x=2*u-1,y=2*v-1,edge=1-(1-x**6)*(1-y**6)
    const gather=.0024*Math.sin(15*x+2*y+serial)+.002*Math.sin(9*y-3*x+serial*3)
    return [w*.5*x*(1-.041*y**6),h*.5*y*(1-.05*x**6),d-.012*edge+(.15+edge)*gather]
  }
  const n=16,k=carrier?20:10,lip:XYZ[]=[]
  sheet(b,n,k,face,cloth,'canvas')
  for(let i=0;i<n;i++)lip.push(face(i/n,0))
  for(let i=0;i<k;i++)lip.push(face(1,i/k))
  for(let i=n;i>0;i--)lip.push(face(i/n,1))
  for(let i=k;i>0;i--)lip.push(face(0,i/k))
  const ring=(s:number,t:number)=>lip.map(([x,y,z],i):XYZ=>[
    x*(s+.011*Math.sin(i*1.3+serial)),y*(s+.012*Math.sin(i*.71)),z*t])
  b.lining([ring(.97,-.018),ring(1.014,.11),ring(1.02,.46),ring(1.01,.75),ring(1.015,.93),lip],
    i=>i===3?0xcc4517:cloth,'soft',{stitched:true,vertexLit:true})
  b.loft([lip,lip.map(([x,y,z])=>[x*1.003,y*1.003,z+.0025]),
    lip.map(([x,y,z])=>[x*.978,y*.978,z+.003])],0xe05d26,'soft')
  const patch=(x:number,y:number,w:number,h:number,lift:number):Point=>{
    const sample=facets(face,n,k,lift)
    return (u,v)=>sample(x+(u-.5)*w,y+(v-.5)*h)
  }
  if(carrier){
    for(const x of [.24,.5,.76])for(const y of [.15,.5,.85]){
      sheet(b,3,4,patch(x,y,.128,.13,.0013),dacron,'canvas')
      b.detail(()=>{
        for(const s of pair)sheet(b,3,1,patch(x,y+s*.052,.11,.003,.0018),0xb6aa91,'soft')
      })
    }
    b.detail(()=>sheet(b,5,2,patch(.625,.72,.405,.046,.0014),0xffffff,'print',inventory(serial)))
  }else{
    sheet(b,10,2,patch(.404,.727,.684,.121,.0016),0xffffff,'print',tile('MRM1 cartridge title',224,21,g=>{
      g.fillStyle='#f6f5ec';g.fillRect(0,0,224,22);g.fillStyle='#23272e'
      g.font='bold 17px Helvetica';g.fillText('AMMONIA CARTRIDGE BAG',5,17,214)
    },true))
    b.detail(()=>{
      const paper=0xe9e9e1
      const insert=patch(.272,.285,.298,.346,.0013)
      sheet(b,6,6,insert,paper,'soft')
      for(const x of [0,1])sheet(b,1,6,(u,v)=>{
        const [a,c,z]=insert(x,v)
        return [a,c,z+.0016-u*.0034]
      },paper,'soft')
      const rows=['EMERGENCY USE','AMMONIA CARTRIDGE BAG']
      for(const [i,line] of rows.entries()){
        const print=tile('MRM1 '+line,188,21,g=>{
          g.fillStyle='#e9e9e1';g.fillRect(0,0,188,22);g.fillStyle='#232830'
          g.font='bold 16px Helvetica';g.fillText(line,5,17,178)
        },true)
        sheet(b,6,1,patch(.272,.403-i*.072,.27,.051,.002),0xffffff,'print',print)
      }
      sheet(b,2,2,patch(.367,.184,.083,.098,.0021),0xffffff,'print',tile('MRM1 emergency symbol',22,21,g=>{
        g.fillStyle='#132452';g.fillRect(0,0,22,22);g.fillStyle='#f4f4ee'
        g.beginPath();g.moveTo(11,3);g.lineTo(19,19);g.lineTo(3,19);g.closePath();g.fill()
        g.fillStyle='#152651';g.font='bold 11px Helvetica';g.fillText('!',9,17)
      },true))
      sheet(b,6,6,patch(.272,.285,.323,.38,.0027),0xb8c0d0,'film')
      sheet(b,4,2,patch(.749,.16,.174,.075,.0013),0xffffff,'print',inventory(serial))
      sheet(b,5,2,patch(.749,.16,.211,.113,.0022),0xc9ccda,'film')
    })
  }
  // The broad tabs double back under the lower seam.
  for(const s of pair){
    const x=w*s*.282
    b.lining([.15,.56,.88,.98].map((t,i):XYZ[]=>[-1,1].map(k=>[
      x+k*.015,-h*.5-[.001,.009,.006,-.002][i],d*t-.01])),
      0xd5c3aa,'soft',{stitched:true,vertexLit:true,open:true})
  }
}

function inventory(serial:number){
  return tile('MRM1 emergency inventory '+serial,124,21,g=>{
    g.fillStyle='#e8e7dc';g.fillRect(0,0,124,22)
    g.fillStyle='#2f3437'
    for(let i=5;i<117;i+=3+(i+serial)%4)g.fillRect(i,3,1+(i+serial*3)%3,13)
    g.fillRect(20,18,84,1)
  },true)
}

// A sleeping tablet in a metal cradle, angled out over the panel.
// Two elastic jaws catch the bezel clear of the glass.
function tablet(b:Build){
  b.box([0,0,.009],[.122,.072,.024],dacron,'soft',.007)
  b.rod([0,0,.016],[0,0,.068],.017,m.nickel,'metal',9)
  b.at([0,0,.075],()=>{
    cover(b,[0,0,-.005],.158,.116,.014,0x858783,'metal',.01)
    cover(b,[0,0,.004],.229,.161,.011,0xb9babb,'metal',.012)
    cover(b,[0,0,.0057],.225,.157,.003,0x161924,'polymer',.011)
    b.box([0,0,.0056],[.196,.142,.0013],0x10192c,'polymer')
    b.quad([-.098,-.071,.0069],[.098,-.071,.0069],[.098,.071,.0069],[-.098,.071,.0069],0x8994af,'instrumentGlass')
    for(const s of pair){
      b.box([s*.095,0,-.012],[.048,.054,.01],m.aluminum,'metal',.004)
      b.box([s*.116,0,-.002],[.009,.055,.026],m.iron,'rubber',.003)
      b.box([s*.113,0,.008],[.014,.055,.005],m.gun,'rubber')
    }
    b.detail(()=>{
      b.disc([-.105,.048,.006],.0023,.0013,0x3b455f,'metal',9)
      for(const s of pair)b.box([.116,s*.036,0],[.004,.01,.003],m.nickel,'metal')
    })
  },[-.113,-.195,-.012])
}

export function emergencyStowage(b:Build){
  for(const x of [-.271,-.072,.052,.272]){
    b.box([x,.078,.006],[.033,.476,.018],0xdbd6c7,'soft',.003)
    for(const s of pair)pin(b,x,.078+s*.224,.014,.007)
  }
  b.at([-.175,.075,.013],()=>cartridge(b,.248,.487,.197,0),[0,0,.016])
  for(const i of [1,2])b.at([.144,.456-i*.257,.013],()=>cartridge(b,.348,.232,i===1?.165:.16,i),[0,0,i===1?.014:-.017])
  b.at([.167,-.28,0],()=>tablet(b))
  // Flashlight and retaining loop under the deep carrier.
  b.at([-.079,-.277,0],()=>{
    b.box([0,0,.008],[.035,.045,.019],0x3b474d,'rubber',.004)
    torch(b,[0,0,.021],0)
    b.rod([-.014,0,.021],[.014,0,.021],.006,0x27313c,'rubber',7)
    b.cable([[0,-.078,.021],[-.037,-.1,.023],[-.058,-.08,.024],[-.057,-.039,.014],[-.02,.006,.002]],.0019,0x93999b,'soft',10,4)
  },[0,0,-1.185])
}
