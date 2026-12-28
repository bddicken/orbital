import {Matrix4} from 'three'
import {Build,type Paint,type XYZ} from '../mesh'
import {cover,led,metal as m,screw} from './mechanical'
import {label} from '../atlas'
import {sheet} from './flexible'
import {annulus,turned} from './rings'
import {cameraBody} from './camera-body'
import {glass,knurl} from './telephoto'
import {inscription,sides,skein,strap,tan} from './service-wall'

const body=0x232426,ink=0x141516,foam=0x3d3e3d

interface Optic {
  length:number
  // Radius of each machined section from the rear cap to the hood.
  profile:[r:number,z:number][]
  rubber:[z:number,h:number,r:number][]
  trim:[z:number,r:number,tint:Paint][]
  front:number
  foot?:number
  tag:string
  // Plain stretch of the barrel that carries the paper tag.
  mark:number
}
const optics:Record<string,Optic>={
  tele:{length:.395,profile:[[.034,0],[.036,.018],[.044,.03],[.045,.075],[.052,.095],[.053,.17],[.066,.215],[.0785,.255],[.08,.3],[.08,.395]],
    rubber:[[.055,.026,.046],[.13,.052,.0545],[.275,.018,.081]],trim:[[.092,.0525,0xb8984e],[.204,.0635,m.gun],[.252,.079,0xb8984e]],front:.074,foot:.15,tag:'400 / 2,8',mark:0.345},
  long:{length:.325,profile:[[.033,0],[.035,.016],[.042,.028],[.043,.12],[.049,.145],[.05,.225],[.056,.25],[.058,.325]],
    rubber:[[.07,.05,.0442],[.185,.056,.0512]],trim:[[.133,.047,0xa7302a],[.24,.0545,m.gun]],front:.053,foot:.13,tag:'80–400',mark:0.29},
  zoom:{length:.205,profile:[[.032,0],[.034,.014],[.039,.024],[.04,.085],[.0425,.1],[.0425,.165],[.046,.178],[.047,.205]],
    rubber:[[.052,.032,.0412],[.132,.044,.0437]],trim:[[.093,.0418,0xb8984e]],front:.0425,tag:'70–200',mark:0.19},
  wide:{length:.128,profile:[[.031,0],[.033,.012],[.039,.02],[.04,.06],[.0425,.07],[.045,.128]],
    rubber:[[.044,.02,.0411],[.087,.022,.0445]],trim:[[.066,.0422,0xb8984e]],front:.041,tag:'24–70',mark:0.114},
  prime:{length:.082,profile:[[.031,0],[.033,.01],[.036,.016],[.0365,.073],[.034,.082]],
    rubber:[[.038,.026,.0378]],trim:[[.018,.0368,0xc9c9c2]],front:.028,tag:'50 / 1,4',mark:0.0665},
  macro:{length:.15,profile:[[.031,0],[.033,.012],[.038,.02],[.0385,.08],[.041,.092],[.041,.15]],
    rubber:[[.055,.044,.0396]],trim:[[.088,.0405,0x9a9c99],[.118,.0414,m.gun]],front:.034,tag:'105 МАКРО',mark:0.135},
}
// A lens standing on its rear cap with the front element toward +Z.
// Both ribbed rings and the bright trim are separate from the barrel.
export function optic(b:Build,kind:keyof typeof optics,capped=false){
  const {length:l,profile,rubber,trim,front,foot}=optics[kind]
  turned(b,[0,0,0],[...profile,[front+.0025,l],[front,l-.012],[front*.96,l-.03],[.0001,l-.03]],body,'polymer',30)
  b.disc([0,0,-.004],.0345,.011,ink,'polymer',30)
  for(const [z,h,r] of rubber)knurl(b,[0,0,z],r,h,Math.round(r*520))
  for(const [z,r,tint] of trim)annulus(b,[0,0,z],r+.0012,r-.002,.0026,tint,'metal',26)
  if(capped){
    b.disc([0,0,l-.002],front+.002,.007,ink,'polymer',34)
    b.box([0,0,l+.002],[front*1.35,front*.5,.0025],0x2f3032,'polymer',.001)
  }else glass(b,[0,0,l-.03],front*.94,front*.17)
  if(foot){
    annulus(b,[0,0,foot+.01],.0565,.046,.02,ink,'anodized',30)
    b.box([.062,0,foot],[.022,.024,.019],ink,'anodized',.003)
    b.box([.074,0,foot+.012],[.009,.032,.082],ink,'anodized',.002)
    b.rod([0,.052,foot],[0,.071,foot],.0085,m.gun,'polymer',16)
  }
}

// A lens on the wall, upright or tipped over, in a moulded cup and under
// two webbing straps. Local +Y is the optical axis.
export function stowedLens(b:Build,p:XYZ,kind:keyof typeof optics,angle:number,serial:number,capped=true){
  const {length:l,profile}=optics[kind]
  const widest=Math.max(...profile.map(([r])=>r)),z=widest+.012
  b.at(p,()=>{
    b.at([0,-l*.5,z],()=>optic(b,kind,capped),[-Math.PI/2,0,.5*serial])
    // Moulded cup at the mount and a split saddle beneath the front bell.
    b.at([0,-l*.5-.012,z],()=>{
      turned(b,[0,0,0],[[.044,-.012],[.046,.032],[.042,.034],[.037,.032],[.037,-.002],[.0001,-.002],[.0001,-.012]],foam,'rubber',26)
      // The cup is tipped ninety degrees. Positive local Y points
      // back into the felt, toward the support behind the lens.
      b.box([0,z*.62,.01],[.05,z*.86,.034],foam,'rubber',.004)
    },[-Math.PI/2,0,0])
    const sectionAt=(y:number)=>{
      const h=y+l*.5
      const i=Math.max(1,profile.findIndex(([,v])=>v>=h)),[r0,z0]=profile[i-1],[r1,z1]=profile[i]
      return r0+(r1-r0)*Math.min(1,(h-z0)/Math.max(1e-6,z1-z0))
    }
    const spots=l>.16?[-.17*l,.3*l]:[l>.1?.08*l:-.1*l]
    for(const [i,y] of spots.entries()){
      // Clear the ribbed rings and bright trim under the webbing.
      const h=y+l*.5,reach=.016
      const r=Math.max(sectionAt(y-reach),sectionAt(y+reach),...optics[kind].rubber.filter(([c,d])=>Math.abs(c-h)<d*.5+reach).map(([,,q])=>q+.001),
        ...optics[kind].trim.filter(([c])=>Math.abs(c-h)<reach).map(([,q])=>q+.0014))+.0024
      const path:XYZ[]=[[-widest-.026,y,0]]
      for(let k=0;k<=8;k++){
        const a=Math.PI*(1.06-k*1.12/8)
        path.push([r*Math.cos(a),y,z+r*Math.sin(a)])
      }
      path.push([widest+.026,y,0])
      strap(b,path,l>.3?.025:.02,i%2?0x2c2d2e:tan,false,i===0?.44:0)
    }
    const {mark,tag}=optics[kind],r=sectionAt(mark-l*.5)+.0007,half=.021/r
    sheet(b,6,1,(u,v)=>{
      const a=.3+(2*u-1)*half
      return [r*Math.sin(a),mark-l*.5+(v-.5)*.0125,z+r*Math.cos(a)]
    },0xffffff,'print',label(tag,'#e8e5da','#1b1c1e',105,31))
  },[0,0,angle])
}

// Compact video camera seen from its left side, lens to the left. The
// folded screen, tape door and finder are fitted to a stepped shell.
function camcorder(b:Build){
  const shell=0x2b2d30,trim=0x52575a
  b.box([.012,0,.034],[.15,.082,.066],shell,'polymer',.012)
  b.box([.02,-.004,.0665],[.112,.066,.012],0x1f2123,'polymer',.004)
  cover(b,[.02,-.004,.0732],.1,.055,.0015,trim,'polymer',.004)
  b.at([-.062,.004,.034],()=>{
    turned(b,[0,0,0],[[.034,-.01],[.034,.02],[.037,.026],[.037,.05],[.034,.052],[.031,.048],[.026,.03],[.0001,.03]],0x17191a,'polymer',28)
    b.box([0,0,.056],[.078,.062,.014],0x17191a,'polymer',.005)
    b.box([0,0,.0635],[.064,.046,.001],m.black,'rubber')
    glass(b,[0,0,.0585],.024,.005,24)
    knurl(b,[0,0,.034],.0385,.013,52)
  },[0,-Math.PI/2,0])
  for(const x of [-.036,.062])b.box([x,.054,.034],[.014,.034,.02],shell,'polymer',.004)
  b.box([.013,.073,.034],[.118,.014,.024],shell,'polymer',.006)
  b.rod([.06,.035,.034],[.116,.043,.034],.0135,0x1b1d1f,'polymer',18)
  b.rod([.112,.0425,.034],[.127,.0446,.034],.0175,0x151617,'rubber',18)
  b.box([.099,-.012,.034],[.028,.052,.044],0x17191a,'polymer',.004)
  inscription(b,[.02,-.016,.0737],.05,.012,['*HDV  1080i'],trim)
  b.detail(()=>{
    for(let i=0;i<4;i++)b.box([-.012+i*.015,.028,.0672],[.01,.006,.004],m.iron,'rubber',.001)
    b.disc([.081,.026,.0665],.0055,.004,0xb2372b,'polymer',14)
  })
}
// Two bodies in a machined cradle. A stills camera with its display
// toward the cabin and a video camera on its side share one strap rail.
export function cameraCradle(b:Build,at:XYZ){
  b.fitting('Camera cradle',at,.5,.2,()=>{
    cover(b,[0,0,.006],.46,.175,.008,m.deck,'metal',.006)
    b.box([0,-.073,.05],[.45,.007,.088],m.aluminum,'metal')
    b.box([0,-.066,.05],[.44,.008,.08],foam,'rubber')
    b.box([0,-.062,.092],[.45,.03,.005],m.aluminum,'metal',.002)
    for(const s of [-1,0,1])cover(b,[s*.223,-.02,.09],.006,.1,.088,m.aluminum,'metal',.001)
    for(const s of sides){
      if(s<0)b.at([s*.111-.012,.028,.054],()=>cameraBody(b,true,false))
      else b.at([.122,-.012,.006],()=>b.local(new Matrix4().makeScale(.82,.98,.98),()=>camcorder(b)))
      strap(b,[[s*.111-.098,.03,.008],[s*.111-.093,.03,.06],[s*.111-.068,.026,.084],[s*.111-.012,.024,.0885],[s*.111+.06,.026,.085],[s*.111+.093,.03,.06],[s*.111+.098,.03,.008]],.02,s<0?tan:0x2c2d2e,false,.3)
    }
    inscription(b,[0,.079,.0066],.13,.0125,['*ФОТО   •   ВИДЕО'],m.deck)
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*.219,t*.078,.006,.004)})
  })
}

function battery(b:Build,x:number,y:number,z:number,tint:Paint,level:number){
  b.at([x,y,z],()=>{
    b.box([0,0,.011],[.037,.056,.022],0x26282b,'polymer',.003)
    cover(b,[0,.004,.0232],.03,.03,.0012,tint,'paint',.001)
    b.detail(()=>{
      for(let i=0;i<4;i++)b.box([-.0085+i*.0057,-.02,.0222],[.0036,.0036,.0009],i<level?0x84c767:0x3b4540,i<level?'lamp':'polymer')
      b.box([0,.0265,.012],[.024,.003,.012],m.black,'rubber')
    })
  })
}
// Battery chargers with cells at different stages, held under one strap.
export function chargers(b:Build,at:XYZ,count=2){
  const w=count*.176
  b.fitting('Battery chargers',at,w+.09,.2,()=>{
    cover(b,[0,0,.004],w+.03,.186,.006,0x5a5e5a,'metal',.006)
    for(let k=0;k<count;k++)b.at([(k-(count-1)*.5)*.176,0,.004],()=>{
      b.box([0,0,.02],[.158,.142,.04],0x1d1f22,'polymer',.007)
      cover(b,[0,-.052,.0425],.146,.03,.003,m.gun,'polymer',.003)
      for(let i=0;i<3;i++){
        const x=-.05+i*.05
        cover(b,[x,.016,.0412],.044,.074,.002,m.black,'rubber',.002)
        if(i+k!==3)battery(b,x,.016,.041,[0x8ea7b2,0xb6b9b1,0xa9a07f][(i+k)%3],(i*2+k*3+1)%5)
        else b.detail(()=>{for(const s of [-1,0,1])b.box([x+s*.009,-.012,.0425],[.003,.01,.002],0xc7a862,'metal')})
        led(b,x,-.045,.0425,i+k!==3,i===k?0xe4b23d:0x7cc75d,.0034)
      }
      b.detail(()=>inscription(b,[0,-.0595,.0428],.09,.0085,['ЗАРЯД   ЗУ-'+(k+1)],m.gun))
      b.box([.05,-.076,.018],[.026,.014,.017],m.gun,'polymer',.003)
    })
    strap(b,[[-w*.5-.03,.062,.003],[-w*.5-.012,.062,.03],[-w*.5+.012,.062,.0485],[0,.062,.05],[w*.5-.012,.062,.0485],[w*.5+.012,.062,.03],[w*.5+.03,.062,.003]],.024,tan,false,.56)
    // Each supply lead has its own socket on the shared strip.
    for(let k=0;k<count;k++){
      const x=(k-(count-1)*.5)*.176+.05
      b.cable([[x,-.081,.022],[x,-.1,.028],[x-.03,-.118,.03],[x-.055,-.106,.024],[x-.075,-.085,.012]],.0036,m.black,'rubber',18,7)
      b.box([x-.075,-.083,.01],[.022,.017,.018],m.gun,'polymer',.002)
    }
  })
}

// Speedlight, filters in a slotted case and the spare memory cards.
export function photoAccessories(b:Build,at:XYZ){
  b.fitting('Photo accessories',at,.42,.2,()=>{
    cover(b,[-.105,0,.004],.205,.18,.006,0x858b80,'soft',.008)
    for(let i=0;i<4;i++){
      const x=-.171+i*.044
      b.at([x,-.004,.03],()=>{
        annulus(b,[0,0,.012],.034-i*.0015,.029-i*.0015,.006,m.gun,'anodized',28)
        b.disc([0,0,.0085],.029-i*.0015,.0016,[0x8d6a4a,0x6f7d79,0x3b4a5c,0x93a5a7][i],'instrumentGlass',28)
      },[0,1.02,0])
    }
    for(const y of [-.042,.032])strap(b,[[-.208,y,.004],[-.19,y,.05],[-.105,y,.062],[-.024,y,.05],[-.004,y,.004]],.012,0x2c2d2e,false)
    inscription(b,[-.105,-.077,.0045],.13,.0105,['*СВЕТОФИЛЬТРЫ'],0x858b80)
    // Flash head tilts on its foot.
    b.at([.066,-.02,.032],()=>{
      b.box([0,-.02,0],[.062,.096,.042],0x202124,'polymer',.006)
      b.box([0,-.016,.0215],[.04,.032,.0014],0x56605a,'instrumentGlass')
      b.box([0,-.077,-.025],[.04,.024,.021],foam,'rubber',.003)
      b.box([0,-.077,-.004],[.028,.018,.024],m.gun,'polymer',.002)
      b.at([0,.056,0],()=>{
        b.box([0,0,0],[.072,.052,.052],0x202124,'polymer',.006)
        cover(b,[0,0,.0268],.063,.038,.002,0xd6dad7,'polymer',.003)
        b.detail(()=>{for(let i=-4;i<=4;i++)b.box([0,i*.0038,.0272],[.06,.0008,.0008],0xaab1ae,'polymer')})
      },[-.26,0,0])
      b.detail(()=>{
        for(let i=0;i<4;i++)b.box([-.018+i*.012,-.047,.0215],[.008,.006,.003],0x44484b,'rubber')
      })
      strap(b,[[-.056,-.034,-.032],[-.034,-.034,.012],[-.025,-.034,.0245],[.025,-.034,.0245],[.034,-.034,.012],[.056,-.034,-.032]],.018,tan,false,.4)
    })
    // Card wallet: a hinged tray with eight cards.
    b.at([.17,-.006,0],()=>{
      b.box([0,0,.008],[.094,.124,.02],0x33383b,'polymer',.004)
      cover(b,[0,0,.0185],.086,.116,.002,0x22272a,'rubber',.003)
      for(let i=0;i<8;i++){
        if(i===5)continue
        const x=(i%2-.5)*.041,y=.041-Math.floor(i/2)*.0272
        cover(b,[x,y,.0208],.034,.0225,.0025,[0x2f6294,0x9b332b,0x30363a,0xb9bdb7][(i*3)%4],'polymer',.002)
        b.detail(()=>inscription(b,[x,y,.0214],.026,.009,['64 ГБ'],0xdedfd6))
      }
      b.rod([-.048,-.056,.015],[-.048,.056,.015],.0032,m.nickel,'metal',10)
    })
  })
}

export function photoCable(b:Build,at:XYZ){
  b.fitting('Release cable',at,.17,.17,()=>{
    b.box([0,0,.004],[.015,.132,.012],tan,'soft')
    skein(b,[0,0,.003],.066,.058,.0032,3,0x17181a,61,.35)
    b.disc([0,0,.004],.01,.02,m.gun,'polymer',14)
    b.cable([[.052,-.035,.008],[.074,-.062,.012],[.071,-.092,.011]],.0032,0x17181a,'rubber',10,6)
    b.rod([.071,-.09,.011],[.069,-.125,.011],.008,m.gun,'polymer',16)
    b.rod([.069,-.125,.011],[.0688,-.13,.011],.0045,0xb1372a,'polymer',12)
  })
}

// Deep lens hood stored on a peg, open end toward the cabin.
export function lensHood(b:Build,at:XYZ,r:number,depth:number){
  b.fitting('Lens hood',at,r*2.2,r*2.2,()=>{
    turned(b,[0,0,0],[[r*.95,.004],[r*.95,.02],[r,.026],[r,depth-.006],[r+.004,depth-.003],[r+.004,depth],[r-.003,depth],[r-.0035,.03],[r*.88,.022],[r*.88,.004]],0x1e2022,'polymer',34)
    annulus(b,[0,0,depth*.55],r-.003,r-.008,.004,0x111213,'rubber',30)
    b.disc([0,0,.002],r*.97,.009,foam,'rubber',34)
    b.rod([0,0,0],[0,0,.04],.011,m.gun,'polymer',16)
    b.disc([0,0,.042],.021,.006,m.gun,'polymer',20)
    b.box([r*.72,-r*.72,depth*.55],[.017,.017,.02],m.gun,'metal',.003)
    b.cable([[-r-.02,-.01,.003],[-r*.6,-.006,depth+.006],[0,0,depth+.009],[r*.6,.006,depth+.006],[r+.02,.01,.003]],.0042,0x2a2b2c,'soft',24,7)
  })
}
// Moulded transport case with ribs, twin latches and folding handle.
export function hardCase(b:Build,at:XYZ,w:number,h:number,d:number,lines:string[],angle=0){
  const grey=0x7e8480
  b.fitting('Hard case',at,w,h,()=>b.at([0,0,0],()=>{
    b.box([0,0,d*.5-.001],[w,h,d+.002],grey,'polymer',.022)
    for(const s of [-1,0,1])for(const t of sides)b.box([s*w*.31,t*(h*.5+.001),d*.5],[.05,.012,d*.82],0x747a76,'polymer',.004)
    b.box([0,0,d*.62],[w+.007,h+.007,.012],0x3a3e3d,'rubber',.003)
    b.box([0,.012,d],[w*.84,h*.64,.014],0x878d89,'polymer',.006)
    cover(b,[0,-h*.225,d+.0082],w*.4,.05,.002,m.tape,'polymer',.004)
    inscription(b,[0,-h*.225,d+.0088],w*.37,.042,lines,0xe4e1d3,true)
    for(const s of sides){
      b.box([s*w*.31,h*.5+.004,d*.62],[.042,.02,.05],0x2a2d2e,'polymer',.004)
      b.box([s*w*.31,h*.5-.004,d+.004],[.034,.03,.012],0x2a2d2e,'polymer',.003)
    }
    for(const s of sides)b.box([s*.062,h*.34,d+.012],[.018,.022,.02],0x2a2d2e,'polymer',.003)
    b.rod([-.062,h*.34-.004,d+.024],[.062,h*.34-.004,d+.024],.0075,0x2a2d2e,'rubber',14)
    // Crossed straps hold it to the wall.
    for(const s of sides)strap(b,[[-w*.5-.022,-s*h*.32,0],[-w*.5-.004,-s*h*.31,d*.7],[-w*.44,-s*h*.27,d+.013],[w*.44,s*h*.27,d+.0135+s*.002],[w*.5+.004,s*h*.31,d*.7],[w*.5+.022,s*h*.32,0]],.024,0xd3c8ad,false,s>0?.3:0)
    b.detail(()=>{for(const s of sides)for(const t of sides)b.disc([s*w*.44,t*h*.42,d+.0005],.007,.003,0x2a2d2e,'polymer',10)})
  },[0,0,angle]))
}

// Friction arm with a super clamp at one end and a camera stud at the
// other. One knob locks all three joints.
export function clampArm(b:Build,at:XYZ,angle=0){
  const black=0x1b1c1e
  b.fitting('Clamp arm',at,.14,.32,()=>b.at([0,0,.03],()=>{
    for(const s of sides){
      b.rod([0,0,0],[s*.022,s*.115,0],.0095,black,'anodized',16)
      b.disc([s*.022,s*.115,0],.0135,.026,black,'polymer',18)
    }
    b.disc([0,0,-.024],.017,.02,foam,'rubber',16)
    b.disc([0,0,0],.018,.03,black,'polymer',22)
    b.disc([0,0,.019],.0155,.014,0x2b2d30,'rubber',12)
    b.disc([0,0,.0265],.0085,.003,m.nickel,'metal',16)
    b.rod([.022,.115,0],[.03,.146,0],.006,m.nickel,'metal',12)
    b.disc([.03,.147,0],.016,.012,black,'polymer',18)
    b.at([-.024,-.13,0],()=>{
      b.box([0,-.018,0],[.036,.05,.03],black,'metal',.004)
      b.box([.014,-.052,0],[.012,.03,.03],black,'metal',.003)
      b.box([-.018,-.046,0],[.01,.024,.03],black,'metal',.003)
      b.rod([-.028,-.046,0],[-.05,-.046,0],.005,m.nickel,'metal',12)
      b.box([-.052,-.046,0],[.008,.044,.012],m.gun,'metal',.003)
    })
    strap(b,[[-.05,.045,-.03],[-.02,.045,.004],[.008,.045,.0115],[.034,.045,.004],[.062,.045,-.03]],.018,tan,false)
  },[0,0,angle]))
}
