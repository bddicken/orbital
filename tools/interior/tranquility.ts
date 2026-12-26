import {Build,Random,palette as p,Y,Z,type XYZ} from './mesh'
import {label} from './atlas'
import {controls} from './fittings/controls'
import {bag,bolts,fan,handle,laptop,vent} from './equipment'
import {coiled,distribution,loom,serviceLoop,terminal} from './harness'
import {duct,ratchet,stowage} from './textiles'
import {frame} from './labs'
import {waterRecovery} from './fittings/water-recovery'
import {plate} from './instruments'
import {quilt} from './fittings/quarters-kit'
import {belt,hygieneInterior,hygieneShell} from './fittings/hygiene'
import {ringBolts,turned} from './fittings/rings'
import {cover,led,metal as m,screw} from './fittings/mechanical'
import {document} from './fittings/papers'
import {crewPatch} from './fittings/patches'
import {stud} from './fittings/node-panel'
import {write} from './fittings/thread'

const blue=0x0e5d89,gold=0xb68b42

function railBolt(b:Build,x:number,y:number,z:number,rad=.011){
  b.disc([x,y,z],rad,.007,p.silver,'metal',9)
  b.disc([x,y,z+.004],rad*.52,.004,p.dark,'metal',6)
}

// The treads run from the overhead side toward the deck, transverse to
// the station. The silver rails carry the bungee anchors and control rack.
function treadmill(b:Build,r:Random,w:number,h:number){
  frame(b,w,h,'T2   /   COLBERT','NOD3 F5')
  b.box([0,0,.147],[w-.209,h-.238,.137],p.dark,'metal',.01)
  for(const s of [-1,1]){
    const x=s*.436
    b.box([x,0,.186],[.202,h-.224,.137],0x929b9e,'metal',.013)
    b.box([x,0,.254],[.187,h-.361,.023],p.silver,'metal',.01)
    b.box([x-s*.083,0,.267],[.016,h-.416,.009],0x626866,'metal')
    b.box([x+s*.059,0,.271],[.026,h-.41,.011],0xa7a490,'soft')
    for(let i=-6;i<=6;i++){
      b.box([x-.008*s,.107*i,.267],[.053,.043,.004],0x838783,'soft')
      railBolt(b,x+.074*s,.11*i,.276,.007)
    }
    b.box([0,s*.794,.21],[1.096,.162,.095],0xbcb9ae,'metal',.011)
    b.rod([-.359,.71*s,.196],[.359,.71*s,.196],.074,0x3f4845,'rubber',25)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.195
      b.box([x,.804*s,.261],[.159,.065,.013],0x909897,'metal')
      b.at([x,.804*s,.268],()=>bolts(b,.067,.022,.004))
    }
    // Isolation springs and the two side shafts for the handrail.
    b.rod([s*.391,-.633,.273],[s*.391,-.633,.749],.019,p.alum)
    for(let i=0;i<3;i++){
      const at=.329+i*.175
      b.rod([s*.391,-.633,at],[s*.391,-.633,at+.043],.027,p.gray)
    }
    b.box([s*.391,-.633,.749],[.082,.075,.094],p.silver,'metal',.008)
    b.rod([s*.391,-.633,.744],[s*.391,-.484,.744],.023,p.gray)
    for(const j of [-1,1]){
      b.rod([s*.516,j*.709,.096],[s*.516,j*.709,.268],.027,p.black)
      for(let k=0;k<6;k++)b.rod([s*.516,j*.709,.143+.016*k],[s*.516,j*.709,.149+.016*k],.033,p.alum)
    }
    // Restraint sleeves are hooked back to the side rails between runs.
    const path:XYZ[]=[[x,.038,.276],[x,.021,.337],[x+s*.033,-.058,.397],[x+s*.069,-.227,.417],[x+s*.05,-.322,.343],[s*.486,-.373,.275]]
    duct(b,path,.027,0xe4dcc9,.017)
    for(const y of [.037,-.366]){
      b.hoop([x+(y<0?s*.051:0),y,.293],.026,.006,p.alum,'metal',14)
    }
  }
  b.fitting('Running belt',[0,0,.244],.72,1.44,()=>b.at([0,0,-.244],()=>belt(b)))
  b.rod([-.411,-.594,.746],[.411,-.594,.746],.022,p.silver)
  b.rod([-.191,-.594,.746],[.191,-.594,.746],.025,0x444546,'rubber')
  b.box([-.33,-.794,.287],[.181,.12,.053],p.cream,'paint',.008)
  controls(b,[-.33,-.794,.316],.17,.11,5)
  b.fitting('Treadmill notes',[0,.75,.26],1.1,.2,()=>{
    crewPatch(b,[.37,.05,.008],.082,9,.05)
    for(const s of [-1,1])for(let i=0;i<5;i++)stud(b,s*.52,.106-.028*i,.004,.0045,i)
  })
  b.box([.081,.798,.269],[.289,.057,.014],p.white)
  b.decal([.081,.798,.278],.282,.049,label('T2   •   TREADMILL','#e6e5df','#192a35',224,40))
  b.cable([[.557,-.699,.178],[.411,-.764,.43],[.273,-.676,.55],[0,-.654,.727]],.008,p.black)
  // The display folds out from the deck end of the treadmill and faces
  // a runner, whose head points toward the aft wall.
  b.rod([-.031,-.772,.234],[-.034,-.772,.859],.022,p.gray)
  b.rod([-.034,-.774,.85],[-.048,-.762,1.044],.019,p.silver)
  b.face([-.021,-.765,1.091],Y,Z,()=>laptop(b,[0,0,.043],[-.355,.022,.015],1,.94,-.678))
  distribution(b,r,-.568,h,.216)
  coiled(b,r,[.544,-.494,.294],.086,p.rubber,5)
}

function hygiene(b:Build,r:Random,w:number,h:number){
  frame(b,w,h,'WASTE & HYGIENE','NOD3 F4')
  b.box([0,0,.076],[1.176,h-.199,.043],0xcac6ba,'paint',.012)
  for(const s of [-1,1]){
    b.box([s*.558,0,.395],[.046,1.741,.638],p.white,'paint',.017)
    b.box([0,s*.849,.412],[1.123,.055,.672],s>0?p.cream:0x6c6b63,'metal')
    b.box([s*.56,.082,.719],[.052,1.574,.022],blue,'metal')
    handle(b,s*.559,.361,.727,.497,blue,true)
    for(let i=-3;i<=3;i++)railBolt(b,s*.56,.216*i,.736,.006)
  }
  b.box([.056,-.779,.394],[.701,.086,.553],0x777c7d,'metal',.027)
  b.fitting('Hygiene compartment',[0,0,.4],1.12,1.74,()=>b.at([0,0,-.4],()=>{
    hygieneInterior(b)
    hygieneShell(b)
  }))
  b.box([.026,.756,.221],[.551,.054,.114],p.white,'paint',.016)
  b.box([.026,.734,.253],[.462,.024,.097],0xf9f2de,'lamp')
  b.light([.013,.484,.526],.452,[.995,.951,.854])
  // The folding tan privacy screen is partly retracted, with blue seams.
  for(let k=0;k<3;k++){
    const x=-.489+k*.122
    const a=(k%2?1:-1)*.703
    b.at([x+.002,-.027,.753],()=>{
      for(let j=0;j<4;j++){
        const y=(j-1.5)*.415
        b.box([0,y,0],[.156,.409,.034],0xb69b73,'soft',.012)
        b.fitting('Screen quilt',[0,y,0],.16,.41,()=>{
          for(const back of [false,true])quilt(b,[0,0,back?-.0165:.0165],.146,.4,2,5,.0095,back?0xab9068:0xb99d74,back)
        })
        b.box([.076,y,0],[.012,.415,.047],0x20517a,'soft')
        b.box([0,y+.204,.0205],[.153,.009,.008],0x9f8762,'soft')
        b.box([r.range(-.033,.031),y+r.range(-.09,.08),.0265],[.036,.026,.006],0xd6d3c5,'soft')
      }
    },[0,a,0])
  }
  b.decal([.029,.79,.755],.323,.054,label('WHC   /   HYGIENE','#e8e3ce','#212a33',220,37))
  b.box([.029,.79,.727],[.58,.086,.052],p.white)
  b.box([0,.813,.73],[1.142,.032,.027],blue,'metal')
  b.box([-.027,-.861,.741],[1.1,.034,.024],blue,'metal')
  b.box([-.161,.013,.789],[.024,.342,.022],blue,'paint',.009)
}


export function resistance(b:Build,r:Random,w:number,h:number){
  b.box([0,0,-.037],[w,h,.091],0xb4b3a9,'metal')
  b.box([0,0,.039],[w-.038,h-.042,.086],0xc8c4ba,'paint',.018)
  for(const s of [-1,1]){
    b.box([s*.679,-.051,.113],[.467,1.556,.132],0xd8d8cf,'soft',.026)
    bag(b,r,[s*.77,.417,.168],.234,.519,.173)
    b.box([0,s*.829,.089],[1.589,.086,.094],0x495157,'metal',.012)
    handle(b,0,s*.831,.142,.994,blue,false,.02)
    for(let j=-1;j<=1;j++)b.box([s*.69,j*.307,.181],[.048,.051,.008],p.gray,'soft')
  }
  // Resilient supports and the two independently loaded foot plates.
  for(const s of [-1,1]){
    const x=s*.259
    b.box([x,-.116,.175],[.498,1.209,.16],0x0b507b,'metal',.037)
    b.box([x,-.207,.259],[.488,.924,.062],0x353a42,'rubber',.016)
    b.box([x,-.207,.293],[.479,.917,.027],gold,'metal',.008)
    for(const i of [-1,1]){
      b.box([x+i*.22,-.207,.307],[.008,.882,.004],0x76582f,'metal')
      for(let j=0;j<7;j++)railBolt(b,x+i*.213,.196-.129*j,.308,.006)
    }
    for(let i=0;i<8;i++)for(let j=0;j<11;j++){
      const y=.147-j*.072
      b.disc([x+(i-3.5)*.047,y,.308],.005,.005,0x745a37,'metal',6)
    }
    b.box([x,.526,.219],[.481,.449,.163],0x174b72,'metal',.024)
    b.decal([x,.478,.306],.27,.061,label('ARED   '+(s<0?'A':'B'),'#195783','#e8eef2',187,38))
    b.rod([x,.365,.252],[x,.569,.497],.062,p.gray,'metal',26)
    // Flywheels and the pivots for the two compression cylinders.
    const unit=s*.429
    b.rod([unit-.074,.552,.39],[unit+.074,.552,.39],.156,p.blue,'metal',34)
    b.rod([unit-.088,.552,.39],[unit+.088,.552,.39],.126,0x102e45,'metal',34)
    b.rod([unit-.094,.552,.39],[unit+.094,.552,.39],.069,p.alum,'metal',24)
    b.rod([unit-.107,.552,.39],[unit+.107,.552,.39],.031,p.black,'metal',18)
    const pivot:XYZ=[s*.486,.558,.401]
    const tip:XYZ=[s*.486,-.314,.534]
    b.rod(pivot,tip,.048,0x164974,'metal',28)
    const start:XYZ=[s*.536,.499,.289]
    const piston:XYZ=[s*.536,.203,.338]
    const end:XYZ=[s*.537,-.355,.432]
    b.rod(start,piston,.027,0xbcc3c8,'metal',19)
    b.rod(piston,end,.042,0x151c25,'metal',22)
    for(const q of [piston,end])b.rod([q[0],q[1]-.027,q[2]],q,.044,p.alum,'metal',19)
    b.cable([[s*.539,-.355,.431],[s*.527,-.364,.357],[s*.56,-.141,.239],[s*.541,.451,.199]],.005,p.black)
    b.box([s*.49,-.336,.471],[.121,.138,.204],0x174871,'metal',.019)
    b.box([s*.497,-.315,.66],[.069,.084,.38],blue,'metal',.006)
    b.box([s*.497,-.358,.664],[.038,.009,.347],p.alum,'metal')
    for(let i=0;i<7;i++)b.rod([s*.497,-.367,.539+i*.042],[s*.497,-.36,.539+i*.042],.007,p.black,'rubber',7)
    b.box([s*.497,-.311,.831],[.097,.112,.107],gold,'metal',.006)
    b.box([s*.497,-.376,.832],[.059,.03,.029],p.black,'rubber')
    b.rod([s*.54,-.319,.846],[s*.411,-.319,.846],.032,p.gray,'metal',16)
    b.at([s*.521,.154,.457],()=>{
      b.box([0,0,0],[.108,.156,.071],0x175177,'metal',.014)
      b.fitting('Exercise log',[0,0,.036],.1,.13,()=>document(b,[0,.004,.0004],.088,.12,s<0?'ARED LOG':'LOAD GUIDE',s<0?['MARA  SQUAT 140','JON   DEADLIFT 165','AIKO  HEEL 190','LENA  BENCH 70']:['SQUAT  1.0 X BW','DEADLIFT  1.1','HEEL RAISE  1.4','BENCH  0.5'],{hold:'clip'}))
    },[-.15,0,.042])
  }
  b.box([0,.476,.345],[.514,.246,.096],0x143e62,'metal',.02)
  b.fitting('Load display',[0,.495,.394],.44,.17,()=>{
    // The crew turns this crank to set the load, and reads it here.
    cover(b,[0,0,.006],.42,.15,.006,0x2a2f34,'anodized',.01)
    cover(b,[-.095,.012,.0085],.17,.062,.003,0x12161a,'polymer',.004)
    b.box([-.095,.012,.0089],[.156,.05,.001],0x9bab98,'polymer')
    turned(b,[.125,-.004,.006],[[.05,0],[.05,.008],[.044,.012],[.02,.012],[.018,.03],[0,.03],[0,0]],0xb2b6b5,'metal',36)
    cover(b,[.145,-.004,.041],.07,.018,.01,0xc9ccca,'metal',.008);b.disc([.171,-.004,.052],.009,.024,0x17191c,'rubber',18)
    b.detail(()=>{
      write(b,[-.115,.012,.0097],.034,'145',0x1d2520,{weight:.12,lift:.0001});write(b,[-.05,.004,.0097],.014,'LB',0x1d2520,{lift:.0001})
      write(b,[-.095,.057,.0064],.0088,'ADJUSTED LOAD',0xd9ddd9,{lift:.0001});write(b,[.125,.06,.0064],.0088,'LOAD CRANK',0xd9ddd9,{lift:.0001})
      for(let i=0;i<4;i++){b.disc([-.155+i*.04,-.043,.008],.0075,.006,[0x3f7a54,0x6a7277,0x6a7277,0xa83a2c][i],'polymer',14);write(b,[-.155+i*.04,-.061,.0064],.0056,['ON','SET','REPS','ZERO'][i],0xd9ddd9,{lift:.0001})}
      ringBolts(b,[.125,-.004,.0175],.034,6,.003);led(b,.03,.03,.006,true)
      for(const s of [-1,1])for(const t of [-1,1])screw(b,s*.2,t*.065,.006,.0038)
    })
  })
  b.rod([-.531,-.321,.845],[.531,-.321,.845],.021,p.alum,'metal',18)
  for(const s of [-1,1]){
    b.rod([s*.101,-.321,.845],[s*.366,-.321,.845],.025,0x24272a,'rubber',15)
    b.rod([s*.187,-.321,.845],[s*.209,-.321,.845],.026,0x333a43,'rubber',12)
  }
  b.box([0,-.813,.178],[.44,.086,.027],p.gray,'metal')
  b.decal([0,-.813,.194],.396,.063,label('A R E D','#1a3e5d','#f0efe6',223,32))
  b.rod([.814,-.624,.155],[.752,-.607,.516],.018,p.gray)
  laptop(b,[.719,-.591,.566],[.189,-.511,-.107],2,.805,-.818)
  coiled(b,r,[-.699,-.517,.233],.08,0xd7d7c8,5)
  terminal(b,[-.751,-.792,.142],.019)
  b.cable([[-.752,-.793,.198],[-.794,-.711,.226],[-.763,-.624,.282],[-.711,-.559,.213]],.008,p.dark)
  b.light([-.321,-.441,.924],.401,[.944,.982,1])
}

// Aft wall, as seen from the treadmill. Oxygen generation in bay 5,
// air revitalization in bay 4.
function air(b:Build,r:Random,w:number,h:number,first:boolean){
  frame(b,w,h,first?'OXYGEN GENERATION':'AIR REVITALIZATION',first?'NOD3 A5':'NOD3 A4')
  const span=w-.174
  b.box([0,0,.078],[span,1.763,.074],p.cream,'paint',.007)
  plate(b,'air',[0,.805,.121],span,.119)
  plate(b,'interfaces',[0,-.787,.121],span,.105)
  for(const s of [-1,1]){
    const x=s*span*.249
    b.box([x,.063,.121],[span*.494,1.337,.087],first?0x41494c:0xe4e3db,'paint',.013)
    for(let i=0;i<3;i++){
      const y=.503-.449*i
      if(first){
        b.box([x,y,.163],[span*.483,.439,.05],0x222c31,'rubber',.008)
        for(const k of [-1,1])b.box([x+k*.23,y,.19],[.05,.027,.008],0x99a292,'soft')
        b.decal([x,y,.191],.189,.039,label(['WATER INLET','HYDROGEN DOME','POWER SUPPLY','OXYGEN OUTLET','NITROGEN PURGE','CONTROLLER'][i*2+(s>0?1:0)],'#d6d9ce','#232225',172,36))
      }else{
        plate(b,s>0?'drawer':'gauges',[x,y+.088,.17],span*.46,.222)
        b.box([x,y-.103,.178],[span*.461,.186,.029],0xcccbbd,'paint',.006)
        vent(b,x,y-.103,.196,.344,.114,8)
      }
    }
    handle(b,x+s*.188,.014,.21,.771,blue,true,.016)
    b.box([x,-.663,.166],[span*.48,.119,.057],p.white,'paint',.011)
    controls(b,[x,-.667,.198],span*.413,.086,first?1:6)
  }
  distribution(b,r,span*.477,h,.199,true)
  serviceLoop(b,r,-.472,.539,.167,.316,1,2)
  serviceLoop(b,r,.418,-.276,.194,.295,-1)
  if(first){
    b.rod([-.431,.122,.202],[-.112,.236,.313],.017,p.gray)
    b.box([-.232,.205,.342],[.419,.298,.063],p.silver,'metal',.01)
    laptop(b,[-.234,.23,.422],[-.071,.14,-.05],0,.96,-.961)
    coiled(b,r,[-.408,-.006,.276],.099,0xe4dece,4)
    b.fitting('Water procedure',[.28,.25,.2],.25,.37,()=>{
      cover(b,[0,0,.016],.24,.345,.016,0xb58f55,'soft',.01)
      cover(b,[0,.158,.026],.1,.024,.012,m.aluminum,'metal',.005);b.box([0,.151,.034],[.078,.016,.005],m.nickel,'metal',.002)
      document(b,[.004,-.012,.0175],.214,.296,'OXYGEN GENERATOR',['1  CHECK FEED WATER BAG','2  N2 PURGE  90 SEC','3  POWER SUPPLY  ON','4  CURRENT  24 AMP','5  WAIT FOR H2 VENT','6  O2 FLOW  2.3 KG / DAY','','*STOP IF H2 SENSOR RISES','INITIALS  AK  12/22'],{hold:'none',curl:.35})
    })
    bag(b,r,[.073,-.436,.219],.553,.311,.194)
  }else{
    b.box([-.167,.18,.236],[.462,.492,.102],0xadb2b0,'metal',.016)
    fan(b,-.166,.181,.296,.178)
    loom(b,r,[[-.121,-.078,.263],[-.082,-.11,.364],[.319,-.127,.367],[.519,-.203,.247]],.032,6)
  }
}


function logistics(b:Build,r:Random,w:number,h:number,section=0,side=0,up=false){
  b.box([0,0,.045],[w-.012,h-.012,.116],0x757671,'metal')
  for(const s of [-1,1]){
    for(let k=-1;k<=1;k++){
      bag(b,r,[s*.224*w,k*h*.319,.109],w*.475,.318*h,.277+r.f()*.059,r.range(-.105,.103))
    }
    const k=section*2+(s>0?1:0)
    b.box([s*.224*w-.03,.09,.405],[.15,.044,.012],0xf0ede2,'soft',.002)
    b.fitting('Bag number',[s*.224*w-.03,.09,.4115],.16,.06,()=>b.detail(()=>
      write(b,[0,0,0],.021,['1.0-2216','M01-408','2.0-0937','0.5-7713','CTB 3140','3.0-1182'][(k+(up?3:0)+(side>0?1:0))%6],0x24272b,{weight:.1,slant:.7,lift:.0003})))
    ratchet(b,[[s*.315*w,-h*.481,.133],[s*.293*w,-h*.375,.386],[s*.186*w,-h*.157,.427],
      [s*.039*w,.037,.441],[-s*.277*w,h*.361,.405],[-s*.384*w,h*.486,.143]],.03,0xb6b3a7,false,.71)
  }
}

export function nodeThreeRack(b:Build,r:Random,w:number,h:number,section:number,side:number){
  if(section>=2)return stowage(b,()=>logistics(b,r,w,h,section,side))
  if(side>0)air(b,r,w,h,section===0)
  else if(section===0)treadmill(b,r,w,h)
  else hygiene(b,r,w,h)
}

export function nodeThreeSlab(b:Build,r:Random,span:number,length:number,section:number,up:boolean){
  const w=length,h=span
  b.at([0,0,0],()=>{
    if(section>=2)return stowage(b,()=>logistics(b,r,w,h,section,0,up))
    if(!up){
      frame(b,w,h,'WATER RECOVERY  '+(section+1),'NOD3 D'+(5-section),.742)
      waterRecovery(b,w-.149,h-.191,section===1?2:1)
      return
    }
    frame(b,w,h,'AVIONICS  '+(2-section),'NOD3 O'+(5-section))
    plate(b,'connectors',[0,.726,.132],w-.193,.246)
    for(let i=0;i<3;i++){
      const y=.347-i*.468
      b.box([0,y,.109],[w-.18,.465,.111],0xc5c6bf,'paint',.011)
      if(i===0)plate(b,'drawer',[0,y,.168],w-.204,.433)
      if(i===1){
        controls(b,[0,y,.168],.715,.347,7+section)
        for(const s of [-1,1])vent(b,s*.454,y,.17,.106,.29,16)
      }
      if(i===2)bag(b,r,[0,y,.156],.887,.412,.176)
    }
    for(const s of [-1,1]){
      const x=s*.487
      handle(b,x,.075,.214,.813,blue,true)
      loom(b,r,[[x,.791,.133],[x,.634,.237],[x*.75,.435,.327],[x*.884,.144,.219],[x,-.31,.214]],.028,4)
    }
  },[0,0,up?-Math.PI/2:Math.PI/2])
}

