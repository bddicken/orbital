import {Build,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,led,metal as m,screw,studs} from './mechanical'
import {inscription} from './markings'
import {annulus,turned} from './rings'
import {port,selector,toggle} from './ports'
import {knurl} from './telephoto'
import {assetTag,sides,skein,strap,tan} from './service-wall'

const plate=0x9fb0b8,black=0x1b1c1e

// Hand microphone with a perforated face, side talk bar and keypad. The
// grille faces the cabin and the hanger button is on the back.
function handMicrophone(b:Build){
  const rows:XYZ[][]=[]
  for(const [w,h,z] of [[.024,.038,0],[.029,.044,.004],[.03,.045,.016],[.028,.043,.023],[.022,.036,.026]]){
    rows.push(Array.from({length:24},(_,i)=>{
      const a=TAU*i/24,c=Math.cos(a),s=Math.sin(a)
      const pinch=1-.16*Math.max(0,-s)
      return [w*Math.sign(c)*Math.abs(c)**.62*pinch,h*Math.sign(s)*Math.abs(s)**.7,z]
    }))
  }
  b.loft(rows,black,'polymer')
  cover(b,[0,0,.0268],.04,.068,.002,0x26282a,'polymer',.008)
  b.box([-.0305,.008,.013],[.006,.036,.013],0x35383a,'rubber',.002)
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)
    b.box([(i-1.5)*.0084,-.004-j*.0076,.0276],[.0064,.0052,.0022],0x8f9593,'rubber')
  b.detail(()=>{
    for(let k=0;k<5;k++)b.box([0,.027-k*.0042,.0271],[.022-.002*Math.abs(k-2),.0018,.0012],m.black,'rubber')
    b.disc([.015,.027,.0272],.0021,.0015,0xc23b26,'lamp',10)
  })
  b.rod([0,-.04,.013],[0,-.056,.013],.0072,black,'rubber',14)
}

// Transceiver on a bail bracket: detachable face, large tuning knob and
// finned tail.
function transceiver(b:Build){
  b.box([0,0,.075],[.18,.056,.13],0x2a2c2e,'metal',.004)
  for(let i=0;i<9;i++)b.box([-.08+i*.02,0,.012],[.004,.05,.022],0x323537,'metal')
  cover(b,[0,0,.158],.186,.064,.02,black,'polymer',.007)
  cover(b,[-.018,.008,.1595],.108,.036,.003,m.gun,'polymer',.003)
  b.decal([-.018,.008,.1601],.1,.029,tile('Transceiver readout',230,67,g=>{
    g.fillStyle='#d08a32';g.fillRect(0,0,230,67)
    g.fillStyle='#2b1909';g.font='bold 32px Courier'
    g.fillText('145.800',12,36);g.font='bold 15px Helvetica';g.fillText('FM',168,20);g.fillText('УКВ',168,38)
    for(let i=0;i<13;i++)g.fillRect(13+i*11,49,7,i>8?4:9)
  }))
  b.box([-.018,.008,.1608],[.103,.032,.0008],0xe0e2e0,'instrumentGlass')
  b.at([.066,.006,.158],()=>{
    knurl(b,[0,0,.008],.0175,.016,34)
    b.disc([0,0,.017],.0135,.003,0x34373a,'polymer',24)
  })
  for(let i=0;i<6;i++)b.box([-.066+i*.0195,-.022,.159],[.015,.007,.004],0x4b4f52,'rubber',.001)
  b.detail(()=>{
    for(let i=0;i<6;i++)inscription(b,[-.066+i*.0195,-.0142,.1585],.014,.0036,[['F','МОНТ','ТОН','КАН','СКАН','ПАМ'][i]],0x9b9f9f)
    for(const s of sides)b.disc([s*.087,.022,.158],.003,.003,m.iron,'metal',8)
  })
  // Bail and wing screws.
  for(const s of sides){
    b.box([s*.0975,.012,.07],[.005,.062,.05],m.nickel,'metal')
    b.rod([s*.1,0,.075],[s*.112,0,.075],.0085,black,'polymer',14)
  }
  b.box([0,.043,.05],[.2,.005,.1],m.nickel,'metal')
}

export function amateurStation(b:Build,at:XYZ){
  b.fitting('Amateur radio',at,.98,.78,()=>{
    // Antenna switch panel: long rows of white push buttons.
    b.at([-.17,.2,0],()=>{
      b.box([0,0,.012],[.4,.23,.024],0x5e6d75,'metal',.004)
      cover(b,[0,0,.032],.412,.242,.009,plate,'paint',.009)
      studs(b,[0,0,.032],.392,.222,false,.0046)
      b.at([0,0,.032],()=>{
        inscription(b,[-.075,.093,.0007],.2,.0125,['*АНТЕННЫЙ КОММУТАТОР'],plate)
        inscription(b,[.135,.093,.0007],.08,.0105,['ПА-7  № 02'],plate)
        for(let row=0;row<2;row++)for(let i=0;i<8;i++){
          const x=-.157+i*.0415,y=-.031-row*.046
          annulus(b,[x,y,.0045],.0125,.0085,.0045,m.nickel,'metal',16)
          b.disc([x,y,.005],.0084,.009,(i*3+row*5)%11===0?0x8fc06b:m.ceramic,'polymer',18)
          b.detail(()=>inscription(b,[x,y+.0205,.0007],.032,.0075,[(row?'Б':'А')+(i+1)],plate))
        }
        selector(b,[-.13,.045,0],.021,-.55,m.gun)
        inscription(b,[-.13,.0135,.0007],.07,.0085,['ДИАПАЗОН'],plate)
        cover(b,[-.018,.046,.004],.11,.052,.004,m.bone,'polymer',.003)
        inscription(b,[-.018,.046,.0046],.1,.044,['*RS0ISS','145,800   ВНИЗ','144,490   ВВЕРХ'],m.bone)
        for(let i=0;i<3;i++)toggle(b,[.074+i*.03,.045,0],.0056,i!==1,false)
        inscription(b,[.104,.071,.0007],.084,.0085,['УКВ   КВ   ПИТ'],plate)
      })
    })
    // Loudspeaker recess with a bolted flange and a punched grille.
    b.at([-.25,-.075,0],()=>{
      turned(b,[0,0,0],[[.108,0],[.108,.02],[.104,.026],[.092,.026],[.088,.02],[.086,.004],[.0001,.004],[.0001,0]],m.iron,'metal',40)
      b.disc([0,0,.006],.086,.003,m.black,'rubber',36)
      turned(b,[0,0,0],[[.052,.006],[.03,.012],[.0001,.013],[.0001,.006]],0x202224,'soft',28)
      for(const r of [.022,.042,.062,.08])b.hoop([0,0,.0195],r,.0018,m.tungsten,'metal',34)
      for(let i=0;i<4;i++){
        const a=TAU*i/8
        b.rod([-.087*Math.cos(a),-.087*Math.sin(a),.0215],[.087*Math.cos(a),.087*Math.sin(a),.0215],.0018,m.tungsten,'metal',6)
      }
      b.detail(()=>{for(let i=0;i<8;i++){
        const a=TAU*(i+.5)/8
        screw(b,.0985*Math.cos(a),.0985*Math.sin(a),.026,.0038)
      }})
    })
    b.at([.29,.2,.01],()=>{
      cover(b,[0,.02,0],.27,.19,.008,0x62735f,'paint',.008)
      studs(b,[0,.02,0],.246,.166,false,.0045)
      b.at([0,.035,0],()=>transceiver(b))
      led(b,-.105,-.055,0,true,0x7fbf5e,.004)
      inscription(b,[-.02,-.056,.0007],.13,.011,['*СПУТНИК'],0x62735f)
    })
    // Finned supply under the set, joined by a short fused lead.
    b.at([.29,-.02,0],()=>{
      b.box([0,0,.035],[.2,.11,.07],0x4b5154,'metal',.005)
      for(let i=0;i<14;i++)b.box([-.091+i*.014,.012,.075],[.0035,.08,.018],0x565d60,'metal')
      cover(b,[0,-.043,.073],.19,.02,.003,0x73797a,'metal',.002)
      inscription(b,[-.03,-.043,.0736],.1,.0105,['БЛОК ПИТАНИЯ  13,8 В'],0x73797a)
      led(b,.078,-.043,.073,true,0xd84a30,.0034)
      b.cable([[.103,-.02,.03],[.13,-.02,.034],[.142,.05,.04],[.142,.15,.05],[.12,.2,.05]],.0042,0x9e3328,'rubber',22,7)
      b.cable([[.103,-.03,.03],[.137,-.03,.034],[.149,.05,.04],[.15,.15,.05],[.12,.207,.05]],.0042,black,'rubber',22,7)
      b.box([.1035,-.025,.03],[.012,.03,.02],black,'polymer',.002)
      b.box([.112,.203,.052],[.022,.03,.016],black,'polymer',.002)
    })
    // Hook, microphone and the coiled lead back to the face.
    b.at([.02,-.075,.014],()=>{
      cover(b,[0,.002,.004],.05,.08,.016,m.iron,'metal',.005)
      b.at([0,0,.006],()=>handMicrophone(b),[-.09,0,.12])
    })
    const guide=(t:number):XYZ=>{
      const u=1-t
      return [.013*u**3+3*.0*u*u*t+3*.1*u*t*t+.199*t**3,
        -.13*u**3-3*.33*u*u*t-3*.3*u*t*t+.232*t**3,
        .033*u**3+3*.07*u*u*t+3*.2*u*t*t+.166*t**3]
    }
    const coil:XYZ[]=[]
    for(let j=0;j<=208;j++){
      const t=j/208,a=t*TAU*26,[x,y,z]=guide(t),k=.0085*Math.min(1,14*t,14*(1-t))
      coil.push([x+k*Math.cos(a),y+k*.5*Math.sin(a),z+k*Math.sin(a)])
    }
    b.cable(coil,.0027,black,'rubber',208,5)
    // Coax to the antenna patch at the ceiling edge of the panel.
    for(const [i,[x,c]] of ([[.24,0x1d1f21],[.27,0xd8d5c8]] as [number,number][]).entries()){
      b.cable([[x,.243,.03],[x,.29,.045],[x-.03,.34,.05],[x-.05,.382,.03]],.0046,c,'rubber',18,8)
      port(b,[x-.05,.386,.004],.0105,'signal',i?1:-1)
      b.rod([x-.05,.386,.012],[x-.05,.386,.036],.0098,m.nickel,'metal',12)
    }
    skein(b,[-.23,-.31,.004],.125,.078,.0068,12,0x1a1b1d,204,.12)
    strap(b,[[-.23,-.42,.004],[-.23,-.395,.045],[-.23,-.36,.052],[-.23,-.26,.052],[-.23,-.225,.045],[-.23,-.2,.004]],.03,tan,true,.6)
    assetTag(b,-.36,-.215,.004,.05,15)
  })
}
