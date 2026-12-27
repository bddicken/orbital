// Kibo arm end effector and the four cameras facing the exposed facility.
import {CatmullRomCurve3} from 'three'
import {blanket,ring} from '../exterior/arm-blanket'
import {Blanket,cloth} from './blanket'
import {Fixture,X,Y,Z,V,seal,steel,aluminum,white,silver,black,gold,brass,tau,type XYZ} from './machine'
import {slab} from './zenith'

const both=[-1,1],origin:XYZ=[0,0,0],seam=0xbdbbae
const nx=V([-1,0,0]),ny=V([0,-1,0]),nz=V([0,0,-1])

// Restraint pins pass between pairs of insulated ears at the stowage
// stations. The ends are exposed, with a smaller drive on one side.
export function restraint(b:Fixture,span:number){
  for(const s of both){
    b.face([0,0,s*span*.5],s===1?Z:nz,Y,()=>{
      slab(b,[[-.088,-.112],[.088,-.112],[.088,-.06],[.057,.028],[.043,.039],
        [-.043,.039],[-.057,.028],[-.088,-.06]],-.013,.026,cloth,{bevel:.005,finish:'paint'})
      b.disc([0,0,.013],.034,.013,seam,'soft',16)
      b.disc([0,0,.02],.023,.005,silver,'metal',12)
      b.detail(()=>b.disc([0,0,.026],.011,.01,s<0?steel:brass,'metal',6))
    })
  }
  b.turn(origin,[[.019,-span/2],[.019,-.034],[.025,-.029],[.025,.029],
    [.019,.034],[.019,span/2]],0x333538,16,'machined')
  b.detail(()=>{
    for(const s of both)b.disc([0,0,s*.035],.022,.009,aluminum,'metal',14)
  })
}

// A loop of service cable keeps each camera free to pan. The binding
// follows the tangent to the bundle, including on the return bend.
function flex(b:Fixture,path:XYZ[],r=.012){
  b.cable(path,r,0xd4d0c4,'braid',23,9)
  const curve=new CatmullRomCurve3(path.map(V))
  b.detail(()=>{
    const n=Math.round(curve.getLength()/.052)
    for(let i=1;i<n;i++){
      const p=curve.getPointAt(i/n),d=curve.getTangentAt(i/n)
      b.rod(p.clone().addScaledVector(d,-.003).toArray(),p.addScaledVector(d,.003).toArray(),
        r*1.12,i%3?0xb8b3a6:0x998764,'braid',8)
    }
  })
}

// The pan and tilt mechanisms share a pivot, but not a coordinate
// system. Carry the drive down one side of the camera, clear of the
// rotating housing, and bridge to the fixed foot underneath.
export function panHead(b:Fixture){
  const wrist=b.element===225,elbow=b.element===221
  const x=wrist?-.122:0,y=wrist?-.283:0,s=elbow?1:-1
  const foot=wrist?-.171:elbow?-.252:-.305
  b.face([0,foot,0],wrist?ny:Y,Z,()=>{
    b.turn(origin,[[.052,-.005],[.056,0],[.056,.017],[.051,.022],[.044,.022],
      [.044,.061],[.05,.061],[.05,.081]],silver,18,'machined')
    b.turn(origin,[[.046,.028],[.046,.041]],seal,18,'rubber')
    b.disc([0,0,.083],.063,.031,white,'soft',16)
  })
  if(wrist){
    b.at([-.043,-.266,-.012],()=>new Blanket({size:[.225,.123,.232],round:.031,step:.054,
      puff:.008,crease:.008,seed:22,warp:p=>{p.z-=Math.max(0,-p.x)*.45}}).draw(b))
    flex(b,[[.041,-.204,.073],[.109,-.243,.105],[.146,-.299,.104],
      [.108,-.353,.055],[.01,-.335,.047]])
  }else{
    b.at([0,-.157,s*.03],()=>new Blanket({size:[.155,.139,.188],round:.023,step:.05,
      puff:.006,crease:.007,seed:b.element,warp:p=>{p.z+=p.y*.68*s}}).draw(b))
    b.at([0,-.064,s*.13],()=>new Blanket({size:[.129,.198,.073],round:.02,
      puff:.005,crease:.004,step:.048,seed:b.element+1}).draw(b))
    if(elbow){
      flex(b,[[-.033,-.193,.049],[-.12,-.278,.123],[-.269,-.239,.185],
        [-.324,-.124,.193],[-.235,-.019,.165],[-.056,0,.135]],.016)
    }else{
      flex(b,[[-.03,-.193,s*.039],[-.101,-.179,s*.111],[-.155,-.097,s*.159],
        [-.134,-.017,s*.179],[-.051,.014,s*.137]],.01)
    }
  }
  b.face([x,y,s*.053],s===1?Z:nz,Y,()=>{
    b.turn(origin,[[.045,-.018],[.047,.035],[.054,.04],[.054,.062],[.051,.064],
      [.052,.113],[.055,.115],[.055,.123],[.051,.127],[0,.127]],silver,20,'anodized')
    b.disc([0,0,.125],.047,.008,white,'paint',20)
    b.disc([0,0,.13],.01,.009,steel,'metal',8)
    b.detail(()=>{
      for(let j=0;j<6;j++)b.stud(ring(tau*j/6,.038,.129),.003,.003,steel)
    })
  })
}

function objective(b:Fixture){
  b.turn(origin,[[.05,-.018],[.052,-.013],[.052,.005],[.05,.008],[.041,.008],
    [.04,.006],[.04,-.007]],0x858a89,32,'machined')
  b.turn(origin,[[.044,.006],[.044,.015],[.042,.016],[.038,.016],
    [.035,.011],[.035,.006],[.031,.004],[.031,-.009],[.027,-.012]],black,32,'rubber')
  // The front element is slightly convex. The surrounding black baffles
  // also occlude the reflection at a grazing angle.
  b.turn(origin,[[.032,-.003],[.027,.0002],[.019,.002],[.011,.003],[0,.0035]],
    0x172c39,32,'window')
  b.detail(()=>{
    for(let i=0;i<8;i++)b.stud(ring((i+.5)*tau/8,.047,.008),.0024,.002,aluminum)
    b.turn(origin,[[.032,.002],[.032,.0044],[.031,.005],[.03,.0048]],0x725a38,24,'anodized')
  })
}

// The light head has two staggered reflector cups. Keep the lamps unlit
// in the parked pose, including the black apertures and glass faces.
function illuminator(b:Fixture){
  b.panel([0,0,-.087],[.101,.122,.172],0x666a6a,.007,.0018,'anodized')
  b.panel([0,0,-.001],[.096,.117,.008],0x272829,.006,.0016,'metal')
  b.corners([0,0,.003],.080,.1,.0038)
  for(const s of both)b.at([s*.019,s*.024,.003],()=>{
    b.turn(origin,[[.024,-.001],[.024,.007],[.022,.009],[.0195,.008],[.017,.001]],
      0xac9c72,20,'machined')
    b.turn(origin,[[.018,.004],[.013,.001],[.009,.0004],[0,.001]],0x535e60,20,'window')
    b.detail(()=>b.disc([0,0,.002],.006,.003,0xc3b591,'window',12))
  })
  for(const s of both)b.face([s*.05,0,-.09],s>0?X:nx,Y,()=>{
    b.panel(origin,[.157,.108,.005],0x484e54,.004,.001,'metal')
    b.detail(()=>{
      for(const x of [-.069,.069]){
        b.box([x,0,.003],[.004,.107,.003],brass,'metal')
        for(const y of [-.046,0,.046])b.stud([x,y,.0045],.0024,.0024,aluminum)
      }
    })
  })
}

export function cameraHead(b:Fixture){
  const wrist=b.element===227,elbow=b.element===222
  const z=wrist?.302:.179,y=wrist?-.006:elbow?-.021:-.016
  // Transform the measured optical direction -X to the fixture's +Z.
  b.face([0,y,0],nx,Y,()=>{
    const h=wrist?.138:.158,len=wrist?.155:.23
    b.at([0,0,z-len/2-.004],()=>new Blanket({size:[.179,h,len],round:.017,step:.046,
      puff:.005,crease:.007,seed:b.element}).draw(b))
    b.panel([0,0,z-.005],[.17,h-.007,.012],wrist?0xb4b9b7:white,.015,.002,'paint')
    b.corners([0,0,z+.001],.138,h-.038,.004)
    b.at([0,0,z],()=>objective(b))
    const tail=z-len
    b.at([0,0,tail-.075],()=>new Blanket({size:[.136,.148,.188],round:.019,
      step:.046,seed:34,puff:.005,crease:.007}).draw(b))
    b.panel([0,0,tail-.009],[.176,h-.005,.015],silver,.012,.002,'anodized')
    if(elbow)return
    const lightZ=wrist?.315:.187,top=-h*.5-.018
    const span=lightZ-.086
    b.panel([0,top,span],[.166,.006,.173],silver,.005,.001,'metal')
    for(const s of both){
      b.box([s*.066,top+.012,span],[.014,.02,.141],aluminum,'metal')
      b.detail(()=>{
        for(const k of both)b.rod([s*.066,top-.006,span+k*.061],[s*.066,top,span+k*.061],.005,steel,'metal',6)
      })
    }
    b.at([0,top-.064,lightZ],()=>illuminator(b))
    if(wrist){
      b.panel([.103,0,.231],[.038,.124,.085],brass,.009,.002,'anodized')
      b.face([.122,0,.19],X,Y,()=>{
        b.panel(origin,[.144,.11,.011],silver,.007,.002,'metal')
        b.corners([0,0,.0055],.121,.089,.004)
      })
      flex(b,[[.026,-.051,.072],[.032,-.119,.053],[.044,-.163,.094],[.027,-.163,.157]],.008)
    }
  })
}

// The narrow end of the capture funnel and its back wall are 135 mm
// in radius and 464 mm deep on the source. Run the three snares in
// separate planes so the wires clear one another where they cross.
function snare(b:Fixture){
  b.turn(origin,[[.176,-.081],[.177,-.063],[.177,-.014],[.17,-.009],
    [.17,-.003],[.165,0],[.156,0],[.151,-.004],[.135,-.043],[.135,-.098]],
    0xb7b3a4,48,'machined')
  b.turn(origin,[[.138,-.099],[.142,-.088],[.136,-.082],[.132,-.088],
    [.132,-.095],[.136,-.103],[.136,-.18],[.132,-.185],
    [.132,-.196],[.135,-.201],[.135,-.464],[0,-.464]],0x685443,40,'anodized')
  b.disc([0,0,-.46],.047,.016,steel)
  b.disc([0,0,-.45],.019,.007,seal)
  for(let j=0;j<3;j++)b.at(origin,()=>{
    const z=-.228-j*.006
    b.rod([-.119,.067,z],[.119,.067,z],.0026,aluminum,'metal',8)
    for(const s of both){
      b.panel([s*.11,.068,z],[.019,.021,.038],brass,.004,.0012,'metal')
      b.panel([s*.026,.132,-.119],[.018,.017,.044],steel,.003,.001,'metal')
    }
    b.box([0,.091,-.461],[.026,.092,.015],0x806e53,'metal')
  },[0,0,j*tau/3])
  b.turn(origin,[[.178,-.079],[.179,-.075],[.179,-.017],[.176,-.014]],seal,48,'rubber')
  b.detail(()=>{
    for(let i=0;i<60;i++)b.at(origin,()=>{
      b.box([0,.179,-.046],[.0023,.002,.055],0x98958b,'anodized')
      b.box([0,.176,-.012],[.014,.009,.012],i%2?aluminum:0xa3a49d,'metal')
      if(i%3===0)b.stud([0,.161,0],.0028,.002,steel)
    },[0,0,tau*i/60])
  })
}

function endCover(b:Fixture){
  // Reflective radiator segments wrap around the motor underneath a
  // loose outer cover. Its two sides have separate rectangular returns.
  const seed=12
  blanket(b,[[-.539,.104,.29],[-.536,.153,.53],[-.525,.175,.68],[-.495,.177,.92],
    [-.466,.175,.86],[-.415,.177,1],[-.386,.176,1.1],[-.341,.177,1.15],
    [-.287,.176,.95],[-.237,.177,.9],[-.183,.177,.99],[-.123,.177,1],
    [-.089,.178,.7],[-.075,.177,.22],[-.072,.166,.25]],0xd4c9ac,seed,36)
  for(const s of both){
    const point=(a:number,z:number,r:number)=>ring((s<0?Math.PI:0)+a,r,z)
    const profile=[[-.487,.17],[-.477,.184],[-.47,.184],[-.391,.184],
      [-.308,.184],[-.231,.184],[-.223,.184],[-.213,.168]]
    b.lining(profile.map(([z,r])=>Array.from({length:17},(_,i)=>point((i-8)*.06525,z,r))),
      0xcaced0,'machined',{open:true})
    for(const a of [-.522,.522]){
      b.rod(point(a,-.482,.181),point(a,-.217,.181),.0055,0xb7ad94,'anodized',8)
    }
  }
  b.at([0,-.226,-.295],()=>new Blanket({size:[.141,.142,.453],round:.016,step:.047,
    puff:.006,crease:.009,seed:1,seams:[[],[],[-.144,.115]]}).draw(b))
  b.panel([0,-.206,-.044],[.142,.102,.057],steel,.007,.002,'anodized')
  b.panel([0,-.206,-.011],[.141,.101,.017],white,.007,.001)
  b.corners([0,-.206,-.0025],.118,.077,.005)
  b.at([.108,.153,-.327],()=>new Blanket({size:[.119,.11,.365],round:.014,step:.046,
    seed:63,puff:.004,crease:.006,warp:p=>{
      // Tailor the inside corner to the barrel. A square box extends
      // through the inner wall of the capture funnel by about 20 mm.
      const x=.108+p.x,y=.153+p.y,t=.85*Math.max(0,.149/Math.hypot(x,y)-1)
      p.x+=x*t
      p.y+=y*t
    }}).draw(b))
  // Black shaft with its exposed gold ends. This is a tool handle, much
  // narrower than the station rail profile.
  b.rod([-.12,.208,-.479],[-.12,.208,-.045],.011,gold,'anodized',14)
  b.rod([-.12,.208,-.34],[-.12,.208,-.064],.0115,black,'rubber',14)
  for(const z of [-.484,-.043]){
    b.rod([-.084,.139,z],[-.12,.208,z],.017,brass,'anodized',8)
    b.panel([-.12,.208,z],[.039,.041,.05],gold,.004,.002,'anodized')
    b.bolt(-.12,.2285,z,.006,Y)
  }
}

export function tool(b:Fixture){
  const shaft=Array.from({length:17},(_,i)=>[-1.382+i*.047,.1,.7])
  blanket(b,[[-1.411,.093,.44],...shaft,[-.601,.096,.4]],cloth,3,24)
  blanket(b,[[-.657,.094,.33],[-.654,.116,.43],[-.641,.12,.67],
    [-.583,.119,.84],[-.537,.119,.37],[-.524,.106,.25]],white,8,24)
  for(const z of [-1.078,-.798])b.at([0,-.165,z],()=>restraint(b,.20),[0,0,Math.PI])
  b.at([0,.12,-.872],()=>new Blanket({size:[.266,.126,.237],round:.02,step:.052,
    puff:.005,crease:.009,seed:8}).draw(b))
  b.panel([-.132,.094,-.872],[.016,.065,.16],aluminum,.005,.0015,'metal')
  flex(b,[[.029,.071,-1.315],[.078,.194,-1.288],[.115,.301,-1.182],
    [.109,.296,-1.037],[.076,.229,-.976],[.047,.161,-.955]],.014)
  endCover(b)
  snare(b)
}
