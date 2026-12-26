import {Vector3} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {led,metal as m,vent} from './mechanical'
import {inscription} from './markings'
import {digits} from './digits'
import {rim} from './shell'
import {sheet} from './flexible'
import {selector,toggle} from './ports'
import {plumbing} from './lines'
import {alloy,annulus,art,band,box,butter,connector,cover,cream,dial,door,flexHose,hank,laced,lathe,legend,mount,paddle,panel,primer,rail,rib,ringBolts,slate,strip,stud,studRow,tag,velcro,warning,webbing} from './nauka-panels'
import {cloth,softCase,speaker} from './nauka-bays'

const sides=[-1,1],bronze=0x9a7437,upright:XYZ=[-Math.PI/2,0,0]

// Hand valve with a scalloped wheel, its stem along local z.
export function valve(b:Build,at:XYZ,r:number,tint:Paint,rot:XYZ=[0,0,0]){
  b.at(at,()=>{
    b.disc([0,0,.006],r*.5,.022,bronze,'metal',6);b.disc([0,0,.022],r*.22,.02,m.silver,'metal',10)
    const rows:XYZ[][]=[]
    for(const [k,z] of [[.0,.026],[.9,.026],[1,.03],[1,.037],[.88,.041],[.3,.039],[0,.039]])
      rows.push(Array.from({length:30},(_,i):XYZ=>{const a=TAU*i/30,q=r*k*(1+.075*Math.cos(6*a));return [q*Math.cos(a),q*Math.sin(a),z]}))
    b.loft(rows,tint,'polymer')
    b.disc([0,0,.041],r*.2,.005,m.nickel,'metal',6)
  },rot)
}
function strap(b:Build,r:number,y:number,h:number,z:number){
  // Steel band over felt, joined in front by a screwed lug.
  const at=(v:number)=>new Vector3(0,v,z)
  band(b,at(y-h/2-.004),at(y+h/2+.004),r+.0014,0x3c423d,'soft',36);band(b,at(y-h/2),at(y+h/2),r+.004,alloy,'metal',36)
  for(const s of sides)box(b,[s*.014,y,z+r+.012],[.007,h,.022],alloy,'metal',.002)
  b.rod([-.026,y,z+r+.014],[.026,y,z+r+.014],.0042,m.silver,'metal',8)
  for(const s of sides)b.rod([s*.018,y,z+r+.014],[s*.026,y,z+r+.014],.008,m.nickel,'metal',6)
}

/** Two high-pressure oxygen bottles, reducer panel and masks. */
export function oxygenSupply(b:Build,w:number,h:number){
  const r=.13,z=.2
  b.fitting('Nauka oxygen supply',[0,0,0],w,h,()=>{
    panel(b,0,.88,w,.32);panel(b,0,.06,w,1.3)
    door(b,-w*.25,-.88,w*.5,.3,'133',{latches:1});door(b,w*.25,-.88,w*.5,.3,'134',{latches:1,side:-1})
    strip(b,-.16,.965,.092,.58,.044,'КОМПЛЕКС ОБЕСПЕЧЕНИЯ КИСЛОРОДОМ');tag(b,.39,.965,.092,'321')
    for(const s of sides){
      const x=s*.243,ink=s>0?0x2f6f8f:0x2f6f8f
      for(const y of [-.3,.42]){box(b,[x,y,.105],[.23,.07,.04],primer,'metal',.004);for(const k of sides)box(b,[x+k*.1,y,.14],[.026,.07,.07],alloy,'metal',.003)}
      b.at([x,.06,z],()=>{
        // Spun shell with hemispherical ends and a threaded neck.
        const prof:number[][]=[[0,-.5]]
        for(let i=1;i<=9;i++){const a=i*Math.PI/18;prof.push([r*Math.sin(a),-.4-.1*Math.cos(a)])}
        for(let i=0;i<=8;i++){const a=i*Math.PI/18;prof.push([r*Math.cos(a),.4+.1*Math.sin(a)])}
        prof.push([.026,.5],[.026,.525],[0,.525])
        const rows=prof.map(([q,v]):XYZ[]=>Array.from({length:32},(_,i)=>[Math.max(q,.0004)*Math.cos(TAU*i/32),v,-Math.max(q,.0004)*Math.sin(TAU*i/32)] as XYZ))
        b.loft(rows,j=>j===0?0x7f8b92:0x93a0a7,'paint')
        b.at([0,0,0],()=>{
          for(const v of [.235,-.235])b.disc([0,0,v],r+.0008,.03,ink,'paint',40)
          annulus(b,[0,0,.522],.034,.018,.03,bronze,'metal');b.disc([0,0,.53],.02,.05,m.nickel,'metal',6)
          b.disc([0,0,-.502],.02,.02,m.nickel,'metal',10)
        },upright)
        for(const v of [-.36,.36])strap(b,r,v,.045,0)
        // Stencils follow the barrel in four facets each.
        const print=art('Oxygen stencil',520,300,.7,g=>{
          g.fillStyle='#fff';g.fillRect(0,0,520,300);g.fillStyle='#20262b';g.textAlign='center'
          g.font='bold 70px Helvetica';g.fillText('КИСЛОРОД',260,72,500)
          g.font='bold 52px Helvetica';g.fillText('O₂     медицинский',260,136,480)
          g.font='30px Helvetica';g.fillText('Vраб 40 л     Pраб 19,6 МПа',260,186,500);g.fillText('Проверен 04.2021  до 04.2031',260,226,500)
          g.fillStyle='#a3281d';g.font='bold 32px Helvetica';g.fillText('МАСЛООПАСНО',260,274,480)
        })
        const N=10,arc=.92
        for(let i=0;i<N;i++){
          const p=(k:number,v:number):XYZ=>{const a=Math.PI/2+arc*(1-2*k/N);return [(r+.0012)*Math.cos(a),v,(r+.0012)*Math.sin(a)]}
          b.quad(p(i,-.072),p(i+1,-.072),p(i+1,.066),p(i,.066),0x93a0a7,'print',[print[0]+print[2]*i/N,print[1],print[2]/N,print[3]])
        }
      })
      legend(b,[x,.225,z+r+.0014],.055,.024,'№ '+(s>0?1:2))
      // Cylinder valve, sight gauge and hard line to the reducer.
      box(b,[x,.637,z],[.045,.05,.045],bronze,'metal',.006)
      valve(b,[x,.64,z+.022],.034,0x2b63a0)
      b.at([x-s*.07,.665,z+.01],()=>dial(b,[0,0,.0],.032,s>0?.72:.64,25,'МПа'))
      b.rod([x-s*.022,.64,z],[x-s*.07,.64,z],.007,bronze,'metal',10)
      plumbing(b,[[x,.662,z],[x,.715,z],[x*.55,.735,z],[s*.05,.735,.2],[s*.05,.8,.2],[s*.05,.8,.13]],.0062,0xb9a06a)
      flexHose(b,[[x,-.462,z],[x,-.5,z+.012],[x+s*.05,-.56,z],[s*.36,-.6,.16],[s*.4,-.61,.12]],.0085)
    }
    b.at([0,.835,.092],()=>{
      cover(b,[0,0,.038],.42,.15,.038,slate,'metal',.01)
      for(const s of sides){dial(b,[s*.155,.012,.038],.036,s>0?.55:.68,s>0?1:25,'МПа');legend(b,[s*.155,-.04,.0386],.09,.013,s>0?'ВЫХОД, МПа':'ВХОД, МПа','foil')}
      valve(b,[0,.005,.038],.03,0xb3372a);legend(b,[0,-.053,.0386],.11,.015,'ПОДАЧА В МЛМ')
      studRow(b,.42,.15,.038,.14)
    })
    // Regulator block between the bottles, with the crew mask hose.
    b.at([0,.2,.092],()=>{
      cover(b,[0,0,.05],.094,.3,.05,0xb6bab4,'metal',.008)
      digits(b,[0,.105,.05],.08,.036,'21.4',0x7dc9e8);legend(b,[0,.078,.0506],.08,.012,'pO2, кПа','foil')
      selector(b,[0,.03,.05],.02,.4);legend(b,[0,.062,.0506],.07,.011,'РАСХОД','foil')
      for(let i=0;i<3;i++){led(b,-.026,-.025-i*.02,.05,i===0,[0x5fd07c,0xe3a02c,0xff4022][i]);legend(b,[.012,-.025-i*.02,.0506],.052,.011,['НОРМА','РЕЗЕРВ','УТЕЧКА'][i],'foil')}
      connector(b,0,-.115,.05,.013,true)
    })
    flexHose(b,[[0,.085,.178],[0,.06,.2],[.02,-.02,.17],[-.01,-.12,.14],[.03,-.23,.12],[.0,-.33,.13]],.0085)
    b.at([0,-.43,.092],()=>{
      box(b,[0,0,.045],[.17,.19,.09],0xe5e3d8,'polymer',.014);box(b,[0,.02,.092],[.13,.1,.008],0xf0eee4,'polymer',.003)
      legend(b,[0,.032,.0965],.115,.026,'КИСЛОРОДНАЯ');legend(b,[0,.003,.0965],.08,.024,'МАСКА')
      webbing(b,[0,-.06,.094],.175,.02,0,0x2a2e31,.004);box(b,[.05,-.06,.101],[.03,.026,.006],m.nickel,'metal',.002)
    })
    // ТГК solid-fuel oxygen cartridges in a felt-lined rack.
    box(b,[0,-.665,.105],[w-.06,.12,.03],primer,'metal',.003)
    for(let i=0;i<4;i++){
      const x=-.33+i*.22
      b.at([x,-.665,.16],()=>{
        lathe(b,[0,0,0],[[0,-.085],[.036,-.085],[.042,-.078],[.042,.074],[.036,.082],[0,.082]],i===3?0xb9bdb8:0xd9dcd5,'metal')
        annulus(b,[0,0,.084],.045,.03,.012,m.nickel,'metal');b.disc([0,0,.09],.016,.012,0xb3372a,'polymer',12)
      },[0,Math.PI/2,0])
      legend(b,[x-.005,-.66,.2026],.09,.024,'ТГК   '+(i+1))
      for(const s of sides)webbing(b,[x+s*.055,-.665,.2035],.1,.013,Math.PI/2,0x2a2e31,.002)
    }
    warning(b,[.4,.83,.0925],.07,'hot');velcro(b,-.45,.84,.092)
  })
}

/** СРВ-У water recovery from urine, with its service covers removed. */
export function waterPlant(b:Build,w:number,h:number){
  b.fitting('Nauka water recovery',[0,0,0],w,h,()=>{
    panel(b,0,.76,w,.23);door(b,-w*.25,-.76,w*.5,.23,'211',{latches:1});door(b,w*.25,-.76,w*.5,.23,'212',{latches:1,side:-1})
    strip(b,-.12,.815,.092,.62,.04,'РЕГЕНЕРАЦИЯ ВОДЫ  СРВ-У-РС');tag(b,.42,.81,.092,'311')
    box(b,[0,.005,.034],[w-.012,1.27,.012],0x4d5548,'metal')
    // Machined surround left when the cover is off.
    for(const s of sides){box(b,[s*(w/2-.026),.005,.065],[.04,1.27,.05],primer,'metal',.003);box(b,[0,.005+s*.617,.065],[w-.02,.036,.05],primer,'metal',.003)}
    b.detail(()=>{for(let i=0;i<8;i++)for(const s of sides)b.disc([s*(w/2-.026),-.56+i*.162,.091],.0075,.004,0xb8a13d,'metal',12)})
    distillerDrum(b)
    // Condenser and reagent bottles in a clamp rail.
    for(let i=0;i<2;i++)b.at([.21+i*.165,.37,.125],()=>{
      lathe(b,[0,0,0],[[0,-.16],[.05,-.16],[.066,-.148],[.07,-.13],[.07,.1],[.06,.125],[.034,.14],[.03,.165],[0,.165]],i?0xcfd5d2:0xb7bbb6,'metal')
      for(const v of [-.1,.06]){annulus(b,[0,0,v],.0745,.068,.022,alloy,'metal');box(b,[.066,-.03,v-.011],[.02,.02,.02],m.nickel,'metal',.003)}
      b.disc([0,0,.176],.026,.022,i?0x2c639d:0x3c4346,'polymer',16)
    },upright)
    legend(b,[.21,.37,.1955],.085,.02,'КОНДЕНСАТ');legend(b,[.375,.37,.1955],.085,.02,'КОНЦЕНТРАТ','yellow')
    // Pump and valve block with numbered fluid connectors.
    b.at([.3,-.02,.06],()=>{
      cover(b,[0,0,.07],.33,.23,.075,0xaeb2ad,'metal',.01)
      for(let i=0;i<3;i++){
        b.at([-.105+i*.105,.045,.07],()=>{lathe(b,[0,0,0],[[.036,0],[.036,.05],[.03,.056],[.013,.058],[0,.058],[0,0]],0x565d5e,'anodized');b.detail(()=>{for(let k=0;k<4;k++)annulus(b,[0,0,.012+k*.01],.039,.034,.004,0x676e6f,'anodized')});b.disc([0,0,.062],.01,.01,m.nickel,'metal',8)})
        valve(b,[-.105+i*.105,-.06,.07],.022,[0x2c639d,0xb3372a,0xd0a531][i])
        b.detail(()=>legend(b,[-.105+i*.105,-.098,.0706],.05,.013,['КЭ1','КЭ2','КЭ5'][i],'foil'))
      }
      studRow(b,.33,.23,.07,.12)
    })
    for(let i=0;i<3;i++)flexHose(b,[[.195+i*.105,.066,.18],[.195+i*.105,.1,.205],[.17+i*.09,.14,.2],[.19+i*.095,.19,.17],[.21+i*.08,.215,.13]],.0085)
    // Processed water tank, pump unit and electronics along the foot.
    b.at([-.24,-.42,.125],()=>{
      lathe(b,[0,0,0],[[0,-.24],[.05,-.236],[.07,-.222],[.078,-.2],[.078,.2],[.07,.222],[.05,.236],[0,.24]],0xc3c7c2,'metal')
      for(const v of [-.15,.15])annulus(b,[0,0,v],.083,.074,.03,alloy,'metal')
      b.disc([0,0,.25],.02,.03,m.nickel,'metal',12)
    },[0,Math.PI/2,0])
    legend(b,[-.24,-.415,.2036],.17,.036,'ВОДА   РЕГЕНЕРИРОВАННАЯ','blue')
    b.at([.23,-.4,.06],()=>{
      cover(b,[0,0,.08],.42,.29,.075,slate,'paint',.01)
      digits(b,[-.11,.085,.08],.15,.052,'0.87',0x7dc9e8);legend(b,[-.11,.047,.0806],.15,.015,'РАСХОД, л/ч','foil')
      digits(b,[.09,.085,.08],.15,.052,'62.4',0xe5742b);legend(b,[.09,.047,.0806],.15,.015,'ТЕМПЕР., °C','foil')
      for(let i=0;i<5;i++){const x=-.16+i*.075;toggle(b,[x,-.012,.08],.0074,i!==4,false);legend(b,[x,.027,.0806],.064,.0115,['СЕТЬ','ЦМВД','НАСОС','КОМПРЕССОР','ПРОМЫВКА'][i],'foil');led(b,x,-.042,.08,i!==4,i===4?0xe3a02c:0x5fd07c)}
      for(let i=0;i<4;i++)connector(b,-.15+i*.08,-.095,.08,.0135,true,'Ш'+(i+1))
      legend(b,[.15,-.115,.0806],.09,.018,'БАК-3','dark');studRow(b,.42,.29,.08,.14)
    })
    // The orange harness feeds the covers' connectors, as photographed.
    laced(b,[[-.49,.55,.1],[-.36,.575,.125],[-.12,.56,.145],[.1,.58,.13],[.3,.565,.12],[.49,.57,.1]],.018,[.12,.36,.63,.9],undefined,
      [[[-.3,.57,.13],[-.34,.53,.16],[-.37,.45,.185],[-.36,.37,.18],[-.355,.352,.16]],[[-.17,.565,.14],[-.13,.52,.17],[-.1,.45,.19],[-.112,.37,.18],[-.115,.352,.16]],
        [[.1,.575,.135],[.09,.5,.17],[.1,.3,.15],[.12,.18,.13],[.15,.09,.12]]])
    for(const [x,y] of [[-.476,.553],[.476,.572],[.489,.47]])box(b,[x,y,.1],[.044,.056,.034],0x3a4043,'polymer',.004)
    laced(b,[[.497,.5,.09],[.485,.3,.12],[.49,.05,.115],[.485,-.18,.125],[.43,-.24,.135]],.013,[.3,.7],undefined,
      [[[.45,-.23,.135],[.475,-.3,.15],[.478,-.46,.16],[.4,-.57,.19],[.2,-.575,.21],[.09,-.545,.205],[.08,-.495,.176]],[[.45,-.23,.135],[.485,-.3,.145],[.488,-.44,.15],[.42,-.55,.18],[.28,-.56,.2],[.17,-.54,.2],[.16,-.495,.176]]])
    flexHose(b,[[-.4,-.02,.12],[-.44,-.08,.16],[-.46,-.2,.16],[-.45,-.32,.14],[-.44,-.38,.13],[-.48,-.44,.1]],.0105)
    flexHose(b,[[-.05,-.0,.14],[-.0,-.05,.19],[.04,-.15,.2],[.02,-.25,.17],[.0,-.33,.14],[.02,-.42,.13]],.0105)
    flexHose(b,[[-.39,.28,.13],[-.44,.35,.17],[-.38,.46,.17],[-.2,.5,.15],[.0,.5,.12],[.13,.53,.13],[.21,.535,.135]],.0095)
  })
}
// ЦМВД distiller drum in its white plastic saddle: end cover, band clamp
// and the woven heater jacket behind it.
function distillerDrum(b:Build){
  const R=.178
  b.at([-.235,.165,.06],()=>{
    for(const s of sides){
      box(b,[0,s*.165,.055],[.37,.09,.016],0xe9e9e4,'polymer',.004)
      for(const k of sides)b.disc([k*.155,s*.178,.066],.013,.01,m.silver,'metal',16)
    }
    b.disc([0,0,.04],R-.012,.08,0x625f55,'metal',44)
    b.detail(()=>{for(let i=0;i<44;i++){const a=TAU*i/44;b.at([(R-.0115)*Math.cos(a),(R-.0115)*Math.sin(a),.04],()=>box(b,[0,0,0],[.004,.017,.076],i%2?0x4c4a42:0x75715f,'braid'),[0,0,a])}})
    lathe(b,[0,0,0],[[R,.076],[R+.008,.082],[R+.008,.098],[R-.002,.104],[R-.016,.106],[R-.022,.116],[.07,.128],[.062,.137],[.03,.139],[0,.139],[0,.08]],0x5a5750,'metal')
    annulus(b,[0,0,.1],R+.0115,R+.003,.018,m.silver,'metal')
    for(const k of sides)connector(b,k*.12,.187,.064,.0125,true)
    // T-bolts closing the band.
    for(const a of [.62,3.76])b.at([(R+.02)*Math.cos(a),(R+.02)*Math.sin(a),.091],()=>{
      for(const s of sides)box(b,[0,s*.018,0],[.026,.014,.022],m.silver,'metal',.003)
      b.rod([.002,-.045,0],[.002,.045,0],.0045,m.nickel,'metal',8);b.rod([.002,.028,0],[.002,.038,0],.009,m.nickel,'metal',6)
    },[0,0,a])
    ringBolts(b,[0,0,.1385],.05,6,.0055)
    b.at([.0,.0,.1395],()=>{cover(b,[0,0,.012],.058,.058,.012,0x7b8388,'metal',.006);connector(b,0,0,.012,.013,true)})
    inscription(b,[-.062,.1,.1268],.09,.034,['*ЦМВД','6775  005'],0x8c887c)
    box(b,[.052,.1,.1255],[.07,.024,.002],0xf1f0e8,'polymer');legend(b,[.052,.1,.1267],.066,.018,'00079917Я')
    warning(b,[0,-.112,.1262],.07,'hot')
    for(const [x,y] of [[-.13,-.085],[.13,-.085]])b.at([x,y,.112],()=>{b.disc([0,0,.01],.018,.028,alloy,'metal',18);b.disc([0,0,.028],.012,.014,m.nickel,'metal',6)})
  })
}

// Pleated cloth gathered at one side of an opening, hung from sliders.
function drape(b:Build,x:number,y:number,z:number,w:number,h:number,tint:Paint,folds:number,seed:number){
  const at=(u:number,v:number):XYZ=>{
    const q=1-v,a=u*TAU*folds+seed
    const bunch=1-.2*Math.sin(Math.PI*Math.min(1,q*1.15))
    return [x+(u-.5)*w*bunch+.006*Math.sin(a*.5+q*4),y-q*h+.004*Math.sin(a),z+.022*Math.sin(a+.5*Math.sin(q*3+seed))*(.75+.4*q)+.006*Math.sin(a*2.3+q*5)]
  }
  sheet(b,folds*11,12,at,tint,'canvas')
}

/** Toilet compartment: receiver can, seat, hose and separator panel. */
export function toilet(b:Build,w:number,h:number){
  b.fitting('Nauka toilet',[0,0,0],w,h,()=>{
    // Cream lining set back between grey extruded posts.
    panel(b,0,.42,w-.14,.9,.05,butter,.22);panel(b,0,-.45,w-.14,.83,.05,butter,.22)
    for(const s of sides){
      box(b,[s*(w/2-.035),0,.13],[.07,h-.01,.2],0x5b6367,'metal',.006)
      box(b,[s*(w/2-.077),0,.17],[.016,h-.01,.05],0x7a4a3c,'rubber')
      b.detail(()=>{for(let i=0;i<11;i++)stud(b,s*(w/2-.035),(i/10-.5)*(h-.12),.23,.0055,m.nickel)})
      box(b,[s*(w/2-.035),.15,.236],[.036,.09,.012],alloy,'metal',.004)
    }
    box(b,[0,h/2-.02,.13],[w,.04,.2],0x5b6367,'metal',.005)
    box(b,[0,h/2-.047,.2],[w-.15,.014,.03],alloy,'metal',.003)
    strip(b,.1,h/2-.02,.231,.46,.03,'САНИТАРНЫЙ УЗЕЛ  АСУ');tag(b,-.38,h/2-.02,.231,'312',{w:.066})
    // The container stands on a raised step that closes the corner below.
    const step=.375
    cover(b,[0,-h/2-.055,step-.006],w-.03,.15,step-.02,cream,'paint',.004);box(b,[0,-h/2+.015,step/2],[w-.02,.02,step],0x245f33,'paint',.004)
    vent(b,[.2,-h/2-.055,step-.005],.3,.08);for(const x of [-.4,-.1])paddle(b,x,-h/2-.055,step-.006)
    const cx=-.12,cz=.195,base=-h/2+.026
    b.at([cx,base,cz],()=>{
      lathe(b,[0,0,0],[[.168,0],[.168,.008],[.164,.012],[.13,.012],[.13,0]],0xd5a021,'paint')
      for(let i=0;i<10;i++){const a=TAU*(i+.5)/10;b.disc([.149*Math.cos(a),.149*Math.sin(a),.015],.0085,.006,m.silver,'metal',8)}
      lathe(b,[0,0,0],[[.128,.012],[.136,.02],[.136,.055],[.127,.063],[.127,.085],[.133,.09],[.133,.105],[.126,.11],[.113,.33],[.106,.345],[.09,.352],[0,.352]],0xb4b6b1,'metal')
      for(const v of [.022,.048,.098])rib(b,v,.137,.003,m.silver,'metal')
      b.detail(()=>{for(let i=0;i<5;i++)rib(b,.15+i*.036,.1262-.0021*i,.0011,0x9da09b,'metal')})
      for(let i=0;i<3;i++){const a=.5+i*TAU/3;b.at([.132*Math.cos(a),.132*Math.sin(a),.075],()=>{box(b,[0,0,0],[.014,.03,.05],m.nickel,'metal',.003);b.rod([.01,0,-.03],[.01,0,.03],.004,m.silver,'metal',8)},[0,0,a])}
    },upright)
    // White moulded seat with its lid closed.
    const sy=base+.367
    b.at([cx,sy,cz-.01],()=>{
      box(b,[0,0,0],[.34,.026,.3],0xeeeee9,'polymer',.01);box(b,[0,.016,.03],[.31,.01,.21],0xdcdcd6,'polymer',.004)
      b.at([0,.028,-.0],()=>{box(b,[0,.022,.008],[.285,.05,.245],0xf3f3ef,'polymer',.02);box(b,[0,.048,.008],[.2,.008,.16],0xe9e9e4,'polymer',.0035)},[.03,0,0])
      for(const s of sides){box(b,[s*.09,.018,-.13],[.05,.026,.03],0xe2e2dc,'polymer',.006);box(b,[s*.13,.0,.147],[.05,.016,.012],0x9fa4a3,'polymer',.004)}
      b.at([0,.004,.151],()=>legend(b,[0,0,0],.14,.014,'ЗАКРЫТЬ КРЫШКУ'))
    })
    // Air return hose from the can into the wall.
    b.cable([[cx-.1,sy-.06,cz-.09],[cx-.19,sy-.02,.13],[cx-.25,sy+.1,.11],[cx-.24,sy+.24,.1],[cx-.2,sy+.32,.07]],.026,0xc9ccc5,'rubber',26,14)
    b.at([cx-.2,sy+.33,.05],()=>annulus(b,[0,0,.02],.042,.024,.02,alloy,'metal'))
    // Funnel and grey urinal hose with green ties, clipped to the liner.
    const top:XYZ=[.27,.18,.13],hose:XYZ[]=[[.27,.115,.13],[.275,.0,.135],[.25,-.2,.13],[.29,-.42,.15],[.285,-.56,.165],[.27,-.66,.17],[.25,-.715,.17]]
    b.cable(hose,.0165,0x8d8f8a,'rubber',44,14)
    for(const [i,p] of ([[.27,.07,.1322],[.268,-.09,.1335],[.253,-.17,.1305],[.262,-.3,.1355],[.289,-.4,.148],[.283,-.5,.161]] as XYZ[]).entries())
      b.rod([p[0],p[1]-.008,p[2]],[p[0]+(i%2?.001:-.001),p[1]+.008,p[2]],.0182,0x2c5538,'soft',14)
    b.at(top,()=>{
      b.at([0,-.055,0],()=>{
        lathe(b,[0,0,0],[[.02,-.02],[.022,.0],[.026,.03],[.04,.07],[.046,.1],[.046,.112],[.041,.112],[.036,.075],[.018,.03],[.016,-.02]],0xe2c019,'polymer')
        b.disc([0,0,.115],.0465,.009,0xf0d025,'polymer',32);b.disc([0,0,.122],.012,.008,0xd8b416,'polymer',16)
      },upright)
      box(b,[.03,-.045,-.006],[.034,.05,.03],0x8a9089,'metal',.005)
    })
    // Air and liquid separator at the foot of the hose.
    box(b,[.25,-h/2+.095,.16],[.2,.14,.16],0x59646a,'metal',.008);cover(b,[.25,-h/2+.095,.246],.17,.11,.008,slate,'paint',.008)
    b.at([.25,-.722,.17],()=>annulus(b,[0,0,.012],.028,.018,.016),upright);legend(b,[.25,-h/2+.12,.2468],.13,.018,'РАЗДЕЛИТЕЛЬ')
    dial(b,[.215,-h/2+.075,.246],.02,.3,10,'кПа');connector(b,.29,-h/2+.075,.246,.0125,true)
    for(const p of [[.27,.105],[.27,-.24]])b.at([p[0],p[1],.05],()=>{box(b,[0,0,.028],[.03,.026,.056],alloy,'metal',.003);b.cable([[-.024,0,.054],[-.026,0,.09],[-.012,0,.108],[.012,0,.108],[.026,0,.09],[.024,0,.054]],.0034,m.silver,'metal',14,6)})
    // Separator control panel, wipes and roll at shoulder height.
    b.at([.12,.5,.05],()=>{
      cover(b,[0,0,.055],.38,.28,.055,slate,'paint',.01)
      legend(b,[-.06,.112,.0556],.2,.024,'ПУЛЬТ  АСУ','dark')
      for(const [i,t] of ['СЕТЬ','ВЕНТИЛЯТОР','РАЗДЕЛИТЕЛЬ','СМЫВ'].entries()){
        const x=-.135+i*.082
        toggle(b,[x,.04,.055],.0085,i<2,false);legend(b,[x,.079,.0556],.074,.0125,t,'foil')
        led(b,x,-.002,.055,i<2,0x5fd07c,.0042)
      }
      for(const [i,t] of ['КОНСЕРВАНТ','БАК ПОЛОН','РАЗДЕЛИТ. ЗАЛИТ'].entries()){
        const x=-.12+i*.115
        box(b,[x,-.052,.058],[.1,.032,.006],0x2a2f31,'metal',.002);legend(b,[x,-.052,.0616],.09,.02,t,i===0?'yellow':'dark')
      }
      connector(b,-.13,-.106,.055,.014,true);connector(b,-.075,-.106,.055,.014,true);b.detail(()=>legend(b,[.05,-.106,.0556],.13,.016,'ТОК НЕ БОЛЕЕ 3 А','foil'))
      studRow(b,.38,.28,.055,.14)
    })
    b.at([-.2,.42,.05],()=>{
      // Tissue roll on a sprung bar.
      for(const s of sides)box(b,[s*.07,0,.045],[.008,.05,.09],alloy,'metal',.002)
      b.rod([-.07,0,.07],[.07,0,.07],.007,m.nickel,'metal',10)
      b.at([0,0,.07],()=>annulus(b,[0,0,.052],.052,.02,.104,0xf1efe8,'soft'),[0,Math.PI/2,0])
      sheet(b,8,8,(u,v)=>[(u-.5)*.1,-.0-.09*(1-v)-.0,.122+.006*Math.sin(v*5)+.003*Math.sin(u*8+v*6)],0xf4f2ec,'canvas')
      box(b,[0,-.17,.05],[.16,.11,.09],0xdfe6e4,'polymer',.01);legend(b,[0,-.165,.0956],.13,.03,'ПЕРЧАТКИ','blue')
    })
    b.at([.36,-.1,.05],()=>{
      box(b,[0,0,.045],[.1,.2,.09],0xcfd6d6,'polymer',.012);legend(b,[0,.03,.0906],.084,.02,'ДЕЗСРЕДСТВО');legend(b,[0,.0,.0906],.07,.018,'№ 3','red')
      webbing(b,[0,-.05,.092],.104,.016,0,0x2a2e31,.003)
    })
    box(b,[-.28,.72,.055],[.2,.16,.01],0xece8d8,'polymer',.002);instructions(b,-.28,.72,.0606)
    // Curtain drawn to the left, with a webbing tie.
    drape(b,-w/2+.12,h/2-.06,.258,.17,1.5,0xd9b98e,4,1.3)
    box(b,[-w/2+.12,-.16,.28],[.15,.026,.075],0x6a6248,'soft',.01)
    rail(b,w/2-.035,.0,.23,.42,true,.05);rail(b,-w/2+.035,-.6,.23,.3,true,.05)
    for(const k of sides)b.at([-.12+k*.27,-h/2+.027,.3],()=>webbing(b,[0,0,0],.17,.034,Math.PI/2,0x2d3b5c,.055),upright)
  })
}
function instructions(b:Build,x:number,y:number,z:number){
  b.decal([x,y,z],.19,.15,art('Nauka ASU card',380,300,0.7,g=>{
    g.fillStyle='#f6f3e6';g.fillRect(0,0,380,300);g.fillStyle='#1f2528';g.font='bold 24px Helvetica';g.fillText('ПОРЯДОК ВКЛЮЧЕНИЯ  АСУ',14,30,352);g.fillRect(14,38,352,2)
    g.font='19px Helvetica'
    for(const [i,t] of ['1. Тумблер СЕТЬ — ВКЛ','2. Тумблер ВЕНТИЛЯТОР — ВКЛ','3. Проверить поток воздуха','4. Снять крышку приёмника','5. После работы: СМЫВ 5 с','6. Закрыть крышку, ждать 2 мин','7. РАЗДЕЛИТЕЛЬ — ОТКЛ','8. ВЕНТИЛЯТОР, СЕТЬ — ОТКЛ'].entries())g.fillText(t,16,66+i*29,348)
  }))
}

/** Crew cabin: open doorway with bedding, light and personal things. */
export function crewCabin(b:Build,w:number,h:number){
  b.fitting('Nauka crew cabin',[0,0,0],w,h,()=>{
    box(b,[0,0,.04],[w-.01,h-.01,.02],0x6a6f5c,'metal')
    // Padded acoustic liner inside.
    for(const [i,y] of [.54,0,-.54].entries())sheet(b,16,14,(u,v)=>{
      const p=Math.abs(Math.sin(u*Math.PI*4)*Math.sin(v*Math.PI*3))**.42
      return [.1+(u-.5)*.78,y+(v-.5)*.535,.057+.024*p+.003*Math.sin(u*19+v*13+i*2)]
    },0xcfc3a2,'canvas')
    // Doorway, posts and a recessed track for the folding leaf.
    rim(b,[0,0,.2],w-.01,h-.012,.05,.085,.15,cream,'paint',5)
    rim(b,[0,0,.206],w-.17,h-.172,.04,.012,.03,0x4c5355,'rubber',5)
    b.detail(()=>{for(let i=0;i<=8;i++)for(const s of sides){stud(b,s*(w/2-.03),(i/8-.5)*(h-.12),.2);if(i<7)stud(b,(i/6-.5)*(w-.14),s*(h/2-.03),.2)}})
    strip(b,.05,h/2-.05,.2,.34,.036,'КАЮТА  •  МЛМ');tag(b,-.38,h/2-.05,.2,'301',{w:.07})
    // Accordion leaf, two thirds stacked against the left jamb.
    for(let i=0;i<4;i++){
      const x=-w/2+.13+i*.062
      b.at([x,0,.15],()=>{
        box(b,[0,0,0],[.072,h-.2,.008],i%2?0xd6c594:0xddcd9e,'paint',.003)
      },[0,(i%2?1:-1)*1.02,0])
      if(i)b.rod([x-.031,-h/2+.1,.15+(i%2?.028:-.028)],[x-.031,h/2-.1,.15+(i%2?.028:-.028)],.0045,m.nickel,'metal',8)
    }
    b.at([-w/2+.355,.02,.178],()=>{box(b,[0,0,0],[.02,.16,.02],alloy,'metal',.004);box(b,[.0,0,.018],[.014,.1,.018],0x33393b,'polymer',.005)})
    // Sleeping bag with its liner folded open and chest straps.
    sleepingBag(b,.15,-.16)
    // Lamp, vent, books and photographs-free wall of small stowage.
    b.at([.2,.66,.062],()=>{box(b,[0,0,.018],[.3,.07,.036],0xd9d9cf,'polymer',.01);box(b,[0,-.004,.037],[.25,.04,.004],0xfff3dc,'polymer',.0018);b.disc([.128,.0,.04],.009,.012,m.gun,'polymer',14)})
    b.at([.395,.4,.086],()=>{box(b,[0,-.012,-.008],[.112,.14,.02],0xd9d9cf,'polymer',.005);vent(b,[0,0,.004],.09,.1);legend(b,[0,-.066,.004],.1,.013,'ВОЗДУХ','foil')})
    b.at([-.06,.5,.062],()=>{
      // Net pocket with a paperback, a torch and a folded shirt.
      box(b,[0,-.02,.03],[.19,.13,.05],0x9c3b2b,'soft',.006);box(b,[.012,-.012,.052],[.17,.122,.012],0xe9e5d8,'soft',.002)
      box(b,[.012,-.01,.0595],[.172,.126,.003],0x27486a,'paint',.001);inscription(b,[.012,.012,.0613],.13,.04,['*СОЛЯРИС','С. ЛЕМ'],0x8fb4cc)
      for(let i=0;i<6;i++)b.cable([[-.1+i*.04,-.095,.03],[-.1+i*.04,-.08,.07],[-.1+i*.04,-.02,.076],[-.1+i*.04,.0,.066]],.0013,0x20252a,'soft',8,4)
      for(let i=0;i<4;i++)b.cable([[-.105,-.08+i*.026,.072],[0,-.081+i*.026,.078],[.105,-.08+i*.026,.072]],.0013,0x20252a,'soft',8,4)
      b.cable([[-.108,.0,.06],[0,-.002,.07],[.108,.0,.06]],.004,0x20252a,'soft',10,6)
    })
    softCase(b,.37,-.3,.062,.13,.17,.05,0x25395c,['ЛИЧНЫЕ ВЕЩИ','КЭ-1'],.04)
    speaker(b,.385,.56,.086,.036,0xd9d9cf)
    hank(b,.395,-.07,.082,.035,0x2b2f32,4,5)
    cloth(b,.36,-.45,.09,.13,.24,0x5f7f9b,4)
    rail(b,w/2-.043,.05,.2,.4,true,.05,.0115);velcro(b,-w/2+.045,.3,.2,.03,.05);velcro(b,-w/2+.045,-.35,.2,.03,.05)
  })
}
function sleepingBag(b:Build,x:number,y:number){
  // Long quilted sack, open at the shoulder with a pale liner showing.
  const L=1.18,at=(u:number,v:number,lift=0):XYZ=>{
    const t=u*2-1,k=1-v,half=.185*(1-.16*k**3)*(v>.93?1-.5*(v-.93)/.07*.25:1)
    const dome=Math.sqrt(Math.max(0,1-t*t)),quilt=.0075*Math.abs(Math.sin(k*Math.PI*9))**.6
    const crease=.004*Math.sin(23*v+5*t)+.004*Math.sin(9*t+31*v)
    return [x+t*half+.004*Math.sin(v*17),y+(v-.5)*L,.068+dome**.7*(.062+quilt+crease+.012*Math.sin(v*4+1))+lift]
  }
  sheet(b,16,42,(u,v)=>at(u,v),u=>Math.abs(u-.5)<.02?0x3c4a37:0x5c7350,'canvas')
  sheet(b,8,9,(u,v)=>{const p=at(.5+(u-.5)*.62*v,.7+.265*v,.004);return [p[0],p[1],p[2]+.006*Math.sin(Math.PI*v)*Math.abs(u*2-1)]},0xd9d3c2,'canvas')
  b.cable(Array.from({length:14},(_,i)=>at(.5,.04+.72*i/13,.002)),.0032,0xc9cac2,'polymer',30,5)
  b.detail(()=>box(b,at(.5,.76,.004),[.012,.02,.008],m.nickel,'metal',.002))
  for(const v of [.3,.62]){
    const strap:XYZ[]=[];for(let i=0;i<=12;i++){const p=at(i/12,v,.004);strap.push(p)}
    for(let i=0;i<12;i++){const [p,q]=[strap[i],strap[i+1]];b.quad([p[0],p[1]-.018,p[2]],[q[0],q[1]-.018,q[2]],[q[0],q[1]+.018,q[2]],[p[0],p[1]+.018,p[2]],0x2a2f33,'soft')}
    box(b,[strap[7][0],strap[7][1],strap[7][2]+.004],[.05,.044,.009],0x1c1f22,'polymer',.003)
    for(const s of sides)box(b,[x+s*.2,y+(v-.5)*L,.085],[.03,.04,.014],alloy,'metal',.003)
  }
  // Pillow roll at the head.
  const rows:XYZ[][]=[];for(let i=0;i<=16;i++){const t=i/16*2-1,q=Math.sqrt(Math.max(0,1-Math.abs(t)**5));rows.push(Array.from({length:18},(_,k):XYZ=>{const a=TAU*k/18;return [x+t*.135,y+L*.435+.052*q*Math.cos(a)*(1+.05*Math.sin(9*t+2*a)),.128+.03*q*Math.sin(a)*(1+.09*Math.sin(7*t+a))]}))}
  b.loft(rows,0xe6e2d5,'soft')
}

// ЕДВ transport canister with its rubber jacket and bayonet neck.
function canister(b:Build,x:number,y:number,z:number,n:number){
  b.at([x,y,z],()=>{
    lathe(b,[0,0,0],[[0,-.185],[.13,-.185],[.146,-.176],[.152,-.16],[.152,-.12],[.147,-.112],[.147,.112],[.152,.12],[.152,.156],[.146,.172],[.12,.182],[.075,.186],[.072,.2],[0,.2]],n%2?0x5c7a8c:0x6d8896,'polymer')
    for(let i=0;i<3;i++)rib(b,-.08+i*.08,.147,.0045,0x50697a,'polymer')
    lathe(b,[0,0,.2],[[.066,-.006],[.066,.02],[.06,.026],[.03,.028],[.028,.04],[0,.04],[0,0]],0x2f3436,'polymer')
    b.disc([0,0,.244],.017,.014,alloy,'metal',18);b.disc([0,0,.253],.011,.008,[0xb3372a,0x2c639d,0xd0a531,0x3f7a4e][n],'polymer',14)
    b.at([0,0,.222],()=>{for(const s of sides)box(b,[s*.06,0,0],[.03,.026,.014],alloy,'metal',.004)},[0,0,.6+n])
    b.cable([[-.1,.03,.184],[-.095,.03,.225],[-.04,.075,.238],[.04,.075,.238],[.095,.03,.225],[.1,.03,.184]],.0075,0x2c3133,'polymer',18,8)
  })
  // Facing label, with the contents and a fill table.
  const names=['ВОДА  ПИТЬЕВАЯ','ВОДА  ТЕХНИЧЕСКАЯ','КОНДЕНСАТ','УРИНА']
  const print=art('EDV label '+n,300,150,0.66,g=>{
    g.fillStyle='#f3f1e6';g.fillRect(0,0,300,150);g.fillStyle=['#2c639d','#4a7d57','#b98a1c','#a33324'][n];g.fillRect(0,0,300,30);g.fillStyle='#fff';g.font='bold 22px Helvetica';g.fillText('ЕДВ   № '+(1042+n*37),10,23,280)
    g.fillStyle='#20262a';g.font='bold 27px Helvetica';g.fillText(names[n],10,62,280);g.font='17px Helvetica';g.fillText('Объём 22 л       Заправлен '+(11+n)+'.12',10,90,280);g.fillText('Не открывать без разрешения ЦУП',10,113,280);g.strokeStyle='#20262a';for(let i=0;i<6;i++)g.strokeRect(10+i*46,122,46,20)
  })
  return print
}
/** Four water canisters strapped to a rack, in place of cloth bags. */
export function waterStore(b:Build,w:number,h:number){
  b.fitting('Nauka water canisters',[0,0,0],w,h,()=>{
    panel(b,0,.935,w,.21);panel(b,0,.0,w,1.65);panel(b,0,-.935,w,.21)
    strip(b,-.15,.945,.092,.5,.042,'ЕДВ  •  ЁМКОСТИ ДЛЯ ВОДЫ');tag(b,.38,.945,.092,'417')
    for(let i=0;i<4;i++){
      const x=(i%2?1:-1)*.243,y=i<2?.395:-.395
      // Each stands with its axis upright in a moulded shoe.
      box(b,[x,y-.215,.255],[.33,.026,.3],alloy,'metal',.006);box(b,[x,y-.196,.255],[.29,.014,.27],0x2d3335,'rubber',.004)
      box(b,[x,y-.02,.103],[.34,.4,.02],primer,'metal',.004)
      let print:[number,number,number,number]=[0,0,0,0]
      b.at([x,y,.262],()=>b.at([0,0,0],()=>{print=canister(b,0,0,0,i)},upright))
      const N=8,arc=.62
      for(let k=0;k<N;k++){const p=(j:number,v:number):XYZ=>{const a=Math.PI/2+arc*(1-2*j/N),q=.1518;return [x+q*Math.cos(a),y+v,.262+q*Math.sin(a)]};b.quad(p(k,-.045),p(k+1,-.045),p(k+1,.05),p(k,.05),0xffffff,'print',[print[0]+print[2]*k/N,print[1],print[2]/N,print[3]])}
      // Two ratchet webs across the jacket.
      for(const v of [-.1,.1]){
        const n=16,pt=(j:number,u:number):XYZ=>{const t=j/n*2-1,a=Math.PI/2-t*1.75;return Math.abs(t)>.86?[x+Math.sign(t)*(.153+(Math.abs(t)-.86)*.12),y+v+u,.262+.155*Math.sin(Math.PI/2-.86*1.75)-(Math.abs(t)-.86)*.85]:[x+.1555*Math.cos(a),y+v+u,.262+.1555*Math.sin(a)]}
        for(let j=0;j<n;j++)b.quad(pt(j,-.0165),pt(j+1,-.0165),pt(j+1,.0165),pt(j,.0165),0x7b7440,'soft')
        const c=pt(9,0);b.at(c,()=>{box(b,[0,0,.007],[.052,.045,.012],m.nickel,'metal',.003);b.rod([-.02,0,.018],[.02,0,.018],.006,m.iron,'metal',10)},[0,.22,0])
      }
    }
    for(const x of [-.44,.44])for(const y of [-.02])mount(b,x,y,.092,1.1)
    paddle(b,-.44,-.94,.092);paddle(b,.44,-.94,.092,Math.PI);velcro(b,.0,.0,.092,.05,.05);strip(b,.0,-.94,.092,.4,.03,'РУЧНОЙ НАСОС  •  ШЛАНГИ')
    // Hand pump and its transfer hose, clipped between the canisters.
    b.at([0,.02,.15],()=>{
      lathe(b,[0,0,0],[[0,-.15],[.028,-.15],[.031,-.146],[.031,.12],[.027,.126],[.012,.13],[.012,.15],[0,.15]],0xb9beb9,'metal')
      for(const v of [-.11,.09])rib(b,v,.031,.004,m.nickel);b.rod([0,0,.15],[0,0,.2],.006,m.silver,'metal',10);b.rod([-.05,0,.2],[.05,0,.2],.0105,0x2f3436,'polymer',12)
    },upright)
    for(const y of [-.07,.1])box(b,[0,y,.125],[.08,.024,.06],alloy,'metal',.004)
    b.cable([[0,-.13,.15],[0,-.17,.155],[.05,-.2,.13],[.06,-.1,.115],[.062,.1,.115],[.03,.24,.12],[-.03,.24,.12],[-.062,.1,.115],[-.06,-.12,.115],[-.03,-.3,.12],[.04,-.33,.12],[.06,-.42,.11]],.0075,0xcfd6d6,'rubber',54,7)
    connector(b,.06,-.44,.092,.014,true)
  })
}
