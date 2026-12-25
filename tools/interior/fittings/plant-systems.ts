import {Build} from '../mesh'
import {cover,grab,latch,led,metal as m,screw,studs} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {port,toggle} from './ports'
import {line} from './lines'

const sides=[-1,1]
const enamel=0xd8d6cb,ivory=0xe3e0d4,steel=0x9c9a92

// Each switched channel is flanked by two bent-wire guards. The lamps
// next to the toggles show the channels and the lower row the loads.
function power(b:Build){
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const x=-.425+.093*i,y=-.113-.051*j,id=1+2*j+i
    inscription(b,[x+.0162,y,.0086],.083,.047,[''],ivory,.00064)
    inscription(b,[x,y+.019,.0091],.043,.008,['*POWER '+id],ivory)
    toggle(b,[x,y-.001,.0087],.0079,true,false)
    led(b,x+.045,y,.009,true,0x29c84a,.0057)
    b.detail(()=>{
      for(const s of sides){
        const u=x+.019*s
        b.cable([[u,y-.017,.009],[u,y-.017,.033],[u,y-.013,.038],
          [u,y+.012,.038],[u,y+.017,.033],[u,y+.017,.009]],.00236,m.silver,'metal',11,7)
        for(const t of sides)b.disc([u,y+.017*t,.011],.00379,.004,steel,'metal',6)
      }
      inscription(b,[x+.029,y+.009,.0092],.013,.008,['ON'],ivory)
      inscription(b,[x+.029,y-.011,.0092],.013,.008,['OFF'],ivory)
    })
  }
  inscription(b,[-.36,-.215,.0086],.183,.049,[''],ivory,.00072)
  inscription(b,[-.36,-.198,.0091],.106,.009,['*STATUS INDICATORS'],ivory)
  for(const [i,title] of ['ECS','CO2','GROWTH','SCIENCE','AUX 1'].entries()){
    const x=-.432+i*.036
    b.disc([x,-.214,.011],.008,.005,steel,'metal',6)
    led(b,x,-.214,.0132,true,0x34cf68,.0059)
    b.detail(()=>inscription(b,[x,-.231,.0091],.033,.012,
      [title,['FANS','CLOSED','LIGHT','CARRIER',''][i]],ivory))
  }
}

function panel(b:Build){
  cover(b,[-.323,-.292,-.004],.28,.599,.169,m.gun,'metal')
  for(const [x,w] of [[-.363,.196],[-.223,.079]]){
    cover(b,[x,-.291,.008],w,.593,.019,enamel,'paint',.005)
    studs(b,[x,-.291,.008],w-.016,.576,false,.0034)
    for(let i=0;i<5;i++)for(const s of sides)screw(b,x+s*(w/2-.008),-.092-i*.101,.008,.0031)
  }
  power(b)
  grab(b,[-.277,-.342,.008],.173,.043,.0045,m.silver,true)
  stock(b,[-.222,-.149,.0086],.058,17)
  inscription(b,[-.221,-.222,.0086],.041,.015,['*H2O','INLET'],enamel)
  inscription(b,[-.221,-.474,.0086],.048,.011,['*INLET  1'],enamel)
  inscription(b,[-.221,-.527,.0086],.048,.011,['*OUTLET  1'],enamel)
  b.box([-.32,-.272,.0093],[.037,.036,.0019],m.straw,'soft')
  port(b,[-.32,-.272,.0105],.0127,'blank')
  b.detail(()=>{
    for(let i=0;i<4;i++){
      inscription(b,[-.433+i*.047,-.018,.00865],.041,.009,['*POWER  J'+(i+1)],enamel)
    }
    for(const [x,y,tag] of [[-.222,-.018,'DATA   J11'],[-.222,-.073,'POWER   J12'],
      [-.432,-.25,'DATA   J6'],[-.374,-.25,'DATA   J5'],[-.32,-.25,'DATA   J3'],
      [-.432,-.309,'DATA   J1'],[-.374,-.309,'DATA   J2'],[-.32,-.309,'DATA   J4']] as const){
      inscription(b,[x,y,.0087],.044,.009,['*'+tag],enamel)
    }
    b.at([-.225,-.41,.0088],()=>stock(b,[0,0,0],.069,10),[0,0,-Math.PI/2])
  })
  for(const x of [-.432,-.374])port(b,[x,-.273,.008],.0144,'blank',-1)
  // Four-way air manifold, with stainless unions and direction arrows.
  const y=-.486
  cover(b,[-.371,y,.05],.148,.047,.042,steel,'metal',.003)
  for(const [i,x] of [-.426,-.39,-.353,-.318].entries()){
    for(const s of sides){
      const v=y+s*.023
      b.rod([x,v,.032],[x,v+s*.017,.032],.011,m.silver,'metal',6)
      b.rod([x,v+s*.017,.032],[x,v+s*.029,.032],.00855,m.nickel,'metal',8)
    }
    b.detail(()=>b.at([x,y,.0507],()=>{
      for(const s of sides)b.rod([s*.006,.001,0],[0,.009,0],.00084,m.iron,'metal',5)
      b.rod([0,.009,0],[0,-.009,0],.00084,m.iron,'metal',5)
    },[0,0,i<2?Math.PI:0]))
    const u=x+(i%2?-.005:.003)
    port(b,[u,-.397,.008],.0099,'plug',i%2?1:-1)
    line(b,[[u,-.397,.033],[u,-.4,.046],[x,-.415,.046],[x,-.426,.032],[x,-.435,.032]],
      .0051,{color:i===1?m.tape:m.seal})
  }
  for(const x of [-.439,-.305])screw(b,x,y,.051,.0044)
  legend(b,[-.373,-.372,.00855],.076,.011,'AIR  SUPPLY','foil')
  cover(b,[.432,-.29,.004],.062,.591,.119,enamel,'paint',.004)
  for(let i=0;i<7;i++)for(const s of sides)screw(b,.432+s*.022,-.009-i*.092,.004,.0034)
  for(const [i,y] of [-.05,-.123,-.525].entries()){
    port(b,[.432,y,.004],.014,i===2?'return':'blank',-1)
    inscription(b,[.432,y+.025,.00465],.037,.009,[['SAMPLE','GAS','MTL'][i]],enamel)
  }
  stock(b,[.432,-.193,.0047],.045,9)
  b.at([.432,-.334,.0105],()=>{
    b.rod([0,-.07,0],[0,.07,0],.005,m.nickel,'metal',9)
    for(const s of sides)b.rod([0,s*.07,0],[0,s*.07,-.008],.007,m.silver,'metal',7)
  })
}

function drawers(b:Build){
  for(const s of sides){
    const x=s*.233,y=-.695
    cover(b,[x,y,-.007],.464,.199,.26,m.iron,'metal')
    cover(b,[x,y,.003],.458,.187,.023,enamel)
    studs(b,[x,y,.003],.422,.157)
    for(const k of sides){
      const u=x+k*.201
      b.box([u,y,.005],[.032,.128,.005],steel,'metal')
      grab(b,[u,y,.007],.115,.059,.0082,m.nickel,true)
      latch(b,u-.032*k,y-.047,.003,2.28,.0115)
    }
    if(s<0){
      inscription(b,[x,y+.067,.0036],.272,.019,['*PLANT HABITAT   /   WATER RESERVOIR'],enamel)
      stock(b,[x+.084,y-.026,.0037],.065,11)
      port(b,[x+.116,y+.025,.003],.0149,'supply',1)
      warning(b,[x+.115,y-.059,.0037],.052,'lift')
    }else{
      inscription(b,[x-.026,y+.018,.0037],.16,.082,
        ['*JPM1F1  L2','EXPRESS RACK  5','APH   /   GSE','STOWAGE'],ivory,.00091)
      warning(b,[x-.063,y-.05,.0037],.073,'data')
      stock(b,[x+.05,y+.046,.0036],.066,18)
      port(b,[x+.098,y-.014,.003],.022,'blank',-1)
      b.at([x+.098,y+.014,.028],()=>{
        b.box([0,0,0],[.081,.022,.0017],0xdd8e2e,'soft')
      },[0,0,-.133])
    }
  }
  cover(b,[0,-.855,0],.933,.101,.092,m.deck,'metal')
  for(let i=-5;i<=5;i++){
    const x=.082*i
    b.box([x,-.854,.002],[.079,.083,.005],enamel)
    for(const s of sides)screw(b,x-.032,-.854+s*.034,.0044,.003)
    if(i>=-2)port(b,[x,-.856,.005],.018,i>2?'blank':i%2?'return':'supply',1)
  }
}

export function plantSystems(b:Build){
  panel(b)
  drawers(b)
}
