import {Euler,Vector3} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {arm} from '../toru'
import {laptop} from '../equipment'
import {telephoto} from '../observatory'
import {localControl} from './service-clock'
import {cover,gauge,metal as m} from './mechanical'
import {annulus,turned} from './rings'
import {inscription,stock} from './markings'
import {indicator} from '../indicators'
import {port,selector,toggle} from './ports'
import {line,patch,plumbing} from './lines'
import {webbing} from './restraints'
import {sheet} from './flexible'
import {knurl} from './telephoto'
import {duct} from '../textiles'
import {belt,bezel,caption,clip,extrusion,fuses,over,page,paper,plate,pull,screw,screen,slab,sm,stencil,switchboard,tapes,wrapLabel} from './zvezda-parts'
import {foldedDoor,picture} from './zvezda-cabin'

const sides=[-1,1]
const steel=0x9b9c97,titan=0x8c8a83

// Cloth-covered base panel. Seams divide it at the heights given.
export function backing(b:Build,w:number,h:number,seams:number[],top=.07,color:Paint=sm.cloth){
  b.box([0,0,.012],[w-.008,h-.004,.036],0x5f5e4f,'metal')
  const edges=[-h/2+.004,...seams,h/2-.004]
  for(let i=0;i<edges.length-1;i++){
    const a=edges[i],c=edges[i+1]
    b.box([0,(a+c)/2,top-.022],[w-.02,c-a-.007,.044],color,'soft',.008)
  }
}
export const upright=(b:Build,p:XYZ,draw:()=>void)=>b.at(p,draw,[-Math.PI/2,0,0])

// The mounted computers carry a short pigtail. Take it on to a socket.
function lead(b:Build,at:XYZ,angle:XYZ,scale:number,via:XYZ[],end:XYZ){
  const p=(x:number,y:number,z:number):XYZ=>new Vector3(x*scale,y*scale,z).applyEuler(new Euler(...angle)).add(new Vector3(...at)).toArray()
  const from=p(-.2576,-.2684,-.149),before=p(-.265,-.2416,-.04)
  port(b,end,.0125,'plug')
  b.cable([before,from,...via,[end[0],end[1],end[2]+.034]],.005,m.black,'rubber',26,7)
}

// Lens standing on its mount with both caps on.
function spareLens(b:Build,p:XYZ,r:number,L:number,seed:number){
  upright(b,p,()=>{
    turned(b,[0,0,0],[[r*.72,0],[r*.74,.012],[r*.78,.014],[r*.8,L*.24],[r*.93,L*.31],[r*.94,L*.6],[r*.99,L*.65],[r,L*.95],[r*.96,L*.955],[r*.98,L*.97],[r*.98,L],[r*.94,L+.003],[0,L+.003],[0,0]],0x1c1d1f,'polymer',26)
    // Rubber focus and zoom rings, ribbed round the barrel.
    for(const [at,k,h] of [[.44,.975,.2],[.79,1.045,.15]]){
      const n=5,rows:number[][]=[[r*k*.95,L*(at-h/2)]]
      for(let i=0;i<n;i++)rows.push([r*k,L*(at+h*((i+.12)/n-.5))],[r*k,L*(at+h*((i+.62)/n-.5))],[r*k*.965,L*(at+h*((i+.74)/n-.5))])
      rows.push([r*k*.95,L*(at+h/2)])
      turned(b,[0,0,0],rows,0x26282a,'grip',24)
    }
    b.detail(()=>{
      b.hoop([0,0,L*.63],r*.985,.001,seed%2?0xb3914a:0xa8382c,'metal',26)
      b.box([0,-r*.9,L*.27],[r*.9,.0025,L*.08],0x2b2d30,'optical')
      inscription(b,[0,0,L+.0035],r*1.1,r*.34,[['НИКОН 58','НИКОН 24','НИКОН 105'][seed%3]],0x3a3b3d)
    })
  })
}

// Shoulder camcorder: long body, hooded lens, foam microphone and a
// side screen folded open.
function camcorder(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    const ink=0x191a1c
    b.box([0,0,0],[.078,.092,.21],ink,'polymer',.013)
    b.box([.004,.052,.01],[.05,.022,.15],0x232528,'polymer',.006)
    b.box([-.046,-.004,.01],[.022,.074,.12],0x202124,'grip',.01)
    // Carry handle and the shotgun microphone over the lens.
    b.cable([[0,.054,.075],[0,.092,.066],[0,.099,.03],[0,.099,-.045],[0,.092,-.082],[0,.06,-.09]],.0105,ink,'grip',16,10)
    b.at([.024,.094,-.12],()=>{
      const row=(z:number,r:number)=>Array.from({length:16},(_,i):XYZ=>{const a=TAU*i/16,k=r*(1+.05*Math.sin(i*5+z*300));return [k*Math.cos(a),k*Math.sin(a),z]})
      b.loft([[-.075,.003],[-.07,.014],[-.04,.0175],[.0,.0175],[.035,.0165],[.045,.009]].map(([z,r])=>row(z,r)),0x26282a,'soft')
      b.rod([0,0,.04],[0,0,.09],.008,ink,'polymer',14)
    })
    b.at([0,-.002,-.1],()=>b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.036,-.01],[.036,.018],[.039,.022],[.039,.07],[.044,.078],[.044,.098],[.04,.1],[.037,.09],[.03,.06],[0,.055],[0,-.01]],ink,'polymer',30)
      knurl(b,[0,0,.045],.0402,.026,22)
      b.disc([0,0,.064],.031,.003,0x121c26,'optical',28)
      b.detail(()=>b.hoop([0,0,.0985],.0425,.0009,0xb39a52,'metal',30))
      for(const [w,h,x,y] of [[.1,.012,0,.048],[.1,.012,0,-.048],[.012,.1,.05,0],[.012,.1,-.05,0]])b.box([x,y,.112],[w,h,.03],ink,'polymer')
    },[0,Math.PI,0]))
    // Screen hinged out on the operator's side.
    b.at([-.063,.03,.02],()=>{
      b.box([-.045,0,0],[.09,.062,.011],0x222326,'polymer',.003)
      b.box([-.045,0,.0057],[.074,.047,.0012],0x0c1115,'optical')
      b.rod([.002,-.022,0],[.002,.022,0],.006,m.iron,'metal',12)
    },[0,.5,0])
    b.box([0,.026,.112],[.05,.04,.03],ink,'grip',.01)
    b.box([.006,-.03,.115],[.058,.045,.034],0x2a2b2d,'polymer',.004)
    b.detail(()=>{
      for(let i=0;i<5;i++)b.disc([.0405,.026-i*.013,.045],.004,.004,m.iron,'polymer',10)
      inscription(b,[.006,-.03,.1325],.04,.012,['БАТАРЕЯ'],0x55585c)
      b.box([.03,.045,.104],[.006,.006,.003],0xc23a2a,'polymer')
    })
  },angle)
}

function charger(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.036],.19,.125,.036,0x2d3134,'polymer',.007)
    for(const s of sides){
      b.box([s*.045,.012,.0375],[.066,.082,.008],0x1a1c1e,'polymer',.003)
      if(s<0){b.box([-.045,.014,.05],[.056,.07,.03],0x232528,'polymer',.005);b.detail(()=>caption(b,[-.045,.014,.065],.038,.02,'EN-EL18','light'))}
      else b.detail(()=>{for(const x of [-.012,0,.012])b.box([.045+x,-.02,.042],[.005,.012,.003],0xc7a45a,'metal')})
      indicator(b,[s*.045-.012,-.047,.0362],.0032,s<0?0xe08a28:0x5db35e,s<0)
    }
    b.detail(()=>{inscription(b,[.02,-.048,.0363],.055,.01,['ЗАРЯД'],0x7c8286);for(const s of sides)for(const t of sides)screw(b,s*.087,t*.055,.036,.0032)})
  })
}

function targets(){
  return paper('Zvezda photo targets',300,392,g=>{
    g.fillStyle='#f4f2ea';g.fillRect(0,0,300,392);g.fillStyle='#22282d'
    g.font='bold 19px Helvetica';g.fillText('СЪЁМКА ЗЕМЛИ',18,30);g.font='15px Helvetica';g.fillText('24.12    виток 3 / 4 / 5',18,50)
    g.fillRect(18,58,264,2)
    const rows=['05:12  Волга, дельта','05:14  Каспий, лёд','05:21  Памир, ледники','06:44  Нил, Асуан','06:52  Аральское море','07:01  Байкал','08:15  Этна, дым','08:19  Чёрное море','08:31  Камчатка, вулканы','09:48  Патагония','10:02  Амазонка']
    for(const [i,t] of rows.entries()){
      g.font='16px Helvetica';g.fillText(t,40,84+i*24,240);g.strokeStyle='#22282d';g.lineWidth=1.4;g.strokeRect(19,71+i*24,13,13)
      if(i<5){g.strokeStyle='#2a4f9c';g.lineWidth=2.4;g.beginPath();g.moveTo(20,78+i*24);g.lineTo(25,83+i*24);g.lineTo(35,68+i*24);g.stroke()}
    }
    g.fillStyle='#8d2b20';g.font='bold 15px Helvetica';g.fillText('400 мм — иллюминатор 9',18,366)
  })
}

// Port wall beside the deck window. Cameras hang ready with their long
// lenses down, spare glass sits in foam below.
export function cameraStore(b:Build,w:number,h:number){
  b.fitting('Photo equipment',[0,0,0],w,h,()=>{
    backing(b,w,h,[-.5,.61])
    const z=.07
    caption(b,[-.3,.98,z],.24,.045,'ФОТОТЕХНИКА','dark')
    plate(b,.38,1.02,z,227,false);plate(b,-.46,-1.03,z,226,false)
    for(const s of sides)for(const y of [-1.02,-.58,-.42,.53,.69,1.04])pull(b,s*(w*.5-.045),y,z,0,.95)
    // Camera bodies clamped with their hoods towards the deck.
    const hold=(x:number,y:number,L:number,d:number)=>{
      for(const t of [.36,.78]){
        const yy=y-L*t
        b.cable([[x-.118,yy,z],[x-.105,yy,z+.05],[x-.055,yy,d+.077],[x,yy,d+.092],[x+.055,yy,d+.077],[x+.105,yy,z+.05],[x+.118,yy,z]].map(([a,c,e]):XYZ=>[a,c,e]),.0062,0x26282a,'soft',20,6)
        for(const s of sides)b.box([x+s*.122,yy,z+.004],[.028,.034,.009],m.nickel,'metal')
      }
      b.box([x,y-L*.55,z+.012],[.15,L*.72,.03],0x35383a,'soft',.008)
    }
    telephoto(b,[-.315,.45,.198],[-Math.PI/2,0,0],.41)
    hold(-.315,.45,.42,.185)
    telephoto(b,[.02,.4,.178],[-Math.PI/2,0,0],.35)
    hold(.02,.4,.36,.165)
    // Camcorder on the clamp arm at the rail.
    extrusion(b,[w*.5-.06,.02,.142],1.9,true,.05)
    arm(b,[[w*.5-.06,.5,.158],[.44,.62,.27],[.31,.68,.262]])
    camcorder(b,[.27,.8,.225],[.05,-1.25,.02])
    b.cable([[.3,.73,.3],[.33,.62,.34],[.42,.44,.26],[.465,.3,.15],[.44,.16,.12],[.42,.09,.115],[.42,.06,z+.036]],.0042,m.black,'rubber',26,7)
    port(b,[.42,.06,z],.013,'plug')
    // Foam block with four spare lenses and a blower.
    b.at([-.07,-.29,z],()=>{
      b.box([0,-.004,.052],[.9,.058,.104],0x4c5863,'soft',.006)
      for(const s of sides)b.box([0,-.004+s*.022,.1045],[.896,.009,.003],0x35404a,'soft')
      caption(b,[-.33,-.005,.1035],.11,.018,'ОБЪЕКТИВЫ','light')
      caption(b,[.27,-.005,.1035],.045,.018,'АКБ','light')
      for(const [i,[x,r,L]] of [[-.37,.036,.09],[-.27,.042,.13],[-.155,.035,.075],[-.055,.045,.165]].entries())spareLens(b,[x,.028,.06],r,L,i)
      b.at([.065,.03,.06],()=>{
        b.sphere([0,.045,0],[.029,.04,.029],0x8f2c26,'grip')
        b.rod([0,.08,0],[0,.13,0],.0035,m.silver,'metal',10)
      })
      // Batteries in elastic loops.
      for(let i=0;i<6;i++){
        const x=.145+i*.05
        b.box([x,.045,.058],[.038,.082,.05],i%3===2?0x3a3d42:0x222427,'polymer',.006)
        b.box([x,.078,.058],[.0385,.017,.051],0x6f7b82,'polymer',.004)
        b.detail(()=>{caption(b,[x,.045,.0835],.028,.013,String(i+1),'light')})
      }
      webbing(b,[.27,.036,.087],.3,.016,0,0x35383a,.001)
      b.detail(()=>{for(let i=0;i<7;i++)b.box([.12+i*.05,.03,.084],[.004,.022,.008],0xb7b19b,'soft')})
      belt(b,.062,over(-.435,.1,.03,.112,.03),.018,0x5c5f55)
    })
    // Lower cloth: chargers, memory-card wallet, filters, cleaning kit.
    charger(b,[-.33,-.66,z])
    line(b,[[-.235,-.66,z+.018],[-.19,-.66,z+.03],[-.16,-.74,z+.025],[-.12,-.86,z+.02],[-.02,-.92,z+.012]],.0048,{jacket:'insulation',color:0x2a2c2e})
    port(b,[-.01,-.92,z],.0155,'plug')
    b.at([.0,-.66,z],()=>{
      b.box([0,0,.012],[.26,.17,.022],0x31404c,'soft',.008)
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const x=(i-1.5)*.058,y=.036-j*.076
        b.box([x,y-.006,.024],[.05,.056,.005],0x3b4d5b,'soft')
        if((i+j*3)%5!==1)b.box([x,y+.016,.0245],[.031,.033,.004],i%2?0x1c1d20:0x27518a,'polymer')
        b.detail(()=>b.box([x,y-.006,.0282],[.044,.002,.0015],0x8ea0ac,'soft'))
      }
      caption(b,[0,.078,.022],.12,.0145,'КАРТЫ  CF / XQD','light')
    })
    for(const [i,x] of [.21,.29,.37].entries())b.at([x,-.69,z],()=>{
      turned(b,[0,0,0],[[.034,0],[.036,.003],[.036,.012],[.034,.014],[0,.014],[0,0]],0x232527,'polymer',26)
      b.disc([0,0,.0148],.027,.002,[0x54606a,0x8a4e23,0x3a5b46][i],'optical',24)
      b.detail(()=>caption(b,[0,-.047,0],.046,.012,['УФ','ОРАНЖ','ПОЛЯР'][i],'light'))
    })
    page(b,[-.38,-.905,z+.001],.12,.157,.05,targets(),.02,3)
    clip(b,[-.38,-.819,z],0,0x242628,0x4b93b5)
    for(const s of sides)belt(b,.3+s*.1,over(-.965,-.755,z+.004,z+.0985,.022),.018,0x5c5f55,true,.62)
    b.at([.3,-.86,z+.045],()=>{
      b.box([0,0,0],[.3,.17,.085],0x4a4c40,'soft',.03)
      b.box([0,.03,.044],[.29,.1,.012],0x56584b,'soft',.006)
      b.detail(()=>{caption(b,[0,-.048,.0425],.11,.022,'ОБЪЕКТИВ 800','light');b.cable([[-.14,-.015,.05],[-.05,-.018,.0515],[.05,-.018,.0515],[.14,-.015,.05]],.0018,m.nickel,'metal',10,5)})
    })
    tapes(b,z,[[-.13,.75,.05,.05],[-.05,.9,.03,.05],[.12,-.5,.05,.03],[-.5,.1,.026,.05]])
    b.at([-.09,.83,z],()=>page(b,[0,0,.001],.13,.09,.06,picture(3),.008,4))
    b.at([-.27,.8,z],()=>page(b,[0,0,.001],.13,.09,-.05,picture(1),.006,5))
  })
}

function vessel(b:Build,p:XYZ,r:number,L:number,flanges:number[]){
  upright(b,p,()=>{
    const s:number[][]=[[r*.55,-L/2-.028],[r*.8,-L/2-.02],[r*.97,-L/2],[r,-L/2+.02]]
    for(const f of flanges)s.push([r,f*L-.018],[r*1.07,f*L-.018],[r*1.07,f*L-.004],[r*1.05,f*L-.003],[r*1.05,f*L+.003],[r*1.07,f*L+.004],[r*1.07,f*L+.018],[r,f*L+.018])
    s.push([r,L/2-.02],[r*.97,L/2],[r*.8,L/2+.02],[r*.55,L/2+.028],[0,L/2+.028],[0,-L/2-.028])
    turned(b,[0,0,0],s,titan,'metal',40)
    b.detail(()=>{for(const f of flanges)for(let i=0;i<18;i++){
      const a=TAU*i/18;b.rod([r*1.045*Math.cos(a),r*1.045*Math.sin(a),f*L-.023],[r*1.045*Math.cos(a),r*1.045*Math.sin(a),f*L+.023],.0045,m.nickel,'metal',6)
    }})
    // Welded seams and two clamp bands with toggle screws.
    for(const f of [-.31,.33]){
      b.at([0,0,f*L],()=>{turned(b,[0,0,0],[[r,-.012],[r+.0045,-.01],[r+.0045,.01],[r,.012]],0xb7b6ae,'metal',32);b.box([0,-r-.013,0],[.042,.024,.022],m.nickel,'metal',.003);b.rod([-.032,-r-.014,0],[.032,-r-.014,0],.004,m.silver,'metal',8)})
    }
  })
}

// Oxygen generator with its cover off: the liquid unit, its valve plate
// with yellow transport caps, gas lines and the power converter.
export function elektron(b:Build,w:number,h:number){
  b.fitting('Oxygen generator',[0,0,0],w,h,()=>{
    backing(b,w,h,[.42])
    const z=.07
    const x=-.24,cz=.205
    // Bay framed in green, darker inside than the cloth round it.
    b.box([x,-.29,z+.004],[.56,1.36,.012],0x555945,'paint',.003)
    bezel(b,[x,-.29,z+.05],.6,1.4,.03,.024,.05,0x7f866a,'anodized',4)
    b.detail(()=>{for(let i=-6;i<=6;i++)for(const s of sides)screw(b,x+s*.288,-.29+i*.1,z+.05,.004)})
    vessel(b,[x,-.4,cz],.128,.72,[-.12,.12])
    upright(b,[x,-.4,cz],()=>wrapLabel(b,[0,0,0],.1292,.062,-2.05,-1.09,stencil(['*ЭЛЕКТРОН-ВМ','БЛОК ЖИДКОСТНЫЙ','БЖ-9      2017'],.12,.062,'#b9b9ae'),8))
    // Valve plate and its connectors
    b.at([x,.155,cz-.01],()=>{
      b.box([0,0,0],[.44,.2,.055],0xc2c0ae,'paint',.006)
      b.box([0,-.118,-.02],[.2,.05,.1],0x7f866a,'anodized',.006)
      const r=new Random(90)
      for(let j=0;j<2;j++)for(let i=0;i<5;i++){
        const u=(i-2)*.082,v=.045-j*.09
        if(j===1&&(i===1||i===3)){port(b,[u,v,.0275],.0145,'supply',i-2);continue}
        b.disc([u,v,.032],.0225,.01,m.nickel,'metal',8)
        turned(b,[u,v,.034],[[.021,0],[.021,.016],[.019,.019],[.008,.02],[.008,.024],[0,.024],[0,0]],r.pick([0xc79b2c,0xd0a63a,0xc08f28]),'polymer',20)
        b.detail(()=>{for(let k=0;k<12;k++){const a=TAU*k/12;b.box([u+.021*Math.cos(a),v+.021*Math.sin(a),.042],[.002,.002,.013],0xa87e1f,'polymer')}})
      }
      b.detail(()=>{for(let i=0;i<5;i++)inscription(b,[(i-2)*.082,.086,.0279],.03,.011,['Г'+(i+1)],0xc2c0ae);for(const s of sides)for(const t of sides)screw(b,s*.208,t*.087,.0275,.0055)})
    })
    for(const [i,u] of [-.082,.082].entries())line(b,[[x+u,.11,cz+.05],[x+u*1.1,.06,cz+.075],[x+u*1.9,-.02,cz+.04],[x+u*2.35,-.13,cz-.03],[x+u*2.5,-.32,cz-.06],[x+u*2.35,-.52,cz-.05],[x+u*1.4,-.66,cz-.07]],.0088,{jacket:'braid',tags:[[.55,i?'О2':'Н2']]})
    plumbing(b,[[x+.19,.17,cz-.03],[x+.235,.17,cz-.03],[x+.235,.33,cz-.03],[.12,.33,cz-.03],[.12,.33,z]],.007,m.aluminum)
    b.box([x,-.865,z+.045],[.4,.07,.08],0x7f866a,'anodized',.005)
    for(const s of sides)for(const y of [-.63,-.17])webbing(b,[x+s*.17,y,z+.07],.09,.026,.0,0x6f7459,.006)
    caption(b,[x,-.945,z+.05],.24,.03,'КИСЛОРОД  «ЭЛЕКТРОН-ВМ»','dark')
    // Right side: control unit, hydrogen sensor, nitrogen purge.
    const u=.29
    b.at([u,-.06,z],()=>{
      cover(b,[0,0,.075],.4,.42,.075,0xa9b5b4,'paint',.012)
      b.detail(()=>inscription(b,[0,.182,.0755],.23,.018,['*ПУЛЬТ  УПРАВЛЕНИЯ  БУ'],0xa9b5b4))
      gauge(b,[-.115,.09,.075],.046,.62,100)
      gauge(b,[.0,.09,.075],.046,.4,100)
      selector(b,[.12,.095,.075],.024,-.6)
      b.detail(()=>{for(const [k,t] of ['16 А','32 А','50 А'].entries()){const a=1.2-k*.75;inscription(b,[.12+.047*Math.sin(-a+.45),.095+.041*Math.cos(-a+.45),.0755],.026,.01,[t],0xa9b5b4)}
        for(const [k,t] of ['ДАВЛЕНИЕ','РАСХОД О2','ТОК'].entries())inscription(b,[-.115+k*.117,.034,.0755],.07,.011,[t],0xa9b5b4)})
      for(let i=0;i<8;i++){
        const x=-.147+i*.042
        indicator(b,[x,.0,.0752],.0042,[0x5fbf6a,0xe1a93a,0xd6442f][i%3],i%3===0)
        b.box([x,-.034,.078],[.028,.022,.009],m.bone,'polymer')
        b.detail(()=>inscription(b,[x,-.034,.0828],.022,.01,[['ПУСК','СТОП','ПРОД','АЗОТ','Н2','ВЕНТ','ТЕСТ','СБР'][i]],m.bone))
      }
      for(let i=0;i<5;i++)toggle(b,[-.13+i*.065,-.11,.075],.0062,i!==3,true)
      b.box([.0,-.176,.0765],[.33,.018,.004],m.gun,'polymer')
      b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*.184,t*.194,.075,.0055)})
    })
    for(const s of sides)b.at([u+s*.215,-.06,z+.05],()=>{b.rod([0,-.14,.04],[0,.14,.04],.008,m.aluminum,'metal',12);for(const t of sides)b.rod([0,t*.14,-.05],[0,t*.14,.044],.008,m.aluminum,'metal',12)})
    // Nitrogen bottle strapped below, hoses joining the bay.
    b.at([u+.02,-.62,z+.082],()=>{
      b.at([0,0,0],()=>turned(b,[0,0,0],[[.03,-.17],[.055,-.16],[.066,-.13],[.066,.12],[.055,.15],[.025,.165],[.018,.18],[0,.18],[0,-.17]],0x32363a,'paint',30),[0,Math.PI/2,0])
      b.at([0,0,0],()=>annulus(b,[0,0,.012],.0668,.06,.024,0xc7b14a,'paint',30),[0,Math.PI/2,0])
      sheet(b,1,6,(u,v)=>{const a=(v-.5)*.62;return [-.062+.08*u,.0668*Math.sin(a),.0668*Math.cos(a)]},0xffffff,'print',stencil(['*АЗОТ'],.08,.04,'#c9ccc8'))
      b.rod([.18,0,0],[.215,0,0],.012,0xb39a58,'metal',12)
      knurl(b,[.198,0,.02],.016,.016,18,0x7b2f26)
      for(const x of [-.105,.085]){
        b.cable([[x,-.072,-.08],[x,-.071,.0],[x,-.045,.056],[x,0,.071],[x,.045,.056],[x,.071,.0],[x,.072,-.08]],.007,0x6b6e54,'soft',18,6)
        b.box([x,.012,.074],[.032,.03,.01],m.nickel,'metal')
      }
    })
    line(b,[[u+.23,-.62,z+.082],[u+.255,-.6,z+.08],[u+.252,-.5,z+.05],[u+.2,-.4,z+.03],[u+.06,-.38,z+.03],[u-.1,-.36,z+.05],[x+.19,-.3,cz-.07]],.0055,{jacket:'braid'})
    patch(b,[u-.15,-.325,z],[u+.12,-.325,z],[[u-.14,-.35,z+.07],[u-.02,-.43,z+.09],[u+.11,-.37,z+.07]],.0085,{jacket:'loom',tags:[[.5,'serial']],index:3})
    screen(b,[u,-.93,z],.4,.18,5)
    // Laptop on a hinged shelf with the recorder that logs the unit.
    laptop(b,[.143,.74,.235],[.303,.02,.083],3,1.146)
    lead(b,[.143,.74,.235],[.303,.02,.083],1.146,[[-.19,.47,.14]],[-.13,.475,z])
    b.box([.14,.5,z+.05],[.2,.05,.1],sm.brown,'anodized',.006)
    b.rod([.14,.5,z+.09],[.143,.6,.2],.013,m.iron,'metal',12)
    switchboard(b,[-.36,.86,z],.2,.24,'ППС-23',4,3,1)
    fuses(b,[-.36,.65,z],'БПП-31',14)
    plate(b,-.36,1.035,z,330)
    plate(b,.42,1.035,z,331)
    fuses(b,[.45,.5,z],'БПП-32',10,.13,.09)
    for(const s of sides)for(const y of [.47,1.06])pull(b,s*(w*.5-.04),y,z,0,.95)
    for(const s of sides)pull(b,s*(w*.5-.04),-1.06,z,0,.95)
    line(b,[[-.36,.6,z+.01],[-.36,.55,z+.05],[-.28,.5,z+.05],[-.16,.55,z+.04],[-.05,.6,z+.06],[.02,.62,.2]],.0045,{jacket:'insulation',color:0xe2dfd3})
    extrusion(b,[w*.5-.034,.76,.142],.62,true,.05)
    tapes(b,z,[[-.18,.95,.05,.04],[-.2,.72,.03,.05],[.36,.95,.04,.04]])
  })
}

// Carbon dioxide scrubber. Two regenerable beds and the drying unit
// stand between valve manifolds; the operator sees flows on the right.
export function vozdukh(b:Build,w:number,h:number){
  b.fitting('Carbon dioxide removal',[0,0,0],w,h,()=>{
    backing(b,w,h,[.34])
    const z=.07
    b.box([-.12,-.33,z+.004],[.8,1.2,.012],0x4c5145,'paint',.003)
    bezel(b,[-.12,-.33,z+.06],.83,1.23,.03,.024,.06,0x8a917a,'anodized',4)
    b.detail(()=>{for(let i=-6;i<=6;i++)for(const s of sides)screw(b,-.12+s*.403,-.33+i*.09,z+.06,.004)})
    for(const [i,x] of [-.37,-.13,.11].entries()){
      const r=i===2?.078:.094,y=-.3,L=i===2?.5:.58
      upright(b,[x,y,.175],()=>{
        turned(b,[0,0,0],[[r*.4,-L/2-.03],[r*.85,-L/2-.024],[r*.99,-L/2],[r,-L/2+.012],[r,L/2-.012],[r*.99,L/2],[r*.85,L/2+.024],[r*.4,L/2+.03],[0,L/2+.03],[0,-L/2-.03]],i===2?steel:0xd3d0c3,i===2?'metal':'soft',36)
        for(const t of [-.36,-.12,.12,.36]){turned(b,[0,0,t*L],[[r,-.009],[r+.004,-.007],[r+.004,.007],[r,.009]],i===2?0x7f807a:0xb0ada0,i===2?'metal':'soft',28);b.box([.012,-r-.006,t*L],[.034,.012,.02],m.nickel,'metal')}
      })
      upright(b,[x,y,.175],()=>wrapLabel(b,[0,0,0],r+.0012,.044,-Math.PI/2-.52,-Math.PI/2+.52,stencil([['*АДСОРБЕР 1','СО2  вакуум'],['*АДСОРБЕР 2','СО2  вакуум'],['*ОСУШИТЕЛЬ','влага']][i],.09,.044),7))
      // Motor valves above and below each bed.
      for(const s of sides){
        const vy=y+s*(L/2+.075)
        b.rod([x,y+s*(L/2+.02),.175],[x,vy,.175],.021,m.nickel,'metal',16)
        b.box([x,vy,.165],[.092,.072,.09],0x6d7563,'anodized',.008)
        b.disc([x,vy,.218],.0285,.018,m.aluminum,'machined',24)
        b.disc([x,vy,.232],.02,.018,0x2c2e30,'polymer',20)
        b.detail(()=>{
          b.box([x,vy,.2415],[.031,.006,.004],i===0&&s>0?0xd8b33c:m.ceramic,'polymer')
          for(const q of sides)for(const t of sides)screw(b,x+q*.037,vy+t*.027,.21,.0038)
          inscription(b,[x-.0,vy-s*.047,.2105],.03,.011,['КВ'+(i*2+(s>0?1:2))],0x6d7563)
        })
      }
    }
    for(const s of sides){
      const y=-.3+s*.424
      b.rod([-.49,y,.13],[.24,y,.13],.019,0xa3a59c,'metal',20)
      for(const x of [-.25,-.01,.21])b.rod([x-.012,y,.13],[x+.012,y,.13],.024,m.nickel,'metal',8)
    }
    duct(b,[[.21,-.72,.15],[.3,-.73,.17],[.38,-.82,.16],[.44,-.95,.13],[.45,-1.09,.09]],.042,0x4a4e50,.018)
    caption(b,[-.12,-.86,z+.03],.3,.034,'ОЧИСТКА ВОЗДУХА  «ВОЗДУХ»','dark')
    // Operator's column
    const u=.432
    b.at([u,-.2,z],()=>{
      cover(b,[0,0,.07],.225,.86,.07,sm.enamel,'paint',.012)
      b.detail(()=>inscription(b,[0,.4,.0705],.1,.016,['*ВОЗДУХ-М'],sm.enamel))
      // Tapered flow tubes with floats.
      b.box([-.0,.27,.072],[.18,.19,.006],0x33383a,'anodized')
      for(let i=0;i<3;i++){
        const x=(i-1)*.056
        b.rod([x,.19,.084],[x,.35,.084],.0085,0xcfdde0,'instrumentGlass',14)
        b.rod([x,.186,.084],[x,.197,.084],.0115,m.nickel,'metal',12)
        b.rod([x,.343,.084],[x,.354,.084],.0115,m.nickel,'metal',12)
        const f=[.262,.308,.232][i];b.rod([x,f,.084],[x,f+.012,.084],.0066,i===2?0xc0402c:0x2e72a6,'polymer',12)
        b.detail(()=>{for(let j=0;j<9;j++)b.box([x+.018,.205+j*.016,.0755],[j%4===0?.012:.007,.0013,.001],m.ceramic,'paint');inscription(b,[x,.168,.0755],.045,.01,[['ВХОД','СО2','ВАКУУМ'][i]],0xa9adad)})
      }
      gauge(b,[-.05,.1,.07],.036,.15,100)
      gauge(b,[.05,.1,.07],.036,.55,100)
      for(let j=0;j<3;j++)for(let i=0;i<3;i++){
        const x=(i-1)*.06,y=.022-j*.042
        b.box([x,y,.0735],[.046,.029,.01],j===2?0x8ba06a:m.bone,'polymer')
        b.detail(()=>{inscription(b,[x,y,.0788],.037,.012,[['АВТ','РУЧН','СТОП','ЦИКЛ 10','ЦИКЛ 20','ЦИКЛ 30','АДС 1','АДС 2','ДЕСОРБ'][i+j*3]],j===2?0x9fb37c:m.bone)})
      }
      for(let i=0;i<4;i++)indicator(b,[-.075+i*.05,-.105,.0704],.0044,[0x59bd66,0x59bd66,0xe0a636,0xd5452f][i],i<2)
      selector(b,[-.045,-.165,.07],.024,.55)
      selector(b,[.05,-.165,.07],.024,-.3)
      fuses(b,[0,-.255,.07],'БПП-27',10,.17,.08)
      port(b,[-.05,-.345,.07],.0175,'signal')
      b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*.1,t*.415,.07,.005)})
    })
    patch(b,[u+.05,-.545,z+.07],[u-.24,-.66,z+.06],[[u+.05,-.6,z+.17],[u-.03,-.69,z+.19],[u-.17,-.74,z+.16]],.009,{jacket:'braid',color:0xd8d4c5,tags:[[.45,'serial']],index:12})
    plate(b,u,-.68,z,429,false)
    // Upper half: local lighting control and the crew's schedule laptop.
    b.box([-.182,.699,.16],[.57,.24,.18],0x7b7d72,'anodized',.01)
    b.box([-.182,.699,.265],[.594,.266,.069],0x888a84,'metal',.011)
    localControl(b,[-.182,.697,.306],.578,.251)
    arm(b,[[.356,.236,.128],[.389,.401,.397],[.195,.481,.425]])
    laptop(b,[.168,.509,.486],[.231,-.127,.087],2,.899)
    lead(b,[.168,.509,.486],[.231,-.127,.087],.899,[[-.07,.3,.26],[.0,.39,.16]],[.03,.44,z])
    switchboard(b,[.36,.86,z],.3,.24,'ППС-24',6,3,1)
    fuses(b,[-.4,.45,z],'БПП-29',14)
    screen(b,[-.17,.97,z],.5,.19,9)
    plate(b,.4,1.04,z,228,false)
    plate(b,-.2,.45,z,229,false)
    for(const s of sides)for(const y of [.4,1.07])pull(b,s*(w*.5-.036),y,z,0,.95)
    b.at([.46,.55,z],()=>page(b,[0,0,.001],.12,.157,-.03,schedule(),.016,2))
    clip(b,[.46,.638,z],0,0x242628,0x4b93b5)
    tapes(b,z,[[.29,.67,.05,.03],[-.49,.7,.028,.05],[-.02,.42,.05,.035]])
  })
}

function schedule(){
  return paper('Zvezda crew schedule',300,392,g=>{
    g.fillStyle='#f5f3ea';g.fillRect(0,0,300,392);g.fillStyle='#222a30'
    g.font='bold 18px Helvetica';g.fillText('ФОРМА 24     КЭ • БИ-1 • БИ-2',14,26,272)
    g.fillRect(14,34,272,2)
    const rows=[['06:00','Подъём, осмотр станции'],['06:40','Завтрак'],['07:15','ДПК с ЦУП-М'],['07:40','СОЖ: замена ЕДВ'],['09:10','ФИЗО: БД-2'],['10:45','«Матрёшка»: считывание'],['12:00','Обед'],['13:15','Чистка сеток ПФ'],['14:30','Съёмка Земли'],['16:00','ФИЗО: ВБ-3М'],['18:05','ДПК, план на завтра'],['19:00','Ужин'],['21:30','Отбой']]
    for(const [i,[t,s]] of rows.entries()){
      if([1,6,11].includes(i)){g.fillStyle='#e3cf73';g.fillRect(12,43+i*26,276,24)}
      g.fillStyle='#222a30';g.font='bold 16px Helvetica';g.fillText(t,16,61+i*26);g.font='16px Helvetica';g.fillText(s,72,61+i*26,212)
      g.fillStyle='#b8bbb5';g.fillRect(14,68+i*26,272,1)
    }
  })
}

// Water regeneration beside the galley: ion-exchange column, two
// catalyst cans, a pump unit and the bucket being filled.
export function regeneration(b:Build,w:number,h:number){
  b.fitting('Water regeneration',[0,0,0],w,h,()=>{
    backing(b,w,h,[-.36,.5])
    const z=.07
    b.box([-.1,.05,z+.004],[.86,.76,.012],0x6d7156,'paint',.003)
    bezel(b,[-.1,.05,z+.045],.89,.79,.025,.022,.045,sm.shelf,'anodized',4)
    // Column in bare metal, banded and stamped.
    upright(b,[-.36,.05,.2],()=>{
      const r=.112,L=.6
      turned(b,[0,0,0],[[r*.6,-L/2-.02],[r*.95,-L/2-.012],[r*1.06,-L/2],[r*1.06,-L/2+.028],[r,-L/2+.032],[r,-.1],[r*1.03,-.094],[r*1.03,-.066],[r,-.06],[r,.09],[r*1.03,.096],[r*1.03,.124],[r,.13],[r,L/2-.032],[r*1.06,L/2-.028],[r*1.06,L/2],[r*.95,L/2+.012],[r*.6,L/2+.02],[0,L/2+.02],[0,-L/2-.02]],0xa7a8a3,'metal',42)
      b.detail(()=>{for(const s of sides)for(let i=0;i<20;i++){const a=TAU*i/20;b.rod([r*1.02*Math.cos(a),r*1.02*Math.sin(a),s*(L/2+.001)-.006],[r*1.02*Math.cos(a),r*1.02*Math.sin(a),s*(L/2+.001)+.008],.0042,m.silver,'metal',6)}})
    })
    upright(b,[-.36,.05,.2],()=>wrapLabel(b,[0,0,.015],.1128,.085,-Math.PI/2-.55,-Math.PI/2+.55,stencil(['*БКО','КОЛОНКА ОЧИСТКИ','№ 0417'],.12,.085,'#c3c4be'),8))
    for(const y of [.25,-.15])b.box([-.36,y,.12],[.27,.036,.09],sm.olive,'anodized',.004)
    for(const [i,x] of [-.135,.035].entries()){
      upright(b,[x,.09,.165],()=>{
        const r=.068,L=.36
        turned(b,[0,0,0],[[r*.5,-L/2-.022],[r*.9,-L/2-.012],[r,-L/2+.006],[r,L/2-.04],[r*1.08,L/2-.036],[r*1.08,L/2-.012],[r*.96,L/2-.008],[r*.6,L/2+.016],[0,L/2+.016],[0,-L/2-.022]],i?0x5b7288:0x8d9490,'paint',34)
        knurl(b,[0,0,L/2-.024],r*1.1,.02,24,0x3b4044)
        annulus(b,[0,0,-.03],r+.004,r-.002,.02,m.nickel,'metal',34)
      })
      upright(b,[x,.09,.165],()=>wrapLabel(b,[0,0,.035],.0687,.052,-Math.PI/2-.52,-Math.PI/2+.52,stencil([['*ФГС-2','фильтр газо-','жидкостный'],['*БКВ','конденсат','15.11']][i],.07,.052),7))
      port(b,[x,.29,.12],.0125,'supply',i?1:-1)
    }
    // Pump unit with sight glass and pressure dial.
    b.at([.225,.13,z],()=>{
      cover(b,[0,0,.085],.155,.38,.085,0xa8b4b2,'paint',.01)
      gauge(b,[0,.115,.085],.044,.48,100)
      b.rod([-.05,-.045,.092],[.05,-.045,.092],.0125,0xb9d2d6,'instrumentGlass',16)
      for(const s of sides)b.rod([s*.05,-.045,.092],[s*.066,-.045,.092],.0155,m.nickel,'metal',8)
      b.rod([-.02,-.045,.092],[-.006,-.045,.092],.0085,0xd45a2a,'polymer',10)
      for(const s of sides)toggle(b,[s*.035,-.105,.085],.0058,s>0,true)
      b.detail(()=>{inscription(b,[0,.045,.0855],.12,.012,['ДАВЛЕНИЕ'],0xa8b4b2);inscription(b,[0,-.155,.0855],.13,.016,['*НАСОС  МНР-НС'],0xa8b4b2);for(const s of sides)for(const t of sides)screw(b,s*.066,t*.178,.085,.0045)})
    })
    plumbing(b,[[-.36,.39,.2],[-.36,.415,.2],[-.135,.415,.2],[-.135,.29,.2]],.0078,m.aluminum)
    plumbing(b,[[-.36,-.28,.2],[-.36,-.31,.2],[.035,-.31,.2],[.035,-.12,.2]],.0078,m.aluminum)
    line(b,[[-.135,-.115,.165],[-.13,-.17,.18],[-.05,-.215,.2],[.03,-.21,.2],[.12,-.15,.18],[.2,-.07,z+.05]],.0095,{jacket:'braid',tags:[[.5,'К2']]})
    line(b,[[.1,.29,.12],[.2,.345,.15],[.32,.37,.17],[.4,.37,.17],[.455,.33,.15],[.46,.31,z+.042]],.0105,{jacket:'braid',tags:[[.55,'ВОДА']]})
    port(b,[.46,.31,z],.0148,'hose')
    line(b,[[.27,-.06,z+.06],[.3,-.13,z+.12],[.24,-.27,.22],[.14,-.37,.26],[.0,-.42,.265],[-.08,-.44,.255],[-.11,-.475,.24],[-.11,-.53,.23]],.0085,{jacket:'metal',color:0xd8d2bd})
    caption(b,[.21,-.255,z+.02],.17,.03,'СРВ-К2М','dark')
    // Bucket with its lid down, held in the bracket by a chain clamp.
    bucket(b,[-.14,-.745,.175],2)
    b.box([-.14,-1.0,z+.05],[.36,.05,.1],sm.olive,'anodized',.006)
    belt(b,-.65,[[-.318,z+.004],[-.303,.14],[-.292,.2],[-.265,.257],[-.215,.303],[-.14,.3225],[-.065,.303],[-.015,.257],[.012,.2],[.023,.14],[.038,z+.004]],.03,0x8a7a4b,false,.5)
    b.at([.33,-.66,z],()=>{
      switchboard(b,[0,0,0],.28,.2,'ПИТАНИЕ СРВ',5,2,21)
      fuses(b,[0,-.2,0],'БПП-38',14)
      port(b,[-.09,-.305,0],.0165,'signal')
      port(b,[.0,-.305,0],.0165,'power',-1)
      port(b,[.09,-.305,0],.0165,'blank')
    })
    // Cloth above: outlets, a fan and the crew's own notices.
    for(const x of [-.41,-.29]){b.at([x,.9,z],()=>{cover(b,[0,0,.012],.1,.13,.012,sm.blue,'paint',.008);port(b,[0,-.015,.012],.021,'power',1);b.detail(()=>{inscription(b,[0,.047,.0124],.07,.013,['=27 В'],sm.blue);for(const s of sides)for(const t of sides)screw(b,s*.042,t*.057,.012,.0034)})})}
    patch(b,[-.41,.69,z],[-.29,.69,z],[[-.41,.65,z+.08],[-.35,.59,z+.1],[-.29,.65,z+.08]],.0085,{jacket:'braid',color:0xddd8c8})
    fan(b,[-.08,.83,z])
    page(b,[.14,.83,z+.001],.17,.22,.03,watch(),.022,1)
    clip(b,[.1,.948,z],.1);clip(b,[.18,.95,z],-.05,0x242628,0x4b93b5)
    page(b,[.36,.92,z+.001],.13,.09,-.07,picture(0),.006,2)
    b.box([.36,.972,z+.004],[.04,.018,.001],0xd8d2ba,'soft')
    b.at([.4,.71,z],()=>{slab(b,[0,0,.016],.15,.1,.012,.016,0x2a2d30,'polymer',4);b.box([0,.012,.0168],[.12,.05,.0014],0x6f7f5c,'polymer');b.detail(()=>{inscription(b,[-.0,.012,.0178],.1,.026,['21.8°   46 %'],0x9aab7f);inscription(b,[0,-.033,.0164],.09,.01,['ТЕРМОМЕТР'],0x8b9196)})})
    plate(b,-.35,1.04,z,430);plate(b,.45,.555,z,433)
    for(const s of sides)for(const y of [.55,1.06,-.42,-1.06])pull(b,s*(w*.5-.036),y,z,0,.95)
    tapes(b,z,[[-.2,.6,.05,.03],[.27,.6,.04,.04],[-.46,-.55,.03,.05]])
  })
}

function watch(){
  return paper('Zvezda duty sheet',420,540,g=>{
    g.fillStyle='#f4f2e8';g.fillRect(0,0,420,540);g.fillStyle='#22292f'
    g.font='bold 25px Helvetica';g.fillText('ЗАМЕНА  ЕДВ-У',24,40);g.font='17px Helvetica';g.fillText('СМ, панель 430.  Инструкция 6-14',24,66)
    g.fillRect(24,76,372,2)
    const steps=['1. Закрыть кран К2 (риска ⟂)','2. Нажать СТОП на пульте СРВ','3. Снять разъём, протереть салфеткой','4. Освободить ремень, вынуть ведро','5. Надеть крышку, записать номер','6. Поставить пустое ведро','7. Подсоединить разъём до щелчка','8. Открыть К2, нажать ПУСК','9. Проверить уровень через 10 мин']
    for(const [i,t] of steps.entries())g.fillText(t,24,106+i*27,374)
    g.font='bold 17px Helvetica';g.fillText('Дата        Номер ЕДВ      Объём     Кто',24,372)
    g.lineWidth=1.3;g.strokeStyle='#22292f'
    for(let i=0;i<7;i++){g.beginPath();g.moveTo(22,380+i*24);g.lineTo(398,380+i*24);g.stroke()}
    for(const x of [22,110,238,320,398]){g.beginPath();g.moveTo(x,380);g.lineTo(x,524);g.stroke()}
    g.fillStyle='#2b4c94';g.font='italic 18px Georgia'
    const log=[['12.12','1184','21 л','О.К.'],['15.12','1190','22 л','А.З.'],['18.12','1176','20 л','О.К.'],['22.12','1192','22 л','А.З.']]
    for(const [i,row] of log.entries())for(const [j,t] of row.entries())g.fillText(t,[32,130,250,330][j],398+i*24)
  })
}

export function fan(b:Build,p:XYZ,r=.075){
  b.at(p,()=>{
    slab(b,[0,0,.022],r*2.3,r*2.3,.02,.022,0x8f9690,'paint',4)
    turned(b,[0,0,.022],[[r+.006,0],[r+.004,.006],[r,.006],[r-.004,0],[r-.004,-.016],[r+.006,-.016]],m.gun,'metal',36)
    b.disc([0,0,.008],r-.003,.002,0x141618,'rubber',36)
    for(let i=0;i<7;i++)b.at([0,0,.014],()=>b.at([r*.55,0,0],()=>b.box([0,0,0],[r*.76,r*.4,.0022],0x4d5458,'polymer'),[.5,0,0]),[0,0,TAU*i/7])
    b.disc([0,0,.016],r*.24,.014,0x2b2e30,'polymer',20)
    for(const k of [.3,.5,.7,.9])b.hoop([0,0,.0275],r*k,.0013,m.silver,'metal',30)
    for(let i=0;i<3;i++){const a=TAU*i/6;b.rod([-r*Math.cos(a),-r*Math.sin(a),.0285],[r*Math.cos(a),r*Math.sin(a),.0285],.0014,m.silver,'metal',5)}
    b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,s*r*.98,t*r*.98,.022,.0042)})
  })
}

// Twenty-two litre bucket. The lid is bolted down on a rubber skirt and
// carries the hose fitting and a folding handle. Local Y is the axis.
export function bucket(b:Build,p:XYZ,n:number,body:Paint=0xb9bdb8){
  upright(b,p,()=>{
    const r=.142,L=.38
    turned(b,[0,0,0],[[r*.9,-L/2],[r*.97,-L/2+.004],[r*.985,-L/2+.02],[r*.985,-.1],[r,-.094],[r,-.078],[r*.985,-.072],[r*.99,.05],[r*1.005,.056],[r*1.005,.072],[r*.99,.078],[r,L/2-.05],[r*1.09,L/2-.046],[r*1.09,L/2-.026],[r*1.02,L/2-.022]],body,'metal',40)
    turned(b,[0,0,0],[[r*1.1,L/2-.024],[r*1.12,L/2-.018],[r*1.12,L/2-.004],[r*1.08,L/2+.003],[r*.86,L/2+.006],[r*.82,L/2-.004],[r*.4,L/2-.006],[r*.36,L/2+.012],[0,L/2+.012],[0,L/2-.024]],0xe4e2d8,'polymer',40)
    for(let i=0;i<8;i++){
      const a=TAU*(i+.5)/8,x=r*.98*Math.cos(a),y=r*.98*Math.sin(a)
      b.disc([x,y,L/2+.009],.011,.014,0x2a2c2e,'polymer',8)
      b.detail(()=>b.disc([x,y,L/2+.0168],.005,.003,m.silver,'metal',6))
    }
    b.cable([[-r*.7,0,L/2+.004],[-r*.68,0,L/2+.034],[-r*.4,0,L/2+.05],[r*.4,0,L/2+.05],[r*.68,0,L/2+.034],[r*.7,0,L/2+.004]],.0065,m.nickel,'metal',20,9)
    b.at([.03,-.055,L/2],()=>port(b,[0,0,.004],.014,'supply'))
  })
  upright(b,p,()=>wrapLabel(b,[0,0,-.058],.1415,.075,-Math.PI/2-.52,-Math.PI/2+.52,paper('Zvezda bucket '+n,280,150,g=>{
    g.fillStyle='#eceae0';g.fillRect(0,0,280,150);g.fillStyle='#1f5f9b';g.fillRect(0,0,280,34)
    g.fillStyle='#f3f1e8';g.font='bold 24px Helvetica';g.textAlign='center';g.fillText('ЕДВ   №  '+(1180+n*4),140,26)
    g.fillStyle='#22282c';g.font='bold 29px Helvetica';g.fillText(['ПИТЬЕВАЯ ВОДА','ТЕХНИЧЕСКАЯ'][n%2],140,72,262)
    g.font='19px Helvetica';g.fillText('объём 22 л    годен 06.27',140,100,262)
    for(let i=0,q=44;q<236;i++){const s=1+(n*3+i*7)%4;g.fillRect(q,112,s,28);q+=s+2+(i*5)%3}
  }),9))
}

// Pocketed roll for the medical kit, hung over the folded cabin door.
function pockets(b:Build){
  const navy=0x26334c,w=.43,h=.44
  b.box([0,0,.007],[w,h,.012],navy,'soft',.005)
  for(const s of sides)b.box([s*.13,h/2+.03,.006],[.05,.08,.007],0x1d2739,'soft')
  b.box([0,h*.5-.032,.0145],[w*.94,.034,.005],0x1c2537,'soft')
  const names=[['ЭКГ','Электроды'],['ЭЭГ','Электроды'],['БИНТ','стерильный'],['ПАКЕТ','для отходов'],['ПИНЦЕТ','и ножницы'],['САЛФЕТКИ','10 шт.'],['САЛФЕТКИ','спиртовые'],['ПЛАСТЫРЬ','3 размера']]
  for(const [i,[a,c]] of names.entries()){
    const row=i<3?0:i<5?1:2,cols=[3,2,3][row],k=i-[0,3,5][row],pw=[.118,.18,.118][row]
    const x=(k-(cols-1)/2)*[.138,.205,.138][row],y=.1-row*.128
    b.at([x,y,.013],()=>{
      b.box([0,-.008,.011],[pw,.094,.022],0x2b3a55,'soft',.007)
      b.box([0,.031,.0235],[pw+.004,.034,.005],0x202b41,'soft')
      b.box([0,-.02,.0225],[pw*.62,.034,.0016],0xf0eee5,'polymer')
      b.detail(()=>{
        inscription(b,[0,-.02,.0236],pw*.59,.031,['*'+a,c],0xf0eee5)
        for(const s of sides)b.rod([s*pw*.44,-.05,.0222],[s*pw*.44,.012,.0222],.0007,0x7484a0,'soft',4)
      })
    })
  }
  b.detail(()=>{for(const s of sides)b.rod([s*(w/2-.006),-h/2,.0135],[s*(w/2-.006),h/2,.0135],.0009,0x7484a0,'soft',5)})
}

// Aluminium warmer case for flat food packs.
function warmerCase(b:Build,p:XYZ){
  b.at(p,()=>{
    const w=.38,h=.285
    for(const [z,k] of [[.034,0],[.1,.006]])b.box([0,0,z],[w-k,h-k,.062],0xa7aaa6,'metal',.018)
    b.box([0,0,.067],[w+.004,h+.004,.007],0x6f7270,'metal',.003)
    for(const y of [-.085,-.045,.05,.09])b.box([0,y,.132],[w-.05,.011,.004],0xb3b6b2,'metal')
    // Handle and draw latches on the upper edge.
    b.cable([[-.065,h/2,.05],[-.062,h/2+.03,.052],[-.04,h/2+.04,.053],[.04,h/2+.04,.053],[.062,h/2+.03,.052],[.065,h/2,.05]],.0085,0x26282a,'grip',18,10)
    for(const s of sides){
      b.box([s*.13,h/2+.004,.066],[.036,.009,.05],m.nickel,'metal')
      b.box([s*.13,h/2+.01,.074],[.026,.006,.03],m.silver,'metal')
    }
    b.box([0,.0035,.1332],[.2,.034,.0015],0xf0efe6,'polymer')
    inscription(b,[0,.0035,.1343],.196,.03,['*ПОДОГРЕВАТЕЛЬ ПИЩИ'],0xf0efe6)
    b.box([-.07,-.066,.1345],[.06,.044,.002],0xa93527,'polymer')
    b.detail(()=>{inscription(b,[-.07,-.066,.1359],.056,.04,['*ГОРЯЧО','65 °C'],0xd97a67);stock(b,[.05,-.067,.1346],.06,14)
      for(const s of sides)for(const t of sides)b.disc([s*(w/2-.024),t*(h/2-.024),.131],.0055,.004,m.silver,'metal',10)})
    b.disc([.105,.09,.135],.014,.008,0x2a2c2e,'rubber',18)
    line(b,[[.105,.09,.14],[.12,.092,.165],[.19,.07,.16],[.215,-.02,.08],[.212,-.1,.02]],.0052,{jacket:'insulation',color:0xe4e1d6})
  })
}

function mirror(b:Build,p:XYZ,w:number,h:number){
  b.at(p,()=>{
    slab(b,[0,0,.008],w,h,.012,.008,0x8f918c,'metal',4)
    slab(b,[0,0,.0088],w-.016,h-.016,.008,.001,0xd9dedd,'metal',4,.0003)
    b.detail(()=>{for(const s of sides)for(const t of sides){b.box([s*(w/2-.02),t*(h/2-.004),.0095],[.022,.013,.0036],m.gun,'polymer')}})
  })
}

// Port wall opposite the table. The cabin door is latched back over it,
// so everything here hangs from the door or from the rail beside it.
export function medical(b:Build,w:number,h:number,side:number){
  b.fitting('Medical and power',[0,0,0],w,h,()=>{
    backing(b,w,h,[-.2,.55],.066)
    const z=.066
    foldedDoor(b,-.297,side,()=>{
      b.at([.0,.33,0],()=>pockets(b))
      mirror(b,[-.09,-.17,0],.21,.28)
      page(b,[.145,-.13,.001],.105,.14,.05,safety(),.012,4)
      clip(b,[.145,-.05,0],0)
      b.box([.12,-.31,.004],[.14,.05,.004],0x23272c,'soft')
      b.detail(()=>caption(b,[.12,-.31,.0062],.11,.022,'МЕДИЦИНА','dark'))
      for(const x of [-.13,-.01])belt(b,x,[[-.492,.003],[-.482,.03],[-.468,.051],[-.45,.0605],[-.432,.051],[-.418,.03],[-.408,.003]],.02,0xb69f82,true)
      towelRoll(b,[-.07,-.45,.03])
      caption(b,[-.03,.655,0],.17,.042,'КАЮТА  2','dark')
    })
    // Free strip on the right of the leaf.
    const x=.31
    cover(b,[x,.85,z+.03],.44,.5,.036,sm.enamel,'paint',.014)
    switchboard(b,[x-.09,.95,z+.03],.2,.2,'ШРП-7',4,2,31)
    for(let i=0;i<4;i++){port(b,[x-.15+i*.1,.77,z+.03],.0178,i===2?'blank':'plug',i%2?1:-1);b.detail(()=>caption(b,[x-.15+i*.1,.808,z+.03],.045,.012,'Ш'+(i+1),'foil'))}
    line(b,[[x-.15,.77,z+.078],[x-.155,.75,z+.11],[x-.12,.64,z+.13],[x-.03,.5,z+.12],[x+.1,.4,z+.09],[x+.165,.2,z+.06]],.0082,{jacket:'braid',color:0xe0dccd,tags:[[.3,'Ш1']],ties:[.55,.8]})
    line(b,[[x-.05,.77,z+.078],[x-.05,.745,z+.115],[x+.0,.62,z+.14],[x+.09,.5,z+.13],[x+.15,.38,z+.1],[x+.178,.2,z+.075]],.0082,{jacket:'braid',color:0xe0dccd,ties:[.6]})
    line(b,[[x+.15,.77,z+.078],[x+.155,.74,z+.11],[x+.19,.62,z+.12],[x+.195,.45,z+.09],[x+.19,.2,z+.06]],.0082,{jacket:'braid',color:0x36393b,tags:[[.4,'Ш4']]})
    for(const s of sides)for(const y of [.64,1.06])pull(b,x+s*.19,y,z+.03,0,.95)
    plate(b,x+.12,1.035,z+.03,232,false)
    fuses(b,[x+.13,.93,z+.03],'БПП-34',8,.12,.085)
    extrusion(b,[w*.5-.045,-.28,.142],1.5,true,.05)
    arm(b,[[w*.5-.045,-.09,.158],[.36,.05,.25],[.12,-.03,.262]])
    laptop(b,[.064,.064,.339],[.036,-.061,-.052],1,1.135)
    lead(b,[.064,.064,.339],[.036,-.061,-.052],1.135,[[-.13,-.3,.21],[.02,-.33,.2],[.075,-.3,.15]],[.085,-.265,z])
    warmerCase(b,[.3,-.5,z+.01])
    for(const s of sides)belt(b,.3+s*.15,[[-.71,z+.03],[-.672,z+.06],[-.654,z+.125],[-.638,z+.146],[-.5,z+.149],[-.362,z+.146],[-.346,z+.125],[-.328,z+.06],[-.29,z+.03]],.026,0xa9682a,true,s>0?.5:.4)
    for(const y of [-.29,-.71])b.box([.3,y,z+.014],[.36,.022,.028],sm.brown,'anodized',.004)
    // Wet wipes and the vacuum hose below.
    b.at([.3,-.86,z],()=>{
      b.box([0,0,.045],[.36,.16,.085],0x4a5b6c,'soft',.024)
      b.box([0,.046,.088],[.35,.06,.012],0x3f4e5d,'soft',.005)
      b.detail(()=>{caption(b,[0,-.02,.0885],.17,.026,'ГИГИЕНА  •  КЭ','light')})
      for(const s of sides)b.box([s*.12,.0,.0905],[.024,.165,.006],0x2d3843,'soft')
    })
    const loop:XYZ[]=[]
    for(let i=0;i<=30;i++){const a=i/30*TAU*2.2+.4;loop.push([.3+.12*Math.cos(a),-1.0+.06*Math.sin(a),z+.02+i*.0016])}
    b.cable(loop,.013,0x5d6468,'rubber',70,10)
    plate(b,.49,-.2+.03,z,231,false)
    tapes(b,z,[[.2,-.24,.05,.03],[.43,-.27,.04,.03]])
  })
}

function towelRoll(b:Build,p:XYZ){
  b.at(p,()=>{
    b.rod([-.1,0,0],[.1,0,0],.028,0xd9c988,'soft',20)
    for(let i=0;i<3;i++)b.rod([-.1005-i*.0002,0,0],[.1005+i*.0002,0,0],.022-i*.007,i%2?0xd9c988:0xb7a86c,'soft',18)
  })
}

function safety(){
  return paper('Zvezda first aid',262,350,g=>{
    g.fillStyle='#f5f3ea';g.fillRect(0,0,262,350);g.fillStyle='#a92b22';g.fillRect(0,0,262,42)
    g.fillStyle='#f7f5ee';g.fillRect(20,16,24,9);g.fillRect(27.5,8.5,9,24);g.font='bold 19px Helvetica';g.fillText('ПЕРВАЯ ПОМОЩЬ',56,28,196)
    g.fillStyle='#22282d'
    const rows=['1. Проверить дыхание','2. Закрепить на столе','3. Вызвать врача: ВЭРА','4. Кислород — укладка 7','5. Массаж сердца 30 : 2','6. АНД — панель 118','','Врач экипажа: БИ-3','Связь: ЦУП, канал 2']
    for(const [i,t] of rows.entries()){g.font=(i>6?'bold ':'')+'17px Helvetica';g.fillText(t,16,74+i*30,232)}
  })
}
