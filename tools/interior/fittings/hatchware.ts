import {Color,Matrix4,Vector3} from 'three'
import {Build,TAU,type Finish,type Paint,type Rect,type XYZ} from '../mesh'
import {label} from '../atlas'
import {cover,metal as m} from './mechanical'
import {cap,head,pin,spot,stud} from './small'
import {annulus} from './rings'
import {sheet} from './flexible'
import {inscription,legend} from './markings'
import type {RoomId} from '../../../src/station/layout'

// Parts of the androgynous and probe docking ports of the Russian segment,
// after ISS009-E-18531, ISS036-E-009184 and ISS030-E-050953: a cream sheet
// metal fairing, the machined sealing land with two rubber cords, and a
// row of yellow spring clamps strung together by an orange elastic.
export const enamel=0xd8d3c4,land=0xc3c5c2,warm=0xc9b898,cord=0x7d3a26,amber=0xe2ad0c,webbing=0xc4731d
export const railBlue=0x8b9fb0
export const cyrillic:Partial<Record<RoomId,string>>={zarya:'ЗАРЯ',zvezda:'ЗВЕЗДА',rassvet:'РАССВЕТ',poisk:'ПОИСК',nauka:'НАУКА',prichal:'ПРИЧАЛ'}
const sides=[-1,1]
type Turn=[r:number,z:number][]

// A smooth turned surface of the fixed structure, listed from the outside
// inwards with its face towards the cabin. Break the path at every corner
// that should stay sharp. Each piece has its own patch of the light map.
export function revolve(b:Build,path:Turn,color:Paint,finish:Finish='metal',n=96){
  b.lining(path.map(([r,z])=>Array.from({length:n},(_,i):XYZ=>{
    const a=TAU*i/n
    return [r*Math.cos(a),r*Math.sin(a),z]
  })),color,finish,finish==='machined'?{feed:path.map(([r,z])=>.3+r*.7+z*.3)}:{})
}

/** Ports are pressed flat where a transfer compartment is short. Keep the
 * hardware bolted to them round, and low enough for trailing feet to pass.
 * X points outwards, Y along the ring. */
export function mount(b:Build,angle:number,r:number,z:number,slope:[dr:number,dz:number],draw:()=>void){
  const depth=new Vector3().setFromMatrixColumn(b.matrix,2).length()
  b.at([0,0,0],()=>b.local(new Matrix4().makeScale(1,1,1/Math.sqrt(depth)).setPosition(r,0,z),()=>
    b.at([0,0,0],draw,[0,-Math.atan2(slope[1]*Math.sqrt(depth),slope[0]),0])),[0,0,angle])
}
export const flat:[number,number]=[1,0]
export const dish:[number,number]=[.058,.0255]

// The clamp swings its jaw over the edge of a hatch cover. The drum holds
// a coil spring, and the button on top releases it.
function clamp(b:Build){
  b.box([-.001,0,.0018],[.024,.03,.0035],m.aluminum,'metal')
  stud(b,[0,.002,.0035],.0108,.0105,m.nickel,'metal',11,.98)
  stud(b,[0,.002,.008],.0123,.0013,m.silver,'metal',11,.93)
  cover(b,[-.001,-.004,.0175],.017,.031,.0045,amber,'paint',.006)
  b.box([-.0095,-.007,.0135],[.0035,.022,.01],amber,'paint')
  stud(b,[0,.003,.0175],.0074,.0088,amber,'paint',10,.86)
  stud(b,[0,-.016,.0175],.0033,.0025,m.silver,'metal',7)
  b.rod([.001,-.018,.0125],[-.004,-.031,.0085],.0021,m.silver,'metal',5)
}

/** Yellow clamps around the inner shelf and the elastic between them. */
export function clamps(b:Build,count:number,r:number,z:number,skip:(i:number)=>boolean=()=>false){
  for(let i=0;i<count;i++){
    const a=TAU*(i+.5)/count
    if(skip(i))continue
    mount(b,a,r,z,flat,()=>clamp(b))
    if(skip((i+1)%count))continue
    // Each length is gathered at a snap hook. It hangs a little slack.
    const step=TAU/count,at=(t:number,sag:number,lift:number):XYZ=>{
      const q=a+step*t
      return [(r-sag)*Math.cos(q),(r-sag)*Math.sin(q),z+lift]
    }
    const from=.024/r/step,to=1-.034/r/step
    b.cable([at(from,.002,.009),at(.36,.0068,.0065),at(.62,.0072,.006),at(to-.1,.004,.007)],.0031,webbing,'soft',5,4)
    b.rod(at(to-.12,.0042,.007),at(to,.003,.0085),.002,m.silver,'metal',4)
    b.rod(at(from-.03,.0015,.0095),at(from+.03,.0024,.0088),.0037,0xd98a36,'soft',5)
  }
}

// One of the hooks that draw two docking rings together, seen through a
// window in the fairing with its hex drive.
export function hook(b:Build,mirror=1){
  cover(b,[0,0,.0009],.021,.099,.0012,m.black,'rubber',.0095)
  b.rod([0,-.036*mirror,.0045],[0,.021*mirror,.0045],.0045,m.nickel,'metal',7)
  b.rod([0,.021*mirror,.0045],[0,.036*mirror,.0045],.0058,m.silver,'metal',6)
  stud(b,[0,-.036*mirror,.0009],.0072,.0092,m.aluminum,'metal',8,.9)
}

// Guide paddles either side of a latch arm.
export function paddles(b:Build){
  cover(b,[0,0,.004],.066,.06,.005,m.aluminum,'metal',.006)
  for(const s of sides){
    b.box([.001,s*.0225,.025],[.062,.0115,.044],enamel,'paint',.0052)
  }
  b.box([-.006,0,.0185],[.047,.0125,.0135],m.nickel,'metal',.003)
  b.rod([.014,-.018,.0205],[.014,.018,.0205],.0067,m.silver,'metal',12)
  b.fitting('Latch arm',[0,0,.02],.066,.06,()=>b.at([0,0,-.02],()=>b.detail(()=>{
    b.rod([-.026,-.014,.022],[-.026,.014,.022],.0038,m.aluminum,'metal',8)
    b.rod([-.029,0,.0205],[-.044,0,.0125],.0044,m.silver,'metal',8)
    for(const x of [-.021,.02])for(const s of sides)head(b,x,s*.0245,.0036,.003)
  })))
}

/** Cover over the hatch drive. A crank fits the socket. */
export function drive(b:Build){
  b.box([.006,0,.023],[.094,.108,.052],0xe0ded5,'paint',.011)
  b.box([.047,0,.012],[.025,.127,.02],0xd2cfc3,'paint',.005)
  annulus(b,[-.002,.004,.0535],.0215,.0125,.009,m.nickel,'metal',24)
  b.disc([-.002,.004,.0472],.0128,.003,m.gun,'metal',20)
  b.disc([-.002,.004,.0496],.0061,.005,m.silver,'metal',6)
  b.fitting('Hatch drive legend',[0,0,.05],.1,.11,()=>b.at([0,0,-.05],()=>b.detail(()=>{
    b.at([-.034,.004,.0494],()=>legend(b,[0,0,0],.05,.0105,'ОТКР  ↔  ЗАКР'),[0,0,Math.PI/2])
    for(const s of sides){
      head(b,.05,s*.056,.0222,.0042)
      head(b,-.029,s*.043,.0484,.0036)
    }
  })))
}

/** Switch reporting that the hatch is home, with its moulded lead. */
export function sensor(b:Build,lead:XYZ[]){
  cover(b,[0,0,.022],.048,.066,.023,0xa8abaa,'paint',.005)
  b.rod([0,.033,.0115],[0,.047,.0115],.0098,m.nickel,'metal',12)
  b.rod([0,.047,.0115],[0,.066,.0115],.0084,0x9a8560,'metal',12)
  b.cable([[0,.064,.0115],...lead],.0038,m.ceramic,'rubber',lead.length*4,5)
  b.detail(()=>{
    b.at([0,-.004,.0224],()=>inscription(b,[0,0,0],.043,.021,['*ДАТЧИК','КРЫШКИ'],0xd2d1c8),[0,0,-Math.PI/2])
    for(const s of sides)head(b,s*.017,-.027,.022,.003)
  })
}

// Handrails in the Russian modules are pale blue tube on cast feet, with
// pairs of yellow rings at each end. A long one is close enough to a
// visitor's hand for the bend to need a proper radius.
export function grip(b:Build,span:number,height=.052,r=.0125,tint:Paint=railBlue,bands=true){
  const half=span*.5,k=Math.min(height*.8,half*.4)
  for(const s of sides){
    cap(b,[s*half,0,0],.036,.047,.0065,tint,'paint',.0022)
    stud(b,[s*half,0,.0062],r*1.42,.0065,tint,'paint',12,.78)
    b.cable([[s*half,0,.007],[s*half,0,height-k],[s*(half-.12*k),0,height-.42*k],[s*(half-.42*k),0,height-.11*k],[s*(half-k),0,height]],r,tint,'paint',7,10)
    b.fitting('Handrail foot',[s*half,0,0],.04,.05,()=>b.at([-s*half,0,0],()=>b.detail(()=>{
      for(const t of sides)pin(b,s*(half+.0115),t*.0165,.0064,.0036,t)
      if(bands)for(const j of [.004,.019]){
        const ring=(x:number)=>Array.from({length:10},(_,i):XYZ=>[s*(half-k-x),(r+.0006)*Math.cos(TAU*i/10),height+(r+.0006)*Math.sin(TAU*i/10)])
        b.loft(s<0?[ring(j),ring(j+.0085)]:[ring(j+.0085),ring(j)],amber,'paint')
      }
    })))
  }
  b.rod([-half+k,0,height],[half-k,0,height],r,tint,'paint',10)
}

/** Thin plate or tag that follows the inside of a round passage. Its text
 * is upright for whoever looks in from the near side. */
export function wrapped(b:Build,angle:number,z:number,r:number,w:number,h:number,color:Paint,finish:Finish,ink?:Rect,[dx,dy]:[number,number]=[0,0]){
  sheet(b,6,1,(u,v)=>{
    const a=angle+(u-.5)*w/r
    return [r*Math.cos(a)+dx,r*Math.sin(a)+dy,z-(v-.5)*h]
  },color,finish,ink)
}

// P-clamp over a cable that lies on the surface.
export function clip(b:Build,at:XYZ,r:number,angle=0){
  b.at(at,()=>{
    b.rod([0,-.0045,r],[0,.0045,r],r+.0016,m.gun,'rubber',10)
    b.box([r+.0055,0,.0014],[.014,.009,.0022],m.nickel,'metal')
    head(b,r+.0068,0,.0024,.0027)
  },[0,0,angle])
}

/** Quilted sleeve between two pressure rings, with sewn seams, a laced hem
 * and the loads carried through it. Z runs from the near ring to -length. */
export function sleeve(b:Build,length:number,r:number,{tint=0xb06a2b,joint=false,cables=true,dx=0,dy=0,name=''}:
  {tint?:Paint;joint?:boolean;cables?:boolean;dx?:number;dy?:number;name?:string}={}){
  const l=length,off=(z:number):[number,number]=>[-dx*z/l,-dy*z/l]
  const turn=(path:Turn,color:Paint,finish:Finish='machined')=>{
    const n=96
    b.lining(path.map(([d,z])=>Array.from({length:n},(_,i):XYZ=>{
      const a=TAU*i/n,[x,y]=off(z)
      return [d*Math.cos(a)+x,d*Math.sin(a)+y,z]
    })),color,finish,finish==='machined'?{feed:path.map(([d,z])=>.45+z*.3+d*.3)}:{})
  }
  // The cloth is set back so that legs have the room the bore allows.
  const collar=Math.min(.041,l*.12),back=r+.0245
  turn([[r+.0008,0],[r+.0008,-collar]],land)
  turn([[r+.0008,-collar],[back,-collar-.001]],m.nickel,'metal')
  turn([[back,-l+collar+.001],[r+.0008,-l+collar]],m.nickel,'metal')
  turn([[r+.0008,-l+collar],[r+.0008,-l]],land)
  // Each cut edge meets its own retaining land on the same ring
  // of vertices. Even a submillimetre gap let a distant reduction
  // replace one side with a longer chord and expose the far room.
  const hem=collar+.001
  const spans:[number,number][]=joint?[[-hem,-l*.5+.031],[-l*.5-.031,-l+hem]]:[[-hem,-l+hem]]
  const panels=8,columns=96
  for(const [k,[z0,z1]] of spans.entries()){
    const rows=Math.max(5,Math.round((z0-z1)/.034))
    const cloth=Array.from({length:rows+1},(_,j)=>{
      const v=j/rows,z=z0+(z1-z0)*v,[x,y]=off(z)
      return Array.from({length:columns},(_,i):XYZ=>{
        const a=TAU*i/columns,u=i/columns*panels%1
        const loft=Math.sin(Math.PI*u)**.4*Math.sin(Math.PI*Math.min(1,Math.max(0,v)))**.4
        const crease=.0011*Math.sin(41*a+9*v+k)+.0009*Math.sin(23*a-14*v)
        const d=j===0||j===rows?back:back-.0004-loft*(.0094+crease)
        return [d*Math.cos(a)+x,d*Math.sin(a)+y,z]
      })
    })
    b.lining(cloth,tint,'soft',{cuts:Array.from({length:panels},(_,i)=>i*columns/panels),stitched:true})
  }
  if(joint){
    // The two ends slide beneath separately packed pressure rings.
    // Turn the gasket outward under each of their shoulders.
    turn([[back,.003],[r+.0008,0]],cord,'rubber')
    turn([[r+.0008,-l],[back,-l-.003]],cord,'rubber')
    // The two docking rings meet here. Bolts and seal are left exposed.
    const c=-l*.5
    turn([[back,c+.031],[r+.0085,c+.029],[r+.0085,c+.0022]],land)
    turn([[r+.0085,c+.0022],[r+.0105,c+.0012],[r+.0105,c-.0012],[r+.0085,c-.0022]],cord,'rubber')
    turn([[r+.0085,c-.0022],[r+.0085,c-.029],[back,c-.031]],land)
  }
  b.fitting('Hatch sleeve',[0,0,-l*.5],2*r,2*r,()=>b.at([0,0,l*.5],()=>b.detail(()=>{
    const at=(a:number,d:number,z:number):XYZ=>{const [x,y]=off(z);return [d*Math.cos(a)+x,d*Math.sin(a)+y,z]}
    const inward=(a:number,d:number,z:number,draw:()=>void)=>{
      const n=new Vector3(-Math.cos(a),-Math.sin(a),0)
      b.face(at(a,d,z),n,new Vector3(0,0,1),draw)
    }
    for(const [z0,z1] of spans){
      for(let i=0;i<panels;i++){
        const a=TAU*i/panels
        b.cable([at(a,back-.0023,z0-.004),at(a,back-.0023,(z0+z1)/2),at(a,back-.0023,z1+.004)],.0021,new Color(tint).multiplyScalar(.72),'soft',2,4)
      }
      for(const z of [z0-.0125,z1+.0125])for(let i=0;i<32;i++)if(i%4){
        const a=TAU*i/32
        inward(a,back-.0058,z,()=>{
          spot(b,[0,0,.0006],.0046,m.nickel,'metal',8)
          spot(b,[0,0,.001],.0021,m.black,'rubber',6)
        })
      }
    }
    for(let i=0;i<24;i++)for(const z of [-collar*.5,-l+collar*.5])inward(TAU*(i+.5)/24,r+.0008,z,()=>pin(b,0,0,0,.0043,i))
    if(joint)for(let i=0;i<16;i++)inward(TAU*(i+.5)/16,r+.0085,-l*.5,()=>{
      for(const s of sides){
        stud(b,[0,s*.0165,0],.0056,.0032,m.silver,'metal',6,.85)
        spot(b,[0,s*.0165,.0035],.0024,m.gun,'metal',6)
      }
    })
    if(name){
      // Sewn to the middle of one panel, where the wadding stands highest.
      const a=-3*Math.PI/8,z=(spans[0][0]+spans[0][1])/2,d=back-.0126
      wrapped(b,a,z,d,.134,.029,0xe8e4d6,'soft',undefined,off(z))
      wrapped(b,a,z,d-.0006,.119,.02,0xffffff,'print',label(name,'#f0efe5','#171b20',Math.min(256,13*name.length+16),28),off(z))
    }
  })))
  if(cables)for(const s of sides){
    // Power and data cross every hatch in short bundles, plugged into a
    // bulkhead at each side so that the hatch could be closed in minutes.
    const d=r-.0165
    for(let i=0;i<3;i++){
      const a=(s>0?0:Math.PI)+(i-1)*.034,e=.031
      const p=(q:number,z:number):XYZ=>{const [x,y]=off(z);return [q*Math.cos(a)+x,q*Math.sin(a)+y,z]}
      b.cable([p(r-.004,-.021-i*.004),p(d,-e-.013),p(d,-.09),p(d+.001*(i-1),-l*.36),p(d,-l*.64),p(d,-l+.09),p(d,-l+e+.013),p(r-.004,-l+.021+i*.004)],
        [.0073,.0092,.0061][i],[0x2a2d2f,m.ceramic,0x494d4e][i],'rubber',22,8)
    }
    b.fitting('Hatch jumpers',[s*(r-.01),0,-l*.5],.1,l,()=>b.at([-s*(r-.01),0,l*.5],()=>b.detail(()=>{
      const a=s>0?0:Math.PI
      for(const z of [-.115,-l*.5+.06,-l+.115]){
        const [x,y]=off(z)
        b.box([s*(r-.0145)+x,y,z],[.031,.052,.017],0x3c4042,'rubber',.004)
        b.box([s*(r-.0315)+x,y,z],[.002,.03,.008],m.nickel,'metal')
      }
      for(const z of [-.019,-l+.019]){
        const [x,y]=off(z),n=new Vector3(-Math.cos(a),0,0)
        b.face([s*(r+.0004)+x,y,z],n,new Vector3(0,0,1),()=>{
          b.box([0,0,.003],[.064,.027,.006],m.nickel,'metal',.002)
          for(const k of [-1,0,1])b.disc([k*.0165,0,.0085],.0079,.009,m.aluminum,'metal',10)
        })
      }
    })))
  }
}

/** Pressure equalisation valve bolted to the wall beside a hatch. */
export function valve(b:Build,at:XYZ,angle=0){
  b.at(at,()=>b.fitting('Equalisation valve',[0,0,0],.27,.2,()=>{
    cover(b,[.03,.004,.004],.236,.118,.006,0x54705a,'paint',.012)
    b.box([.083,.012,.043],[.105,.093,.074],0x8a8f90,'paint',.013)
    b.rod([-.084,.008,.043],[.034,.008,.043],.029,m.aluminum,'metal',24)
    b.rod([-.052,.008,.043],[-.036,.008,.043],.037,m.nickel,'metal',24)
    b.rod([.012,.008,.043],[.026,.008,.043],.036,m.silver,'metal',24)
    b.rod([-.02,.03,.055],[-.02,.066,.071],.014,m.aluminum,'metal',14)
    b.rod([-.02,.064,.07],[-.02,.103,.087],.0185,0x2b6a37,'paint',18)
    b.at([-.099,.008,.043],()=>{
      b.disc([0,0,0],.031,.02,0x8f4a22,'polymer',24)
      b.disc([0,0,.0125],.013,.009,m.nickel,'metal',10)
      b.detail(()=>{for(let i=0;i<8;i++){
        const a=i*TAU/8
        b.rod([.031*Math.cos(a),.031*Math.sin(a),-.0105],[.031*Math.cos(a),.031*Math.sin(a),.0105],.0066,0x9a5328,'polymer',8)
      }})
    },[0,-Math.PI/2,0])
    b.cable([[.126,-.02,.041],[.153,-.031,.043],[.171,-.055,.031],[.176,-.097,.013],[.171,-.155,.004]],.0058,m.ceramic,'rubber',18,7)
    b.detail(()=>{
      inscription(b,[.083,.017,.0806],.077,.046,['*ПРОВЕРЬ','*ЗАГЛУШКУ КВД'],0xdcb11d)
      for(const x of sides)for(const y of sides){
        head(b,.03+x*.108,.004+y*.049,.004,.0043)
        head(b,.083+x*.043,.012+y*.037,.08,.0032)
      }
      for(let i=0;i<6;i++){
        const a=TAU*(i+.5)/6
        b.rod([-.054,.008+.031*Math.cos(a),.043+.031*Math.sin(a)],[-.033,.008+.031*Math.cos(a),.043+.031*Math.sin(a)],.0039,m.gun,'metal',6)
      }
      b.rod([.119,-.013,.041],[.133,-.026,.041],.0105,m.nickel,'metal',12)
      clip(b,[.175,-.121,.001],.0058)
    })
  }),[0,0,angle])
}
