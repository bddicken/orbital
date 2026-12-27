// Poisk's two EVA hatches. Local XY is the face of the lid, +Y zenith,
// and Z measures distance from the module axis. Dimensions at the pressure
// shell, handholds and standoffs follow IGOAL elements 265 and 272.
import {poiskHatchNumber,poiskHatchZ,modules,poiskPorts} from '../../src/station/layout'
import {rail,hold,type Run} from './russian-rails'
import {poiskGlass} from '../../src/station/poisk'
import {Fixture,Worksite,Y,aluminum,brass,champagne,charcoal,seal,silver,steel,tau,type XYZ} from './machine'

const cloth=0xdedbd0,twill=0xcfcbbd,blackened=0x434341,strip=0xefece0
const both=[-1,1]
const spokes=(n:number,fn:(a:number,i:number)=>void)=>{
  for(let i=0;i<n;i++)fn(tau*i/n,i)
}

// Several folds of the insulation turn down against the curved opening
// in the fixed shell. Sink the outer skirt all the way through its edge.
function cuff(b:Fixture,side:number){
  const section=[
    [.609,1.077,0],[.602,1.131,.84],[.588,1.151,1],[.56,1.167,.88],[.54,1.174,.64],
    [.53,1.173,.3],[.526,1.165,.1],[.522,1.157,0],[.509,1.144,0],
  ]
  const rows=section.map(([r,h,w])=>Array.from({length:128},(_,i):XYZ=>{
    const a=i*tau/128
    const seam=Math.cos(8*a)
    const gather=Math.sin(27*a+side+61*r)+.68*Math.sin(16*a-52*r)+.4*Math.sin(49*a+24*r)
    const radius=r+.0021*w*gather
    const height=h+w*(.005*gather+.0023*seam-.006*Math.max(seam,0)**8)
    return [radius*Math.cos(a),radius*Math.sin(a),height]
  }))
  b.loft(rows,i=>i===5?0xb5ac95:i===4?strip:cloth,'soft')
  b.turn([0,0,0],[[.541,1.131],[.524,1.161],[.524,1.17],[.509,1.17],
    [.506,1.166],[.506,1.139],[.499,1.139]],0x9b927b,96,'anodized')
  // A short annular stop bears on the flange from the outside. The
  // narrower quilted cap passes through it when the plug withdraws.
  b.turn([0,0,0],[[.51,1.11],[.51,1.166],[.49,1.166],[.49,1.16035],
    [.501,1.16035],[.501,1.11]],seal,96,'rubber')
  b.detail(()=>{
    for(const s of both)for(const t of both){
      b.at([0,0,0],()=>{
        b.panel([.535,0,1.17],[.065,.041,.014],0xac9d80,.008,.002,'anodized')
        b.panel([.527,0,1.18],[.048,.03,.01],0x766d5d,.004,.001,'metal')
        b.disc([.537,0,1.188],.008,.007,aluminum,'metal',6)
        b.rod([.504,0,1.19],[.493,0,1.173],.005,brass)
      },[0,0,s*Math.PI*.5+t*1.123])
    }
  })
}

function lid(b:Fixture,side:number){
  const number=poiskHatchNumber(side)
  // Dark reveal on the right and left of the moving pressure door.
  b.turn([0,0,0],[[.485,1.143],[.496,1.143],[.496,1.16],[.488,1.16],
    [.484,1.168],[.479,1.168],[.479,1.147]],charcoal,96,'anodized')
  b.hoop([0,0,1.165],.485,.0024,0xad9363,'anodized',96)
  // A shallow, padded convex shoulder, including the folded hems on
  // the outer rim. Leave flat lands for the stencils and handles.
  const profile=[
    [.486,1.16,0],[.486,1.169,.1],[.484,1.177,.56],[.477,1.181,1],
    [.472,1.18,.7],[.469,1.176,.4],[.465,1.18,.58],[.451,1.188,1],
    [.421,1.201,.9],[.394,1.207,.46],[.374,1.209,0],[.345,1.209,0],
    [.303,1.209,0],[.268,1.209,0],[.192,1.209,0],[.178,1.211,.24],
    [.169,1.215,.56],[.162,1.216,.08],[.159,1.213,0],[.157,1.196,0],
  ]
  const section=profile.map(([r,h,w])=>Array.from({length:96},(_,i):XYZ=>{
    const a=i*tau/96
    const p=Math.sin(31*a+12*r+side)+Math.sin(18*a-24*r)+.7*Math.cos(9*a+33*r)
    return [r*Math.cos(a),r*Math.sin(a),h+.00193*w*p]
  }))
  b.loft(section,j=>j===4||j===17?twill:j===3||j===16?strip:cloth,'soft')
  b.tag([.291*side,0,1.2095],.327,.064,'EV HATCH '+number,'hatch',-Math.PI/2)
  b.tag([-.291*side,0,1.2095],.142,.063,'ВЛ '+number,'hatch',-Math.PI/2)
  // Two small rectangular grips and their folded titanium saddles.
  for(const s of both){
    const y=s*.281
    b.panel([0,y,1.21],[.211,.074,.008],0xbebaaa,.01,.0015,'paint')
    for(const x of [-.087,.087]){
      b.panel([x,y,1.217],[.035,.065,.009],0x7e817b,.005,.002,'metal')
      b.panel([x,y,1.266],[.011,.049,.095],silver,.003,.0014,'anodized')
      b.box([x,y,1.311],[.019,.039,.035],steel,'anodized',.004)
      b.detail(()=>{
        for(const v of [-.023,.023])b.bolt(x,y+v,1.2215,.0052)
        b.disc([x,y,1.33],.0075,.005,champagne,'metal',6)
      })
    }
    b.rod([-.087,y,1.311],[.087,y,1.311],.013,blackened,'anodized',16)
    b.grip([-.078,y,1.311],[.078,y,1.311])
    b.detail(()=>{
      for(const x of [-.072,.072])b.rod([x-.006,y,1.311],[x+.006,y,1.311],.01368,steel)
      // Small witness tabs at the ends of the two restraint straps.
      b.panel([-.011,y+s*.088,1.21],[.054,.02,.005],s>0?0xcbb06e:twill,.003,.001,'soft')
    })
  }
  const y=side*-.406
  b.disc([0,y,1.205],.022,.014,0x877c67,'anodized',20)
  b.disc([0,y,1.214],.015,.008,charcoal,'metal',12)
  b.disc([0,y,1.22],.007,.006,silver,'metal',8)
}

// The 228 mm clear aperture coincides with the interior window. The
// dark disc is only a stand-in for the cabin when seen from outside.
function window(b:Fixture){
  const {radius:r}=poiskGlass
  b.turn([0,0,0],[[.172,1.196],[.168,1.216],[.161,1.221],[.153,1.221],
    [.151,1.219],[.148,1.219],[.148,1.226],[.143,1.231],[.123,1.231],
    [.121,1.228],[.117,1.228],[.117,1.193],[.169,1.193]],0xc8c5b6,96,'machined')
  b.turn([0,0,0],[[.121,1.223],[.121,1.23],[.118,1.233],[r,1.233],
    [r,1.213],[.118,1.213]],0x3e352d,96,'rubber')
  b.hoop([0,0,1.221],.15,.0022,0x80725f,'metal',96)
  spokes(20,a=>{
    const x=.133*Math.cos(a),y=.133*Math.sin(a)
    b.disc([x,y,1.232],.0048,.0024,0x514b44,'metal',10)
    b.disc([x,y,1.2338],.0035,.0019,aluminum,'metal',6)
  })
}

function guards(b:Fixture,side:number){
  // The two outboard handles sit edge-on to the hatch, with room for
  // a tether hook under each straight run.
  for(const s of both){
    for(const y of [-.17,.17]){
      b.panel([s*.507,y,1.164],[.054,.063,.04],0x928772,.008,.002,'anodized')
      b.panel([s*.524,y,1.197],[.084,.033,.031],steel,.008,.002,'anodized')
      b.panel([s*.503,y,1.184],[.036,.04,.042],steel,.006,.001,'anodized')
      b.detail(()=>{
        b.disc([s*.501,y,1.21],.013,.013,0xb8b2a1,'metal',16)
        b.disc([s*.501,y,1.218],.007,.006,0x62594d,'metal',6)
        b.rod([s*.551,y,1.197],[s*.578,y,1.202],.017,champagne,'metal',12)
      })
    }
    const path:XYZ[]=[[s*.55,-.17,1.197],[s*.659,-.17,1.225],
      [s*.659,.17,1.225],[s*.55,.17,1.197]]
    b.tube(path,.0138,0x5b5b56,.027,'anodized',12)
    // The forward strut takes the upper part of the left rail. Both
    // right rails pass through the slot of the paddle alongside the lid.
    const low=s>0?-.082:-.14,high=s>0?.082:side>0?.047:.14
    b.grip([s*.659,low,1.225],[s*.659,high,1.225])
    // Three clamp blocks on each arc support a continuous tube.
    const phi=.7
    for(const k of [-1,0,1]){
      b.at([0,0,0],()=>{
        b.panel([0,.537,1.172],[.059,.075,.027],0x897865,.008,.002,'anodized')
        b.rod([0,.533,1.179],[0,.65,1.251],.0165,0x525454,'anodized')
        b.rod([-.023,.659,1.256],[.023,.659,1.256],.022,0x6c6b61,'metal',12)
        b.detail(()=>{
          b.rod([0,.54,1.182],[0,.564,1.197],.0215,champagne,'metal')
          for(const x of [-.019,.019])b.bolt(x,.522,1.1855,.005)
          b.disc([0,.659,1.279],.008,.006,0xb0ae9f,'metal',6)
        })
      },[0,0,(s<0?Math.PI:0)+k*phi])
    }
    const r=.659,half=r*phi
    const arc:Run={length:half*2,outward:[0,0,1],point:d=>{
      const a=d/r-phi
      return [r*Math.sin(a),s*r*Math.cos(a),1.256]
    }}
    rail(b,arc,[.062,half-.066,half+.066,half*2-.062])
    for(const d of [0,half])hold(b,arc,d+.026,d+half-.026)
  }
}

// Both small fittings on the right of the hatch have a through slot.
// Recess the inner edge far enough to pass a finger behind the grip.
function paddle(b:Fixture,side:number){
  const tint=side>0?0x9c9b8d:0x998369
  b.at([.659,0,1.225],()=>{
    for(const s of both){
      const y=.101*s
      b.panel([.072,y,0],[.148,.03,.025],tint,.004,.0015,'anodized')
      b.rod([0,y-.016,0],[0,y+.016,0],.021,charcoal,'metal',14)
      b.detail(()=>{
        b.disc([.025,y,.013],.009,.004,seal,'metal',10)
        b.disc([.025,y,.016],.006,.005,champagne,'metal',6)
        b.rod([0,y-.006,0],[0,y+.006,0],.0221,brass,'anodized')
      })
    }
    b.panel([.105,0,0],[.091,.221,.032],tint,.006,.002,'paint')
    b.panel([.105,0,.017],[.073,.184,.005],side>0?0xbab8a8:0xa99880,.004,.001,'anodized')
    b.rod([.088,-.11,0],[.088,-.17,0],.014,tint,'anodized',14)
    b.detail(()=>{
      b.corners([.105,0,.0195],.055,.163,.0046)
      b.rod([.088,-.149,0],[.088,-.158,0],.0144,seal,'rubber')
      b.rod([.088,-.167,0],[.088,-.175,0],.015,aluminum,'metal')
    })
  },[0,side>0?.463:.102,0])
}

// The diagonal brace on the starboard side runs between the long
// circumferential rail and the forward hatch. Keep the seven rings and
// two end ferrules, and seat both clevises on the actual rail centres.
function brace(b:Fixture){
  const a:XYZ=[-1.19,-.752,.433],c:XYZ=[-1.222,-.584,.49]
  const d:XYZ=[-.792,.068,1.144],e:XYZ=[-.659,.081,1.225]
  b.at(a,()=>{
    b.rod([-.033,0,0],[.033,0,0],.026,steel,'anodized',16)
    b.panel([0,.018,.001],[.056,.039,.052],0x998e7d,.005,.001,'anodized')
    b.detail(()=>{
      for(const x of [-.017,.017])b.bolt(x,.021,.027,.0055)
    })
  },[0,-1.25,0])
  b.rod([e[0],e[1]-.026,e[2]],[e[0],e[1]+.026,e[2]],.024,steel,'anodized',16)
  b.panel([-.675,.081,1.23],[.058,.038,.044],0x948974,.005,.001,'anodized')
  b.detail(()=>b.corners([-.675,.081,1.252],.037,.02,.0047))
  b.rod(a,c,.0168,silver,'anodized',12)
  b.rod(d,e,.0168,silver,'anodized',12)
  for(const p of [c,d]){
    b.panel(p,[.053,.051,.056],steel,.01,.003,'anodized')
    b.disc([p[0],p[1],p[2]+.029],.016,.009,champagne,'metal',14)
    b.disc([p[0],p[1],p[2]+.036],.009,.008,aluminum,'metal',6)
  }
  b.axis(c,d,length=>{
    b.turn([0,0,0],[[.013,.015],[.013,length-.015]],0x929797,14,'anodized')
    for(let i=0;i<=8;i++){
      const z=.03+(length-.06)*i/8
      if(!i||i===8)b.disc([0,0,z],.02,.044,champagne,'anodized',14)
      else{
        b.disc([0,0,z],.017,.022,0xc7c4b9,'paint',14)
        b.disc([0,0,z],.0175,.007,0x575552,'rubber',14)
      }
    }
  })
}

export function poisk(){
  const cover=new Worksite('Poisk hatches')
  const doors:Worksite[]=[]
  const center=modules.poisk.world(0,0,poiskHatchZ).toArray()
  for(const {normal,side} of poiskPorts){
    const mount=(b:Fixture,draw:()=>void)=>b.face(center,normal,Y,draw)
    cover.add(272,b=>mount(b,()=>cuff(b,side)))
    const door=new Worksite('Poisk pressure hatch '+poiskHatchNumber(side),side)
    doors.push(door)
    door.add(272,b=>mount(b,()=>{
      lid(b,side)
      window(b)
    }))
    cover.add(265,b=>mount(b,()=>guards(b,side)))
    cover.add(266,b=>mount(b,()=>paddle(b,side)))
    if(side>0)cover.add(270,b=>mount(b,()=>brace(b)))
    const panes=new Worksite('Poisk viewports',side)
    doors.push(panes)
    panes.add(272,b=>mount(b,()=>b.disc([0,0,poiskGlass.front-.005],
      poiskGlass.radius+.002,.01,0x131922,'window',96)))
  }
  return [cover,...doors]
}
