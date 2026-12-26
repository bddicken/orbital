import {crewPatch} from './fittings/crew-patches'
import {clipboard} from './fittings/crew-notes'
import {Build,Random,palette as p,TAU,Y,Z,type XYZ} from './mesh'
import {label,listCard} from './atlas'
import {controls} from './fittings/controls'
import {bag,bolts,fan,handle,laptop,vent} from './equipment'
import {coiled,distribution,loom,serviceLoop,terminal} from './harness'
import {duct,ratchet,stowage} from './textiles'
import {frame} from './labs'
import {waterRecovery} from './fittings/water-recovery'
import {plate} from './instruments'

const blue=0x0e5d89,gold=0xb68b42,mat=0x455737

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
  for(let i=0;i<25;i++){
    const y=(i-12)*.057
    b.box([0,y,.244],[.692,.054,.035],i%4===0?0x404e36:mat,'rubber')
    for(const s of [-1,1])b.disc([s*.315,y,.263],.004,.003,p.bolt,'metal',6)
  }
  b.rod([-.411,-.594,.746],[.411,-.594,.746],.022,p.silver)
  b.rod([-.191,-.594,.746],[.191,-.594,.746],.025,0x444546,'rubber')
  b.box([-.33,-.794,.287],[.181,.12,.053],p.cream,'paint',.008)
  controls(b,[-.33,-.794,.316],.17,.11,5)
  b.box([.39,.742,.27],[.119,.119,.022],0x6a726c,'soft',.009)
  crewPatch(b,[.39,.742,.281],.049,63)
  b.box([.081,.798,.269],[.289,.057,.014],p.white)
  b.decal([.081,.798,.278],.282,.049,label('T2   •   TREADMILL','#e6e5df','#192a35',224,40))
  b.cable([[.557,-.699,.178],[.411,-.764,.43],[.273,-.676,.55],[0,-.654,.727]],.008,p.black)
  // The display folds out from the deck end of the treadmill and faces
  // a runner, whose head points toward the aft wall.
  b.rod([-.031,-.772,.234],[-.034,-.772,.859],.022,p.gray)
  b.rod([-.034,-.774,.85],[-.045,-.809,1.043],.019,p.silver)
  b.face([-.021,-.765,1.091],Y,Z,()=>laptop(b,[0,0,.043],[-.355,.022,.015],
    {pin:[.024,-.048,-.044]},1,.94,-.678))
  distribution(b,r,-.568,h,.216)
  coiled(b,r,[.544,-.494,.294],.086,p.rubber,5)
}

function hygiene(b:Build,r:Random,w:number,h:number){
  frame(b,w,h,'WASTE & HYGIENE','NOD3 F4')
  const steel=0xa6a8a6
  b.box([0,0,.076],[1.176,h-.199,.043],0xcac6ba,'paint',.012)
  for(const s of [-1,1]){
    b.box([s*.558,0,.395],[.046,1.741,.638],p.white,'paint',.017)
    b.box([0,s*.849,.412],[1.123,.055,.672],s>0?p.cream:0x6c6b63,'metal')
    b.box([s*.56,.082,.719],[.052,1.574,.022],blue,'metal')
    handle(b,s*.559,.361,.727,.497,blue,true)
    for(let i=-3;i<=3;i++)railBolt(b,s*.56,.216*i,.736,.006)
    b.rod([s*.521,-.143,.491],[s*.546,-.143,.491],.013,p.alum)
    b.cable([[s*.521,-.143,.491],[s*.416,-.418,.563],[s*.288,-.741,.561]],.005,0x2f2821)
    b.rod([s*.293,-.737,.557],[s*.291,-.772,.443],.017,p.silver)
  }
  b.box([.056,-.779,.394],[.701,.086,.553],p.gray,'metal',.027)
  for(const [lo,hi,rad] of [[-.742,-.697,.24],[-.698,-.66,.223],[-.66,-.325,.203],[-.325,-.289,.197],[-.289,-.27,.177]]){
    b.rod([.047,lo,.407],[.047,hi,.407],rad,steel,'metal',34)
  }
  for(let j=0;j<9;j++){
    const a=TAU*j/9
    b.box([.047+.223*Math.cos(a),-.683,.407+.221*Math.sin(a)],[.043,.057,.034],p.bolt,'metal',.004)
  }
  b.box([.051,-.254,.394],[.332,.062,.407],p.white,'paint',.022)
  b.box([.051,-.204,.392],[.288,.068,.356],0xe2deca,'paint',.027)
  b.box([.051,-.221,.575],[.085,.03,.031],p.silver,'metal',.009)
  duct(b,[[-.057,-.421,.366],[-.274,-.411,.388],[-.447,-.248,.349],[-.451,.145,.257],[-.425,.324,.163]],.044,0xa88155,.017)
  b.box([-.419,.339,.109],[.153,.217,.094],p.white,'paint',.016)
  fan(b,-.414,.364,.165,.051)
  duct(b,[[.436,-.806,.316],[.451,-.237,.257],[.427,.054,.236],[.541,.271,.173]],.023,p.gray,.014)
  clipboard(b,[.045,.445,.0975],.261,.365,listCard('supplies'))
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
        b.box([0,y,0],[.159,.413,.041],0xb69b73,'soft',.017)
        b.box([.076,y,0],[.012,.415,.047],0x20517a,'soft')
        b.box([0,y+.204,.021],[.153,.009,.006],0xaa926e,'soft')
        b.box([r.range(-.033,.031),y+r.range(-.09,.08),.024],[.036,.026,.008],0xd6d3c5,'soft')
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
    b.rod(pivot,tip,.048,0x164974,'metal',10)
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
      b.decal([0,.008,.037],.088,.119,listCard('exercise'))
    },[-.15,0,.042])
  }
  b.box([0,.476,.345],[.514,.246,.096],0x143e62,'metal',.02)
  controls(b,[0,.499,.395],.419,.143,9)
  b.rod([-.531,-.321,.845],[.531,-.321,.845],.021,p.alum,'metal',18)
  for(const s of [-1,1]){
    b.rod([s*.101,-.321,.845],[s*.366,-.321,.845],.025,0x24272a,'rubber',15)
    b.rod([s*.187,-.321,.845],[s*.209,-.321,.845],.026,0x333a43,'rubber',12)
  }
  b.box([0,-.813,.178],[.44,.086,.027],p.gray,'metal')
  b.decal([0,-.813,.194],.396,.063,label('A R E D','#1a3e5d','#f0efe6',223,32))
  b.rod([.814,-.624,.155],[.765,-.624,.468],.018,p.gray)
  laptop(b,[.719,-.591,.566],[.189,-.511,-.107],{pin:[.765,-.624,.468]},2,.805,-.818)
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
        b.decal([x,y,.191],.189,.039,label('OGS   /   '+(4+i+s),'#d6d9ce','#232225',172,36))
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
    laptop(b,[-.234,.23,.475],[-.071,.14,-.05],{pin:[-.234,.172,.369]},0,.96,-.961)
    coiled(b,r,[-.408,-.006,.276],.099,0xe4dece,4)
    b.at([.28,.248,.229],()=>{
      b.box([0,0,0],[.239,.36,.061],0xe4ddc7,'soft',.011)
      clipboard(b,[0,0,.0305],.218,.309,listCard('stowage'))
    },[.091,.02,.081])
    bag(b,r,[.073,-.436,.219],.553,.311,.194)
  }else{
    b.box([-.167,.18,.236],[.462,.492,.102],0xadb2b0,'metal',.016)
    fan(b,-.166,.181,.296,.178)
    loom(b,r,[[-.121,-.078,.263],[-.082,-.11,.364],[.319,-.127,.367],[.519,-.203,.247]],.032,6)
  }
}


function logistics(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.045],[w-.012,h-.012,.116],0x757671,'metal')
  for(const s of [-1,1]){
    for(let k=-1;k<=1;k++){
      bag(b,r,[s*.224*w,k*h*.319,.109],w*.475,.318*h,.277+r.f()*.059,r.range(-.105,.103))
    }
    ratchet(b,[[s*.315*w,-h*.481,.133],[s*.293*w,-h*.375,.386],[s*.186*w,-h*.157,.427],
      [s*.039*w,.037,.441],[-s*.277*w,h*.361,.405],[-s*.384*w,h*.486,.143]],.03,0xb6b3a7,false,.71)
  }
}

export function nodeThreeRack(b:Build,r:Random,w:number,h:number,section:number,side:number){
  if(section>=2)return stowage(b,()=>logistics(b,r,w,h))
  if(side>0)air(b,r,w,h,section===0)
  else if(section===0)treadmill(b,r,w,h)
  else hygiene(b,r,w,h)
}

export function nodeThreeSlab(b:Build,r:Random,span:number,length:number,section:number,up:boolean){
  const w=length,h=span
  b.at([0,0,0],()=>{
    if(section>=2)return stowage(b,()=>logistics(b,r,w,h))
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
