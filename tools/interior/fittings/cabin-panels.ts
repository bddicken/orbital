import {Color,Matrix4} from 'three'
import {Build,Random,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {engrave} from './engraving'
import {inscription} from './markings'
import {ssd305} from './ssd305'
import {amber,grip,railBlue} from './hatchware'
import {grille} from './service-panels'
import {cap,dash,head,spot,stud,wire} from './small'

// Removable ceiling and floor panels of the Russian modules, after
// ISS022-E-030598 in Zarya and iss066e129780 in Nauka: thin lids in a grey
// frame, each held by spring latches in white plates, with square sockets
// for restraints and an engraved number.
const larger=new Matrix4().makeScale(1.25,1.25,1.2)
const sides=[-1,1],bright=0xd9d9d2,edge=0x8d938f

/** Flush spring latch. A finger pushes the ribbed tongue aside. */
export function latch(b:Build,x:number,y:number,z:number,upright=true,tint:Paint=bright){
  b.at([x,y,z],()=>b.local(larger,()=>{
    cap(b,[0,0,0],.036,.054,.0024,tint,'metal',.0008)
    dash(b,0,0,.0026,.02,.033,0x1d2022,'rubber')
    cap(b,[0,.004,.0024],.0165,.0215,.0021,m.tungsten,'metal',.0007)
    for(let i=0;i<3;i++)dash(b,0,.004+(i-1)*.0055,.0047,.0125,.0014,0x2d3032,'metal')
    for(const s of sides)for(const t of sides)spot(b,[s*.0135,t*.0222,.0026],.0024,m.gun,'metal',6)
  }),[0,0,upright?0:Math.PI/2])
}
/** Socket for a camera arm or foot restraint, with a square throat. */
export function socket(b:Build,x:number,y:number,z:number,tint:Paint=bright){
  b.at([x,y,z],()=>b.local(larger,()=>{
    cap(b,[0,0,0],.043,.043,.0026,tint,'metal',.0009)
    dash(b,0,0,.0028,.0175,.0175,0x101213,'rubber')
    for(const [w,h,u,v] of [[.021,.002,0,.0098],[.021,.002,0,-.0098],[.002,.0176,.0098,0],[.002,.0176,-.0098,0]])dash(b,u,v,.003,w,h,m.nickel,'metal')
    for(const s of sides)for(const t of sides)spot(b,[s*.0158,t*.0158,.0028],.0026,m.gun,'metal',6)
  }))
}
/** Engraved plate with the number of the panel. */
export function plaque(b:Build,x:number,y:number,z:number,text:string,angle=0){
  b.at([x,y,z],()=>{
    cap(b,[0,0,0],.076,.034,.0014,0xaeb2ae,'paint',.0005)
    engrave(b,[0,0,.0017],text,0xaeb2ae,.0195,.057)
    for(const s of sides)spot(b,[s*.0325,0,.0016],.0021,m.gun,'metal',6)
  },[0,0,angle])
}
/** Folding ring let into a lid, for lifting it out. */
export function pull(b:Build,x:number,y:number,z:number){
  b.at([x,y,z],()=>{
    stud(b,[0,0,0],.0265,.0021,m.nickel,'metal',18,.9)
    spot(b,[0,0,.0023],.0195,0x17191a,'rubber',18)
    wire(b,[0,-.001,.0035],.0148,.0021,m.silver,'metal',16)
    b.box([0,.0155,.0032],[.0155,.0062,.0042],m.aluminum,'metal')
  })
}
/** Hook-and-loop squares where crews park their tools. */
export function hooks(b:Build,x:number,y:number,z:number,w:number,h:number,tint:Paint=0xd3cdbb){
  b.box([x,y,z+.0009],[w,h,.0018],tint,'soft')
}
/** Wire keeper that a strap is passed through. */
export function keeper(b:Build,x:number,y:number,z:number,upright=false){
  b.at([x,y,z],()=>{
    cap(b,[0,-.0135,0],.027,.0125,.0022,m.aluminum,'metal',.0007)
    b.cable([[-.0135,-.0135,.0045],[-.0135,.0105,.0065],[-.0105,.0135,.0068],[.0105,.0135,.0068],[.0135,.0105,.0065],[.0135,-.0135,.0045]],.0016,m.silver,'metal',12,5)
    for(const s of sides)spot(b,[s*.0085,-.0135,.0024],.002,m.gun,'metal',6)
  },[0,0,upright?Math.PI/2:0])
}
/** Slotted seat track between two rows of lids. */
export function track(b:Build,y:number,z:number,w:number){
  b.box([0,y,z],[w,.034,.02],0xa9ada9,'metal',.002)
  b.fitting('Seat track',[0,y,z],w,.034,()=>b.at([0,-y,-z],()=>b.detail(()=>{
    dash(b,0,y,z+.0103,w-.012,.0085,0x2c3032,'metal')
    const n=Math.round(w/.05)
    for(let i=0;i<=n;i++)spot(b,[(i/n-.5)*(w-.05),y,z+.0106],.0068,0x1b1e1f,'metal',8)
    for(let i=0;i<4;i++)for(const s of sides)head(b,(i-1.5)*w*.29,y+s*.0118,z+.01,.0034,i)
  })))
}
// A lid with a turned edge over its gasket.
function lid(b:Build,x:number,y:number,z:number,w:number,h:number,paint:Paint,depth=.019){
  b.box([x,y,z-depth*.5],[w+.007,h+.007,depth],0x2d302d,'rubber')
  cover(b,[x,y,z+.0032],w,h,.012,paint,'paint',.012)
}
function smoke(b:Build,x:number,y:number,z:number,paint:Paint){
  // Optical smoke detector, two to a compartment.
  b.fitting('Smoke detector',[x,y,z],.1,.1,()=>{
    stud(b,[0,0,0],.05,.007,0xb7bab5,'metal',24,.96)
    stud(b,[0,0,.007],.041,.024,0xe4e2d8,'polymer',24,.8)
    stud(b,[0,0,.031],.021,.007,0xe4e2d8,'polymer',16,.7)
    b.detail(()=>{
      for(let i=0;i<12;i++)b.at([0,0,0],()=>b.quad([.0412,-.004,.0125],[.0412,.004,.0125],[.0365,.0035,.025],[.0365,-.0035,.025],0x1c1f20,'rubber'),[0,0,i*Math.PI/6])
      stud(b,[.028,-.028,.0265],.0024,.0022,0xd33a25,'lamp',7)
      engrave(b,[0,-.064,.0005],'ИДЗ-2',paint,.0105)
      for(let i=0;i<3;i++)head(b,.0455*Math.cos(i*2.1+.4),.0455*Math.sin(i*2.1+.4),.0068,.003,i)
    })
  })
}
// The new LED panel sits in the old ceiling cutout. The pull bar and
// the electrical connector are fixed to the carrier, clear of the lens.
export function luminaire(b:Build,rail:Paint,power:number){
  const enamel=0xcac8b8
  b.fitting('Lamp housing',[0,0,.042],.54,.344,()=>{
    cover(b,[0,0,.008],.536,.329,.01,0x676965,'metal',.01)
    cover(b,[0,0,.014],.526,.317,.008,enamel,'paint',.009)
    b.at([0,-.126,.0134],()=>grip(b,.475,.088,.0135,rail,rail===railBlue))
    ssd305(b,[0,.017,.014],power,[1,.955,.879])
    b.detail(()=>{
      for(const s of sides){
        for(const t of sides)head(b,s*.249,t*.145,.0138,.0042,s+t)
        for(let j=0;j<5;j++){
          const x=s*(.124+j*.016)
          dash(b,x,.123,.0144,.008,.038,0x2d3331,'metal')
          dash(b,x+.002,.123,.0148,.002,.038,m.aluminum,'metal')
        }
      }
      cover(b,[0,.12,.0155],.081,.022,.002,m.aluminum,'metal',.002)
      inscription(b,[0,.12,.0162],.0494,.0105,['*ССД305'],0xbfc1bc)
      for(const s of sides)head(b,s*.034,.12,.0152,.0026)
      b.rod([-.212,.047,.03],[-.231,.047,.03],.0085,m.nickel,'metal',10)
      b.cable([[-.227,.047,.03],[-.248,.049,.03],[-.25,.089,.028],[-.23,.123,.029],[-.22,.122,.019]],.0045,0xe2dfd3,'rubber',12,6)
      b.disc([-.22,.122,.017],.011,.008,m.gun,'rubber',10)
    })
  })
}

interface Panel {w:number;h:number;i:number;seed:number;paint:Paint;code:number;rail:Paint;lamp:boolean;dense:boolean}
/** Fixed face of one ceiling bay, either side of its lamp or panel. */
export function ceilingPanel(b:Build,{w,h,i,seed,paint,code,rail,lamp,dense}:Panel){
  const r=new Random(seed)
  const side=w*.274,x0=w*.345,top=.0525
  for(const s of sides){
    const x=s*x0,open=!dense&&(i+s+4)%3===0
    const gate=open?h*.36:0
    lid(b,x,-gate/2,top-.0032,side,h*.945-gate,paint)
    if(open){
      b.at([x,h/2-gate/2-.012,.041],()=>grille(b,side,gate-.022))
    }
    b.fitting('Ceiling panel',[x,0,top],side,h,()=>b.at([-x,0,0],()=>b.detail(()=>{
      const y0=-gate/2,tall=h*.945-gate
      for(const t of sides){
        latch(b,x+side*.36*t,y0+tall*.5-.045,0)
        latch(b,x+side*.36*t,y0-tall*.5+.045,0)
      }
      socket(b,x-side*.08*s,y0-tall*.18,0)
      plaque(b,x+s*side*.12,y0+tall*.3,0,String(code+(s>0?1:0)))
      if(r.chance(.6))hooks(b,x+side*.22,y0+tall*r.range(-.1,.12),0,.032,.055)
      if(r.chance(.45))keeper(b,x-s*side*.34,y0+tall*.12,0,true)
      if(i%4===2&&s>0)engrave(b,[x,y0-tall*.36,.0004],'НЕ НАГРУЖАТЬ',paint,.0135,side*.6)
      if(i%5===1&&s<0)engrave(b,[x,y0-tall*.36,.0004],'ПРОВЕРЬ СЕТКУ ВЕНТ.',paint,.0115,side*.72)
    })))
    if(!lamp&&!dense)continue
    // Trim strips close the recess either side of the lamp.
    const u=s*(w*.345-side/2-.012)
    b.box([u,0,.0475],[.017,h*.985,.012],edge,'metal',.002)
  }
  if(!dense&&i%4===1)smoke(b,x0*.99,-h*.13,top,paint)
  if(lamp)b.fitting('Ceiling recess',[0,0,.043],w*.4,h,()=>b.detail(()=>{
    for(const t of sides){
      const y=t*h*.385
      cap(b,[0,y,0],w*.36,h*.155,.0032,paint,'paint',.0012)
      for(const s of sides){
        latch(b,s*w*.135,y,.0032,false)
        spot(b,[s*w*.168,y+t*h*.05,.0034],.0034,m.gun,'metal',6)
      }
      if(t>0)plaque(b,0,y,.0032,'СВ-'+(1+i))
      else for(let k=0;k<9;k++)b.at([(k-4)*.0185,y,.0034],()=>{
        dash(b,0,0,0,.0072,h*.075,0x14171a,'rubber')
        dash(b,.0028,0,.0004,.0016,h*.075,0xd6d3c5,'paint')
      })
    }
  }))
  else if(!dense){
    b.at([0,-h*.285,.0785],()=>grip(b,.31,.05,.0125,rail,rail===railBlue))
    b.fitting('Overhead rack',[0,0,.0785],.526,h*.876,()=>b.detail(()=>{
      for(const s of sides)for(const t of [-1,0,1])latch(b,s*.238,t*h*.34,0)
      plaque(b,0,h*.405,0,'ПТ-'+(10+i))
    }))
  }
}

/** Floor lids between two seat tracks. */
export function deckPanel(b:Build,{w,h,i,seed,paint,code,rail,dense}:Panel){
  const r=new Random(seed),main=w*.567,mode=dense?1:i%4,top=.0545
  const y1=h*.5-.0205
  track(b,y1,.0445,w-.02)
  const tall=h-.062,yc=-.0165,split=mode===1||mode===3
  const lids=split?[[yc+tall*.255,tall*.482],[yc-tall*.255,tall*.482]]:[[yc,tall]]
  for(const [y,s] of lids)lid(b,0,y,top-.0032,main-.012,s,paint)
  const sx=w*.37,sw=w*.175
  for(const s of sides)lid(b,s*sx,yc,.0593,sw-.006,mode===2?tall*.57:tall,paint)
  if(mode===2)for(const s of sides)for(const t of sides)
    b.at([s*sx,yc+t*tall*.395,.0415],()=>grille(b,sw-.006,tall*.185,0x9da093))
  if(split){
    // Pairs of opposing leaves capture the hinge pin over the reveal.
    b.rod([-main*.4,yc,top],[main*.4,yc,top],.0055,m.nickel,'metal',10)
    for(const k of [-.34,0,.34])for(const s of sides){
      const x=main*k+s*.015,y=yc+s*.016
      b.rod([x-.014,yc,top],[x+.014,yc,top],.0073,m.aluminum,'metal',10)
      b.box([x,y,top],[.028,.027,.004],m.aluminum,'metal')
    }
  }
  if(!dense){
    if(mode===0)b.at([0,yc,top],()=>grip(b,Math.min(.36,main*.42),.05,.0125,rail,rail===railBlue))
    for(const s of sides)if(mode!==2)b.at([s*sx,yc+(i%2?.19:-.19)*h,.0625],()=>grip(b,Math.min(.24,sw*.78),.046,.0115,rail,rail===railBlue))
  }
  b.fitting('Deck lids',[0,yc,top],w,h,()=>b.at([0,-yc,0],()=>b.detail(()=>{
    for(const [k,[y,s]] of lids.entries()){
      const near=split?1:2
      for(const t of sides){
        latch(b,t*(main*.5-.05),y+s*.5-.05,0)
        latch(b,t*(main*.5-.05),y-s*.5+.05,0)
        for(let j=1;j<near;j++)latch(b,t*(main*.5-.042),y,0,false)
        socket(b,t*main*.215,y+(split?0:s*.28),0)
      }
      if(split)pull(b,0,y+(k?-1:1)*s*.24,0)
      else for(const t of sides)pull(b,t*main*.215,y-s*.3,0)
      plaque(b,main*.33,y+s*.5-(split?.12:.16),0,'П'+(code+k))
      for(let j=0;j<4;j++)if(r.chance(.45))hooks(b,(j-1.5)*main*.16,y-(split?.09:.2)*s-(j%2?.012:0),0,.036,.036,0x59604f)
    }
    if(split)for(const k of [-.34,0,.34])for(const s of sides)
      head(b,main*k+s*.015,yc+s*.022,.0018,.0033,k+s)
    // The outer lids stand a little higher than the middle ones.
    const high=.0625-top
    for(const s of sides){
      const y=mode===2?0:tall*.42
      for(const t of sides)latch(b,s*sx,yc+t*(mode===2?tall*.24:y),high,false)
      if(mode===3)engrave(b,[s*sx,yc-tall*.08,high+.0004],s>0?'КАБЕЛИ':'ТРУБОПРОВОД',paint,.0125,sw*.7)
      else if(mode===0)socket(b,s*sx,yc+tall*.12,high)
      else if(mode===1)keeper(b,s*(sx+sw*.3),yc-tall*.1,high,true)
    }
    if(mode===0)engrave(b,[0,yc-tall*.44,.0004],'КРЫШКУ ОТКРЫВАТЬ ЗА КОЛЬЦА',paint,.0115,main*.6)
  })))
  if(mode===2&&!dense){
    // Spare restraint strap across the lid, buckled into two keepers.
    const y=yc-tall*r.range(-.02,.12),skew=tall*r.range(-.07,.07),tint=r.pick([amber,amber,0x55625b,0x3c5a78])
    const seam=new Color(tint).multiplyScalar(.58)
    const run=(t:number,sag:number,z:number):XYZ=>[t*main,y+skew*t*2+sag,z]
    const path=[run(-.44,0,.0065),run(-.2,.004,.0095),run(.12,-.003,.0085),run(.43,0,.0065)]
    b.fitting('Deck strap',[0,y,top],main,.05,()=>b.at([0,-y,0],()=>b.detail(()=>{
      for(const s of sides){
        const [x,v]=run(s*.455,0,0),[u,q]=run(s*.4,0,0)
        keeper(b,x,v,0,true)
        b.box([u,q,.0095],[.03,.031,.006],s>0?0x2a2d2e:m.nickel,s>0?'polymer':'metal',.0015)
      }
      for(let j=0;j<path.length-1;j++){
        const [x,v,z]=path[j],[x2,v2,z2]=path[j+1]
        b.quad([x,v-.0125,z],[x2,v2-.0125,z2],[x2,v2+.0125,z2],[x,v+.0125,z],tint,'soft')
        for(const e of sides)b.quad([x,v+e*.0095-.0008,z+.0003],[x2,v2+e*.0095-.0008,z2+.0003],[x2,v2+e*.0095+.0008,z2+.0003],[x,v+e*.0095+.0008,z+.0003],seam,'soft')
      }
    })))
  }
}
