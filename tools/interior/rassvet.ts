import {Vector3} from 'three'
import {Build,Random,X,Y,Z,TAU,type Paint,type XYZ} from './mesh'
import {tile} from './atlas'
import {Restraints} from './fittings/cargo-strap'
import {bulkheadPlugs,closure,driveCover,stickers} from './minilab-ends'
import {bakelite,connector,dacron,enamel,gusset,handwheel,hank,keeper,lead,manometer,number,orange,pin,pouch,rail,rubberGlove,sockets,tag,tide,towel} from './fittings/minilab'
import {cage,felt,lamp,panel,strap} from './fittings/rassvet-panel'
import {emergencyStowage} from './fittings/rassvet-stowage'
import {glovebox} from './fittings/glavboks'
import {console,kaplya,phantom,plateSlot,platform,sleepingLaptop,tapeRoll,thermostat} from './fittings/rassvet-lab'
import {cover,metal as m,vent} from './fittings/mechanical'
import {scissors} from './fittings/tool-board'
import {pen} from './fittings/stationery'
import {sheet} from './fittings/flexible'
import type {Room} from '../../src/station/layout'

const pair=[-1,1]
const sand=[0xf2dac0,0xedd5b8,0xf4dfc6,0xf0dbc0],tan=[0xa8764f,0xa06e49,0xac7d57]
const width=.766,top=.562,seam=-.262,low=-.685,upper=top-seam,lower=seam-low

function logPage(){
  return tile('MRM1 experiment log',201,281,g=>{
    g.scale(.7614,.7595)
    g.fillStyle='#f6f5ef';g.fillRect(0,0,264,370)
    g.fillStyle='#22252a';g.textAlign='center'
    g.font='bold 14px Helvetica';g.fillText('МИМ1   ЖУРНАЛ РАБОТ',132,26)
    g.font='11px Helvetica';g.fillText('Эксперимент «Каскад»',132,43)
    g.fillRect(16,52,232,1.5);g.textAlign='left'
    const jobs=['Подготовить бокс','Включить вентилятор','Проверить разрежение','Установить укладку','Отобрать пробу 1',
      'Отобрать пробу 2','Термостат +37 °C','Записать показания','Выключить питание','Убрать укладку']
    g.font='12px Helvetica'
    for(const [i,job] of jobs.entries()){
      const y=73+i*23
      g.strokeStyle='#33383d';g.lineWidth=1.2;g.strokeRect(17,y-10,11,11)
      g.fillText((i+1)+'.  '+job,35,y,165)
      g.fillText(['09:10','09:15','09:20','09:32','10:05','11:05','11:20','11:25','12:00','12:10'][i],212,y)
      if(i<7){g.strokeStyle='#28529b';g.lineWidth=2;g.beginPath();g.moveTo(18,y-5);g.lineTo(22,y);g.lineTo(31,y-13);g.stroke()}
    }
    g.fillStyle='#28529b';g.font='italic 14px Helvetica';g.fillText('t = 37,1   Р = 745',35,316)
    g.fillStyle='#22252a';g.font='10px Helvetica';g.fillText('Лист 3 из 8',196,356)
  })
}

// Several sheets under a spring clip. Every page lies a little apart
// from the one below and the front one curls at its lower corner.
function clipboard(b:Build,at:XYZ,angle:number){
  b.at(at,()=>{
    cover(b,[0,0,.006],.166,.236,.007,0x7a5b3c,'polymer',.008)
    for(let i=0;i<4;i++)b.at([.0015*Math.sin(i*2),-.004-.001*i,.00635+i*.00085],()=>
      b.box([0,0,0],[.15,.21,.001],i%2?0xf1f0ea:0xe6e5dd,'soft'),[0,0,.012*Math.sin(i*3.1)])
    const page=(u:number,v:number,z=0):XYZ=>[(u-.5)*.15,-.008+(v-.5)*.21,.0098+.016*(1-v)**4*u**2+.0008*Math.sin(u*6)+z]
    sheet(b,8,10,page,0xedece6,'soft')
    sheet(b,8,10,(u,v)=>page(u,v,.00065),0xffffff,'print',logPage())
    b.box([0,.108,.009],[.058,.009,.009],m.nickel,'metal')
    b.box([0,.1,.0145],[.07,.022,.009],m.silver,'metal',.003)
    b.rod([-.028,.111,.018],[.028,.111,.018],.004,m.nickel,'metal',8)
  },[0,0,angle])
}

interface Bay {from:number;to:number;kind:string}
const walls:Record<number,Bay[]>={
  1:[{from:-2.202,to:-1.4,kind:'phantom'},{from:-1.4,to:-.62,kind:'emergency'},{from:-.62,to:.06,kind:'cold'},
    {from:.06,to:.98,kind:'desk'},{from:.98,to:1.62,kind:'kaplya'},{from:1.62,to:2.202,kind:'cross'}],
  [-1]:[{from:-2.202,to:-1.46,kind:'pack'},{from:-1.46,to:-.78,kind:'warm'},{from:-.78,to:.16,kind:'cables'},
    {from:.16,to:1.02,kind:'glovebox'},{from:1.02,to:1.62,kind:'towels'},{from:1.62,to:2.202,kind:'tools'}],
}

// Openings behind the panels, for the units that are built into the wall.
function cavity(b:Build,w:number,h:number,ow:number,oh:number,depth:number,gap=0){
  const x=ow/2,y=oh/2,z=.018
  // The rounded felt trims leave a service gap. Continue the wall
  // sheet beneath them up to the bent sides of the equipment well.
  const rim=(a:number,c:number):XYZ[]=>[[-a,-c,-.02],[a,-c,-.02],[a,c,-.02],[-a,c,-.02]]
  b.strip(rim((w+.007)/2,(h+.007)/2),rim(x,y),0x999183)
  for(const s of pair){
    b.box([s*(w+ow)/4,0,-.007],[(w-ow)/2,h,.05],felt,'soft',.006)
    b.box([0,s*(h+oh)/4,-.007],[ow,(h-oh)/2,.05],felt,'soft',.006)
    b.quad([s*x,-y,z],[s*x,y,z],[s*x,y,-depth],[s*x,-y,-depth],0x8d8b80,'metal')
    b.quad([-x,s*y,z],[x,s*y,z],[x,s*y,-depth],[-x,s*y,-depth],0x8d8b80,'metal')
  }
  // Short slide rails support the chassis inside the opening.
  if(gap)for(const s of pair)for(const k of pair){
    const z=.013
    b.box([s*(x-gap/2),k*y*.63,(z-depth)/2],[gap+.004,.05,z+depth],m.iron,'metal')
    b.box([s*(x-gap/2),k*y*.63,z],[gap+.012,.067,.006],m.aluminum,'metal')
    pin(b,s*(x-gap/2),k*y*.63,z+.003,.004)
  }
  b.quad([-x,-y,-depth],[x,-y,-depth],[x,y,-depth],[-x,y,-depth],0x77766d,'metal')
}

function trim(b:Build,w:number,h:number,text:string,serial:number,q:Random){
  const x=w/2,y=h/2
  b.detail(()=>{
    for(const s of pair){
      keeper(b,s*(x-.042),y*.62*(s>0?1:.7),.0211,Math.PI/2,h>.6)
      keeper(b,s*(x-.042),-y*.62,.0211,Math.PI/2)
      for(const t of pair){
        b.disc([s*(x-.05),t*(y-.05),.0222],.0072,.0025,m.tungsten,'metal',8)
        b.box([s*(x-.05),t*(y-.05),.0238],[.009,.0018,.0008],m.black)
      }
      if(h>.6)for(const t of [-.92,.92,0])pin(b,s*(x-(t?.13+.05*(1-Math.abs(t)):.038)),t*(y-.0205),.0215,.0055,m.tungsten)
      if(h>.6)for(const t of pair)sockets(b,s*w*.27,t*h*.2+q.range(-.02,.02),.0213,q.chance(.5))
    }
  })
  const edge=q.chance(.5)?x-.1:-x+.1
  if(text==='201')number(b,-x+.134,y-.076,.0212,text,serial)
  else if(text==='202'||text==='206')number(b,0,y-.046,.0212,text,serial)
  else if(text==='204')number(b,.13,y-.075,.0212,text,serial)
  else number(b,edge,y-.075,.0212,text,serial)
}

type Point={p:Vector3;n:Vector3}
export function rassvet(b:Build,room:Room,r:Random){
  const half=room.length/2,start=-half+.293,end=half-.283
  const mid=(start+end)*.5,len=end-start,bottom=.927,crown=.941
  const plugs=new Map<string,Point>()
  const mark=(name:string,p:XYZ)=>{
    const at=b.point(p)
    plugs.set(name,{p:at,n:b.point([p[0],p[1],p[2]+1]).sub(at)})
  }
  // Panel boundaries trace a clipped cylinder. The side walls are built
  // bay by bay, because several units are recessed behind them.
  const boundary=(z:number):XYZ[]=>[[.427,crown,z],[-.427,crown,z],[-width,top,z],[-width,low,z],[-.525,-bottom,z],[.525,-bottom,z],[width,low,z],[width,top,z]]
  const a=boundary(end),c=boundary(start)
  for(let i=0;i<8;i++){
    if(i===2||i===6)continue
    const j=(i+1)%8
    b.quad(a[i],a[j],c[j],c[i],i===3||i===5?0x8f8c7c:0x9d9a8a)
  }
  for(const s of pair){
    const z=s>0?end:start
    const next=boundary(z).map((v):XYZ=>{const u=new Vector3(...v);u.z=0;u.setLength(.862);u.z=s*half;return u.toArray()})
    b.strip(boundary(z),next,s>0?0xc9cbc2:0xb9bbb2,'metal')
    endWall(b,boundary(z),next,s)
    closure(b,r,room,s)
  }
  for(const s of pair)b.face([s*width,0,mid],X.clone().multiplyScalar(-s),Y,()=>{
    // Fold the sheet back to the eight-sided liner at the perimeter.
    const border=(d:number):XYZ[]=>[[-len/2,low,d],[len/2,low,d],[len/2,top,d],[-len/2,top,d]]
    b.strip(border(0),border(-.02),0x999183)
    b.quad([-len/2,low,-.02],[len/2,low,-.02],[len/2,seam,-.02],[-len/2,seam,-.02],0x999183)
    for(const [i,bay] of walls[s].entries()){
      const w=bay.to-bay.from-.007,x=s*(bay.from+bay.to)/2
      const q=new Random(9103+i*37+(s>0?500:0)),text=String((s>0?201:401)+i)
      const shade=sand[(i*3+(s>0?1:0))%4]
      if(!['cold','warm','glovebox','kaplya'].includes(bay.kind)){
        const a=x-(w+.007)/2,c=x+(w+.007)/2
        b.quad([a,seam,-.02],[c,seam,-.02],[c,top,-.02],[a,top,-.02],0x999183)
      }
      b.at([x,(top+seam)/2,0],()=>upperBay(b,bay.kind,w,upper-.007,shade,text,31*i+(s>0?7:3),q,mark))
      b.at([x,(low+seam)/2,0],()=>lowerBay(b,i,s,w,lower-.007,sand[(i+2)%4],String((s>0?207:407)+i),q,mark))
    }
  })
  corners(b,mid,len,mark)
  ceiling(b,mid,len,crown)
  deck(b,bottom,mark)
  gutters(b,start,end)
  supplies(b,plugs)
}

function upperBay(b:Build,kind:string,w:number,h:number,shade:Paint,text:string,serial:number,q:Random,mark:(name:string,p:XYZ)=>void){
  const y=h/2,z=.021
  if(kind==='glovebox'){
    cavity(b,w,h,.835,.79,.235)
    b.fitting('Glovebox',[0,.005,0],.82,.78,()=>{
      glovebox(b)
      mark('glovebox',[.09,-.345,.1755])
    })
    return
  }
  if(kind==='cold'||kind==='warm'){
    cavity(b,w,h,.632,.532,.18,.006)
    b.fitting(kind==='cold'?'Low temperature incubator':'Incubator',[0,0,0],.63,.53,()=>{
      thermostat(b,kind==='cold')
      mark(kind,[kind==='cold'?-.228:.228,.178,.0315])
    })
    b.fitting('Incubator frame',[0,.335,.018],w,.11,()=>{
      cover(b,[0,0,.004],w-.06,.09,.006,enamel,'paint',.006)
      b.detail(()=>{
        number(b,-w*.3,0,.004,text,serial)
        tag(b,[.06,.004,.0044],.26,.026,kind==='cold'?'РАБОЧЕЕ МЕСТО  ТБУ-Н':'РАБОЧЕЕ МЕСТО  ТБУ-В','#d6d7d2')
        for(const s of pair)keeper(b,s*(w/2-.065),0,.004,0)
      })
      cover(b,[0,-.67,.004],w-.06,.09,.006,enamel,'paint',.006)
      strap(b,[-w/2+.05,-.67,.006],[w/2-.05,-.67,.006])
    })
    return
  }
  if(kind==='kaplya'){
    cavity(b,w,h,.44,.35,.06,.03)
    b.fitting('Drop experiment',[0,0,-.03],.42,.33,()=>kaplya(b))
    b.fitting('Drop experiment frame',[0,0,.018],w,h,()=>{
      for(const s of pair){
        cover(b,[0,s*(y-.115),.004],w-.05,.18,.006,shade,'paint',.006)
        strap(b,[-w/2+.06,s*(y-.055),.005],[w/2-.06,s*(y-.055),.005])
      }
      b.detail(()=>{
        number(b,-w*.29,y-.14,.004,text,serial)
        tag(b,[.09,y-.14,.0044],.2,.024,'ОБОРУДОВАНИЕ  НА','#dfd3b2')
        for(const s of pair){keeper(b,s*(w/2-.055),-y+.16,.004,0);keeper(b,s*(w/2-.055),y-.13,.004,0)}
      })
      for(const s of pair)b.box([s*.255,0,.007],[.05,.33,.016],m.aluminum,'metal',.004)
      b.detail(()=>{for(const s of pair)for(let k=0;k<6;k++)b.disc([s*.255,(k-2.5)*.055,.0155],.0062,.0012,m.black,'rubber',7)})
      scissors(b,[.16,-y+.13,.012],1.3)
      for(let i=0;i<2;i++)pen(b,[-.12,-y+.12+i*.026,.013],i?0x2a4f8c:m.black,.05,i===1)
      b.box([-.12,-y+.133,.007],[.018,.064,.009],m.tungsten,'metal')
      b.box([-.12,-y+.133,.018],[.02,.058,.004],m.tape,'soft')
    })
    return
  }
  b.fitting('Side panel '+text,[0,0,0],w,h,()=>{
    panel(b,w,h,shade)
    trim(b,w,h,text,serial,q)
    const vertical=(x:number,k=.4)=>strap(b,[x,-h*k,z],[x,h*k,z])
    if(kind==='phantom'){
      // A padded cradle and a laced net hold the sphere to the panel.
      // It sits towards the lab, clear of the approach to the hatch.
      b.at([.04,.01,z],()=>{
        b.box([0,0,.012],[.3,.3,.024],0x5e6a70,'soft',.011)
        const load=new Restraints(b)
        b.at([0,0,.18],()=>phantom(b,.158))
        for(const k of pair)load.strap([k*.052,-.182,.003],[k*.052,.182,.003],.018,0xd08b2e,0)
      })
      vertical(-w*.33,.316);vertical(w*.36,.37)
      tag(b,[-.03,.31,z+.0011],.15,.026,'МАТРЁШКА-Р','#e9e6da')
      lead(b,[-w*.33+.05,-.24,z],[.06,-.137,.1],[[-.2,-.29,.08],[-.09,-.28,.11],[.01,-.21,.15]],.003,0x57606a,14)
      connector(b,[-w*.33+.05,-.24,z],.01,'mated')
    }else if(kind==='emergency'){
      b.at([0,0,z],()=>emergencyStowage(b))
      b.box([-.246,-.309,z+.014],[.12,.05,.03],0x4b5563,'soft',.012)
      tag(b,[-.246,-.309,z+.0295],.09,.018,'РУКАВИЦЫ','#e8e5d9')
    }else if(kind==='desk'){
      // Laptop on a clamp with its power supply, next to procedures.
      b.at([-.085,-.02,0],()=>{
        cover(b,[0,.02,.03],.22,.16,.014,m.aluminum,'metal',.01)
        b.rod([0,.02,.03],[0,.02,.085],.017,m.iron,'metal',12)
        b.sphere([0,.02,.09],[.023,.023,.02],m.gun,'metal')
        b.box([0,.02,.107],[.19,.11,.012],m.tungsten,'metal',.004)
        b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,s*.09,.02+k*.06,.03,.005)})
        sleepingLaptop(b,[0,.05,.133],[-.12,0,0],'РСК-1')
      })
      clipboard(b,[.26,.19,z],-.04)
      b.detail(()=>{for(const [k,c] of [0x2a4f8c,m.black,0x9d2d22].entries())b.rod([-.37+k*.028,.235,z+.026],[-.374+k*.031,.352,z+.03],.0052,c,'polymer',8)})
      pouch(b,[-.34,.2,z],[.15,.19,.045],0x5b6570,37,'КАНЦЕЛЯРИЯ',true,'fixed')
      strap(b,[.135,.28,z],[.383,.28,z],.016,0xc98a35,.027)
      b.box([.27,-.16,z+.022],[.085,.15,.044],0x24282c,'polymer',.009)
      strap(b,[.146,-.17,z],[.392,-.17,z],.018,dacron,.045)
      b.detail(()=>{tag(b,[.27,-.115,z+.0446],.06,.018,'27 В / 19 В','#24282c','#dcdad0')})
      connector(b,[.27,-.29,z],.013,'mated')
      b.cable([[.27,-.29,z+.05],[.272,-.285,z+.075],[.28,-.255,z+.07],[.275,-.236,z+.03]],.0042,m.black,'rubber',12,6)
      b.cable([[.255,-.085,z+.022],[.245,-.05,z+.04],[.18,-.045,z+.08],[.125,-.06,z+.12],[.093,-.095,.14]],.0032,m.black,'rubber',16,6)
      mark('desk',[.27,-.29,z])
    }else if(kind==='cross'){
      strap(b,[-.13,-h*.41,z],[.15,h*.4,z],.024)
      strap(b,[-.15,h*.4,z],[.13,-h*.41,z],.024,dacron,.018)
      tapeRoll(b,[-.176,-.168,z],.052,0xc9cbc7)
      b.rod([-.176,-.146,z-.002],[-.176,-.146,z+.056],.0085,m.gun,'rubber',9)
      b.disc([-.176,-.146,z+.057],.013,.007,m.nickel,'metal',9)
      hank(b,[.169,-.02,z+.012],.052,.124,7,0x6fa4d0,71,.0034,.012)
      b.detail(()=>{
        b.cable([[-.15,h*.396,z+.009],[-.19,.2,z+.02],[-.185,.118,z+.013]],.0013,m.gun,'soft',10,4)
        pen(b,[-.185,.06,z+.012],m.black,Math.PI/2)
        b.box([-.185,.024,z+.004],[.018,.02,.012],m.gun,'rubber')
      })
    }else if(kind==='pack'){
      const load=new Restraints(b)
      pouch(b,[0,.015,z],[.47,.44,.2],0x3f454c,17,'ФОТОАППАРАТУРА',true,'fixed')
      for(const y of [.1,-.12])load.strap([-.31,y,.03],[.31,y,.03],.026,0x9aa09c,y>0?.62:.35)
    }else if(kind==='cables'){
      for(let i=0;i<5;i++)vertical(-w*.36+i*w*.13,.4-.03*(i%2))
      hank(b,[-w*.29,.03,z+.013],.085,.2,7,dacron,72,.0034,.013)
      hank(b,[-w*.04,-.06,z+.013],.07,.15,6,0x2f3a42,73,.0045,.013)
      clipboard(b,[w*.33,.1,z],.03)
      strap(b,[w*.18,.02,z],[w*.47,.02,z],.016,dacron,.016)
      rail(b,[w*.33,-.235,z],.25,.055,false)
      plateSlot(b,[w*.12,.33,z],.12,.04)
    }else if(kind==='towels'){
      b.cable([[-.25,.29,z+.01],[-.1,.283,z+.045],[.1,.283,z+.045],[.25,.29,z+.01]],.0035,0xd9862c,'soft',14,6)
      for(const s of pair)b.disc([s*.252,.29,z+.006],.009,.014,m.nickel,'metal',7)
      towel(b,[-.095,.286,z+.034],.25,.42,5)
      b.detail(()=>{for(const s of pair)b.at([.14+s*.055,.235,z+.045],()=>rubberGlove(b,-s,0xd4d7d0,.2),[0,0,.05*s])})
      for(const x of [.085,.195])b.box([x,.285,z+.041],[.013,.036,.026],0x3b7a9b,'polymer',.003)
      strap(b,[-.22,-.3,z],[.22,-.3,z])
    }else{
      rail(b,[-.17,0,z],.38,.075)
      for(let i=0;i<2;i++)vertical(.03+i*.11,.39)
      pouch(b,[.085,-.11,z],[.21,.26,.05],0x2f66ae,23,'ИНСТРУМЕНТ',false,'fixed')
      number(b,.08,.18,z,'ИДЭ-2',9,.1)
    }
  })
}

function lowerBay(b:Build,i:number,s:number,w:number,h:number,shade:Paint,text:string,q:Random,mark:(name:string,p:XYZ)=>void){
  const z=.021
  b.fitting('Lower panel '+text,[0,0,0],w,h,()=>{
    panel(b,w,h,shade)
    trim(b,w,h,text,50+i*3+s,q)
    const kind=(s>0?[0,1,2,3,0,1]:[2,1,3,1,0,2])[i]
    if(kind===0){
      if(i===0){
        // A folded blanket held by its own straps
        const load=new Restraints(b)
        for(let k=0;k<4;k++)b.box([.006*Math.sin(k*2.2),-.012+.004*Math.sin(k*3.1),z+.0085+k*.0135],[.42-.012*(k%2),.23-.008*k,.0165],k%2?0x8f9494:0x9da2a1,'soft',.0075)
        for(const k of pair)load.strap([k*.12,-h*.4,z],[k*.12,h*.36,z],.022,dacron,k>0?.42:.56)
      }else for(let k=0;k<3;k++)strap(b,[(k-1)*w*.2,-h*.38,z],[(k-1)*w*.2,h*.36,z])
    }else if(kind===1){
      // Service outlets with their caps, and the cables that use them.
      cover(b,[0,.01,.03],w*.62,.2,.01,0xc9ccc8,'metal',.008)
      if(s>0&&i===1)rail(b,[-.29,0,z],.275,.078)
      const n=w>.75?6:4
      for(let k=0;k<n;k++)connector(b,[(k-(n-1)/2)*.075,.045,.03],.0185,k%3===1?'mated':k%3===2?'steel':'green')
      b.box([-.06,-.045,.036],[.15,.05,.012],tide,'paint',.004)
      mark('socket '+s+' '+i,[(1-(n-1)/2)*.075,.045,.03])
      if(n>4||s<0&&i===1)mark('socket '+s+' '+(i+1)+'b',[(0-(n-1)/2)*.075,.045,.03])
      b.detail(()=>{
        for(let k=0;k<n;k++)tag(b,[(k-(n-1)/2)*.075,.009,.0304],.052,.0125,'ХР'+(k+1),'#c5c8c4')
        for(let k=0;k<4;k++)tag(b,[-.112+k*.035,-.045,.0424],.026,.016,['27 В','ВКЛ','МКО','USB'][k],'#7da2b4')
        tag(b,[.1,-.045,.0304],.1,.018,'РОЗЕТКИ  МИМ1','#c5c8c4')
        for(const u of pair)for(const v of pair)pin(b,u*w*.29,.01+v*.082,.03,.0045)
      })
    }else if(kind===2){
      strap(b,[-w*.36,h*.2,z],[w*.36,h*.2,z]);strap(b,[-w*.36,-h*.22,z],[w*.36,-h*.22,z])
      pouch(b,[w*.07,-.01,z],[.3,.25,.055],s>0?0x2c5f9a:orange,80+i,s>0?'САЛФЕТКИ':'УКЛАДКА  УБ-4',false,'fixed')
    }else{
      vent(b,[-w*.12,.01,z],Math.min(.34,w*.5),.19,true)
      rail(b,[w*.34,0,z],.27,.055)
    }
  })
}

function corners(b:Build,mid:number,len:number,mark:(name:string,p:XYZ)=>void){
  const step=len/6
  // One shared diagonal supports the covers, the lamps and the consoles.
  for(const s of pair)b.face([s*.597,.752,mid],new Vector3(-s*.379,-.339,0).normalize(),Z,()=>{
    for(let i=0;i<6;i++){
      const y=(i-2.5)*step,text=String((s>0?302:311)+i)
      b.at([0,y,0],()=>panel(b,.496,step-.008,enamel,.022,.044))
      if(i%2===0){
        // Fluorescent lamp in a steel tray. The ribbed cover is the light.
        b.fitting('Caged lamp',[0,y,0],.34,.5,()=>lamp(b,text,i+20))
      }else if(s>0){
        b.fitting('Corner console '+i,[0,y,0],.44,.63,()=>{
          console(b,i>>1===1?0:i>>1===0?1:2)
          if(i===5)mark('comms',[-.042,-.1,.061])
          if(i===3){mark('power a',[-.058,-.226,.058]);mark('power b',[.116,-.226,.058])}
        })
      }else{
        b.fitting('Corner air grille '+i,[0,y,0],.44,.63,()=>{
          if(i===3){
            // Smoke detector and a stowed fire-port cover
            cover(b,[0,.12,.034],.21,.21,.016,0xc9ccc6,'metal',.012)
            b.disc([0,.12,.055],.071,.045,0xdedbd0,'polymer',30)
            b.disc([0,.12,.083],.05,.014,0xc9c6bb,'polymer',26)
            b.detail(()=>{
              for(let k=0;k<16;k++)b.at([0,.12,.071],()=>b.box([.071,0,0],[.004,.011,.01],m.black,'rubber'),[0,0,TAU*k/16])
              b.disc([0,.12,.0905],.006,.002,0xd24a32,'polymer',9)
              tag(b,[0,.032,.0344],.14,.018,'ДАТЧИК  ДЫМА','#c6c9c3')
              for(const u of pair)for(const v of pair)pin(b,u*.09,.12+v*.09,.034,.0045)
            })
            strap(b,[-.19,-.1,.021],[.19,-.1,.021]);strap(b,[-.19,-.19,.021],[.19,-.19,.021])
          }else{
            cover(b,[0,.03,.03],.27,.4,.012,0xd8d8cf,'paint',.01)
            vent(b,[0,.03,.0302],.2,.33,true)
            cage(b,[0,.03,0],.235,.35,.064,7,.03)
            b.detail(()=>number(b,.12,-.245,.0213,text,i+30))
          }
          b.detail(()=>{for(const u of pair)for(const v of pair)keeper(b,u*.17,v*(step/2-.06),.0213,0)})
        })
      }
    }
    b.fitting('Frame brackets',[0,0,0],.5,len,()=>{
      for(let k=1;k<6;k++)gusset(b,[s*.13,(k-3)*step,.039],.17,.12,s>0?Math.PI/2:-Math.PI/2)
    })
  })
}

function ceiling(b:Build,mid:number,len:number,crown:number){
  const step=len/7
  b.face([0,crown,mid],Y.clone().negate(),Z,()=>{
    for(let i=0;i<7;i++){
      const y=(i-3)*step,q=new Random(6200+i)
      b.fitting('Ceiling panel '+i,[0,y,0],.85,step,()=>{
        panel(b,.85,step-.008,i%2?enamel:0xdedfda,.025,.044)
        b.detail(()=>{
          for(const s of pair)for(const k of pair){
            keeper(b,s*.31,k*(step/2-.05),.0213)
            if(i%3)sockets(b,s*.25,k*.13,.0213,k>0)
          }
          number(b,.33,.05,.0213,String(321+i),i+60)
        })
        if(i%3===0){
          cover(b,[-.02,0,.034],.41,.25,.014,0xc7c7bf,'metal',.012)
          vent(b,[-.02,0,.0342],.36,.2,true)
          strap(b,[-.34,-step*.36,.021],[.34,-step*.36,.021])
        }else{
          const rows=i===2||i===5?[-.17,.02,.17]:[-.12,.12]
          for(const u of rows)strap(b,[-.34,u,.021],[.27,u,.021])
          if(i===2)pouch(b,[-.05,-.07,.021],[.3,.19,.05],0xd6d2c1,41,'ВАТНЫЕ ПАЛОЧКИ',false,'fixed')
          if(i===4)b.detail(()=>{
            pen(b,[-.1,.1,.043],m.black,.1);pen(b,[-.12,.135,.043],0x9d2d22,-.05,true)
            b.box([-.092,.116,.031],[.019,.066,.023],m.iron,'rubber')
            b.box([-.092,.116,.05],[.019,.066,.004],m.tape,'soft')
          })
          if(i===1)hank(b,[-.08,.062,.026],.16,.062,5,0xdedacb,q.seed%977,.0034,.005)
        }
      })
    }
  })
}

function deck(b:Build,bottom:number,mark:(name:string,p:XYZ)=>void){
  b.face([0,-bottom,.024],Y,Z,()=>{
    for(const x of [-.423,.423])b.box([x,0,.033],[.071,3.57,.087],m.iron,'metal')
    b.box([0,0,.182],[1.037,3.688,.236],0x9b8c70,'metal',.022)
    const step=3.644/8
    for(let i=0;i<8;i++){
      const y=(i-3.5)*step
      b.fitting('Deck panel '+i,[0,y,.314],1,step,()=>{
        b.box([0,0,-.006],[.99,step-.006,.05],felt,'soft',.009)
        cover(b,[0,0,.0215],.94,step-.05,.006,tan[i%3],'paint',.007)
        b.detail(()=>{
          for(const s of pair)for(const k of pair){
            keeper(b,s*.42,k*(step/2-.055),.0215)
            b.disc([s*.3,k*(step/2-.05),.0222],.0075,.0025,m.tungsten,'metal',8)
          }
          if(![2,3].includes(i))number(b,i%2?.34:-.34,.02,.0215,String(101+i),i+70)
        })
        if(i===0||i===6){
          for(const k of pair)strap(b,[-.3,k*.1,.021],[.26,k*.1,.021])
          sockets(b,.32,-.06,.0216)
        }else if(i===1||i===7){
          // Slatted return-air grille in its red-brown frame
          b.box([-.12,0,.0225],[.5,.31,.01],bakelite,'polymer',.004)
          b.box([-.12,0,.026],[.44,.25,.006],m.black,'rubber')
          for(let k=0;k<11;k++)b.at([-.12+(k-5)*.039,0,.0305],()=>b.box([0,0,0],[.021,.248,.004],0x8e5a42,'polymer'),[0,.35,0])
          b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,-.12+s*.235,k*.14,.0275,.005)})
          rail(b,[.3,0,.021],.3,.05)
        }
      })

    }
    b.fitting('Vibration platform',[0,-.455,.334],.7,.5,()=>{
      platform(b)
      mark('platform',[.09,.025,.1825]);mark('sensor',[.235,.094,.114])
    })
    b.fitting('Deck stowage',[0,.46,.334],.95,.86,()=>{
      const left=new Restraints(b)
      pouch(b,[-.2,.02,0],[.42,.5,.19],orange,51,'УКЛАДКА ГРУЗОВАЯ',false,'fixed')
      for(const y of [.13,-.13])left.strap([-.45,y,.01],[.05,y,.01],.027,0xb8b49f,y>0?.7:.3)
      const right=new Restraints(b)
      pouch(b,[.26,.15,0],[.3,.27,.13],0x38424c,52,'КАБЕЛИ',true,'fixed')
      pouch(b,[.27,-.17,0],[.28,.3,.11],0xe5e1d3,53,'БЕЛЬЁ',false,'fixed')
      for(const y of [.15,-.17])right.strap([.09,y,.01],[.44,y,.01],.022,dacron,.5)
    })
    ends(b)
    for(const s of pair){
      b.rod([s*.479,-1.77,.371],[s*.479,1.776,.371],.0125,m.aluminum,'metal',12)
      for(let k=0;k<6;k++)b.box([s*.479,-1.7+k*.682,.348],[.03,.034,.035],m.nickel,'metal',.004)
    }
  })

}

// Eight inclined plates close the gap between the panels and the round
// hatch frame. They carry the valve, gauge and wiring for the hatch.
function endWall(b:Build,edge:XYZ[],next:XYZ[],side:number){
  type Rise=(x:number,y:number)=>number
  const spot=(i:number,run:(w:number,upright:number,rise:Rise)=>void)=>{
    const corners=[edge[i],edge[(i+1)%8],next[(i+1)%8],next[i]].map(p=>new Vector3(...p))
    const mid=corners.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(.25)
    const up=corners[2].clone().add(corners[3]).sub(corners[0]).sub(corners[1])
    const n=corners[1].clone().sub(corners[0]).cross(up).normalize()
    if(n.dot(mid.clone().setZ(0))>0)n.negate()
    if([0,1,7].includes(i))up.negate()
    // The four corners of a plate do not share a plane. Height of the
    // folded sheet over the mean plane, for parts away from the middle.
    const v=up.clone().normalize(),u=v.clone().cross(n)
    const flat=corners.map(p=>{const q=p.clone().sub(mid);return new Vector3(q.dot(u),q.dot(v),q.dot(n))})
    const rise:Rise=(x,y)=>{
      const [a,c,e,f]=flat
      const beyond=(e.x-a.x)*(y-a.y)-(e.y-a.y)*(x-a.x),same=(e.x-a.x)*(c.y-a.y)-(e.y-a.y)*(c.x-a.x)
      const normal=(beyond*same>0?c:f).clone().sub(a).cross(e.clone().sub(a))
      return a.z-(normal.x*(x-a.x)+normal.y*(y-a.y))/normal.z
    }
    // Turn of an instrument on the side plates that keeps its text level.
    const upright=-Math.sign(up.clone().cross(n).y)*Math.PI/2
    b.fitting('End plate '+side+' '+i,[0,0,0],.01,.01,()=>b.face(mid.toArray(),n,up.normalize(),()=>run(corners[0].distanceTo(corners[1]),upright,rise)))
  }
  spot(0,(_,__,rise)=>{
    b.at([0,.03,rise(0,.03)],()=>bulkheadPlugs(b,side>0?5:4))
    for(const s of pair)b.at([s*.29,-.02,rise(s*.29,-.02)],()=>stickers(b,side>0?(s>0?[3,8]:[11,14]):(s>0?[1,6]:[9,12]),.095))
  })
  for(const i of [1,7])spot(i,(w,_,rise)=>{
    b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,s*(w/2-.03),k*.08,rise(s*(w/2-.03),k*.08),.007)})
    strap(b,[-w*.36,-.06,rise(-w*.36,-.06)],[w*.36,-.06,rise(w*.36,-.06)],.018)
  })
  for(const i of [2,6])spot(i,(_,turn,rise)=>{
    // On the side facets, the mounting face slopes away from the
    // centreline. Seat the instrument and its legends in that plane.
    const near=Math.sign(turn)
    const level=(x:number,y:number,run:()=>void)=>{
      const z=rise(x,y),d=.001
      const normal=new Vector3(z-rise(x+d,y),z-rise(x,y+d),d).normalize()
      b.face([x,y,z],normal,new Vector3(-Math.sin(turn),Math.cos(turn),0),run)
    }
    if((i===2)===(side<0)){
      level(near*.42,.01,()=>handwheel(b,[0,0,0],.042,'КЛАПАН  КВД',.3))
      level(near*.235,-.049,()=>manometer(b,[0,0,0],.05,.745,{unit:'мм рт.ст.',top:1000,name:'ДАВЛЕНИЕ'}))
      for(let k=0;k<2;k++)level(-near*(.3+k*.1),.01,()=>stickers(b,[(side<0?4:13)+k*2]))
    }else{
      level(near*.36,0,()=>driveCover(b))
      for(let k=0;k<3;k++){
        const x=-near*(.2+k*.07)
        level(x,.02,()=>connector(b,[0,0,0],.019,k===1?'steel':'green'))
        b.detail(()=>level(x,-.024,()=>tag(b,[0,0,.0006],.045,.014,'ХР'+(21+k),'#d9d6c9')))
      }
    }
    b.detail(()=>{for(const s of pair)for(const k of pair)pin(b,s*.5,k*.077,rise(s*.5,k*.077),.007)})
  })
  for(const i of [3,5])spot(i,()=>{
    for(const k of pair)b.box([k*.1,0,.004],[.024,.2,.024],m.aluminum,'metal')
    b.detail(()=>{for(const k of pair)for(const j of pair)pin(b,k*.1,j*.08,.016,.006)})
  })
  spot(4,()=>{
    cover(b,[0,0,.012],.62,.2,.018,0xaeb1a8,'metal',.014)
    b.detail(()=>{
      for(let k=0;k<4;k++)for(const j of pair)pin(b,(k-1.5)*.19,j*.082,.012,.0065)
      tag(b,[.18,.0,.0125],.14,.032,side<0?'МИМ1   ЛЮК 1':'МИМ1   ЛЮК 2','#d9d6c9')
    })
    strap(b,[-.26,0,.013],[.06,0,.013])
  })
}

// Emergency gear in the two pockets between the floor and the hatches.
function ends(b:Build){
  b.fitting('Fire extinguisher',[.02,-2.03,.16],.6,.3,()=>{
    b.rod([-.2,0,0],[.12,0,0],.062,0xb92c1f,'paint',24)
    b.sphere([.12,0,0],[.045,.062,.062],0xb92c1f);b.sphere([-.2,0,0],[.03,.062,.062],0xb92c1f)
    b.rod([-.07,0,0],[-.02,0,0],.0632,0xe2b02c,'paint',24)
    b.rod([.15,0,0],[.2,0,0],.021,m.nickel,'metal',12)
    b.box([.215,0,.02],[.05,.036,.06],m.gun,'metal')
    b.cable([[.24,0,.03],[.28,.02,.05],[.27,.075,.05],[.2,.095,.03],[.05,.1,.01],[-.08,.095,.0]],.0105,m.black,'rubber',40,9)
    b.rod([-.08,.095,0],[-.2,.092,0],.017,0x24272a,'polymer',12)
    for(const x of [-.14,.06]){
      b.box([x,0,-.085],[.03,.15,.16],m.aluminum,'metal')
      b.rod([x-.011,0,0],[x+.011,0,0],.0665,0x3a4146,'soft',24)
      b.box([x,-.03,.062],[.03,.04,.012],m.nickel,'metal')
    }
    b.detail(()=>{b.at([.01,0,.0628],()=>tag(b,[0,0,0],.05,.022,'ОКР-1','#e9e6da'),[0,0,Math.PI]);b.disc([.2,-.03,.03],.014,.006,m.silver,'metal',14)})
  })
  b.fitting('Emergency breathing mask',[-.03,2.045,.13],.55,.3,()=>{
    b.rod([-.19,0,0],[.15,0,0],.088,0x8a9670,'soft',28)
    for(const x of [-.19,.15])b.rod([x-.012,0,0],[x+.012,0,0],.0915,0x6f7b58,'soft',28)
    for(const x of [-.1,.06]){
      b.rod([x-.013,0,0],[x+.013,0,0],.0905,0xb8ab86,'soft',28)
      b.box([x,-.02,.09],[.034,.045,.01],m.nickel,'metal')
      b.box([x,0,-.1],[.034,.1,.07],m.aluminum,'metal')
    }
    b.cable([[-.1,0,.09],[-.09,0,.125],[-.02,0,.138],[.05,0,.125],[.06,0,.09]],.008,0xb8ab86,'soft',14,6)
    b.detail(()=>b.at([-.02,0,0],()=>tag(b,[0,0,.089],.09,.022,'ИПК-1М','#e4e0d0','#23281f'),[.44,0,0]))
  })
}

// Service lines in the open channel between the deck and the walls.
function gutters(b:Build,start:number,end:number){
  for(const s of pair)b.face([s*.62,-.775,(start+end)/2],new Vector3(-s,1,0).normalize(),Z,()=>{
    const h=(end-start)/2
    b.fitting('Deck channel',[0,0,0],.2,2*h,()=>{
      b.rod([s*.055,-h+.05,.034],[s*.055,h-.05,.034],.026,s>0?0x9aa8a2:0xb8b8b0,'paint',14)
      for(const k of pair){
        b.rod([s*.055,k*(h-.05),.034],[s*.055,k*(h-.068),.034],.037,m.nickel,'metal',16)
        b.sphere([s*.055,k*(h-.05),.03],[.026,.03,.026],s>0?0x9aa8a2:0xb8b8b0)
        b.rod([s*.055,k*(h-.03),.028],[s*.055,k*(h-.01),-.05],.024,s>0?0x9aa8a2:0xb8b8b0,'paint',14)
      }
      for(let k=0;k<4;k++)b.cable(Array.from({length:11},(_,i):XYZ=>i%10?[-s*(.012+.0155*k)+.006*Math.sin(i*2.1+k),-h+.05+(h-.05)*(i-1)/4,.034+.008*Math.cos(i*1.7+k*2)]:[-s*(.012+.0155*k),(i?1:-1)*(h+.005),-.045]),.0072,[dacron,0xc9c6b8,0x59646c,dacron][k],'rubber',26,6)
      for(let i=0;i<7;i++){
        const y=(i-3)*.66
        b.box([0,y,.024],[.19,.022,.05],m.aluminum,'metal',.004)
        b.detail(()=>{for(const k of pair)pin(b,k*.082,y,.049,.005)})
      }
      b.detail(()=>{for(let i=0;i<4;i++)tag(b,[s*.055,-1.6+i*1.05,.0604],.018,.07,s>0?'В':'К','#4f8fb5')})
    })
  })

}

// Leads run from the real sockets of one unit to those of the next.
function supplies(b:Build,plugs:Map<string,Point>){
  const run=(from:string,to:string,via:XYZ[],r:number,tint:Paint,n=30)=>{
    const a=plugs.get(from),c=plugs.get(to)
    if(!a||!c)throw Error('Missing socket '+from+' / '+to)
    const out=(p:Point,k:number)=>p.p.clone().addScaledVector(p.n,k).toArray()
    b.cable([out(a,.03),out(a,.062),...via,out(c,.062),out(c,.03)],r,tint,'rubber',n,7)
    for(const p of [a,c])b.rod(out(p,.03),out(p,.062),r*1.75,m.gun,'rubber',8)
  }
  run('cold','power a',[[.675,.42,-.47],[.655,.5,-.35],[.63,.575,-.18],[.585,.6,.02]],.0065,dacron)
  run('desk','power b',[[.7,-.12,.89],[.69,.08,.955],[.68,.36,.94],[.66,.5,.75],[.6,.59,.5]],.005,0x3a4046)
  run('warm','socket -1 1',[[-.672,.265,-1.5],[-.655,.12,-1.512],[-.66,-.12,-1.5],[-.655,-.3,-1.44],[-.66,-.4,-1.33]],.0062,dacron)
  run('glovebox','socket -1 3',[[-.6,-.39,.62],[-.625,-.44,.7],[-.66,-.45,.72]],.0055,dacron,20)
  run('platform','socket -1 2b',[[-.2,-.36,-.42],[-.33,-.45,-.47],[-.44,-.52,-.56],[-.505,-.555,-.7],[-.56,-.56,-.82],[-.66,-.5,-.93]],.005,dacron)
}
