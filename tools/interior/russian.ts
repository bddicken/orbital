import {CatmullRomCurve3,Matrix4,Quaternion,Vector3} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, X,Y,Z,outline} from './mesh'
import {handle,laptop,bag} from './equipment'
import {russianPort,sphericalFace} from './docking'
import {airFan} from './fittings/fans'
import {grip,railBlue,revolve,sleeve,valve} from './fittings/hatchware'
import {ceilingPanel,deckPanel,hooks,keeper,latch,luminaire,plaque,socket} from './fittings/cabin-panels'
import {metal as m} from './fittings/mechanical'
import {cap,dash,head,pin,spot,stud} from './fittings/small'
import {legend} from './fittings/markings'
import {port} from './fittings/ports'
import {loom,coiled} from './harness'
import {label} from './atlas'
import {pinned} from './fittings/documents'
import {engrave} from './fittings/engraving'
import {grille} from './fittings/service-panels'
import {russianControls as controls} from './fittings/controls'
import {tunnel} from './bulkheads'
import {adapter,labSide,labDeck} from './nauka'
import {serviceWall,mealTable,wardrobe,fittings} from './service'
import {viewingPort} from './observatory'
import {ratchet} from './textiles'
import {aftRing,deckWindows,transferRing,type Room} from '../../src/station/layout'

const panelGreen=0xb1b498,ochre=0xd09636
const olive=0x758062,ivory=0xdbd3b8
const negative=(v:Vector3)=>v.clone().negate()
const ring=(r:number,z:number)=>outline(r,r,z,1,64)

// The bulkheads are dressed in heavy green cloth, punched with vent holes
// and sewn into panels that button on around the port.
function flange(b:Build,r:Random,w:number,h:number,caption:string,open=true,green=olive,orange=false){
  b.strip(outline(w,h,-.003,.07,64),ring(.614,-.003),green)
  revolve(b,[[.7,-.002],[.699,.004],[.694,.006],[.66,.006]],p.alum)
  revolve(b,[[.66,.006],[.6385,.006]],p.alum,'machined')
  russianPort(b,r,open,caption,0,orange)
  const reach=(a:number)=>{
    // Distance to the edge of the bulkhead in one direction.
    const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
    return Math.min(w/Math.max(c,1e-6),h/Math.max(s,1e-6),(w+h-.12)/(c+s))
  }
  b.fitting('Bulkhead cloth',[0,0,0],2*w,2*h,()=>b.detail(()=>{
    for(let i=0;i<12;i++){
      const a=TAU*(i+.5)/12,c=Math.cos(a),s=Math.sin(a),end=reach(a)-.018
      if(end<.76)continue
      // Turned seam with a row of stitches at each side.
      b.cable([[.703*c,.703*s,-.001],[(.703+end)/2*c,(.703+end)/2*s,-.001],[end*c,end*s,-.001]],.0032,green,'soft',2,5)
      for(let d=.722;d<end-.02;d+=.026)for(const t of [-1,1])b.at([0,0,-.0024],()=>
        dash(b,d,t*.0085,0,.014,.0018,0xaeb79c),[0,0,a])
    }
    const pitch=.076
    for(let i=Math.ceil(-w/pitch);i<w/pitch;i++)for(let j=Math.ceil(-h/pitch);j<h/pitch;j++){
      const x=(i+(j%2?.5:0))*pitch,y=j*pitch,d=Math.hypot(x,y),a=Math.atan2(y,x)
      const seam=Math.abs((a/TAU*12+100)%1-.5)*TAU/12*d
      if(d<.722||d>reach(a)-.03||seam<.02)continue
      spot(b,[x,y,-.0024],.0056,0x171a15,'rubber',7)
    }
    for(let i=0;i<24;i++){
      const a=TAU*(i+.5)/24
      head(b,.679*Math.cos(a),.679*Math.sin(a),.006,.0052)
    }
  }))
  for(const s of [-1,1]){
    if(w>.86){
      const x=s*(w*.48+.309)
      b.at([x,.011,.012],()=>grip(b,.412,.062,.0135),[0,0,Math.PI/2])
      const y=h-.202
      b.at([x*.946,y,.032],()=>{
        if(s<0)airFan(b,.099)
        else{
          b.box([0,0,.023],[.239,.203,.093],0xa3afa4,'metal',.011)
          controls(b,[0,0,.071],.226,.176,1)
        }
      })
      if(s<0){
        // The fan is fed through a gland in its lower edge.
        b.rod([x*.946,y-.112,.047],[x*.946,y-.131,.05],.0165,m.nickel,'metal',16)
        b.rod([x*.946,y-.128,.05],[x*.946,y-.15,.054],.0135,0x2f3335,'rubber',14)
      }
      loom(b,r,[s<0?[x*.946,y-.142,.053]:[x*.923,y-.08,.062],[x,.515,.112],[s*(w-.062),.28,.101],[s*(w-.036),-.147,.089],[s*(w-.107),-.397,.123],[s*(w-.2),-.59,.133]],.027,3,p.black)
      // The bundle ends at a pair of sockets instead of in mid-air.
      b.at([s*(w-.2),-.612,.0],()=>{
        b.box([0,-.012,.061],[.081,.071,.126],0x7f8b85,'metal',.008)
        b.rod([0,.014,.133],[0,.042,.133],.0165,m.aluminum,'metal',14)
        b.fitting('Bulkhead sockets',[0,-.012,.124],.081,.071,()=>b.detail(()=>{
          port(b,[-.017,-.012,0],.0095,'blank',1)
          stud(b,[.018,-.012,0],.0115,.009,0x989187,'metal',14,.9)
          legend(b,[0,.028,.0006],.041,.0095,s<0?'Ш14':'Ш15','foil')
        }))
      })
    }
  }
  if(w>1&&h>1)valve(b,[-(w-.33),-(h-.2),-.003],.12)
  if(h>.865){
    b.box([0,h-.087,.059],[.44,.093,.112],p.white,'paint',.015)
    b.box([0,h-.089,.118],[.403,.062,.013],0xfff5e6,'lamp')
    b.diffuser([0,h-.089,.126],.39,.059,.498,[1,.934,.858])
    b.fitting('Bulkhead lamp',[0,h-.087,.115],.44,.093,()=>b.detail(()=>{
      for(const s of [-1,1]){
        b.box([s*.2085,0,.006],[.013,.087,.018],0xb7b8b1,'metal',.003)
        head(b,s*.2085,.028,.015,.0034);head(b,s*.2085,-.028,.015,.0034)
        b.box([0,s*.0385,.006],[.404,.009,.016],0xb7b8b1,'metal',.002)
      }
    }))
  }
}

function transfer(b:Build,r:Random,room:Room){
  const sm=room.id==='zvezda'
  const offset=room.sides[0].offset
  const span=room.length*.5+offset
  const R=Math.hypot(span,.628)
  const caps=sm?['ЗАРЯ','ЗВЕЗДА','НАУКА','ПОИСК']:['UNITY   /   PMA-1','ЗАРЯ','РАССВЕТ','']
  b.at([0,0,offset],()=>{
    for(const [id,normal] of [Z,negative(Z),Y,negative(Y),X,negative(X)].entries()){
      b.face([0,0,0],normal,Math.abs(normal.y)>.99?Z:Y,()=>{
        sphericalFace(b,r,R,id,normal)
        if(id<4&&caps[id]){
          b.at([0,0,-span],()=>{
            if(id>1){
              const d=room.radius-span
              sleeve(b,d,.48,{tint:0xd2cbb9,cables:false,name:'К МОДУЛЮ  '+caps[id]})
            }
            const s=!sm&&id===0?1.096:1
            b.local(new Matrix4().makeScale(s,s,.576),()=>russianPort(b,r,true,caps[id],id,false,id===0))
          })
        }else{
          b.at([0,0,-span],()=>{
            // Blanked port: a bolted lid with its service panel on top.
            const shade=sm?0xb9b5a4:0xa8af8b
            b.disc([0,0,-.02],.638,.046,shade,'paint',96)
            revolve(b,[[.6385,.003],[.6385,.012],[.634,.019],[.627,.0215]],p.alum)
            revolve(b,[[.627,.0215],[.575,.0215]],p.alum,'machined')
            revolve(b,[[.575,.0215],[.57,.019],[.567,.0032]],p.alum)
            b.fitting('Port lid bolts',[0,0,.0215],1.28,1.28,()=>b.detail(()=>{
              for(let i=0;i<36;i++){
                const a=TAU*(i+.5)/36,x=.601*Math.cos(a),y=.601*Math.sin(a)
                spot(b,[x,y,.0006],.0132,p.silver,'metal',9)
                stud(b,[x,y,.0006],.0092,.0085,p.bolt,'metal',6,.9)
              }
              for(const s of [-1,1]){
                b.at([s*.505,.235,-.018],()=>engrave(b,[0,0,.0004],s<0?'КРЫШКА ГЛУХАЯ':'НЕ СНИМАТЬ',shade,.0135),[0,0,-s*1.12])
                socket(b,s*.2,-.445,-.0184);latch(b,s*.31,-.41,-.0184,false)
              }
              plaque(b,0,-.475,-.0184,'П'+(id===4?1:3)+(sm?4:2)+'0')
            }))
            b.box([0,.062,.059],[.719,.547,.115],0x798580,'metal',.025)
            controls(b,[0,.062,.121],.688,.513,id===4?3:sm||id===3?1:5,true)
            b.at([0,-.312,.004],()=>grille(b,.429,.115))
            for(const s of [-1,1])b.at([s*.445,-.01,.003],()=>grip(b,.33,.066,.0135),[0,0,Math.PI/2])
            b.box([0,.427,.079],[.46,.097,.16],0xb8b9a5,'paint',.016)
            b.box([0,.413,.161],[.381,.063,.012],0xfff6e8,'lamp',.005)
            b.diffuser([0,.413,.169],.368,.057,id<4?.361:.738,[1,.946,.856])
          })
        }
      })
    }
    for(const s of [-1,1])loom(b,r,[[s*.473,.351,-span+.117],[s*.54,.473,-.468],[s*.584,.573,-.218],[s*.512,.607,.161],[s*.512,.547,.38],[s*.441,.374,span-.092]],.044,3,p.padded)
  })
  return transferRing(room)
}

interface Segment {
  a:number
  b:number
  first?:number
  width:number
  height:number
  count:number
  room:Room
  design:'cargo'|'console'|'hab'|'shaft'|'lab'
}
const corner=.149

// Both low ceiling panels and full-width service floor panels turn to
// face into the compartment. The workstation walls use local Y as up.
function lining(b:Build,r:Random,part:Segment,sign:number,i:number,w:number,h:number){
  const {design:d}=part
  const deck=sign<0
  const lab=d==='lab',aft=d==='shaft'
  const paint=deck?d==='cargo'?0xaba88f:d==='console'?0x637050:d==='hab'?0xbbaf90:0x718977:
    lab?0xcad0c7:d==='cargo'?0xcac9ae:0xcfcab3
  const seed=Math.round(1e4+997*part.a)+31*i+(deck?7:0),code=(deck?200:400)+(d==='hab'?20:d==='shaft'?60:d==='lab'?40:0)+i*2
  const panel={w,h,i:i+(part.first??0),seed,paint,code,rail:lab?0x263f8c:railBlue,lamp:d==='cargo'||aft||i%2===0,dense:aft}
  b.box([0,0,-.021],[w,h,.048],0x3d433a,'metal')
  b.box([0,0,.021],[w-.014,h-.016,.043],paint,'paint',.007)
  if(deck)return deckPanel(b,panel)
  ceilingPanel(b,panel)
  // Keep output variation between tubes tied to the same seeded
  // circuit as the cabin fittings. Only occupied housings emit light.
  const ballast=r.range(.925,1.062)
  if(!panel.lamp){
    b.box([0,0,.054],[.526,h*.876,.049],0xc7c5ac,'paint',.004)
    // Meters, breakers, warning lights and sockets take turns overhead.
    return controls(b,[0,.117,.082],.472,.357,[5,3,4,2][((i>>1)+(d==='console'?0:2))%4])
  }
  const sw=Math.min(.547,w*.344)
  b.box([0,0,.051],[sw+.09,h*.395,.086],0x767563,'metal',.012)
  b.box([0,0,.096],[sw+.048,h*.395-.028,.046],ivory,'paint',.011)
  b.box([0,0,.123],[sw,.253,.03],0x525b59,'metal',.009)
  for(let k=0;k<4;k++){
    const y=(k-1.5)*.055
    b.rod([-sw*.453,y,.147],[sw*.453,y,.147],.022,k===0?0xf7efe0:0xf4f5eb,'lamp',16)
  }
  const power=d==='cargo'?1.51:aft?1.41:lab?3.17:d==='console'?2.86:3.782
  b.diffuser([0,0,.171],sw*.861,.203,power*ballast,lab?[.958,.987,1]:[1,.955,.879])
  for(const t of [-1,1])b.box([t*sw*.468,0,.143],[.023,.244,.062],0xd7d2c2,'paint',.004)
  b.at([0,0,.0765],()=>luminaire(b,sw+.048,h*.395-.028,0,panel.rail))
}

// One document at each of these places, of the kind that suits it. It is
// fastened to whatever stands there rather than hung in front of it.
function notes(b:Build,r:Random,at:XYZ,num:number){
  // The furniture that follows was arranged by eye with these draws.
  for(let i=0;i<num*5;i++)r.f()
  const p=b.point(at),pick=(Math.imul(Math.round(p.x*40)*31+Math.round(p.y*40)*17+Math.round(p.z*40),0x9e3779b1)>>>0)%997
  const kind=(['sleeve','clipboard','taped','flipbook'] as const)[pick%4]
  pinned(b,at,kind,pick>>2,((pick*7)%5-2)*(kind==='taped'?.022:.012))
}
function cupboard(b:Build,r:Random,w:number,h:number,side:number,i:number,paint:number){
  b.box([0,0,.033],[w-.008,h-.016,.065],0x646453,'metal')
  b.box([0,0,.066],[w-.019,h-.033,.049],paint,'paint',.009)
  for(const x of [-1,1])for(const y of [-1,1]){
    b.disc([x*(w*.5-.051),y*(h*.5-.043),.091],.012,.01,p.gray,'metal',10)
    b.box([x*(w*.5-.051),y*(h*.5-.043),.099],[.012,.004,.004],p.dark,'metal')
  }
  for(const s of [-1,1]){
    b.box([side*(w*.5-.021),h*.286*s,.095],[.034,.107,.015],p.silver,'metal')
    b.rod([side*(w*.5-.011),h*.286*s-.053,.109],[side*(w*.5-.011),h*.286*s+.053,.109],.012,p.bolt)
  }
  const x=-side*w*.26
  handle(b,x,.021,.093,Math.min(.316,h*.412),p.alum,true,.011)
  b.decal([x+.086*side,.29*h,.093],.105,.041,label(''+(322+i%17),'#eeeee7','#1c201d',91,40))
  if(r.chance(.351)){
    b.box([0,-h*.212,.093],[w*.29,.049,.006],r.pick([0x96866e,0xccc4ad,0xd5d8ca]),'soft')
  }
}
function cargoWall(b:Build,r:Random,w:number,h:number,side:number,i:number){
  const left=side>0
  const m=left?i:9-i
  const cx=left?1:-1
  const hue=m===2||m===7?0xd2a643:r.pick([0xd6d1b9,0xe6dec6,0xd9dabf,0xcdceb5,0xc0baa3])
  const storage=left?[1,4,5,8].includes(i):[0,2,3,7,8].includes(i)
  for(let j=0;j<3;j++){
    const y=(1-j)*h/3
    b.at([0,y,0],()=>cupboard(b,r,w,h/3,cx,j+3*i,hue))
  }
  if(storage){
    const n=i%4===0?2:3
    const step=h*.878/n
    const span=w*r.range(.77,.95)
    const depth=r.range(.268,.411)
    for(let k=0;k<n;k++){
      const y=step*(k-(n-1)*.5)
      bag(b,r,[r.range(-.041,.032),y,.107],span,step-.013,depth+r.range(-.018,.038),r.range(-.106,.106))
    }
    for(const s of [-1,1]){
      const x=span*s*.327
      ratchet(b,[[x,-h*.477,.071],[x+.042,-h*.381,depth+.145],[x,-.113,depth+.14],
        [x+.029,.18,depth+.162],[x,h*.36,depth+.145],[x,h*.48,.066]],.031,r.pick([0x525e52,0x8d755d,0x2e5167,0xa79e85]))
    }
    ratchet(b,[[-w*.48,.081,.113],[-w*.338,.079,depth+.177],[.018,.041,depth+.15],[w*.34,.021,depth+.181],[w*.486,.012,.091]],.038,0xb5b09f,true,.673)
  }else{
    if(m===6){
      b.box([0,.313,.146],[w*.7,.469,.175],0x8c999a,'metal',.017)
      controls(b,[0,.302,.235],w*.641,.417,3,'top')
      laptop(b,[.071,-.011,.343],[.033,-.061,-.074],1,1.053)
      notes(b,r,[-.165,-.342,.125],2)
    }else if(m%3===0){
      b.box([0,.061,.138],[w*.714,h*.306,.123],0x938e7d,'metal',.016)
      controls(b,[0,.05,.204],w*.702,h*.286,i%6,true)
      coiled(b,r,[-.344,-.289,.174],.108,p.black,4)
    }else if(i%2===0)notes(b,r,[.014,.118,.094],2)
    if(i%2===1){
      bag(b,r,[.017,-h*.334,.113],w*.771,.443,.281,.068)
      coiled(b,r,[.249,.435,.176],.127,p.padded,4)
    }
  }
  for(const s of [-1,1]){
    const x=s*(w-.023)/2
    for(const y of [-h*.403,0,h*.403]){
      b.rod([x,y,.027],[x,y,.169],.011,p.bolt)
      b.box([x,y,.137],[.029,.047,.028],p.gray,'metal')
    }
    b.rod([x,-h*.451,.172],[x,h*.447,.172],.011,0xadb5a9)
  }
  const y=h*.396
  b.rod([-w/2,y,.187],[w/2,y,.187],.015,ochre)
  for(const s of [-1,1])b.rod([s*w*.364,y,.085],[s*w*.364,y,.187],.013,p.alum)
}

function section(b:Build,r:Random,part:Segment){
  const {a,b:end,width:x,height:y,count,room,design}=part
  const span=end-a,mid=(a+end)/2
  const cut=design==='shaft'?.205:corner
  const flatX=2*(x-cut),flatY=2*(y-cut)
  const step=span/count
  const deck=deckWindows[room.id]
  for(const side of [-1,1]){
    for(let i=0;i<count;i++){
      const z=a+step*(i+.5)
      b.face([0,side*y,z],Y.clone().multiplyScalar(-side),Z,()=>{
        if(side<0&&deck&&Math.abs(deck.offset-z)<.004)viewingPort(b,room,flatX,step)
        else if(design==='lab'&&side<0)labDeck(b,flatX,step,i)
        else lining(b,r,part,side,i,flatX,step)
      })
      b.face([side*x,0,z],X.clone().multiplyScalar(-side),Y,()=>{
        b.box([0,0,-.033],[step+.002,flatY+.003,.067],0x55594e,'metal')
        if(design==='cargo')cargoWall(b,r,step,flatY,side,i)
        else if(design==='lab')labSide(b,r,step,flatY,side,i+(part.first??0))
        else if(design==='hab'||design==='console'){
          serviceWall(b,r,step,flatY,side,i,design==='hab')
          fittings(b,r,side,i,design==='hab',flatY)
          if(design==='console'&&i===2)notes(b,r,[side<0?-.378:-.29,side<0?.3:.665,side<0?.156:.071],2)
          if(design==='hab'&&i===1&&side>0)notes(b,r,[-.211,.437,.237],2)
          if(design==='hab'&&i===3)notes(b,r,[.036,-.269,.171],1)
        }else cupboard(b,r,step,flatY,side,i,ivory)
      })
    }
    for(const up of [-1,1]){
      const inward=new Vector3(-side,-up,0).normalize()
      b.face([side*(x-cut/2),up*(y-cut/2),mid],inward,Z,()=>{
        b.box([0,0,-.026],[cut*Math.SQRT2+.007,span,.056],panelGreen,'paint')
        const count=Math.ceil(span/.683),duct=up<0?0x898b79:0xc2c2aa,wide=cut*1.26
        for(let j=0;j<count;j++){
          const y=span*((j+.5)/count-.5),long=span/count-.012
          b.box([0,y,.014],[wide,long,.027],duct,'metal',.004)
          if(j%3===0&&up<0)b.at([0,y,.0275],()=>grille(b,.122,.306))
          b.box([0,y+span/count*.467,.048],[cut*1.37,.021,.074],0xa3a898,'metal',.003)
          b.fitting('Chase cover',[0,y,.0275],wide,long,()=>b.detail(()=>{
            for(const s of [-1,1]){
              for(const t of [-1,1])pin(b,s*(wide/2-.0125),t*(long/2-.034),0,.0046,s*t+j)
              b.quad([s*(wide/2-.0065)-.0008,-long/2+.01,.0004],[s*(wide/2-.0065)+.0008,-long/2+.01,.0004],[s*(wide/2-.0065)+.0008,long/2-.03,.0004],[s*(wide/2-.0065)-.0008,long/2-.03,.0004],0x4b4e46,'metal')
              // Feet of the cable comb
              pin(b,s*cut*.6,span/count*.467,.0575,.0042,s)
            }
            if(j%3===2)b.at([wide*.3,0,.0005],()=>engrave(b,[0,0,0],'ТРАССА К-'+(12+j*2+(side>0?1:0)+(up>0?20:0)),duct,.0125),[0,0,Math.PI/2])
          }))
        }
        const runs:[XYZ[],number][]=[]
        for(let i=0;i<(up>0?3:2);i++){
          const pts:XYZ[]=[],x=(i-1)*.056
          for(let k=0;k<=count;k++)pts.push([x+r.range(-.017,.017),span*(k/count-.5),r.range(.059,.106)])
          if(i===1&&up>0)loom(b,r,pts,.032,2,p.white)
          else{
            const radius=r.range(.013,.023)
            b.cable(pts,radius,r.pick([0x383832,0xccc6ae,0xa19f96,0xbeb595]),'rubber',count*4,9)
            runs.push([pts,radius])
          }
        }
        // Bands hold each run down on the comb, and a printed sleeve names it.
        b.fitting('Chase bands',[0,0,.08],cut*1.3,span,()=>b.at([0,0,-.08],()=>b.detail(()=>{
          for(const [n,[pts,radius]] of runs.entries()){
            const curve=new CatmullRomCurve3(pts.map(q=>new Vector3(...q)))
            const ring=(t:number,w:number,extra:number,color:number,f:'rubber'|'soft'|'metal')=>{
              // Open at the ends, which lie on the cable.
              const turn=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(Z,curve.getTangent(t)))
              b.local(turn.setPosition(curve.getPoint(t)),()=>b.loft([-w/2,w/2].map(z=>outline(radius+extra,radius+extra,z,1,9)),color,f))
            }
            for(let k=1;k<count;k++)ring((k-.035)/count,.012,.0022,0x2b2e2f,'rubber')
            for(let k=n%2;k<count;k+=3)ring((k+.42)/count,.034,.0012,n?0xd9b13c:0xe8e5d8,'soft')
          }
        })))
      })
    }
  }
}
export function zarya(b:Build,room:Room,r:Random){
  const a=transfer(b,r,room)
  const end=room.length/2,width=1.048,height=1.126
  b.face([0,0,a],Z,Y,()=>flange(b,r,width,height,'РАССВЕТ  /  UNITY',true,0x7b9479))
  section(b,r,{a,b:end,width,height,count:10,design:'cargo',room})
  b.face([0,0,end],negative(Z),Y,()=>flange(b,r,width,height,'ЗВЕЗДА',true,0x71916a))
  for(const port of room.openings)tunnel(b,room,port)
}

function lintel(b:Build,r:Random,smallX:number,smallY:number,bigX:number,bigY:number,caption:string,broad:1|-1,air:[string,string]){
  const rim=(x:number,y:number,z:number,cut=.16)=>outline(x,y,z,cut,64)
  // Close the step in the pressure lining on both sides. Section
  // backing plates and the four corner chases end at z=0. A single
  // sheet there shared their end caps and shimmered on approach.
  const front=.004,back=-.042
  const outer=(z:number)=>rim(bigX,bigY,z,.07)
  const lip=rim(smallX+.049,smallY+.05,front)
  const throat=rim(smallX,smallY,back)
  b.strip(outer(front),lip,0xaaa38b)
  b.strip(throat,outer(back),0xaaa38b)
  b.strip(outer(back),outer(front),0x8d928a,'metal')
  b.strip(throat,rim(smallX-.048,smallY-.048,.029),0x8d928a,'metal')
  b.strip(rim(smallX-.048,smallY-.048,.029),rim(smallX-.035,smallY-.035,.068),0x525750,'rubber')
  b.strip(rim(smallX-.035,smallY-.035,.068),rim(smallX+.037,smallY+.038,.071),ivory)
  b.strip(rim(smallX+.037,smallY+.038,.071),lip,p.gray,'metal')
  for(const s of [-1,1]){
    b.at([s*smallX,.075,.069],()=>grip(b,.487,.056,.0145),[0,0,Math.PI/2])
    b.rod([s*smallX,-.74,.112],[s*(smallX+.06),-.74,.021],.037,p.gray,'metal',18)
    loom(b,r,[[s*(smallX+.05),-.908,.096],[s*smallX,-.469,.172],[s*(smallX-.03),.011,.197],[s*(smallX+.012),.471,.132],[s*.84,.925,.122],[s*.47,1.044,.157],[s*.23,1.058,.137]],.036,3,p.padded)
  }
  // The step faces the wider compartment. The other side of the frame
  // is hidden by the walls of the narrow one.
  const middle=(smallX+.049+bigX)/2
  b.at([0,0,broad>0?front:back],()=>b.fitting('Compartment frame',[0,0,0],2*bigX,2*bigY,()=>b.detail(()=>{
    const inner=broad>0?.069:.02
    for(const [k,w,h] of [[0,smallX+inner,smallY+inner],[1,bigX-.022,bigY-.022]]){
      const edge=outline(w,h,0,k?.07:.16,64)
      for(let i=k;i<64;i+=2)head(b,edge[i][0],edge[i][1],0,.0046,i)
    }
    for(const s of [-1,1]){
      const x=s*middle
      for(const y of [-.52,.52])socket(b,x,y,0)
      for(const y of [-.3,.3])keeper(b,x,y,0,true)
      plaque(b,x,.13,0,s>0?'РО-1':'РО-2',Math.PI/2)
      if(bigX-smallX>.25)b.at([x,-.08,.0005],()=>engrave(b,[0,0,0],'МАЛЫЙ ДИАМЕТР',0xaaa38b,.017),[0,0,Math.PI/2])
      hooks(b,x+.02,-.39,0,.045,.07)
    }
  })),broad>0?[0,0,0]:[0,Math.PI,0])
  // Air plenum hung in the head of the passage, seen from both sides.
  b.box([0,.931,.091],[.872,.164,.181],0xb9b6a3,'paint',.024)
  for(const side of [1,-1])b.at([0,.931,side>0?.1815:.0005],()=>{
    for(const s of [-1,1])b.at([s*.298,0,0],()=>grille(b,.216,.118))
    b.fitting('Plenum',[0,0,0],.87,.16,()=>b.detail(()=>{
      cap(b,[0,.012,0],.33,.062,.0022,0x35403c,'paint',.0008)
      b.decal([0,.012,.0027],.318,.052,label(caption,'#35403c','#f8f0e7',382,62))
      engrave(b,[0,-.043,.0005],air[side>0?0:1],0xb9b6a3,.0115,.33)
      for(const s of [-1,1]){
        latch(b,s*.4205,.03,.0,true)
        for(const t of [-1,1])head(b,s*.176,t*.055,0,.0042,s*t)
      }
      if(side<0)keeper(b,0,.066,0)
    }))
  },side>0?[0,0,0]:[0,Math.PI,0])
}
export function zvezda(b:Build,room:Room,r:Random){
  const a=transfer(b,r,room),end=room.length*.5
  const split=a+4*(end-a)/10,aft=aftRing
  const f=.947,h=1.056,w=room.radius
  b.face([0,0,a],Z,Y,()=>flange(b,r,f,h,'ЗАРЯ',true,0x595d39))
  section(b,r,{a,b:split,width:f,height:h,count:4,design:'console',room})
  b.face([0,0,split],negative(Z),Y,()=>lintel(b,r,f,h,w,w,'СЛУЖЕБНЫЙ МОДУЛЬ  •  СМ',-1,['ВОЗДУХ В ПЕРЕХОДНУЮ КАМЕРУ','ВОЗДУХ В ПЕРЕХОДНЫЙ ОТСЕК']))
  section(b,r,{a:split,b:aft,width:w,height:w,count:4,design:'hab',room})
  mealTable(b,r)
  b.face([0,0,aft],negative(Z),Y,()=>{
    flange(b,r,w,w,'ПЕРЕХОДНАЯ КАМЕРА',true,0xb3aa8a)
    wardrobe(b,r)
  })
  section(b,r,{a:aft,b:end,width:.902,height:.918,count:2,design:'shaft',room})
  b.face([0,0,end],negative(Z),Y,()=>flange(b,r,.902,.918,'ПРОГРЕСС 95',false,0x717457,true))
  for(const port of room.openings)tunnel(b,room,port)
  // Cargo, overhead service lines and reach rods extend from the forward
  // control area into the common room.
  for(const s of [-1,1]){
    const x=.537*s
    const path:XYZ[]=[[x,.954,a+.184],[x+.041,.854,a+.451],[x-.028,.941,a+1.086],[x+.035,.893,a+2.112],[x,.91,split-.492],[x,.749,split-.231],
      [x*.98,.84,split+.19],[x*1.45,1.053,split+.609],[x*1.73,1.027,aft-.61],[x*1.74,1.152,aft-.043]]
    loom(b,r,path,.051,4,p.white)
    b.cable(path.map(([x,y,z]):XYZ=>[x-.061*s,y-.018,z]),.021,0x343432,'rubber',120,9)
    // All of it comes out of a distribution box under the ceiling.
    b.at([x-.022*s,.943,a+.133],()=>{
      b.box([0,0,0],[.212,.107,.103],0xa3a797,'paint',.009)
      b.disc([.022*s,.011,.054],.058,.014,m.nickel,'metal',28)
      b.disc([-.039*s,-.007,.054],.0285,.017,m.aluminum,'metal',20)
      b.fitting('Distribution box',[0,-.0535,0],.212,.103,()=>b.at([0,0,0],()=>b.detail(()=>{
        for(const u of [-1,1])for(const v of [-1,1])head(b,u*.094,v*.04,0,.0042,u+v)
        plaque(b,0,0,0,s>0?'КР-2':'КР-1')
      }),[Math.PI/2,0,0]))
    })
  }
}

export function nauka(b:Build,room:Room,r:Random){
  const start=-room.length/2,end=adapter(b,room,r)
  const split=.846
  b.face([0,0,start],Z,Y,()=>flange(b,r,1.174,1.19,'ЗВЕЗДА',true,0x6d7651))
  section(b,r,{a:start,b:split,width:1.174,height:1.19,count:6,design:'lab',room})
  b.face([0,0,split],negative(Z),Y,()=>lintel(b,r,.949,1.032,1.174,1.19,'НАУКА   •   МЛМ',1,['ВОЗДУХ В МОДУЛЬ «ПРИЧАЛ»','ВОЗДУХ В МОДУЛЬ «ЗВЕЗДА»']))
  section(b,r,{a:split,b:end,width:.949,height:1.032,count:3,design:'lab',room,first:6})
  b.face([0,0,end],negative(Z),Y,()=>flange(b,r,.949,1.032,'ПРИЧАЛ',true,0x68663d))
  for(const port of room.openings)tunnel(b,room,port)
}
