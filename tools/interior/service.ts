import {nameplate} from './fittings/nameplate'
import {timePanel,localControl} from './fittings/service-clock'
import {files} from './fittings/procedures'
import {toolBoard,pouchCase} from './fittings/tool-board'
import {toru,utilityCamera,arm} from './toru'
import {Build,type XYZ,Random,palette as p,TAU,Z,Y} from './mesh'
import {handle,vent,flag,laptop,bag} from './equipment'
import {loom,serviceLoop,coiled,terminal} from './harness'
import {label} from './atlas'
import {russianControls as controls} from './fittings/controls'
import {telephoto} from './observatory'

const drab=0x979471,aluminium=0xb7bbae
const amber=0xe3b32e,dark=0x24231f,cyan=0x32698a

// Camera bodies and removable lenses are carried independently. Each
// barrel is machined in sections with a manual focus ring and end cap.
function barrel(b:Build,length:number,radius:number){
  const R=radius
  for(const [position,h,width,finish] of [
    [.035,.07,1,0x1e1e22],[.137,.139,.933,0x363433],[.244,.075,.96,0x222324],[.405,.25,.974,0x18191d],
    [.642,.24,.859,0x373937],[.776,.085,.86,0x151516],[.846,.078,.81,0x282726],[.932,.116,.745,0x141516],
  ]){
    b.disc([0,0,position*length],width*R,h*length,finish,'rubber',24)
  }
  for(const z of [.067,.227,.266,.504,.791,.887,.951])b.hoop([0,0,z*length],(z<.6?.97:z<.868?.859:.747)*R,.0026,z===.266?0xbb914e:0x303132,'metal',26)
  for(let j=0;j<22;j++){
    const a=TAU*j/22
    b.rod([R*Math.cos(a),R*Math.sin(a),.297*length],[R*Math.cos(a),R*Math.sin(a),.499*length],.0019,0x373837,'rubber',4)
  }
  b.disc([0,0,length],R*.682,.014,0x262622,'metal',26)
  b.disc([0,0,length+.007],R*.541,.007,0x182638,'visor',26)
  b.box([0,.84*R,length*.641],[.034,.012,.041],dark,'rubber')
}
function cameraBoard(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.075],[w*.916,h*.949,.095],0x928c7b,'soft',.027)
  for(let k=0;k<5;k++){
    const x=(k%2?-.239:.214)*w,y=h*(.349-k*.156)
    const l=r.range(.178,.28),rad=r.range(.048,.078)
    b.at([x,y,.183],()=>{
      b.at([0,-l*.5,0],()=>barrel(b,l,rad),[-Math.PI/2,0,0])
      for(const s of [-1,1]){
        const y=l*.221*s
        b.cable([[-rad*1.33,y,-.081],[-rad*.99,y,.035],[0,y,.077],[rad*.99,y,.037],[rad*1.33,y,-.081]],.009,0x242323,'soft',9)
        b.box([rad,y,.023],[.034,.026,.018],p.gray,'metal')
      }
    },[.014,0,r.range(-.32,.32)])
  }
  telephoto(b,[-.112,.415,.284],[-.37,-.076,.232],.189)
  telephoto(b,[.121,-.404,.29],[.27,.034,-.139],.193)
  arm(b,[[-.376,.151,.112],[-.34,.249,.212],[-.095,.312,.184]])
  arm(b,[[.314,-.164,.12],[.334,-.341,.215],[.173,-.489,.203]])
  b.box([-.172,-.523,.141],[.232,.326,.084],0x423932,'soft',.034)
  b.box([-.172,-.448,.202],[.239,.139,.038],0x494139,'soft',.018)
  b.box([-.158,-.51,.228],[.033,.106,.02],p.black,'rubber')
  coiled(b,r,[.068,.056,.149],.083,p.rubber,4)
  b.decal([.023,.418*h,.124],.213,.047,label('ФОТОТЕХНИКА','#d7d4bf','#171e1b',194,43))
}
export function communications(b:Build,r:Random,w:number,x=0){
  const width=Math.min(w*.89,.802)
  b.at([x,.102,.081],()=>{
    b.box([0,.019,.048],[width,.73,.143],0x7c8176,'metal',.018)
    b.box([0,.203,.125],[width*.967,.341,.029],0x989c8b,'metal',.006)
    controls(b,[width*.159,.207,.141],width*.601,.326,2)
    controls(b,[.084,-.161,.121],width*.582,.313,4)
    const handset=-width*.342
    b.disc([handset,.232,.141],.086,.032,0x292a29,'rubber',30)
    for(let i=-5;i<6;i++)b.box([handset,.232+i*.012,.161],[.139-Math.abs(i)*.006,.003,.012],0x626361,'metal')
    b.box([handset,-.122,.16],[.123,.366,.048],p.bolt,'metal',.015)
    for(const s of [-1,1]){
      b.box([handset,-.107+s*.149,.217],[.09,.102,.107],0x1c1b1b,'rubber',.025)
      b.disc([handset,-.107+s*.149,.274],.043,.01,0x242323,'rubber',12)
    }
    b.box([handset,-.107,.252],[.061,.295,.059],0x282626,'rubber',.019)
    const coil:XYZ[]=[]
    for(let j=0;j<=172;j++){
      const t=j/172
      const angle=t*TAU*22
      coil.push([handset+.207*t+Math.cos(angle)*.014,-.28-.33*Math.sin(Math.PI*t)+.015*Math.sin(angle),.199+.019*Math.sin(angle)+.128*Math.sin(Math.PI*t)])
    }
    // Socket and flexible strain relief for the two ends of the handset cord.
    const jack=handset+.207
    terminal(b,[jack,-.288,.119],.014,p.gray)
    coil.push([jack+.013,-.276,.19],[jack,-.288,.175])
    b.rod([handset+.014,-.28,.194],[handset+.014,-.284,.211],.009,p.rubber,'rubber',8)
    b.cable(coil,.0039,p.black,'rubber',188,5)
    terminal(b,[width*.174,-.217,.126],.027,p.gray)
    loom(b,r,[[width*.174,-.217,.177],[.183,-.394,.235],[.193,-.617,.207],[.329,-.722,.138],[.35,-.789,.036]],.026,4,p.black)
    // The communications placard sits on a folded flange above the loudspeaker.
    b.box([.037,.379,.104],[.269,.069,.023],aluminium,'metal')
    nameplate(b,[.037,.407,.122],.224,.047,.012,label('РАДИОСВЯЗЬ','#ece8d7','#21241c',184,38))
  })
}
function avionics(b:Build,r:Random,w:number,h:number,light:boolean){
  b.box([0,.013,.052],[w-.035,h-.045,.119],light?drab:0x575b55,'metal',.017)
  for(let i=0;i<4;i++){
    const y=(1.5-i)*h*.238
    const width=w*.832
    const hue=light?0xbbbaac:i%2?0x385f7f:0x4c6e7a
    b.box([0,y,.148],[width,h*.228,.134],hue,'metal',.011)
    controls(b,[-.133*width,y,.218],width*.693,h*.214,light?i:3+i)
    for(let j=0;j<3;j++){
      const x=width*.376
      terminal(b,[x,y+h*.052*(j-1),.218],.028,j%2===0?p.bolt:p.alum)
    }
    for(const s of [-1,1])handle(b,s*w*.445,y,.136,.184,p.gray,true,.009)
    for(let j=0;j<6;j++)b.disc([-.29*width+j*.029,y-h*.097,.222],.005,.005,r.chance(.13)?0xb9e8a3:0x283329,'lamp',7)
    if(i%2===0){
      serviceLoop(b,r,width*.366,y,.224,.139,-1,2)
      loom(b,r,[[width*.38,y-.043,.273],[width*.419,y-.15,.326],[width*.49,y-.232,.316],[width*.508,y-.448,.221],[width*.53,y-.476,.09]],.033,3,p.padded)
    }
  }
  for(const s of [-1,1]){
    const x=s*(w*.46)
    b.rod([x,-h*.5,.204],[x,h*.5,.204],.017,amber)
    for(let i=-2;i<=2;i++)b.rod([x,.419*i,.107],[x,.419*i,.218],.018,p.bolt)
  }
}

export function serviceWall(b:Build,r:Random,w:number,h:number,side:number,i:number,hab:boolean){
  const paint=hab?0xb5ab86:0xaaa791
  b.box([0,0,.017],[w-.013,h-.004,.045],paint)
  for(const t of [-1,1]){
    b.box([0,h*t*.341,.049],[w-.025,h*.299,.025],hab?0xb3ab96:0xa7a89e)
    b.box([t*(w*.5-.041),0,.058],[.037,h-.017,.041],hab?0xb5ac92:aluminium,'metal')
  }
  if(!hab){
    if(i===0&&side<0)communications(b,r,w)
    if(i===1&&side<0)toru(b,r,w)
    if(i===1&&side>0)portableGear(b,r,w,h)
    if(i===2&&side>0)communications(b,r,w*.97)
    if(i===3&&side>0)avionics(b,r,w,h,true)
    if((i===0&&side>0)||(i===3&&side<0))cameraBoard(b,r,w,h)
    if(i===2&&side<0){
      b.box([.106,.279,.091],[.689,.779,.126],0x556059,'metal',.012)
      controls(b,[.112,.328,.157],.602,.441,1)
      b.box([.086,-.177,.182],[.647,.447,.236],0xc6c4b2,'paint',.018)
      laptop(b,[.018,.069,.44],[.067,-.213,-.047],
        {foot:[.061,.005,.3],elbow:[-.05,-.005,.373],side:1},3,1.132)
      coiled(b,r,[-.358,-.233,.186],.105,p.white,6)
      bag(b,r,[.025,-.609,.066],.682,.39,.238,-.098)
    }
    if(i===(side<0?0:2))bag(b,r,[.039,-.607,.067],.678,.365,.194,.021)
    return
  }
  if(i===0&&side<0)cameraBoard(b,r,w,h)
  else if(i===1&&side>0)avionics(b,r,w,h,true)
  else if(i===0&&side>0){
    communications(b,r,w)
    laptop(b,[.143,.74,.235],[.303,.02,.083],
      {foot:[.205,.71,.061],elbow:[.291,.594,.147],side:1},3,1.146)
    bag(b,r,[.046,-.794,.138],.795,.411,.334,.041)
  }else if(i>=3)crewDoor(b,w,h,side)
  else if(i===2&&side>0)pantry(b,r,w)
  else {
    avionics(b,r,w,h,false)
    if(i===2)laptop(b,[.064,.064,.339],[.036,-.061,-.052],
      {foot:[w*.231,-.165,.215],elbow:[.198,-.136,.269],side:1},1,1.135)
  }
}

function crewDoor(b:Build,w:number,h:number,side:number){
  b.box([0,0,.06],[w*.927,h*.951,.11],0x5a574a,'rubber',.026)
  b.box([0,0,.108],[w*.894,h*.92,.095],0xc2b898,'paint',.039)
  b.box([0,-.015,.154],[w*.796,h*.772,.018],0xd7ccab,'soft',.01)
  vent(b,0,.684,.159,w*.49,.231,12)
  vent(b,0,-.704,.161,w*.53,.18,9)
  handle(b,w*.297*side,.023,.164,.263,0x393934,true)
  b.box([-.049,.264,.175],[.321,.085,.024],0x645b41,'metal')
  b.decal([-.049,.264,.189],.313,.073,label('КАЮТА   '+(side===1?1:2),'#e8dec5','#262520',215,48))
  for(const y of [-.624,.619]){
    b.box([-w*.433*side,y,.138],[.069,.154,.031],p.alum,'metal')
    b.rod([-w*.431*side,y-.084,.171],[-w*.431*side,y+.088,.171],.016,0x858071)
  }
  b.box([0,.057,.18],[.163,.051,.031],0x755e3f,'soft')
}

function pantry(b:Build,r:Random,w:number){
  b.box([0,.125,.079],[w*.91,1.839,.153],0x8c8666,'paint',.023)
  b.box([0,-.058,.182],[w*.79,.563,.066],0x555547,'metal',.013)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*w*.182
    b.box([x,.052,.24],[w*.164,.273,.083],0x928e7a,'metal',.025)
    b.disc([x,.051,.294],.053,.039,0x45444a,'rubber',16)
    b.disc([x,.051,.318],.041,.031,0xaaa98e,'metal',16)
    b.rod([x,.009,.315],[x,-.092,.318],.014,p.alum)
    b.box([x,-.145,.224],[.086,.047,.018],i===1?p.red:0xc5bfa1)
  }
  b.box([0,.468,.163],[w*.792,.357,.085],0xa8a282,'metal',.01)
  controls(b,[0,.473,.209],w*.781,.343,5)
  b.decal([0,.729,.158],.374,.061,label('КАМБУЗ  /  ПИТАНИЕ','#ebe4d5','#423c2e'))
  handle(b,0,.869,.153,w*.55,p.gray)
  bag(b,r,[.03,-.707,.166],.743,.454,.275,.019)
}

// Food pouches held down by hook-and-loop tape. The drink bags carry
// angled straws and a clip to prevent fluid escaping in weightlessness.
export function food(b:Build,r:Random,at:XYZ,angle:number,i:number,us=false){
  b.at(at,()=>{
    const drink=i%3===1
    const w=r.range(.094,.135),h=r.range(.157,.229)
    const tint=r.pick([0xcdc9b7,0xbab4a2,0xe9ddc4,0xaaa697])
    b.box([0,0,.009],[w+.011,h+.011,.013],0xb6b3a7,'metal',.006)
    b.box([0,0,.025],[w-.004,h-.014,.044],tint,drink?'soft':'metal',.018)
    for(const t of [-1,1]){
      b.box([0,t*(h*.5-.016),.036],[w-.007,.007,.005],0x6e705f,'metal')
      b.box([t*w*.452,0,.028],[.004,h*.783,.004],0xc2bda8,'metal')
    }
    const name=us?(drink?'DRINK MIX':i%2===0?'ENTRÉE':'DESSERT'):(drink?'НАПИТОК':i%2===0?'ОБЕД':'ПИТАНИЕ')
    b.decal([0,.023,.049],w*.841,.036,label(name,'#edece7','#302f27',136,39))
    b.box([0,-.027,.047],[w*.652,.017,.003],r.pick([0xad8f51,0x518484,0x9a5837]),'soft')
    if(drink){
      b.disc([0,h*.322,.048],.018,.014,0xd5d1c5,'paint',12)
      b.cable([[0,h*.322,.052],[0,h*.39,.081],[.006,h*.51,.132],[.007,h*.72,.158]],.0045,0xd2cdaf,'rubber',10)
      b.box([.004,h*.488,.111],[.021,.019,.01],0x9d3827,'paint',.005)
    }
    if(i%4===0)b.box([0,.046,.054],[w+.04,.015,.006],0xd8d8c7,'soft')
  },[0,0,angle])
}
export function mealTable(b:Build,r:Random){
  b.face([.738,-.437,2.607],Y,Z,()=>{
    const red=0x78382d
    b.box([0,0,-.051],[.875,1.341,.099],0x767362,'metal',.021)
    for(const y of [-.322,.322])b.box([0,y,0],[.865,.637,.043],red,'paint',.015)
    for(const s of [-1,1]){
      b.rod([-.342,s*.687,-.055],[.342,s*.687,-.055],.014,p.silver)
      b.box([0,.598*s,-.382],[.054,.033,.73],0x6f725b,'metal')
      b.rod([.281,s*.524,-.054],[0,s*.585,-.566],.014,p.bolt)
      b.rod([-.278,s*.524,-.054],[0,s*.585,-.566],.014,p.bolt)
      b.rod([s*.446,-.626,-.044],[s*.446,.626,-.044],.014,0x274760)
      for(let j=0;j<4;j++)b.box([s*.361,(j-1.5)*.315,.027],[.081,.05,.012],0xd0c5b2,'soft')
    }
    for(let j=0;j<5;j++)b.box([0,(j-2)*.264,.027],[.836,.023,.011],0xcfc9b9,'soft')
    for(let j=0;j<8;j++){
      const x=(j%3-1)*.225+r.range(-.042,.041),y=(Math.floor(j/3)-1)*.394+r.range(-.037,.021)
      food(b,r,[x,y,.035],r.range(-.43,.443),j)
    }
    for(const t of [-1,1]){
      b.disc([t*.321,.567,.09],.058,.108,0xaf6932,'metal',24)
      b.disc([t*.321,.567,.149],.061,.014,p.alum,'metal',24)
      b.hoop([t*.321,.567,.157],.052,.003,p.gray,'metal',22)
      b.rod([t*.354,-.216,.05],[t*.356,-.011,.05],.004,p.alum)
      b.sphere([t*.354,-.229,.05],[.018,.034,.005],0xa3a5a2,'metal')
    }
  })
}

export function wardrobe(b:Build,r:Random){
  // Blue service lockers along the passage to the aft transfer chamber.
  for(const s of [-1,1]){
    const x=s*.964
    b.box([x,0,.086],[.473,2.114,.192],0x706b56,'metal',.017)
    for(let row=0;row<5;row++)for(let col=0;col<2;col++){
      const y=(row-2)*.34,u=x+(col-.5)*.212
      b.box([u,y,.203],[.195,.308,.087],cyan,'metal',.013)
      b.box([u,y,.251],[.174,.278,.014],row%2===1?0x397399:0x305f78,'paint')
      b.box([u+.056,y,.264],[.037,.224,.017],0x164460,'metal')
      b.box([u-.012,y+.072,.263],[.068,.061,.009],0xceb083)
      handle(b,u+.054,y,.268,.143,p.alum,true,.007)
      b.decal([u-.025,y-.086,.261],.063,.027,label('БЛ '+(row*2+col+1),'#ebe7da','#2a2e2d',82,36))
    }
    for(const k of [-1,1]){
      b.box([x,k*.946,.218],[.406,.145,.076],0x8b3d27,'paint',.009)
      for(let i=0;i<13;i++)b.box([x+(i-6)*.029,k*.946,.268],[.011,.122,.026],0xa45e38,'metal')
    }
    b.rod([s*.724,-1.112,.262],[s*.724,1.099,.262],.017,amber)
  }
  b.box([0,.876,.177],[1.347,.295,.193],0xc1baa0,'paint')
  for(let i=0;i<3;i++){
    const x=(i-1)*.437
    b.box([x,.875,.285],[.416,.25,.044],0x697678,'metal')
    controls(b,[x,.874,.309],.401,.24,i===0?5:i)
  }
  flag(b,.004,.704,.103,'RU',.16)
  b.box([0,-.918,.115],[1.261,.326,.207],0x999175,'metal',.023)
  vent(b,-.313,-.886,.224,.544,.201)
  vent(b,.313,-.886,.224,.541,.203)
  coiled(b,r,[-.562,.471,.162],.118,0xd2c9ad,5)
}

function portableGear(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.057],[w*.934,h*.952,.108],0x888679,'metal',.017)
  b.box([0,.328,.123],[w*.902,.834,.032],0xc5c6bf,'soft',.012)
  toolBoard(b,[-.207,.325,.152],'zvezda')
  timePanel(b,[.234,.312,.157])
  files(b,[.212,-.344,.199])
  for(let i=0;i<7;i++){
    const x=-.36+i*.042
    const len=r.range(.105,.177),color=r.pick([0x252a30,0x216499,0xf2c742,0xe65742,0x2f78b9,0x363834])
    b.rod([x,-.471,.164],[x,-.471+len,.164],.009,color,'rubber')
    b.rod([x,-.451+len,.164],[x,-.436+len,.164],.01,0xd4ccb5,'paint')
    b.rod([x,-.469,.164],[x,-.48,.164],.005,p.bolt)
  }
  b.box([-.256,-.448,.174],[.321,.164,.028],0x252723,'soft',.011)
  b.box([-.256,-.385,.188],[.325,.021,.011],0x5a574c,'soft')
  b.fitting('Repair kit',[-.222,-.19,.161],.226,.128,()=>{
    pouchCase(b,[0,0,0],.226,.128,.098)
  })
  for(const s of [-1,1]){
    b.rod([-.5,s*h*.431,.166],[.5,s*h*.431,.166],.014,p.alum)
    for(let j=-1;j<=1;j++){
      b.box([j*.451,s*h*.431,.169],[.028,.061,.046],0x65615a,'metal')
      b.disc([j*.451,s*h*.431,.196],.008,.009,p.dark,'metal',6)
    }
  }
  // The lower rail carries the camera so neither the base of its arm
  // nor the hanging data lead obscures the clock and breakers.
  arm(b,[[.451,-h*.431,.202],[.381,-.652,.281],[.132,-.717,.364]])
  telephoto(b,[.122,-.635,.372],[.091,2.21,.061],.281)
  b.box([.132,-.714,.364],[.139,.016,.084],p.black,'metal',.008)
  b.cable([[.18,-.633,.355],[.211,-.733,.292],[.278,-.788,.269],[.319,-.72,.115]],.004,p.rubber)
  coiled(b,r,[.45,.097,.128],.071,p.black,6)
  b.decal([.206,.712,.14],.249,.036,label('ИНСТРУМЕНТЫ','#e6e2d9','#242223'))
}
function equipmentPouch(b:Build,at:XYZ,w:number,h:number,color:number,caption:string){
  b.at(at,()=>{
    b.box([0,0,.056],[w,h,.154],color,'soft',.037)
    b.box([0,h*.251,.129],[w+.004,h*.462,.044],color,'soft',.017)
    b.box([0,.012,.144],[w*.916,.018,.016],0x434544,'soft')
    b.decal([.011,-h*.201,.136],w*.604,.037,label(caption,'#f1efeb','#2e3034',149,40))
    for(const s of [-1,1])b.box([s*w*.351,0,.145],[.021,h*.927,.018],0x272925,'soft')
  })
}
export function fittings(b:Build,r:Random,side:number,i:number,hab:boolean,h:number){
  const y=h/2-.157
  if(!hab&&i===1&&side<0){
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.222
      equipmentPouch(b,[x,y+.011,.07],.202,.242,j===0?0xc75021:0x315194,['ТОРУ','СБ','ЭКИПАЖ','СВЯЗЬ'][j])
    }
    b.rod([-.505,.283,.155],[-.505,.82,.155],.014,p.alum)
    b.rod([-.505,.247,.207],[-.505,.555,.207],.05,0x994731,'paint',18)
    b.rod([-.505,.337,.207],[-.505,.455,.207],.052,0xece1d0,'soft',18)
    b.rod([-.505,.555,.207],[-.505,.599,.207],.026,p.bolt)
  }else if(i===0||i===2){
    const x=side*.406
    const base=hab?.226:.184
    const tip=hab?.343:.265
    loom(b,r,[[x*.111,y+.072,.141],[x*.7,y,.293],[x,.364,tip],[x*.95,.188,tip+.046],[x,.037,base+.07],[x,-.359,base+.113],[x*.912,-.621,base+.049],[x*.792,-y,.073]],.026,3,p.padded)
    if(side<0&&i===2)utilityCamera(b,[.149,.439,.095],1)
  }
  if(hab&&i===1&&side<0){
    b.box([-.182,.699,.265],[.594,.266,.069],0x888a84,'metal',.011)
    localControl(b,[-.182,.697,.306],.578,.251)
    arm(b,[[.356,.236,.228],[.389,.401,.336],[.195,.481,.369]])
    laptop(b,[.168,.509,.486],[.231,-.127,.087],{pin:[.195,.481,.369]},2,.899)
  }
  if(hab&&i===2&&side>0)equipmentPouch(b,[-.355,.719,.181],.218,.379,0xbc532b,'СМ  22')
  if(!hab&&i===0&&side>0){
    const pos:XYZ=[.079,.615,.412]
    laptop(b,pos,[.311,-.26,-.042],{pin:[.151,.475,.226],side:1},1,.926)
    arm(b,[[.387,.501,.101],[.334,.348,.144],[.151,.475,.226]])
  }
}
