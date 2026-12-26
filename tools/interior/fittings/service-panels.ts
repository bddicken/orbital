import {Color,Matrix4} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {bearing,engrave,scaleFace,scales,selectorFace,type Meter} from './engraving'
import {cover,metal as m} from './mechanical'
import {cap,dash,head,spot,stud,wire} from './small'
import {digits} from './digits'

// Control and instrument panels of the Russian segment, after photographs
// of the air conditioner, power and hatch panels in Zvezda and Nauka
// (ISS018-E-009980, S118-E-09248): a flat face with engraved lettering,
// bright handles and captive screws, cream keys, small lamps and tumbler
// switches. Every kind has its own mixture of parts.
const sides=[-1,1],cream=0xe2dcc6,amber=0xe8a92c,green=0x6fc24a,scarlet=0xe04a2a

/** One bank of controls, drawn about its own centre on the panel face. */
interface Row {weight:number;min:number;draw:(w:number,h:number)=>void}
type Style={paint:number;finish?:'paint'|'metal'}
const styles:Record<string,Style>={
  steel:{paint:0xb9bbb7},ivory:{paint:0xd3ccb6},sage:{paint:0x93a58f},sky:{paint:0xa3b4ba},slate:{paint:0x8d979a},
}

const spread=(n:number,w:number)=>Array.from({length:n},(_,i)=>(i-(n-1)/2)*w/n)
const fit=(w:number,pitch:number,least=1,most=9)=>Math.max(least,Math.min(most,Math.round(w/pitch)))

// Grip on the edge of a knob, as a ridge with two faces.
function rib(b:Build,r:number,low:number,high:number,w:number,color:Paint){
  b.quad([r,-w/2,low],[r+w*.5,0,low],[r+w*.5,0,high],[r,-w/2,high],color,'polymer')
  b.quad([r+w*.5,0,low],[r,w/2,low],[r,w/2,high],[r+w*.5,0,high],color,'polymer')
}
function lamp(b:Build,x:number,y:number,color:number,lit:boolean,r=.0038){
  stud(b,[x,y,0],r*1.5,.0024,0x54585a,'metal',10,.86)
  stud(b,[x,y,.002],r,.0032,lit?color:0x3a4240,lit?'lamp':'polymer',10,.55)
  if(lit)b.signal([x,y,.0056],r*.9,color)
}
/** Cream push key in a dark tray, latched in or standing proud. */
function key(b:Build,x:number,y:number,w:number,h:number,text:string,on=false,color=cream){
  cap(b,[x,y,.0006],w,h,on?.0062:.0098,color,'polymer',.0016)
  b.detail(()=>engrave(b,[x,y+(on?.18*h:0),on?.0071:.0107],text,color,Math.min(.0078,h*.36),w*.84))
  if(on)cap(b,[x,y-h*.22,.0066],w*.42,h*.13,.001,green,'paint',.0003)
}
function tumbler(b:Build,x:number,y:number,on:boolean,guard=false,r=.0058){
  // Hex nut, threaded bush and a bat handle with a bright tip.
  stud(b,[x,y,0],r*1.5,.0035,m.nickel,'metal',6,.93)
  const d=on?1:-1
  b.rod([x,y,.002],[x,y+d*.0062,.0215],r*.42,m.aluminum,'metal',7)
  b.rod([x,y+d*.0052,.0178],[x,y+d*.0074,.0252],r*.66,m.silver,'metal',9)
  b.detail(()=>{
    stud(b,[x,y,.0033],r*.98,.0036,m.silver,'metal',10,.8)
    spot(b,[x,y,.0071],r*.62,m.black,'rubber',8)
  })
  if(!guard)return
  for(const s of sides)cap(b,[x+s*r*2.1,y,0],.0022,r*6.2,.019,0xa93a28,'paint',.0005)
  b.at([x,y+r*3,.019],()=>{
    cover(b,[0,r*2.1,.0012],r*4.5,r*4.4,.0021,0xb23c29,'paint',.002)
    b.rod([-r*2.3,0,0],[r*2.3,0,0],.0021,m.nickel,'metal',7)
  },[1.12,0,0])
}
/** Beaked rotary switch over its engraved positions. */
function rotary(b:Build,x:number,y:number,r:number,names:string[],position:number,paint:Paint){
  let turn=0
  b.detail(()=>{turn=selectorFace(names,paint,b,[x,y,.0004],r)(position)})
  b.at([x,y,0],()=>{
    stud(b,[0,0,0],r,.0045,0x24282a,'polymer',20,.9)
    stud(b,[0,0,.0042],r*.62,.0125,0x1c1f21,'polymer',14,.9)
    cap(b,[0,r*.12,.0042],r*.46,r*1.76,.0155,0x1c1f21,'polymer',.0022)
    dash(b,0,r*.64,.0201,.0019,r*.52,0xe9e7dc,'paint')
    b.detail(()=>{for(let i=0;i<18;i++){
      const a=TAU*i/18
      b.at([0,0,0],()=>rib(b,r*.96,0,.0043,r*.1,0x33383a),[0,0,a])
    }})
  },[0,0,turn])
  b.detail(()=>{for(let i=0;i<names.length;i++){
    const a=Math.PI/2+(i-(names.length-1)/2)*-Math.min(.62,3.9/names.length)
    b.at([x,y,.0005],()=>dash(b,r*1.12,0,0,r*.2,.0011,0x1d2123,'paint'),[0,0,a])
  }})
}
const disc=(b:Build,z:number,r:number,sides:number,tint:Paint,finish:'print'|'instrumentGlass',rect?:[number,number,number,number])=>{
  // A round piece of a square printed scale.
  const id=b.batch(finish),first=id.positions.length/3,o=b.point([0,0,0]),n=b.point([0,0,1]).sub(o).normalize(),c=new Color(tint)
  id.pieces.push({vertex:first,index:id.indices.length})
  for(let i=0;i<sides;i++){
    const a=TAU*i/sides,x=Math.cos(a),y=Math.sin(a),v=b.point([x*r,y*r,z])
    id.positions.push(v.x,v.y,v.z);id.normals.push(n.x,n.y,n.z);id.colors.push(c.r,c.g,c.b)
    id.uv.push(rect?rect[0]+(.5+x*.5)*rect[2]:0,rect?rect[1]+(.5-y*.5)*rect[3]:0)
    if(i>1)id.indices.push(first,first+i-1,first+i)
  }
}
/** Moving-coil or aneroid indicator with a real pointer behind glass. */
export function meter(b:Build,x:number,y:number,size:number,kind:Meter,value:number){
  const round='round' in scales[kind]
  b.at([x,y,0],()=>{
    const r=size/2
    if(round){
      // Turned bezel. The scale lies at the bottom of a shallow well.
      const lathe=[[1,0],[1,.006],[.96,.0098],[.89,.0105],[.85,.0088],[.84,.004]]
      b.loft(lathe.map(([d,z])=>Array.from({length:28},(_,i):XYZ=>[d*r*Math.cos(TAU*i/28),d*r*Math.sin(TAU*i/28),z])),0x3a3e40,'metal')
      disc(b,.0041,r*.845,28,0xffffff,'print',scaleFace(kind))
      b.detail(()=>disc(b,.0086,r*.85,24,0xffffff,'instrumentGlass'))
    }else{
      cap(b,[0,0,0],size,size,.0105,0x25292b,'polymer',.002)
      b.decal([0,size*.065,.0107],size*.87,size*.78,scaleFace(kind))
      cap(b,[0,-size*.41,.0104],size*.93,size*.12,.0032,0x25292b,'polymer',.001)
      b.detail(()=>{
        for(const s of sides){
          cap(b,[s*size*.465,size*.05,.0104],size*.04,size*.86,.0032,0x25292b,'polymer',.0006)
          head(b,s*size*.4,-size*.41,.0136,.0026,s)
        }
        cap(b,[0,size*.475,.0104],size*.93,size*.035,.0032,0x25292b,'polymer',.0006)
        stud(b,[0,-size*.41,.0136],.0036,.0016,m.gun,'polymer',9,.8)
        b.quad([-size*.45,-size*.34,.0134],[size*.45,-size*.34,.0134],[size*.45,size*.46,.0134],[-size*.45,size*.46,.0134],0x7b9596,'instrumentGlass')
      })
    }
    const z=round?.0058:.0119,scale=round?.845:.87,cy=round?0:size*(.065-.235*.78)
    b.at([0,cy,z],()=>{
      b.quad([-r*.13,-.0009,0],[r*scale*(round?.68:.92),-.0003,0],[r*scale*(round?.68:.92),.0003,0],[-r*.13,.0009,0],round?0x8c1f14:0x15181a,'paint')
      stud(b,[0,0,-.0004],r*.075,.0016,m.gun,'metal',9,.8)
    },[0,0,bearing(kind,value)])
  })
}
/** Circular connector on a square flange, open or capped on a chain. */
function connector(b:Build,x:number,y:number,r:number,pins:number,capped:boolean){
  b.at([x,y,0],()=>{
    cap(b,[0,0,0],r*2.5,r*2.5,.0022,m.nickel,'metal',.0006)
    const n=16,ring=(d:number,z:number)=>Array.from({length:n},(_,i):XYZ=>[d*r*Math.cos(TAU*i/n),d*r*Math.sin(TAU*i/n),z])
    if(capped){
      b.loft([ring(1.04,.002),ring(1.04,r*.92),ring(.96,r*1.02),ring(.001,r*1.04)],0x8c8f8a,'metal')
      b.detail(()=>{
        for(let i=0;i<n;i++)b.at([0,0,0],()=>rib(b,r*1.02,.004,r*.8,.0017,m.tungsten),[0,0,TAU*(i+.5)/n])
        stud(b,[0,0,r*1.03],r*.24,.0026,m.silver,'metal',8)
        b.cable([[0,0,r*1.12],[r*.8,-r*.45,r*1.42],[r*1.5,-r*1.1,r*.8],[r*1.02,-r*1.04,.0016]],.0009,m.silver,'metal',8,4)
      })
    }else{
      b.loft([ring(1,.002),ring(1,r*.94),ring(.94,r),ring(.8,r),ring(.78,r*.94),ring(.78,.0035)],m.aluminum,'metal')
      spot(b,[0,0,.0037],r*.79,0x2a2623,'rubber',n)
      b.detail(()=>{
        for(let i=0;i<pins;i++){
          const a=TAU*i/(pins-1),d=i===pins-1?0:r*.5
          stud(b,[d*Math.cos(a),d*Math.sin(a),.0037],r*.085,.0045,0xd9bd7c,'metal',5,.7)
        }
        cap(b,[0,r*.86,r*.3],r*.2,r*.16,r*.72,m.silver,'metal',.0002)
      })
    }
    b.detail(()=>{for(const i of sides)for(const j of sides)head(b,i*r*1.03,j*r*1.03,.0022,.0021,i+j)})
  })
}
// A short service cable between two sockets, tied back with a numbered tag.
function jumper(b:Build,from:number,to:number,y:number,r:number,serial:number){
  const color=[m.ceramic,0x2c2f31,0x4f5a54][serial%3],drop=.036+.011*(serial%3),t=to-from
  for(const x of [from,to]){
    b.rod([x,y,r*.9],[x,y,r*.9+.019],r*.86,m.nickel,'metal',14)
    b.rod([x,y,r*.9+.018],[x,y-.004,r*.9+.034],r*.62,0x3b3f41,'rubber',12)
  }
  const z=r*.9+.031
  b.cable([[from,y-.002,z-.004],[from+t*.01,y-.013,z+.011],[from+t*.16,y-drop*.75,z+.014],[(from+to)/2,y-drop,z+.004],[to-t*.16,y-drop*.75,z+.014],[to-t*.01,y-.013,z+.011],[to,y-.002,z-.004]],r*.38,color,'rubber',24,8)
  b.detail(()=>{
    for(const x of [from,to])for(let i=0;i<3;i++)b.rod([x,y,r*.95+i*.005],[x,y,r*.95+i*.005+.0026],r*.93,m.silver,'metal',12)
    b.at([(from+to)/2,y-drop,z+.004+r*.4],()=>{
      b.box([0,0,0],[.036,.0125,.0016],0xe9e6d8,'soft')
      engrave(b,[0,0,.001],'Ж'+(10+serial%80)+'-'+(1+serial%3),0xe9e6d8,.0095,.033)
    })
  })
}
function breaker(b:Build,x:number,y:number,w:number,h:number,rating:string,on:boolean){
  // Circuit breaker with a rocking bat in a moulded black well.
  cap(b,[x,y,0],w,h,.0085,0x23272a,'polymer',.0016)
  b.at([x,y,.0082],()=>{
    cap(b,[0,0,0],w*.5,h*.36,.0125,on?0xe5e0cf:0xc85a32,'polymer',.0015)
    b.detail(()=>engrave(b,[0,0,.0128],rating,on?0xe5e0cf:0xc85a32,.0068,w*.44))
  },[on?-.36:.36,0,0])
  b.detail(()=>{
    dash(b,x,y+h*.4,.0087,w*.5,.0015,0xe5e2d5,'paint')
    for(const s of sides)head(b,x+s*w*.34,y-h*.42,.0086,.0019,s)
  })
}
function fuse(b:Build,x:number,y:number,r:number){
  stud(b,[x,y,0],r*1.3,.0032,m.nickel,'metal',6,.94)
  stud(b,[x,y,.003],r,.0125,0x2b2421,'polymer',14,.86)
  b.detail(()=>{
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      b.at([x,y,0],()=>rib(b,r*.97,.0035,.0138,r*.13,0x43362f),[0,0,a])
    }
    b.at([x,y,.0157],()=>dash(b,0,0,0,r*1.25,.0017,m.black,'rubber'),[0,0,x*90])
  })
}
function jack(b:Build,x:number,y:number,color:number){
  stud(b,[x,y,0],.0062,.0046,color,'polymer',10,.82)
  spot(b,[x,y,.0048],.0024,m.black,'rubber',8)
}
/** Cast handwheel on a valve spindle, with its line and unions. */
function valve(b:Build,x:number,y:number,r:number,w:number,color:number){
  b.at([x,y,0],()=>{
    b.rod([-w/2,0,.013],[w/2,0,.013],.0075,m.aluminum,'metal',12)
    b.box([0,0,.0125],[r*.95,r*.72,.025],0x7d8583,'metal',.004)
    for(const s of sides){
      b.rod([s*r*.48,0,.013],[s*(r*.48+.012),0,.013],.0118,m.nickel,'metal',6)
      b.rod([s*(w/2-.014),0,.013],[s*w/2,0,.013],.0112,m.nickel,'metal',6)
    }
    b.rod([0,0,.024],[0,0,.0475],.0058,m.silver,'metal',10)
    wire(b,[0,0,.0465],r*.83,r*.135,color,'paint',30,8)
    b.detail(()=>{
      for(let i=0;i<5;i++){
        const a=TAU*i/5+.3
        b.rod([0,0,.0455],[r*.8*Math.cos(a),r*.8*Math.sin(a),.0465],r*.075,color,'paint',6)
      }
      stud(b,[0,0,.044],r*.24,.0072,color,'paint',12)
      stud(b,[0,0,.0512],.0046,.0032,m.silver,'metal',6)
      for(const i of sides)for(const j of sides)head(b,i*r*.38,j*r*.27,.0249,.0029,i)
    })
  })
}
export function grille(b:Build,w:number,h:number,tint:Paint=0xc9c8bd){
  // Stamped return grille: sloping vanes in front of a dark filter.
  cap(b,[0,0,0],w,h,.0035,0x848b8b,'metal',.001)
  b.quad([-w/2+.007,-h/2+.007,.0038],[w/2-.007,-h/2+.007,.0038],[w/2-.007,h/2-.007,.0038],[-w/2+.007,h/2-.007,.0038],0x15181a,'rubber')
  const n=Math.max(3,Math.min(22,Math.round((h-.016)/.0125))),step=(h-.016)/n
  for(let i=0;i<n;i++){
    const y=step*(i-(n-1)/2)
    b.quad([-w/2+.007,y-step*.44,.0118],[w/2-.007,y-step*.44,.0118],[w/2-.007,y+step*.36,.0042],[-w/2+.007,y+step*.36,.0042],tint,'paint')
    b.quad([-w/2+.007,y-step*.52,.0106],[w/2-.007,y-step*.52,.0106],[w/2-.007,y-step*.44,.0118],[-w/2+.007,y-step*.44,.0118],new Color(tint).multiplyScalar(.84),'paint')
  }
  const bars=Math.max(2,Math.round(w/.13)+1)
  for(let i=0;i<bars;i++)cap(b,[(i/(bars-1)-.5)*(w-.012),0,.003],.007,h-.006,.0102,0xaeb0a6,'metal',.0012)
  b.fitting('Grille',[0,0,.013],w,h,()=>b.at([0,0,-.013],()=>b.detail(()=>{for(let i=0;i<bars;i++)for(const s of sides)head(b,(i/(bars-1)-.5)*(w-.012),s*(h/2-.011),.0132,.0027,i+s)})))
}

const commands=['НАСОС 1','НАСОС 2','ВЕНТ 1','ВЕНТ 2','ОСВЕЩ','ОБОГРЕВ','КЛАПАН','РЕЗЕРВ','ДАТЧИКИ','СВЯЗЬ','ТВ','ЗАПИСЬ','МАГИСТР 1','МАГИСТР 2','ПОДКАЧКА','ОСУШКА','ФИЛЬТР','ПИТАНИЕ']
// The sign tells which lamps may be lit: + burns green in normal work,
// ~ is a reminder in amber, and - stays dark until something is wrong.
const states=['+НОРМА','+РАБОТА','-ПЕРЕГРЕВ','+РЕЗЕРВ','-АВАРИЯ','+ПИТАНИЕ','~ФИЛЬТР','+СЕТЬ А','-УТЕЧКА','+СЕТЬ Б','~УРОВЕНЬ','+НАСОС','-ДАВЛЕНИЕ','+ВЕНТ','+ОБОГРЕВ','~РУЧН УПР','+АВТОМАТ','-ОБРЫВ']
// Legend windows by meaning. Emergencies stay dark on a healthy station,
// green ones report what is running and a few amber ones ask for notice.
const alarms=['ПОЖАР','ДЫМ','РАЗГЕРМЕТИЗАЦИЯ','АММИАК']
const cautions=['НЕТ ПИТАНИЯ','ПАДЕНИЕ ДАВЛ','ОТКАЗ ВЕНТ','ОТКАЗ НАСОСА','НЕТ СВЯЗИ','ПЕРЕГРЕВ','CO₂ ВЫСОК','ФИЛЬТР ЗАБИТ','ЛЮК ОТКРЫТ']
const reports=['НАСОС ВКЛ','ВЕНТ ВКЛ','РЕЗЕРВ ВКЛ','СВЯЗЬ ЕСТЬ','ОСВЕЩ ВКЛ','ОБОГРЕВ ВКЛ','АВТОМАТ']
const circuits=['ОСВЕЩ','ВЕНТ','СВЯЗЬ','РОЗЕТКИ','НАСОС','НАГРЕВ','ПРИБОРЫ','КАМЕРЫ','РЕЗЕРВ']

function assemble(b:Build,w:number,h:number,mode:number,serial:number,style:Style,wired:boolean|'top'){
  const paint=style.paint,write=(x:number,y:number,text:string,limit:number,size=.0085,z=.0005)=>
    b.detail(()=>engrave(b,[x,y,z],text,paint,size,limit))
  const at=(k:number,list:string[])=>list[(serial+k)%list.length]
  const hot=(k:number)=>(serial*7+k*5)%11
  const lamps=(rows=1):Row=>({weight:.8*rows,min:.027*rows,draw:(W,H)=>{
    const n=fit(W,.052,2,9),dy=H/rows
    for(let j=0;j<rows;j++)for(const [i,x] of spread(n,W).entries()){
      const k=i+j*n,y=(rows-1)/2*dy-j*dy,name=at(k,states),tone=name[0]
      lamp(b,x,y-dy*.17,tone==='-'?scarlet:tone==='~'?amber:green,tone==='+'&&hot(k)<8||tone==='~'&&hot(k)===5)
      write(x,y+dy*.2,name.slice(1),W/n*.94,Math.min(.0074,dy*.3))
    }
  }})
  const toggles=(guards=false):Row=>({weight:1.7,min:.056,draw:(W,H)=>{
    const n=fit(W,.05,2,9)
    for(const [i,x] of spread(n,W).entries()){
      tumbler(b,x,-H*.06,hot(i)>3,guards&&i%4===serial%4)
      write(x,H*.38,at(i,commands),W/n*.92,.0082)
      write(x,-H*.4,'ОТКЛ',W/n*.7,.006)
    }
  }})
  const keys=(list:string[],rows=1):Row=>({weight:1.15*rows,min:.036*rows,draw:(W,H)=>{
    const n=Math.min(fit(W,.047,3,10),Math.ceil(list.length/rows)),dy=H/rows,tray=Math.min(dy*.82,.036)
    for(let j=0;j<rows;j++){
      const y=((rows-1)/2-j)*dy,pitch=Math.min(W/n,.062)
      cap(b,[0,y,0],pitch*n+.006,tray+.006,.0012,0x202426,'rubber',.0005)
      for(const [i,x] of spread(n,pitch*n).entries()){
        const k=i+j*n
        key(b,x,y,pitch-.0035,tray,at(k,list),hot(k)===2||hot(k)===7,k%7===6?0xb9574a:k%5===4?0xa9b2b2:cream)
      }
    }
  }})
  const meters=(kinds:Meter[]):Row=>({weight:2.5,min:.07,draw:(W,H)=>{
    const n=Math.max(1,Math.min(kinds.length,Math.floor(W/.076))),size=Math.min(H*.92,W/n*.9,.098)
    for(const [i,x] of spread(n,Math.min(W,size*n*1.35)).entries()){
      const kind=kinds[(i+serial)%kinds.length],value={volts:27.5,amps:9+i*4,celsius:22.4,cabin:752,pressure:7.2+i,oxygen:166}[kind]
      meter(b,x,0,size,kind,value)
    }
  }})
  const selectors:Row={weight:2.3,min:.068,draw:(W,H)=>{
    const sets:[string,string[]][]=[['РЕЖИМ',['ОТКЛ','РУЧН','АВТ']],['КАНАЛ',['1','2','3','4','5','6']],['СКОРОСТЬ',['0','1','2','3']],['ЯРКОСТЬ',['0','2','4','6','8']],['ДАТЧИК',['А','Б','В','Г']]]
    const n=fit(W,.098,1,5),r=Math.min(.0178,H*.2)
    for(const [i,x] of spread(n,W).entries()){
      const [name,places]=sets[(serial+i)%sets.length]
      rotary(b,x,-H*.12,r,places,(serial+i)%places.length,paint)
      write(x,H*.42,name,W/n*.9,.0088)
    }
  }}
  const annunciator=(rows:number):Row=>({weight:1.05*rows,min:.028*rows,draw:(W,H)=>{
    // Lit legend windows in a black frame.
    const n=fit(W,.082,2,6),dx=W/n,dy=H/rows
    cap(b,[0,0,0],W,H,.0042,0x1d2123,'polymer',.0012)
    for(let j=0;j<rows;j++)for(const [i,x] of spread(n,W).entries()){
      const y=((rows-1)/2-j)*dy,low=Math.max(1,rows-1)
      // Emergencies on top at the left, then cautions, running plant below.
      const alarm=j===0&&i<2,report=j>=low||rows===1&&i>1,nth=report?i+(j-low)*n:i+j*n-2
      const list=alarm?alarms:report?reports:cautions,k=alarm?i+serial%3:nth+serial
      const lit=!alarm&&(report?(nth+serial)%7<4:nth===serial%29)
      const color=lit?(report?0xbfe58f:0xffd66b):alarm?0xa65b4c:0x9aa49a
      cap(b,[x,y,.004],dx-.006,dy-.006,.0022,color,'polymer',.0008)
      if(lit)b.signal([x,y,.0068],.006,report?green:amber)
      b.detail(()=>engrave(b,[x,y,.0065],list[k%list.length],color,.0088,dx-.014))
    }
  }})
  const breakers=(rows:number):Row=>({weight:1.9*rows,min:.062*rows,draw:(W,H)=>{
    const n=fit(W,.044,3,12),dx=W/n,dy=H/rows
    for(let j=0;j<rows;j++){
      const y=((rows-1)/2-j)*dy
      for(const [i,x] of spread(n,W).entries()){
        const k=i+j*n
        breaker(b,x,y-dy*.09,Math.min(dx-.004,.034),Math.min(dy*.7,.05),['5А','10А','15А','20А'][(k*3+serial)%4],hot(k)!==6)
        write(x,y+dy*.38,at(k,circuits),dx*.95,.0074)
      }
    }
  }})
  const fuses:Row={weight:1.2,min:.04,draw:(W,H)=>{
    const n=fit(W,.04,3,12)
    for(const [i,x] of spread(n,W).entries()){
      fuse(b,x,-H*.12,Math.min(.0105,H*.24))
      write(x,H*.36,'ПР'+(i+1)+(i%3?' 5А':' 10А'),W/n*.92,.0072)
    }
  }}
  const sockets=(mated=false):Row=>({weight:2,min:.062,draw:(W,H)=>{
    const n=fit(W,.078,1,7),r=Math.min(.0165,H*.21),places=spread(n,W)
    const first=serial%2&&n>3?1:0,last=Math.min(n-1,first+2)
    if(mated&&last>first)jumper(b,places[first],places[last],-H*.08,r,serial)
    for(const [i,x] of places.entries()){
      const size=r*(i%3===1?.82:1),plugged=mated&&last>first&&(i===first||i===last)
      connector(b,x,-H*.08,size,[7,10,4][i%3],!plugged&&hot(i)<5)
      write(x,H*.38,'Х'+(i+1+serial%5*4),W/n*.6,.0086)
    }
  }})
  const connectors=sockets()
  const jacks:Row={weight:.95,min:.034,draw:(W,H)=>{
    const n=fit(W,.036,3,14)
    for(const [i,x] of spread(n,W).entries()){
      jack(b,x,-H*.15,i===0?0x1b1e20:i===n-1?0xb83b28:i%3===1?0xe6e2d3:0x2d5f8f)
      write(x,H*.3,i===0?'ОБЩ':i===n-1?'+28 В':'КТ'+i,W/n*.95,.0068)
    }
  }}
  const plumbing:Row={weight:3.4,min:.105,draw:(W,H)=>{
    const size=Math.min(H*.94,.112,W*.45)
    if(W>.27){
      meter(b,-W/2+size*.56,H*.02,size,serial%2?'pressure':'cabin',serial%2?8.4:752)
      valve(b,W*.5-(W-size*1.12)/2,-H*.05,Math.min(.046,H*.36),W-size*1.12-.012,serial%3===1?0x2f6b43:0x9d3a28)
      write(W*.5-(W-size*1.12)/2,H*.43,'ЗАКР   ↔   ОТКР',W*.4,.0084)
    }else meter(b,0,0,size,'cabin',752)
  }}
  const readout:Row={weight:1.3,min:.044,draw:(W,H)=>{
    const wide=Math.min(W*.5,.15),tall=Math.min(H*.86,.045)
    b.at([-W/2+wide/2+.002,0,0],()=>digits(b,[0,0,0],wide,tall,['22.4','27.6','0.752','19.8','756','23.1','165','54.2'][(serial>>3)%8],0xe8542c))
    const n=fit(W-wide-.02,.05,1,4)
    for(const [i,x] of spread(n,W-wide-.02).entries()){
      key(b,wide/2+.008+x,-H*.06,Math.min(.034,(W-wide)/n*.8),Math.min(.026,H*.5),['ВЫБОР','СБРОС','▲','▼'][i])
    }
  }}
  const fan:Row={weight:6,min:.09,draw:(W,H)=>grille(b,W,H)}
  const service=[keys(commands),toggles(true),lamps(1)][serial%3]
  const plans:Record<number,Row[][]>={
    0:[[lamps(2),toggles(true),keys(commands)],[lamps(1),keys(commands,2),selectors],[toggles(true),lamps(1),toggles()]],
    1:[[fan]],
    2:[[connectors,connectors,jacks],[lamps(1),connectors,jacks],[connectors,selectors,connectors]],
    3:[[breakers(2),lamps(1)],[meters(['volts','amps']),breakers(1),fuses],[breakers(1),fuses,breakers(1)]],
    4:[[annunciator(3),keys(['ПРОВЕРКА','КВИТ','СБРОС','ЗВУК'],1)],[readout,annunciator(2),keys(commands)],[annunciator(2),lamps(2),keys(['ПРОВЕРКА','КВИТ','СБРОС','ЗВУК'])]],
    5:[[meters(['volts','amps','celsius']),selectors],[plumbing,service],[selectors,readout,toggles()],[meters(['cabin','oxygen','pressure']),service]],
  }
  let rows=plans[mode][Math.floor(serial/2)%plans[mode].length].slice()
  // A small panel keeps as many of its banks as fit at a usable size.
  if(wired)rows=[...rows.filter(r=>r!==connectors).slice(0,2),sockets(true)]
  while(rows.length>1&&rows.reduce((s,r)=>s+r.min,0)>h)rows=wired&&rows.length>2?[rows[0],rows[2]]:rows.slice(0,-1)
  if(rows[0].min>h*1.12)rows=[h<.03?lamps(1):h<.036?jacks:h<.058?(mode===3?fuses:keys(commands)):mode===4?annunciator(2):toggles()]
  if(wired==='top')rows.reverse()
  const spare=Math.max(0,h-rows.reduce((s,r)=>s+r.min,0)),total=rows.reduce((s,r)=>s+r.weight,0)
  let top=h/2
  for(const [k,row] of rows.entries()){
    const height=row.min*Math.min(1,h/rows.reduce((s,r)=>s+r.min,0))+spare*row.weight/total
    b.at([0,top-height/2,0],()=>row.draw(w,height-.005))
    top-=height
    if(k<rows.length-1&&mode!==1)b.detail(()=>dash(b,0,top,.0004,w*.97,.0009,0x4a5052,'paint'))
  }
}

const titles=[
  ['ПУЛЬТ УПРАВЛЕНИЯ','БЛОК КОМАНД','УПРАВЛЕНИЕ СОТР'],['ВЕНТИЛЯЦИЯ','ВЕНТИЛЯТОР ВЦ','ФИЛЬТР ФП'],
  ['КОММУТАТОР','ПОЛЕ РАЗЪЁМОВ','ТЕЛЕМЕТРИЯ'],['ЩИТ ПИТАНИЯ','БЛОК АВТОМАТОВ','ПРЕДОХРАНИТЕЛИ'],
  ['ПУЛЬТ КОНТРОЛЯ','СИГНАЛИЗАЦИЯ','ТАБЛО'],['ПРИБОРЫ КОНТРОЛЯ','КОНТРОЛЬ СРЕДЫ','ИЗМЕРЕНИЯ'],
]
const codes=['ПУ','ВЦ','КС','ЩП','ПК','КИП']

/** A complete panel. The kind chooses its equipment and the place on the
 * station chooses the variant, so that neighbours never repeat. */
export function servicePanel(b:Build,at:XYZ,w:number,h:number,kind:number,wired:boolean|'top'=false){
  const mode=Math.abs(kind)%6,{x,y,z}=b.point(at)
  let serial=Math.imul(Math.round(50*x)*31+Math.round(50*z)*17+Math.round(50*y)*7+kind,0x9e3779b1)>>>0
  serial=(serial^serial>>>13)>>>5
  const style=[styles.steel,styles.ivory,styles.sky,styles.sage,styles.slate][(serial+mode)%5]
  b.fitting(titles[mode][serial%3]+' '+serial%100,at,w,h,()=>{
    b.box([0,0,-.0038],[w,h,.006],m.gun,'metal')
    cover(b,[0,0,.005],w-.003,h-.003,.008,style.paint,'paint',.008)
    b.at([0,0,.005],()=>{
      const handles=h>.19&&w>.24&&mode!==1,edge=handles?.0235:.0105
      const head0=Math.min(.026,h*.16),screws=Math.min(w,h)>.1
      if(handles)for(const s of sides){
        const u=s*(w/2-.0125),span=Math.min(h*.62,.21)/2
        b.cable([[u,-span,0],[u,-span,.021],[u,-span+.007,.03],[u,-span+.018,.0325],[u,0,.0325],[u,span-.018,.0325],[u,span-.007,.03],[u,span,.021],[u,span,0]],.0042,m.silver,'metal',16,8)
        b.detail(()=>{for(const t of sides)stud(b,[u,t*span,0],.0078,.0042,m.nickel,'metal',10)})
      }
      b.at([0,h/2-.004-head0/2,0],()=>b.detail(()=>{
        const size=Math.min(.0135,head0*.6)
        engrave(b,[-w/2+edge+.006,0,.0005],titles[mode][serial%3],style.paint,size,w*.5,-1)
        if(w>.2)engrave(b,[w/2-edge-.006,0,.0005],codes[mode]+'-'+(1+serial%9),style.paint,size,w*.2,1)
      }))
      if(screws)b.detail(()=>{for(const s of sides)for(const t of sides){
        // Knurled captive screws hold the panel to its frame.
        const u=s*(w/2-(handles?.0125:.0085)),v=t*(h/2-(handles?.0165:.0085))
        stud(b,[u,v,0],.0062,.0018,m.nickel,'metal',10,.94)
        stud(b,[u,v,.0016],.0046,handles?.0105:.0032,m.silver,'metal',9,.9)
        b.at([u,v,handles?.0124:.0051],()=>dash(b,0,0,0,.0066,.0012,m.gun,'metal'),[0,0,s*t+.4])
      }})
      const top=h/2-head0-.004,bottom=-h/2+(screws&&!handles&&h<.2?.0065:.0095)
      // Larger panels carry larger controls, not just more bare metal.
      const W=w-edge*2-.007,H=top-bottom,size=Math.max(.85,Math.min(1.42,W/.4,H/.235))
      b.at([0,(top+bottom)/2,0],()=>b.local(new Matrix4().makeScale(size,size,Math.min(size,1.2)),()=>
        assemble(b,W/size,H/size,mode,serial,style,wired)))
    })
  })
}
