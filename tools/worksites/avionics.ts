// Forward S0 panel. The source contains long hexagonal blanks. STS110-335-018
// resolves two banks of shell sizes, including the smaller unused receptacles.
import {Matrix4,Vector3} from 'three'
import {
  Worksite,V,Z,steel,silver,white,charcoal,aluminum,brass,tau,type Fixture,type XYZ,
} from './machine'
import {tray,loom} from './trays'

const slots=[
  [-.679,1],[-.599,1],[-.499,1.18],[-.407,.8],[-.324,1],[-.25,1],
  [.159,.86],[.24,.85],[.317,1],[.406,.95],[.493,1.2],[.594,1],[.69,1],
]
const feeds=[5,3,2,0,6,9,10,12]
const gray=0x95918a

function plug(b:Fixture,s:number,h:number,cable:number){
  const r=.027*s,flange=.036*s
  b.panel([0,0,.007],[flange*2,flange*2,.014],0xb6a17b,.006,.0016,'metal')
  b.corners([0,0,.014],flange*1.62,flange*1.62,.00365*s)
  b.turn([0,0,0],[[r*.72,.013],[r+.002,.013],[r+.002,.027],[r-.001,.03],
    [r-.001,.039],[r-.005,.047],[r-.005,.054],[0,.054]],gray,20)
  const connected=cable>=0
  const end=connected?r*.66:r*.88
  b.turn([0,0,0],[[.009,.046],[r,.046],[r+.002,.049],[r+.002,.066],[r,.068],
    [end,h-.011],[end,h-.003],[end-.003,h],[0,h]],connected?0xa5a096:0x7d7972,20,'anodized')
  if(connected){
    b.disc([0,0,h-.009],end+.002,.008,steel,'metal',20)
    b.disc([0,0,h],end*.83,.003,charcoal,'rubber')
  }else{
    b.disc([0,0,h+.0004],end-.005,.0016,charcoal,'rubber',20)
    b.detail(()=>b.panel([0,0,h+.004],[.019,.009,.006],silver,.003,.001,'metal'))
  }
  b.detail(()=>{
    const knurl=(i:number,z:number):XYZ=>{
      const a=tau*i/44,d=r+(i%2?.0019:.0033)
      return [d*Math.cos(a),d*Math.sin(a),z]
    }
    const band=(z:number)=>Array.from({length:44},(_,i)=>knurl(i,z))
    b.strip(band(.051),band(.064),0x837d70,'metal')
    b.disc([0,0,.033],r+.0003,.004,brass,'metal',22)
    b.disc([0,0,.042],r-.001,.006,0x4a4841,'rubber',20)
    b.disc([0,0,.068],r+.0001,.0025,aluminum,'metal',22)
  })
}

function panel(b:Fixture,s:number){
  const width=s===1?1.541:1.509
  b.panel([0,0,-.029],[width,.193,.054],0xaeb1ae,.009,.003,'anodized')
  b.panel([0,0,-.001],[width-.006,.188,.008],white,.007,.0018)
  for(const [x,w,caption] of [[-.474,.574,'A108'],[.427,.657,'A109']] as const){
    const len=Math.min(w,width-.015-2*Math.abs(x))
    const axis=x*s
    b.panel([axis,0,.004],[len,.177,.0046],0xbebbb2,.011,.0013)
    b.panel([axis,-.006,.007],[len-.062,.09,.003],0xab9571,.005,.0009,'metal')
    b.detail(()=>{
      b.tag([axis,.074,.0066],.045,.013,caption,'stencil')
      b.corners([axis,0,.0063],len-.026,.15,.0052)
      for(const y of [-.057,.059])b.bolt(axis-len*.28,y,.0063,.0042)
    })
  }
  for(const [x,w] of [[-.127,.114],[-.047,.042],[.014,.069]]){
    b.panel([x*s,0,.005],[w,.179,.005],aluminum,.008,.0016,'paint')
    for(const y of [-.018,.018])b.bolt(x*s,y,.0075,.005)
  }
  b.tag([-.129*s,.046,.0078],.079,.023,s===1?'S0 STBD FWD':'S0 PORT FWD','serial')
}

// The attachment points are different at the two ends. Measure the
// orthonormal frames independently instead of mirroring the whole tray.
const normal=V([.630107,-.776508,0]).normalize()
const up=V([.776508,.630107,0]).normalize()
const mount=(s:number)=>new Matrix4().makeBasis(Z.clone().negate(),up,normal)
  .setPosition(.614643,-1.905302,s===1?3.31555:-3.29214)
const frames:XYZ[][]=[
  [[.558656,-2.157235,3.354502],[.173189,-.737479,-.652787],[-.016615,-.664896,.746751]],
  [[.560069,-2.130192,-3.324025],[.172415,-.751221,.637134],[.004898,-.646159,-.763187]],
]

export function avionics(s:1|-1){
  const area=new Worksite(s===1?'S0 starboard tray':'S0 port tray')
  const face=mount(s),exits:Vector3[]=[]
  const [origin,along,facing]=frames[s===1?0:1]
  const x=V(along).normalize(),y=V(facing).cross(x).normalize()
  const frame=new Matrix4().makeBasis(x,y,x.clone().cross(y)).setPosition(...origin)
  const inverse=frame.clone().invert()
  area.add(515,b=>b.local(face,()=>panel(b,s)))
  area.add(512,b=>b.local(face,()=>{
    for(const [i,[x,size]] of slots.entries()){
      const cable=feeds.indexOf(i)
      const height=cable===-1?.079:.128*size
      const start:XYZ=[s*x,-.006,.0085]
      b.at(start,()=>{
        plug(b,size,height,cable)
        b.tag([0,.0605,-.0019],.027,.01,'J'+(i+1).toString().padStart(2,'0'),'port')
        if(cable!==-1)exits[cable]=b.point([0,0,height]).applyMatrix4(inverse)
      })
    }
  }))
  area.add(515,b=>b.local(frame,()=>tray(b,s)))
  area.add(514,b=>b.local(frame,()=>loom(b,s,exits,normal.clone().transformDirection(inverse))))
  return area
}
