// Instruments on the outside of Zvezda that the source draws as coloured
// polygons: two Earth sensors, six dipoles, a pair of beacons, the dish drum
// on the aft boom and the flat communications array over the instrument
// bay. ISS017-E-011287 shows the sensors and the small antennas from below.
import {CatmullRomCurve3,Matrix4} from 'three'
import {Worksite,V,X,Y,tau,aluminum,silver,steel,charcoal,brass,champagne,type Fixture,type XYZ} from './machine'
import {slab,chamfer} from './zenith'

const axis=-4.139,cream=0xd9d4c4,linen=0xdcd9cf,both=[-1,1]
// Z points away from the module's axis and Y aft.
function radial(b:Fixture,x:number,r:number,y:number,z:number,run:()=>void){
  const out=V([0,y-axis,z]).normalize()
  b.face([x,axis+out.y*r,out.z*r],out,V([-1,0,0]),run)
}
const spread=(n:number,r:number,run:(x:number,y:number,i:number)=>void,phase=0)=>{
  for(let i=0;i<n;i++)run(r*Math.cos(tau*(i+phase)/n),r*Math.sin(tau*(i+phase)/n),i)
}

// A round filter window in a bolted white flange.
function sensor(b:Fixture,r:number,filter:number){
  b.turn([0,0,0],[[r+.034,-.035],[r+.034,.004],[r+.03,.008],[r+.006,.008],[r+.002,.013],[r-.012,.013],[r-.014,.011],[r-.014,.0045]],0xdfdcd2,48,'paint')
  b.turn([0,0,0],[[r-.0135,.0045],[r*.72,.003]],0x2f2a26,48,'anodized')
  b.turn([0,0,0],[[r*.72,.003],[r*.715,.0055],[r*.69,.0062],[r*.35,.0075],[0,.0082]],filter,48,'machined')
  b.detail(()=>{
    spread(r>.1?16:8,r+.02,(x,y)=>b.stud([x,y,.0092],.0052,.004,silver))
    b.turn([0,0,0],[[r*.735,.0052],[r*.735,.0085],[r*.7,.0088],[r*.7,.006]],brass,40)
  })
}
function beacon(b:Fixture){
  b.turn([0,0,0],[[.094,-.03],[.094,.003],[.091,.006],[.07,.006]],0xd9d6cc,32,'paint')
  b.turn([0,0,0],[[.07,.004],[.07,.012],[.066,.016],[.064,.03],[.055,.052],[.04,.068],[.02,.077],[0,.079]],0x9a5b2c,32,'machined')
  b.detail(()=>{
    spread(8,.081,(x,y)=>b.stud([x,y,.007],.0046,.004,silver))
    b.turn([0,0,0],[[.0712,.008],[.0735,.009],[.0735,.0125],[.071,.0135]],steel,28)
  })
}
// Sheet metal that follows the round hull. U runs around the module and V
// along it, H is the height over the skin.
const skin=2.078
const bend=(u:number,v:number,h:number):XYZ=>[(skin+h)*Math.sin(u/skin),v,(skin+h)*Math.cos(u/skin)-skin]
function loop(u:number,v:number,h:number):XYZ[]{
  // Counterclockwise from the outside, with extra points on the curved ends.
  const n=5,row=(s:number)=>Array.from({length:n+1},(_,i)=>bend(s*u*(2*i/n-1),-s*v,h))
  return [...row(1),...row(-1)]
}
function sheet(b:Fixture,u0:number,u1:number,v:number,h:number,color:number,finish:'paint'|'anodized'='paint',rows=5){
  const m=Math.max(2,Math.round((u1-u0)/.08)),at=(i:number,j:number)=>bend(u0+(u1-u0)*i/m,v*(2*j/rows-1),h)
  for(let j=0;j<rows;j++)for(let i=0;i<m;i++)b.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),color,finish)
}
function rim(b:Fixture,u:number,v:number,wide:number,high:number,floor:number,color:number){
  const lines=[loop(u,v,-.03),loop(u,v,high-.003),loop(u-.003,v-.003,high),loop(u-wide,v-wide,high),loop(u-wide-.002,v-wide-.002,floor)]
  for(let i=1;i<lines.length;i++)b.strip(lines[i-1],lines[i],color,'paint')
}

// Closing plate of a tank bay: a dark angle frame, two pressed beads and the
// fill fitting in the middle.
function bay(b:Fixture){
  const u=.255,v=.488
  rim(b,u,v,.028,.019,.007,0x3b342e)
  sheet(b,-u+.027,u-.027,v-.027,.0075,0x817b62)
  for(const s of both)b.at(bend(s*.105,.0,.008),()=>b.panel([0,0,0],[.022,.84,.009],0x8b856c,.008,.003,'paint'),[0,s*.105/skin,0])
  b.at(bend(0,.02,.0075),()=>{
    b.turn([0,0,0],[[.05,0],[.05,.005],[.047,.008],[.03,.008],[.028,.02],[.024,.023],[.014,.023],[.012,.017],[0,.017]],0x5b5a52,20,'anodized')
    b.detail(()=>spread(6,.0395,(x,y)=>b.stud([x,y,.0085],.0042,.003,silver)))
  })
  b.detail(()=>{
    const put=(x:number,y:number)=>b.at(bend(x,y,.0195),()=>b.stud([0,0,.0008],.0054,.0032,silver),[0,x/skin,0])
    for(const s of both){for(let i=0;i<=10;i++)put(s*(u-.014),(v-.016)*(i/5-1));for(let i=1;i<5;i++)put((u-.014)*(i/2.5-1),s*(v-.014))}
  })
}

// Mounting of a pair of attitude thrusters. The engines are the source's.
// V runs aft; trays with the propellant valves flank the block and a small
// fairing covers the lines that arrive from ahead.
function thrusters(b:Fixture){
  const titanium=0x6e6860,dark=0x3d3a36
  rim(b,.375,.256,.018,.03,.009,0x9b948a)
  sheet(b,-.358,.358,.239,.0095,titanium,'anodized')
  for(const s of both){
    // Heat shield standing beside the block.
    const wall=(h:number,v:number)=>bend(s*(.152+h*.12),v,h)
    const [a,c,d,e]=[wall(.008,-.25),wall(.008,.25),wall(.068,.21),wall(.068,-.21)]
    for(const q of [[a,c,d,e],[e,d,c,a]] as [XYZ,XYZ,XYZ,XYZ][])b.quad(...q,dark,'anodized')
    for(const [k,v] of [-.128,.012,.148].entries())b.at(bend(s*.264,v,.0095),()=>{
      b.panel([0,0,.004],[.12,.074,.008],0x8c867b,.01,.002,'metal')
      b.rod([-.05,0,.028],[.036,0,.028],.019,k===1?0x8b8f91:0x77736a,'machined',14)
      b.rod([.036,0,.028],[.054,0,.028],.0125,steel,'metal',10)
      b.detail(()=>{
        for(const x of [-.034,.012])b.box([x,0,.027],[.009,.046,.043],0x54524d,'metal',.002)
        b.corners([0,0,.008],.1,.056,.0036)
      })
    },[0,s*.264/skin,s>0?Math.PI:0])
    const p=(u:number,v:number,h:number)=>bend(s*u,v,h)
    b.tube([p(.205,-.128,.037),p(.185,-.128,.037),p(.185,-.19,.037),p(.17,-.215,.03),p(.13,-.23,.02),p(.09,-.29,.014)],.0068,0xa7a196,.018,'metal',7)
    b.tube([p(.205,.148,.037),p(.187,.148,.037),p(.187,.06,.037),p(.16,.05,.04),p(.12,.05,.04)],.0068,0xa7a196,.018,'metal',7)
    b.tube([p(.318,-.128,.037),p(.336,-.128,.037),p(.336,.148,.037),p(.318,.148,.037)],.0055,0x8c867b,.018,'metal',7)
  }
  // Fairing: a blunt nose that sinks into the skin.
  const station=[[-.254,1],[-.3,.9],[-.35,.68],[-.39,.4],[-.415,.05]] as const
  b.loft(station.map(([v,k])=>Array.from({length:9},(_,i)=>bend(.125*k*(i/4-1)*-1,v,-.006+.052*k*Math.sqrt(Math.max(0,1-(i/4-1)**2))))),0x8a857b,'paint')
  b.detail(()=>{
    const put=(x:number,y:number)=>b.at(bend(x,y,.0305),()=>b.stud([0,0,.0008],.005,.003,silver),[0,x/skin,0])
    for(const s of both){for(let i=0;i<7;i++)put(s*.366,.24*(i/3-1));for(const x of [.2,.27,.33])for(const t of both)put(s*x,t*.247)}
  })
}

// Dipole on an insulated base, raked aft from the hull.
function dipole(b:Fixture){
  b.panel([0,0,.006],[.265,.205,.05],0x3b3c3d,.018,.003,'paint')
  b.corners([0,0,.031],.226,.166,.0056)
  b.loft([[.066,.031],[.063,.04],[.048,.062],[.034,.078],[.03,.083],[.0002,.0832]].map(([r,z])=>Array.from({length:28},(_,i):XYZ=>{
    const a=tau*i/28,c=Math.cos(a),s=Math.sin(a),n=3
    const k=r*(Math.abs(c)**n+Math.abs(s)**n)**(-1/n)
    return [k*c*1.15,k*s,z]
  })),charcoal,'paint')
  b.axis([0,0,.07],[0,.27,.3],l=>{
    b.turn([0,0,0],[[.021,-.012],[.021,.028],[.018,.033],[.0125,.036],[.0115,.05],[.0105,l-.03],[.0135,l-.027],[.0135,l-.006],[.01,l],[0,l]],0x2b2c2e,16,'anodized')
    b.detail(()=>{
      b.turn([0,0,.04],[[.012,-.004],[.0165,-.003],[.0165,.009],[.012,.01]],brass,16)
      for(const t of [.35,.62])b.turn([0,0,l*t],[[.0105,-.006],[.0138,-.005],[.0138,.005],[.0105,.006]],0xc9c5b8,14,'rubber')
    })
  })
  b.detail(()=>b.tube([[-.1,-.07,.031],[-.1,-.07,.048],[-.045,-.035,.055],[-.03,-.02,.07]],.0052,0xc9c3b1,.02,'soft',7))
}

// Enamelled cover over a fluid connector, with a lanyard ring on its latch.
function cover(b:Fixture){
  b.panel([0,0,-.006],[.37,.415,.03],0xd6d3c9,.05,.004,'paint')
  b.panel([0,0,.01],[.325,.37,.018],0x47653f,.042,.004,'paint')
  for(const s of both)b.panel([s*.095,.02,.0195],[.022,.24,.006],0x405c39,.006,.002,'paint')
  b.panel([0,-.135,.021],[.088,.066,.01],0x8b8468,.008,.002,'anodized')
  b.turn([0,-.135,.026],[[.02,-.001],[.02,.007],[.017,.01],[.008,.01],[.006,.006],[0,.006]],steel,20,'machined')
  b.hoop([0,-.092,.03],.026,.0032,brass,'metal',20)
  b.detail(()=>{
    for(const s of both)for(const t of both){
      b.turn([s*.134,t*.156,.019],[[.013,-.001],[.013,.003],[.0105,.005],[0,.005]],silver,14,'machined')
      b.box([s*.134,t*.156,.0245],[.018,.0028,.0012],0x34373a,'anodized')
    }
    b.cable([[.02,-.075,.029],[.04,-.02,.024],[.01,.03,.024],[-.03,.06,.024],[-.075,.1,.021]],.0022,0xb7a77d,'braid',14,5)
    b.corners([0,-.135,.026],.066,.046,.0042)
  })
}

// Z leaves the front of the drum. The origin is the centre of its face.
function drum(b:Fixture){
  const R=.592,skirt=.522,back=-.7
  const ring=(r:(a:number)=>number,z:number,n=96):XYZ[]=>Array.from({length:n},(_,i)=>{const a=tau*i/n;return [r(a)*Math.cos(a),r(a)*Math.sin(a),z]})
  // Slightly domed radome with a clamped edge.
  b.loft([[.553,.0035],[.5,.012],[.4,.022],[.28,.029],[.15,.0335],[.04,.035],[.0002,.035]].map(([r,z])=>ring(()=>r,z,64)),0xcdc7b7,'paint')
  b.turn([0,0,0],[[skirt,-.128],[.55,-.05],[R-.004,-.043],[R,-.038],[R,.002],[R-.004,.007],[.558,.007],[.554,.004]],0xe0ddd3,72,'paint')
  b.detail(()=>{
    spread(32,.575,(x,y)=>b.stud([x,y,.008],.006,.005,silver))
    b.turn([0,0,0],[[.098,.0348],[.096,.0365],[.072,.0372],[.07,.0355]],0x7c8794,44,'paint')
    b.turn([0,0,0],[[.03,.0352],[.028,.0378],[0,.0382]],0x7c8794,24,'paint')
    for(const r of [.27,.42])b.turn([0,0,0],[[r+.003,.0375-(r*r*.115)-.0045],[r,.0375-(r*r*.115)-.0028],[r-.003,.0375-(r*r*.115)-.0045]],0xb9b3a3,60,'paint')
  })
  // The cover behind it is sewn in twelve gores and drawn over the edge.
  const gores=12,puff=(a:number,k:number)=>{
    const g=(a/tau*gores)%1,d=Math.min(g,1-g)*2
    return k*(.017*(1-Math.exp(-d*5.5))-.013)+k*.0045*Math.sin(17*a+k*3)*Math.sin(29*a)
  }
  const rows:[number,number,number][]=[[skirt,-.118,0],[skirt,-.15,.5],[skirt,-.27,1],[skirt,-.4,1],[skirt,-.53,1],[skirt,back+.055,.7],[skirt-.012,back+.02,.35],[skirt-.036,back+.002,0]]
  b.loft(rows.slice().reverse().map(([r,z,k])=>ring(a=>r+puff(a,k),z)),linen,'soft')
  b.turn([0,0,0],[[0,back-.004],[skirt-.07,back-.004],[skirt-.034,back+.004]],cream,64,'paint')
  b.face([0,0,back-.004],V([0,0,-1]),Y,()=>{
    slab(b,chamfer(-.2,.2,-.2,.2,.035),-.002,.012,aluminum,{bevel:.002,finish:'paint'})
    b.detail(()=>{
      for(const s of both)for(let i=-2;i<=2;i++){b.bolt(i*.088,s*.184,.01,.0055);if(Math.abs(i)<2)b.bolt(s*.184,i*.088,.01,.0055)}
      spread(24,.455,(x,y)=>b.stud([x,y,.002],.0068,.005,silver))
    })
    for(let i=0;i<8;i++)b.at([0,0,0],()=>b.panel([.33,0,.008],[.2,.016,.018],0xc7c2b1,.003,.0014,'paint'),[0,0,tau*(i+.5)/8])
    for(const s of both){
      b.rod([s*.1,.05,.008],[s*.1,.05,.05],.032,0x6d7274,'metal',18)
      b.turn([s*.1,.05,.05],[[.034,-.012],[.036,-.01],[.036,.004],[.03,.008],[0,.008]],0x4b4f52,20,'anodized')
      b.tube([[s*.1,.05,.055],[s*.1,.05,.085],[s*.13,-.08,.085],[s*.17,-.27,.05],[s*.2,-.42,.03],[s*.21,-.5,-.02]],.0125,0xcac4b2,.05,'soft',9)
    }
    // Two grab loops for the crew that hung the antenna.
    for(const s of both)b.tube([[s*.3,.22,.0],[s*.3,.22,.055],[s*.15,.33,.055],[s*.15,.33,.0]],.0085,0xb7a35e,.025,'anodized',10)
  })
  b.detail(()=>{
    // Webbing over the seams, on the cloth as it was gathered above.
    const drape=(a:number,z:number)=>{
      const i=Math.max(1,rows.findIndex(q=>q[1]<=z)),[p,c]=[rows[i-1],rows[i]],t=(z-p[1])/(c[1]-p[1])
      return p[0]+puff(a,p[2])+(c[0]+puff(a,c[2])-p[0]-puff(a,p[2]))*t
    }
    for(let i=0;i<gores;i++){
      const a=tau*i/gores,at=(z:number,d:number):XYZ=>{const e=a+d/skirt,r=drape(e,z)+.0022;return [r*Math.cos(e),r*Math.sin(e),z]}
      const steps=[-.16,-.27,-.4,-.53,-.64]
      for(let k=1;k<steps.length;k++)for(const s of [-1,0])
        b.quad(at(steps[k-1],s*.009),at(steps[k-1],(s+1)*.009),at(steps[k],(s+1)*.009),at(steps[k],s*.009),0xe7e4da,'soft')
    }
    b.turn([0,0,0],[[skirt+.004,-.158],[skirt+.0075,-.156],[skirt+.0075,-.136],[skirt+.004,-.134]],0xb4ad97,72,'soft')
    for(let i=0;i<4;i++){const a=tau*(i+.3)/4;b.at([(skirt+.0085)*Math.cos(a),(skirt+.0085)*Math.sin(a),-.147],()=>b.box([.002,0,0],[.012,.05,.026],steel,'metal',.002),[0,0,a])}
  })
}

// Curved horn on the rim of the drum, opening towards the zenith. The rows
// are its measured centre line and half width.
function horn(b:Fixture){
  const line:[XYZ,number][]=[[[-35.8505,-.645,-2.231],.0085],[[-35.8715,-.557,-2.2115],.036],[[-35.853,-.4735,-2.193],.063],[[-35.8035,-.413,-2.18],.083],[[-35.7435,-.393,-2.175],.089]]
  const side=V([0,.209,-.977]).normalize(),n=14,thick=.006
  const curve=new CatmullRomCurve3(line.map(([p])=>V(p))),width=(t:number)=>{
    const u=Math.min(3.999,t*4),i=Math.floor(u);return line[i][1]+(line[i+1][1]-line[i][1])*(u-i)
  }
  const rows=Array.from({length:n+1},(_,i)=>{
    const t=i/n,p=curve.getPoint(t),along=curve.getTangent(t),out=side.clone().cross(along).normalize(),w=width(t)
    const at=(s:number,d:number):XYZ=>p.clone().addScaledVector(side,s*w).addScaledVector(out,d).toArray()
    // Lips stand up along both edges of the plate.
    return [at(-1,-thick),at(-1,.016),at(-.955,.016),at(-.93,0),at(0,-.001),at(.93,0),at(.955,.016),at(1,.016),at(1,-thick),at(0,-thick-.001)]
  })
  b.loft(rows,0x77797a,'paint')
  b.detail(()=>{for(const t of [.35,.6,.85]){
    const p=curve.getPoint(t),along=curve.getTangent(t),w=width(t)
    for(const s of both)b.face(p.clone().addScaledVector(side,s*w*.72).toArray(),side.clone().cross(along).normalize(),side,()=>b.stud([0,0,.001],.0058,.005,silver))
  }})
  // Clamp block at its throat, held to the rim of the drum.
  b.face([-35.9,-.6415,-2.2297],V([0,.977,.209]),X,()=>{
    b.panel([0,0,-.022],[.1,.07,.145],0x6c7072,.008,.002,'anodized')
    for(const s of both)b.panel([s*.034,0,.052],[.016,.056,.026],0x8f9496,.004,.0014,'metal')
    b.rod([-.046,0,.054],[.046,0,.054],.0075,steel,'metal',10)
    b.corners([0,0,.0505],.08,.052,.0044)
  })
}

// Two octagonal lids with shallow radomes, joined by a tray of patches.
function array(b:Fixture){
  // X runs from the forward lid to the aft one and Z is the face.
  slab(b,chamfer(-.26,.26,-.293,.293,.02),-.016,.03,0xdad8d1,{bevel:.0025,finish:'paint',broad:true})
  for(let i=0;i<4;i++)for(let j=0;j<7;j++){
    const x=(i-1.5)*.043,y=(j-3)*.077
    b.panel([x*1.6,y,.0165],[.058,.066,.006],0xc5c2b8,.008,.001,'paint')
    b.detail(()=>{
      b.stud([x*1.6-.009,y+.011,.0202],.0052,.0025,brass)
      b.panel([x*1.6,y,.0197],[.034,.04,.001],0xd6d3ca,.005,.0004,'paint')
    })
  }
  b.detail(()=>{for(const s of both)for(let i=0;i<6;i++)b.bolt(-.2+.08*i,s*.28,.014,.0046)})
  for(const s of both)b.at([s*.301,0,s*.0065],()=>{
    slab(b,chamfer(-.22,.22,-.223,.223,.125),-.022,.04,0xdfddd6,{bevel:.003,finish:'paint'})
    const n=40,ring=(r:number,z:number):XYZ[]=>Array.from({length:n},(_,i)=>[r*Math.cos(tau*i/n),r*Math.sin(tau*i/n),z])
    b.loft([[.187,.016],[.185,.022],[.172,.031],[.145,.043],[.105,.053],[.06,.0585],[.02,.06],[.0002,.06]].map(([r,z])=>ring(r,z)),0xe4e2da,'paint')
    b.detail(()=>{
      b.turn([0,0,0],[[.2,.0175],[.199,.0215],[.188,.0225],[.186,.02]],0xaeb1b0,44)
      spread(16,.2055,(x,y)=>b.stud([x,y,.0195],.0045,.004,silver))
    })
  })
}

export function zvezda(){
  const hull=new Worksite('Zvezda sensors'),aft=new Worksite('Zvezda dish drum'),flat=new Worksite('Zvezda array')
  hull.add(581,b=>{
    radial(b,-33.605,2.081,-2.135,.559,()=>sensor(b,.17,0xb98147))
    radial(b,-33.6,2.08,-6.16,-.491,()=>sensor(b,.17,0xb98147))
    radial(b,-33.665,2.081,-5.039,-1.876,()=>sensor(b,.074,0x4b5560))
    for(const [x,y,z] of [[-34.004,axis,-2],[-34.005,axis+.253,2.045],[-34.115,axis-1.863,.882],[-34.345,axis-1.906,-.79]])radial(b,x,skin,y,z,()=>bay(b))
    for(const s of both)radial(b,-34.535,skin,axis+s,0,()=>thrusters(b))
    for(const s of both)radial(b,-30.634,2.096,axis+2.082,s*.237,()=>cover(b))
    for(const s of both)radial(b,-33.265,2.074,axis+s*2.156,-s*.104,()=>beacon(b))
    for(const [y,z] of [[1.732,.916],[1.884,-.539],[.353,-1.926],[-.213,1.947],[-1.855,.624],[-1.78,-.814]])
      radial(b,-33.3,2.074,axis+y,z,()=>dipole(b))
  })
  aft.add(579,b=>{
    b.face([-35.744,-1.18,-2.346],X,Y,()=>drum(b))
    horn(b)
    // Collar where the boom enters the cover.
    b.axis([-36.062,-1.53,-1.77],[-36.062,-1.4,-1.985],()=>
      b.turn([0,0,0],[[.175,0],[.205,0],[.21,.005],[.21,.05],[.2,.058],[.2,.13],[.17,.14]],champagne,40,'anodized'))
  })
  flat.add(572,b=>{
    const x=V([-.431,-.177,.065]).normalize(),n=V([-.379,.917,.126]).addScaledVector(x,-V([-.379,.917,.126]).dot(x)).normalize()
    b.local(new Matrix4().makeBasis(x,n.clone().cross(x),n).setPosition(-30.418,-1.443,-.986),()=>array(b))
  })
  return [hull,aft,flat]
}
