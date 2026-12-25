import {Build,Random,TAU,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {packetPrint} from './food-wrap'
import {sheet} from './flexible'

function flatbread(b:Build,r:Random){
  // The rim has a slight rise and a toasted edge. Preserve the same
  // waviness in the sauce, so there is no gap between the two layers.
  const height=(a:number,rho:number)=>.015+.0048*rho**8+.0017*Math.sin(a*5+rho*6)*rho
    +.0012*Math.sin(9*a+.31)*rho**3+.0009*Math.cos(12*rho-13*a)*rho
  const outline=(a:number)=>.0937+.0016*Math.sin(4*a+.77)+.002*Math.cos(9*a)*Math.cos(2*a)
  const ring=(s:number,lift:number):XYZ[]=>Array.from({length:64},(_,k)=>{
    const a=k*TAU/64,d=outline(a)*s
    return [Math.sin(a)*d,lift+height(a,s),Math.cos(a)*d]
  })
  const rim=[ring(.056,-.009),ring(.946,-.01),ring(.991,-.008),ring(1,-.004),ring(.988,-.001),ring(.965,0)]
  b.loft(rim,(i,j)=>i===1?0xaf713a:(j%9===3&&i>1?0xc4894f:0xdba860),'soft')
  const field=(sauce:boolean)=>(u:number,v:number):XYZ=>{
    const a=TAU*u
    const s=sauce?.788+.052*Math.sin(7*a+.31)+.027*Math.cos(21*a):.966
    const rho=s*(1-.983*v),d=outline(a)*rho
    const y=height(a,rho)+(sauce?.0026+.0012*Math.sin(13*a+v*21)+.0014*Math.cos(v*40-7*a):0)
    return [Math.sin(a)*d,y,Math.cos(a)*d]
  }
  sheet(b,64,14,field(false),(u,v)=>v>.19?0xe7c589:Math.cos(u*73+v*32)>.54?0xbe7c45:0xe3ba71,'soft')
  sheet(b,48,13,field(true),()=>r.pick([0x8d2414,0xad2512,0xaf3316,0xb62d0d,0x992113]),'fruit')
  b.detail(()=>{
    for(let i=0;i<45;i++){
      const [x,y,z]=field(false)(r.f(),r.range(.007,.172))
      b.rod([x,y-.0003,z],[x,y+.00051,z],r.range(.00064,.0027),r.pick([0x9e522d,0xc28349,0xad6835]),'soft',6)
    }
  })
}

function pepperoni(b:Build,r:Random,at:XYZ,angle:XYZ){
  b.at(at,()=>{
    const phase=r.f()*TAU
    const surface=(u:number,v:number):XYZ=>{
      const a=TAU*u,d=(.0215+.00054*Math.cos(a*11+phase))*(1-.963*v)
      const x=Math.sin(a)*d,z=Math.cos(a)*d
      return [x,.003+.007*x*x/.00051+.0024*Math.cos(a*3+phase)*(1-v),z]
    }
    const skirt=(depth:number)=>Array.from({length:28},(_,k):XYZ=>{
      const [x,y,z]=surface(k/28,0)
      return [x,y-depth,z]
    })
    b.strip(skirt(.0024),skirt(0),0x8a220d,'fruit')
    sheet(b,28,6,surface,()=>r.pick([0xa12b15,0xb63716,0x992519,0xc14226]),'fruit')
    b.detail(()=>{
      for(let i=0;i<13;i++){
        const [x,y,z]=surface(r.f(),r.range(.023,.749))
        b.rod([x,y-.00041,z],[x,y+.00054,z],r.range(.00045,.0013),r.pick([0xf1b484,0xd89b68,0x732416]),'paint',5)
      }
    })
  },angle)
}

function cheese(b:Build,r:Random,at:XYZ,angle:XYZ){
  b.at(at,()=>{
    const phase=r.f()*TAU,w=r.range(.027,.035),d=r.range(.051,.067)
    const upper=(u:number,v:number):XYZ=>[w*(u-.5),.003+.006*Math.sin(v*3.51+phase)+.003*Math.sin(4*u+v),d*(.5-v)]
    const lower=(u:number,v:number):XYZ=>{
      const p=upper(u,v)
      p[1]-=.0028
      return p
    }
    sheet(b,5,11,upper,0xe8c57c,'soft')
    sheet(b,5,11,lower,0xd8ad65,'soft',undefined,true)
    for(const t of [0,1]){
      const side=(i:number,n:number)=>i/n
      const u=(front:boolean,p:typeof upper)=>Array.from({length:front?6:12},(_,k)=>
        front?p(side(k,5),t):p(t,side(k,11)))
      for(const front of [true,false]){
        const a=u(front,lower),v=u(front,upper)
        for(let i=1;i<a.length;i++)b.quad(a[i-1],a[i],v[i],v[i-1],0xddc086,'soft')
      }
    }
  },angle)
}

export function pizza(b:Build,at:XYZ){
  const r=new Random(711106)
  b.at(at,()=>{
    // Black backing and curled remains of the oven-safe outer wrap.
    b.rod([0,0,0],[0,.003,0],.109,0x292727,'polymer',42)
    b.rod([0,.003,0],[0,.006,0],.104,0xc7b790,'soft',41)
    sheet(b,28,5,(u,v)=>{
      const a=u*2.86+.012,d=.102+.009*u+.006*v+.003*Math.sin(30*u)
      return [Math.sin(a)*d,.001+.034*v*(.7+.281*Math.cos(a*11))+.004*Math.sin(a*13),Math.cos(a)*d]
    },0xece5ce,'film')
    b.at([.059,.009,.076],()=>{
      sheet(b,9,6,(u,v)=>[.075*(u-.5),v*.032+.004*Math.cos(u*8),.012-.017*v*v+.004*Math.sin(12*u)],
        0x211f1c,'polymer')
    },[0,.54,0])
    flatbread(b,r)
    for(let i=0;i<5;i++){
      const a=i*TAU/5+.122
      pepperoni(b,r,[.05*Math.sin(a),.018+i*.0007,.05*Math.cos(a)],[r.range(-.26,.214),a,.054])
    }
    pepperoni(b,r,[.016,.029,.004],[.016,.87,.23])
    pepperoni(b,r,[-.013,.031,-.013],[-.12,.633,-.17])
    for(const [x,y,z,a] of [[-.057,.032,.03,-.24],[.045,.03,-.017,-.12],[.001,.036,.043,.473],[-.01,.037,-.046,.37]]){
      cheese(b,r,[x,y,z],[.04,a,.05])
    }
    for(let i=0;i<8;i++){
      const a=TAU*i/8+.071
      b.at([Math.sin(a)*.052,.026+Math.sin(i*8)*.002,Math.cos(a)*.045],()=>{
        b.hoop([0,0,0],.00641,.00274,0x30211b,'fruit',14)
      },[-1.43+r.range(-.416,.55),r.range(-.375,.31),a])
    }
  },[0,.03,0])
}

export function sauce(b:Build,at:XYZ,yaw:number){
  b.at(at,()=>{
    const sides=36
    const profile=[[.001,.001],[.001,.03],[.003,.035],[.009,.037],[.017,.037],[.022,.035],
      [.095,.034],[.099,.036],[.105,.036],[.117,.033],[.131,.026],[.139,.019],
      [.15,.018],[.154,.019],[.158,.015],[.158,.001]]
    const rows=profile.map(([y,d])=>Array.from({length:sides},(_,k):XYZ=>{
      const a=k*TAU/sides
      return [d*Math.sin(a),y,d*Math.cos(a)]
    }))
    b.loft(rows,0x792311,'polymer')
    const label=(u:number,v:number,d:number):XYZ=>[d*Math.sin((u-.5)*2.82),.023+.071*v,d*Math.cos((u-.5)*2.82)]
    sheet(b,23,8,(u,v)=>label(u,v,.03556-.0009*v),0xffffff,'laminate',packetPrint('tomato'))
    b.rod([0,.15,0],[0,.173,0],.02,0x17552c,'polymer',24)
    b.rod([0,.173,0],[0,.177,0],.021,0x236235,'polymer',24)
    b.rod([0,.17,0],[0,.172,0],.0201,0x10351e,'rubber',24)
    b.rod([0,.141,0],[0,.146,0],.0187,m.straw,'polymer',24)
    b.detail(()=>{
      for(let i=0;i<45;i++){
        const a=TAU*i/45,x=.01994*Math.sin(a),z=.01994*Math.cos(a)
        b.rod([x,.151,z],[x,.168,z],.00067,0x215334,'polymer',5)
      }
    })
  },[0,yaw,0])
}
