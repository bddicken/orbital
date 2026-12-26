import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend} from './markings'
import {dots} from './closeout'

const blue=0x1a5b9e

// The movable cabin handrail is a flat blue bar on two clamps. Each
// clamp drops a stud into the seat track and is locked by a thumb lever.
export function handrail(b:Build,p:XYZ,span:number,vertical=false,tint:Paint=blue,rise=.057){
  b.at(p,()=>{
    b.box([0,0,rise],[span+.036,.034,.0165],tint,'metal',.0068)
    b.detail(()=>{
      b.box([0,0,rise+.0083],[span-.05,.0125,.0012],0x164a83,'metal')
      if(span>.34)legend(b,[span*.5-.062,0,rise+.0092],.052,.0085,'HANDRAIL','foil')
    })
    for(const s of [-1,1]){
      const x=s*(span*.5-.004)
      b.box([x,0,(rise-.006)*.5+.004],[.0195,.0215,rise-.012],m.silver,'metal',.004)
      cover(b,[x,0,.0125],.043,.037,.0125,m.aluminum,'metal',.005)
      b.box([x+s*.013,.0265,.013],[.012,.031,.0065],m.nickel,'metal',.0025)
      b.detail(()=>{
        b.disc([x+s*.013,.041,.0134],.0078,.0082,m.silver,'metal',12)
        screw(b,x,0,rise+.0082,.0052)
        b.box([x-s*.0145,0,rise],[.0034,.0358,.0184],m.silver,'metal')
      })
    }
  },[0,0,vertical?Math.PI/2:0])
}

// Blue anodized plate with a pair of toe loops, clamped to a handrail.
export function footPlate(b:Build,p:XYZ,angle=0){
  b.at(p,()=>{
    cover(b,[0,.052,.012],.272,.118,.008,blue,'metal',.02)
    b.box([0,.002,.004],[.069,.042,.029],m.aluminum,'metal',.005)
    b.rod([.049,.002,.003],[.032,.002,.003],.0125,m.gun,'rubber',14)
    for(const s of [-1,1]){
      const strap:XYZ[][]=[]
      for(let i=0;i<=12;i++){
        const a=Math.PI*i/12,x=s*.077-.052*Math.cos(a),z=.0125+.041*Math.sin(a)**.8
        const r:XYZ=[x,.064,z]
        strap.push([[r[0],r[1]-.017,z],[r[0],r[1]+.017,z],[r[0],r[1]+.017,z+.0024],[r[0],r[1]-.017,z+.0024]])
      }
      b.loft(strap,0x1d2430,'soft')
      for(const t of [-1,1])b.box([s*.077+t*.052,.064,.0142],[.021,.036,.0044],m.nickel,'metal')
    }
    b.detail(()=>{
      dots(b,Array.from({length:18},(_,i)=>[(i%9-4)*.0285,i<9?.02:.101] as [number,number]),.0123,.0036,0x0c2036)
      for(const s of [-1,1])for(const t of [-1,1])screw(b,s*.024,.002+t*.013,.019,.0034)
    })
  },[0,0,angle])
}
