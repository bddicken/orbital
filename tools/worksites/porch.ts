// Experiments on Kibo's exposed facility. The JSC assembly has one closed
// box for each. PIA22509 shows how these payloads are built: a drilled
// aluminium base, a white cover laced over the frame and the six-sided half
// of the attachment on the end. Sizes and interface centres are the source's.
import {Matrix4,Vector3} from 'three'
import {
  Worksite,V,X,Y,Z,tau,white,aluminum,silver,steel,seal,charcoal,black,gold,
  type Fixture,type XYZ,
} from './machine'
import {Blanket,fitted,harness,strap,type Cut} from './blanket'
import {slab,chamfer} from './zenith'

const both=[-1,1],coat=0xd9d8d1

// X runs out from the porch, Z is zenith and the origin is on the axis of
// the attachment, at the inboard face of the equipment.
function berth(b:Fixture,at:XYZ,out:Vector3,draw:()=>void){
  b.local(new Matrix4().makeBasis(out,Y.clone().cross(out),Y).setPosition(...at),draw)
}

// Payload half of the attachment. The mated half on the porch hides the
// face, leaving the hexagonal casting, its arms and the connector backs.
function attachment(b:Fixture,length=.124){
  b.face([0,0,0],V([-1,0,0]),Z,()=>{
    const hex=(r:number,turn=0)=>Array.from({length:6},(_,i):[number,number]=>[r*Math.cos(tau*i/6+turn),r*Math.sin(tau*i/6+turn)])
    slab(b,hex(.352),-.012,.03,coat,{bevel:.003,finish:'paint'})
    slab(b,hex(.318),.018,.022,aluminum,{bevel:.002})
    b.turn([0,0,0],[[.252,.036],[.252,length-.03],[.268,length-.024],[.268,length-.004],[.262,length],[.2,length],[.196,length-.004],[.196,.02],[0,.02]],silver,20,'machined')
    for(let i=0;i<6;i++)b.at([0,0,0],()=>{
      b.panel([.285,0,.058],[.062,.052,.05],0x9ba0a2,.006,.002,'anodized')
      b.disc([.292,0,.093],.021,.024,seal,'rubber',14)
      b.detail(()=>{
        b.bolt(.275,.017,.083,.0048);b.bolt(.275,-.017,.083,.0048)
        b.disc([.292,0,.106],.012,.003,charcoal,'rubber',12)
      })
      b.at([.3,0,0],()=>b.bolt(-.004,.09,.018,.0062))
      b.at([.3,0,0],()=>b.bolt(-.004,-.09,.018,.0062))
    },[0,0,tau*(i+.5)/6])
    // Two shielded connector backs and their looms.
    for(const s of both){
      b.panel([s*.158,-.262,.052],[.11,.058,.052],0x8d9294,.006,.0016,'anodized')
      b.detail(()=>{
        for(const k of both)b.rod([s*.158+k*.026,-.29,.052],[s*.158+k*.026,-.318,.052],.0125,0x6f7579,'metal',12)
      })
      for(const k of both)b.tube([[s*.158+k*.026,-.312,.052],[s*.158+k*.026,-.336,.052],[s*.158+k*.026,-.35,.018],[s*.158+k*.026,-.35,-.02]],.0085,0xcfcabd,.02,'soft',8)
    }
  })
}

// Drilled side rails, end plates and a pocketed deck below the cover.
// Solid bays carry the instruments that look down through the base.
function base(b:Fixture,length:number,width:number,bottom:number,solid=(_x:number)=>false,height=.071){
  const top=bottom+height,y=width*.5-.014,x1=length-.012
  const count=Math.round(length/.3),pitch=(x1-.012)/count,pockets:[number,number][][]=[]
  for(let i=0;i<count;i++){
    const x=.012+i*pitch
    if(!solid(x+pitch/2))for(const s of both)
      pockets.push(chamfer(x+.022,x+pitch-.022,s>0?.02:-y+.034,s>0?y-.034:-.02,.03).reverse())
  }
  slab(b,chamfer(.012,x1,-y,y,.03),bottom,.013,0xbcbfbe,{holes:pockets,bevel:.002})
  slab(b,chamfer(.02,x1-.008,-y+.008,y-.008,.03),bottom+.0128,.006,0x9da2a4,{bevel:.0012})
  b.face([0,0,bottom],V([0,0,-1]),X,()=>b.detail(()=>{
    for(let i=0;i<=count;i++){
      const x=Math.min(x1-.02,Math.max(.032,.012+i*pitch))
      for(const v of [-y+.016,0,y-.016])if(v||!solid(x))b.bolt(v,x,0,.0048)
    }
  }))
  for(const s of both){
    b.face([0,s*y,top],V([0,s,0]),Z,()=>{
      // Local X runs against the payload on one side and along it on the other.
      const outline:[number,number][]=[[0,-height],[length,-height],[length,0],[0,0]].map(([u,v])=>[-s*u,v])
      const holes:[number,number,number][]=[],n=Math.round(length/.21)
      for(let i=0;i<n;i++)holes.push([-s*length*(i+.5)/n,-height*.52,.021])
      slab(b,s<0?outline:outline.slice().reverse(),0,.009,aluminum,{holes,bevel:.001,curve:7})
      b.detail(()=>{for(let i=0;i<=n;i++)for(const v of [.2,.82])
        b.bolt(-s*Math.min(length-.02,Math.max(.02,length*i/n)),-height*v,.009,.0048)})
    })
  }
  for(const x of [.006,length-.006])b.face([x,0,bottom+height*.5],V([x<.1?-1:1,0,0]),Z,()=>{
    b.panel([0,0,0],[width-.03,height,.012],aluminum,.006,.0014,'metal')
    b.detail(()=>{for(let i=0;i<6;i++)b.bolt((width-.11)*(i/5-.5),height*.28,.006,.0048)})
  })
}

// Bracket for the carrier in the cargo ship's trunk: a boss, two gussets
// and a bored shoe.
function foot(b:Fixture,at:XYZ,side:number,drop=.2){
  b.at(at,()=>{
    b.panel([0,0,-.009],[.15,.13,.018],0x77797a,.012,.002,'anodized')
    for(const [x,y] of [[-.055,-.045],[.055,-.045],[-.055,.045],[.055,.045]])b.bolt(x,y,-.018,.0068,V([0,0,-1]))
    for(const s of both)b.face([s*.034,0,-.018],V([s,0,0]),V([0,0,-1]),()=>
      slab(b,[[-.05,0],[.05,0],[.036,drop-.02],[-.036,drop-.02]],-.005,.01,0x606366,{bevel:.0015,curve:8,holes:[[0,drop*.45,.02]]}))
    b.panel([0,0,-drop+.012],[.112,.104,.032],0x54575a,.014,.003,'anodized')
    b.turn([0,0,-drop-.004],[[0,-.03],[.018,-.03],[.026,-.022],[.03,-.004],[.03,0]],silver,20,'machined')
    b.rod([-.05,side*.03,-drop*.5],[.05,side*.03,-drop*.5],.009,steel,'metal',10)
  })
}

// A machined frame around something recessed into the cover.
function bezel(b:Fixture,w:number,h:number,depth:number,rim=.03,inside:number=black){
  const outer=chamfer(-w/2-rim,w/2+rim,-h/2-rim,h/2+rim,.02)
  slab(b,outer,-.004,.012,aluminum,{holes:[chamfer(-w/2,w/2,-h/2,h/2,.012).reverse()],bevel:.0015})
  for(const s of both){
    b.quad([s*w/2,-s*h/2,0],[s*w/2,s*h/2,0],[s*w/2,s*h/2,-depth],[s*w/2,-s*h/2,-depth],inside,'paint')
    b.quad([s*w/2,s*h/2,0],[-s*w/2,s*h/2,0],[-s*w/2,s*h/2,-depth],[s*w/2,s*h/2,-depth],inside,'paint')
  }
  b.panel([0,0,-depth-.003],[w+.01,h+.01,.006],inside,.004,.001,'paint')
  b.detail(()=>{
    const n=Math.max(1,Math.round(w/.13)),m=Math.max(1,Math.round(h/.13))
    for(const s of both){
      for(let i=0;i<=n;i++)b.bolt(w*(i/n-.5),s*(h/2+rim*.52),.008,.0042)
      for(let i=1;i<m;i++)b.bolt(s*(w/2+rim*.52),h*(i/m-.5),.008,.0042)
    }
  })
}

// Painted radiator bonded to heat pipes under the skin.
function cooler(b:Fixture,w:number,h:number){
  b.panel([0,0,-.003],[w,h,.038],coat,.012,.0018,'paint')
  b.detail(()=>{
    const n=Math.max(2,Math.round(w/.11)),m=Math.max(2,Math.round(h/.11))
    for(let i=0;i<=n;i++)for(const s of both)b.stud([(w-.036)*(i/n-.5),s*(h/2-.018),.0166],.0052,.0018,silver)
    for(let j=1;j<m;j++)for(const s of both)b.stud([s*(w/2-.018),(h-.036)*(j/m-.5),.0166],.0052,.0018,silver)
  })
}

// Conical shade of a star camera on a bolted foot.
function tracker(b:Fixture,length=.17,r=.058){
  b.panel([0,0,.008],[r*2.5,r*2.5,.016],0x9da2a4,.012,.002,'anodized')
  b.corners([0,0,.016],r*2.05,r*2.05,.0052)
  b.turn([0,0,.016],[[r*.72,0],[r*.72,.03],[r*.6,.034],[r*.6,.05],[r,length],[r-.003,length+.001],[r*.56,.054],[r*.5,.052],[0,.052]],charcoal,28,'paint')
  b.detail(()=>{
    b.turn([0,0,.016],[[r+.0005,length-.006],[r+.004,length-.004],[r+.004,length+.003],[r-.001,length+.003]],aluminum,28)
    b.disc([0,0,.07],r*.5,.002,0x10202c,'machined',20)
  })
}

// Camera target used to line up the arm: a white cross on a black plate.
function sight(b:Fixture,size=.13){
  b.panel([0,0,-.008],[size,size,.028],black,.006,.001,'paint')
  b.detail(()=>{
    b.box([0,0,.0066],[size*.76,size*.15,.0012],white,'paint')
    b.box([0,0,.0066],[size*.15,size*.76,.0012],white,'paint')
    b.corners([0,0,.006],size*.82,size*.82,.0036)
  })
}

interface Shell {length:number;width:number;top:number;bottom:number;cut?:Partial<Cut>}
// The cover over the box, with its seams about 40 cm apart.
function shell({length,width,top,bottom,cut}:Shell){
  const size:XYZ=[length,width,top-bottom-.074]
  const split=(l:number,n:number)=>Array.from({length:n-1},(_,i)=>l*((i+1)/n-.5))
  const seams=[split(length,Math.round(length/.42)),split(width,2),split(size[2],size[2]>.9?3:2)]
  return {body:new Blanket({size,seams,round:.024,step:.096,...cut}),center:[length*.5,0,top-size[2]*.5] as XYZ}
}

function calet(site:Worksite){
  site.add(175,b=>berth(b,[13.023,-6.895,-18.616],V([0,0,-1]),()=>{
    const length=1.902,width=.852,top=.35,bottom=-.706,low=.668
    const height=top-bottom-.074,floor=-height/2
    const {body,center}=shell({length,width,top,bottom,cut:{seed:3.7,warp:p=>{
      // The outer half is lower, where the calorimeter looks at the zenith.
      const t=Math.min(1,Math.max(0,(p.x+.13)/.24)),k=1-(1-low)*t*t*(3-2*t)
      p.z=floor+(p.z-floor)*k
    }}})
    attachment(b)
    base(b,length,width,bottom)
    b.at(center,()=>{
      body.draw(b)
      const plate=(u:number)=>u<-.12&&u>-.72
      body.finish(b,2,1,{skip:u=>plate(u)||u>.12})
      for(const s of both)body.finish(b,1,s,{skip:(u,v)=>s>0&&v>-.62&&v<-.2&&u<.28&&u>-.2})
      body.finish(b,0,1)
      body.finish(b,0,-1,{skip:()=>true})
      // Aperture lid over the imaging calorimeter.
      const z=floor+height*low
      b.at([.53,0,z],()=>{
        slab(b,chamfer(-.36,.36,-.36,.36,.05),-.014,.03,coat,{bevel:.003,finish:'paint',broad:true})
        slab(b,chamfer(-.31,.31,-.31,.31,.035),.0155,.005,0xb9b7ab,{bevel:.0014,finish:'metal',broad:true})
        b.detail(()=>{
          for(const s of both)for(let i=-3;i<=3;i++){b.bolt(i*.104,s*.335,.016,.0062);if(Math.abs(i)<3)b.bolt(s*.335,i*.104,.016,.0062)}
          for(const s of both)b.box([s*.103,0,.0212],[.018,.6,.0016],0xcfccc0,'soft')
          b.box([0,0,.0214],[.6,.018,.0016],0xcfccc0,'soft')
        })
      })
      // Gamma-ray burst monitors at the step, with metal housings.
      for(const s of both)b.at([.03,s*.235,z+.035],()=>{
        b.panel([0,0,-.02],[.21,.19,.05],0xa9adac,.014,.002,'anodized')
        b.turn([0,0,.005],[[.078,0],[.078,.062],[.084,.066],[.084,.09],[.079,.095],[.068,.095],[.066,.089],[0,.089]],silver,30,'machined')
        b.detail(()=>{
          b.disc([0,0,.0955],.066,.003,0x23282c,'paint',28)
          b.corners([0,0,.005],.182,.162,.005)
        })
      })
      b.local(new Matrix4().makeRotationY(-.42).setPosition(-.86,.33,height/2-.012),()=>b.at([0,0,0],()=>tracker(b,.15,.05)))
      // Radiator on the port face, a loom and a bond on the other side.
      body.seat(b,1,1,.03,-.41,()=>cooler(b,.38,.44))
      const wall=(x:number,z:number)=>body.at(1,-1,z,x,.011).p.toArray()
      harness(b,[wall(-.88,.22),wall(-.5,.22),wall(-.18,.1),wall(.42,.1),wall(.42,-.4)],V([0,-1,0]))
      body.seat(b,1,-1,-.12,-.62,()=>{
        b.panel([0,0,-.007],[.16,.1,.03],aluminum,.006,.0012,'metal')
        b.detail(()=>b.corners([0,0,.008],.138,.078,.0036))
        b.tag([0,0,.0085],.13,.04,'CALET','stencil')
      })
      strap(b,[wall(.8,-.4),[.84,-width/2-.02,-.5],[.86,-width/2-.002,-.545]])
      body.seat(b,0,1,-.2,.12,()=>sight(b,.15))
    })
  }))
}

function ecostress(site:Worksite){
  site.add(184,b=>berth(b,[10.909,-6.895,-18.617],V([0,0,-1]),()=>{
    const length=1.823,width=.802,top=.348,bottom=-.378
    const {body,center}=shell({length,width,top,bottom,cut:{seed:9.1}})
    attachment(b)
    base(b,length,width,bottom,x=>x>.62&&x<1.68)
    b.at(center,()=>{
      body.draw(b)
      body.finish(b,2,1,{skip:u=>u<-.1&&u>-.6})
      for(const s of both)body.finish(b,1,s,{skip:(_u,v)=>s<0&&v>.02&&v<.6})
      body.finish(b,0,1)
      const wall=(s:number,x:number,z:number)=>body.at(1,s,z,x,.011).p.toArray()
      body.seat(b,1,-1,.02,.31,()=>cooler(b,.5,.42))
      harness(b,[wall(1,-.84,.2),wall(1,-.3,.2),wall(1,-.05,-.14),wall(1,.7,-.14)],Y)
      body.seat(b,1,1,.16,.45,()=>{
        b.panel([0,0,-.007],[.2,.1,.03],aluminum,.006,.0012,'metal')
        b.detail(()=>b.corners([0,0,.008],.178,.078,.0036))
        b.tag([0,0,.0085],.17,.04,'ECOSTRESS','stencil')
      })
      strap(b,[wall(1,.8,-.2),[.84,width/2+.02,-.3],[.86,width/2+.002,-.36]])
      body.seat(b,0,1,.19,.12,()=>sight(b,.14))
    })
    // The radiometer looks down through an oval port in the base.
    b.face([1.15,0,bottom],V([0,0,-1]),X,()=>{
      const oval=(w:number,h:number,n=20)=>Array.from({length:2*n+2},(_,i):[number,number]=>{
        const up=i<=n,a=Math.PI*(up?i:i-1)/n
        return [w/2*Math.cos(a),(up?1:-1)*(h/2-w/2)+w/2*Math.sin(a)]
      })
      slab(b,oval(.33,.76),-.001,.014,aluminum,{holes:[oval(.245,.675).reverse()],bevel:.002})
      slab(b,oval(.25,.68),-.0005,.004,black,{bevel:.001,finish:'paint'})
      b.disc([0,.12,.0045],.1,.004,0x1c2630,'machined',36)
      b.turn([0,.12,0],[[.1,.003],[.1,.0095],[.107,.0105],[.112,.0095],[.112,.003]],steel,36)
      b.detail(()=>{for(const [x,y] of oval(.29,.72,7))b.bolt(x,y,.013,.0046)})
    })
    for(const x of [.13,1.68])for(const s of both)foot(b,[x,s*.3,bottom],s)
  }))
}

function maxi(site:Worksite){
  site.add(192,b=>berth(b,[14.069,-6.895,-14.289],X.clone(),()=>{
    const length=1.856,width=.812,top=.392,bottom=-.436
    const view={axis:0,sign:1,u:[-.29,.29] as [number,number],v:[-.17,.23] as [number,number]}
    const {body,center}=shell({length,width,top,bottom,cut:{seed:14.3,open:[view]}})
    attachment(b)
    base(b,length,width,bottom,x=>x>1.55||x<.31)
    // Slit cameras scan the sky through one long window ahead and one above.
    const collimator=(w:number,h:number)=>{
      bezel(b,w,h,.15,.034)
      b.at([0,0,-.012],()=>{
        for(const s of both){
          b.panel([s*w*.25,0,-.05],[w*.46,h*.9,.012],0x3a3d40,.006,.001,'anodized')
          const n=11
          for(let i=0;i<n;i++)b.box([s*w*.25,h*.8*(i/(n-1)-.5),-.026],[w*.43,.0032,.05],i%5?0x6b6f70:gold,'anodized')
        }
        b.panel([0,0,-.03],[.022,h,.07],aluminum,.003,.001,'metal')
      })
    }
    b.at(center,()=>{
      body.draw(b)
      body.finish(b,2,1,{skip:u=>u<-.02&&u>-.62||u>.3})
      for(const s of both)body.finish(b,1,s,{skip:(_u,v)=>s>0&&v>-.7&&v<-.02})
      body.finish(b,0,1,{skip:(u,v)=>Math.abs(u)<.33&&v>-.21&&v<.27})
      b.face([length/2+.002,0,.03],X,Z,()=>collimator(.58,.4))
      b.at([.6,0,(top-bottom-.074)/2-.002],()=>{
        // The upper camera stands proud of the cover in its own housing.
        slab(b,chamfer(-.245,.245,-.33,.33,.03),0,.052,coat,{bevel:.003,finish:'paint',broad:true})
        b.at([0,0,.0535],()=>{
          slab(b,chamfer(-.21,.21,-.29,.29,.02),-.004,.011,aluminum,{holes:[chamfer(-.17,.17,-.25,.25,.012).reverse()],bevel:.0015})
          b.panel([0,0,.0005],[.342,.502,.005],black,.004,.0008,'paint')
          for(let i=0;i<9;i++)b.box([0,.44*(i/8-.5),.0045],[.33,.004,.006],i%4?0x74777a:gold,'anodized')
          b.detail(()=>{for(const s of both)for(let i=-2;i<=2;i++){b.bolt(i*.09,s*.27,.007,.0044);b.bolt(s*.19,i*.108,.007,.0044)}})
        })
      })
      body.seat(b,1,1,-.02,-.36,()=>cooler(b,.62,.52))
      const wall=(s:number,x:number,z:number)=>body.at(1,s,z,x,.011).p.toArray()
      harness(b,[wall(-1,-.86,.24),wall(-1,-.34,.24),wall(-1,-.34,-.12),wall(-1,.62,-.12),wall(-1,.62,.22)],V([0,-1,0]))
      body.seat(b,1,1,.2,.34,()=>{
        b.panel([0,0,-.007],[.15,.1,.03],aluminum,.006,.0012,'metal')
        b.detail(()=>b.corners([0,0,.008],.128,.078,.0036))
        b.tag([0,0,.0085],.12,.04,'MAXI','stencil')
      })
      b.at([-.78,-.28,(top-bottom-.074)/2-.006],()=>b.at([0,0,0],()=>tracker(b,.16,.052),[.35,0,0]))
      strap(b,[wall(-1,.8,-.24),[.85,-width/2-.02,-.36],[.88,-width/2-.002,-.42]])
    })
    for(const x of [.16,1.7])for(const s of both)foot(b,[x,s*.3,bottom],s,.13)
  }))
}

function oco(site:Worksite){
  site.add(194,b=>berth(b,[13.864,-6.895,-15.369],X.clone(),()=>{
    const length=1.912,width=.838,top=.342,bottom=-.418
    const {body,center}=shell({length,width,top,bottom,cut:{seed:21.7,warp:p=>{
      // The corner over the spectrometer slopes towards the outboard end.
      const t=Math.max(0,(p.x-.52)/.44)
      if(p.z>0)p.z-=.11*t*p.z/.34
    }}})
    attachment(b)
    base(b,length,width,bottom,x=>x>.58&&x<1.18)
    b.at(center,()=>{
      body.draw(b)
      body.finish(b,2,1,{skip:u=>u<-.02&&u>-.67})
      for(const s of both)body.finish(b,1,s,{skip:(_u,v)=>s<0&&v>-.1&&v<.7})
      body.finish(b,0,1,{skip:(u,v)=>Math.abs(u)<.29&&v>-.17&&v<.17})
      const wall=(s:number,x:number,z:number)=>body.at(1,s,z,x,.011).p.toArray()
      body.seat(b,1,-1,.0,.3,()=>cooler(b,.46,.6))
      harness(b,[wall(1,-.86,.2),wall(1,-.2,.2),wall(1,.05,-.16),wall(1,.8,-.16)],Y)
      const {p,normal}=body.at(0,1,0,0,.002,true)
      b.face(p.toArray(),normal,Z,()=>{
        // Access cover for the cryocooler.
        slab(b,chamfer(-.25,.25,-.13,.13,.03),-.004,.016,coat,{bevel:.002,finish:'paint'})
        b.detail(()=>{for(const s of both)for(let i=-2;i<=2;i++)b.bolt(i*.112,s*.108,.012,.0052)})
        b.tag([0,0,.0125],.18,.042,'OCO-3','stencil')
        for(const s of both)b.tube([[s*.17,-.03,.012],[s*.17,-.03,.05],[s*.17,.03,.05],[s*.17,.03,.012]],.0055,silver,.018,'metal',8)
      })
      b.at([.24,-.25,(top-bottom-.074)/2-.008],()=>b.at([0,0,0],()=>tracker(b,.13,.06),[.3,.12,0]))
      strap(b,[wall(1,.84,-.24),[.88,width/2+.02,-.32],[.9,width/2+.002,-.38]])
    })
    // Turntable under the two-axis mirror head.
    b.face([.875,.0,bottom],V([0,0,-1]),X,()=>{
      slab(b,chamfer(-.27,.27,-.24,.24,.05),0,.012,0xa4a8a9,{bevel:.002})
      b.detail(()=>{for(const s of both)for(let i=-2;i<=2;i++){b.bolt(i*.118,s*.215,.012,.0056);b.bolt(s*.245,i*.082,.012,.0056)}})
    })
  }))
}

function gedi(site:Worksite){
  site.add(189,b=>berth(b,[10.011,-6.895,-16.46],V([-1,0,0]),()=>{
    const length=1.83,width=.836,top=.348,bottom=-.696
    const {body,center}=shell({length,width,top,bottom,cut:{seed:5.2}})
    attachment(b)
    base(b,length,width,bottom,x=>x>.68&&x<1.56)
    b.at(center,()=>{
      body.draw(b)
      body.finish(b,2,1,{skip:u=>u<.6&&u>-.62})
      for(const s of both)body.finish(b,1,s,{skip:(u,v)=>s>0&&v>-.52&&v<.52&&u>-.28&&u<.3})
      body.finish(b,0,1)
      const wall=(s:number,x:number,z:number)=>body.at(1,s,z,x,.011).p.toArray()
      // Laser radiators along the port face.
      body.seat(b,1,1,.01,-.26,()=>cooler(b,.48,.48))
      body.seat(b,1,1,.01,.26,()=>cooler(b,.48,.48))
      harness(b,[wall(-1,-.84,.3),wall(-1,-.42,.3),wall(-1,-.2,-.1),wall(-1,.6,-.1),wall(-1,.6,-.42)],V([0,-1,0]))
      body.seat(b,0,1,-.2,.2,()=>sight(b,.15))
      body.seat(b,0,1,.12,.2,()=>{
        b.panel([0,0,-.007],[.15,.1,.03],aluminum,.006,.0012,'metal')
        b.detail(()=>b.corners([0,0,.008],.128,.078,.0036))
        b.tag([0,0,.0085],.12,.04,'GEDI','stencil')
      })
      strap(b,[wall(-1,.78,-.38),[.83,-width/2-.02,-.5],[.85,-width/2-.002,-.545]])
    })
    // An 80 cm telescope looks at the nadir, behind a blackened baffle.
    b.face([1.12,0,bottom],V([0,0,-1]),X,()=>{
      b.turn([0,0,0],[[.392,-.004],[.392,.03],[.386,.036],[.374,.036],[.37,.03],[.366,.0022],[.33,.0018],[.09,.0036],[.085,.006]],0x3b3e42,48,'anodized')
      b.disc([0,0,.0026],.362,.002,0x202a33,'machined',40)
      for(let i=0;i<3;i++)b.at([0,0,.018],()=>b.box([.225,0,0],[.29,.012,.02],charcoal,'paint'),[0,0,tau*(i+.25)/3])
      b.turn([0,0,0],[[.082,.004],[.082,.05],[.076,.056],[0,.056]],charcoal,32,'paint')
      b.detail(()=>{for(let i=0;i<24;i++){const a=tau*i/24;b.stud([.38*Math.cos(a),.38*Math.sin(a),.0368],.0052,.003,silver)}})
    })
  }))
}

// The Space Test Program pallet slopes away at its outer end. Its sensors,
// brackets and attachment are separate in the source and stay as they are.
function houston(site:Worksite){
  site.add(208,b=>berth(b,[14.052,-6.895,-17.565],X.clone(),()=>{
    const length=1.836,width=.782,top=.342,bottom=-.768,height=top-bottom-.074,floor=-height/2
    const line:[number,number][]=[[0,top],[.93,top],[1.03,.207],[1.38,.207],[length,-.425]]
    const crown=(x:number)=>{
      const i=Math.max(1,line.findIndex(p=>p[0]>=x)),[a,b]=[line[i-1],line[i]]
      return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(x-a[0])/(b[0]-a[0])))
    }
    const at=(u:number)=>u+length/2
    const {body,center}=shell({length,width,top,bottom,cut:{seed:31.4,seams:[[.4-length/2,.93-length/2,1.38-length/2],[],[-.18,.18]],warp:p=>{
      const x=Math.min(length,Math.max(0,at(p.x)))
      p.z=floor+(p.z-floor)*(crown(x)-top+height)/height
    }}})
    base(b,length,width,bottom,x=>x<.35||x>1.5||x>.6&&x<1)
    b.at(center,()=>{
      body.draw(b)
      body.finish(b,2,1,{skip:u=>u<.49})
      for(const s of both)body.finish(b,1,s,{skip:(u,v)=>s>0&&v>-.36&&v<.36&&u>-.3&&u<.3})
      body.finish(b,0,1)
      body.seat(b,1,1,-.02,0,()=>cooler(b,.5,.62))
      const wall=(s:number,x:number,z:number)=>body.at(1,s,z,x,.011).p.toArray()
      harness(b,[wall(-1,-.84,.05),wall(-1,-.5,.05),wall(-1,-.5,-.28),wall(-1,.4,-.28),wall(-1,.72,-.14)],V([0,-1,0]))
      body.seat(b,1,-1,.24,-.08,()=>{
        b.panel([0,0,-.007],[.17,.1,.03],aluminum,.006,.0012,'metal')
        b.detail(()=>b.corners([0,0,.008],.148,.078,.0036))
        b.tag([0,0,.0085],.14,.04,'STP-H9','stencil')
      })
      strap(b,[wall(-1,.78,-.42),[.84,-width/2-.02,floor+.02],[.87,-width/2-.002,floor-.04]])
    })
  }))
}

// Instruments on top of GEDI: three star cameras that look past each other
// and the antenna of the positioning receiver.
function pointing(site:Worksite){
  site.add(189,b=>{
    for(const [at,axis] of [[[8.996,-6.558,-16.772],[-.06,1,.04]],[[8.401,-6.558,-16.181],[-.06,1,0]],[[8.482,-6.585,-16.762],[.447,.894,0]]] as [XYZ,XYZ][])
      b.face(at,V(axis).normalize(),X,()=>{
        b.panel([0,0,-.012],[.2,.2,.05],0xa9adac,.014,.002,'anodized')
        b.at([0,0,.01],()=>tracker(b,.105,.074))
      })
    b.face([8.6715,-6.556,-16.185],Y,X,()=>{
      b.panel([0,0,.1],[.145,.236,.216],coat,.012,.003,'paint')
      b.panel([0,0,.008],[.19,.28,.016],0x9da2a4,.014,.002,'anodized')
      b.corners([0,0,.016],.165,.255,.0056)
      b.turn([0,0,.206],[[.106,0],[.106,.012],[.1,.018],[.092,.018],[.09,.06],[.082,.082],[.062,.096],[.034,.104],[0,.107]],0xdfddd4,36,'paint')
      b.detail(()=>{
        for(let i=0;i<10;i++){const a=tau*i/10;b.stud([.0985*Math.cos(a),.0985*Math.sin(a),.226],.0048,.004,silver)}
        b.tube([[.073,-.05,.12],[.1,-.05,.12],[.112,-.05,.06],[.112,-.09,.022],[.19,-.16,.006]],.0065,0xcfcabd,.02,'soft',7)
      })
    })
  })
}

// Sensor head and the inclined electronics box on STP-H9.
function sensors(site:Worksite){
  site.add(208,b=>{
    // Shelf that carries the sensor head.
    b.face([15.27,-6.667,-17.5655],Y,X,()=>{
      b.panel([0,0,0],[.791,.408,.037],coat,.014,.003,'paint')
      b.detail(()=>{for(const s of both)for(let i=0;i<7;i++)b.bolt(.124*(i-3),s*.188,.0185,.005)})
    })
    b.at([15.2895,-6.496,-17.5015],()=>{
      const window={axis:1,sign:1,u:[-.105,.105] as [number,number],v:[-.105,.105] as [number,number]}
      const body=new Blanket({size:[.369,.304,.369],round:.018,puff:.006,crease:.007,seed:41,step:.06,seams:[[],[-.02],[]],open:[window]})
      body.draw(b)
      for(const axis of [0,2])for(const s of both)body.finish(b,axis,s,{studs:.11})
      b.face([0,.1535,0],Y,X,()=>{
        bezel(b,.2,.2,.11,.028)
        // Two lenses at the bottom of the shaded well.
        for(const s of both)b.turn([s*.048,0,-.108],[[.042,0],[.042,.026],[.038,.03],[.033,.03],[.031,.024],[.012,.021],[0,.0205]],0x34383c,24,'machined')
      })
      b.detail(()=>b.tube([[.184,-.08,.06],[.215,-.08,.06],[.23,-.13,.06],[.215,-.147,.06]],.0075,0xcfcabd,.02,'soft',8))
    })
    b.face([15.7285,-7.003,-17.4975],V([.823,.568,0]),V([-.568,.823,0]),()=>{
      b.panel([0,0,-.004],[.165,.256,.104],coat,.014,.003,'paint')
      for(let i=0;i<9;i++)b.panel([0,.028*(i-4)+.01,.054],[.128,.0045,.02],0xcbc9c1,.002,.0008,'paint')
      b.panel([0,-.004,-.046],[.2,.29,.014],0x9da2a4,.012,.002,'anodized')
      b.corners([0,-.004,-.039],.182,.272,.005)
      b.detail(()=>{for(const s of both){
        b.rod([s*.04,-.126,-.004],[s*.04,-.15,-.004],.0125,0x777c7e,'metal',12)
        b.tube([[s*.04,-.146,-.004],[s*.04,-.18,-.004],[s*.07,-.21,-.036],[s*.07,-.3,-.046]],.0068,0xcfcabd,.02,'soft',7)
      }})
    })
  })
}

// i-SEEP on the side between OCO-3 and STP-H9, and the second unit on
// the upper deck. Both retain the original attachment and connector banks.
function adapter(site:Worksite){
  site.add(188,b=>b.at([14.193,-6.846,-16.4965],()=>unit(b,63.7)))
  site.add(186,b=>b.face([12.918,-5.139,-16.4883],V([0,0,-1]),X,()=>unit(b,27.1)))
  function unit(b:Fixture,seed:number){
    const size:XYZ=[.603,.472,.894],body=new Blanket({size,round:.045,puff:.01,crease:.014,seed,step:.085,seams:[[],[-.02],[-.15,.15]],warp:p=>{
      // The upper edge falls away over the last third.
      const t=Math.max(0,(-.118-p.z)/.329)
      if(p.y>0)p.y-=.1*t*p.y/.236
    }})
    body.draw(b)
    body.finish(b,0,1,{studs:.15,skip:(u,v)=>u>-.23&&u<.05&&Math.abs(v)<.18})
    body.finish(b,1,1,{studs:.15,skip:(_z,x)=>x<-.03})
    for(const s of both)body.finish(b,2,s,{studs:.15,skip:x=>x<-.1})
    body.seat(b,0,1,-.09,0,()=>cooler(b,.23,.3))
    const wall=(y:number,z:number)=>body.at(0,1,y,z,.011).p.toArray()
    harness(b,[wall(.12,-.33),wall(.12,.05),wall(.12,.36)],X,[0xdedbd1,0xb9b3a2],.006)
    b.face([0,-.362,.0065],V([0,-1,0]),X,()=>{
      b.panel([0,0,-.066],[.7,.58,.13],aluminum,.02,.003,'metal')
      slab(b,chamfer(-.36,.36,-.301,.301,.03),0,.012,0xbcbfbe,{bevel:.002,holes:[chamfer(-.32,-.02,-.26,.26,.03).reverse(),chamfer(.02,.32,-.26,.26,.03).reverse()]})
      b.detail(()=>{for(const s of both)for(let i=0;i<6;i++){b.bolt(.135*(i-2.5),s*.281,.012,.005);b.bolt(s*.34,.1*(i-2.5),.012,.005)}})
    })
  }
}

// Body of the small external platform. Its upper side slopes with the
// grapple fixture bolted to it.
function platform(site:Worksite){
  site.add(193,b=>{
    const [x0,x1,y,z0,z1]=[9.424,9.966,-7.208,-15.764,-14.977]
    const body=fitted([z0,z1].flatMap(z=>[[x0,y,z],[x1,y,z],[x0,-7.006,z],[x1,-6.667,z]] as XYZ[]),
      {round:.02,puff:.006,crease:.009,seed:52.6,step:.07,seams:[[],[],[-.13,.13]]})
    body.draw(b)
    for(const s of both)body.finish(b,2,s,{studs:.14})
    body.finish(b,0,-1,{studs:.14})
    // Frame towards the attachment and a drilled plate below.
    b.face([9.9905,-6.941,-15.3705],X,Y,()=>{
      b.panel([0,0,0],[.787,.548,.049],0xbcbfbe,.02,.003,'metal')
      b.detail(()=>{for(const t of both)for(let i=0;i<7;i++)b.bolt(.115*(i-3),t*.252,.0245,.0052)})
    })
    b.face([9.692,-7.206,-15.3705],V([0,-1,0]),X,()=>{
      slab(b,chamfer(-.386,.386,-.267,.267,.025),0,.014,aluminum,{bevel:.002,holes:[
        chamfer(-.34,-.02,-.22,-.02,.03).reverse(),chamfer(.02,.34,-.22,-.02,.03).reverse(),
        chamfer(-.34,-.02,.02,.22,.03).reverse(),chamfer(.02,.34,.02,.22,.03).reverse()]})
      b.detail(()=>{for(const s of both)for(let i=0;i<6;i++){b.bolt(.146*(i-2.5),s*.25,.014,.005)}})
    })
    // One test connector on each flank.
    for(const s of both)b.face([9.824,-7.142,s<0?z0:z1],V([0,0,s]),Y,()=>{
      b.turn([0,0,-.012],[[.046,0],[.046,.014],[.042,.018],[.033,.018],[.033,.03],[.03,.034],[.024,.034],[.022,.024],[0,.024]],0x7d8385,24,'machined')
    })
  })
}

// STP-H8 stays as it is above its deck. The source closes the side that
// faces the Earth with one bare sheet.
function pallet(site:Worksite){
  site.add(207,b=>b.face([8.894,-7.5715,-14.143],V([0,-1,0]),X,()=>{
    const u=.578,v=.924,pockets=[-1,0,1].flatMap(i=>both.map(s=>{
      const y=i*.598
      return chamfer(s>0?.025:-u+.045,s>0?u-.045:-.025,y-.274,y+.274,.05).reverse()
    }))
    slab(b,chamfer(-u,u,-v,v,.03),.0005,.012,0xb4b8b7,{holes:pockets,bevel:.002})
    for(const s of both)for(const i of [-1,0,1])b.at([s*.279,i*.598,0],()=>{
      // Stiffening beads run into the corners of each bay, except where an
      // opening for the handles crosses one of them.
      for(const x of both)for(const y of both)if(!(s<0&&!i&&y<0))
        b.at([0,0,.002],()=>b.panel([0,.18,0],[.018,.25,.009],0xa9adac,.004,.002,'metal'),[0,0,Math.atan2(-x*.66,y*.75)])
      b.panel([0,0,.006],[.12,.12,.012],0x9da2a4,.02,.002,'anodized')
      b.corners([0,0,.012],.085,.085,.005)
    })
    b.detail(()=>{
      for(const s of both)for(let i=0;i<=12;i++)b.bolt(s*(u-.022),(v-.03)*(i/6-1),.0125,.005)
      for(const s of both)for(let i=1;i<8;i++)b.bolt((u-.022)*(i/4-1),s*(v-.022),.0125,.005)
    })
  }))
}

// The hyperspectral imager keeps its own body. Only the blank blocks on the
// attachments change.
function couplings(site:Worksite){
  site.add(191,b=>berth(b,[9.842,-6.895,-17.59],V([-1,0,0]),()=>attachment(b,.13)))
  site.add(193,b=>berth(b,[10.012,-6.895,-15.386],V([-1,0,0]),()=>attachment(b)))
}

export function porch(){
  const site=new Worksite('Kibo experiments')
  for(const draw of [calet,ecostress,maxi,oco,gedi,pointing,houston,sensors,adapter,platform,pallet,couplings])draw(site)
  return [site]
}
