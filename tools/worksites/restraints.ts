// The three plates on each CETA are copies of one assembly. Work in
// sole coordinates, with the toes along Y and the bridge above the plate.
import {ExtrudeGeometry,Matrix4,Path,Shape} from 'three'
import {
  V,Y,steel,silver,aluminum,champagne,white,brass,tau,
  type Fixture,type XYZ,
} from './machine'

const plates:[XYZ,XYZ,XYZ][]=[
  [[2.17589,-1.03230,-1.53728],[-.25875,-.00082,-.96594],[-.96594,-.00243,.25875]],
  [[2.17589,-.58382,-2.82927],[-.25878,-.00087,-.96594],[-.96593,-.00243,.25878]],
  [[2.61537,.87280,-2.66831],[-.04045,-.25477,.96616],[-.15356,-.95387,-.25796]],
  [[2.17585,-.58349,-7.59291],[-.25878,.00091,.96594],[-.96593,.00241,-.25878]],
  [[2.17585,-1.03408,-8.88412],[-.25873,.00081,.96595],[-.96595,.00241,-.25873]],
  [[2.78049,.38264,-7.41998],[.93359,.34072,-.111],[.35835,-.88689,.29157]],
]

const sole=()=>{
  // The central notch, rectangular openings and tapered heel edges remain
  // open from either side, including in the shadow and collision geometry.
  const s=new Shape()
  const path=(shape:Path,points:number[][])=>{
    for(const [i,[x,y]] of points.entries()){
      if(!i)shape.moveTo(x/1000,y/1000)
      else shape.lineTo(x/1000,y/1000)
    }
    shape.closePath()
  }
  const half=[[8,134],[26,134],[53,155],[65,185],[74,189],[238,176],[249,166],
    [252,54],[199,-173],[189,-194],[178,-200],[59,-185],[49,-182]]
  path(s,[...half,...half.slice().reverse().map(([x,y])=>[-x,y])])
  for(const [w,h,y] of [[29,15,-153],[16,6,-109]]){
    const slot=new Path()
    path(slot,[[-w+4,y-h],[w-4,y-h],[w,y-h+4],[w,y+h-4],[w-4,y+h],[-w+4,y+h],[-w,y+h-4],[-w,y-h+4]])
    s.holes.push(slot)
  }
  return new ExtrudeGeometry(s,{depth:.021,bevelSize:.002,bevelThickness:.002,bevelSegments:1})
    .translate(0,0,-.023)
}
const plate=sole()

function bridge(b:Fixture,s:number){
  b.at([.152*s,.063,0],()=>{
    // A pair of uprights, an arched strap and the shallow curved toe stop.
    const arch=(h:number):XYZ[]=>Array.from({length:21},(_,k)=>{
      const u=k/10-1,x=u*.078,z=.086+h+.016*Math.cos(u*tau*.25)**2
      return [x,-.013,z]
    })
    const lower=arch(0),upper=arch(.011)
    const back=(row:XYZ[])=>row.map(([x,y,z]):XYZ=>[x,-y,z])
    const rear=back(upper),under=back(lower)
    for(let j=1;j<lower.length;j++){
      for(const [a,c] of [[upper,rear],[rear,under],[under,lower],[lower,upper]]){
        b.quad(a[j-1],a[j],c[j],c[j-1],pale,'metal')
      }
    }
    for(const side of [-1,1]){
      const x=side*.076
      b.rod([x,0,.001],[x,0,.094],.00685,pale,'metal',16)
      b.disc([x,0,.005],.0127,.009,steel,'metal',16)
      b.disc([x,0,.092],.015,.012,champagne,'metal',20)
      b.detail(()=>{
        b.disc([x,0,.016],.008,.013,aluminum,'metal',16)
        b.disc([x,0,.08],.008,.012,aluminum,'metal',16)
        b.bolt(x,0,.098,.0058)
        b.bolt(x,0,-.025,.0083,V([0,0,-1]))
      })
    }
    const fence=(w:number,h:number):XYZ[]=>Array.from({length:13},(_,i)=>{
      const u=i/6-1
      return [u*w,.015+.033*(1-u*u),h]
    })
    const ramp=[fence(.074,.0003),fence(.075,.014),fence(.073,.017),fence(.071,.014),fence(.071,.0003)]
    for(let k=1;k<ramp.length;k++)for(let j=1;j<ramp[0].length;j++){
      const a=ramp[k-1],c=ramp[k]
      b.quad(a[j-1],a[j],c[j],c[j-1],k===2?aluminum:0x948671,'anodized')
    }
    b.detail(()=>{
      for(const x of [-.061,-.044,.044,.061])b.bolt(x,.065,.0002,.0044)
      b.panel([0,.002,.103],[.049,.021,.003],white,.004,.0007,'paint')
    })
  },[0,0,-s*.22])
}

function heel(b:Fixture,s:number){
  b.at([s*.117,-.127,0],()=>{
    // Spring clip sweeps around the outside of the boot heel. Leave
    // space under the rim for the flange of a pressure-suit boot.
    const arc=(r:number,h:number):XYZ[]=>Array.from({length:17},(_,k)=>{
      const a=(k/16-.86)*1.91
      return [s*(.018+Math.cos(a)*r),Math.sin(a)*r,h]
    })
    const rim=[arc(.057,.001),arc(.057,.024),arc(.055,.029),arc(.04,.029),arc(.038,.026),arc(.038,.019),
      arc(.049,.016),arc(.049,.001)]
    for(let j=1;j<rim.length;j++)for(let k=1;k<rim[0].length;k++){
      const a=rim[j-1],c=rim[j]
      const points:[XYZ,XYZ,XYZ,XYZ]=[a[k-1],a[k],c[k],c[k-1]]
      if(s<0)points.reverse()
      b.quad(...points,j===3?aluminum:0xbdae92,'metal')
    }
    b.panel([s*.012,-.049,.011],[.082,.023,.022],champagne,.006,.0016,'metal')
    b.panel([s*.068,.009,.016],[.035,.047,.029],pale,.009,.002,'metal')
    b.detail(()=>{
      b.disc([s*.067,.011,.033],.016,.007,steel,'metal',18)
      b.bolt(s*.067,.011,.0365,.0081)
      for(const x of [-.021,.002,.028])b.bolt(x*s,-.047,.022,.0043)
      for(const x of [-.009,.019])for(const y of [-.017,.013]){
        b.bolt(x*s,y,.0002,.0048)
      }
    })
  },[0,0,-s*.21])
}

const pale=0xc5b994
function lever(b:Fixture,s:number){
  // Photograph STS098-335-031 shows the two offset, lettered pedals.
  b.at([s*.223,-.103,0],()=>{
    b.rod([-.029,.034,.008],[.029,.034,.008],.014,steel,'metal',16)
    b.panel([0,.007,.015],[.028,.082,.013],brass,.008,.002,'metal')
    b.panel([0,-.019,.028],[.065,.136,.012],champagne,.014,.002,'metal')
    b.tag([0,-.019,.0343],.107,.045,s<0?'ROLL':'YAW','port',s*tau/4)
    b.detail(()=>{
      for(const k of [-1,1]){
        b.bolt(k*.023,.032,.034,.0045)
        b.disc([k*.018,.034,.011],.012,.013,steel,'metal',12)
      }
      b.at([0,.044,.026],()=>{
        b.hoop([0,0,0],.017,.0043,pale,'metal',18)
      },[tau/4,0,0])
      b.bolt(0,-.076,.034,.0043)
    })
  },[0,0,-s*.186])
}

function backing(b:Fixture,raised:boolean){
  b.face([0,.011,-.025],V([0,0,-1]),Y,()=>{
    b.turn([0,0,0],[[0,0],[.073,0],[.073,.006],[.067,.01],[.055,.01],
      [.055,.029],[.051,.033],[.049,.034],[.049,.047],[.046,.05],[0,.05]],silver,32)
    b.disc([0,0,.024],.0558,.005,brass,'anodized')
    if(!raised){
      b.disc([0,0,.0502],.039,.002,steel,'metal',28)
      b.disc([0,0,.056],.028,.011,champagne,'metal',12)
      b.bolt(0,0,.0615,.016)
    }else{
      b.turn([0,0,0],[[0,.045],[.037,.045],[.039,.052],[.029,.064],
        [.027,.072],[.027,.136],[.022,.142],[0,.142]],0x957752)
      b.disc([0,0,.093],.029,.026,steel,'metal',12)
    }
    b.detail(()=>{
      for(let j=0;j<8;j++){
        const a=j*tau/8
        b.bolt(.063*Math.cos(a),.063*Math.sin(a),.01,.0054)
      }
      for(const s of [-1,1])b.at([s*.138,-.012,0],()=>{
        b.panel([0,0,.003],[.125,.258,.009],0xa6acad,.016,.002,'metal')
        b.corners([0,0,.0075],.1,.227,.0057)
        for(const x of [-.031,.031])b.panel([x,0,.011],[.012,.22,.011],aluminum,.004,.0018,'metal')
        b.tag([0,0,.0079],.112,.037,'APFR','serial',tau/4)
      },[0,0,-s*.185])
    })
  })
}

export function restraints(b:Fixture,second:boolean){
  for(let i=0;i<3;i++){
    const [center,normal,up]=plates[(second?3:0)+i]
    b.face(center,V(normal).normalize(),V(up),()=>{
      b.piece(plate,new Matrix4(),0xa9b1b6,'anodized')
      backing(b,i===2)
      for(const s of [-1,1]){
        bridge(b,s)
        heel(b,s)
        lever(b,s)
        b.bolt(s*.037,.089,0,.0046)
        for(const j of [-1,0,1])b.bolt(s*.03,.006+j*.022,0,.0058)
      }
      b.bolt(0,.002,0,.0123)
      b.tag([0,.115,.00042],.059,.027,'APFR','engraved')
    })
  }
}
