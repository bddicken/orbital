import {Build,TAU,type XYZ} from '../mesh'
import {cover,gauge,metal as m,screw} from './mechanical'
import {legend} from './markings'
import {cargoBag} from './cargo-bag'
import {label,tile} from '../atlas'

const pair=[-1,1]
// Portable extinguisher in its wall cradle. The black horn fits over a
// fire port in a rack face, so the gas goes behind the panel.
export function extinguisher(b:Build,at:XYZ,lean=0){
  b.at(at,()=>{
    b.box([0,-.02,.007],[.15,.43,.012],m.aluminum,'metal',.004)
    const r=.0665,z=.09,red=0xb4261f
    b.at([0,0,z],()=>{
      // Turned along the wall: shoulder, barrel and foot in one profile.
      const profile=[[.001,-.213],[r*.4,-.2125],[r*.72,-.209],[r*.9,-.2],[r*.98,-.187],[r,-.17],[r,-.1],[r,0],[r,.112],[r*.985,.127],[r*.93,.144],[r*.82,.16],[r*.66,.1725],[.034,.182],[.0275,.191],[.0245,.203],[.024,.215]]
      b.loft(profile.map(([q,y])=>Array.from({length:40},(_,i):XYZ=>[q*Math.cos(TAU*i/40),y,-q*Math.sin(TAU*i/40)])),red,'paint')
      turned2(b,[0,.228,0],.026,.03,m.nickel)
      b.box([.012,.252,.004],[.052,.026,.034],m.gun,'metal',.005)
      b.rod([.02,.262,.012],[.108,.232,.03],.0075,m.gun,'metal',12)
      b.rod([.02,.246,.02],[.1,.205,.034],.0065,m.gun,'metal',12)
      b.at([-.021,.245,.024],()=>gauge(b,[0,0,0],.017,.55),[0,0,0])
      b.cable([[-.008,.262,.008],[-.055,.288,.012],[-.1,.262,.01],[-.106,.18,.01],[-.1,.1,.012]],.0088,0x1b1c1e,'rubber',28,12)
      // Flared discharge horn.
      const horn:XYZ[][]=[[.0105,.1],[.013,.07],[.022,.01],[.034,-.055],[.0385,-.085]].map(([rad,y])=>
        Array.from({length:22},(_,i):XYZ=>[-.1+rad*Math.cos(TAU*i/22),y,.012+rad*Math.sin(TAU*i/22)]))
      b.loft(horn,0x1d1e21,'rubber')
      b.loft([...horn].reverse().slice(0,3).map(row=>row.map(([x,y,q]):XYZ=>[-.1+(x+.1)*.9,y+.001,.012+(q-.012)*.9])),0x0c0d0f,'rubber')
      b.at([0,-.03,r+.0006],()=>{
        const art=tile('Extinguisher plate',150,190,g=>{
          g.fillStyle='#f1eee4';g.fillRect(0,0,150,190);g.fillStyle='#b0261d';g.fillRect(0,0,150,38)
          g.fillStyle='#fff';g.textAlign='center';g.font='bold 22px Helvetica';g.fillText('FIRE',75,27)
          g.fillStyle='#1d2023';g.font='bold 13px Helvetica';g.textAlign='left'
          for(const [i,t] of ['1.  Pull the pin','2.  Fit horn to port','3.  Squeeze handle','4.  Hold for 60 s'].entries())g.fillText(t,9,60+i*22,136)
          g.fillRect(8,140,134,1);g.font='12px Helvetica';g.fillText('CO2     2.7 kg',9,158);g.fillText('Do not breathe the gas',9,176,136)
        })
        const n=8,W=.074,H=.094
        for(let i=0;i<n;i++){
          const a=(j:number):[number,number]=>{const t=(j/n-.5)*W/r;return [r*Math.sin(t),r*(Math.cos(t)-1)]}
          const [x,q]=a(i),[u,v]=a(i+1)
          b.quad([x,-H/2,q],[u,-H/2,v],[u,H/2,v],[x,H/2,q],0xffffff,'print',[art[0]+art[2]*i/n,art[1],art[2]/n,art[3]])
        }
      })
    })
    for(const y of [-.13,.085]){
      const strap:XYZ[]=[]
      for(let i=0;i<=14;i++){const a=Math.PI*(1.17-1.34*i/14);strap.push([(r+.0035)*Math.cos(a),y,z+(r+.0035)*Math.sin(a)])}
      const rows=strap.map(([x,,q]):XYZ[]=>[[x,y-.013,q],[x,y+.013,q],[x*1.03,y+.013,z+(q-z)*1.03],[x*1.03,y-.013,z+(q-z)*1.03]])
      b.loft(rows,0x23262b,'soft')
      b.box([.03,y,z+r*.93],[.03,.032,.009],m.nickel,'metal',.003)
      for(const s of pair)b.box([s*.066,y,.036],[.008,.028,.055],m.aluminum,'metal')
    }
    b.detail(()=>{for(const s of pair)for(const y of [-.215,.175])screw(b,s*.058,y,.013,.005)})
    legend(b,[0,-.221,.0136],.072,.0125,'EXTINGUISHER','red')
  },[0,0,lean])
}
function turned2(b:Build,at:XYZ,r:number,h:number,tint:number){
  b.rod([at[0],at[1]-h/2,at[2]],[at[0],at[1]+h/2,at[2]],r,tint,'metal',20)
  b.detail(()=>b.rod([at[0],at[1]-.003,at[2]],[at[0],at[1]+.003,at[2]],r*1.06,m.silver,'metal',20))
}

// Emergency breathing mask in a quick-opening bag.
export function maskBag(b:Build,at:XYZ,w=.27,h=.3){
  cargoBag(b,at,w,h,.13,{seed:41,tint:0x2f62a3,quilt:.3,fill:1.3,bands:[{x:0,tint:0xd7352b,reach:h*.52,foot:.05}],tags:[
    {x:w*.2,y:-h*.22,w:.088,h:.034,tint:0xe6e4da,art:label('MASK','#e6e4da','#1d4a86',110,36)},
    {x:-w*.24,y:h*.22,w:.07,h:.036,tint:0xe6e4da,art:label('EMERGENCY','#e6e4da','#a5281a',110,36)}]})
}

// Wall-mounted hand lamp for flying through a dark module.
export function doorLamp(b:Build,at:XYZ,rotation=0){
  b.at(at,()=>{
    const black=0x17191c
    b.rod([0,-.13,.034],[0,.075,.034],.0165,black,'metal',22)
    b.rod([0,.075,.034],[0,.1,.034],.0215,black,'metal',22)
    b.loft([[.0165,.098],[.024,.122],[.0275,.15],[.0275,.176]].map(([r,y])=>Array.from({length:22},(_,i):XYZ=>[r*Math.cos(TAU*i/22),y,.034+r*Math.sin(TAU*i/22)])).reverse(),black,'metal')
    b.rod([0,.1765,.034],[0,.179,.034],.0245,0xbfd3dc,'visor',22)
    b.disc([0,.02,.0508],.0072,.004,0x2b2d30,'rubber',14)
    b.rod([0,-.136,.034],[0,-.13,.034],.0145,0x24272a,'metal',20)
    b.detail(()=>{for(let i=0;i<9;i++)b.rod([0,-.108+i*.0075,.034],[0,-.105+i*.0075,.034],.0172,0x2a2d31,'metal',20)})
    for(const y of [-.08,.055]){
      cover(b,[0,y,.012],.058,.026,.012,m.aluminum,'metal',.004)
      for(const s of pair)b.cable([[s*.011,y,.012],[s*.022,y,.024],[s*.0205,y,.041],[s*.009,y,.051]],.0034,m.gun,'rubber',9,6)
      b.detail(()=>{for(const s of pair)screw(b,s*.023,y,.012,.0036)})
    }
  },[0,0,rotation])
}
