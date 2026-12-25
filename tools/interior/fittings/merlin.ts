import {Build,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,grab,led,metal as m,screw} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {rim} from './shell'
import {pad} from './restraints'
import {port} from './ports'
import {line} from './lines'
import {coldVolume,merlinShelf} from './merlin-shelf'
import {powerPin,dataPin} from './utilities'

const sides=[-1,1],ivory=0xd3d3cf,dark=0x333437,brass=0xbca879
const x=-.215
function cabinet(b:Build){
  b.box([0,0,-.45],[.462,.302,.053],m.gun,'metal')
  b.box([-.021,.129,-.205],[.46,.046,.422],m.tungsten,'metal')
  b.box([-.021,-.129,-.205],[.46,.046,.422],m.tungsten,'metal')
  for(const [u,width] of [[-.212,.081],[.19,.039]]){
    cover(b,[u,0,.013],width,.304,.444,ivory,'paint',.008)
  }
  for(const s of sides){
    cover(b,[0,s*.138,.0124],.349,.028,.053,ivory,'paint',.003)
    for(const k of [-.245,-.194,.165,.201]){
      screw(b,k,.141*s,.013,.0048,true)
    }
    b.box([.103*s,.134,.016],[.035,.018,.008],m.nickel,'metal')
    for(const k of sides)screw(b,.103*s+.01*k,.134,.02,.004)
  }
  coldVolume(b)
  rim(b,[0,0,.0141],.346,.252,.026,.038,.03,ivory,'paint',5)
  rim(b,[0,0,.017],.304,.215,.025,.009,.008,0xbbac98,'rubber',6)
  rim(b,[0,0,.019],.283,.194,.015,.008,.018,0x363338,'rubber',6)
  for(const s of sides){
    const u=s*.083
    b.box([u,-.13,.022],[.059,.022,.019],m.nickel,'metal')
    for(const t of sides){
      b.box([u+.021*t,-.13,.033],[.015,.017,.015],m.aluminum,'metal')
      b.rod([u+.013*t,-.13,.042],[u+.029*t,-.13,.042],.0061,m.nickel,'machined',12)
    }
  }
  cover(b,[.189,0,.019],.037,.193,.008,0xa09e97,'metal')
  cover(b,[.189,0,.023],.03,.178,.006,m.silver,'metal')
  for(const s of sides){
    screw(b,.189,s*.105,.013,.0044)
    inscription(b,[.189,s*.117,.0137],.039,.009,[s>0?'OPEN     LOCK':'LOCK     OPEN'],ivory)
  }
}

function controls(b:Build,id:number){
  const u=-.214
  const lcd=0x667447
  const rgb=id===3?'+22.0':' +4.0'
  b.box([u,-.042,.014],[.066,.061,.003],dark,'metal')
  cover(b,[u,-.041,.016],.064,.057,.003,ivory)
  cover(b,[u,-.031,.018],.057,.026,.004,m.black,'rubber',.003)
  inscription(b,[u,-.031,.01868],.054,.022,['*TEMP   DISPLAY','SET TEMP   '+rgb,'ACT TEMP   '+rgb],lcd)
  for(let i=-1;i<=1;i++){
    cover(b,[u+.019*i,-.059,.021],.018,.018,.006,0x232323,'rubber',.002)
    led(b,u+.022*i,-.092,.0138,i!==1,i===0?0xb0bd24:0x1c9161,.0058)
    b.detail(()=>inscription(b,[u+.022*i,-.102,.0135],.021,.0067,[['STATUS','MAIN','LOAD'][i+1]],ivory))
  }
  inscription(b,[u+.006,-.081,.0136],.047,.009,['*POWER  CB'],ivory)
  for(const s of sides){
    const a=u+.009+s*.011
    b.disc([a,-.116,.018],.0084,.01,m.nickel,'metal',6)
    b.disc([a,-.116,.024],.0065,.01,m.seal,'rubber',10)
    grab(b,[u+.009+s*.023,-.115,.013],.048,.022,.00234,m.silver,true)
  }
  b.detail(()=>{
    for(const [y,w,text] of [[.057,.041,'DATA  J2'],[.113,.045,'POWER  J1'],[-.136,.037,'PULL OPEN']] as const)
      inscription(b,[u,y,.0136],w,.008,[text],ivory)
  })
}

function badge(b:Build){
  const art=tile('Cold storage insignia',112,162,g=>{
    g.fillStyle='#12273e'
    g.fillRect(0,0,112,162)
    g.strokeStyle='#dec877';g.lineWidth=5;g.strokeRect(2,2,108,158)
    g.fillStyle='#c4e9ea'
    g.font='bold 16px Helvetica';g.textAlign='center';g.fillText('MERLIN',56,141)
    g.translate(56,67)
    g.strokeStyle='#75c6e4';g.lineWidth=4
    for(let i=0;i<6;i++){
      g.rotate(TAU/6);g.beginPath();g.moveTo(0,0);g.lineTo(0,41)
      g.moveTo(-10,26);g.lineTo(0,34);g.lineTo(10,26);g.stroke()
    }
    g.strokeStyle='#df765f';g.lineWidth=2
    g.beginPath();g.ellipse(0,0,52,21,-.62,0,TAU);g.stroke()
  })
  b.decal([.121,-.054,.0528],.049,.071,art)
}

function door(b:Build,id:number){
  const name='MERLIN '+id
  b.part({name,pivot:[0,-.13,.042],axis:[1,0,0],angle:1.619,
    seconds:.91,shift:[0,0,0],labels:['Open locker','Close locker']},d=>{
    cover(d,[0,0,.045],.331,.232,.025,0xb6ab9c,'metal',.016)
    cover(d,[0,0,.052],.319,.222,.011,ivory,'paint',.018)
    cover(d,[0,0,.023],.259,.171,.014,brass,'metal',.012)
    rim(d,[0,0,.027],.286,.199,.014,.012,.007,0xb8a681,'rubber')
    for(const s of sides){
      const u=s*.083
      d.rod([u-.012,-.13,.042],[u+.012,-.13,.042],.0063,m.aluminum,'machined',14)
      d.box([u,-.116,.042],[.023,.028,.012],m.silver,'metal')
      for(const k of [-2,-1,0,1,2])screw(d,.064*k,s*.103,.052,.0032)
      for(const k of [-1,0,1])screw(d,.153*s,.059*k,.052,.0031)
    }
    d.box([0,.114,.042],[.062,.026,.023],m.nickel,'metal')
    cover(d,[0,.121,.059],.047,.016,.013,m.silver,'metal',.003)
    legend(d,[0,.121,.0597],.04,.01,'LOCKED','foil')
    d.disc([-.005,0,.054],.021,.005,m.nickel,'metal',24)
    d.disc([-.005,0,.0562],.018,.004,m.aluminum,'machined',20)
    d.disc([-.005,0,.059],.009,.003,m.iron,'metal',8)
    d.box([-.005,-.002,.061],[.013,.017,.003],m.silver,'metal')
    d.disc([-.005,0,.063],.003,.002,m.seal,'metal',6)
    pad(d,[.042,.022,.052],.024,.105)
    inscription(d,[-.066,.071,.0527],.14,.054,
      ['*'+name,'Microgravity Experiment','Research Locker / Incubator'],0xe8e6e1,.00043)
    stock(d,[-.046,.033,.0526],.052,id+3)
    warning(d,[.01,-.071,.0528],.082,id===5?'cold':'power')
    legend(d,[.1,.073,.0527],.085,.024,name,'yellow')
    d.box([-.114,-.071,.053],[.042,.032,.002],m.tape,'soft')
    legend(d,[-.114,-.071,.0546],.033,.02,'ZERO','blue')
    badge(d)
  })
}

function utilityCable(b:Build,idx:number,power:boolean){
  const y=idx===0?.655:.341,u=-.429
  const top=power?powerPin[idx]:dataPin[idx],v=y+(power?.086:.031)
  const start:XYZ=[top,.854,.0064],end:XYZ=[u,v,.013]
  const r=power?.0156:.0137
  port(b,start,r,'plug',-1)
  port(b,end,r,'plug')
  const out=power?.067:.108
  const rail=power?-.411:-.445
  const path:XYZ[]=idx===0?
    [[top-.016,.858,out],[rail,.821,out+.025],[u-.015,v+.032,out]]:
    [[top-.031,.867,out+.015],[-.357,.889,out+.03],[rail,.843,out+.043],
      [rail,.702,out+.073],[rail-.003,.524,out+.057],[u-.004,v+.039,out+.007]]
  line(b,[[top,.854,.0064+r*2.64],...path,[u,v,.013+r*2.64]],power?.0072:.0054,
    {jacket:power?'loom':'insulation',color:power?ivory:0x252529,
      leads:[0xecf2ea,m.green,m.ceramic,m.ceramic,0x436f4f],ties:idx?[.312,.537,.844]:[.24,.681],
      tags:[[idx?.7:.42,'serial']],index:idx*3+Number(power)})
}

export function merlin(b:Build){
  for(const [i,y] of [.655,.341].entries()){
    const id=i===0?3:5
    b.at([x,y,0],()=>{
      cabinet(b)
      controls(b,id)
      door(b,id)
      merlinShelf(b,id)
    })
    utilityCable(b,i,true)
    utilityCable(b,i,false)
  }
}
