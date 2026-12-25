import {CubicBezierCurve3,Vector3} from 'three'
import {
  V,X,Y,Z,steel,silver,aluminum,brass,champagne,gold,charcoal,tau,type Fixture,
} from './machine'

// The tray cross section is 90 x 115 mm. Four saddle locations follow
// the deployed arms in the JSC geometry. Leave the upper face exposed
// between them, with the two sets of leads alongside the web.
const saddles=[.426,.905,1.328,1.693]
const lanes=[.087,.12,.156,.195]
const radii=[.011,.008,.0155,.0115,.009,.0115,.016,.0115]

function crossbar(b:Fixture,x:number,s:number,side:number){
  const z=side*.132,y=s*.018
  b.panel([x,y,z],[.047,.025,.174],silver,.006,.002,'anodized')
  b.panel([x,-s*.05,side*.218],[.034,.145,.019],0xb9b8ae,.006,.002,'anodized')
  b.panel([x,-s*.045,side*.137],[.038,.011,.165],steel,.005,.002,'metal')
  b.panel([x,-s*.018,side*.067],[.038,.053,.016],aluminum,.003,.001,'metal')
  b.detail(()=>{
    b.panel([x,y,side*.222],[.061,.053,.012],champagne,.006,.0016,'metal')
    b.bolt(x,y,side*.228,.009,V([0,0,side]))
    for(const w of [.09,.175])b.bolt(x,s*.0305,w*side,.0058,V([0,s,0]))
    b.bolt(x,-s*.088,side*.2275,.006,V([0,0,side]))
    b.bolt(x,-s*.088,side*.2085,.006,V([0,0,-side]))
  })
}

function hinge(b:Fixture,s:number){
  b.panel([-.095,-s*.306,0],[.099,.036,.139],0xa1a4a4,.009,.002,'anodized')
  b.at([-.037,-s*.153,0],()=>{
    b.panel([0,0,0],[.042,.348,.051],0x979898,.006,.003,'anodized')
    b.detail(()=>{
      for(const v of [-1,1]){
        b.panel([0,0,v*.025],[.02,.23,.005],steel,.007,.001,'metal')
        for(const y of [-.114,.114])b.bolt(0,y,v*.0275,.0054,V([0,0,v]))
      }
    })
  },[0,0,-s*.37])
  for(const [x,y] of [[.048,.042],[.366,-.079],[2.088,.01]]){
    b.at([x,s*y,0],()=>{
      b.disc([0,0,0],.043,.136,silver,'anodized',20)
      for(const v of [-1,1])b.face([0,0,v*.065],V([0,0,v]),Y,()=>{
        b.turn([0,0,0],[[.013,-.002],[.036,-.002],[.036,.005],[.031,.008],[0,.008]],steel,20)
        b.bolt(0,0,.008,.014)
        b.detail(()=>b.disc([0,0,.009],.019,.0027,champagne,'metal'))
      })
    })
  }
  b.panel([.366,-s*.134,0],[.078,.215,.055],silver,.008,.003,'anodized')
  b.detail(()=>{
    b.panel([.366,-s*.207,0],[.093,.054,.064],steel,.009,.003,'anodized')
    for(const z of [-1,1])b.bolt(.366,-s*.207,.032*z,.008,V([0,0,z]))
  })
}

export function tray(b:Fixture,s:number){
  b.panel([1.061,0,0],[2.122,.088,.106],0x999d9e,.011,.003,'anodized')
  for(const side of [-1,1])b.face([1.061,0,.051*side],V([0,0,side]),Y,()=>{
    b.panel([0,0,.002],[2.115,.078,.01],silver,.007,.002,'anodized')
    b.detail(()=>{
      for(const y of [-.029,.029]){
        b.panel([0,y,.008],[2.09,.009,.006],aluminum,.003,.001,'metal')
        for(let k=0;k<18;k++)b.bolt(-.992+k*.1167,y,.011,.0034)
      }
    })
  })
  b.face([1.061,s*.044,0],V([0,s,0]),Z,()=>{
    b.panel([0,0,.002],[2.08,.111,.006],0xb4b2a6,.009,.002,'anodized')
    b.detail(()=>{
      for(const sign of [-1,1])for(let i=0;i<29;i++)b.bolt(-.994+i*.071,.045*sign,.005,.0033)
      b.tag([0,0,.0054],.117,.038,s>0?'S0 STBD':'S0 PORT','serial')
    })
  })
  // The four short gold extrusions remain part of the station's
  // graspable rail bank. Replace only their supports and foot plates.
  for(const x of [.549,1.413])for(const j of [-1,1]){
    const u=x+.089*j
    b.panel([u,-.049*s,0],[.049,.016,.045],0xbda67b,.006,.002,'metal')
    b.panel([u,-.084*s,0],[.012,.061,.039],gold,.003,.001,'metal')
    b.panel([u,-.113*s,0],[.018,.024,.038],0xd6ab55,.003,.001,'metal')
    b.bolt(u,-.125*s,0,.004,V([0,-s,0]))
    for(const side of [-1,1])b.bolt(u+.016*side,-.057*s,0,.0043,V([0,-s,0]))
  }
  for(const x of saddles)for(const side of [-1,1]){
    if(x===saddles[0]&&side===-1)continue
    crossbar(b,x,s,side)
  }
  hinge(b,s)
}

// Generate each path in the tray frame. The first tangent is normal
// to the connector. At the first restraint the bend is parallel to the
// beam. The starboard and port trays have opposite transverse offsets.
export function harnessPath(s:number,i:number,start:Vector3,axis:Vector3){
  const j=i%4,side=i<4?1:-1,w=side*lanes[j]
  const y=-.019*s
  const end=new Vector3(i<4?.377:.837,y,w)
  const bend=i<4
    ?new Vector3(-.012-.069*j,s*(.046-.046*j),.126+.065*j)
    :new Vector3(.324+.047*j,s*(.183+.062*j),-.136-.062*j)
  const slope=i<4
    ?new Vector3(.113+.028*j,-s*.048,.018-.014*j)
    :new Vector3(.108,-s*.048,.063)
  const a=new CubicBezierCurve3(start,start.clone().addScaledVector(axis,.09+j*.014),bend.clone().sub(slope),bend)
  const b=new CubicBezierCurve3(bend,bend.clone().add(slope),end.clone().addScaledVector(X,-.14),end)
  const points=a.getPoints(18).concat(b.getPoints(17).slice(1))
  // A small amount of slack between the cable clamps. The last pair
  // of saddles leads into the two flanged glands at the lab interface.
  for(let k=side>0?0:1;k<saddles.length;k++){
    const u=saddles[k]
    const next=saddles[k+1]??1.796
    for(let q=0;q<5;q++){
      const t=q/5
      const bow=Math.sin(Math.PI*t)**2
      points.push(new Vector3(u+t*(next-u),y-.006*s*bow,w+side*.004*bow))
    }
  }
  const plug=new Vector3(side>0?2.012:1.924,s*(.015+.013*(j%2)),w)
  const tail=new CubicBezierCurve3(new Vector3(1.796,y,w),new Vector3(1.86,y,w),
    plug.clone().addScaledVector(X,-.042),plug)
  points.push(...tail.getPoints(8))
  return {points,r:radii[i]}
}

function wrap(b:Fixture,s:number,i:number,start:Vector3,normal:Vector3){
  const {points,r}=harnessPath(s,i,start,normal)
  const direction=normal.clone().cross(X).normalize()
  const rows=points.map((p,k)=>{
    const n=points[Math.min(k+1,points.length-1)].clone().sub(points[Math.max(k-1,0)]).normalize()
    direction.addScaledVector(n,-direction.dot(n)).normalize()
    const t=n.clone().cross(direction)
    const count=10
    return Array.from({length:count},(_,j)=>{
      const angle=tau*j/count+.12*Math.sin(.17*k)+.9*i
      const dim=r*(1+.038*Math.sin(k*2.31+j*1.3)+.031*Math.cos(k*.61-j*1.9))
      return p.clone().addScaledVector(direction,dim*Math.cos(angle))
        .addScaledVector(t,dim*Math.sin(angle)).toArray()
    })
  })
  b.loft(rows,(_,j)=>j===0?0xbab6a9:i===2||i===6?0xd8d5ca:0xccc9c0,'soft')
  const last=points.at(-1)!
  b.face(last.toArray(),X,Y,()=>{
    b.turn([0,0,0],[[0,-.026],[r+.001,-.026],[r+.002,-.023],[r+.002,.013],[0,.013]],steel,14)
    b.detail(()=>b.disc([0,0,-.019],r+.0028,.004,brass,'metal',16))
  })
  b.detail(()=>{
    for(const k of [4,17,30]){
      const d=points[k+1].clone().sub(points[k-1]).normalize()
      b.face(points[k].toArray(),d,Y,()=>{
        const rr=r*1.09
        b.turn([0,0,0],[[r*.93,-.004],[rr,-.004],[rr,.004],[r*.93,.004]],
          k===17?0x97856a:0xbcb8ad,12,'braid')
      })
    }
  })
}

export function loom(b:Fixture,s:number,exits:Vector3[],normal:Vector3){
  for(const [i,p] of exits.entries())wrap(b,s,i,p,normal)
  for(const side of [-1,1]){
    const x=side>0?2.027:1.939
    b.face([x,.012*s,.138*side],X.clone().negate(),Y,()=>{
      b.panel([0,0,0],[.168,.084,.024],0xa8a59c,.008,.002,'anodized')
      b.corners([0,0,.012],.138,.071,.005)
    })
    b.panel([x,.061*s,.138*side],[.083,.02,.162],silver,.006,.0015,'metal')
    b.panel([x-.011,.012*s,.135*side],[.006,.062,.154],charcoal,.006,.002,'rubber')
  }
}
