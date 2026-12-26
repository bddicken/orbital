import {CircleGeometry,Matrix4} from 'three'
import {Build,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,scalePlate,stock,warning} from './markings'
import {annulus} from './rings'

// The gauge face is recessed in a turned bezel. Keep the glass edge,
// needle, arbor and mounting ferrule when the pressure hatch swings.
export function pressureGauge(b:Build,p:XYZ,r:number,reading=.48){
  b.at(p,()=>{
    b.disc([0,0,.001],r*1.065,.014,m.nickel,'metal',32)
    b.disc([0,0,.012],r,.016,m.seal,'rubber',32)
    annulus(b,[0,0,.025],r*1.015,r*.85,.014,m.gun,'metal')
    annulus(b,[0,0,.0241],r*.884,r*.789,.006,m.silver,'metal')
    const face=new CircleGeometry(r*.807,32)
    b.piece(face,new Matrix4().makeTranslation(0,0,.0207),0xffffff,'print',scalePlate(15,'PSID'))
    face.dispose()
    b.at([0,0,.0225],()=>{
      b.box([.196*r,0,0],[.823*r,r*.041,.0017],m.black)
      b.box([-.166*r,0,.0002],[.121*r,r*.09,.0021],m.gun,'metal')
    },[0,0,-(.76+1.48*reading)*Math.PI])
    b.disc([0,0,.023],r*.085,.0042,m.iron,'metal',12)
    b.disc([0,0,.025],r*.048,.0014,m.straw,'metal',9)
    for(let i=0;i<4;i++){
      const a=(i+.5)*TAU/4
      screw(b,Math.cos(a)*r*.935,Math.sin(a)*r*.935,.025,r*.041)
    }
  })
}

export function hatchNotice(b:Build,p:XYZ,heading:'CAUTION'|'EVA HATCH'|'CREW LOCK'){
  // Representative identification on a captive plate, as in ISS063-E-034981.
  const ink=tile('Crew lock '+heading,208,172,g=>{
    g.fillStyle='#f3f0e9';g.fillRect(0,0,208,172)
    g.strokeStyle='#a53025';g.lineWidth=5
    for(let x=-164;x<212;x+=14){
      g.beginPath();g.moveTo(x,0);g.lineTo(x+172,172);g.stroke()
    }
    g.fillRect(9,9,190,154)
    g.strokeStyle='#5f5951';g.lineWidth=1;g.strokeRect(9,9,190,154)
    g.fillStyle='#962722';g.textAlign='center';g.font='bold 20px Helvetica'
    g.fillText(heading,104,43,154)
    g.fillRect(22,53,164,1.5)
    g.fillStyle='#2a2b2f';g.font='bold 12px Helvetica'
    g.fillText(heading==='CREW LOCK'?'EQUIPMENT LOCK':'QUEST  •  CREW LOCK',104,74)
    g.font='13px Helvetica'
    g.fillText(heading==='CAUTION'?'Pressure vessel':'Pressure hatch',104,95)
    g.fillText(heading==='CAUTION'?'End bulkhead':'Hatch seal',104,112)
    g.fillRect(22,123,164,1.5)
    g.font='bold 14px Helvetica';g.fillText('KEEP CLEAR',104,145)
  })
  b.at(p,()=>{
    cover(b,[0,0,-.0008],.157,.133,.018,m.shell,'paint',.006)
    b.decal([0,0,0],.141,.117,ink)
    studs(b,[0,0,-.0008],.145,.121,false,.0032)
  },[0,0,heading==='CAUTION'?.262:heading==='EVA HATCH'?.04:.138])
}

const blue=0x08649d
function selector(b:Build){
  b.disc([0,0,.005],.079,.011,m.tungsten,'metal',36)
  annulus(b,[0,0,.015],.075,.053,.009,m.aluminum,'metal',40)
  b.disc([0,0,.028],.04,.049,blue,'metal',28)
  b.disc([0,0,.021],.046,.008,0x124668,'metal',28)
  for(let i=-6;i<=6;i++)b.at([0,0,.016],()=>{
    b.box([0,.068,0],[.0018,i%3===0?.011:.006,.0022],i>=5?m.red:m.gun)
  },[0,0,i*.28])
  // Continuous scalloped rim and recessed centre of the blue handwheel.
  const rows=[[.63,.037],[.93,.04],[1,.046],[1,.065],[.944,.07],[.54,.073],[.26,.072],[.21,.069]]
  b.loft(rows.map(([scale,z])=>Array.from({length:60},(_,i):XYZ=>{
    const a=TAU*i/60,r=scale*(.053+.019*(.5+.5*Math.cos(a*6))**.72)
    return [r*Math.cos(a),r*Math.sin(a),z]
  })),blue,'metal')
  b.disc([0,0,.067],.016,.006,0x1d4059,'metal',20)
  b.disc([0,0,.071],.009,.004,m.aluminum,'metal',6)
  b.disc([0,0,.073],.004,.0017,m.seal,'rubber',6)
  b.at([0,0,.0722],()=>b.box([.048,0,0],[.037,.006,.003],m.ceramic),[0,0,TAU/3])
  for(const s of [-1,1]){
    b.disc([s*.068,-.044,.011],.007,.019,m.tungsten,'metal',9)
    screw(b,s*.068,-.044,.0205,.004)
  }
}
function toggles(b:Build){
  for(const i of [-1,1]){
    const y=.039*i
    cover(b,[-.139,y,.131],.094,.059,.009,0x90938d,'metal',.006)
    for(const j of [-1,1]){
      const x=-.139+j*.022
      b.disc([x,y,.133],.015,.006,m.seal,'rubber',14)
      b.disc([x,y,.137],.012,.009,m.aluminum,'metal',6)
      b.disc([x,y,.143],.008,.006,m.black,'rubber',12)
      b.rod([x,y,.144],[x,y+.009*i,.168],.0038,m.nickel,'metal',9)
      b.rod([x,y+.006*i,.161],[x,y+.011*i,.174],.0053,m.gun,'rubber',9)
      legend(b,[x,y+i*.041,.1248],.04,.012,(i>0?'COM ':'AUX ')+(j>0?'2':'1'))
    }
    for(const x of [-.18,-.098]){
      b.cable([[x,y-.019,.13],[x,y-.019,.17],[x,y-.015,.179],
        [x,y+.015,.179],[x,y+.019,.17],[x,y+.019,.13]],.0026,m.silver,'metal',11,6)
      for(const sign of [-1,1])b.disc([x,y+sign*.019,.132],.005,.007,m.iron,'metal',8)
    }
  }
}

const pipeAxis=.177
// The connection point stays on the centre line of the fabric sleeve.
// The collar captures its first 11 mm, even on the simplified mesh.
export const connection=(s:number):XYZ=>[s*.438,0,pipeAxis]
function coupling(b:Build,s:number){
  const x=s*.313
  cover(b,[x,0,.119],.205,.162,.016,m.seal,'rubber',.011)
  cover(b,[x,0,.133],.201,.157,.016,m.aluminum,'metal',.009)
  studs(b,[x,0,.133],.18,.137,false,.0046)
  cover(b,[s*.264,0,.192],.062,.119,.061,m.tungsten,'metal')
  cover(b,[s*.263,0,.198],.052,.107,.008,0xb9b6ad,'metal')
  for(const sign of [-1,1]){
    const y=sign*.024
    b.rod([s*.287,y,pipeAxis],[s*.412,y,pipeAxis],.017,m.nickel,'metal',14)
    for(const k of [.296,.372,.392]){
      b.rod([s*k,y,pipeAxis],[s*(k+.011),y,pipeAxis],.021,
        k===.372?m.seal:m.silver,k===.372?'rubber':'metal',12)
    }
    // Ears of the over-centre latch, with a cross pin and keeper.
    b.box([s*.334,.054*sign,.157],[.044,.032,.057],m.iron,'metal',.005)
    b.box([s*.329,.053*sign,.189],[.026,.018,.049],m.nickel,'metal',.004)
    screw(b,s*.263,sign*.039,.198,.005)
    b.disc([s*.263,.011*sign,.199],.0038,.003,m.iron,'metal',9)
  }
  b.rod([s*.331,-.069,.205],[s*.331,.069,.205],.011,m.tungsten,'metal',11)
  cover(b,[s*.318,0,.223],.062,.091,.023,m.nickel,'metal',.007)
  cover(b,[s*.318,0,.226],.053,.082,.005,m.aluminum,'metal',.004)
  for(const a of [-1,1])for(const t of [-1,1])screw(b,s*.318+a*.018,.03*t,.226,.0033)
  b.box([s*.319,0,.228],[.036,.009,.004],m.iron,'rubber')
  b.box([s*.319,0,.231],[.028,.006,.003],m.straw)
  cover(b,[s*.413,0,.216],.042,.102,.076,m.tape,'soft',.009)
  b.rod([s*.425,0,pipeAxis],[s*.449,0,pipeAxis],.038,m.ceramic,'soft',22)
  b.rod([s*.437,0,pipeAxis],[s*.443,0,pipeAxis],.039,m.nickel,'metal',22)
  legend(b,[x,-.099,.107],.147,.024,s<0?'EMU   1':'EMU   2')
  warning(b,[s*.28,.105,.1069],.07,'lift')
  stock(b,[s*.367,.105,.1069],.077,s<0?7:8)
}

export function consolePanel(b:Build){
  cover(b,[0,0,.106],.871,.263,.212,0xd7dbd9,'paint',.012)
  cover(b,[0,0,.116],.405,.236,.012,m.gun,'metal',.007)
  cover(b,[0,0,.124],.399,.23,.009,m.ceramic,'paint',.007)
  studs(b,[0,0,.124],.378,.211,false)
  b.at([0,.004,.124],()=>selector(b))
  legend(b,[0,-.092,.1248],.138,.02,'DEPRESS')
  toggles(b)
  pressureGauge(b,[.135,.031,.126],.047)
  legend(b,[.134,.094,.1248],.083,.013,'CABIN')
  cover(b,[.132,-.055,.129],.097,.047,.006,m.gun,'metal',.008)
  for(const s of [-1,1]){
    const x=.132+s*.023
    b.disc([x,-.055,.131],.014,.007,m.nickel,'metal',14)
    b.disc([x,-.055,.135],.0096,.006,s<0?0x234531:0x613932,'polymer',14)
    legend(b,[x,-.091,.1248],.044,.013,s<0?'LOCK':'VENT')
    coupling(b,s)
  }
}
