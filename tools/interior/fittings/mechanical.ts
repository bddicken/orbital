import {Build,Random,TAU,square,type Finish,type Paint,type XYZ} from '../mesh'
import {indicator} from '../indicators'
import {legend,scalePlate,stock,warning} from './markings'

export const metal={
  shell:0xd6d4c8,ceramic:0xe6e2d6,bone:0xd0c8b4,deck:0xb7b5a9,
  aluminum:0xb5b6b2,silver:0xd7d7ce,nickel:0x97928b,tungsten:0x666660,
  iron:0x4d4f51,gun:0x34383b,black:0x16191b,seal:0x262626,straw:0xe3b053,
  blue:0x32608b,red:0xa23427,green:0x476153,yellow:0xe0ac22,tape:0xe4e1d3,
}
const m=metal,sides=[-1,1]

// A folded or machined cover with clipped corners and a slight face
// bevel. Coordinates specify the centre of its finished front surface.
export function cover(b:Build,p:XYZ,w:number,h:number,depth:number,paint:Paint=m.shell,finish:Finish='paint',cut=.008){
  const hw=w*.5,hh=h*.5,ch=Math.min(cut,w*.17,h*.17),v=Math.min(.0019,ch*.46,depth*.41)
  if(!Number.isFinite(w+h+depth)||w<=0||h<=0||depth<=0)throw Error('Invalid cover '+[w,h,depth].join(', '))
  if(ch<=.0007)return b.box([p[0],p[1],p[2]-depth*.5],[w,h,depth],paint,finish)
  b.at(p,()=>{
    const back=square(hw,hh,-depth,ch),edge=square(hw,hh,-v,ch)
    const face=square(hw-v,hh-v,0,ch-v*.46)
    b.strip(back,edge,paint,finish)
    b.strip(edge,face,paint,finish)
    const mid=(points:XYZ[],reverse:boolean)=>{
      for(const ids of [[0,1,2,7],[2,3,6,7],[3,4,5,6]]){
        const [a,d,f,g]=reverse?ids.reverse():ids
        b.quad(points[a],points[d],points[f],points[g],paint,finish)
      }
    }
    mid(face,false)
    mid(back,true)
  })
}

export function screw(b:Build,x:number,y:number,z:number,r=.0045,dark=false){
  b.disc([x,y,z+.001],r,.0029,dark?m.gun:m.nickel,'metal',7)
  b.disc([x,y,z+.0027],r*.413,.00071,dark?m.black:m.iron,'metal',5)
}
export function studs(b:Build,p:XYZ,w:number,h:number,additional=true,r=.004){
  for(const i of sides)for(const j of sides){
    const x=p[0]+w*.5*i,y=p[1]+h*.5*j
    if(additional)b.detail(()=>screw(b,x,y,p[2],r))
    else screw(b,x,y,p[2],r)
  }
}

export function enclosure(b:Build,w:number,h:number,color:Paint=m.deck){
  b.box([0,0,-.0038],[w,h,.006],m.gun,'metal')
  cover(b,[0,0,.005],w-.005,h-.005,.008,color,'paint',.009)
  if(Math.min(w,h)>.05)studs(b,[0,0,.005],w-.023,h-.021)
}
// Captive fastener, swing keeper and locknut on a payload locker.
export function latch(b:Build,x:number,y:number,z:number,angle:number,r=.014){
  b.at([x,y,z],()=>{
    const lift=r*.59
    b.disc([0,0,.001],1.23*r,.004,m.iron,'rubber',10)
    b.disc([0,0,lift*.5],r,lift,m.aluminum,'metal',8)
    b.box([r*.795,0,lift],[2.67*r,r*.9,r*.33],m.nickel,'metal')
    b.disc([0,0,lift],r*.78,r*.62,m.silver,'metal',10)
    b.disc([0,0,lift+r*.32],r*.31,.0012,m.gun,'metal',6)
    b.detail(()=>{
      b.rod([1.98*r,-.36*r,lift],[1.98*r,.36*r,lift],r*.43,m.aluminum,'metal',9)
      b.disc([.98*r,0,lift+r*.157],r*.174,.0018,m.iron,'metal',8)
      b.box([1.46*r,0,lift+.25*r],[r*.173,.77*r,.19*r],m.silver,'metal')
    })
  },[0,0,angle])
}

export function grab(b:Build,p:XYZ,span:number,height=.039,r=.008,color:Paint=m.aluminum,side=false){
  b.at(p,()=>{
    const half=span*.5,k=Math.min(half*.28,height*.3)
    for(const s of sides){
      const x=s*half
      b.box([x,0,.002],[r*3.1,r*3.3,.005],m.nickel,'metal')
      b.rod([x,0,.004],[x,0,height-k],r,color,'metal',8)
      b.cable([[x,0,height-k],[x-k*.29*s,0,height-.29*k],[x-k*s,0,height]],r,color,'metal',4,8)
      b.detail(()=>{
        b.disc([x,0,.008],r*1.18,.009,m.silver,'metal',8)
        b.rod([x-k*s,0,height],[x-(k+.004)*s,0,height],r*1.09,m.tungsten,'metal',10)
      })
    }
    b.rod([-half+k,0,height],[half-k,0,height],r,color,'metal',10)
  },[0,0,side?Math.PI/2:0])
}

export function vent(b:Build,p:XYZ,w:number,h:number,metallic=false){
  b.at(p,()=>{
    b.box([0,0,.001],[w,h,.003],m.black,'rubber')
    const n=Math.min(19,Math.max(3,Math.round(h/.009)))
    const step=h/n
    for(let i=0;i<n;i++){
      const y=step*(i-(n-1)*.5)
      b.at([0,y,.006],()=>b.box([0,0,0],[w,.535*step,Math.min(.011,.74*step)],metallic?m.nickel:m.shell,metallic?'metal':'paint'),
        [-.372,0,0])
    }
    for(const s of sides)b.box([s*w*.5,0,.004],[.004,h+.004,.009],m.nickel,'metal')
    b.detail(()=>{
      if(w>.12)for(const s of sides)b.box([s*.245*w,0,.011],[.0042,h,.004],m.aluminum,'metal')
      for(const s of sides)b.box([0,s*h*.5,.005],[w+.004,.004,.009],m.aluminum,'metal')
    })
  })
}

export function led(b:Build,x:number,y:number,z:number,lit=true,color:Paint=0x4ec571,r=.00345){
  indicator(b,[x,y,z],r,color,lit)
}

export function gauge(b:Build,p:XYZ,r:number,reading=.42,scale=100,unit?:string,note?:string){
  b.at(p,()=>{
    b.disc([0,0,.004],r,.01,m.iron,'metal',24)
    b.disc([0,0,.009],r*.943,.006,m.aluminum,'metal',24)
    b.disc([0,0,.013],r*.847,.005,m.black,'rubber',26)
    const tile=scalePlate(scale,unit,note)
    // Fit the marked face to a circular dial without the square corners
    // of a decal. Ring, glass rim, pointer and arbor have separate depth.
    const point=(i:number):XYZ=>[Math.cos(TAU*i/24)*r*.818,Math.sin(TAU*i/24)*r*.818,.0158]
    const disc=b.batch('print'),ij=disc.positions.length/3
    const n=b.point([0,0,.016]).sub(b.point([0,0,0])).normalize()
    for(let i=-1;i<24;i++){
      const q:XYZ=i===-1?[0,0,.0158]:point(i)
      const v=b.point(q)
      disc.positions.push(v.x,v.y,v.z)
      disc.normals.push(n.x,n.y,n.z)
      disc.colors.push(1,1,1)
      disc.uv.push(tile[0]+(.5+q[0]/(r*1.636))*tile[2],tile[1]+(.5-q[1]/(r*1.636))*tile[3])
      if(i>=0)disc.indices.push(ij,ij+1+i,ij+1+(i+1)%24)
    }
    b.at([0,0,.0173],()=>{
      b.box([.24*r,0,0],[r*.793,.038*r,.0017],0x6b1616)
      b.disc([0,0,.0006],r*.084,.003,m.gun,'metal',9)
    },[0,0,(-.76-1.48*reading)*Math.PI])
    b.detail(()=>{
      b.hoop([0,0,.015],r*.884,.055*r,m.nickel,'metal',30)
      b.disc([0,0,.0025],r*1.026,.003,m.seal,'rubber',28)
      b.disc([0,0,.0194],r*.038,.0017,m.silver,'metal',8)
    })
  })
}

export function locker(b:Build,p:XYZ,w:number,h:number,index:number,tint:Paint=m.shell,title='PAYLOAD HARDWARE'){
  const r=new Random(index*4917+2857)
  b.at(p,()=>{
    const k=Math.min(w,h),face=.012
    cover(b,[0,0,.004],w-.004,h-.004,.013,m.gun,'metal',.008)
    cover(b,[0,0,face],w-.011,h-.011,.014,tint,'paint',Math.min(.031,k*.1))
    const hw=w*.5-.032,hh=h*.5-.028
    if(k>.109)for(const s of sides)for(const d of sides){
      latch(b,s*hw,d*hh,face,Math.atan2(-d,-s),Math.min(.018,k*.073))
    }
    if(k>.197){
      for(const s of sides)b.box([s*w*.289,0,face+.0019],[k*.124,k*.112,.004],0xc0bdb0,'soft')
      if(index%3===0)warning(b,[0,.073*h,face+.00043],Math.min(.133,.33*w),'impact')
      else if(w>.38)legend(b,[0,.073*h,face+.00042],Math.min(.27,w*.48),.025,title)
      stock(b,[-.236*w,.35*h,face+.00048],.083,index)
      if(h>.26)grab(b,[0,-.27*h,face],Math.min(.24,w*.461),.032,.007)
    }
    b.detail(()=>{
      for(const side of sides){
        const n=Math.max(3,Math.floor(w/.062))
        for(let j=1;j<n;j++)screw(b,-.5*w+w*j/n,side*(h*.5-.015),face,.003)
        if(k>.24){
          const a=r.range(.088,.17)*w
          b.box([a*side,-.5*h+.008,face+.003],[.111,.012,.006],m.aluminum,'metal')
          for(let j=-2;j<=2;j++){
            b.rod([a*side+.02*j-.009,-.5*h+.009,face+.006],[a*side+.02*j+.009,-.5*h+.009,face+.006],
              .0031,j%2?m.aluminum:m.nickel,'metal',8)
          }
        }
      }
    })
  })
}
