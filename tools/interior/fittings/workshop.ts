import {Build,Random,type XYZ} from '../mesh'
import {toolBoard} from './tool-board'
import {procedureBook} from './procedures'
import {cover,metal as m,screw} from './mechanical'
import {selector} from './ports'
import {driver,pliers,spanner} from './hand-tools'
import {workLight} from './work-light'
import {inscription,legend,stock} from './markings'
import {pad,webbing} from './restraints'
import {tile} from '../atlas'
import {line} from './lines'

const sides=[-1,1],nut=0xb0aca1

function tools(b:Build){
  // The driver handles and clips are held at two points. Give the
  // different shafts enough relief to see the mat between them.
  cover(b,[0,0,.013],.387,.215,.016,0x775039,'soft',.019)
  cover(b,[0,-.066,.021],.373,.071,.012,0x9f6848,'soft',.018)
  const tips=[0xa7412b,0x1f345d,0x323739,0x306779,0x855832,0x1d344a,0x8f351d]
  for(let j=0;j<7;j++){
    const x=(j-3)*.046,theta=.043*Math.sin(j*14.76)
    const y=Math.sin(j+2)*.01
    driver(b,[x,y,.031],-Math.PI/2+theta,tips[j])
    b.box([x,.047,.017],[.024,.019,.021],m.tungsten,'soft')
    b.box([x,-.037,.026],[.013,.016,.014],m.bone,'soft')
    b.detail(()=>{
      b.box([x-.014,.028,.013],[.0016,.115,.002],0xc8a68e,'soft')
      b.box([x+.014,.028,.013],[.0016,.115,.002],0xc8a68e,'soft')
    })
  }
  webbing(b,[0,.046,.041],.365,.026,-.012,0x292e27,.003)
  webbing(b,[0,-.049,.034],.362,.01,.003,0xa37854,.004)
  for(const s of sides){
    for(const y of [-.049,.046]){
      cover(b,[s*.178,y,.043],.014,.036,.031,m.nickel,'metal',.004)
      screw(b,s*.178,y,.043,.0037)
    }
  }
  stock(b,[.081,-.091,.022],.064,4)
}

function probes(b:Build){
  // Multimeter, fused leads and separately restrained probes.
  const black=0x212525
  b.at([-.074,-.242,.234],()=>{
    cover(b,[0,0,.032],.102,.18,.035,0xb9822d,'rubber',.014)
    cover(b,[0,0,.034],.092,.168,.023,0x333633,'polymer',.009)
    cover(b,[0,.047,.036],.079,.046,.005,black,'rubber',.004)
    const lcd=tile('Probe meter',137,68,g=>{
      g.fillStyle='#9eaa98';g.fillRect(0,0,137,68);g.fillStyle='#242825'
      g.font='bold 10px Helvetica';g.fillText('DC',6,16);g.fillText('AUTO',95,13)
      g.font='37px Courier';g.fillText('0.000',9,52,105)
      g.font='17px Helvetica';g.fillText('V',118,49)
      g.fillRect(8,59,111,1.7)
    })
    b.decal([0,.047,.03671],.072,.039,lcd)
    b.box([0,.047,.0378],[.075,.04,.0012],0xdbdedf,'instrumentGlass')
    selector(b,[0,-.017,.034],.021,.63,m.seal)
    inscription(b,[0,.077,.0348],.068,.009,['*МУЛЬТИМЕТР'],m.deck)
    for(const s of sides){
      const col=s>0?m.red:black
      b.disc([s*.02,-.065,.04],.009,.018,col,'rubber',12)
      b.disc([s*.02,-.065,.055],.0061,.023,col,'rubber',10)
      b.disc([s*.022,.015,.036],.005,.006,s>0?m.straw:m.tungsten,'polymer',9)
      b.detail(()=>inscription(b,[s*.022,-.048,.0348],.025,.009,[s<0?'COM':'V Ω'],m.deck))
      // Insulated leads curve back towards the cable ties.
      const x=.124+.019*s
      const path:XYZ[]=[[s*.02,-.065,.064],[s*.016,-.093,.072],[.043,-.129+.008*s,.062],
        [.103,-.133,.037],[x,-.115,.02],[x,-.062,.016]]
      line(b,path,.0027,{jacket:'insulation',color:col})
      b.rod([x,-.063,.016],[x,.016,.016],.0064,col,'rubber')
      b.rod([x,.005,.016],[x,.009,.016],.011,col,'rubber')
      b.rod([x,.016,.016],[x,.049,.016],.0032,col,'polymer')
      b.rod([x,.049,.016],[x,.073,.016],.00138,m.silver)
    }
    for(const k of [-.048,.004]){
      b.box([.124,k,.004],[.082,.021,.012],m.bone,'soft')
      webbing(b,[.124,k,.026],.084,.014,-.012,0x233337,.002)
      for(const s of sides)b.box([.124+s*.04,k,.017],[.011,.015,.023],m.nickel,'metal')
    }
    pad(b,[0,-.068,-.003],.109,.056,m.tungsten)
  },[-1.57,0,.163])
}

function smallParts(b:Build){
  b.at([.267,-.243,.215],()=>{
    // Retained work tray with a spare connector and four captive nuts.
    cover(b,[0,0,.007],.205,.239,.01,m.nickel,'metal',.015)
    cover(b,[0,0,.009],.189,.222,.004,0x383e39,'rubber',.011)
    for(const s of sides){
      b.box([0,.113*s,.017],[.19,.012,.022],nut,'metal',.003)
      b.box([.094*s,0,.017],[.012,.231,.022],nut,'metal',.003)
      for(const t of sides)screw(b,.095*s,.108*t,.024,.0043)
    }
    spanner(b,[-.051,.011,.018],.154,1.488)
    b.box([-.051,.001,.026],[.038,.017,.012],m.tape,'soft',.004)
    b.disc([.031,.05,.022],.034,.028,m.aluminum,'metal',6)
    b.disc([.031,.05,.036],.028,.025,m.tungsten,'machined',20)
    b.disc([.031,.05,.048],.023,.004,m.seal,'rubber',20)
    b.detail(()=>{
      const r=new Random(2919)
      for(let i=0;i<12;i++){
        const a=i*.523599
        b.disc([.031+Math.sin(a)*.016,.05+Math.cos(a)*.016,.052],.00189,.006,r.chance(.24)?m.nickel:0xcfaa66,'metal',6)
      }
    })
    for(const s of sides)for(const t of sides){
      const x=.028+.02*s,y=-.048+.021*t
      b.disc([x,y,.015],.013,.011,m.nickel,'metal',6)
      b.disc([x,y,.022],.006,.007,m.seal,'rubber',12)
      b.disc([x,y,.024],.003,.007,m.aluminum,'machined',10)
    }
  },[-Math.PI/2,0,-.04])
}

function shelf(b:Build,w:number){
  b.box([0,-.292,.262],[w*.961,.061,.474],0x827661,'metal',.013)
  b.box([0,-.26,.259],[w*.925,.011,.442],0xd2cabb,'paint',.004)
  b.box([0,-.253,.261],[w*.88,.015,.398],0x424737,'soft',.005)
  for(const s of sides){
    b.box([s*.409,-.244,.259],[.026,.01,.39],0xccc3ad,'soft')
    b.box([s*.318,-.322,.374],[.09,.039,.086],m.nickel,'metal',.009)
    b.rod([s*.318,-.313,.39],[s*.318,-.6,.062],.014,m.silver)
    b.rod([s*.318,-.397,.292],[s*.318,-.57,.101],.019,m.nickel)
    b.box([s*.32,-.599,.07],[.082,.092,.091],m.iron,'metal',.009)
    b.box([s*.431,-.297,.493],[.046,.05,.037],m.iron,'metal',.007)
    b.box([s*.338,-.296,.536],[.042,.046,.057],m.iron,'metal',.004)
    b.rod([s*.338,-.296,.496],[s*.338,-.296,.541],.014,nut)
  }
  b.rod([-.34,-.296,.544],[.34,-.296,.544],.014,0xb39354,'anodized',16)
  for(let i=-1;i<=1;i++)b.box([i*.279,-.295,.545],[.072,.032,.033],0x333839,'grip',.011)
  legend(b,[-.217,-.289,.5001],.136,.023,'МЛМ  12','foil')
  b.at([-.296,-.23,.235],()=>{
    pliers(b,[0,0,.003],1.359,0x3c5f7d)
    driver(b,[.064,-.014,.001],1.61,0x8b553b)
    webbing(b,[.031,-.016,.015],.162,.024,-.017,0x9b8a63,.004)
    for(const k of [-1,1])b.box([.03+.077*k,-.016,0],[.014,.024,.032],m.nickel,'metal')
  },[-Math.PI/2,0,0])
  probes(b)
  smallParts(b)
}

export function workshop(b:Build,w:number){
  b.fitting('Nauka workshop',[0,0,0],w,1.668,()=>{
    cover(b,[0,.229,.077],w*.936,1.173,.063,0x918e81,'paint',.02)
    toolBoard(b,[-.22,.314,.09],'nauka')
    procedureBook(b,[.179,.416,.084],-.044)
    b.at([.201,.036,.078],()=>tools(b))
    b.box([0,.739,.08],[.597,.07,.012],0x4e4f44,'metal')
    inscription(b,[0,.739,.0869],.563,.055,['*БОРТОВАЯ МАСТЕРСКАЯ'],0xd4c8a9)
    for(const s of sides){
      b.box([s*.411,.374,.074],[.023,.683,.031],m.nickel,'metal')
      for(const t of sides)screw(b,s*.411,.386+t*.289,.09)
    }
    shelf(b,w)
    workLight(b,{anchor:[.41,.544,.089],head:[.359,.361,.491],
      target:[-.07,-.112,.239],roll:-.12,white:[.924,.967,1],bow:[.012,.066,0]})
  })
}
