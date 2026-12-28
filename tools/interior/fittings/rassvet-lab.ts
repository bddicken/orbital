import {Build,TAU,V,type Paint,type XYZ} from '../mesh'
import {rocker} from './controls'
import {digits} from './digits'
import {keyboard} from './keys'
import {cover,led,metal as m,studs,vent} from './mechanical'
import {annulus} from './rings'
import {write} from './lettering'
import {facets,sheet,type Point} from './flexible'
import {tile} from '../atlas'
import {cage} from './rassvet-panel'
import {connector,lead,lever,pin,plate,tag,tide} from './minilab'

// Payload hardware of the Rassvet workstations. The incubators
// and drop experiment follow the units photographed in the module.
const pair=[-1,1]
const grey=0xaeb8bd,frost=0xe1e5e0

export function thermostat(b:Build,cold=false){
  const W=.62,H=.52
  b.box([0,0,-.075],[W,H,.19],frost,'paint',.012)
  const s=cold?-1:1,dx=-s*.068,dw=.448,panel=s*.228
  const board=cold?0x27506b:0x20563a
  if(cold){
    // Two insulated drawers with sprung handles
    for(const [i,h] of [.17,.26].entries()){
      const y=i?-.095:.14
      b.box([dx,y,.031],[dw,h,.03],frost,'paint',.011)
      b.box([dx,y,.017],[dw+.01,h+.01,.008],0x22262a,'rubber')
      b.box([dx,y+h*.5-.038,.047],[.17,.03,.004],0xc5ccca,'metal')
      b.rod([dx-.07,y+h*.5-.038,.07],[dx+.07,y+h*.5-.038,.07],.0065,m.silver,'metal',10)
      for(const k of pair)b.box([dx+k*.07,y+h*.5-.038,.058],[.012,.018,.026],m.aluminum,'metal')
      b.detail(()=>{
        for(const k of pair)for(const t of pair)pin(b,dx+k*(dw/2-.018),y+t*(h/2-.018),.046,.0045)
        tag(b,[dx-.13,y-h*.5+.03,.0464],.105,.017,i?'КАССЕТЫ  5–8':'КАССЕТЫ  1–4','#e6e8e2')
      })
    }
  }else{
    b.box([dx,0,.031],[dw,.46,.03],frost,'paint',.012)
    b.box([dx,0,.017],[dw+.011,.471,.008],0x1c1f20,'rubber')
    // A shallow pressed panel keeps the door from reading as a blank slab.
    cover(b,[dx,0,.0485],dw-.09,.36,.003,0xe9ebe6,'paint',.012)
    b.at([dx+.175,0,.046],()=>{
      b.rod([0,-.055,.028],[0,.055,.028],.0065,m.silver,'metal',10)
      for(const k of pair)b.box([0,k*.055,.013],[.018,.013,.03],m.aluminum,'metal')
    })
    for(const k of pair){
      b.box([dx-dw/2-.004,k*.15,.035],[.026,.052,.03],m.aluminum,'metal',.004)
      b.rod([dx-dw/2-.008,k*.15-.03,.052],[dx-dw/2-.008,k*.15+.03,.052],.0055,m.nickel,'metal',8)
      b.box([dx+dw/2-.012,k*.185,.05],[.036,.024,.01],m.nickel,'metal',.003)
    }
    b.detail(()=>{
      studs(b,[dx,0,.049],dw-.11,.34,false,.0042)
      tag(b,[dx-.06,.13,.0491],.15,.026,'ТБУ-В   №2','#eceee8')
      tag(b,[dx-.06,.1,.0491],.15,.014,'ТЕРМОСТАТ  +2…+37 °C','#e9ebe6','#30363a')
      tag(b,[dx,-.142,.0491],.2,.017,'НЕ ОТКРЫВАТЬ • ИДЁТ ЭКСПЕРИМЕНТ','#b43224','#f4efe4')
    })
  }
  // Control column
  b.at([panel,0,.02],()=>{
    b.box([0,0,.004],[.126,.482,.012],m.silver,'metal')
    b.box([0,0,.0095],[.116,.472,.004],board)
    connector(b,[0,.178,.0115],.017,'mated')
    rocker(b,[-.026,.098,.0115],.03,.04,true,0x34a26b,true)
    b.box([0,.022,.013],[.094,.046,.006],0x15181a,'polymer')
    digits(b,[-.008,.022,.013],.072,.034,cold?'04.0':'37.0',cold?0x9fe35b:0xff4028)
    led(b,.03,.098,.0115,true,0x86d45a,.0042)
    led(b,.03,.075,.0115,false,0xe34a2a,.0042)
    b.detail(()=>{
      const bg=cold?'#29536f':'#22593c',ink='#e8ece2'
      tag(b,[0,.226,.012],.1,.015,cold?'ТБУ-Н':'ТБУ-В',bg,ink)
      tag(b,[0,.134,.012],.1,.012,'ПИТАНИЕ',bg,ink)
      tag(b,[.044,.0862,.012],.026,.0085,'АВАРИЯ',bg,ink)
      tag(b,[.036,.022,.0195],.014,.014,'°C','#15181a','#d8dbd4')
      tag(b,[0,-.012,.012],.1,.012,'ИЗМЕР / ЗАДАН',bg,ink)
      for(let i=0;i<3;i++){
        lever(b,-.033+i*.033,-.055,.0115,i!==1)
        tag(b,[-.033+i*.033,-.081,.012],.03,.009,['НАГР','ХОЛОД','ВЕНТ'][i],bg,ink)
      }
      b.disc([0,-.126,.019],.017,.016,m.bone,'polymer',14)
      b.box([.004,-.121,.0275],[.002,.014,.0015],0x23282b)
      tag(b,[0,-.157,.012],.09,.011,'УСТАВКА',bg,ink)
      for(const k of pair)for(const t of pair)pin(b,k*.051,t*.229,.0115,.0035)
      for(const k of pair)b.rod([k*.047,-.04,.012],[k*.047,-.072,.012],.0028,m.silver,'metal',6)
    })
    b.box([0,-.2,.0125],[.09,.044,.003],m.black,'rubber')
    b.detail(()=>{for(let i=0;i<5;i++)b.box([0,-.2+(i-2)*.0085,.0148],[.086,.004,.004],m.silver,'metal')})
  })
}

function helix(at:XYZ,r:number,h:number,turns:number):XYZ[]{
  const out:XYZ[]=[]
  for(let i=0;i<=turns*8;i++){
    const a=TAU*i/8
    out.push([at[0]+r*Math.cos(a),at[1]+r*Math.sin(a),at[2]+h*i/(turns*8)])
  }
  return out
}
// Vibration protection platform. A drilled payload plate floats on four
// springs, with dampers and an accelerometer reporting its motion.
export function platform(b:Build){
  const w=.68,h=.47
  cover(b,[0,0,.022],w,h,.022,0x6d777a,'metal',.014)
  b.box([0,0,.034],[w*.72,h*.6,.024],0x3b4144,'metal',.004)
  for(const s of pair)for(const k of pair){
    const x=s*(w/2-.065),y=k*(h/2-.06)
    b.disc([x,y,.026],.032,.008,m.aluminum,'metal',16)
    b.cable(helix([x,y,.028],.022,.062,4),.0036,m.silver,'metal',52,6)
    b.disc([x,y,.092],.031,.006,m.aluminum,'metal',16)
  }
  for(const s of pair){
    b.rod([s*.19,-.02,.04],[s*.28,.06,.09],.011,0x2f3437,'metal',10)
    b.rod([s*.215,.002,.054],[s*.29,.069,.096],.006,m.silver,'metal',8)
  }
  cover(b,[0,0,.112],w-.03,h-.025,.017,0xc5c9c7,'machined',.012)
  b.detail(()=>{
    for(let i=0;i<12;i++)for(let j=0;j<8;j++){
      const x=(i-5.5)*.052,y=(j-3.5)*.052
      if(Math.abs(x)<.17&&Math.abs(y+.02)<.14)continue
      b.disc([x,y,.1122],.0043,.0008,0x232628,'metal',6)
    }
    tag(b,[.215,-.202,.1124],.16,.018,'ВЗП-У  ПЛАТФОРМА','#c3c7c5')
    for(const k of pair)b.box([-.305,k*.14,.115],[.03,.05,.006],0xc53c25,'paint')
  })
  // Specimen container clamped to the plate
  b.at([-.02,-.02,.112],()=>{
    b.box([0,0,.032],[.28,.2,.064],0x8fa7ad,'paint',.008)
    b.box([0,0,.067],[.25,.17,.007],0xb8c5c7,'paint',.003)
    b.disc([-.055,.012,.072],.047,.006,m.silver,'machined',26)
    b.disc([-.055,.012,.0757],.037,.0015,0x24313a,'instrumentGlass',24)
    connector(b,[.09,.045,.0705],.013,'mated')
    connector(b,[.09,-.02,.0705],.013,'open')
    for(const s of pair)b.box([s*.15,0,.012],[.034,.06,.024],m.nickel,'metal',.004)
    b.detail(()=>{
      for(let i=0;i<10;i++){const a=TAU*i/10;pin(b,-.055+.042*Math.cos(a),.012+.042*Math.sin(a),.075,.003)}
      for(const s of pair)for(const k of pair)pin(b,s*.112,k*.072,.0705,.0038)
      for(const s of pair)pin(b,s*.157,0,.024,.0075)
      tag(b,[-.055,-.064,.0709],.1,.015,'КРИСТАЛЛИЗАТОР','#b8c4c6')
    })
  })
  b.at([.235,.13,.112],()=>{
    b.box([0,0,.014],[.052,.052,.028],0xc89d3c,'metal',.004)
    b.detail(()=>tag(b,[0,0,.0284],.04,.013,'ДАТЧИК','#c69d40'))
    connector(b,[0,-.036,.002],.008,'mated')
  })
}

// Drop generator controls: a folded grey case with its instruments on the
// sloping red-brown strip.
export function kaplya(b:Build){
  const w=.38,h=.31
  const low:XYZ[]=[[-w/2,-h/2,-.02],[w/2,-h/2,-.02],[w/2,h/2,-.02],[-w/2,h/2,-.02]]
  const mid:XYZ[]=[[-w/2,-h/2,.07],[w/2,-h/2,.07],[w/2,h/2,.11],[-w/2,h/2,.11]]
  const top:XYZ[]=[[-w/2+.006,-h/2+.006,.077],[w/2-.006,-h/2+.006,.077],[w/2-.006,h/2-.006,.117],[-w/2+.006,h/2-.006,.117]]
  b.strip(low,mid,grey);b.strip(mid,top,grey)
  b.quad(top[0],top[1],top[2],top[3],0xb4bec3)
  const tilt=Math.atan2(.04,h-.012)
  b.at([0,0,.097],()=>{
    const strip=-.082
    b.box([0,strip,.002],[.352,.092,.005],0x5b2219)
    b.box([-.115,strip,.0062],[.098,.076,.004],0xdfe3e6,'polymer')
    b.box([-.018,strip+.012,.007],[.066,.034,.006],0x1b1d1d,'polymer')
    b.box([-.018,strip+.012,.0103],[.054,.02,.0012],0x5f8a35,'polymer')
    for(const k of pair){
      b.disc([.13,strip+k*.022,.009],.0185,.004,m.silver,'metal',18)
      b.disc([.13,strip+k*.022,.019],.015,.018,m.black,'polymer',16)
    }
    b.detail(()=>{
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const keys='123A456B789C*0#D',x=-.148+i*.022,y=strip+.0255-j*.017
        b.box([x,y,.0092],[.0185,.014,.0025],0xf0f1ee,'polymer')
        tag(b,[x,y,.0107],.012,.011,keys[i+4*j],'#f0f1ee','#2559a0')
      }
      tag(b,[-.018,strip+.012,.0111],.05,.016,'Т=20,4  N=07','#5f8a35','#12200e')
      lever(b,.03,strip-.024,.0045)
      tag(b,[-.005,strip-.026,.0049],.034,.0105,'ВКЛ','#5b2219','#eee6da')
      tag(b,[.063,strip-.026,.0049],.03,.0105,'ОТКЛ','#5b2219','#eee6da')
      for(let i=0;i<4;i++){
        b.disc([.068+(i&1)*.026,strip+.024-(i>>1)*.022+.006,.0085],.0085,.009,0xb4552c,'polymer',9)
        b.box([.068+(i&1)*.026,strip+.024-(i>>1)*.022+.006,.0132],[.011,.002,.001],0x6e2e16)
      }
      for(const k of pair){b.box([.13,strip+k*.022+.008,.0284],[.0017,.01,.001],m.ceramic)}
      tag(b,[-.1,-.015,.0005],.075,.032,'НЕ РАЗБИРАТЬ','#c23a2b','#f5efe6')
      tag(b,[.02,.065,.0005],.15,.03,'КАПЛЯ-2','#b4bec3','#17191b')
      tag(b,[.02,.038,.0005],.15,.014,'ПУЛЬТ УПРАВЛЕНИЯ','#b4bec3','#17191b')
      for(const s of pair)for(const k of [-.142,-.03,.142])pin(b,s*.176,k,.0004,.0042)
    })
  },[tilt,0,0])
  for(const s of pair)for(const k of pair){
    b.disc([s*(w/2+.016),k*.11,-.006],.014,.028,m.silver,'metal',14)
    b.disc([s*(w/2+.016),k*.11,.0],.0148,.007,0x8c3b2a,'rubber',14)
  }
}

// The Matryoshka-R phantom has a numbered dosimeter pocket at each
// latitude of a gore. Follow the woven surface between the orange seams,
// including the folds drawn into the neck (ISS027-E-010840).
export function phantom(b:Build,R:number){
  const cloth=0xf2e6d2,thread=0xc88b45,cols=60,rows=24
  const fabric:Point=(u,v)=>{
    const lon=(u-.5)*TAU,lat=(v-.5)*Math.PI*.998
    const gather=Math.sin(10*lon+Math.sin(lat*4))+.42*Math.sin(24*lon-lat*3)
    const q=R+.0014*Math.cos(10*lon)+.0031*gather*Math.sin(lat)**4
    return [q*Math.cos(lat)*Math.sin(lon),R*Math.sin(lat),q*Math.cos(lat)*Math.cos(lon)]
  }
  sheet(b,cols,rows,fabric,cloth,'canvas')
  const skin=facets(fabric,cols,rows)
  const on=(lon:number,lat:number,rise:number):XYZ=>{
    const p=V(skin((1.5+lon/TAU)%1,.5+lat/(Math.PI*.998)))
    return p.setLength(p.length()+rise).toArray()
  }
  // The zipper follows the gores from the tied neck to the base.
  const seam=(lon:number,w:number,rise:number):Point=>(u,v)=>{
    const lat=(v-.5)*2.73
    return on(lon+(u-.5)*w/Math.cos(lat),lat,rise-.002*Math.abs(2*v-1)**32)
  }
  sheet(b,3,24,seam(-.94,.156,.0011),0xf6f6ef,'canvas')
  sheet(b,1,24,seam(-.94,.044,.0018),thread,'soft')
  b.at([0,R-.008,0],()=>{
    const neck=[[.047,-.003],[.028,.009],[.023,.016],[.037,.032],[.041,.037]].map(([r,y])=>
      Array.from({length:30},(_,i):XYZ=>{
        const a=TAU*i/30,d=r*(1+.11*Math.cos(10*a+y*39))
        return [d*Math.sin(a),y+.003*Math.cos(4*a),d*Math.cos(a)]
      }))
    b.lining(neck,cloth,'soft',{stitched:true,vertexLit:true})
    b.at([0,.014,0],()=>b.hoop([0,0,0],.026,.004,thread,'soft',16),[-Math.PI/2,0,0])
    for(const s of pair)b.cable([[s*.02,.015,.009],[s*.039,.025,.019],[s*.082,.021,.037],
      [s*.098,-.016,.058],[s*.076,-.046,.086]],.0032,0xb17b3a,'soft',15,6)
  })
  // Keep pockets and markings together on low settings. Their baked
  // shadows would otherwise remain visible on an empty cover.
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    if(i!==9)sheet(b,1,24,seam(a-Math.PI/10,.008,.0008),thread,'soft')
    for(const [j,lat] of [.598,.065,-.623].entries()){
      const id=1+i*3+j
      const width=.247/Math.cos(lat)
      const pocket=(u:number,v:number,rise=0):XYZ=>on(a+(u-.5)*width,lat+(v-.5)*.262,
        .0004+.0023*Math.sin(u*Math.PI)*v+rise)
      sheet(b,4,4,pocket,0xf6ead6,'canvas')
      b.detail(()=>{
        const rim=[[0,1],[0,0],[1,0],[1,1]].map(([u,v])=>pocket(u,v))
        for(let e=0;e<3;e++)b.rod(rim[e],rim[e+1],.00065,thread,'soft',4)
      })
      sheet(b,4,1,(u,v)=>pocket(u,.77+.21*v,.0012),0xf9f0dd,'soft')
      sheet(b,4,1,(u,v)=>pocket(u,.746+.032*v,.0014),thread,'soft')
      write(b,String(id),(x,y)=>pocket(.5+x/.039,.39+y/.041,.00097),.023,.011,0xf6ead6)
    }
  }
  const patch=(u:number,v:number,rise=0)=>on(.05+(u-.5)*.397,-.273+(v-.5)*.33,.0017+rise)
  sheet(b,5,4,patch,0xf4e7d0,'canvas')
  // Three short strips fit the free spaces between existing atlas
  // labels. The text has its own strip so no letter crosses a join.
  for(let j=0;j<3;j++){
    const badge=tile('MRM1 institute badge '+j,63,21,g=>{
      g.translate(0,-21*j)
      g.fillStyle='#f4e7d0';g.fillRect(0,0,63,63)
      g.fillStyle='#294b8e';g.beginPath();g.arc(31.5,31.5,30,0,TAU);g.fill()
      g.strokeStyle='#d6dde4';g.lineWidth=1.5;g.beginPath();g.arc(31.5,31.5,26,0,TAU);g.stroke()
      g.fillStyle='#f0e6da';g.fillRect(2,21,59,21)
      g.fillStyle='#b03429';g.font='bold 18px Helvetica';g.fillText('ИМБП',3,38,57)
      g.fillStyle='#f2efdf';g.fillRect(30,9,3,10);g.fillRect(26.5,12.5,10,3)
      for(const x of [19,44])g.fillRect(x,15,2,2)
    },true)
    sheet(b,5,2,(u,v)=>patch(.24+u*.52,.196+(2-j+v)*.203,.0011),0xffffff,'print',badge)
  }
}

// Lid and base of a rugged portable computer, with the screen asleep.
export function sleepingLaptop(b:Build,at:XYZ,angle:XYZ,name:string){
  b.at(at,()=>{
    const w=.345,h=.245
    b.box([0,0,-.009],[w,h,.02],0x343d4c,'polymer',.008)
    b.box([0,.002,.0016],[w-.022,h-.026,.004],0x14171b,'polymer')
    b.quad([-w*.44,-h*.4,.0042],[w*.44,-h*.4,.0042],[w*.44,h*.43,.0042],[-w*.44,h*.43,.0042],0x0a0c0f,'polymer')
    b.quad([-w*.445,-h*.41,.0052],[w*.445,-h*.41,.0052],[w*.445,h*.44,.0052],[-w*.445,h*.44,.0052],0x7f888e,'instrumentGlass')
    for(const s of pair){
      b.box([s*(w*.5-.012),h*.5-.012,-.008],[.03,.03,.027],0x262e3b,'rubber',.006)
      b.rod([s*w*.2,-h/2-.002,-.004],[s*w*.38,-h/2-.002,-.004],.0085,0x1e242e,'polymer',10)
    }
    b.at([0,-h/2-.004,-.002],()=>{
      b.box([0,-.116,-.012],[w,.235,.028],0x343d4c,'polymer',.007)
      keyboard(b,[0,-.112,.0028],w-.026,.2)
      b.detail(()=>{
        tag(b,[w*.36,-.219,.0024],.06,.012,name,'#ddd9c8')
        for(let i=0;i<4;i++)led(b,-w*.4+i*.011,-.012,.0022,i===0,0x7bd06e,.0017)
      })
    },[-1.2,0,0])
  },angle)
}

// Recessed electrical consoles between the upper corner lamps.
export function console(b:Build,kind:number){
  const w=.43,h=.62
  const shell:Paint=0xdcdeda
  cover(b,[0,0,.05],w,h,.034,shell,'paint',.018)
  if(kind===0){
    // Supply switchboard behind wire guards
    for(let i=0;i<3;i++){
      const y=.2-i*.142
      b.box([0,y,.055],[.33,.098,.012],0x7f99a6,'paint',.004)
      b.detail(()=>{
        for(let k=0;k<6;k++){
          lever(b,-.13+k*.052,y-.002,.061,(k*3+i)%5!==1)
          tag(b,[-.13+k*.052,y-.0275,.0614],.043,.0105,['СВЕТ','ВЕНТ','РБС','ТБУ','РОЗ','СВЯЗЬ'][(k+i*2)%6]+' '+(k+1),'#7f99a6','#141b1f')
        }
        tag(b,[0,y+.036,.0614],.2,.013,['ЭЛЕКТРОПИТАНИЕ  1','ЭЛЕКТРОПИТАНИЕ  2','РОЗЕТКИ  27 В'][i],'#7f99a6','#141b1f')
      })
      if(i<2)b.at([0,y-.004,.06],()=>cage(b,[0,0,0],.06,.3,.026,7,.001),[0,0,Math.PI/2])
    }
    b.at([0,-.226,.05],()=>{
      b.box([0,0,.004],[.31,.1,.009],0x24282a,'metal',.003)
      for(let i=0;i<5;i++)connector(b,[-.116+i*.058,0,.008],.0155,i===1||i===4?'mated':i===2?'open':'green')
    })
  }else if(kind===1){
    // Status display over fuse rows
    b.box([0,.155,.056],[.35,.2,.014],0xb5bdbd,'metal',.004)
    b.box([.02,.158,.0642],[.246,.14,.004],0x0f1214,'polymer')
    b.quad([-.1,.09,.067],[.14,.09,.067],[.14,.226,.067],[-.1,.226,.067],0x76848a,'instrumentGlass')
    b.detail(()=>{
      for(let i=0;i<5;i++){
        b.disc([-.143,.215-i*.03,.066],.0085,.006,m.ceramic,'polymer',9)
        tag(b,[-.143,.215-i*.03,.0693],.009,.009,String(i),'#e6e2d6')
      }
      for(let i=0;i<6;i++)b.box([-.075+i*.038,.0735,.0652],[.024,.011,.005],m.iron,'polymer')
      tag(b,[.02,.2445,.0633],.17,.012,'ПУЛЬТ КОНТРОЛЯ МИМ1','#b5bdbd')
      for(const s of pair)for(const k of pair)pin(b,s*.166,.155+k*.09,.063,.004)
    })
    for(let j=0;j<2;j++)b.box([0,-.005-j*.115,.055],[.35,.088,.012],tide,'paint',.004)
    b.detail(()=>{
      for(let j=0;j<2;j++){
        for(let i=0;i<8;i++){
          const x=-.143+i*.041,y=.003-j*.115
          b.disc([x,y,.0635],.0088,.006,m.ceramic,'polymer',9)
          b.disc([x,y,.0675],.0044,.003,0xba6a24,'metal',6)
          tag(b,[x,y-.0205,.0614],.03,.0095,'ПР '+(i+1+8*j),'#7da2b4','#141b1f')
        }
        tag(b,[0,.029-j*.115,.0614],.16,.012,j?'ПРЕДОХРАНИТЕЛИ  Б':'ПРЕДОХРАНИТЕЛИ  А','#7da2b4','#141b1f')
      }
    })
    vent(b,[0,-.235,.0502],.3,.082,true)
  }else{
    // Intercom, speaker and data sockets
    b.box([-.07,.13,.057],[.23,.26,.016],0x3a4144,'polymer',.006)
    b.box([-.07,.175,.066],[.17,.12,.005],0x1c2022,'metal')
    b.detail(()=>{
      for(let i=0;i<11;i++)for(let j=0;j<7;j++)b.disc([-.145+i*.015+(j&1)*.0075,.13+j*.015,.069],.0036,.0012,0x565d60,'metal',5)
      for(let i=0;i<4;i++){
        b.box([-.148+i*.052,.048,.069],[.038,.024,.009],i===3?0xb8462e:0xd9d6c9,'polymer',.003)
        tag(b,[-.148+i*.052,.048,.0738],.032,.012,['ПРД','ПРМ','ВЫЗ','АВАР'][i],i===3?'#b8462e':'#d9d6c9')
      }
      tag(b,[-.07,.249,.0654],.13,.014,'АБОНЕНТ  СВЯЗИ','#3a4144','#e2e0d4')
    })
    for(let i=0;i<2;i++){
      b.disc([.12,.2-i*.09,.062],.024,.026,m.black,'polymer',16)
      b.box([.12,.211-i*.09,.0757],[.003,.02,.0015],m.ceramic)
      b.detail(()=>tag(b,[.12,.166-i*.09,.0504],.07,.012,i?'ГРОМКОСТЬ':'КАНАЛ','#dcdeda'))
    }
    b.box([0,-.135,.055],[.35,.17,.012],0x8a9c9a,'paint',.004)
    for(let i=0;i<8;i++)connector(b,[-.126+(i%4)*.084,-.1-(i>>2)*.075,.061],.0165,['mated','green','open','green','steel','mated','green','open'][i] as 'green')
    b.detail(()=>{for(let i=0;i<8;i++)tag(b,[-.126+(i%4)*.084,-.127-(i>>2)*.075,.0614],.04,.009,'Ш'+(i+1),'#8a9c9a','#15191a')})
    lead(b,[-.126,-.1,.061],[-.042,-.175,.061],[[-.13,-.15,.13],[-.09,-.22,.14],[-.05,-.215,.13]],.0036,0xdedbd0,18)
  }
  b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,s*(w/2-.018),k*(h/2-.018),.05,.0065)})
}

// Small stowed things that make up the difference between a store room
// and one that is lived in.
export function tapeRoll(b:Build,at:XYZ,r:number,tint:Paint){
  b.at(at,()=>{
    annulus(b,[0,0,.048],r,r*.62,.048,tint,'rubber',26)
    annulus(b,[0,0,.0485],r*.62,r*.56,.0485,0xcaa477,'soft',22)
  })
}
export function plateSlot(b:Build,at:XYZ,w:number,h:number){
  b.at(at,()=>{
    b.box([0,0,0],[w,h,.004],plate,'metal')
    b.box([0,0,.0015],[w*.72,h*.42,.004],0x1f2223,'rubber')
    b.detail(()=>{for(const s of pair)pin(b,s*w*.42,0,.002,.004)})
  })
}
export function sagging(a:XYZ,c:XYZ,drop:number,n=5):XYZ[]{
  const from=V(a),to=V(c)
  return Array.from({length:n+1},(_,i):XYZ=>{
    const t=i/n,p=from.clone().lerp(to,t)
    return [p.x,p.y-drop*4*t*(1-t),p.z+.6*drop*4*t*(1-t)]
  })
}
