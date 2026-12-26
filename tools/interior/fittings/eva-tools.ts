import {CatmullRomCurve3,Matrix4,TorusGeometry} from 'three'
import {Build,TAU,V,type Paint,type XYZ} from '../mesh'
import {label} from '../atlas'
import {cover,led,metal as m} from './mechanical'
import {rivet as screw} from './fasteners'
import {legend,stock} from './markings'
import {annulus,turned} from './rings'
import {polygon,stamp} from './punch'
import {pad} from './restraints'
import {marker} from '../cargo-bag'

// Tools and tethers for work outside. All of them hang from hooks, since
// a gloved hand can only hold what it cannot drop.
const pair=[-1,1],tan=0xb9a67d,steel=0xb9bab5,eye=new TorusGeometry(.0115,.0028,5,12)
const reelTag=(serial:number)=>label('RET  '+(1000+serial),'#e9e7dc','#1d2024',82,26)

/** A flat strap through any path, always turned towards `face`. */
export function strap(b:Build,path:XYZ[],w:number,tint:Paint,face:XYZ=[0,0,1]){
  const f=V(face)
  const edge=path.map((p,i)=>{
    const d=V(path[Math.min(i+1,path.length-1)]).sub(V(path[Math.max(0,i-1)])).cross(f).normalize().multiplyScalar(w/2)
    return [V(p).add(d).toArray(),V(p).sub(d).toArray()] as [XYZ,XYZ]
  })
  for(let i=1;i<path.length;i++)b.quad(edge[i-1][0],edge[i][0],edge[i][1],edge[i-1][1],tint,'soft')
}

/** Webbing that hangs in a loop and comes back up behind itself. Its weave
 * stays level along `side`, so the strap folds at the bottom like cloth. */
export function hanging(b:Build,path:XYZ[],w:number,tint:Paint,side:XYZ=[1,0,0]){
  const n=(path.length-1)*3,curve=new CatmullRomCurve3(path.map(V)),s=V(side).normalize().multiplyScalar(w/2)
  const at=(i:number,k:number)=>curve.getPoint(i/n).addScaledVector(s,k).toArray()
  for(let i=0;i<n;i++)b.quad(at(i,-1),at(i+1,-1),at(i+1,1),at(i,1),tint,'soft')
}
const arc=(x:number,y:number,r:number,from:number,to:number,n:number)=>Array.from({length:n+1},(_,i)=>{
  const a=from+(to-from)*i/n
  return [x+r*Math.cos(a),y+r*Math.sin(a)]
})
const claw=[[-.012,-.034],[-.009,-.038],[.007,-.038],[.0105,-.034],[.0135,-.012],...arc(-.006,.0185,.0215,-.1,Math.PI+.12,9),
  [-.026,.0125],[-.0215,.0125],...arc(-.0065,.0185,.0125,Math.PI+.1,-.1,7),[.004,-.003],[-.0115,-.011]]

// Tether hook with its sprung gate, two levers and the webbing eye.
export function hook(b:Build,p:XYZ,angle:number,size=1){
  b.at(p,()=>{
    const s=size
    stamp(b,polygon(claw.map(([x,y])=>[x*s,y*s])),.006*s,.011*s,steel)
    b.rod([-.0245*s,.018*s,.0005],[-.013*s,-.012*s,.0005],.0036*s,m.nickel,'metal',7)
    b.box([.0155*s,.002*s,.001],[.005*s,.036*s,.012*s],m.tungsten,'metal',.0015)
    b.box([-.014*s,-.022*s,.001],[.005*s,.022*s,.01*s],m.tungsten,'metal',.0015)
    b.piece(eye,new Matrix4().makeScale(s,s,s).setPosition(-.001*s,-.045*s,0),m.silver,'metal')
    screw(b,.002*s,.002*s,.0062*s,.003*s)
    screw(b,-.004*s,-.026*s,.0062*s,.003*s)
  },[0,0,angle])
}
export function reel(b:Build,p:XYZ,angle:number,serial:number){
  b.at(p,()=>{
    turned(b,[0,0,0],[[.044,-.012],[.046,-.008],[.046,.008],[.042,.014],[.018,.016],[0,.016],[0,-.012]],0x9ea19e,'metal',26)
    annulus(b,[0,0,.017],.03,.024,.003,m.tungsten,'metal',22)
    for(let i=0;i<6;i++)screw(b,.036*Math.cos(i*TAU/6),.036*Math.sin(i*TAU/6),.0135,.003)
    b.box([0,-.047,0],[.02,.022,.016],m.tungsten,'metal',.002)
    b.decal([0,0,.0166],.026,.0085,reelTag(serial))
    b.cable([[0,-.058,0],[.004,-.078,.004],[-.006,-.098,.003],[0,-.116,0]],.0013,0xc8c4b4,'soft',8,5)
    hook(b,[0,-.166,0],Math.PI,.86)
    hook(b,[0,.092,0],0,.86)
  },[0,0,angle])
}

/** Pistol grip tool, lying along x with the socket at +x and the grip down. */
export function pistolGrip(b:Build,p:XYZ,angle:number,number:number){
  b.at(p,()=>{
    b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.029,-.115],[.034,-.11],[.034,-.075],[.031,-.073],[.031,-.058],[.036,-.056],[.036,.012],[.033,.014],
        [.033,.052],[.036,.054],[.036,.072],[.03,.078],[.028,.1],[.021,.104],[.021,.142],[.024,.144],[.024,.158],[.017,.162],[.017,.205],[0,.205],[0,-.115]],steel,'machined',26)
      b.rod([0,0,.2],[0,0,.29],.0075,m.silver,'metal',10)
      b.rod([0,0,.285],[0,0,.325],.0125,m.nickel,'metal',6)
      for(const z of [-.092,.033,.063])annulus(b,[0,0,z+.004],.0375,.03,.008,m.tungsten,'metal',26)
      for(let i=0;i<16;i++){const a=i*TAU/16;b.rod([.0365*Math.cos(a),.0365*Math.sin(a),.056],[.0365*Math.cos(a),.0365*Math.sin(a),.07],.0023,m.nickel,'metal',5)}
    },[0,Math.PI/2,0])
    // Flat black side plates carry the number, dials and the trigger.
    b.box([-.018,.002,0],[.088,.068,.082],0x24272a,'anodized',.006)
    marker(b,(u,v)=>[-.004+u,.01+v,.0416],String(number),.036,0xe8e8e2,.004)
    b.disc([-.042,-.012,.043],.011,.008,m.silver,'metal',18)
    b.box([-.042,-.012,.0485],[.004,.017,.004],m.tungsten,'metal')
    b.box([.018,.037,.004],[.03,.008,.04],m.nickel,'metal',.002)
    // Grip and battery.
    b.box([-.012,-.078,0],[.036,.1,.034],0x9a9c98,'metal',.007)
    for(let i=0;i<5;i++)b.box([-.012,-.052-i*.014,.0172],[.031,.006,.002],0x2b2d2f,'rubber')
    b.box([.016,-.062,0],[.012,.034,.013],0x292b2c,'rubber',.003)
    cover(b,[-.014,-.152,.026],.066,.066,.052,0x8e918d,'metal',.008)
    legend(b,[-.014,-.142,.0265],.05,.0085,'PGT  BATTERY','foil')
    stock(b,[-.014,-.159,.0265],.045,number)
    for(const s of pair)for(const t of pair)screw(b,-.014+s*.026,-.152+t*.026,.0258,.0026)
    b.cable([[-.036,-.03,-.01],[-.062,-.06,-.004],[-.066,-.11,0],[-.046,-.15,-.004]],.0032,0x2a2b2b,'rubber',10,6)
    hook(b,[-.11,-.07,.01],2.6,.8)
  },[0,0,angle])
}
export function ratchetWrench(b:Build,p:XYZ,angle:number,length=.24){
  b.at(p,()=>{
    turned(b,[-length/2,0,0],[[.026,-.012],[.029,-.008],[.029,.008],[.025,.012],[0,.012],[0,-.012]],steel,'machined',22)
    b.disc([-length/2,0,.018],.009,.016,m.silver,'metal',4)
    b.box([-length*.24,0,0],[length*.42,.019,.011],0xa5a7a2,'metal',.003)
    b.box([length*.24,0,0],[length*.5,.029,.021],0x2c2f31,'rubber',.006)
    for(let i=0;i<6;i++)b.box([length*(.07+i*.06),0,.0108],[.006,.024,.001],0x3f4345,'rubber')
    b.hoop([length*.53,0,0],.012,.0025,m.silver,'metal',14)
    legend(b,[-length*.22,0,.0061],.05,.0075,'3/8  RATCHET','foil')
  },[0,0,angle])
}

/** Fabric caddy with a row of tethered tools under elastic loops. */
export function toolCaddy(b:Build,w:number,h:number,number:number){
  cover(b,[0,0,.012],w,h,.012,0xe3dfd2,'soft',.02)
  b.fitting('EVA tool caddy',[0,0,.012],w,h,()=>b.detail(()=>{
    for(const s of pair){
      b.box([0,s*(h/2-.009),.001],[w-.03,.013,.003],tan,'soft')
      b.box([s*(w/2-.009),0,.001],[.013,h-.03,.003],tan,'soft')
      for(const t of pair)annulus(b,[s*(w/2-.03),t*(h/2-.03),.005],.011,.0055,.004,m.nickel,'metal',14)
    }
    pistolGrip(b,[-w*.1,h*.22,.05],.06,number)
    ratchetWrench(b,[-w*.12,-h*.3,.02],.05)
    ratchetWrench(b,[-w*.1,-h*.42,.018],-.03,.2)
    reel(b,[w*.3,h*.03,.018],-.12,number*3+1)
    reel(b,[w*.42,-h*.02,.018],.09,number*3+2)
    // Bundle of coated wire ties in a sleeve.
    for(let i=0;i<7;i++)b.cable([[w*.2+i*.0062,h*.43,.012],[w*.2+i*.006,h*.33,.016+.003*Math.sin(i*2)],[w*.19+i*.0065,h*.12,.012]],.0023,i%2?0xc47b26:0xd9d7ca,'rubber',6,5)
    b.box([w*.2+.018,h*.36,.014],[.058,.032,.018],tan,'soft',.004)
    for(const [x,y,u,z] of [[-w*.32,h*.24,.034,.094],[.03,h*.24,.034,.094],[-w*.24,-h*.36,.03,.036],[w*.08,-h*.36,.03,.036]])
      strap(b,[[x,y+.082,.001],[x,y+.056,z*.62],[x,y+.02,z],[x,y-.02,z],[x,y-.056,z*.62],[x,y-.082,.001]],u,0xd9d3bf)
    legend(b,[-w*.33,-h*.12,.0006],.11,.019,'EVA  TOOLS  '+number)
    stock(b,[-w*.13,-h*.12,.0006],.07,number+6)
    for(const x of [.34,.43])pad(b,[x*w,h*.4,0],.032,.03,0xc4b893)
  }))
}

// Equipment tether: webbing with a hook at each end and its cam buckle.
export function tether(b:Build,path:XYZ[],face:XYZ,tint:Paint=tan){
  b.fitting('Equipment tether',[0,0,0],.5,.5,()=>b.detail(()=>{
    strap(b,path,.024,tint,face)
    const mid=Math.floor(path.length*.36),p=path[mid],q=path[mid+1]
    b.rod(p,[p[0]+(q[0]-p[0])*.3,p[1]+(q[1]-p[1])*.3,p[2]+(q[2]-p[2])*.3],.017,m.tungsten,'metal',4)
    const n=V(face).normalize()
    for(const [e,i] of [[path[0],path[1]],[path[path.length-1],path[path.length-2]]]){
      const up=V(e).sub(V(i)).normalize()
      b.face(V(e).addScaledVector(up,.04).toArray(),n,up,()=>hook(b,[0,0,0],0))
    }
  }))
}

/** Multi-connector for water, oxygen and power, parked on its bracket. */
export function umbilicalHead(b:Build,p:XYZ,side:number,serial:number){
  b.at(p,()=>{
    cover(b,[0,0,.036],.115,.085,.05,0xa7a9a4,'metal',.012)
    b.rod([0,0,.03],[0,0,.075],.036,m.nickel,'metal',22)
    b.fitting('Umbilical connector',[0,0,.036],.14,.12,()=>b.detail(()=>{
      for(const s of pair)for(const t of pair)screw(b,s*.046,t*.031,0,.0045)
      b.rod([-.05,.046,.004],[.05,.046,.004],.007,m.silver,'metal',10)
      for(const s of pair)b.box([s*.045,.043,-.006],[.012,.012,.03],m.tungsten,'metal')
      b.box([0,.052,.014],[.064,.012,.03],serial%2?m.red:m.blue,'metal',.003)
      led(b,-.034,-.032,0,true)
      legend(b,[.012,-.032,.0006],.058,.011,'SCU   EMU '+serial,'foil')
      b.box([side*.075,0,-.03],[.05,.03,.012],m.aluminum,'metal',.003)
      screw(b,side*.086,0,-.024,.005)
    }))
  })
}
