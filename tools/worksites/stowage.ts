// Equipment under loose white covers beside the spacewalk routes: the two
// ammonia tanks on the aft face of the truss, the tool bags on Unity and the
// relay box on the mobile base. KSC-2009-4710 and KSC-2009-4717 show the
// tank's cover from the side and the end.
import {Matrix4} from 'three'
import {Worksite,V,X,Y,Z,aluminum,silver,steel,charcoal,type Fixture,type XYZ} from './machine'
import {Blanket,harness,strap,type Cut} from './blanket'
import {slab,chamfer} from './zenith'

const both=[-1,1]

// Shape a cover to eight measured corners. The first index bit runs along X.
function fitted(corners:XYZ[],cut:Omit<Cut,'size'>){
  const at=(i:number)=>V(corners[i])
  const size=[1,2,4].map(bit=>[0,1,2,3,4,5,6,7].filter(i=>!(i&bit)).reduce((s,i)=>s+at(i).distanceTo(at(i|bit)),0)/4) as XYZ
  return new Blanket({...cut,size,warp:p=>{
    const t=p.toArray().map((x,k)=>x/size[k]+.5)
    p.set(0,0,0)
    for(let i=0;i<8;i++)p.addScaledVector(at(i),(i&1?t[0]:1-t[0])*(i&2?t[1]:1-t[1])*(i&4?t[2]:1-t[2]))
  }})
}

// Cut-out in the cover that leaves a hold-down bolt within reach.
function access(b:Fixture,size=.13){
  const s=size/2
  slab(b,chamfer(-s-.014,s+.014,-s-.014,s+.014,.012),-.012,.0165,0xd9d6cc,{holes:[chamfer(-s,s,-s,s,.006).reverse()],bevel:.0012,finish:'paint'})
  b.panel([0,0,-.006],[size+.008,size+.008,.009],0x85898b,.004,.001,'anodized')
  b.turn([0,0,-.0015],[[.03,0],[.03,.0035],[.026,.0048],[.013,.0048],[.013,.0015],[0,.0015]],0x5a5e61,14,'anodized')
  b.bolt(0,0,0,.0092)
}
function placard(b:Fixture,w:number,h:number,text:string,style:'stencil'|'warning'|'serial'='stencil'){
  b.panel([0,0,-.006],[w+.02,h+.02,.016],0xe0ddd3,.005,.001,'paint')
  b.tag([0,0,.0024],w,h,text,style)
}

function tank(b:Fixture,seed:number){
  // Z leaves the truss, X runs zenith and Y along the truss.
  const w=1.7,h=.985,d=1.2
  const cut={size:[w,h,d] as XYZ,round:.03,puff:.006,crease:.013,seed,seams:[[-.42,.42],[],[-.36]],step:.1}
  const body=new Blanket(cut)
  // Shelf under the tank, with a lipped edge and gussets to the truss side.
  b.panel([0,0,-.012],[w+.05,h+.045,.024],aluminum,.014,.0025,'metal')
  for(const s of both){
    b.panel([0,s*(h*.5+.014),.03],[w+.03,.008,.07],0xc9cac6,.004,.0014,'metal')
    b.detail(()=>{for(let i=0;i<12;i++)b.face([(w-.12)*(i/11-.5),s*(h*.5+.018),.042],V([0,s,0]),Z,()=>b.bolt(0,0,0,.0052))})
  }
  b.at([0,0,d/2+.004],()=>{
    body.draw(b)
    for(const s of both){
      body.finish(b,1,s,{skip:(z,x)=>z<-.36&&Math.abs(x)<.66,studs:.28})
      body.finish(b,0,s,{skip:(y,z)=>Math.abs(y)<.4&&z<.3||z<-.3,studs:.24})
      for(const x of [-.56,.36,.6])body.seat(b,1,s,-.46,x,()=>access(b))
      body.seat(b,1,s,-.46,-.06,()=>placard(b,.2,.045,'NITROGEN VENT'))
      // End of the tank: hoses, their valve labels and cable cut-outs.
      body.seat(b,0,s,-.28,.33,()=>placard(b,.09,.045,s>0?'F47':'F48','warning'))
      body.seat(b,0,s,.1,.33,()=>placard(b,.09,.045,s>0?'F45':'F46','warning'))
      body.seat(b,0,s,-.02,.1,()=>{
        slab(b,chamfer(-.055,.055,-.32,.32,.018),-.012,.02,0xb6b8b5,{bevel:.0015,finish:'paint'})
        b.detail(()=>{for(let i=0;i<7;i++)for(const k of both)b.bolt(k*.043,-.29+i*.0966,.008,.0044)})
        for(const y of [-.22,-.075,.075,.22])b.turn([0,y,.008],[[.03,0],[.03,.01],[.026,.012],[.026,.04],[.028,.042],[.028,.062],[.022,.066],[.017,.066],[.016,.06],[0,.06]],0x8b8f91,12,'machined')
      })
      for(const y of [-.22,-.075,.075,.22]){
        // The flexible lines dive back under the hem at the shelf.
        const p=(z:number,out:number):XYZ=>[s*(w*.5+out),-.02+y*1.0,z]
        b.tube([p(.1,.05),p(.1,.1),p(-.05,.115),p(-.3,.1),p(-.5,.075),p(-.585,.06)],.0125,0xd6d2c5,.05,'soft',7)
        b.detail(()=>{for(const z of [-.12,-.36])b.box([s*(w*.5+.107),-.02+y,z],[.03,.032,.018],charcoal,'rubber',.003)})
      }
      body.seat(b,0,s,.36,-.08,()=>placard(b,.1,.05,'HAZARD','warning'))
    }
    body.finish(b,2,1,{studs:.28})
    // A closing flap runs over the outer end and is laced down one side.
    b.detail(()=>{
      body.tape(b,2,1,'u',.22,-w*.46,w*.46,.09,0xe3e0d7,.004)
      for(let i=0;i<9;i++)body.on(b,2,1,w*.88*(i/8-.5),.2,()=>b.turn([0,0,0],[[.0105,-.001],[.0098,.0032],[.005,.004],[0,.001]],silver,8),.0045)
    })
    strap(b,[[w*.36,h*.5+.004,-.5],[w*.38,h*.5+.03,-.54],[w*.38,h*.5+.02,-.575]])
  })
}

// A soft bag cinched with webbing. Buckles and pull loops sit on the crown.
function webbing(b:Fixture,bag:Blanket,axis:number,sign:number,along:'u'|'v',at:number,half:number){
  bag.tape(b,axis,sign,along,at,-half,half,.044,0x8a8c86,.0035)
  const [u,v]=along==='u'?[half*.35,at]:[at,half*.35]
  bag.on(b,axis,sign,u,v,()=>b.at([0,0,0],()=>{
    b.panel([0,0,.003],[.058,.05,.006],0x3a3c3f,.006,.0012,'anodized')
    b.detail(()=>{for(const s of both)b.box([0,s*.013,.0075],[.05,.007,.004],silver,'metal')})
  },[0,0,0]),.005)
}
function bags(b:Fixture){
  const tools=fitted([[-8.243,-5.452,1.525],[-7.576,-5.413,1.213],[-8.242,-4.721,1.616],[-7.576,-4.682,1.305],
    [-7.929,-5.535,2.186],[-7.262,-5.496,1.874],[-7.929,-4.804,2.277],[-7.262,-4.765,1.966]],{round:.05,puff:.014,crease:.022,seed:6.6,step:.06,seams:[[],[],[.16]]})
  tools.draw(b)
  const handle=fitted([[-8.666,-5.54,1.828],[-8.207,-5.513,1.613],[-8.666,-4.709,1.93],[-8.207,-4.682,1.715],
    [-8.438,-5.411,2.33],[-7.979,-5.385,2.115],[-8.438,-4.955,2.386],[-7.979,-4.928,2.171]],{round:.045,puff:.012,crease:.02,seed:17.2,step:.06})
  handle.draw(b)
  const pad=fitted([[-8.247,-5.744,1.78],[-7.466,-5.7,1.414],[-8.247,-5.543,1.805],[-7.466,-5.498,1.439],
    [-8.052,-5.795,2.191],[-7.271,-5.75,1.825],[-8.052,-5.593,2.215],[-7.271,-5.548,1.849]],{round:.035,puff:.008,crease:.015,seed:8.8,step:.07})
  pad.draw(b)
  const [w,h,d]=tools.cut.size,[u,v]=handle.cut.size
  for(const x of [-w*.27,w*.27]){
    webbing(b,tools,2,1,'v',x,h*.44)
    webbing(b,tools,1,1,'v',x,d*.4)
  }
  webbing(b,handle,2,1,'u',0,u*.36)
  b.detail(()=>{
    // Zipped lid over the whole outer face, with a rain flap above it.
    tools.tape(b,2,1,'u',h*.31,-w*.44,w*.44,.016,0x44474a,.0028)
    for(const x of [-w*.44,w*.44])tools.tape(b,2,1,'v',x,-h*.36,h*.31,.014,0x44474a,.0028)
    tools.tape(b,2,1,'u',h*.345,-w*.44,w*.44,.05,0xe2dfd6,.006)
    tools.on(b,2,1,-w*.4,h*.31,()=>b.box([0,0,.004],[.012,.04,.004],0xb89a60,'metal'),.003)
  })
  tools.seat(b,2,1,0,-h*.1,()=>placard(b,.16,.045,'EVA TOOLS'))
  handle.seat(b,2,1,0,-v*.22,()=>placard(b,.11,.035,'OHTS'))
  // Tether loops at the top corners.
  for(const x of [-w*.38,w*.38])tools.on(b,1,1,d*.34,x,()=>{
    b.tube([[-.035,0,-.004],[-.035,0,.03],[.035,0,.03],[.035,0,-.004]],.0045,steel,.022,'metal',8)
    b.detail(()=>b.panel([0,0,.001],[.1,.03,.004],0x8a8c86,.005,.001,'soft'))
  })
}

// Relay box with its shaded port, on the corner of the mobile base.
function relay(b:Fixture){
  const body=new Blanket({size:[.39,.286,.35],round:.018,puff:.006,crease:.007,seed:12.4,step:.05,seams:[[],[],[0]]})
  b.at([2.844,2.475,-5.265],()=>{
    body.draw(b)
    for(const s of both)body.finish(b,2,s,{studs:.1})
    body.finish(b,1,1,{studs:.1})
    body.seat(b,2,1,-.08,.02,()=>placard(b,.12,.034,'MBS / MTRA'))
    body.seat(b,1,1,.05,-.03,()=>b.panel([0,0,.002],[.13,.16,.018],0xd8d7d0,.01,.002,'paint'))
    harness(b,[[-.19,-.09,.19],[-.05,-.09,.19],[.1,-.03,.19],[.2,-.03,.19]],Z,[0xdedbd1,0xb9b3a2],.006)
  })
  b.face([3.04,2.47,-5.25],X,Y,()=>{
    b.panel([0,0,.045],[.205,.3,.09],0xd3d2cb,.02,.003,'paint')
    b.turn([0,0,.09],[[.152,-.002],[.156,.002],[.156,.07],[.15,.078],[.14,.078],[.137,.072],[.137,.012],[0,.012]],0xdad8d0,40,'paint')
    b.turn([0,0,.1],[[.098,.002],[.096,.016],[.072,.034],[.03,.045],[0,.047]],0x34383c,32,'machined')
    b.detail(()=>{
      for(let i=0;i<12;i++){const a=(i+.5)*Math.PI/6;b.disc([.118*Math.cos(a),.118*Math.sin(a),.1035],.0052,.004,silver,'metal',6)}
      for(const x of both)for(const y of both)b.bolt(x*.086,y*.134,.09,.0052)
    })
  })
}

export function stowage(){
  const list=[new Worksite('Port ammonia tank'),new Worksite('Starboard ammonia tank'),new Worksite('Unity bags'),new Worksite('Relay box')]
  for(const [i,id,z] of [[0,505,-7.131],[1,520,7.142]] as const)
    list[i].add(id,b=>b.local(new Matrix4().makeBasis(Y,V([0,0,-1]),V([-1,0,0])).setPosition(-.318,0,z),()=>tank(b,z)))
  list[2].add(300,bags)
  list[3].add(281,relay)
  return list
}
