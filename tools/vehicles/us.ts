import {Build,TAU,palette as p,type XYZ} from '../interior/mesh'
import {discSolar,flag,gores,panel,plaque,polar,port,radial,shell,skin,thruster,ultraflex,type Profile} from './shell'

export function dragon(b:Build) {
  const white=0xe6e7e2, carbon=0x20232a
  b.disc([0,0,.079],.813,.2,p.gray,'metal',52)
  b.hoop([0,0,.14],.822,.052,p.silver,'metal',56)
  const capsule:Profile=[[.114,.792],[.22,1.022],[.56,1.13],[.98,1.293],[1.7,1.522],[2.34,1.689],[3.2,1.83],[3.6,1.841],[3.69,1.817]]
  shell(b,capsule,white,'paint',96)
  for(const z of [.3,.387,3.593,3.671])b.hoop([0,0,z],z<.4?1.064:1.834,.013,z<.4?0x873728:carbon,'rubber',80)
  b.disc([0,0,.39],1.091,.137,carbon,'rubber',72)
  b.disc([0,0,3.753],1.841,.159,carbon,'rubber',72)
  b.disc([0,0,3.85],1.826,.034,0x8d908e,'metal',72)
  // Reinforced pods with pairs of recessed SuperDraco nozzles.
  for(let i=0;i<4;i++){
    const a=i*TAU/4+Math.PI/4
    radial(b,1.64,a,2.42,()=>{
      b.sphere([0,0,-.087],[.388,.943,.259],white)
      for(const sign of [-1,1]){
        b.at([sign*.137,-.24,.157],()=>{
          b.sphere([0,0,0],[.126,.207,.037],0x33373b,'rubber')
          b.at([0,-.042,.049],()=>{
            shell(b,[[-.055,.103],[.011,.101],[.017,.093],[-.012,.069]],0x876a59,'metal',24)
            b.hoop([0,0,.017],.095,.004,0xafa18b,'metal',24)
            b.disc([0,0,-.001],.079,.008,0x0e1013,'rubber')
          })
        },[.42,0,sign*.12])
        b.at([sign*.132,.267,.139],()=>{
          b.disc([0,0,0],.083,.015,0x88847d,'metal')
          b.disc([0,0,.01],.066,.012,0x161619,'rubber')
          b.hoop([0,0,.017],.066,.005,0x705b49,'metal')
        },[.08,sign*.15,0])
      }
      b.box([0,.61,.071],[.098,.115,.028],p.bolt,'metal')
    },.206)
    for(const turn of [-.15,.15]) {
      const r=1.126
      radial(b,r,a+turn,.573,()=>{
        b.disc([0,0,.016],.092,.021,p.dark)
        b.disc([0,0,.033],.062,.017,p.black)
      },.31)
    }
  }
  // Pressure windows and their black seals.
  for(const a of [.31,-.31,Math.PI+.31,Math.PI-.31]){
    radial(b,1.449,a,1.48,()=>{
      b.box([0,0,-.006],[.575,.434,.053],0xc5c6c4,'metal',.025)
      b.box([0,0,.022],[.519,.393,.033],0x141721,'rubber',.016)
      b.box([0,0,.033],[.442,.316,.014],0x455365,'metal',.006)
      b.box([0,0,.039],[.42,.295,.012],0x142334,'visor',.006)
      for(const s of [-1,1])for(const t of [-1,0,1])
        b.disc([s*.239,t*.147,.04],.008,.005,p.alum,'metal',8)
    },.307)
  }
  for(let k=0;k<24;k++){
    const a=k*TAU/24
    if(k%6===3)skin(b,capsule,a,1.91,.006,2.968,.0023,0xc1c4c5)
    else if(k%6===2||k%6===4)skin(b,capsule,a,2.59,.006,1.658,.0023,0xbcbcbc)
    radial(b,1.842,a,3.493,()=>{
      b.box([0,0,0],[.074,.047,.007],k%6?p.silver:p.bolt,'metal')
      for(const s of [-1,1])b.disc([s*.021,0,.005],.005,.006,p.dark,'metal',8)
    })
  }
  const hatch=Math.PI*.5
  skin(b,capsule,hatch,2.527,1.111,1.323,.008,0x575f67,'rubber')
  skin(b,capsule,hatch,2.527,1.081,1.292,.024,white,'paint',undefined,.013)
  radial(b,1.718,hatch,2.527,()=>{
    port(b,[0,.288,.03],.214)
    b.box([.316,-.13,.011],[.089,.228,.031],0xa8acad,'metal',.01)
    b.box([.316,-.13,.029],[.05,.189,.012],0x484b51,'metal',.005)
    for(const side of [-1,1])b.disc([.316,-.13+side*.076,.037],.009,.006,p.alum,'metal',8)
  },.212)
  for(const a of [0,Math.PI]){
    skin(b,capsule,a,2.795,.776,.774,.0028,0xaeb3b0)
    skin(b,capsule,a,2.795,.764,.761,.005,0xe2e4e2)
    skin(b,capsule,a,3.322,.622,.129,.003,0xffffff,'print',plaque('D R A G O N','#1a2738','#e3e4e3'))
    skin(b,capsule,a-.137,2.893,.134,.108,.008,0x9aa1a3,'metal')
    radial(b,1.79,a-.137,2.893,()=>b.disc([0,0,0],.033,.022,p.dark),.16)
  }
  skin(b,capsule,-Math.PI*.5,1.717,.46,.243,.004,0xffffff,'print',flag(true))
  // Local +Y points forward at the zenith port. The centre of the closed
  // cap is a radius inboard of the hinge. Swing the whole assembly clear
  // of the mating adapter, on the side opposite the integrated truss.
  for(const x of [-.123,.123]){
    b.rod([x,.975,.389],[x,1.144,.325],.054,0x6e7071)
    b.rod([x-.052,1.144,.325],[x+.052,1.144,.325],.068,p.alum)
  }
  b.rod([-.19,1.144,.325],[.19,1.144,.325],.041,p.dark)
  b.at([0,1.144,.325],()=>{
    b.at([0,-1.078,0],()=>{
      const cap:Profile=[]
      for(let i=0;i<=12;i++){
        const u=i/12
        cap.push([-.602*(1-u*u),1.066*u])
      }
      shell(b,cap,white)
      b.disc([0,0,.003],1.053,.019,0x61676c,'metal',64)
      b.hoop([0,0,.014],1.043,.023,p.silver,'metal',64)
      b.hoop([0,0,.029],.988,.018,0x4a3a34,'rubber',64)
      b.disc([0,0,.038],.71,.048,p.dark,'metal',48)
      b.hoop([0,0,.064],.694,.015,p.bolt,'metal',48)
      for(let k=0;k<16;k++){
        const angle=k*TAU/16
        b.rod(polar(.67,angle,.067),polar(1.013,angle,.029),.012,0xadb1b3)
        b.disc(polar(.937,angle,.044),.035,.028,0x848587,'metal',12)
        b.disc(polar(.937,angle,.061),.013,.009,p.dark,'metal',6)
      }
    })
  },[115*Math.PI/180,0,0])
  const trunk:Profile=[[3.872,1.814],[6.993,1.814],[7.074,1.805]]
  shell(b,trunk,0xdfe0dc,'paint',96)
  shell(b,[[7.075,1.803],[7.075,1.733],[3.88,1.733]],0x777e80,'metal')
  b.disc([0,0,3.862],1.77,.078,0x17181a,'rubber',64)
  const cells=panel(true)
  for(let i=0;i<36;i++){
    const a=i*TAU/36
    if(i>=9&&i<27){
      for(let k=0;k<5;k++){
        const z=3.919+k*.617
        skin(b,trunk,a+TAU/72,z+.304,.314,.608,.012,0xe5e2d8,'hardware',cells)
      }
    }else{
      skin(b,trunk,a+TAU/72,5.478,.311,3.067,.014,i%2?0xdededa:0xd7dad9,'paint',undefined,.01)
      if(i%3===0)radial(b,1.826,a,4.1,()=>{
        b.box([0,0,.039],[.19,.165,.086],0x9ea2a0,'metal',.012)
        b.disc([0,0,.084],.055,.01,0x292c31,'rubber',16)
        b.disc([0,0,.096],.036,.033,p.silver,'metal',16)
      })
    }
    b.rod(polar(1.718,a,3.92),polar(1.718,a,7.046),.014,0x888b89)
  }
  for(let k=0;k<4;k++) {
    const a=(k+.5)*TAU/4
    radial(b,1.826,a,5.52,()=>{
      const edge=(x:number):XYZ[]=>[[x,-1.49,.01],[x,-1.38,.541],[x,-.48,.478],[x,1.335,.0]]
      for(const s of [-1,1]){
        const x=s*.019
        const [p1,p2,p3,p4]=edge(x)
        if(k===1||k===2)b.quad(p1,p2,p3,p4,0xb5bcc1,'hardware',cells)
        else b.quad(p1,p2,p3,p4,white)
        b.box([x,-.65,.074],[.033,1.39,.142],p.white)
      }
      const left=edge(-.019),right=edge(.019)
      for(let j=0;j<3;j++)b.quad(left[j],right[j],right[j+1],left[j+1],p.silver,'metal')
      b.rod([0,1.34,.01],[0,-.48,.479],.022,p.gray)
      b.rod([0,-.48,.479],[0,-1.39,.54],.021,p.white)
    })
  }
  for(const z of [3.891,7.048])b.hoop([0,0,z],1.805,.038,p.silver,'metal',64)
}

export function cygnus(b:Build) {
  const silver=0xbfc4c4
  // Passive CBM, pressurized carrier and four ring sections of the XL hull.
  b.disc([0,0,.173],1.012,.438,p.alum,'metal',64)
  b.hoop([0,0,.102],1.066,.066,p.gray)
  const barrel:Profile=[[.185,.95],[.352,1.188],[.633,1.503],[.812,1.538],[7.405,1.536],[7.608,1.486],[7.907,1.251]]
  shell(b,barrel,silver,'metal',96)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    b.rod(polar(1.041,a,.226),polar(1.529,a,.726),.046,0x999d9f)
    if(i%2===1)continue
    const join=a+TAU/16
    for(let k=0;k<4;k++){
      const z=1.703+1.644*k
      skin(b,barrel,a,z,1.174,1.523,.02,(i+k)%3?0xb4bcbd:0xbac0c1,'metal',undefined,.013)
      for(const s of [-1,1]){
        const y=z+s*.369
        skin(b,barrel,a,y,1.067,.663,.052,i%6?0xc7ccca:0xd8d9d5,'metal',undefined,.031)
        if(k===3&&s>0)radial(b,1.597,a,y,()=>{
          b.disc([0,0,0],.054,.013,p.bolt,'metal',16)
          b.disc([0,0,.008],.036,.01,0xe3dcc6,'paint',16)
        })
      }
      radial(b,1.56,join,z,()=>b.box([0,0,0],[.054,1.545,.033],p.alum,'metal'))
    }
    radial(b,1.567,join,4.169,()=>{
      for(let k=0;k<5;k++){
        const y=(k-2)*1.644
        b.box([0,y,.009],[.107,.074,.043],p.silver,'metal')
        for(const s of [-1,1])b.disc([s*.029,y,.034],.011,.014,p.dark,'metal',7)
      }
    })
  }
  for(let k=0;k<5;k++){
    const z=.881+1.644*k
    b.disc([0,0,z],1.57,.057,p.alum,'metal',64)
    for(const s of [-1,1])b.hoop([0,0,z+s*.036],1.573,.019,0x878b8c,'metal',64)
  }
  radial(b,1.565,-.388,2.15,()=>{
    b.box([0,0,.065],[.526,.73,.116],p.gray,'metal')
    b.disc([0,0,.163],.238,.138,p.white)
    b.disc([0,0,.302],.082,.202,p.bolt)
    b.disc([0,0,.433],.123,.061,p.alum)
  })
  for(const side of [-1,1])
    skin(b,barrel,side*TAU*.375,3.712,.668,.215,.055,0xffffff,'print',plaque('CYGNUS'))
  b.disc([0,0,7.951],1.242,.163,p.silver,'metal',48)
  b.disc([0,0,8.419],1.012,.862,0x5a5042,'metal')
  shell(b,[[8.01,1.19],[8.112,1.233],[8.305,1.204],[8.624,1.189],[8.826,1.138]],
    0xb8b5b0,'soft',64,.048)
  for(let k=0;k<12;k++)radial(b,1.077,k*TAU/12,8.402,()=>{
    b.box([0,0,.096],[.524,.753,.236],k%4?0xaaa9a5:0xa68a54,'soft',.043)
    b.box([0,.175,.228],[.38,.283,.058],k%3?0x88898c:p.alum,'metal')
    b.box([0,.174,.259],[.324,.226,.016],k%2?0x596167:0xaeb6ba,'metal')
    for(let i=0;i<3;i++){
      const x=-.18+i*.023
      b.cable([[x,-.361,.234],[x-.051,-.043,.26],[x-.045,.363,.286],[.086,.391,.272]],
        .009,i===1?0x5d4d36:0xc2ad7a,'metal',10,5)
    }
  })
  b.disc([0,0,8.844],1.107,.056,p.dark,'metal',48)
  b.hoop([0,0,8.875],1.037,.018,p.alum,'metal',48)
  b.hoop([0,0,8.883],.526,.025,0x8b8a81,'metal',32)
  for(let k=0;k<12;k++){
    const a=TAU*k/12
    b.at(polar(.801,a,8.88),()=>{
      b.box([0,0,.032],[.24,.291,.095],k%3?0x75736d:0xa49679,'soft',.026)
      b.box([0,.007,.087],[.163,.198,.024],p.gray,'metal',.009)
      for(const s of [-1,1])b.disc([0,s*.076,.103],.012,.014,p.bolt,'metal',6)
    },[0,0,a])
    b.cable([[1.057,.199,8.817],[.974,.208,8.942],[.634,.261,8.93],[.528,.145,8.893]]
      .map(([r,t,z])=>polar(r,a+t,z)),.013,0xbb9b6a,'metal',8,6)
  }
  thrusterAt(b,8.884,2.9)
  const blue=ultraflex(false)
  for(const s of [-1,1]) {
    b.rod([s*.83,0,8.39],[s*1.302,0,8.418],.088,p.gray)
    b.rod([s*1.302,0,8.418],[s*3.159,0,8.397],.048,p.alum)
    b.rod([s*1.03,.34,8.126],[s*2.566,0,8.403],.029,p.alum)
    b.disc([s*3.16,0,8.4],.14,.177,p.gray)
    b.at([s*3.16,0,8.514],()=>{
      const r=1.842
      discSolar(b,r,blue)
      for(let i=0;i<gores;i++){
        const a=TAU*i/gores,c=TAU*(i+1)/gores
        b.rod([0,0,-.01],polar(r,a,-.01),.013,0xb58543)
        b.rod(polar(r,a,-.011),polar(r,c,-.011),.013,0xa88651)
      }
      const root=s<0?0:Math.PI
      b.rod([0,0,-.049],polar(r,root,-.049),.046,0x797161)
      b.rod([0,0,-.049],polar(r*.78,root,-.049),.052,0xb4ac9e)
      b.disc([0,0,0],.246,.161,p.gold)
      b.disc([0,0,.09],.19,.062,p.gray)
    },[.05,s*.057,0])
  }
}
function thrusterAt(b:Build,z:number,scale:number){b.at([0,0,z],()=>thruster(b,scale))}
