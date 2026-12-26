import {timePanel} from './fittings/service-clock'
import {files} from './fittings/procedures'
import {toolBoard,pouchCase} from './fittings/tool-board'
import {toru,utilityCamera,arm} from './toru'
import {Build,type XYZ,Random,palette as p,TAU} from './mesh'
import {handle,laptop,bag} from './equipment'
import {loom,serviceLoop,coiled,terminal} from './harness'
import {label} from './atlas'
import {russianControls as controls} from './fittings/controls'
import {telephoto} from './observatory'

const drab=0x979471,aluminium=0xb7bbae
const amber=0xe3b32e,dark=0x24231f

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
    b.cable(coil,.0039,p.black,'rubber',186,5)
    terminal(b,[width*.174,-.217,.126],.027,p.gray)
    loom(b,r,[[width*.174,-.217,.177],[.183,-.394,.235],[.193,-.617,.207],[.329,-.722,.138],[.35,-.789,.036]],.026,4,p.black)
    b.decal([.037,.407,.122],.224,.047,label('РАДИОСВЯЗЬ','#ece8d7','#21241c',184,38))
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
      laptop(b,[.018,.069,.342],[.067,-.213,-.047],3,1.132)
      coiled(b,r,[-.358,-.233,.186],.105,p.white,6)
      bag(b,r,[.025,-.609,.066],.682,.39,.238,-.098)
    }
    if(i===(side<0?0:2))bag(b,r,[.039,-.607,.067],.678,.365,.194,.021)
  }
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
  if(!hab&&i===0&&side>0){
    const pos:XYZ=[.079,.594,.277]
    laptop(b,pos,[.311,-.26,-.042],1,.926)
    arm(b,[[.387,.501,.101],[.334,.348,.144],[.151,.475,.226]])
  }
}
