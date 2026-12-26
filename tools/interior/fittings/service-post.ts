import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {label,tile} from '../atlas'
import {sheet} from './flexible'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {inscription} from './markings'
import {annulus,turned} from './rings'
import {hole,polygon,stamp} from './punch'
import {port,selector,toggle} from './ports'
import {headset} from './headset'
import {digits} from './digits'
import {assetTag,sides,strap,tan} from './service-wall'

const plate=0xa9b8be,rim=0x7f8f97,red=0xb7281d,amber=0xe0a52b,steel=0xb9bab5

// Numerals cut into bare metal, one straight stroke at a time.
const strokes:Record<string,number[][]>={
  '0':[[0,0,1,0],[1,0,1,2],[1,2,0,2],[0,2,0,0]],'3':[[0,2,1,2],[1,2,1,0],[1,0,0,0],[.25,1,1,1]],
  '6':[[1,2,0,2],[0,2,0,0],[0,0,1,0],[1,0,1,1],[1,1,0,1]],'9':[[1,1,0,1],[0,1,0,2],[0,2,1,2],[1,2,1,0],[1,0,0,0]],
}
function engraved(b:Build,x:number,y:number,z:number,h:number,text:string){
  const u=h*.5,pitch=u*1.5,t=h*.075
  for(const [i,c] of [...text].entries())for(const [x0,y0,x1,y1] of strokes[c]){
    const ox=x+(i-(text.length-1)*.5)*pitch-u*.5,oy=y-h*.5
    const l=Math.min(x0,x1)*u-t+ox,r=Math.max(x0,x1)*u+t+ox,d=Math.min(y0,y1)*u-t+oy,a=Math.max(y0,y1)*u+t+oy
    b.quad([l,d,z],[r,d,z],[r,a,z],[l,a,z],m.gun)
  }
}
// Cabin pressure gauge: a turned steel can, a notched clamp ring, an
// engraved plate on a deep gilded bore and a needle under the glass.
export function manometer(b:Build,x:number,y:number,reading:number,serial:number){
  const R=.086
  b.at([x,y,0],()=>{
    turned(b,[0,0,0],[[.078,0],[.078,.047],[.074,.05],[.069,.05],[.069,.012],[.0001,.012]],steel,'metal',32)
    annulus(b,[0,0,.006],.088,.074,.007,m.nickel,'metal',32)
    const teeth=16,shape:number[][]=[]
    for(let i=0;i<teeth;i++)for(const [u,r] of [[0,.0805],[.2,R],[.66,R],[.86,.0805]]){
      const a=TAU*(i+u)/teeth
      shape.push([r*Math.cos(a),r*Math.sin(a)])
    }
    const ring=polygon(shape)
    hole(ring,0,0,.069)
    stamp(b,ring,.057,.015,m.silver,'metal',10)
    annulus(b,[0,0,.0605],.0775,.0675,.005,steel,'metal',36)
    turned(b,[0,0,0],[[.0688,.0125],[.0688,.056],[.0672,.056],[.0672,.0125]],0xb39a5e,'metal',36)
    b.disc([0,0,.0175],.067,.006,0xc9c9c2,'machined',40)
    b.detail(()=>{
      for(let i=0;i<teeth;i++){
        const a=TAU*(i+.93)/teeth
        b.rod([.077*Math.cos(a),.077*Math.sin(a),.0505],[.0845*Math.cos(a),.0845*Math.sin(a),.0505],.0036,m.silver,'metal',7)
      }
      for(let i=0;i<=90;i++){
        const a=(1.25-1.5*i/90)*Math.PI,c=Math.cos(a),s=Math.sin(a)
        const r=i%10===0?.053:i%5===0?.0555:.058,t=i%10===0?.0005:.0003,z=.0208
        b.quad([r*c+t*s,r*s-t*c,z],[.0615*c+t*s,.0615*s-t*c,z],[.0615*c-t*s,.0615*s+t*c,z],[r*c-t*s,r*s+t*c,z],m.gun,'paint')
      }
      for(let i=0;i<=3;i++){
        const a=(1.25-.5*i)*Math.PI
        engraved(b,.043*Math.cos(a),.043*Math.sin(a),.0209,.0078,String(300*i))
      }
      cover(b,[0,-.027,.0216],.041,.0165,.0012,m.ceramic,'polymer',.0015)
      inscription(b,[0,-.027,.0219],.037,.0145,['*МВ-900   № '+(4071+serial*13),'мм рт. ст.'],m.ceramic)
      for(let i=0;i<2;i++)screw(b,.034-i*.068,-.006,.0205,.0026)
    })
    b.at([0,0,.024],()=>{
      b.box([.018,0,0],[.076,.0012,.0008],m.black)
      b.box([-.018,0,0],[.016,.0036,.0008],m.black)
      b.disc([0,0,.0005],.0065,.005,m.gun,'metal',16)
      b.disc([0,0,.0032],.003,.002,m.silver,'metal',10)
    },[0,0,(1.25-1.5*reading/900)*Math.PI])
    b.disc([0,0,.054],.0672,.0012,0xd8dcda,'instrumentGlass',36)
  })
}
export function gauges(b:Build,at:XYZ){
  b.fitting('Pressure gauges',at,.45,.9,()=>{
    // Two staggered columns with a short tail pipe to each volume.
    const place:[number,number,number][]=[[.115,.3,747],[-.09,.215,744],[.115,.08,751],[-.09,-.005,746],[-.09,-.225,739]]
    for(const [i,[x,y,p]] of place.entries()){
      manometer(b,x,y,p,i)
      const s=x>0?1:-1
      b.cable([[x+s*.05,y-.066,.018],[x+s*.074,y-.085,.03],[x+s*.09,y-.12,.017],[x+s*.091,y-.18,.013]],.005,0xa98f5f,'metal',14,8)
      b.disc([x+s*.091,y-.187,.009],.012,.018,m.aluminum,'metal',6)
      cover(b,[x-s*.03,y-.1,.002],.066,.0165,.0025,m.bone,'polymer',.002)
      inscription(b,[x-s*.03,y-.1,.0025],.06,.0115,['*'+['ПхО','РО','ПрК','ГА','БО'][i]],m.bone)
    }
  })
}

const steps=['1. СНЯТЬ С КРОНШТЕЙНА','2. ВЫДЕРНУТЬ ЧЕКУ','3. НАПРАВИТЬ НА ОЧАГ','4. НАЖАТЬ РЫЧАГ']
function instructions(){
  return tile('ОКР-1',208,430,g=>{
    g.fillStyle='#d8d9d3';g.fillRect(0,0,208,430)
    g.strokeStyle='#3b3d3d';g.lineWidth=3;g.strokeRect(5,5,198,420)
    g.fillStyle='#1d1e20';g.textAlign='center'
    g.font='bold 25px Helvetica';g.fillText('ОГНЕТУШИТЕЛЬ',104,44,184)
    g.font='bold 17px Helvetica';g.fillText('КОСМИЧЕСКИЙ РУЧНОЙ',104,70,184)
    g.fillStyle='#a92219';g.font='bold 46px Helvetica';g.fillText('ОКР-1',104,122)
    g.fillStyle='#1d1e20';g.textAlign='left';g.font='bold 15px Helvetica'
    for(const [i,line] of steps.entries())g.fillText(line,17,160+i*31,176)
    g.fillRect(14,274,180,2)
    g.font='bold 19px Helvetica';g.textAlign='center';g.fillText('FIRE EXTINGUISHER',104,302,180)
    g.font='14px Helvetica'
    for(const [i,line] of ['REMOVE FROM BRACKET','PULL PIN  •  AIM','PRESS LEVER'].entries())g.fillText(line,104,326+i*20)
    g.font='bold 15px Helvetica';g.fillText('ЗАРЯД  ДО  06.27',104,407)
  })
}
// Portable fire extinguisher held upright by a shelf and a broad strap.
export function extinguisher(b:Build,at:XYZ){
  b.fitting('Fire extinguisher',at,.17,.56,()=>{
    const r=.054
    b.at([0,0,.075],()=>{
      b.at([0,0,0],()=>{
        turned(b,[0,0,0],[[.0001,-.196],[.041,-.196],[.05,-.19],[r,-.18],[r,-.158]],0xe8e6dd,'polymer',32)
        turned(b,[0,0,0],[[r,.158],[r,.181],[.05,.2],[.038,.212],[.021,.218],[.021,.232],[.0001,.232]],0xe8e6dd,'polymer',32)
        turned(b,[0,0,0],[[.0545,.156],[.0545,.161],[.0538,.161],[.0538,.156]],m.gun,'rubber',32)
        b.disc([0,0,.242],.017,.026,m.aluminum,'machined',20)
      },[-Math.PI/2,0,0])
      // The long red shell takes its own patch of the light map.
      b.lining(Array.from({length:7},(_,i)=>Array.from({length:32},(_,k):XYZ=>{
        const a=TAU*k/32
        return [r*Math.sin(a),-.158+i*.316/6,r*Math.cos(a)]
      })),red,'paint')
      const print=instructions(),span=1.95
      sheet(b,12,1,(u,v)=>{
        const a=.36+(u-.5)*span
        return [(r+.0009)*Math.sin(a),(v-.5)*.224-.006,(r+.0009)*Math.cos(a)]
      },0xffffff,'print',print)
      // Squeeze lever, carrying handle, nozzle and safety pin.
      b.box([0,.258,.018],[.022,.011,.086],m.gun,'metal',.003)
      b.at([0,.279,.024],()=>b.box([0,0,0],[.02,.007,.092],red,'metal',.0025),[-.2,0,0])
      b.rod([0,.246,.012],[-.048,.246,.03],.008,m.nickel,'metal',14)
      b.rod([-.044,.246,.029],[-.066,.246,.037],.0125,m.black,'polymer',16)
      b.detail(()=>{
        b.hoop([.02,.268,.018],.011,.0014,m.silver,'metal',18)
        b.rod([-.014,.268,.018],[.012,.268,.018],.002,m.silver,'metal',8)
        b.cable([[.02,.257,.018],[.034,.23,.03],[.028,.206,.036],[.012,.202,.034]],.0009,m.silver,'metal',12,4)
        b.disc([.0,.262,.062],.0045,.009,m.nickel,'metal',8)
      })
    })
    b.box([0,-.205,.066],[.112,.008,.13],steel,'metal',.003)
    b.box([0,-.06,.004],[.05,.28,.008],steel,'metal')
    for(const s of sides)b.quad([s*.05,-.201,.008],[s*.05,-.201,.12],[s*.05,-.194,.12],[s*.05,-.14,.008],steel,'metal')
    strap(b,[[-.074,.09,.004],[-.062,.09,.062],[-.044,.09,.113],[0,.09,.1315],[.044,.09,.113],[.062,.09,.062],[.074,.09,.004]],.032,0xc0985f,false,.42)
    b.box([.018,-.172,.1305],[.03,.018,.002],m.tape,'soft')
  })
}

function lampKey(b:Build,x:number,y:number,w:number,h:number,title:string,tint:Paint,lit:boolean,ink=false){
  b.at([x,y,0],()=>{
    cover(b,[0,0,.007],w,h,.007,m.gun,'metal',.003)
    cover(b,[0,0,.013],w-.006,h-.006,.007,tint,'polymer',.002)
    if(lit)b.box([0,h*.27,.0133],[w*.6,.0032,.001],tint===m.bone?0x9fd28a:0xffc66b,'lamp')
    b.detail(()=>ink?b.decal([0,-h*.04,.0134],w*.84,h*.42,label(title,'#b7281d','#f6ebe4',Math.round(w*1900),Math.round(h*800))):
      inscription(b,[0,-h*.05,.0134],w*.84,h*.4,['*'+title],tint))
  })
}
const systems=['БВС','СУДН','КУРС','ОДУ','СЭС','СБ','СОТР','СКВ','СОЖ','СРВ-К','СПО','СТТС','БИТС','ТВ','РТ','ВЕНТ','ЭЛЕКТР','ЛЮКИ','ЦВМ','ТВМ','ГСО','НАУКА','ПОИСК','ЗАРЯ']
// Warning panel. Fire, pressure and atmosphere have large guarded keys,
// and every station system has its own small annunciator.
export function warningPanel(b:Build,at:XYZ){
  b.fitting('Warning panel',at,.62,.42,()=>{
    b.box([0,0,-.022],[.6,.395,.08],0x6d7b83,'metal',.008)
    cover(b,[0,0,.027],.612,.408,.012,plate,'paint',.01)
    studs(b,[0,0,.027],.586,.382,false,.0052)
    b.at([0,0,.027],()=>{
      inscription(b,[-.135,.181,.0007],.24,.013,['*ПУЛЬТ СИГНАЛИЗАЦИИ СИСТЕМ'],plate)
      inscription(b,[.21,.181,.0007],.1,.011,['ПСС  17КС'],plate)
      for(const [i,[title,tint]] of ([['ПОЖАР',red],['РАЗГЕРМ',red],['АТМОСФ',red]] as [string,number][]).entries()){
        const x=-.232+i*.096
        cover(b,[x,.105,.0045],.086,.084,.0045,rim,'metal',.004)
        lampKey(b,x,.1035,.066,.058,title,tint,false,true)
        // Clear hinged guard, lifted before the key can be pressed.
        b.at([x,.139,.013],()=>{
          b.box([0,-.034,.016],[.071,.066,.0022],0xe9eef0,'instrumentGlass')
          for(const s of sides)b.box([s*.0365,-.034,.0085],[.002,.066,.017],amber,'polymer')
          b.rod([-.041,0,.006],[.041,0,.006],.0034,m.nickel,'metal',10)
        })
      }
      for(const [i,title] of ['АВАРИЯ','ВНИМ','СООБЩ'].entries())
        lampKey(b,-.232+i*.096,.025,.079,.036,title,[red,amber,m.bone][i],i===2,i===0)
      lampKey(b,-.232,-.026,.079,.034,'СБРОС',m.bone,false)
      lampKey(b,-.136,-.026,.079,.034,'КОНТР',m.bone,false)
      toggle(b,[-.06,-.027,0],.0062,true,false)
      toggle(b,[-.026,-.027,0],.0062,false,false)
      inscription(b,[-.043,-.002,.0008],.064,.009,['ЗВУК    ТЛФ'],plate)
      cover(b,[.143,.002,.0035],.29,.298,.0035,rim,'metal',.004)
      for(const [i,title] of systems.entries()){
        const x=.036+(i%4)*.0713,y=.126-Math.floor(i/4)*.0497
        const alert=i===6||i===15
        lampKey(b,x,y,.066,.044,title,alert?0xd9b25a:m.bone,alert||i===0||i===4||i===12)
      }
      // Horn and test cluster.
      b.disc([-.205,-.122,.004],.05,.008,m.gun,'metal',28)
      annulus(b,[-.205,-.122,.011],.053,.045,.01,m.nickel,'metal',28)
      for(let k=-4;k<=4;k++){
        const y=k*.0095,half=Math.sqrt(.044**2-y*y)
        b.box([-.205,-.122+y,.0095],[half*2,.0042,.003],m.tungsten,'metal')
      }
      selector(b,[-.105,-.112,0],.017,-.6,m.gun)
      selector(b,[-.045,-.112,0],.017,.5,m.gun)
      inscription(b,[-.105,-.083,.0008],.05,.0085,['ГРОМК'],plate)
      inscription(b,[-.045,-.083,.0008],.05,.0085,['ЯРК'],plate)
      for(let i=0;i<4;i++){
        led(b,-.112+i*.026,-.158,.0004,i!==2,i===3?0xe0b13a:0x77c25a,.0042)
        b.detail(()=>inscription(b,[-.112+i*.026,-.172,.0008],.022,.0072,[['А','Б','РЕЗ','27В'][i]],plate))
      }
      for(const s of sides)grab(b,[s*.297,0,0],.2,.036,.0058,m.nickel,true)
    })
  })
}

// Portable infrared gas analyser with its sampling hose.
export function gasAnalyser(b:Build,at:XYZ){
  b.fitting('Gas analyser',at,.23,.34,()=>{
    b.box([0,0,.05],[.205,.29,.1],0x9aa29a,'paint',.012)
    cover(b,[0,.012,.105],.192,.25,.008,0xb9beb3,'paint',.006)
    studs(b,[0,.012,.105],.174,.232,true,.0036)
    b.at([0,.012,.105],()=>{
      cover(b,[0,.066,.006],.15,.074,.007,m.gun,'polymer',.004)
      b.decal([0,.066,.0066],.132,.058,tile('Газоанализатор',264,116,g=>{
        g.fillStyle='#8f9c84';g.fillRect(0,0,264,116)
        g.fillStyle='#1d2620';g.font='bold 24px Courier'
        for(const [i,line] of ['CO2    2.4','O2   161.2','H2O   10.6'].entries())g.fillText(line,16,33+i*32)
        g.font='bold 12px Helvetica';g.fillText('мм рт. ст.',196,16,64)
      }))
      b.box([0,.066,.0079],[.137,.062,.0008],0xd8dcda,'instrumentGlass')
      inscription(b,[0,.113,.0007],.15,.0105,['*ГАЗОАНАЛИЗАТОР ИК0501'],0xb9beb3)
      for(const [i,t] of ['ВКЛ','НОЛЬ','ГАЗ','ПОРОГ'].entries()){
        const x=-.057+i*.038
        cover(b,[x,-.002,.007],.028,.019,.007,i===0?0x6f9a62:m.bone,'polymer',.002)
        b.detail(()=>inscription(b,[x,-.021,.0007],.034,.0085,[t],0xb9beb3))
      }
      selector(b,[-.048,-.063,0],.018,.7,m.gun)
      inscription(b,[-.048,-.094,.0007],.056,.0085,['ДИАПАЗОН'],0xb9beb3)
      for(const [i,x] of [.014,.058].entries()){
        port(b,[x,-.062,0],.0095,'blank',i?1:-1)
        b.detail(()=>inscription(b,[x,-.094,.0007],.034,.0085,[i?'ВЫХОД':'ВХОД'],0xb9beb3))
      }
    })
    grab(b,[0,.146,.05],.13,.034,.007,m.gun)
    // Sampling hose returns to its clip instead of hanging loose.
    b.cable([[.09,-.06,.09],[.122,-.065,.085],[.128,-.14,.07],[.07,-.182,.06],[-.05,-.184,.06],[-.112,-.16,.06],[-.122,-.09,.055],[-.119,-.045,.055]],.0062,0xcfd2c8,'rubber',34,9)
    b.rod([-.119,-.05,.055],[-.119,.05,.055],.0085,m.gun,'polymer',16)
    b.rod([-.119,.05,.055],[-.119,.085,.055],.0045,m.nickel,'metal',12)
    for(const y of [-.03,.03])b.box([-.108,y,.055],[.022,.01,.014],m.gun,'polymer',.002)
    strap(b,[[-.13,-.1,.004],[-.108,-.1,.075],[-.09,-.1,.1085],[.09,-.1,.1085],[.108,-.1,.075],[.13,-.1,.004]],.022,tan,false,.35)
    assetTag(b,.05,-.125,.1002,.05,9)
  })
}

// Distribution panel beside the hatch with paired white rockers.
export function hatchPanel(b:Build,at:XYZ){
  const green=0x6b8f76
  b.fitting('Hatch power panel',at,.17,.33,()=>{
    b.box([0,0,.011],[.15,.31,.022],0x4c6153,'metal',.004)
    cover(b,[0,0,.027],.16,.322,.007,green,'paint',.006)
    studs(b,[0,0,.027],.142,.304,false,.004)
    b.at([0,0,.027],()=>{
      inscription(b,[0,.143,.0007],.118,.011,['*ПИТАНИЕ  ПхО'],green)
      for(let i=0;i<8;i++){
        const x=(i%2-.5)*.066,y=.103-Math.floor(i/2)*.062,on=i!==5
        cover(b,[x,y,.004],.046,.038,.004,m.gun,'metal',.003)
        for(const s of sides)b.at([x+s*.0105,y,.0045],()=>{
          cover(b,[0,0,.005],.018,.03,.006,m.ceramic,'polymer',.0015)
          b.detail(()=>b.box([0,.009,.0053],[.006,.0018,.0007],on?0x3b6b46:m.red,'paint'))
        },[(on?-.13:.13),0,0])
        b.detail(()=>inscription(b,[x,y+.0275,.0007],.05,.0085,[['СВЕТ 1','СВЕТ 2','ВЕНТ 1','ВЕНТ 2','РОЗ 27В','РЕЗЕРВ','КЛАПАН','ДАТЧИК'][i]],green))
      }
      for(const s of sides)led(b,s*.02,-.143,.0004,s<0,0x7fbf5e,.004)
    })
  })
}

// Loudspeaker, microphone jacks and a headset hung on a padded hook.
export function headsetStation(b:Build,at:XYZ){
  b.fitting('Headset station',at,.3,.66,()=>{
    b.box([0,.17,.018],[.262,.27,.036],0x66757d,'metal',.005)
    cover(b,[0,.17,.043],.275,.283,.009,plate,'paint',.008)
    studs(b,[0,.17,.043],.256,.264,false,.0045)
    b.at([0,.17,.043],()=>{
      inscription(b,[0,.123,.0007],.19,.012,['*АБОНЕНТСКИЙ ПУЛЬТ  АП-3'],plate)
      for(let i=0;i<12;i++){
        const x=-.099+(i%6)*.0396,y=.079-Math.floor(i/6)*.043
        annulus(b,[x,y,.005],.013,.0088,.005,m.nickel,'metal',14)
        b.disc([x,y,.004],.0088,.009,i===2||i===9?0x8bbf6d:m.ceramic,'polymer',18)
        b.detail(()=>inscription(b,[x,y+.0205,.0007],.034,.0075,[['ТЛФ','КВ','УКВ 1','УКВ 2','S','Ku','ПхО','РО','НАУКА','ЗАРЯ','ПОИСК','ЦУП'][i]],plate))
      }
      for(const [i,t] of ['ГРОМК','ТОН'].entries()){
        selector(b,[-.092+i*.06,-.045,0],.0165,i?.9:-.4,m.gun)
        inscription(b,[-.092+i*.06,-.076,.0007],.044,.0085,[t],plate)
      }
      cover(b,[.056,-.056,.003],.118,.078,.003,rim,'metal',.004)
      for(let i=0;i<3;i++)port(b,[.019+i*.037,-.053,.003],.0098,i===1?'plug':'signal',i?1:-1)
      inscription(b,[.056,-.088,.0035],.09,.0085,['МТГ 1   МТГ 2   МТГ 3'],rim)
      led(b,-.02,-.05,.0004,true,0x7fbf5e,.0042)
    })
    // The cord starts at the occupied jack and ends in the earphones.
    b.cable([[.056,.117,.078],[.058,.09,.118],[.09,.02,.108],[.12,-.1,.07],[.11,-.21,.06],[.04,-.27,.06],[-.03,-.255,.066],[-.066,-.222,.07],[-.092,-.186,.068]],.0043,0xe2dfd3,'rubber',46,8)
    for(const [x,y] of [[.119,-.1],[.045,-.268]])b.box([x,y,.036],[.018,.014,.075],m.gun,'polymer',.003)
    b.box([0,-.058,.012],[.052,.044,.024],m.gun,'metal',.004)
    b.rod([0,-.0585,.02],[0,-.0585,.092],.0085,m.gun,'polymer',16)
    b.disc([0,-.0575,.095],.0145,.007,m.gun,'polymer',18)
    headset(b,[0,-.182,.066],[-.12,.05,.05],0x9aa3a4,false)
  })
}

// Thermoluminescent dosimeter reader with its row of sensor pens.
export function dosimeter(b:Build,at:XYZ){
  const face=0xc9c6ba
  b.fitting('Dosimeter reader',at,.19,.25,()=>{
    b.box([0,.04,.035],[.17,.125,.07],0x8d918f,'metal',.007)
    cover(b,[0,.04,.074],.166,.12,.006,face,'paint',.005)
    studs(b,[0,.04,.074],.15,.104,false,.0034)
    b.at([0,.04,.074],()=>{
      digits(b,[-.028,.02,.0005],.074,.024,'4.186',0x7fd24a)
      inscription(b,[-.022,.046,.0007],.09,.01,['*ПИЛЛЕ-МКС'],face)
      b.disc([.052,.012,.004],.017,.009,m.gun,'metal',24)
      b.disc([.052,.012,.009],.0105,.003,m.black,'rubber',18)
      b.rod([.052,.012,.008],[.052,.012,.052],.0098,0x3a6a93,'anodized',18)
      b.disc([.052,.012,.054],.0115,.006,m.nickel,'metal',18)
      inscription(b,[.052,-.018,.0007],.04,.008,['ДАТЧИК'],face)
      for(let i=0;i<3;i++){
        cover(b,[-.056+i*.028,-.03,.006],.022,.014,.006,i?m.bone:0x86aa6c,'polymer',.0015)
        b.detail(()=>inscription(b,[-.056+i*.028,-.03,.0066],.018,.0085,[['ВКЛ','ВВОД','ТЕСТ'][i]],i?m.bone:0xb6cda4))
      }
      inscription(b,[.052,.043,.0007],.03,.008,['мкГр'],face)
    })
    b.box([0,-.077,.014],[.17,.044,.028],0x2c2f31,'polymer',.004)
    for(let i=0;i<5;i++){
      if(i===3)continue
      const x=-.064+i*.032
      b.rod([x,-.105,.031],[x,-.048,.031],.0088,0x3a6a93,'anodized',14)
      b.rod([x,-.048,.031],[x,-.041,.031],.0104,m.nickel,'metal',14)
      b.detail(()=>b.box([x,-.082,.0398],[.007,.018,.001],m.tape,'soft'))
    }
    b.cable([[-.09,-.078,.034],[0,-.076,.0405],[.09,-.078,.034]],.003,0x1d1f20,'soft',12,6)
  })
}
