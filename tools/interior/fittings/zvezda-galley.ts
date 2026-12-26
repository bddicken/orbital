import {Build,Random,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m} from './mechanical'
import {annulus,turned} from './rings'
import {polygon,stamp} from './punch'
import {inscription,stock} from './markings'
import {pouch,labelPatch} from './food-wrap'
import {sheet} from './flexible'
import {port,selector} from './ports'
import {line,patch} from './lines'
import {indicator} from '../indicators'
import {scissors} from './tool-board'
import {bead,bezel,capGrip,caption,dropper,extrusion,flush,fuses,niche,page,paper,plate,pull,screw,slab,sm,spoon,squeezeTube,strap,switchboard,tapes,wrapLabel} from './zvezda-parts'

const sides=[-1,1]

// Foil drink pouch, filled through the valve in its top edge.
export function drink(b:Build,p:XYZ,angle:XYZ,name:string,seed:number,k=1,straw=true){
  b.at(p,()=>{
    const w=.088*k,h=.15*k,d=.026*k
    const face=pouch(w,h,d,seed,1)
    sheet(b,12,14,face,0xc3c5c4,'metal')
    sheet(b,9,10,pouch(w,h,d,seed,-1),0xb9bbb9,'metal',undefined,true)
    labelPatch(b,face,.17,.5,.66,.26,tile('Zvezda drink '+name,160,104,g=>{
      g.fillStyle='#f3f1e9';g.fillRect(0,0,160,104)
      g.fillStyle='#25282c';g.textAlign='center';g.font='bold 25px Helvetica';g.fillText(name,80,33,148)
      g.font='14px Helvetica';g.fillText('Залить водой 150 мл',80,55,148)
      for(let i=0,x=20;x<138;i++){const s=1+(name.charCodeAt(i%name.length)+i)%3;g.fillRect(x,66,s,26);x+=s+1.5+(i*3)%3}
    }))
    const [x,y,z]=face(.5,.985)
    b.box([x,y+.004,z],[.026*k,.018*k,.011*k],m.ceramic,'polymer')
    b.rod([x,y+.01,z],[x,y+.03*k,z],.0052*k,m.ceramic,'polymer',12)
    if(straw){
      b.cable([[x,y+.028*k,z],[x+.002,y+.052*k,z+.003],[x+.014*k,y+.071*k,z+.012*k],[x+.033*k,y+.085*k,z+.018*k]],.0029*k,0xe9e4d2,'polymer',14,9)
      b.box([x+.001,y+.045*k,z+.002],[.013*k,.009*k,.009*k],0x3e7fa7,'polymer')
    }
  },angle)
}

function tap(b:Build,x:number,y:number,z:number,name:string,sub:string,hot:boolean){
  b.at([x,y,z],()=>{
    turned(b,[0,0,0],[[.031,0],[.031,.006],[.027,.011],[.017,.013],[.0165,.036],[.0125,.039],[.0125,.056],[.0085,.058],[.0085,.071],[.0055,.073],[.0055,.05],[0,.05],[0,0]],0xe6e3d8,'polymer',26)
    b.detail(()=>{
      annulus(b,[0,0,.032],.0182,.0152,.004,m.silver,'metal',22)
      b.hoop([0,0,.0665],.0088,.0012,hot?m.red:0x3c70a0,'rubber',18)
    })
    // Slotted quadrant with a ball-ended lever, shown closed.
    b.box([.052,-.012,.0014],[.014,.084,.003],m.black,'rubber')
    bezel(b,[.052,-.012,.004],.02,.092,.009,.004,.004,0x7e8178,'metal',4)
    b.rod([.052,.019,0],[.052,.027,.047],.0031,m.silver,'metal',9)
    bead(b,[.052,.0275,.05],.0105,0xe9e4cf,'polymer')
    b.detail(()=>{
      caption(b,[0,-.05,0],.034,.0125,name,'light')
      caption(b,[0,-.0655,0],.03,.0095,sub,'light')
      inscription(b,[.083,.022,.0006],.036,.015,['ЗАКР','CLOSE'],0x85867a)
      inscription(b,[.083,-.047,.0006],.036,.015,['ОТКР','OPEN'],0x85867a)
    })
  })
}

// Portable water heater. A welded housing with a pressed cross on the
// front, a hot and a warm outlet above and the service valve between.
function heater(b:Build){
  const w=.5,h=.6,skin=0x85867a
  b.at([-.17,.005,-.052],()=>{
    slab(b,[0,0,0],w,h,.05,.1,skin,'paint',7,.014)
    // Standing ribs meet at the round maker's plate.
    for(const s of sides)for(const t of sides){
      const a:XYZ=[s*.052,-.075+t*.052,0],c:XYZ=[s*.198,-.075+t*.185,0]
      const dx=c[0]-a[0],dy=c[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L*.0095,ny=dx/L*.0095
      const n=10
      b.loft(Array.from({length:n+1},(_,j)=>{
        const u=j/n,x=a[0]+dx*u,y=a[1]+dy*u,k=Math.min(1,(1-u)*7,.35+u*8)
        return [[x+nx*k,y+ny*k,-.0005],[x+nx*.45*k,y+ny*.45*k,.0052*k],[x-nx*.45*k,y-ny*.45*k,.0052*k],[x-nx*k,y-ny*k,-.0005]] as XYZ[]
      }),skin,'paint')
    }
    turned(b,[0,-.075,0],[[.077,-.001],[.074,.0048],[.069,.006],[.066,.004],[0,.004],[0,-.001]],skin,'paint',40)
    b.detail(()=>inscription(b,[0,-.075,.0046],.09,.062,['СРВ-К2М','*БРП-М','№  255'],skin))
    b.detail(()=>{for(const s of sides){inscription(b,[s*.16,-.262,.0006],.044,.016,[s<0?'Н2':'Н1'],skin);stock(b,[s*.075,-.262,.0009],.046,s+7)}})
    tap(b,-.158,.17,0,'ГОР','HOT',true)
    tap(b,.028,.17,0,'ТЕПЛ','WARM',false)
    // Sampling valve with a knurled star knob and its yellow tag.
    b.at([-.012,.056,0],()=>{
      b.disc([0,0,.004],.021,.009,m.nickel,'metal',6)
      b.rod([0,0,.006],[0,0,.024],.006,m.silver,'metal',12)
      for(let i=0;i<6;i++)b.at([0,0,.025],()=>b.box([.0095,0,0],[.018,.0115,.012],0x1b1c1e,'polymer',.004),[0,0,TAU*i/6])
      b.disc([0,0,.0315],.007,.003,m.silver,'metal',12)
      b.detail(()=>inscription(b,[-.035,.012,.0006],.024,.016,['В3'],skin))
    })
    caption(b,[-.055,.268,0],.15,.0155,'НАГРЕВАТЕЛЬ ПИТЬЕВОЙ ВОДЫ','light')
    b.detail(()=>{for(const s of sides)for(const t of [-.27,-.1,.1,.27])screw(b,s*.236,t,0,.0044)})
  })
  // Pouch on the hot outlet, held by the friction of its adapter.
  drink(b,[-.323,.078,.022],[.1,.04,.03],'ЧАЙ С ЛИМОНОМ',2.1,1,false)
}

function pump(b:Build,p:XYZ){
  const w=.41,h=.262
  b.at(p,()=>{
    slab(b,[0,0,.017],w,h,.013,.017,sm.blue,'paint',3)
    b.detail(()=>{
      inscription(b,[-.138,h*.5-.0135,.0174],.09,.0125,['*ПУРВ-К'],sm.blue)
      inscription(b,[.006,.1,.0174],.11,.009,['ОТКАЧКА   КОНДЕНСАТА'],sm.blue)
      inscription(b,[.147,.069,.0174],.06,.009,['ПИТАНИЕ'],sm.blue)
    })
    // Annunciator lamps, then keys and lever switches in the wire cage.
    for(let j=0;j<6;j++)for(let i=0;i<4;i++){
      const x=-.178+i*.0265,y=.093-j*.0305
      b.box([x,y,.0195],[.0232,.0252,.006],m.ceramic,'polymer')
      b.box([x,y,.0229],[.0172,.0182,.0012],[0x8f8a64,0x9b9871,0x7c7857][(i+j*3)%3],'polymer')
      b.detail(()=>inscription(b,[x,y,.0236],.0145,.0088,[['НОРМА','НАСОС','К1','К2','БКО','ВОДА'][(i+j)%6]],0xa39e78))
    }
    for(let j=0;j<2;j++)for(let i=0;i<5;i++){
      const x=-.045+i*.0255,y=.083-j*.044
      b.box([x,y,.021],[.0205,.019,.009],m.bone,'polymer')
      b.detail(()=>inscription(b,[x,y,.0257],.0165,.0125,j?['ОТКЛ','OFF']:['ВКЛ','ON'],m.bone))
    }
    for(let i=0;i<6;i++){
      const x=-.047+i*.0245,y=-.012
      b.disc([x,y-.014,.019],.0055,.005,m.silver,'metal',10)
      b.box([x,y,.0225],[.0085,.026,.011],sm.slate,'polymer')
      b.rod([x,y,.024],[x,y+(i%3?.008:-.008),.04],.0024,m.silver,'metal',8)
      b.detail(()=>inscription(b,[x,y+.024,.0174],.02,.0065,['К'+(i+1)],sm.blue))
    }
    selector(b,[.137,-.018,.017],.0135,.7)
    b.disc([.137,.042,.021],.0072,.009,m.red,'polymer',14)
    for(let i=0;i<4;i++){
      const x=-.015+i*.028
      b.box([x,-.071,.021],[.0215,.02,.009],m.bone,'polymer')
      b.detail(()=>indicator(b,[x,-.094,.0172],.0034,i===2?0xd18a2c:0x57b26a,i<2))
    }
    const bar=(a:XYZ,c:XYZ)=>b.rod(a,c,.0034,sm.blue,'paint',8)
    for(const x of [-.066,.108,.186])bar([x,-.112,.046],[x,.112,.046])
    for(const y of [-.112,-.044,.036,.112])bar([-.066,y,.046],[.186,y,.046])
    for(const x of [-.066,.186])for(const y of [-.112,.112])b.rod([x,y,.014],[x,y,.0475],.0044,sm.blue,'paint',10)
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*(w*.5-.01),t*(h*.5-.01),.017,.004)})
    stock(b,[-.16,-.1035,.0175],.036,8)
  })
}

function timerBoard(b:Build,p:XYZ){
  const w=.15,h=.235,green=0x4d6d61
  b.at(p,()=>{
    slab(b,[0,0,.014],w,h,.007,.014,green,'paint',2)
    b.detail(()=>{
      inscription(b,[-.044,.069,.0144],.044,.026,['*ПА-4'],0x9ab0a4)
      for(const [x,y] of [[.028,.1],[-.03,.03],[.03,-.028],[-.03,-.061]])b.box([x,y,.0147],[.043,.0085,.0012],m.gun,'polymer')
    })
    for(const [i,[x,y]] of [[.0,.062],[.029,.062],[.057,.062],[.0,.025],[.029,.025],[.057,.025],[.022,-.066],[.054,-.066]].entries()){
      b.box([x,y,.0185],[.0245,.0265,.01],m.ceramic,'polymer',.003)
      b.detail(()=>{
        inscription(b,[x,y,.0238],.019,.011,[['ВЫЗОВ','ВЕНТ','СВЕТ','ПУСК','СТОП','ПАУЗА','ВКЛ','ОТКЛ'][i]],m.ceramic)
        if(i===0)b.box([x-.008,y+.009,.0238],[.0035,.0035,.001],0xc8412d,'polymer')
      })
    }
    b.disc([-.053,-.093,.018],.0066,.009,0xb2442b,'polymer',14)
    b.box([-.026,-.093,.0165],[.0155,.0155,.006],m.iron,'metal')
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*(w*.5-.008),t*(h*.5-.008),.014,.0036)})
  })
}

function honey(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    turned(b,[0,0,0],[[.022,0],[.0258,.003],[.026,.009],[.0275,.028],[.022,.045],[.024,.056],[.0265,.075],[.022,.094],[.014,.1],[.014,.103],[0,.103],[0,0]],0xb0691b,'polymer',24)
    turned(b,[0,0,.1],[[.0165,0],[.0165,.014],[.013,.018],[.006,.021],[.004,.032],[0,.032],[0,0]],0xe0b43a,'polymer',18)
    capGrip(b,.102,.0165,.011,0xe0b43a)
    wrapLabel(b,[0,0,.0185],[.026,.0275],.019,.4,2.7,tile('Zvezda honey',128,46,g=>{
      g.fillStyle='#f4eccb';g.fillRect(0,0,128,46);g.fillStyle='#8a4313';g.font='bold 31px Georgia';g.textAlign='center';g.fillText('МЁД',64,34)
    }),24)
  },angle)
}

// Socketed tray on the sill. The two uprights take the load from a
// single band across the honey bottle and the shoulders of the droppers.
function condiments(b:Build){
  b.box([-.38,-.005,.011],[.265,.011,.074],0x85857b,'metal',.003)
  const seat=(x:number,z:number,r:number)=>{
    b.at([x,0,z],()=>annulus(b,[0,0,.005],r+.003,r,.0055,m.iron,'rubber',18),[-Math.PI/2,0,0])
  }
  seat(-.456,.0117,.0268)
  honey(b,[-.456,0,.0117],[-Math.PI/2,0,3.04])
  for(const [i,x] of [-.393,-.345,-.297].entries()){
    seat(x,.0184,.0178)
    dropper(b,[x,0,.0184],[-Math.PI/2,0,[2.88,2.57,2.99][i]],
      [0x74863a,0x3d2d29,0xd9d5c4][i],['УКРОП','ПЕРЕЦ','СОЛЬ'][i],1.1)
  }
  for(const x of [-.504,-.256]){
    b.box([x,.031,.032],[.014,.064,.009],0x8b8c86,'metal',.002)
    b.detail(()=>{for(const y of [.009,.053])screw(b,x,y,y>.03?.0405:.0365,.0034)})
  }
  strap(b,[-.504,.053,.0372],[-.256,.053,.0372],.011,0x242628,0,0)
}

// Straws and adapters in a zip bag.
function strawBag(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    const r=new Random(5511),w=.17,h=.19
    const f=(sign:number)=>(u:number,v:number):XYZ=>{
      const x=u*2-1,y=v*2-1,e=Math.max(0,(1-x**6)*(1-y**6))
      return [x*w*.5*(1-.12*Math.max(0,y)),y*h*.5,.02+sign*(.001+.02*e**.7*(.75-.45*y))+.0028*Math.sin(x*13+y*7+sign)*e]
    }
    for(let i=0;i<17;i++){
      const x=r.range(-.05,.05),y=r.range(-.055,-.005),a=r.range(-1.1,1.1),L=r.range(.045,.07)
      const c=[Math.sin(a)*L/2,Math.cos(a)*L/2]
      b.rod([x-c[0],Math.max(-.08,y-c[1]),r.range(.012,.028)],[x+c[0],y+c[1],r.range(.012,.028)],.0021,0xe9e7df,'polymer',6)
    }
    sheet(b,10,10,f(1),0xe4eaea,'film')
    sheet(b,10,10,f(-1),0xe4eaea,'film')
    b.box([0,h*.5,.02],[w*.89,.006,.003],0xba4a3c,'polymer')
    caption(b,[.02,.022,.0335],.052,.018,'ТРУБОЧКИ','light')
  },angle)
}

// Opened letter case in brown leather for the crew's cutlery.
function wallet(b:Build,p:XYZ){
  b.at(p,()=>{
    b.box([0,-.012,.011],[.2,.105,.02],0x87563a,'soft',.007)
    sheet(b,8,5,(u,v)=>[(u-.5)*.204,.041-.062*v+.004*Math.sin(u*Math.PI),.0225+.003*Math.sin(v*3+u*2)-.012*(1-v)*(1-v)],0x986345,'canvas',undefined,true)
    b.box([0,-.015,.0265],[.026,.021,.004],m.nickel,'metal')
    for(let i=0;i<4;i++)spoon(b,[-.066+i*.039,.052,.013],[0,0,.03*Math.sin(i*4)],.14)
    b.detail(()=>{for(const s of sides)b.rod([s*.094,-.06,.022],[s*.094,.034,.0225],.0009,0xc39a72,'soft',5)})
  })
}

// Can opener with a folding key, on a lanyard so it cannot wander off.
function opener(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    for(const s of sides){
      stamp(b,polygon([[-.004,-.001],[.002,-.001],[.006,.03],[.01,.085],[.0085,.093],[.002,.093],[-.001,.05]].map(([x,y])=>[x*s+s*.0035,y])),s*.002+.003,.0032,m.silver,'metal')
    }
    annulus(b,[0,-.006,.0105],.013,.0045,.005,m.nickel,'machined',20)
    b.rod([0,-.006,-.004],[0,-.006,.012],.0045,m.silver,'metal',10)
    b.at([0,-.006,.013],()=>{
      b.box([0,0,0],[.047,.0085,.003],m.silver,'metal')
      for(const s of sides)b.disc([s*.021,0,0],.0088,.0032,m.silver,'metal',14)
    },[0,0,.6])
  },angle)
}

function towel(b:Build,p:XYZ,w:number,h:number,color:number,seed:number,name?:string){
  b.at(p,()=>{
    const f=(u:number,v:number):XYZ=>{
      const t=1-v
      return [(u-.5)*w*(1-.12*t*Math.sin(t*3))+.004*Math.sin(t*6+seed),-h*t,.009+.006*Math.sin(u*7+t*2.4+seed)*Math.min(1,t*2.5)+.007*t]
    }
    sheet(b,16,12,f,color,'canvas')
    b.cable(Array.from({length:12},(_,i)=>f(i/11,0)),.0024,color,'soft',14,6)
    b.detail(()=>{for(const u of [0,1])b.cable(Array.from({length:9},(_,i)=>f(u,i/8)),.0014,color,'soft',10,5)})
    if(name){const q=f(.5,.7);b.at([q[0],q[1],q[2]+.0036],()=>caption(b,[0,0,0],w*.44,.021,name,'dark'))}
  })
}

// Starboard wall behind the table. The heater stands in a niche cut
// through the panel, with supplies on its sill.
export function galley(b:Build,w:number,h:number){
  b.fitting('Galley',[0,0,0],w,h,()=>{
    const nx=-.155,face=.128,back=-.168
    niche(b,w,h,[nx,0,.74,.81],back,.07,0x77785b,sm.olive)
    // Lip of the opening is drilled for hangers and wired for a lamp.
    b.detail(()=>{
      for(let i=0;i<16;i++)flush(b,nx-.3+i*.04,-.386,.078,.0023,m.black)
      for(let i=0;i<13;i++)b.box([nx-.04+i*.0125,.392,.0785],[.0058,.0125,.002],i%4===3?m.ceramic:m.gun,'polymer')
    })
    heater(b)
    // Plumbing from the regeneration rack into the top of the heater.
    line(b,[[-.42,.27,-.09],[-.468,.315,-.05],[-.485,.35,-.015],[-.5,.39,.02]],.0105,{jacket:'braid'})
    line(b,[[.01,.29,-.1],[.08,.335,-.07],[.15,.3,-.045],[.168,.17,-.06],[.17,.02,-.09],[.145,-.13,-.12]],.0092,{jacket:'braid',tags:[[.4,'ВОДА']]})
    port(b,[.145,-.17,back],.014,'supply')
    // Sill
    const sy=-.4
    b.at([0,sy+.005,0],()=>{
      condiments(b)
      b.at([.075,.055,.035],()=>wallet(b,[0,0,0]),[-.32,0,.03])
    })
    strawBag(b,[.134,.13,-.03],[0,-.3,.09])
    // Power box for the heater on the sill, with its white lead.
    b.at([-.2,sy+.052,.012],()=>{
      cover(b,[0,0,.028],.07,.1,.056,sm.blue,'paint',.006)
      indicator(b,[0,.018,.0282],.0044,0x7fc766)
      b.disc([0,-.012,.032],.009,.01,0xa4392a,'polymer',14)
      b.detail(()=>{inscription(b,[0,.037,.0284],.05,.011,['БРП-М'],sm.blue);for(const s of sides)for(const t of sides)screw(b,s*.028,t*.043,.028,.003)})
      line(b,[[.036,-.01,.01],[.075,-.012,.012],[.12,.02,-.01],[.2,.05,-.05],[.29,.14,-.1],[.33,.25,-.12]],.0055,{jacket:'braid',color:0xddd8c8})
    })
    // Upper control panel
    cover(b,[0,.765,face],w-.03,.69,.056,sm.enamel,'paint',.016)
    pump(b,[-.265,.855,face])
    caption(b,[-.265,.703,face],.27,.018,'ПУЛЬТ  РЕГЕНЕРАЦИИ  ВОДЫ','light')
    timerBoard(b,[.052,.862,face])
    port(b,[.182,.92,face],.0155,'signal')
    patch(b,[.182,.838,face],[.182,.5,face],[[.19,.8,.19],[.225,.7,.205],[.215,.58,.2]],.0078,{jacket:'braid',color:0xddd8c8,tags:[[.5,'serial']],index:5})
    cover(b,[-.355,.6,face+.003],.2,.085,.003,sm.olive,'paint',.004)
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,-.355+s*.09,.6+t*.033,face+.003,.0036)})
    squeezeTube(b,[-.355,.607,face+.021],[.05,-.12,-Math.PI/2-.08],'ХРЕН',0xb8bbb8,.12,.0155)
    b.box([-.36,.605,face+.006],[.03,.028,.008],m.tape,'soft')
    plate(b,.05,.66,face,432)
    plate(b,.41,1.02,face,431)
    caption(b,[.05,.575,face],.26,.043,'КАМБУЗ  /  ПИТАНИЕ','light')
    for(const s of sides)for(const y of [.455,.77,1.075])pull(b,s*(w*.5-.048),y,face,0,1)
    // Hygiene cloths issued per person hang where they can dry.
    b.rod([.258,.92,face+.026],[.5,.92,face+.026],.006,m.aluminum,'metal',12)
    for(const s of [.258,.5])b.box([s,.92,face+.014],[.014,.022,.028],sm.brown,'anodized',.003)
    towel(b,[.322,.925,face+.018],.098,.35,0xd9cc87,.4,'СПП-1')
    towel(b,[.437,.925,face+.018],.098,.31,0xd6d3c8,2.2)
    // Right column: lights, fuses and the warmer switches.
    cover(b,[.385,0,face],.31,.79,.056,sm.enamel,'paint',.016)
    plate(b,.335,.35,face,434)
    switchboard(b,[.392,.175,face],.21,.17,'СВЕТ ОТСЕКА',5,2,1)
    fuses(b,[.385,.02,face],'БПП-36',10,.17,.09)
    switchboard(b,[.42,-.145,face],.125,.15,'ПОДОГРЕВ',2,2,11)
    scissors(b,[.292,-.115,face+.006],.2)
    b.cable([[.292,-.16,face+.005],[.277,-.21,face+.012],[.3,-.26,face+.008],[.325,-.24,face+.005]],.0014,0x565a4c,'soft',14,5)
    opener(b,[.294,-.32,face+.006],[0,0,.25])
    b.cable([[.301,-.235,face+.006],[.33,-.24,face+.014],[.35,-.29,face+.01],[.31,-.345,face+.012]],.0014,0x8c6a2c,'soft',14,5)
    for(const s of sides)for(const t of sides)pull(b,.385+s*.133,t*.355,face,0,.95)
    tapes(b,face,[[.47,-.29,.03,.03],[.46,-.335,.05,.02],[.3,.24,.022,.032]])
    // Below the table: two lockers that take the week's rations.
    for(const [i,x] of [-.283,.283].entries()){
      cover(b,[x,-.765,face-.02],w*.5-.022,.64,.045,sm.enamel,'paint',.014)
      for(const y of [-1.02,-.51])for(const s of sides)pull(b,x+s*.232,y,face-.02,0,.95)
      strap(b,[x-.2,-.66,face-.02],[x+.2,-.66,face-.02],.022,0xb69f82,.008,.32)
      strap(b,[x-.2,-.88,face-.02],[x+.2,-.88,face-.02],.022,0xb69f82,.008,.7)
      plate(b,x-.1,-.54,face-.02,427+i)
      caption(b,[x+.08,-.54,face-.02],.12,.024,['РАЦИОН','ПОСУДА'][i],'light')
    }
    extrusion(b,[-w*.5+.038,.24,.186],1.55,true,.05)
    page(b,[.375,.505,face+.001],.075,.1,.03,menu(),.008,1)
  })
}

function menu(){
  return paper('Zvezda menu card',210,280,g=>{
    g.fillStyle='#f5f2e6';g.fillRect(0,0,210,280)
    g.fillStyle='#9a3324';g.fillRect(0,0,210,30);g.fillStyle='#f7f3e8';g.textAlign='center';g.font='bold 19px Helvetica';g.fillText('МЕНЮ  •  ДЕНЬ 4',105,22)
    g.textAlign='left';g.fillStyle='#24282c'
    const rows=['*Завтрак','Творог с орехами','Хлеб бородинский','Кофе с молоком','*Обед','Борщ с мясом','Судак в томате','Сок яблочный','*Ужин','Говядина, пюре','Чернослив','Чай с лимоном']
    for(const [i,t] of rows.entries()){const s=t.startsWith('*');g.font=(s?'bold ':'')+'17px Helvetica';g.fillText(s?t.slice(1):t,s?12:24,54+i*19,180)}
  })
}
