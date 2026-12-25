import {IcosahedronGeometry,Matrix4} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {legend} from './markings'

import {flower,joints} from './blossom'

function leaf(b:Build,length:number,tint:number){
  const row=(t:number,s:number):XYZ=>[length*t,length*(.15*Math.sin(3.1*t)+.11*t-.1*Math.abs(s)*Math.sin(t*3.1)),
    length*.237*s*Math.sin(Math.PI*t)*(.34+1.32*t)]
  for(let j=0;j<4;j++)for(const s of [-1,1]){
    const t=j*.244+.012,v=t+.244
    const near=row(t,0),far=row(v,0)
    b.quad(near,row(t,s),row(v,s),far,tint,'paint')
    if(s===1)b.rod(near,far,.000082,0xabb862,'paint',4)
  }
}

function stem(b:Build,r:Random,end:XYZ,i:number){
  const [x,y,z]=end
  const start:XYZ=[x+r.range(-.005,.005),-.024,z+r.range(-.003,.003)]
  const mid:XYZ=[start[0]*.64+.36*x,(y-.024)*.5,z+.0014]
  const sub:XYZ=[x+r.range(-.001,.001),y-.005,z-.001]
  const tint=r.pick([0x8da34b,0x949a52,0xa1ae53])
  const neck=i===0?joints.map(q=>q.map((v,j)=>end[j]+v*.001) as XYZ):[]
  if(i===0){
    // End each section at the actual junctions. TubeGeometry otherwise
    // spaces sections by arc length and may step over both tiny shoots.
    b.cable([start,mid,sub,neck[0]],.000243,tint,'paint',11,9)
    b.rod(neck[0],neck[1],.000246,tint,'paint',10)
    b.rod(neck[1],end,.000241,tint,'paint',10)
  }else b.cable([start,mid,sub,end],.000312,tint,'paint',9,5)
  for(let j=0;j<5;j++)b.at(start,()=>leaf(b,r.range(.004,.009),
    r.pick([0x506c31,0x6f8b36,0x886742,0x76793a])),[0,j*2.45+i,r.range(.04,.44)])
  if(i!==0){
    b.at(mid,()=>leaf(b,.0043,0x7a9639),[0,i*2.38,.521])
    const t=r.range(.11,TAU)
    const tip:XYZ=[x+.005*Math.cos(t),y-.003,z+.004*Math.sin(t)]
    b.cable([sub,[x+.003*Math.cos(t),y-.004,z+.002*Math.sin(t)],tip],.000201,tint,'paint',4,4)
    flower(b,tip,t,i%3===0)
  }
  flower(b,end,i===0?.02:r.range(-1.24,1.27),i%4!==3,i===0)
}

export function garden(b:Build){
  b.box([0,-.041,0],[.078,.004,.064],0x989d9a,'metal')
  b.box([0,-.038,0],[.062,.008,.052],0x484840,'rubber')
  b.box([0,-.03,0],[.068,.016,.059],0xd2e1df,'instrumentGlass')
  b.box([0,-.0246,0],[.066,.0023,.053],0xb4a46e,'soft')
  b.box([0,-.006,-.029],[.071,.065,.0021],0xe9ebe1)
  for(let i=-3;i<=3;i++){
    b.box([i*.01,-.006,-.02783],[.00034,.063,.00031],0x565957)
    b.box([0,i*.01-.006,-.02781],[.068,.00037,.00034],0x565957)
  }
  legend(b,[.022,.0201,-.02727],.022,.0057,'S/N 001')
  for(const s of [-1,1]){
    b.box([.035*s,-.006,-.029],[.002,.069,.004],m.aluminum,'metal')
    b.box([.034*s,-.032,0],[.003,.021,.058],m.aluminum,'metal')
    b.box([0,-.024,.027*s],[.068,.007,.001],m.silver,'metal')
    b.cable([[.032*s,-.038,.024],[.038*s,-.03,.013],[.038*s,-.019,-.017],
      [.037*s,-.01,-.027],[.033*s,-.009,-.028]],.00089,m.nickel,'metal',12,6)
  }
  const r=new Random(873131)
  const fragment=new IcosahedronGeometry(1,0)
  const tones=[0xaa8851,0x7c5733,0x917442,0xcfb77e,0xc1aa75,0x998573,0x6b422d,0xd8c6a1]
  for(let i=0;i<28;i++)for(let j=0;j<21;j++){
    const x=(i-13.5)*.00225+r.range(-.00066,.00066),z=(j-10)*.00231+r.range(-.00072,.00072)
    const y=r.range(-.0244,-.0231)
    const m=new Matrix4().makeRotationZ(r.range(-.413,.413)).multiply(new Matrix4().makeRotationY(r.f()*TAU))
      .multiply(new Matrix4().makeScale(r.range(.00151,.00297),r.range(.00087,.00204),r.range(.00129,.00238)))
    b.piece(fragment,m.setPosition(x,y,z),r.pick(tones),'soft')
    if(r.chance(.104))b.cable([[x,-.023,z],[x+r.range(-.002,.002),-.0217,z+.0014],
      [x+r.range(-.004,.004),-.0234,z+.0024]],.000137,0xe9d6ba,'soft',4,3)
  }
  fragment.dispose()
  const ends:XYZ[]=[[0,0,0],[.016,.003,-.012],[-.021,.011,-.01],[.023,.014,.008],[-.011,-.004,.01],
    [-.017,.005,-.018],[.004,.008,-.016],[-.024,-.012,.011],[.011,-.005,.014]]
  for(const [i,end] of ends.entries())stem(b,r,end,i)
}
