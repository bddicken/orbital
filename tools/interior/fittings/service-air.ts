import {CatmullRomCurve3} from 'three'
import {Build,TAU,V,type Paint,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {annulus,turned} from './rings'
import {selector} from './ports'
import {inscription,keyText,assetTag,sides} from './service-wall'

// Fabric air sleeve over a wire helix. Normals run around and along the
// sleeve, so the folds stay soft and the outline has no corners.
export function sleeve(b:Build,path:XYZ[],r:number,tint:Paint=0xdad8ce,pitch=.034){
  const curve=new CatmullRomCurve3(path.map(V)),n=Math.ceil(curve.getLength()/pitch)*3
  const {normals,binormals}=curve.computeFrenetFrames(n,false)
  const rows=Array.from({length:n+1},(_,i)=>{
    const p=curve.getPointAt(i/n),k=i%3===0?1:.945
    return Array.from({length:18},(_,j)=>{
      const a=TAU*j/18,s=r*k*(1+.011*Math.sin(3*a+i*.7))
      return p.clone().addScaledVector(normals[i],s*Math.cos(a)).addScaledVector(binormals[i],s*Math.sin(a)).toArray() as XYZ
    })
  })
  b.loft(rows,tint,'soft')
  for(const t of [0,1]){
    const p=curve.getPointAt(t),d=curve.getTangentAt(t)
    const collar=(a:number,c:number,rad:number,shade:Paint,f:'metal'|'rubber')=>
      b.rod(p.clone().addScaledVector(d,a).toArray(),p.clone().addScaledVector(d,c).toArray(),rad,shade,f,30)
    collar(-.016,.016,r+.0022,m.aluminum,'metal')
    collar(-.005,.005,r+.0044,m.tungsten,'metal')
  }
}

// Portable fan: taped shroud, twisted blades behind a spoked guard.
export function ventilator(b:Build,at:XYZ,r:number,rot:XYZ=[0,0,0]){
  b.fitting('Ventilator',at,r*2.5,r*2.5,()=>b.at([0,0,0],()=>{
    turned(b,[0,0,0],[[r,-.07],[r,.052],[r*.965,.056],[r*.93,.052],[r*.93,-.07]],0xa3542a,'polymer',40)
    for(const z of [-.045,.012])turned(b,[0,0,z],[[r+.0014,-.009],[r+.0014,.009],[r-.001,.009],[r-.001,-.009]],0xc27a3c,'soft',40)
    annulus(b,[0,0,.06],r*1.035,r*.92,.01,0xe1ded2,'polymer',40)
    b.disc([0,0,-.05],r*.93,.008,m.black,'rubber',32)
    turned(b,[0,0,0],[[r*.3,-.04],[r*.3,.022],[r*.24,.034],[.0001,.037],[.0001,-.04]],0x2f3335,'polymer',26)
    for(let i=0;i<7;i++){
      const rows=Array.from({length:5},(_,k)=>{
        const rad=r*(.27+.155*k),a=TAU*i/7+.13*k,pitch=.95-.13*k,half=r*.17
        const tangent:[number,number]=[-Math.sin(a),Math.cos(a)]
        return [-1,1].map((s):XYZ=>[rad*Math.cos(a)+s*half*Math.cos(pitch)*tangent[0],
          rad*Math.sin(a)+s*half*Math.cos(pitch)*tangent[1],.002+s*half*Math.sin(pitch)])
      })
      for(let k=1;k<5;k++)b.quad(rows[k-1][0],rows[k][0],rows[k][1],rows[k-1][1],0x55595b,'polymer')
    }
    for(const f of [.36,.56,.75])b.hoop([0,0,.056],r*f,.0021,m.silver,'metal',36)
    for(let i=0;i<8;i++){
      const a=TAU*(i+.5)/8
      b.rod([r*.2*Math.cos(a),r*.2*Math.sin(a),.058],[r*.96*Math.cos(a),r*.96*Math.sin(a),.056],.0023,m.silver,'metal',7)
    }
    b.disc([0,0,.059],r*.22,.004,m.silver,'metal',24)
    b.detail(()=>{
      inscription(b,[0,0,.0615],r*.32,r*.15,['*В-ВР'],0xd7d7ce)
      for(let i=0;i<4;i++)screw(b,r*.98*Math.cos(TAU*(i+.25)/4),r*.98*Math.sin(TAU*(i+.25)/4),.06,.003)
    })
  },rot))
}

// Air disinfection unit: filter doors above, ozone section and speed
// control below. The upper door leaves a plain strip for procedures.
export function purifier(b:Build,at:XYZ){
  const w=.69,h=.78,tint=0xb4b8ab,front=.126
  b.box([at[0],at[1],at[2]+front*.5-.006],[w,h,front-.012],0x74796f,'metal',.01)
  b.fitting('Air purifier',at,w,h,()=>{
    const door=(x:number,y:number,ww:number,hh:number,draw:()=>void)=>b.at([x,y,front],()=>{
      cover(b,[0,0,0],ww,hh,.014,tint,'paint',.009)
      studs(b,[0,0,0],ww-.026,hh-.024,false,.005)
      draw()
    })
    door(-.172,.2,.336,.37,()=>{
      // Pleated intake filter behind bars.
      b.box([0,-.02,.0005],[.268,.27,.002],m.black,'rubber')
      for(let i=0;i<22;i++)b.at([-.126+i*.012,-.02,.0055],()=>b.box([0,0,0],[.0105,.262,.0014],0xd3cdb6,'soft'),[0,i%2?.72:-.72,0])
      for(const s of sides){
        b.box([s*.137,-.02,.005],[.01,.288,.012],m.nickel,'metal')
        b.box([0,-.02+s*.139,.005],[.284,.01,.012],m.nickel,'metal')
      }
      for(let i=0;i<5;i++)b.box([0,-.02+(i-2)*.052,.0115],[.272,.006,.003],m.aluminum,'metal')
      inscription(b,[0,.146,.0008],.22,.0165,['*ПОТОК-150МК'],tint)
    })
    door(.172,.2,.336,.37,()=>{
      b.box([-.135,0,.002],[.028,.3,.004],m.aluminum,'metal')
      for(const y of [-.1,.1])b.at([-.135,y,.004],()=>{
        b.box([0,0,.004],[.02,.055,.008],m.gun,'metal',.002)
        b.box([.004,-.006,.011],[.012,.03,.008],m.nickel,'metal',.002)
      })
      inscription(b,[.02,-.152,.0008],.2,.013,['ФИЛЬТР ТОНКОЙ ОЧИСТКИ'],tint)
    })
    door(-.172,-.115,.336,.246,()=>{
      for(let j=0;j<8;j++)b.at([0,-.048+j*.0185,.004],()=>b.box([0,0,0],[.28,.0105,.0035],m.nickel,'metal'),[-.5,0,0])
      b.box([0,.017,-.0002],[.284,.156,.001],m.black,'rubber')
      inscription(b,[0,-.088,.0008],.18,.013,['ВЫХОД ВОЗДУХА'],tint)
    })
    door(.172,-.115,.336,.246,()=>{
      cover(b,[0,.018,.003],.29,.165,.003,0x8fa3ac,'paint',.005)
      b.at([0,.018,.003],()=>{
        selector(b,[-.095,.002,0],.028,.5,m.gun)
        inscription(b,[-.095,-.049,.0007],.082,.011,['СКОРОСТЬ'],0x8fa3ac)
        for(let i=0;i<3;i++){
          cover(b,[-.018+i*.054,.033,.009],.042,.034,.009,i===0?0x4f7a45:i===2?0xa83c2b:m.bone,'polymer',.002)
          b.detail(()=>i===1?inscription(b,[-.018+i*.054,.033,.0096],.034,.012,['*ТЕСТ'],m.bone):
            keyText(b,[-.018+i*.054,.033,.0096],.036,.0125,i?'СТОП':'ПУСК',i?0xa83c2b:0x4f7a45))
          led(b,-.018+i*.054,-.005,.0004,i===0,0x7fbf5e,.0042)
        }
        inscription(b,[.036,-.041,.0007],.15,.024,['РАБОТА     РЕСУРС     ОТКАЗ','=27В   4А'],0x8fa3ac)
      })
      inscription(b,[0,-.095,.0008],.2,.012,['НЕ ЗАКРЫВАТЬ РЕШЁТКИ'],tint)
    })
    // Data and power leave through the plinth under the doors.
    cover(b,[0,-.325,front-.006],.66,.12,.01,0x9a9f94,'metal',.008)
    for(const [i,x] of [-.24,-.14,.1,.2].entries()){
      b.disc([x,-.322,front+.004],.021,.018,m.nickel,'metal',22)
      b.disc([x,-.322,front+.02],.0165,.03,i%2?m.aluminum:m.gun,'metal',18)
      b.detail(()=>inscription(b,[x,-.288,front-.0052],.034,.0105,['Ш'+(i+1)],0x9a9f94))
    }
    for(const [x,e,c] of [[-.24,-.3,0xd9d5c6],[-.14,-.12,0x24262a],[.1,.13,0x24262a],[.2,.27,0xd9d5c6]] as [number,number,number][])
{
      b.cable([[x,-.322,front+.03],[x,-.33,front+.055],[(x+e)*.5,-.37,front+.05],[e,-.41,front+.01],[e,-.436,.05],[e,-.44,.02]],.0085,c,'rubber',30,9)
      // Rubber grommet where the lead passes behind the wall panel.
      turned(b,[e,-.4385,.031],[[.0165,0],[.0165,.004],[.0125,.0065],[.0085,.004],[.0085,0]],m.gun,'rubber',14)
    }
    for(const s of sides)grab(b,[s*(w*.5-.008),.06,front],.3,.038,.008,m.aluminum,true)
    assetTag(b,-.02,-.345,front-.006,.06,21)
  })
}

// Folding desk covered with green felt. Struts carry the front edge back
// to the wall below the work surface.
export function feltDesk(b:Build,at:XYZ,w:number,d:number){
  const green=0x68734f
  b.fitting('Felt desk',at,w,.2,()=>{
    b.box([0,0,d*.5+.02],[w,.014,d],m.aluminum,'metal',.003)
    b.box([0,.009,d*.5+.02],[w-.012,.006,d-.012],green,'soft',.002)
    b.box([0,.002,d+.022],[w,.022,.006],m.nickel,'metal')
    for(const s of sides){
      b.rod([s*(w*.5-.05),-.009,d*.82],[s*(w*.5-.05),-.17,.03],.0085,m.nickel,'metal',14)
      for(const [y,z] of [[-.012,d*.82],[-.17,.026]])b.rod([s*(w*.5-.066),y,z],[s*(w*.5-.034),y,z],.013,m.gun,'metal',14)
      b.rod([s*(w*.5-.08),0,.014],[s*(w*.5-.16),0,.014],.011,m.nickel,'metal',16)
    }
  })
}
