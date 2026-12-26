import {Matrix4,Vector3} from 'three'
import {Build, type XYZ, Random, palette as p, TAU, X,Y,Z,outline} from './mesh'
import {fan,handle,vent,laptop,bag} from './equipment'
import {russianPort,sphericalFace} from './docking'
import {loom,coiled} from './harness'
import {label,listCard} from './atlas'
import {russianControls as controls} from './fittings/controls'
import {tunnel} from './bulkheads'
import {adapter,labSide,labDeck} from './nauka'
import {serviceWall,mealTable,wardrobe,fittings} from './service'
import {viewingPort} from './observatory'
import {ceilingWing,consoleCeiling,consoleDeck,integratedPanel,junctionBox,lampSurround} from './fittings/service-deck'
import {ratchet} from './textiles'
import {aftRing,deckWindows,transferRing,type Room} from '../../src/station/layout'

const panelGreen=0xb1b498,ochre=0xd09636
const olive=0x758062,ivory=0xdbd3b8
const negative=(v:Vector3)=>v.clone().negate()
const ring=(r:number,z:number)=>outline(r,r,z,1,64)

function flange(b:Build,r:Random,w:number,h:number,caption:string,open=true,green=olive,orange=false){
  b.strip(outline(w,h,-.003,.07,64),ring(.614,-.003),green)
  b.strip(ring(.616,-.003),ring(.489,-.012),p.alum,'metal')
  b.hoop([0,0,.009],.724,.009,0x484e47,'rubber',48)
  russianPort(b,r,open,caption,0,orange)
  for(const s of [-1,1]){
    if(w>.86){
      const x=s*(w*.48+.309)
      handle(b,x,.011,.086,.412,0xa7b2aa,true,.013)
      const y=h-.202
      b.at([x*.946,y,.032],()=>{
        if(s<0)fan(b,0,0,0,.099)
        else{
          b.box([0,0,.023],[.239,.203,.093],0xa3afa4,'metal',.011)
          controls(b,[0,0,.071],.226,.176,1)
        }
      })
      loom(b,r,[[x*.923,y-.08,.062],[x,.515,.112],[s*(w-.062),.28,.101],[s*(w-.036),-.147,.089],[s*(w-.107),-.397,.123],[s*(w-.2),-.59,.133]],.027,3,p.black)
    }
    for(let i=0;i<6;i++){
      const a=TAU*(i+.5)/12
      b.disc([s*Math.sin(a)*.747,Math.cos(a)*.747,.01],.011,.014,p.bolt,'metal',6)
    }
  }
  if(h>.865){
    b.box([0,h-.087,.059],[.44,.093,.112],p.white,'paint',.015)
    b.box([0,h-.089,.118],[.403,.062,.013],0xfff5e6,'lamp')
    b.diffuser([0,h-.089,.126],.39,.059,.498,[1,.934,.858])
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
              b.strip(ring(.48,0),ring(.49,-d*.314),0xc5b69b,'metal')
              b.strip(ring(.49,-d*.314),ring(.497,-d*.787),0xb55524,'soft')
              b.strip(ring(.497,-d*.787),ring(.48,-d),p.bolt,'metal')
              b.hoop([0,0,-d*.723],.49,.012,p.silver)
            }
            const s=!sm&&id===0?1.096:1
            b.local(new Matrix4().makeScale(s,s,.576),()=>russianPort(b,r,true,caps[id],id,false,id===0))
          })
        }else{
          b.at([0,0,-span],()=>{
            b.disc([0,0,-.02],.638,.046,sm?0xb9b5a4:0xa8af8b,'paint',54)
            b.hoop([0,0,.015],.59,.026,p.alum,'metal',42)
            b.box([0,.062,.059],[.719,.547,.115],0x798580,'metal',.025)
            controls(b,[0,.062,.121],.688,.513,id%2?1:3,true)
            vent(b,0,-.312,.041,.429,.111,6)
            for(const s of [-1,1])handle(b,s*.423,0,.035,.32,p.gray,true)
            b.box([0,.427,.079],[.46,.097,.16],0xb8b9a5,'metal',.016)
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
  b.box([0,0,-.021],[w,h,.048],0x3d433a,'metal')
  b.box([0,0,.021],[w-.014,h-.016,.043],paint,'paint',.007)
  const main=w*.567
  if(d==='console'&&deck)consoleDeck(b,w,h,i)
  else if(deck){
    b.box([0,0,.045],[main,h-.09,.019],paint)
    for(const s of [-1,1]){
      for(const j of [-1,1]){
        const x=s*(main*.5-.05),y=j*(h*.5-.103)
        b.disc([x,y,.057],.019,.013,p.bolt,'metal',12)
        b.disc([x,y,.065],.014,.008,p.alum,'metal',6)
      }
      const x=s*(w*.37)
      b.box([x,0,.052],[w*.175,h*.875,.021],paint)
      handle(b,x,(i%2?.24:-.24)*h,.059,Math.min(.29,w*.126),0x747975)
      if(i%4===1)vent(b,x,0,.062,w*.142,h*.29,11)
    }
    if(i%3===0)handle(b,0,0,.046,w*.25,d==='cargo'?0xad8036:p.gray)
    b.decal([main*.325,.34*h,.059],.097,.042,label('П '+(i+1),'#dfdbcf','#312b24',92,36))
  }else{
    if(d==='console')for(const s of [-1,1])ceilingWing(b,s*.345*w,.274*w,h,i*2+(s+1)/2)
    else for(const s of [-1,1]){
      b.box([s*.345*w,0,.045],[.274*w,h*.926,.015],paint)
      b.box([s*.345*w,0,.056],[w*.24,.025,.019],0x8f927d,'metal')
      if((i+s+4)%3===0&&!aft)vent(b,s*.345*w,.181,.057,w*.198,.196,9)
      else for(const j of [-1,1])b.disc([s*w*.345,j*h*.339,.063],.016,.027,p.silver,'metal',6)
    }
    // Keep output variation between tubes tied to the same seeded
    // circuit as the cabin fittings. Only occupied housings emit light.
    const ballast=r.range(.925,1.062)
    if(d==='cargo'||aft||i%2===0){
      const sw=Math.min(.547,w*.344)
      b.box([0,0,.051],[sw+.09,h*.395,.086],0x767563,'metal',.012)
      b.box([0,0,.096],[sw+.048,h*.395-.028,.046],ivory,'paint',.011)
      b.box([0,0,.123],[sw,.253,.03],0x525b59,'metal',.009)
      for(let k=0;k<4;k++){
        const y=(k-1.5)*.055
        b.rod([-sw*.453,y,.147],[sw*.453,y,.147],.022,k===0?0xf7efe0:0xf4f5eb,'lamp',10)
      }
      const power=d==='cargo'?1.51:aft?1.41:lab?3.17:d==='console'?2.86:3.782
      b.diffuser([0,0,.171],sw*.861,.203,power*ballast,lab?[.958,.987,1]:[1,.955,.879])
      for(const t of [-1,1])b.box([t*sw*.468,0,.143],[.023,.244,.062],0xd7d2c2,'paint')
      if(d==='console')lampSurround(b,w*.44,h,i)
    }else if(d==='console')consoleCeiling(b,h,i)
    else{
      b.box([0,0,.054],[.526,h*.876,.049],0xc7c5ac,'paint')
      controls(b,[0,.117,.082],.472,.357,5)
      handle(b,0,-.147,.081,.307,ochre)
    }
  }
}

function notes(b:Build,r:Random,at:XYZ,num:number,us=false){
  for(let j=0;j<num;j++){
    b.at([at[0]+j*.047,at[1]+j*.026,at[2]+j*.004],()=>{
      const bend=r.range(.008,.035)
      const tex=listCard(us?r.pick([6,7]):Math.floor(r.f()*6))
      for(let i=0;i<5;i++){
        const point=(s:number,row:number):XYZ=>[s*.099,(.5-row/5)*.282,.003+bend*(row/5)**2+Math.sin(row*1.4)*.003]
        b.quad(point(-1,i+1),point(1,i+1),point(1,i),point(-1,i),0xffffff,'print',[tex[0],tex[1]+tex[3]*i/5,tex[2],tex[3]/5])
      }
      b.box([-.032,.133,.011],[.101,.026,.012],r.pick([p.padded,p.gray,0xcfc8af]),'soft')
    },[0,r.range(-.043,.043),r.range(-.207,.207)])
  }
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
          if(design==='console'&&i===2)notes(b,r,[side<0?.225:-.29,side<0?.518:.59,side<0?.156:.071],2)
          if(design==='hab'&&i===1&&side>0)notes(b,r,[-.211,.437,.237],2)
          if(design==='hab'&&i===3)notes(b,r,[.036,-.269,.171],1)
        }else cupboard(b,r,step,flatY,side,i,ivory)
      })
    }
    for(const up of [-1,1]){
      const inward=new Vector3(-side,-up,0).normalize()
      b.face([side*(x-cut/2),up*(y-cut/2),mid],inward,Z,()=>{
        b.box([0,0,-.026],[cut*Math.SQRT2+.007,span,.056],panelGreen,'paint')
        const count=Math.ceil(span/.683)
        for(let j=0;j<count;j++){
          const y=span*((j+.5)/count-.5)
          b.box([0,y,.014],[cut*1.26,span/count-.012,.027],up<0?0x898b79:0xc2c2aa,'metal')
          if(j%3===0&&up<0)vent(b,0,y,.031,.118,.306,10)
          b.box([0,y+span/count*.467,.048],[cut*1.37,.021,.074],0xa3a898,'metal')
        }
        for(let i=0;i<(up>0?3:2);i++){
          const pts:XYZ[]=[],x=(i-1)*.056
          for(let k=0;k<=count;k++)pts.push([x+r.range(-.017,.017),span*(k/count-.5),r.range(.059,.106)])
          if(i===1&&up>0)loom(b,r,pts,.032,2,p.white)
          else b.cable(pts,r.range(.013,.023),r.pick([0x383832,0xccc6ae,0xa19f96,0xbeb595]),'rubber',count*3)
        }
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

function lintel(b:Build,r:Random,smallX:number,smallY:number,bigX:number,bigY:number,caption='СЛУЖЕБНЫЙ МОДУЛЬ  •  СМ'){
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
    handle(b,s*smallX,.075,.064,.487,0x64726c,true,.016)
    for(let i=0;i<5;i++)b.disc([smallX*s,-.644+i*.32,.074],.012,.01,p.bolt,'metal',6)
    b.rod([s*smallX,-.74,.112],[s*(smallX+.06),-.74,.021],.037,p.gray)
    loom(b,r,[[s*(smallX+.05),-.908,.096],[s*smallX,-.469,.172],[s*(smallX-.03),.011,.197],[s*(smallX+.012),.471,.132],[s*.84,.925,.122],[s*.47,1.044,.157],[s*.23,1.058,.137]],.036,3,p.padded)
  }
  b.box([0,.931,.091],[.872,.164,.181],0x393b38,'metal',.017)
  b.decal([.004,.935,.184],.851,.139,label(caption,'#5c6861','#f8f0e7',382,62))
}
export function zvezda(b:Build,room:Room,r:Random){
  const a=transfer(b,r,room),end=room.length*.5
  const split=a+4*(end-a)/10,aft=aftRing
  const f=.947,h=1.056,w=room.radius
  b.face([0,0,a],Z,Y,()=>{
    flange(b,r,f,h,'ЗАРЯ',true,0x595d39)
    integratedPanel(b,[0,-.9,0])
    for(const s of [-1,1])junctionBox(b,[s*.635,-.905,.003],s)
  })
  section(b,r,{a,b:split,width:f,height:h,count:4,design:'console',room})
  // The living quarters keep their own sequence of variations, whatever
  // is added to the working compartment ahead of them.
  r.seed=68882819
  b.face([0,0,split],negative(Z),Y,()=>lintel(b,r,f,h,w,w))
  section(b,r,{a:split,b:aft,width:w,height:w,count:4,design:'hab',room})
  mealTable(b,r)
  b.face([0,0,aft],negative(Z),Y,()=>{
    flange(b,r,w,w,'ПЕРЕХОДНОЙ ОТСЕК',true,0xb3aa8a)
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
    b.cable(path.map(([x,y,z]):XYZ=>[x-.061*s,y-.018,z]),.021,0x343432,'rubber',42)
  }
}

export function nauka(b:Build,room:Room,r:Random){
  const start=-room.length/2,end=adapter(b,room,r)
  const split=.846
  b.face([0,0,start],Z,Y,()=>flange(b,r,1.174,1.19,'ЗВЕЗДА',true,0x6d7651))
  section(b,r,{a:start,b:split,width:1.174,height:1.19,count:6,design:'lab',room})
  b.face([0,0,split],negative(Z),Y,()=>lintel(b,r,.949,1.032,1.174,1.19,'НАУКА   •   МЛМ'))
  section(b,r,{a:split,b:end,width:.949,height:1.032,count:3,design:'lab',room,first:6})
  b.face([0,0,end],negative(Z),Y,()=>flange(b,r,.949,1.032,'ПРИЧАЛ',true,0x68663d))
  for(const port of room.openings)tunnel(b,room,port)
}
