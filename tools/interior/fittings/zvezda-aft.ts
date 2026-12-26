import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {flag} from '../equipment'
import {metal as m,cover} from './mechanical'
import {turned} from './rings'
import {inscription,stock} from './markings'
import {sheet} from './flexible'
import {gauge} from './mechanical'
import {line} from './lines'
import {port} from './ports'
import {backing,bucket,fan,upright} from './zvezda-systems'
import {leaf,picture} from './zvezda-cabin'
import {belt,bezel,caption,clip,extrusion,flush,footbar,fuses,niche,over,page,paper,plate,pull,screen,screw,slab,sm,stencil,strap,switchboard,tapes,wrapLabel} from './zvezda-parts'

const sides=[-1,1]

type Kind='menu'|'bonus'|'crew'|'side'|'empty'
// Two dozen of these arrive on every cargo ship. A coloured card is
// taped over the opening edge under the carrying loop.
function container(b:Build,p:XYZ,kind:Kind,n:number){
  if(kind==='empty')return
  const w=.1,h=.352,body=0x8b979d
  b.at(p,()=>{
    if(kind==='side'){
      b.box([0,0,-.05],[w,h,.1],body,'metal',.004)
      for(let i=-2;i<=2;i++)b.box([i*.018,-.02,.0008],[.0075,h-.1,.003],0x97a3a8,'metal')
      b.detail(()=>caption(b,[0,h/2-.05,.0004],.06,.026,'В'+(360+n*7),'light'))
      return
    }
    const card:Paint=kind==='crew'?0x215a9c:0xb23320
    b.box([0,0,-.052],[w,h,.1],body,'metal',.004)
    b.box([0,0,.0004],[w-.008,h-.01,.0035],card,'polymer')
    b.at([-.034,-.02,.0024],()=>b.decal([0,0,0],.27,.018,tile('Food card '+kind,430,29,g=>{
      g.fillStyle=kind==='crew'?'#215a9c':'#b23320';g.fillRect(0,0,430,29);g.fillStyle='#f4eee2';g.font='bold 19px Helvetica'
      g.fillText({menu:'РАЦИОН ПИТАНИЯ    •    ОСНОВНОЙ НАБОР',bonus:'ДОПОЛНИТЕЛЬНЫЙ НАБОР ПРОДУКТОВ',crew:'ЧАЙ, КОФЕ, СОКИ    •    КОНТЕЙНЕР'}[kind as 'menu'],10,21,410)
    })),[0,0,Math.PI/2])
    b.detail(()=>{
      b.at([.034,.085,.0026],()=>stock(b,[0,0,0],.068,n),[0,0,Math.PI/2])
      b.decal([.0,-h/2+.034,.0026],.026,.03,tile('Food mark '+kind+n%8,52,60,g=>{
        g.fillStyle=kind==='crew'?'#215a9c':'#b23320';g.fillRect(0,0,52,60);g.strokeStyle='#17191d';g.lineWidth=5;g.fillStyle='#17191d'
        g.font='italic bold 52px Georgia';g.textAlign='center';g.fillText(String(1+n%8),26,48)
      }))
      for(const [x,y] of [[-w/2+.006,.05],[w/2-.006,-.06]])b.box([x,y,.003],[.014,.036,.0016],0xeceade,'soft')
    })
    // Loop of grey webbing, its lower end folded back and stitched.
    const slack=.013+.006*Math.sin(n*2.3)
    sheet(b,2,9,(u,v)=>[.004+(u-.5)*.022+.003*Math.sin(v*3+n),-.075+.17*v,.004+slack*Math.sin(Math.PI*v)**.7+.002*Math.sin(v*9+n)],0x8a9096,'canvas')
    b.box([.004,-.078,.0045],[.024,.03,.003],0x7c8288,'soft');b.box([.004,.096,.0045],[.024,.022,.003],0x7c8288,'soft')
  },[0,0,.006*Math.sin(n*5)])
}

// Ration locker left of the hatch, seen with its doors off. The slots
// were emptied unevenly, as they are halfway through an increment.
function larder(b:Build,x:number){
  b.at([x,0,0],()=>{
    const w=.468,H=1.66,front=.27,back=.158
    b.box([0,0,back-.05],[w,2.09,.1],0x6f7466,'metal')
    for(const s of sides)b.box([s*(w/2-.0065),0,(front+back)/2],[.013,2.09,front-back],sm.shelf,'paint')
    b.box([0,0,back+.001],[w-.026,H,.003],0x4a4f49,'paint')
    const stock:Kind[][]=[['empty','side','bonus','bonus'],['menu','menu','menu','menu'],['crew','empty','side','menu'],['menu','menu','empty','crew']]
    const pitch=(w-.026)/4
    for(let j=0;j<=4;j++){
      const y=H/2-j*H/4
      b.box([0,y,(front+back)/2+.002],[w-.02,.014,front-back],sm.shelf,'anodized')
      b.detail(()=>{for(let i=0;i<8;i++)flush(b,(i-3.5)*.052,y,front+.002,.0026,m.gun)})
      if(j===4)continue
      for(let i=0;i<4;i++){
        const u=(i-1.5)*pitch
        if(i)b.box([u-pitch/2,y-H/8,(front+back)/2-.004],[.003,H/4-.014,front-back-.012],0xb4b7a8,'metal')
        container(b,[u,y-H/8-.004,front-.012],stock[j][i],i+j*4)
        if(stock[j][i]==='empty')b.box([u,y-.022,back+.04],[.02,.012,.05],m.nickel,'metal',.003)
      }
    }
    for(const s of sides){
      b.box([0,s*.94,front-.045],[w,.205,.09],sm.cloth,'soft',.006)
      screen(b,[0,s*.938,front],w-.02,.18,3+s)
    }
    b.detail(()=>{for(const s of sides)for(let i=-5;i<=5;i++)screw(b,s*(w/2-.0065),i*.16,front,.0036)})
  })
}

// Narrow door to the toilet compartment, with its lamp-lit sign.
function toiletDoor(b:Build,x:number){
  b.at([x,0,0],()=>{
    const w=.468,front=.232,dw=.41,dh=1.64
    b.box([0,0,front/2],[w,2.09,front],sm.cloth,'soft',.008)
    bezel(b,[0,0,front+.016],dw+.05,dh+.05,.11,.032,.022,0x2b2927,'anodized',8)
    leaf(b,[0,0,front+.054],dw,dh,1,false,true)
    for(const s of sides)screen(b,[0,s*.94,front],w-.03,.17,11+s)
    const z=front+.0605
    caption(b,[-.02,.63,z],.12,.05,'АСУ','dark')
    b.detail(()=>{
      // Sliding occupancy tab
      cover(b,[-.02,.565,z+.004],.13,.032,.004,0x9fa39e,'metal',.003)
      b.box([-.043,.565,z+.0055],[.062,.019,.003],0x3f7a4c,'polymer')
      inscription(b,[-.043,.565,z+.0073],.058,.0135,['СВОБОДНО'],0x86b48c)
      b.box([.033,.565,z+.008],[.009,.022,.008],m.nickel,'metal')
    })
    page(b,[.02,.26,z+.001],.17,.22,.09,paper('Zvezda hygiene card',330,426,g=>{
      g.fillStyle='#f3f1e7';g.fillRect(0,0,330,426);g.fillStyle='#1f4f7a';g.fillRect(0,0,330,46);g.fillStyle='#f3f1e7';g.font='bold 22px Helvetica';g.fillText('АСУ  •  ПОРЯДОК РАБОТЫ',14,31,302)
      g.fillStyle='#242a2f';g.font='19px Helvetica'
      for(const [i,t] of ['1. Включить вентилятор','2. Ждать лампу «ПОТОК»','3. Открыть кран приёмника','4. После работы закрыть кран','5. Вентилятор — ещё 3 мин','6. Проверить бачок консерванта','7. Сменить вкладыш','8. Салфетки — в контейнер КТО','','Замена ЕДВ-У:  панель 139','Горит «КАЧ-ВО»:  вызвать БИ-1'].entries())g.fillText(t,14,80+i*31,302)
    }),.024,2)
    clip(b,[-.01,.385,z],.09,0x242628,0x4b93b5)
    tapes(b,z,[[-.12,-.35,.045,.03],[.1,-.42,.05,.022],[-.13,.42,.022,.05]])
  })
}

function frame(b:Build,x:number,y:number,z:number,w:number,h:number,color:Paint,art:number){
  b.at([x,y,z],()=>{
    bezel(b,[0,0,.017],w,h,.0015,.013,.017,color,'paint',1)
    bezel(b,[0,0,.0145],w-.018,h-.018,.001,.0045,.008,0xb99a57,'metal',1)
    b.decal([0,0,.0072],w-.024,h-.024,picture(art))
    b.box([0,0,.0025],[w-.01,h-.01,.004],0x55432f,'paint')
    b.box([0,0,.0085],[w-.024,h-.024,.0008],0xffffff,'optical')
  })
}

// Gilded travelling panel with an ornamental cross in low relief.
function gilt(b:Build,x:number,y:number,z:number){
  const gold=0xb68b3c,dark=0x6d3b22
  b.at([x,y,z],()=>{
    bezel(b,[0,0,.013],.098,.128,.002,.012,.013,gold,'metal',1)
    b.box([0,0,.003],[.084,.114,.006],dark,'paint')
    b.box([0,-.004,.0085],[.0095,.084,.007],gold,'metal');b.box([0,.014,.0085],[.05,.0095,.007],gold,'metal')
    b.box([0,.031,.0085],[.024,.0065,.0065],gold,'metal')
    b.at([0,-.026,.0085],()=>b.box([0,0,0],[.029,.0065,.0065],gold,'metal'),[0,0,-.36])
    b.detail(()=>{
      for(let i=0;i<28;i++){const a=TAU*i/28,u=Math.max(-.034,Math.min(.034,.052*Math.cos(a))),v=Math.max(-.049,Math.min(.049,.07*Math.sin(a)));b.disc([u,v,.0072],.0026,.0024,i%4?gold:0x9d2f2a,'metal',6)}
      for(const s of sides)for(const t of sides)b.hoop([s*.022,t*.03+.002,.0065],.0075,.0012,gold,'metal',9)
    })
  })
}

// Desk model of the launcher that carried them here, on a wire stand.
function rocket(b:Build,p:XYZ){
  b.at(p,()=>b.at([0,0,0],()=>{
    const white=0xd8d8d0,green=0x5d6c55,orange=0xc05a26
    turned(b,[0,0,0],[[0,.16],[.0016,.158],[.0018,.142],[.0075,.128],[.0085,.105],[.0085,.075],[.0095,.07],[.0095,.035],[.0068,.02],[.0068,-.045],[.0085,-.05],[.0085,-.092],[0,-.092]].reverse(),white,'paint',18)
    turned(b,[0,0,0],[[.0096,.066],[.0099,.065],[.0099,.04],[.0096,.039]].reverse(),green,'paint',18)
    for(let i=0;i<4;i++)b.at([0,0,0],()=>{
      b.at([.0155,0,-.052],()=>{
        turned(b,[0,0,0],[[0,.062],[.002,.056],[.0088,-.03],[.0088,-.04],[0,-.04]].reverse(),i%2?green:white,'paint',14)
        for(const s of sides)b.disc([s*.0036,0,-.0425],.003,.006,0x8f7a55,'metal',10)
      },[0,-.06,0])
    },[0,0,TAU*(i+.5)/4])
    b.detail(()=>b.hoop([0,0,.0205],.0072,.0012,orange,'paint',18))
  },[-Math.PI/2,0,0]))
  b.cable([[p[0],p[1]-.02,p[2]-.012],[p[0],p[1]-.02,p[2]-.03],[p[0],p[1]-.045,p[2]-.045]],.002,m.silver,'metal',8,6)
}

// Forward face of the bulkhead round the hatch to the transfer tunnel.
// Local X points to port.
export function aftWall(b:Build){
  b.fitting('Aft bulkhead',[0,0,0],2.4,2.2,()=>{
    larder(b,-.964)
    toiletDoor(b,.964)
    for(const s of sides)extrusion(b,[s*.705,0,.27],2.06,true,.07,.022)
    const z=.236,pale=0xc6c4b8
    b.box([0,.9,z-.075],[1.36,.33,.15],pale,'paint',.006)
    b.box([0,.727,.12],[1.36,.014,.2],0x8b8f80,'anodized')
    b.detail(()=>{for(let i=-10;i<=10;i++)flush(b,i*.063,.727,.22,.003,m.gun)})
    switchboard(b,[-.535,.905,z],.22,.27,'ППС-23',4,4,1)
    switchboard(b,[.535,.905,z],.22,.27,'ППС-24',4,4,17)
    frame(b,-.315,.93,z,.17,.125,0x4b3220,2)
    frame(b,.33,.935,z,.155,.115,0x3a3a38,0)
    gilt(b,-.165,.915,z)
    frame(b,.165,.92,z,.115,.09,0x5a3a1e,1)
    flag(b,0,.785,z+.003,'RU',.125)
    rocket(b,[0,.955,z+.045])
    plate(b,-.3,.815,z,338);plate(b,.33,.822,z,339,false)
    for(const s of sides)for(const y of [.785,1.03])pull(b,s*.655,y,z,0,.85)
    for(const s of sides)pull(b,s*.075,1.035,z,Math.PI/2,.8)
    // Sill below the hatch
    b.box([0,-.93,z-.095],[1.36,.29,.13],sm.enamel,'paint',.012)
    for(const s of sides){
      b.at([s*.42,-.93,z-.03],()=>{
        bezel(b,[0,0,.008],.38,.17,.02,.014,.012,0x9a9d98,'metal',4)
        b.box([0,0,-.001],[.36,.15,.004],0x1b1d1e,'rubber')
        for(let i=0;i<9;i++)b.at([0,(i-4)*.0165,.003],()=>b.box([0,0,0],[.355,.013,.0022],0x9ea19b,'metal'),[.6,0,0])
      })
      pull(b,s*.13,-.93,z-.03,0,.95)
    }
    plate(b,0,-.87,z-.03,136);caption(b,[0,-.96,z-.03],.18,.028,'ПЕРЕХОДНАЯ КАМЕРА','dark')
    footbar(b,[0,-.79,z+.025],1.0,0,6)
  })
}

// Same bulkhead from the tunnel side: a bolted ring frame, grips either
// side of the hatch and the cables that pass over it.
export function tunnelFrame(b:Build){
  b.fitting('Tunnel bulkhead',[0,0,0],1.7,1.7,()=>{
    turned(b,[0,0,0],[[.706,.004],[.706,.02],[.7,.026],[.652,.026],[.646,.02],[.646,.004]],0x8c9183,'anodized',56)
    b.detail(()=>{for(let i=0;i<32;i++){const a=TAU*(i+.5)/32;screw(b,.676*Math.cos(a),.676*Math.sin(a),.026,.0085)}})
    for(const s of sides)for(const t of sides){
      cover(b,[s*.745,t*.75,.024],.2,.2,.02,sm.enamel,'paint',.05)
      pull(b,s*.745,t*.75,.024,s*t*Math.PI/4,1)
    }
    for(const s of sides){
      b.rod([s*.79,-.24,.066],[s*.79,.24,.066],.0125,0x9da49a,'anodized',14)
      for(const t of sides){b.rod([s*.79,t*.24,.004],[s*.79,t*.24,.07],.0125,0x9da49a,'anodized',14);b.box([s*.79,t*.24,.008],[.05,.06,.012],0x7b8078,'anodized')}
      line(b,[[s*.86,-.6,.03],[s*.852,-.3,.04],[s*.856,.2,.04],[s*.8,.56,.045],[s*.6,.79,.05],[s*.3,.85,.045],[0,.865,.045]],.0105,{jacket:s>0?'braid':'fabric',color:s>0?0xd8d4c5:0x44494b,ties:[.2,.45,.7,.9]})
    }
    b.box([0,.765,.026],[.44,.062,.03],0x3a3d3a,'metal',.006)
    caption(b,[0,.765,.041],.42,.046,'РАБОЧИЙ ОТСЕК','light')
    for(const s of sides)screw(b,s*.212,.765,.041,.005)
    plate(b,-.3,-.79,.004,142,false);b.detail(()=>stock(b,[.3,-.79,.0045],.06,4))
    footbar(b,[0,-.775,.07],.4,0,5)
  })
}

// Knotted sack of returned packaging. Every one has a felt-pen number,
// written on tape that follows the cloth.
function sack(b:Build,p:XYZ,w:number,h:number,d:number,seed:number,note:string){
  const full=(t:number)=>Math.sin(Math.PI*Math.min(1,Math.max(0,.03+.94*t)))**.42
  b.at(p,()=>{
    const n=44,rows=Array.from({length:18},(_,j)=>{
      const t=j/17,q=full(t)
      return Array.from({length:n},(_,i):XYZ=>{
        const a=TAU*i/n,c=Math.cos(a),s=Math.sin(a)
        const sq=1/Math.pow(Math.abs(c)**2.7+Math.abs(s)**2.7,1/2.7)
        // Creases gather towards both ends and die out over the belly.
        const pinch=Math.abs(2*t-1)**3
        const f=1+.03*Math.sin(a*3+t*5+seed)+(.012+.07*pinch)*Math.sin(a*11+seed*2+3*Math.sin(t*4))+.012*Math.sin(a*6-t*17+seed)
        return [w/2*c*sq*q*f,(t-.5)*h+.01*Math.sin(a*2+seed)*q,-d/2*s*sq*q*f]
      })
    })
    const neck=[[.004,.011],[.012,.01],[.026,.022],[.034,.03]].map(([y,r],j)=>Array.from({length:n},(_,i):XYZ=>{
      const a=TAU*i/n,k=r*(1+(j>1?.22:.05)*Math.sin(a*7+seed));return [k*Math.cos(a),h/2+y,-k*.8*Math.sin(a)]
    }))
    const fabric=[rows[0].map(():XYZ=>[0,-h/2,0]),...rows,...neck,rows[0].map(():XYZ=>[0,h/2+.024,0])]
    const [u,v,du,dv]=paper('Sack '+note,220,96,g=>{
      g.fillStyle='#e8e6db';g.fillRect(0,0,220,96);g.fillStyle='#27324e';g.font='italic 31px Georgia';g.textAlign='center';g.save();g.rotate(-.03);const [a,c]=note.split('|');g.fillText(a,108,42,206);g.fillText(c,110,80,206);g.restore()
    })
    // The tape is printed on the folds themselves. Split the materials
    // only after the creases and their normals have been shared.
    const height=Math.round(17*Math.min(.092/h,.3)),bottom=1+Math.round(17*(.5+.01/h)-height/2)
    const left=n*3/4-3,clamp=(a:number)=>Math.max(0,Math.min(1,a))
    const uv:number[]=[]
    for(let j=0;j<fabric.length;j++)for(let i=0;i<n;i++){
      uv.push(u+du*clamp((i-left)/6),v+dv*clamp(1-(j-bottom)/height))
    }
    b.loft(fabric,(j,i)=>i>=left&&i<left+6&&j>=bottom&&j<bottom+height?0xffffff:0xd9d7cc,
      c=>c===0xffffff?'print':'soft',uv)
    b.at([0,h/2+.008,0],()=>b.hoop([0,0,0],.0112,.0032,0x7b6a4a,'soft',16),[Math.PI/2,0,0])
  },[0,0,.05*Math.sin(seed*3)])
}

// Side walls of the transfer tunnel between the hatch and the cargo
// ship. Each of the four bays has its own job.
export function shaftBay(b:Build,w:number,h:number,side:number,i:number){
  const z=.07
  if(side>0&&i===0)b.fitting('Water store',[0,0,0],w,h,()=>{
    niche(b,w,h,[0,-.2,.8,.56],-.13,z,sm.enamel,sm.olive)
    for(const [k,x] of [-.2,.2].entries()){
      bucket(b,[x,-.2,.045],k)
      b.box([x,-.42,.03],[.3,.05,.13],0x6b6e54,'anodized',.004)
    }
    for(const y of [-.33,-.075])belt(b,y,[[-.418,z+.012],[-.39,.1],[-.345,.135],[-.3,.17],[-.25,.191],[-.2,.197],[0,.199],[.2,.197],[.25,.191],[.3,.17],[.345,.135],[.39,.1],[.418,z+.012]],.032,0x51603f,false,.5)
    b.at([-.33,.4,z],()=>{
      cover(b,[0,0,.05],.3,.36,.05,sm.blue,'paint',.01)
      gauge(b,[-.06,.09,.05],.05,.3,400)
      port(b,[.075,.1,.05],.0165,'supply')
      port(b,[.075,.02,.05],.0165,'return')
      b.at([-.06,-.06,.05],()=>{
        b.disc([0,0,.008],.03,.016,m.nickel,'metal',8)
        b.rod([0,0,.01],[0,0,.04],.008,m.silver,'metal',12)
        b.hoop([0,0,.042],.041,.0056,0x2f6ea5,'polymer',28)
        for(let k=0;k<4;k++){const a=TAU*k/4;b.rod([0,0,.042],[.041*Math.cos(a),.041*Math.sin(a),.042],.0036,0x2f6ea5,'polymer',8)}
      })
      b.detail(()=>{inscription(b,[0,.163,.0505],.17,.016,['*ПЕРЕКАЧКА  ВОДЫ'],sm.blue);inscription(b,[-.06,-.12,.0505],.08,.012,['КРАН  В7'],sm.blue);for(const s of sides)for(const t of sides)screw(b,s*.138,t*.168,.05,.005)})
      port(b,[.075,-.07,.05],.0145,'signal')
    })
    line(b,[[-.255,.5,z+.09],[-.2,.52,z+.14],[-.06,.5,z+.09],[-.02,.3,z+.05],[-.09,.16,z+.05],[-.17,.08,.19],[-.17,.01,.2]],.0088,{jacket:'braid',color:0xc9d2cf,tags:[[.4,'ВОДА']]})
    // Hose coiled on two pegs
    const coil:XYZ[]=[]
    for(let k=0;k<=70;k++){const a=k/70*TAU*3.3;coil.push([.2+.125*Math.cos(a),.42+.125*Math.sin(a)*(1+.05*Math.sin(a*1.7)),z+.014+k*.00042])}
    b.cable(coil,.0088,0xb7c3bd,'rubber',110,8)
    for(const s of sides)b.box([.2+s*.122,.42,z+.02],[.05,.02,.045],0x22262a,'soft',.003)
    b.disc([.2,.42,z+.006],.03,.012,m.nickel,'metal',18)
    plate(b,.43,.6,z,441);plate(b,-.09,.63,z,440)
    for(const s of sides)for(const y of [-.64,.15,.65])pull(b,s*(w/2-.045),y,z,0,.95)
    caption(b,[0,-.55,z],.27,.034,'ЗАПАС ВОДЫ   ЕДВ','dark')
    extrusion(b,[-w/2+.035,-.02,.13],1.2,true,.04)
    tapes(b,z,[[.38,.25,.05,.03],[.42,-.56,.04,.05]])
  })
  else if(side>0)b.fitting('Linen lockers',[0,0,0],w,h,()=>{
    b.box([0,0,.018],[w-.006,h-.004,.036],0x5d5f50,'metal')
    const doors:[number,number,number,number,string,number][]=[[-.225,.36,.66,.68,'БЕЛЬЁ',445],[-.225,-.355,.66,.7,'ФИЛЬТРЫ  ПФ',446],[.335,.475,.44,.45,'ИНСТРУМЕНТ',447],[.335,-.01,.44,.5,'ОДЕЖДА',448],[.335,-.485,.44,.43,'ЛАМПЫ  СД',449]]
    for(const [k,[x,y,u,v,name,n]] of doors.entries()){
      b.box([x,y,.06],[u-.008,v-.008,.05],k===3?sm.cloth:sm.enamel,k===3?'soft':'paint',.009)
      for(const s of sides)for(const t of sides)pull(b,x+s*(u/2-.045),y+t*(v/2-.055),.084,0,.95)
      const rows=v>.6?[-.13,.13]:[k===3?.0:-.05]
      for(const q of rows)strap(b,[x-u/2+.05,y+q,.086],[x+u/2-.05,y+q,.086],.026,0xb29a7c,.007,k%2?.22:.76)
      plate(b,x-u*.2,y+v/2-.055,.085,n)
      caption(b,[x+u*.14,y+v/2-.055,.085],Math.min(.17,name.length*.0145),.025,name,'light')
    }
    page(b,[-.36,.33,.086],.13,.17,-.04,paper('Zvezda filter log',250,328,g=>{
      g.fillStyle='#f4f1e7';g.fillRect(0,0,250,328);g.fillStyle='#24292e';g.font='bold 20px Helvetica';g.fillText('ЧИСТКА СЕТОК',14,28);g.font='17px Helvetica'
      for(const [k,t] of ['ПФ-1    04.12   ОК','ПФ-2    04.12   ОК','ПФ-3    11.12   ОК','ПФ-4    11.12   ОК','В1, В2   18.12   ОК','ВТ7      18.12   сменил','Решётка АСУ  25.12'].entries()){g.fillText(t,14,62+k*34,224);g.fillStyle='#a8adab';g.fillRect(12,70+k*34,226,1.2);g.fillStyle='#24292e'}
    }),.02,1)
    clip(b,[-.36,.43,.085],0)
    extrusion(b,[.105,0,.135],1.3,true,.04)
    fuses(b,[-.06,.33,.085],'БПП-41',14)
  })
  else if(i===0)b.fitting('Emergency equipment',[0,0,0],w,h,()=>{
    backing(b,w,h,[.2],z,sm.enamel)
    // Carbon dioxide and foam extinguisher in its quick-release cradle.
    b.box([.36,.0,z+.012],[.17,.62,.024],0x3b3f41,'metal',.006)
    b.at([.36,-.04,.165],()=>{
      b.at([0,0,0],()=>turned(b,[0,0,0],[[.03,-.215],[.05,-.21],[.0575,-.195],[.0575,.128],[.0562,.142],[.0525,.156],[.0462,.169],[.0375,.179],[.028,.185],[.025,.189],[.024,.2],[0,.2],[0,-.215]],0xb02c1e,'paint',32),[-Math.PI/2,0,0])
      b.at([0,0,0],()=>turned(b,[0,0,0],[[.0578,-.02],[.0583,-.018],[.0583,.072],[.0578,.074]],0xe9e6da,'polymer',32),[-Math.PI/2,0,0])
      upright(b,[0,0,0],()=>wrapLabel(b,[0,0,.026],.0583,.08,-2.25,-.89,stencil(['*ОКР-1','ОГНЕТУШИТЕЛЬ','пена, до 30 с'],.08,.08),32))
      b.box([0,.225,.0],[.042,.05,.05],0x23262a,'metal',.006)
      b.cable([[.0,.24,.02],[.0,.262,.05],[.0,.25,.09]],.0085,0x23262a,'polymer',8,9)
      b.cable([[0,.215,.022],[.0,.215,.06],[.0,.2,.092]],.0062,m.nickel,'metal',8,9)
      b.at([-.028,.22,.0],()=>b.at([0,0,0],()=>turned(b,[0,0,0],[[.011,0],[.014,.03],[.028,.09],[.03,.092],[.026,.09],[.01,.03],[.009,0]],0x1c1e20,'polymer',22),[0,-Math.PI/2,0]))
      b.disc([.03,.222,.012],.0125,.018,m.nickel,'metal',14)
      b.detail(()=>b.hoop([.012,.25,.045],.012,.0016,m.red,'metal',14))
    })
    for(const y of [-.17,.07]){
      b.cable([[.278,y,z+.02],[.285,y,.17],[.32,y,.217],[.36,y,.229],[.4,y,.217],[.435,y,.17],[.442,y,z+.02]],.0085,m.nickel,'metal',20,6)
      b.box([.45,y,.15],[.018,.04,.05],m.silver,'metal',.003)
    }
    caption(b,[.36,-.36,z],.16,.03,'ОКР-1','red')
    // Gas masks, one per crew member, in hard cases.
    for(const [k,[x,y]] of [[-.36,-.12],[-.08,-.12],[-.36,-.45],[-.08,-.45]].entries())b.at([x,y,z],()=>{
      b.box([0,0,.055],[.25,.28,.11],0x5f6b56,'polymer',.018)
      b.box([0,0,.082],[.256,.286,.009],0x4a5444,'rubber',.004)
      for(const s of sides)b.box([s*.07,.139,.084],[.034,.012,.04],m.nickel,'metal',.002)
      b.cable([[-.04,.14,.055],[-.036,.156,.06],[.036,.156,.06],[.04,.14,.055]],.006,0x23262a,'grip',10,8)
      for(const s of sides)b.box([s*.095,0,.111],[.016,.21,.006],0x6c7862,'polymer')
      b.detail(()=>{caption(b,[0,.045,.11],.11,.03,'ИПК-1М','light');inscription(b,[0,-.03,.1103],.1,.022,['ПРОТИВОГАЗ  '+(k+1)],0x9ba78f)})
    })
    for(const y of [-.12,-.45])belt(b,y-.085,over(-.515,.075,z+.004,z+.1155,.038),.026,0xa9682a,false,.5)
    page(b,[-.37,.45,z+.001],.2,.26,.02,paper('Zvezda emergency card',400,520,g=>{
      g.fillStyle='#f6f3ea';g.fillRect(0,0,400,520);g.fillStyle='#b02a1f';g.fillRect(0,0,400,64);g.fillStyle='#f8f4ea';g.font='bold 34px Helvetica';g.textAlign='center';g.fillText('ПОЖАР',200,45)
      g.textAlign='left';g.fillStyle='#22282d';g.font='22px Helvetica'
      for(const [k,t] of ['1. Нажать «ПОЖАР» на ПСС','2. Надеть ИПК-1М','3. Собраться в СМ','4. Отключить вентиляцию','5. Найти очаг, снять питание','6. ОКР-1 — пена до 30 с'].entries())g.fillText(t,20,104+k*34,364)
      g.fillStyle='#c58a1c';g.fillRect(0,312,400,52);g.fillStyle='#1d2124';g.font='bold 27px Helvetica';g.fillText('РАЗГЕРМЕТИЗАЦИЯ',60,348)
      g.fillStyle='#22282d';g.font='22px Helvetica'
      for(const [k,t] of ['1. Манометр МВ → tрез','2. Уйти в «Союз»','3. Закрывать люки по одному','4. Доложить ЦУП'].entries())g.fillText(t,20,398+k*32,364)
    }),.014,3)
    for(const s of sides)clip(b,[-.37+s*.06,.588,z],s*.04,0x9a3326,0xd8d5c8)
    // Hand-operated pressure gauge
    b.at([-.02,.46,z],()=>{
      slab(b,[0,0,.012],.2,.22,.02,.012,0x9ea6a5,'paint',4)
      gauge(b,[0,.02,.012],.07,.73,100)
      b.detail(()=>{inscription(b,[0,-.083,.0124],.15,.016,['*МАНОМЕТР  МВ-1'],0x9ea6a5);for(const s of sides)for(const t of sides)screw(b,s*.086,t*.095,.012,.0044)})
    })
    b.at([.36,.5,z],()=>{fan(b,[0,0,0],.08)})
    for(const s of sides)for(const y of [-.66,.13,.27,.66])pull(b,s*(w/2-.03),y,z,0,.8)
    plate(b,.17,.64,z,138,false);plate(b,.22,-.62,z,139,false)
    extrusion(b,[.215,-.2,.13],.6,true,.04)
  })
  else b.fitting('Return stowage',[0,0,0],w,h,()=>{
    backing(b,w,h,[-.02],z,sm.cloth)
    const list:[number,number,number,number,string][]=[[-.27,.33,.44,.44,'ЗИП|конт. 0218'],[.23,.4,.46,.33,'Одежда|Б. № 361-8'],[-.22,-.27,.5,.36,'Мусор сухой|на 95-й'],[.29,-.17,.4,.4,'Упаковка|ТГК, 4 кг'],[.13,-.53,.6,.26,'Салфетки|КТО-18']]
    for(const [k,[x,y,u,v,note]] of list.entries())sack(b,[x,y,z+.075],u,v,.145,k*1.7+1,note)
    // Webbing net on snap hooks across the whole bay
    for(const x of [-.4,-.13,.14,.41])belt(b,x,over(-.69,.69,z+.004,z+.162,.09),.022,0x35506b,true,x<0?.31:.66)
    for(const y of [-.42,.08,.5])belt(b,y,over(-.55,.55,z+.006,z+.166,.08),.022,0x35506b)
    b.detail(()=>{for(const x of [-.4,-.13,.14,.41])for(const y of [-.42,.08,.5])b.box([x,y,z+.1695],[.028,.028,.004],0x2a4057,'soft')})
    plate(b,-.47,.655,z,140,false);plate(b,.47,-.655,z,141,false)
    for(const s of sides)for(const y of [-.6,.6])pull(b,s*(w/2-.03),y*(s>0?.9:1),z,0,.8)
  })

}
