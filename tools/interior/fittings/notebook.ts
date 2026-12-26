import {Euler} from 'three'
import {Build,V,type XYZ} from '../mesh'
import {keyboard} from './keys'
import {cover,led,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {line} from './lines'
import {port} from './ports'

const pair=[-1,1]
const body=0x202226,rim=0x101319,hinge=0x34373a
const facecolor=0x20252a

function ballJoint(b:Build,p:XYZ){
  b.sphere(p,[.021,.021,.021],0x373a3d,'rubber')
  b.disc([p[0],p[1],p[2]+.013],.018,.021,m.tungsten,'metal',12)
  b.disc([p[0],p[1],p[2]+.031],.01,.016,body,'rubber',7)
}

function leg(b:Build,a:XYZ,c:XYZ){
  const lerp=(t:number)=>V(a).lerp(V(c),t).toArray()
  b.rod(a,c,.012,m.aluminum,'metal',14)
  b.rod(lerp(.09),lerp(.84),.0162,0x62666b,'metal',12)
  b.rod(lerp(.16),lerp(.75),.0168,0x9b9e9b,'metal',12)
  b.detail(()=>{
    for(const t of [.099,.772,.807])b.rod(lerp(t),lerp(t+.022),.0176,body,'rubber',12)
  })
}

export function elbowArm(b:Build,base:XYZ,elbow:XYZ,end:XYZ){
  b.at(base,()=>{
    cover(b,[0,0,.018],.104,.067,.024,m.tungsten,'metal')
    for(const i of pair)for(const j of pair)screw(b,i*.039,j*.022,.018)
    b.disc([0,0,.023],.027,.027,m.aluminum,'metal',12)
  })
  const start=V(base).add(V([0,0,.044])).toArray()
  leg(b,start,elbow)
  leg(b,elbow,end)
  ballJoint(b,start)
  ballJoint(b,elbow)
  b.sphere(end,[.032,.026,.025],m.gun,'rubber')
  b.disc(end,.033,.042,m.iron,'metal',16)
  b.disc([end[0],end[1],end[2]+.024],.044,.009,m.silver,'metal',17)
}

export function mountedLaptop(b:Build,p:XYZ,angle:XYZ,channel:number,tag:string,scale=1,
  tilt=-1.423,wireSide=1,record=false){
  const w=.367*scale,h=.24*scale,x=w*.5,y=h*.5
  const origin=b.matrix.clone().invert()
  const cords:XYZ[]=[]
  b.at(p,()=>{
    cover(b,[0,0,.001],w,h,.016,body,'rubber',.009)
    cover(b,[0,0,.003],w-.006,h-.006,.004,rim,'rubber',.008)
    const imageW=w-.024,imageH=h-.033
    b.display([0,0,.00355],imageW,imageH,channel)
    b.box([0,.5*h-.008,.0044],[.027,.009,.0029],body,'rubber')
    b.disc([0,y-.008,.006],.0028,.0016,m.iron,'metal',13)
    b.disc([0,y-.008,.007],.00181,.0012,0x191d23,'paint',10)
    led(b,.008,y-.008,.0058,true,0x8ec889,.00096)
    legend(b,[-x+.032,-y+.01,.00364],.049,.008,tag,'dark')
    b.at([0,0,-.0148],()=>{
      b.box([0,0,.0005],[w-.014,h-.014,.002],facecolor,'rubber')
      b.box([0,-.045,.004],[.134,.086,.012],body,'rubber',.006)
      stock(b,[-x+.056,y-.04,.00194],.074,channel)
      for(const s of pair)for(const k of pair)screw(b,s*.057,-.045+k*.032,.01,.0032,true)
    },[0,Math.PI,0])
    for(const s of pair){
      b.rod([s*x*.54,-y,.002],[s*x*.863,-y,.002],.0085,hinge,'metal',12)
      b.detail(()=>{
        for(const k of [.64,.781])b.rod([s*x*k,-y,.002],[s*(x*k+.0026),-y,.002],.00894,m.nickel,'metal',10)
        for(const k of pair)screw(b,s*(x-.006),k*(y-.011),.003,.00155,true)
        for(let i=0;i<5;i++)b.box([s*x*.765,.5*h-.013+.0016*i,.0031],[.026,.0008,.0006],body)
      })
    }
    const frame=b.matrix.clone().invert(),tabs:XYZ[]=[]
    b.at([0,-y,.004],()=>{
      cover(b,[0,-.111*scale,.005],w,.232*scale,.026,hinge,'rubber',.008)
      cover(b,[0,-.111*scale,.0072],w-.004,.23*scale,.0046,body,'rubber',.009)
      keyboard(b,[0,-.111*scale,.00755],w-.024,.205*scale,false,record)
      legend(b,[x*.651,-.195*scale,.0077],.078,.016,tag)
      b.box([0,-.224*scale,.0076],[.033,.001,.0013],m.nickel,'metal')
      b.box([0,-.112*scale,-.023],[w+.009,.231*scale,.009],0x9a9d9e,'metal')
      for(const s of pair){
        b.box([s*(x+.002),-.135*scale,-.014],[.009,.036,.021],m.tungsten,'metal')
        b.box([s*(x-.004),-.135*scale,.005],[.021,.032,.007],0x252930,'rubber',.003)
        b.box([s*(x*.71),-.216*scale,-.012],[.034,.025,.03],m.iron,'metal')
        b.box([s*.102,-.061,-.031],[.028,.042,.009],m.iron,'metal')
        // Obtain the actual contact points under the hinged tray in
        // the lid frame, even when the keyboard is folded almost flat.
        tabs.push(b.point([s*.102,-.061,-.034]).applyMatrix4(frame).toArray())
        for(let k=0;k<2;k++){
          const yo=(-.04-.042*k)*scale
          b.box([s*x,yo,-.006],[.003,.019,.008],m.seal,'rubber')
          b.box([s*(x+.002),yo,-.006],[.002,.014,.003],m.nickel,'metal')
          if(s!==wireSide)continue
          b.box([s*(x+.017),yo,-.005],[.034,.017,.012],k===0?m.black:m.iron,'rubber',.004)
          b.rod([s*(x+.024),yo,-.005],[s*(x+.044),yo,-.005],.0052,m.black,'rubber',8)
          cords.push(b.point([s*(x+.042),yo,-.005]).applyMatrix4(origin).toArray())
        }
      }
    },[tilt,0,0])
    for(const tab of tabs){
      const x=tab[0],below:XYZ=[x,-y-.04,-.051]
      b.rod([x,-.066,-.049],below,.0088,m.nickel,'metal',9)
      b.rod([x-.011,below[1],below[2]],[x+.011,below[1],below[2]],.011,m.iron,'metal',9)
      b.rod(below,tab,.0088,m.nickel,'metal',9)
    }
    b.box([0,-.066,-.049],[.244,.031,.028],m.tungsten,'metal')
    b.box([0,-.049,-.037],[.094,.053,.036],body,'rubber')
  },angle)
  return cords
}

export function tetherLaptop(b:Build,cords:XYZ[],jack:XYZ,side:number){
  for(const [i,a] of cords.entries()){
    const p:XYZ=[jack[0],jack[1]+i*.044,jack[2]]
    port(b,p,.01,'plug',side)
    const shade=i===0?m.black:0x316384
    line(b,[a,[a[0]+side*.032,a[1]-.003,a[2]],[a[0]+side*.058,a[1]+.013,a[2]-.04],
      [p[0]+side*.031,p[1]-.045,.115+.019*i],[p[0],p[1]-.014,p[2]+.047],[p[0],p[1],p[2]+.026]],
      .00366,{jacket:'insulation',color:shade,ties:[.282,.737],tags:i===0?[[.51,'SSC']]:[]})
  }
}

// Plug the short patch leads into the deck and the docking block on
// the back of its cradle. Both plugs follow the computer orientation.
function dockingBlock(b:Build,cords:XYZ[],side:number){
  b.box([side*.111,-.066,-.051],[.051,.064,.033],m.iron,'metal',.004)
  for(const [i,lead] of cords.entries()){
    const y=-.08+.028*i,z=-.051
    const at=(x:number):XYZ=>[side*x,y,z]
    b.rod(at(.134),at(.142),.0104,m.nickel,'metal',8)
    b.rod(at(.14),at(.153),.0082,body,'rubber',10)
    b.rod(at(.15),at(.165),.0058,hinge,'rubber',10)
    const x=lead[0],end=Math.max(.203,Math.abs(x)-.015)
    b.cable([lead,[x+side*.023,lead[1],lead[2]],
      [x+side*(.036+.013*i),lead[1]+.008,lead[2]-.033],
      [x+side*(.019+.014*i),y-.054,-.055-.008*i],
      [side*end,y-.007,-.055],[side*.178,y,z],at(.159)],
      .00395,i===0?m.black:0x345670,'rubber',23,7)
  }
}

type Mount=({foot:XYZ;elbow:XYZ}|{pin:XYZ})&{side?:number;power?:XYZ[];data?:XYZ[]}

// Portable stations share the fitted keyboard, hinges and bezel with
// the crew desks. Coordinates for a wall foot or existing support pin
// are in the caller's frame. The other end meets the rotating cradle.
export function laptop(b:Build,at:XYZ,angle:XYZ,mount:Mount,num=0,scale=1,tilt=-1.26){
  const side=mount.side??-1
  b.fitting('Portable computer',at,.367*scale,.24*scale,()=>{
    const relative=(p:XYZ):XYZ=>[p[0]-at[0],p[1]-at[1],p[2]-at[2]]
    const pivot=V([0,-.066,'pin' in mount?-.054:-.079]).applyEuler(new Euler(...angle)).toArray()
    b.at([0,0,0],()=>{
      const cords=mountedLaptop(b,[0,0,0],[0,0,0],num%4,'SSC  '+(1+num%4),scale,tilt,side)
      dockingBlock(b,cords,side)
    },angle)
    // Each fitted lead leaves its own ferrule on the rotating cradle.
    // The last point in its route is the socket in the fixed rack.
    const connect=(route:XYZ[],side:number)=>{
      const joint=(depth:number)=>V([side*.066,-.066,depth]).applyEuler(new Euler(...angle)).toArray()
      b.rod(joint(-.061),joint(-.072),.011,m.nickel,'metal',8)
      b.rod(joint(-.07),joint(-.086),.0076,body,'rubber',9)
      const socket=relative(route.at(-1)!),[x,y,z]=socket
      port(b,socket,.0125,'plug',side)
      b.cable([joint(-.082),joint(-.108),...route.slice(0,-1).map(relative),
        [x,y-.012,z+.063],[x,y,z+.033]],.005,side<0?m.black:0x2a343f,'rubber',24,8)
    }
    if(mount.power)connect(mount.power,-1)
    if(mount.data)connect(mount.data,1)
    if('pin' in mount){
      const pin=relative(mount.pin)
      b.rod(pin,pivot,.014,m.nickel,'metal',11)
      b.disc(pin,.019,.022,m.tungsten,'metal',12)
    }else elbowArm(b,relative(mount.foot),relative(mount.elbow),pivot)
  })
}
