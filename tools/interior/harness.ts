import {CatmullRomCurve3, Matrix4, Quaternion, Vector3} from 'three'
import {Build,Random,V,palette as p,type XYZ,type Paint} from './mesh'
import {label} from './atlas'

const cloth=[0xede7d5,0xb8ada0,0xaaa69c,0xefede7]
const jacket=[0x252a2b,0x52585c,0xd1d0c2,0xe4dfcf,0x85898b,0x181b20,0x335539,0x592b22]
const serial=['J12   102','P5 / 01','W0038','91-23A','CB 110','DATA L','W0017','J9  B']

export function terminal(b:Build,pos:XYZ,r:number,c:Paint=p.alum){
  b.at(pos,()=>{
    b.box([0,0,.002],[r*2.72,r*2.46,.011],p.bolt,'metal')
    b.disc([0,0,.01],r*1.15,.016,p.gray,'metal',18)
    b.disc([0,0,.019],r,.016,p.rubber,'rubber',18)
    b.disc([0,0,.032],r*.91,.022,c,'metal',18)
    b.disc([0,0,.044],r*.67,.014,p.silver,'metal',16)
    b.disc([0,0,.053],r*.55,.009,p.black,'rubber',16)
  })
}

// A bundle follows one support curve. Use parallel transport along its
// length so that the individual wires never switch sides at a bend.
export function loom(b:Build,r:Random,path:XYZ[],diameter=.033,strands=4,shade?:Paint,tag=true,close=false){
  const curve=new CatmullRomCurve3(path.map(V))
  const length=curve.getLength()
  const n=Math.max(15,Math.ceil(length*20))
  const frame=curve.computeFrenetFrames(n,false)
  const radius=diameter*.5
  if(strands===1)b.cable(path,radius,shade??r.pick(cloth),'soft',n,8)
  else for(let i=0;i<strands;i++){
    const color=i===0&&shade?shade:r.pick(jacket)
    const run:XYZ[]=[]
    const step=Math.PI*2/strands
    for(let j=0;j<=n;j++){
      const t=j/n
      const phase=step*i+2.9*t+.42*Math.sin(t*6.3)
      const width=radius*(.59+.12*Math.sin(7*t+i))
      run.push(curve.getPointAt(t).addScaledVector(frame.normals[j],width*Math.cos(phase))
        .addScaledVector(frame.binormals[j],width*Math.sin(phase)).toArray())
    }
    b.cable(run,radius*(strands>4?.356:.459),color,'rubber',close?n*2:n,close?6:5)
  }
  const count=Math.max(1,Math.round(length/r.range(.165,.288)))
  const zip=r.pick([p.black,0x34302d,0xe5ddcc,p.padded,p.padded])
  for(let j=0;j<count;j++){
    const t=(j+.5)/count
    const base=curve.getPointAt(t),axis=curve.getTangentAt(t)
    const w=j===0&&tag?.043:r.range(.007,.018)
    const color=j===0&&tag?p.padded:zip
    const a=base.clone().addScaledVector(axis,w/2)
    const d=base.clone().addScaledVector(axis,-w/2)
    b.rod(a.toArray(),d.toArray(),radius+.0027,color,'soft',8)
    if(j===0&&tag){
      const rot=new Quaternion().setFromUnitVectors(new Vector3(1,0,0),axis)
      if(axis.x<0)rot.setFromUnitVectors(new Vector3(-1,0,0),axis)
      b.local(new Matrix4().makeRotationFromQuaternion(rot).setPosition(base),()=>{
        b.box([0,0,radius+.003],[.064,.024,.0026],p.padded,'soft')
        b.decal([0,0,radius+.005],.061,.021,label(r.pick(serial),'#ece9d9','#272724',96,32))
      })
    }
  }
}

export function serviceLoop(b:Build,r:Random,x:number,y:number,z:number,span:number,side:number,count=3) {
  const at:XYZ=[x,y,z],end:XYZ=[x+side*span,y+r.range(-.14,.054),z-.004]
  const thick=r.range(.018,.029)
  terminal(b,at,thick*1.04)
  terminal(b,end,thick*1.04,p.gray)
  const bow=r.range(.133,.296)
  const offset=r.range(.02,.12)
  const mid=x+side*span*.5
  loom(b,r,[[x,y,z+.05],[x,y-.035,z+.128],[x-side*offset,y-bow*.64,z+.162],
    [mid,y-bow,z+.138],[end[0]+side*offset*.5,y-bow*.791,z+.103],[end[0]+side*.015,end[1]-.042,z+.095],
    [end[0],end[1],end[2]+.047]],thick,count,undefined,true,true)
}

export function distribution(b:Build,r:Random,x:number,h:number,z:number,heavy=false){
  const n=heavy?4:r.pick([1,1,2,2,3])
  const tail=x>0?1:-1
  for(let i=0;i<n;i++){
    const pts:XYZ[]=[]
    const color=r.pick([0xe6e0d4,0x303234,0x1d2330,0x3a5e90,0xb4b1a9,0xe8e8e3])
    const width=r.range(.012,.032)
    const x0=x-tail*.019*i
    for(let j=0;j<=6;j++){
      const drift=j===0||j===6?0:.09
      pts.push([x0+r.range(-drift*.6,drift*.15)*tail,(j/6-.5)*h,z+.011*i+r.range(-.013,.029)])
    }
    loom(b,r,pts,width,i===0&&heavy?4:1,color,i===1)
  }
  for(let i=0;i<4;i++){
    const y=(i-1.5)*h*.255
    b.box([x-.021*tail,y,z-.049],[.106,.027,.063],p.gray,'metal')
    b.box([x-.021*tail,y,z+.058],[.106,.025,.013],p.padded,'soft')
    b.rod([x+tail*.024,y,z-.055],[x+tail*.024,y,z+.062],.011,p.alum)
  }
}

export function coiled(b:Build,r:Random,at:XYZ,radius:number,shade:Paint=p.white,count=5,close=false) {
  b.at(at,()=>{
    for(let k=0;k<count;k++){
      const phase=r.f()*Math.PI*2
      const pts:XYZ[]=[]
      for(let i=0;i<=12;i++){
        const t=i*Math.PI/6
        pts.push([Math.cos(t)*radius*(.8+.085*Math.sin(3*t+phase)),
          Math.sin(t)*radius*(1+.076*Math.cos(4*t+phase)),k*.008+.012*Math.cos(3*t+phase)])
      }
      b.cable(pts,.0041,shade,'rubber',close?40:24,close?6:5)
    }
    for(const side of [-1,1]){
      b.box([side*radius*.798,0,count*.004],[.024,.018,.042+count*.008],p.black,'rubber')
    }
    b.cable([[0,-radius,0],[radius*.82,-radius,.03],[radius*1.14,-radius*.15,.01],[radius*.9,.214,-.064]],.0041,shade,'rubber',close?30:15)
  },[0,0,r.range(-.71,.71)])
}
