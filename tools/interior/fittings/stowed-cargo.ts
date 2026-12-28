import {Build,Random,TAU,V,Y,type Paint,type XYZ} from '../mesh'
import {cargoCard,cargoNotice,cargoTag,tile} from '../atlas'
import {marker} from '../cargo-bag'
import type {Restraints} from './cargo-strap'
import {CargoNet} from './cargo-net'
import {polygon,stamp} from './punch'
import {roundRect} from './shell'
import {cover,latch,locker,metal as m} from './mechanical'
import {rivet as screw} from './fasteners'
import {legend} from './markings'
import {pad} from './restraints'

const pair=[-1,1]

/** Footman loop screwed to a panel, for the hook of a cord. */
export function tiedown(b:Build,x:number,y:number,z:number,turn=0){
  b.fitting('Tie-down',[x,y,z],.05,.05,()=>b.detail(()=>b.at([0,0,0],()=>{
    b.box([0,0,.002],[.05,.02,.004],m.aluminum,'metal',.0015)
    b.cable([[-.013,0,.003],[-.012,0,.02],[0,0,.0245],[.012,0,.02],[.013,0,.003]],.0026,m.nickel,'metal',10,6)
    for(const s of pair)screw(b,s*.02,0,.004,.0036)
  },[0,0,turn])))
}

// Leave the long spans of the lid rim open for the two handholds.
// Each one has a radiused mouth, a foam wall and a rubber backing.
function crateLid(b:Build,w:number,h:number,d:number,foam:Paint){
  const bevel=.008,corner=.015,n=3
  const rim=(inset:number,z:number)=>roundRect(w-2*inset,h-2*inset,corner-inset,z,n)
  const top=rim(bevel,0),lip=rim(0,-bevel),base=rim(0,-d+bevel)
  stamp(b,polygon(top),0,0,foam,'polymer')
  b.loft([lip,top],foam,'polymer')
  b.loft([rim(.012,-d-.004),base],foam,'polymer')
  for(let i=0;i<lip.length;i++){
    const j=(i+1)%lip.length
    if(j%(2*(n+1)))b.quad(base[i],base[j],lip[j],lip[i],foam,'polymer')
  }
  for(const side of pair)b.face([side*w/2,0,-d/2],V([side,0,0]),Y,()=>{
    const x=d/2-bevel,y=h/2-corner,span=Math.min(.115,h*.45)
    const wall=polygon([[-x,-y],[x,-y],[x,y],[-x,y]])
    const pocket=(pad:number,z:number)=>roundRect(d*.51-pad*2,span-pad*2,.014-pad,z,n)
    const opening=pocket(0,0),floor=pocket(.005,-.035)
    wall.holes.push(polygon([...opening].reverse()))
    stamp(b,wall,0,0,foam,'polymer')
    b.loft([opening,pocket(.004,-.004),floor],i=>i===0?foam:0x74767a,'polymer')
    stamp(b,polygon(floor),-.035,0,0x373739,'rubber')
  })
}

// White polyethylene foam crate. A lid rests on the tray, tape holds the
// lid, and the part number is written across the front.
export function crate(b:Build,r:Random,p:XYZ,w:number,h:number,d:number,turn:number,label:string){
  const foam=r.pick([0xf0efe9,0xe9e7df,0xeceae4]),tape=r.pick([0xc98a2e,0xdedcd2,0xb9ad8a])
  b.at(p,()=>{
    const lid=Math.min(.075,d*.3),n=3
    b.box([0,0,(d-lid)/2],[w-.012,h-.012,d-lid],foam,'polymer',.011)
    b.at([0,0,d],()=>crateLid(b,w,h,lid,foam))
    b.fitting('Foam crate',[0,0,d],w,h,()=>b.detail(()=>{
      const z=.0008,wide=.042
      for(const s of pair){
        const strip:XYZ[]=[]
        for(const t of pair){
          const end:XYZ[]=[[-.009,-lid*1.54],[-.005,-lid], [.0014,-lid+.008],[.0014,-.007],[-.007,z]]
            .map(([y,z]):XYZ=>[s*w*.31,t*(h/2+y),z])
          strip.push(...(t<0?end:end.reverse()))
        }
        const edge=(k:number)=>strip.map(([x,y,z]):XYZ=>[x+k*wide/2,y,z])
        const a=edge(-1),c=edge(1)
        for(let i=1;i<a.length;i++)b.quad(a[i-1],c[i-1],c[i],a[i],tape,'paint')
      }
      for(let i=0;i<n;i++)b.disc([(i-1)*w*.2,-h*.36,z],.011,.0016,0xd5d3cb,'polymer',14)
      b.decal([-w*.02,h*.3,z+.0009],Math.min(.13,w*.3),Math.min(.057,w*.131),cargoTag(label.length+Math.floor(w*97)))
      b.decal([0,-h*.2,z+.0009],.115,.072,cargoNotice(2))
      marker(b,(u,v)=>[u,v+h*.06,z+.0012],label,Math.min(.06,(w*.62-.06)/(label.length*.72),h*.186),0x25262b,.0049)
      for(const s of pair)for(const t of pair)b.box([s*(w/2-.028),t*(h/2-.02),z],[.034,.03,.004],0xd9d7cf,'soft')
    }))
  },[0,0,turn])
}

// The resupply rack: painted doors of several sizes in one frame.
const stores=['CREW PREFERENCE','FILTERS','OFFICE SUPPLIES','PAYLOAD HARDWARE','HYGIENE','LAMPS / BULBS','CLOTHING','WIPES / TOWELS']
export function lockers(b:Build,r:Random,w:number,h:number,serial:number){
  b.box([0,0,.05],[w,h,.07],m.gun,'metal')
  const plan=[[[.5,.5],.31],[[.36,.64],.24],[[1],.19],[[.5,.5],.26]] as [number[],number][]
  if(serial%2)plan.reverse()
  let y=h/2
  let n=0
  for(const [columns,share] of plan){
    const tall=h*share
    let x=-w/2
    for(const c of columns){
      const wide=w*c,at:XYZ=[x+wide/2,y-tall/2,.085]
      const id=serial*7+n*5+1
      const tint=r.pick([0xd8d6cb,0xcfd1cd,0xe0ded3,0xc6cac8])
      b.fitting('Resupply locker',at,wide,tall,()=>{
        locker(b,[0,0,.012],wide-.008,tall-.008,id,tint,stores[(serial+n)%8])
        b.detail(()=>{
          pad(b,[wide*.29,tall*.3,.0245],.046,.042,0xe9e6da)
          legend(b,[-wide*.16,-tall*.36,.0245],Math.min(.12,wide*.3),.018,'PMM1  '+'FPAO'[serial%4]+(n+1),'foil')
          if(n%3===1)b.decal([wide*.3,-tall*.3,.0246],.1,.0625,cargoNotice(1))
        })
      })
      x+=wide;n++
    }
    y-=tall
  }
  for(const s of pair){
    cover(b,[s*(w/2+.004),0,.114],.022,h-.01,.05,m.aluminum,'metal',.003)
    b.fitting('Rack frame',[s*(w/2+.004),0,.114],.03,h,()=>b.detail(()=>{for(let i=-6;i<=6;i++)screw(b,0,i*h*.076,0,.0045)}))
  }
}

/** Diagonal lacing on Leonardo's seat tracks. Both families of cords
 * share the same crossing points and the border turns every corner. */
export function net(b:Build,load:Restraints,w:number,h:number,tint:Paint=0x9c9a8c,pitch=.092){
  const X=w/2,Y=h/2,z=.16
  const cover=new CargoNet(b,load,w,h,z,tint)
  for(const q of pair)for(let k=-Math.floor((X+Y)/pitch);k<=(X+Y)/pitch;k++){
    const o=k*pitch,lo=Math.max(-X,-Y-q*o),hi=Math.min(X,Y-q*o)
    if(hi-lo<.03)continue
    const at=(x:number):[number,number]=>[x,q*x+o]
    const knots=[at(lo)]
    for(let j=Math.ceil(2*lo/pitch);j<2*hi/pitch;j++){
      const x=j*pitch/2
      if(x-lo>.001&&hi-x>.001)knots.push(at(x))
    }
    knots.push(at(hi))
    cover.run(knots,.0023,q*.0007)
  }
  const hem=(off:number,lift:number)=>[
    [-X-off,-Y-off,z+lift],[X+off,-Y-off,z+lift],[X+off,Y+off,z+lift],[-X-off,Y+off,z+lift],
  ] as XYZ[]
  b.loft([hem(.014,-.004),hem(.014,.003),hem(-.014,.003),hem(-.014,-.004),hem(.014,-.004)],0x4c5d50)
  b.fitting('Cargo net',[0,0,0],w,h,()=>b.detail(()=>{
    for(const x of pair)for(const y of [-1,-.34,.34,1]){
      const u=x*X,v=y*Y
      b.box([u,v,z+.004],[.034,.022,.009],m.nickel,'metal',.003)
      b.cable([[u,v,z],[u+x*.02,v,.143],[u+x*.034,v,.1]],.0035,m.nickel,'metal',5,5)
    }
    for(let i=-2;i<=2;i++)for(let j=-3;j<=3;j++){
      const x=i*pitch*2,y=j*pitch*2
      if(Math.abs(x)<X&&Math.abs(y)<Y){
        const [u,v,z]=cover.at(x,y)
        b.rod([u,v-.004,z],[u,v+.004,z],.005,tint,'soft',5)
      }
    }
  }))
}

/** Roll of tape, coiled strap or other round stock hung on the rails. */
export function coil(b:Build,p:XYZ,r:number,tint:Paint,turns=4){
  b.at(p,()=>{
    const pts:XYZ[]=[]
    for(let i=0;i<=turns*12;i++){
      const a=i*TAU/12
      pts.push([r*(1+.04*Math.sin(3*a+i*.1))*Math.cos(a),r*(1+.05*Math.cos(2*a-i*.07))*Math.sin(a),.006+.0025*i/12+.002*Math.sin(2*a)])
    }
    b.cable(pts,.0036,tint,'soft',pts.length*2,5)
    b.box([0,r,.01],[.017,.03,.026],0xe5e2d5,'soft',.003)
  })
}

export const waterCard=()=>tile('water bag card',132,74,c=>{
  c.fillStyle='#1f6b4b';c.fillRect(0,0,132,74)
  c.fillStyle='#f2f4ee';c.textAlign='center'
  c.font='bold 20px Helvetica, sans-serif';c.fillText('TECHNICAL',66,25,120)
  c.font='bold 11px Helvetica, sans-serif';c.fillText('ТЕХНИЧЕСКАЯ  ВОДА',66,42,120)
  c.fillText('NOT FOR DRINKING',66,59,120)
  c.strokeStyle='#e7ebe3';c.lineWidth=1.5;c.strokeRect(3,3,126,68)
})
// Contingency water container: a rubberised duffel with a drawn neck at
// each end. The long axis lies in the plane of the rack.
export function waterBag(b:Build,r:Random,p:XYZ,radius:number,length:number,upright:boolean,turn=0){
  const s=new Random(Math.floor(r.f()*1e9)),phase=s.range(0,TAU),n=24
  const cloth=s.pick([0xe9e7df,0xe3e0d5,0xeeece6]),band=s.pick([0xd7d1bb,0xcfcabd])
  const step=TAU/n,tag=radius*4*step*(74/132)/length
  const knots=[-1,-.975,-.93,-.86,-.77,-.61,-.50,-.38,-tag,tag,.38,.5,.61,.77,.86,.93,.975,1]
  const rows=knots.map(t=>Array.from({length:n},(_,j):XYZ=>{
    const a=-j*step,end=Math.max(0,Math.abs(t)-.72)/.28,neck=Math.sqrt(Math.max(.012,1-end**2.4))
    const R=radius*neck*(1+.018*Math.sin(5*a+phase)*(.3+end)+.03*end*Math.sin(11*a+phase)+.012*Math.sin(9*t+3*a))
      -.009*Math.exp(-((Math.abs(t)-.44)**2)*180)
    return [R*Math.cos(a),t*length/2,R*Math.sin(a)]
  }))
  // Follow the diagonal used by loft, including the flatter span of
  // each band. This keeps the patches and marker strokes on the shell.
  const at=(a:number,t:number,lift=0):XYZ=>{
    const u=n-a/step,i=Math.floor(u),j=knots.findIndex(v=>v>=t)-1
    const s=u-i,q=(t-knots[j])/(knots[j+1]-knots[j])
    const from=rows[j][i%n],to=rows[j+1][(i+1)%n],third=q>s?rows[j+1][i%n]:rows[j][(i+1)%n]
    const blend=(k:number)=>from[k]*(1-Math.max(q,s))+to[k]*Math.min(q,s)+third[k]*Math.abs(q-s)
    return [blend(0)+Math.cos(a)*lift,t*length/2,blend(2)+Math.sin(a)*lift]
  }
  b.at(p,()=>{
    // The restraining bands replace two rows of cloth.
    b.loft(rows,i=>Math.abs(Math.abs(knots[i]+knots[i+1])-.88)<.001?band:cloth)
    b.fitting('Water container',[0,0,radius],radius*2,length,()=>b.detail(()=>b.at([0,0,-radius],()=>{
      const print=waterCard()
      const label=(i:number,side:number,lift:number)=>at(Math.PI/2+(2-i)*step,side*tag,lift)
      const seam=(lift:number)=>[0,1,2,3,4].map(i=>label(i,-1,lift)).concat([4,3,2,1,0].map(i=>label(i,1,lift)))
      b.loft([seam(0),seam(.0024)],0xd3d1bb)
      for(let i=0;i<4;i++)b.quad(label(i,-1,.0024),label(i+1,-1,.0024),label(i+1,1,.0024),label(i,1,.0024),
        0xffffff,'print',[print[0]+print[2]*i/4,print[1],print[2]/4,print[3]])
      for(const [a,t] of [[.72,.62],[2.38,-.64],[2.56,.12],[.66,-.2]]){
        // A flat label cuts into the bulge at the neck. Turn the tape
        // exactly where the underlying cloth changes circumferential row.
        const left=a+.021/radius,right=a-.021/radius
        const angles=[left]
        for(let i=Math.floor((left-.001)/step);i*step>right+.001;i--)angles.push(i*step)
        angles.push(right)
        const levels=[t-.04,...knots.filter(v=>v>t-.039&&v<t+.039),t+.04]
        const edge=(z:number)=>[
          ...angles.slice(0,-1).map(u=>at(u,t-.04,z)),...levels.slice(0,-1).map(v=>at(right,v,z)),
          ...angles.slice(1).reverse().map(u=>at(u,t+.04,z)),...levels.slice(1).reverse().map(v=>at(left,v,z)),
        ]
        const tape=s.chance(.6)?0x5a86ad:0xd8d5c8
        b.loft([edge(-.001),edge(.0026)],tape)
        const point=(i:number,j:number)=>at(angles[i],levels[j],.0026)
        for(let i=1;i<angles.length;i++)for(let j=1;j<levels.length;j++)
          b.quad(point(i-1,j-1),point(i,j-1),point(i,j),point(i-1,j),tape,'soft')
      }
      const strap=Array.from({length:9},(_,i)=>{
        const lift=-.0015+.042*Math.sin(Math.PI*i/8)
        return [[1,0],[.87,.0026],[-.87,.0026],[-1,0],[0,-.0026]].map(([x,z])=>
          at(Math.PI/2+.78+x*.016/radius,-.44+.88*i/8,lift+z))
      })
      b.loft(strap,band)
      for(const t of [-.44,.44]){
        const a=Math.PI/2-.734
        b.face(at(a,t),V([Math.cos(a),0,Math.sin(a)]),Y,()=>{
          b.box([0,0,.003],[.037,.034,.013],0x34373a,'polymer',.002)
          b.box([0,0,.01],[.021,.013,.004],m.nickel,'metal')
        })
      }
      for(const t of [-1,1]){
        const y=t*length/2
        b.rod([0,y-t*.01,0],[0,y+t*.012,0],radius*.13,band,'soft',10)
        b.disc([0,y+t*.01,radius*.12],.012,.02,0x2c2f33,'polymer',10)
        b.cable([[0,y,radius*.13],[.03,y+t*.02,radius*.2],[.05,y-t*.02,radius*.42],[.03,y-t*.07,radius*.7]],.0026,0x3a3a38,'soft',8,5)
      }
      marker(b,(x,y)=>at(Math.PI/2-x/radius,.62+y*2/length,.0035),String(1100+Math.floor(s.f()*90)),.036,0x25262b,.0036)
    })))
  },[0,0,(upright?0:Math.PI/2)+turn])
}

// Stowage door of the Japanese racks: a framed panel with pressed
// stiffening beads, a flush pull, cam latches and its contents card.
export function storeDoor(b:Build,p:XYZ,w:number,h:number,serial:number,tint:Paint,code:string){
  b.at(p,()=>{
    cover(b,[0,0,.012],w-.008,h-.008,.03,tint,'paint',.012)
    cover(b,[0,0,.018],w-.05,h-.05,.008,tint,'paint',.014)
    b.fitting('Stowage door',[0,0,.018],w,h,()=>{
      const small=Math.min(w,h),wide=w>h,X=w/2-.045,Y=h/2-.045
      // Pressed beads leave clear flats for the pull and the paperwork.
      b.detail(()=>{
        const bead=(x:number,y:number,l:number,up:boolean)=>{
          b.at([x,y,0],()=>{
            b.rod([-l/2,0,-.0015],[l/2,0,-.0015],.0055,tint,'paint',8)
            for(const s of pair)b.at([s*l/2,0,-.0015],()=>b.box([0,0,0],[.0078,.0078,.0078],tint),[Math.PI/4,0,Math.PI/4])
          },[0,0,up?Math.PI/2:0])
        }
        if(wide){
          for(const s of w<.68?[1]:pair)bead(0,s*(Y-.012),w*.66,false)
          for(const y of [-.18,.18])bead(w*.17,y*h,w*.27,false)
        }else{
          for(const s of pair)bead(s*(X-.012),0,h*.66,true)
          for(const x of [-.16,.16])bead(x*w,-h*.17,h*.3,true)
        }
        for(let i=0;i<=Math.floor(w/.16);i++)for(const s of pair)screw(b,-w/2+.018+(w-.036)*i/Math.floor(w/.16),s*(h/2-.017),-.006,.0036)
        for(let i=1;i<Math.floor(h/.16);i++)for(const s of pair)screw(b,s*(w/2-.017),-h/2+h*i/Math.floor(h/.16),-.006,.0036)
      })
      for(const s of pair)for(const t of wide||small<.4?[0]:pair)latch(b,s*X*.985,t*Y*.75,0,s<0?0:Math.PI,.0165)
      // Flush pull: a dished cup with a hinged bail.
      const k=Math.min(.186,small*.6,w*(wide?.235:.62)),size=Math.min(.05,small*.13,w*(wide?.19:.6)/(code.length*.72)),end=.055
      const doc:XYZ=wide?[-X+end+k/2,0,0]:[0,h*.33,0]
      const pull:XYZ=wide?[w<.68?k/2:(k-size*code.length*.72)/2,0,0]:[0,h*.08,0]
      b.at(pull,()=>{
        cover(b,[0,0,.0012],.156,.084,.003,m.nickel,'metal',.012)
        cover(b,[0,0,.0016],.132,.061,.002,0x2f3336,'rubber',.014)
        b.rod([-.05,.012,.012],[.05,.012,.012],.0055,m.silver,'metal',9)
        for(const s of pair)b.cable([[s*.05,.012,.012],[s*.057,.01,.008],[s*.058,.004,.002]],.0045,m.silver,'metal',4,6)
        b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,s*.07,t*.033,.0012,.003)})
      })
      b.at(doc,()=>{
        cover(b,[0,0,.0022],k+.018,k*.64+.02,.003,0xc8cbc9,'polymer',.004)
        b.decal([0,.001,.0031],k,k*.64,cargoCard(serial))
        b.detail(()=>{
          for(const s of pair)b.box([s*(k/2+.004),0,.0042],[.007,k*.64+.016,.0036],0xdfe3e2,'polymer',.001)
          b.box([0,-k*.32-.005,.0042],[k+.014,.007,.0036],0xdfe3e2,'polymer',.001)
        })
      })
      b.detail(()=>{
        marker(b,wide?(u,v)=>[X-end-size*code.length*.36+u,v-(w<.68?h*.31:0),.0008]:(u,v)=>[u,-h*.4+v,.0008],code,size,0x26323e,.0044)
        for(const [x,y] of wide?[[.2,.36],[-.4,-.36],[-.06,-.37]]:[[-.34,.02],[.34,.02],[.33,-.24]])pad(b,[x*w,y*h,0],.046,.042,0xe6e3d7)
        if(serial%3===0)b.decal(wide?[w*.31,h*.33,.0006]:[-w*.2,-h*.22,.0006],.096,.06,cargoNotice(1+serial%2))
      })
    })
  })
}
