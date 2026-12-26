import {CatmullRomCurve3,CircleGeometry,Euler,Matrix4,Vector3} from 'three'
import {Build,Random,TAU,V,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {line} from './lines'
import {port} from './ports'
import {inscription as printed,stock} from './markings'
import {createCanvas} from '@napi-rs/canvas'
import {tile} from '../atlas'

// Flush heads, drilled holes and pads need only their front face.
const faces=new Map<number,CircleGeometry>()
export function dot(b:Build,x:number,y:number,z:number,r:number,tint:Paint,finish:'metal'|'rubber'|'polymer'|'paint'='metal',n=9){
  if(!faces.has(n))faces.set(n,new CircleGeometry(1,n))
  b.piece(faces.get(n)!,new Matrix4().makeScale(r,r,1).setPosition(x,y,z),tint,finish)
}
export function head(b:Build,x:number,y:number,z:number,r=.004,dark=false){
  b.disc([x,y,z+.0008],r,.0016,dark?m.gun:m.nickel,'metal',7)
  b.box([x,y,z+.0017],[r*1.3,r*.28,.0003],m.black,'rubber')
}

const ruler=createCanvas(8,8).getContext('2d')
const width=(text:string)=>{
  const strong=text.startsWith('*')
  ruler.font=(strong?'bold ':'')+'40px Helvetica, sans-serif'
  return ruler.measureText(strong?text.slice(1):text).width/40
}
// Lettering on a face. The print is trimmed to the words, because its
// ground can differ slightly in shade from the panel around it. A tag
// that is itself a label keeps its full ground.
export function inscription(b:Build,p:XYZ,w:number,h:number,lines:string[],color:Paint,full=false){
  if(full)return printed(b,p,w,h,lines,color)
  const size=h*.773/lines.length
  printed(b,p,Math.min(w,(Math.max(...lines.map(width))+.25)*size/.952),h,lines,color)
}
// Pale lettering on a coloured key.
export function keyText(b:Build,p:XYZ,w:number,h:number,text:string,color:number){
  const wide=Math.min(w,(width('*'+text)+.3)*h*.82),W=Math.round(wide*2200),H=Math.round(h*2200)
  b.decal(p,wide,h,tile('Key '+text+color+' '+W+' '+H,W,H,g=>{
    g.fillStyle='#'+color.toString(16).padStart(6,'0');g.fillRect(0,0,W,H)
    g.fillStyle='#f4efe4';g.font='bold '+Math.round(H*.82)+'px Helvetica, sans-serif'
    g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,H*.55,W-3)
  }))
}

export const felt=0xb3ae9f,tan=0xb89d73,extrusion=0xc3c7c6,sides=[-1,1]

// A quarter-turn fastener sunk into the fabric panel. The bail lies in
// the pan and the slotted head sits beside it.
export function catchPlate(b:Build,x:number,y:number,z:number,angle=0){
  b.at([x,y,z],()=>{
    cover(b,[0,0,.003],.05,.034,.003,m.gun,'metal',.004)
    dot(b,.019,.01,.0034,.0034,m.nickel,'metal',6)
    dot(b,.019,-.01,.0034,.0034,m.nickel,'metal',6)
    b.quad([-.0185,-.011,.0034],[.0105,-.011,.0034],[.0105,.011,.0034],[-.0185,.011,.0034],m.black,'rubber')
    b.cable([[-.015,-.007,.004],[.004,-.0085,.007],[.009,0,.008],[.004,.0085,.007],[-.015,.007,.004]],
      .0018,m.silver,'metal',10,3)
  },[0,0,angle])
}
export function dataPlate(b:Build,x:number,y:number,z:number,lines:string[],w=.062){
  const h=w*.46
  b.at([x,y,z],()=>{
    cover(b,[0,0,.0018],w,h,.0018,m.aluminum,'metal',.002)
    inscription(b,[0,0,.0024],w*.8,h*.78,lines,0xc4c6c2,true)
    b.detail(()=>{for(const s of sides)dot(b,s*w*.445,0,.0021,.0018,m.iron,'metal',6)})
  })
}

export type Pane=[left:number,right:number,bottom:number,top:number,tint?:Paint]
// Fabric-faced panels clip over the equipment behind the wall. The gaps
// open onto the dark frame, so every pane has a real edge and thickness.
export function fabricWall(b:Build,w:number,h:number,panes:Pane[],serial:number){
  b.box([0,0,.012],[w-.013,h-.004,.045],0x3a3c36,'metal')
  const r=new Random(serial*7919+53)
  b.fitting('Wall panels',[0,0,.0605],w*.98,h*.98,()=>{
    for(const [n,[a,c,d,e,tint]] of panes.entries()){
      const width=c-a,height=e-d,x=(a+c)*.5,y=(d+e)*.5
      b.box([x,y,-.014],[width-.007,height-.007,.028],tint??felt,'soft',.0045)
      if(width<.2||height<.16)continue
      for(const s of sides)for(const t of sides){
        if(r.chance(.2))continue
        const across=width>height
        catchPlate(b,x+s*(width*.5-.043),y+t*(height*.5-.035),0,across?s>0?0:Math.PI:t*Math.PI/2)
      }
      // Hook patches wait for whatever has to be parked there next.
      b.detail(()=>{
        for(let i=Math.round(width*height*6);i>0;i--){
          const s=r.pick([.022,.028,.034])
          b.at([x+r.range(-.43,.43)*width,y+r.range(-.4,.4)*height,.0008],()=>
            b.box([0,0,0],[s,s*r.pick([1,1,1.7]),.0022],r.pick([0xe3e1d7,0xd9d5c6,0xc3c4bd]),'soft'),[0,0,r.range(-.12,.12)])
        }
      })
      if(n%2===0)dataPlate(b,x-width*.5+.062,y+height*.5-.082,0,['*'+(serial*10+n+1)])
    }
  })
}

// Square extrusion on black standoffs. Cameras, arms and lamps clamp to
// these all along the working compartment.
export function rail(b:Build,x:number,y0:number,y1:number,z=.1,marks:number[]=[]){
  const mid=(y0+y1)*.5,length=y1-y0
  b.box([x,mid,z],[.027,length-.03,.027],extrusion,'metal',.004)
  b.fitting('Equipment rail',[x,mid,0],.06,length,()=>{
    for(const s of sides){
      const y=s*(length*.5-.012)
      b.box([0,y,z-.0205],[.039,.031,.074],0x211f20,'polymer',.005)
      b.box([0,y+s*.004,.041],[.058,.045,.012],0x211f20,'polymer',.003)
      b.detail(()=>{
        for(const t of sides)dot(b,t*.021,y+s*.004,.0472,.0046,m.nickel,'metal',7)
        dot(b,0,y,z+.0167,.0055,m.nickel,'metal',7)
      })
    }
    for(const t of marks)b.box([0,length*(t-.5),z],[.0285,.022,.0285],0xe5c53b,'soft')
    b.detail(()=>{
      for(const s of sides)b.box([s*.0045,0,z+.0136],[.0014,length-.06,.0008],m.tungsten,'metal')
    })
  })
}
export function crossRail(b:Build,x0:number,x1:number,y:number,z=.1,marks:number[]=[]){
  b.at([0,y,0],()=>rail(b,0,-x1,-x0,z,marks),[0,0,Math.PI/2])
}

// Flat webbing pulled over equipment along a taut path. Both edges are
// folded under, with a ladder buckle where the loose tail comes back.
export function strap(b:Build,path:XYZ[],width:number,tint:Paint=tan,upright=false,buckle=0){
  const curve=new CatmullRomCurve3(path.map(V),false,'catmullrom',.32)
  const length=curve.getLength(),n=Math.max(path.length*2,Math.ceil(length/.05))
  const across=upright?new Vector3(1,0,0):new Vector3(0,1,0)
  const axis=upright?1:0,forward=path[path.length-1][axis]>path[0][axis]?1:-1
  const frame=(t:number)=>{
    const pt=curve.getPointAt(t),along=curve.getTangentAt(t).multiplyScalar(forward)
    const out=(upright?across.clone().cross(along):along.clone().cross(across)).normalize()
    return {pt,along,out}
  }
  const rows=Array.from({length:n+1},(_,i)=>{
    const {pt,out}=frame(i/n)
    return [[-.5,-.0011],[-.46,.0003],[0,.0008],[.46,.0003],[.5,-.0011],[0,-.0011]].map(([s,z])=>
      pt.clone().addScaledVector(across,s*width).addScaledVector(out,z).toArray() as XYZ)
  })
  if(upright!==forward>0)rows.reverse()
  b.loft(rows,tint,'soft')
  for(const t of [0,1]){
    const p=curve.getPointAt(t)
    b.at([p.x,p.y,p.z],()=>{
      b.box([0,0,.001],upright?[width+.014,.03,.005]:[.03,width+.014,.005],m.gun,'metal')
      b.detail(()=>{for(const s of sides)dot(b,upright?s*width*.4:0,upright?0:s*width*.4,.0038,.003,m.nickel,'metal',6)})
    })
  }
  if(!buckle)return
  const {pt,along,out}=frame(buckle)
  b.face(pt.toArray() as XYZ,out,along,()=>clasp(b,width,tint))
}
function clasp(b:Build,w:number,tint:Paint){
  for(const s of sides)b.box([s*(w*.5+.003),0,.003],[.005,.034,.006],0x1b1b1c,'polymer')
  for(const y of [-.0145,0,.0145])b.box([0,y,.0045],[w+.008,.0052,.005],0x1b1b1c,'polymer')
  b.detail(()=>b.box([0,-.034,.0038],[w*.94,.045,.0016],tint,'soft'))
}

// Two crossing families of shock cord on a bound frame. The knots ride
// over whatever is behind, following the given height above the wall.
export function net(b:Build,w:number,h:number,pitch:number,depth:(x:number,y:number)=>number,tint:Paint=0x24272a){
  const hem:XYZ[]=[]
  for(const [x,y] of [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]])
    hem.push([x*w*.5,y*h*.5,depth(x*w*.5,y*h*.5)])
  for(let i=0;i<4;i++){
    const a=hem[i*2],c=hem[i*2+2]
    b.cable(Array.from({length:7},(_,k):XYZ=>{
      const x=a[0]+(c[0]-a[0])*k/6,y=a[1]+(c[1]-a[1])*k/6
      return [x,y,depth(x,y)]
    }),.0052,tint,'soft',12,6)
  }
  const reach=(w+h)*.5
  for(const s of sides)for(let c=-reach+pitch*.5;c<reach;c+=pitch){
    // Clip each diagonal to the frame, then lay it over the load.
    const pts:XYZ[]=[]
    const lo=Math.max(-w*.5,s>0?-h*.5-c:c-h*.5),hi=Math.min(w*.5,s>0?h*.5-c:c+h*.5)
    if(hi-lo<.02)continue
    const n=Math.max(3,Math.ceil((hi-lo)/.034))
    for(let i=0;i<=n;i++){
      const x=lo+(hi-lo)*i/n,y=s>0?x+c:c-x
      pts.push([x,y,depth(x,y)+s*.0009])
    }
    // Elastic takes the shortest way across a hollow.
    for(let pass=0;pass<12;pass++)for(let i=1;i<n;i++)
      pts[i][2]=Math.max(pts[i][2],(pts[i-1][2]+pts[i+1][2])*.5)
    b.cable(pts,.0019,tint,'soft',n+2,3)
  }
  for(const s of sides)for(const t of sides){
    const x=s*w*.5,y=t*h*.5,z=depth(x,y)
    b.cable([[x,y,z],[x+s*.012,y+t*.014,z-.012],[x+s*.012,y+t*.014,.004]],.003,m.silver,'metal',6,6)
    b.disc([x+s*.012,y+t*.014,.004],.012,.008,m.nickel,'metal',12)
  }
}

// A soft parcel stuffed behind a net: a rounded pillow with creases
// that gather toward its corners.
export function parcel(b:Build,p:XYZ,w:number,h:number,d:number,tint:Paint,serial:number,angle=0,note?:string[]){
  const r=new Random(serial*6151+17),a=r.range(0,TAU),c=r.range(0,TAU),e=r.range(0,TAU)
  b.at(p,()=>{
    const rows:XYZ[][]=[],n=32
    for(const [scale,z] of [[.95,-.02],[.99,.2],[1.01,.45],[1,.7],[.965,.86],[.89,.945],[.72,.98],[.4,1],[.0001,1]]){
      rows.push(Array.from({length:n},(_,i)=>{
        const t=TAU*i/n,x=Math.cos(t),y=Math.sin(t)
        const k=1/Math.pow(Math.abs(x)**6+Math.abs(y)**6,1/6)
        const fold=scale<.5?0:.009*Math.sin(5*t+a+z*3)+.011*Math.sin(11*t+c-z*4)+.008*Math.sin(17*t+e+z*6)
        return [x*k*w*.5*scale*(1+fold*scale),y*k*h*.5*scale*(1+fold*scale),
          d*z*(1+.04*Math.sin(3*t+c)*scale**3)+(z>.6&&scale>.5?(.004*Math.sin(7*t+a)+.0035*Math.sin(13*t+e))*scale*scale:0)]
      }))
    }
    b.loft(rows,tint,'soft')
    // Sewn seam where the gusset meets the face.
    b.detail(()=>b.cable([...rows[4],rows[4][0]],.0021,tint,'soft',n,4))
    if(note){
      const width=Math.min(.12,w*.55)
      b.box([0,0,d+.0025],[width+.006,width*.5+.006,.005],m.tape,'soft')
      inscription(b,[0,0,d+.0056],width,width*.5,note,0xeeeade,true)
    }
  },[0,0,angle])
}

// Hand-coiled lead bound at two places. Every lap has its own radius,
// so the bundle stays a bundle in profile.
export function skein(b:Build,at:XYZ,rx:number,ry:number,wire:number,laps:number,tint:Paint,serial:number,angle=0){
  const r=new Random(serial*3571+7)
  b.at(at,()=>{
    for(let k=0;k<laps;k++){
      const a=r.range(0,TAU),scale=1-.021*(k%4)+r.range(-.02,.02),z=wire*(1+1.7*Math.floor(k/4))+r.range(0,wire)
      const pts=Array.from({length:13},(_,i):XYZ=>{
        const t=TAU*i/12
        return [rx*scale*Math.cos(t)*(1+.02*Math.sin(3*t+a)),ry*scale*Math.sin(t)*(1+.024*Math.cos(2*t+a)),
          z+wire*.7*Math.sin(3*t+a)]
      })
      b.cable(pts,wire,tint,'rubber',wire>.005?40:30,wire>.005?6:5)
    }
    const deep=wire*(2.6+1.7*Math.ceil(laps/4))
    for(const s of sides)b.at([s*rx*.97,0,deep*.45],()=>{
      b.box([0,0,0],[wire*7.4,.021,deep],0x191a1b,'soft',.004)
    },[0,0,s*.12])
  },[0,0,angle])
}

export function assetTag(b:Build,x:number,y:number,z:number,w:number,serial:number){
  b.box([x,y,z+.0004],[w+.002,w*.34,.0008],m.tape,'soft')
  stock(b,[x,y,z+.0014],w,serial)
}

// Power and data runs come out from behind a unit, are tied down along
// the wall and pass behind the conduit at the ceiling or deck. With a
// socket, the run starts in a locking plug instead.
export function run(b:Build,path:XYZ[],r:number,tint:Paint=0xdedbcf,tag?:string,socket=false){
  b.fitting('Equipment lead',[0,0,0],.3,.8,()=>{
    const q=r*1.9,[x,y,z]=path[0]
    if(socket)port(b,[x,y,z],q,'plug')
    line(b,socket?[[x,y,z+q*2.55],...path.slice(1)]:path,r,{color:tint,ties:[.28,.57,.85],tags:tag?[[.43,tag]]:[]})
  })
}

// Swivel post that carries a portable computer above a desk.
export function laptopPost(b:Build,at:XYZ,angle:XYZ,scale:number,desk:XYZ){
  const local=new Matrix4().makeRotationFromEuler(new Euler(...angle)).setPosition(...at)
  // Its base is folded 72 degrees out from the display.
  const tray=local.clone().multiply(new Matrix4().makeRotationX(-1.26).setPosition(0,-.122*scale,0))
  const top=V([0,-.106*scale,-.0105]).applyMatrix4(tray),axis=V([0,0,1]).transformDirection(tray)
  const foot=V(desk),knee=top.clone().addScaledVector(axis,-.03)
  b.fitting('Laptop post',[0,0,0],.2,.2,()=>{
    const rod=(p:Vector3,q:Vector3,r:number,c:Paint,f:'metal'|'polymer'|'rubber'='metal',n=20)=>b.rod(p.toArray() as XYZ,q.toArray() as XYZ,r,c,f,n)
    const up=(p:Vector3,d:number)=>p.clone().add(new Vector3(0,d,0))
    rod(foot,up(foot,.008),.043,m.gun,'metal',30)
    rod(up(foot,.008),up(foot,.02),.017,m.nickel)
    rod(up(foot,.014),knee,.0095,m.aluminum)
    b.sphere(knee.toArray() as XYZ,[.0165,.0165,.0165],m.gun,'polymer')
    rod(knee,top,.011,m.nickel)
    rod(top.clone().addScaledVector(axis,-.006),top,.038,m.gun,'metal',30)
  })
}

// A portable computer carries a short power tail. Join it to a socket
// on the wall behind, given the placement of the computer.
export function laptopSupply(b:Build,at:XYZ,angle:XYZ,scale:number,socket:XYZ){
  const w=.368*scale,h=.244*scale
  const local=new Matrix4().makeRotationFromEuler(new Euler(...angle)).setPosition(...at)
  const tail=(x:number,y:number,z:number)=>V([x,y,z]).applyMatrix4(local).toArray() as XYZ
  const [x,y,z]=socket,end=tail(-w*.7,-h*1.1,-.149),near=tail(-w*.7,-h*1.16,-.19)
  b.fitting('Laptop supply',[0,0,0],.3,.3,()=>{
    b.cable([end,near,[(near[0]+x)*.5,Math.min(near[1],y)-.035,(near[2]+z)*.5+.02],[x,y-.012,z+.05],[x,y,z+.032]],.005,0x16181a,'rubber',22,8)
    b.box([x,y,z+.004],[.048,.048,.008],m.nickel,'metal',.002)
    b.disc([x,y,z+.02],.0135,.03,0x26282a,'polymer',18)
    b.disc([x,y,z+.012],.0165,.007,m.silver,'metal',18)
  })
}
