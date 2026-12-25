import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,screw,studs} from './mechanical'
import {toggle,port} from './ports'
import {line} from './lines'
import {Routing} from './routing'
import {inscription,legend,stock,warning} from './markings'
import {annulus} from './rings'

const pair=[-1,1],alloy=0xb8b9b4,teal=0x246688,dark=0x202227
const orange=0xc8441d
const front=.101

// Blue outlet box and its black 120 V converter under the inspection
// door. Both orange leads close through the service connectors at right.
function outlets(b:Build){
  cover(b,[-.238,-.801,front-.006],.451,.174,.226,teal,'paint')
  cover(b,[-.238,-.768,front],.433,.104,.012,0xcdcfc9,'paint',.006)
  cover(b,[-.238,-.856,front+.003],.447,.064,.013,dark,'paint',.005)
  led(b,-.382,-.732,front,true,0x47bf66,.0049)
  inscription(b,[-.382,-.746,front+.00065],.091,.012,['*INPUT POWER'],0xcdcfc9)
  stock(b,[-.381,-.771,front+.00065],.114,10)
  legend(b,[-.381,-.804,front+.00065],.085,.018,'ATTENTION','blue')
  for(let i=0;i<4;i++){
    const x=-.268+i*.066
    const powered=i===1||i===2
    led(b,x,-.733,front,powered,0x4ad566,.0047)
    inscription(b,[x,-.745,front+.0006],.038,.01,['*SW '+(i+1)],0xcdcfc9)
    cover(b,[x,-.78,front+.003],.033,.052,.004,dark,'paint',.004)
    if(!powered)toggle(b,[x,-.769,front+.003],.0062,false,false)
    b.box([x,-.792,front+.005],[.019,.016,.007],0x161719,'rubber')
    for(const s of pair)b.detail(()=>b.box([x+s*.0047,-.791,front+.009],[.003,.008,.0017],0x6b6048,'metal'))
    if(powered)continue
    port(b,[x,-.851,front+.003],.013,'power')
  }
  for(const s of pair){
    port(b,[-.375+s*.038,-.848,front+.003],.013,s<0?'signal':'power')
    led(b,-.375+s*.038,-.872,front+.003,s>0,0x7ac763,.003)
  }
  legend(b,[-.286,-.875,front+.00363],.052,.011,'120 V','dark')
  for(const y of [-.735,-.804,-.845,-.873])for(const s of pair)screw(b,-.238+s*.21,y,front+.002,.0033)
}

function cables(b:Build){
  const routing=new Routing()
  for(const [i,s] of pair.entries()){
    const x=-.202+i*.066
    const endX=.079+i*.094
    const top:XYZ=[x,-.771,front+.003]
    const low:XYZ=[x,-.851,front+.003]
    const end:XYZ=[endX,-.773,.037]
    port(b,top,.012,'plug')
    port(b,low,.017,'plug')
    port(b,end,.016,'plug')
    const z=top[2]+.031
    const arch=.192+i*.025,free=endX+.021*s
    routing.add([[x,-.771,z],[x-.007,-.749,arch-.042],[x-.004,-.739,arch],
      [x+.005,-.773,arch+.022],[x+.022,-.86,arch+.018],[x+.029,-.906,arch-.007],
      [x,-.921,arch-.021],[x,-.942,arch-.021],[.04,-.959-.029*i,.148+.024*i],
      [free,-.937,.147],[free,-.883,.144],[endX,-.808,.116],[endX,-.773,.079]],
    .0062,path=>line(b,path,.0052,{color:orange,ties:[.3,.672],tags:[[.411,'SW '+(i+2)]]}))
    const x2=endX+.046
    const socket:XYZ=[x2,-.837,.037]
    port(b,socket,.014,'plug')
    routing.add([[x,-.851,.147],[x,-.869,.189+i*.021],[x+.023,-.948,.23+i*.028],
      [x+.083,-.99,.202+i*.035],[x2-.1,-.965-.036*i,.182+i*.028],
      [x2,-.916,.172],[x2+.004,-.878,.131],[x2,-.837,.072]],
    .0084,path=>line(b,path,.007,{color:dark,jacket:'fabric',ties:[.302,.724],tags:[[.176,'serial']],index:i+15}))
    for(const zz of [.114,.129,.145])b.disc([x,-.851,zz],.0183,.009,0x19191b,'rubber',11)
    b.at([x,-.851,.139],()=>{
      annulus(b,[0,0,.005],.0188,.014,.0024,0x595550,'metal',14)
    })
  }
  const {gap,which}=routing.render()
  if(gap<0)throw Error('Kobairo power harness '+which)
}

export function kobairoUtilities(b:Build){
  b.box([0,-.806,-.327],[.938,.192,.621],m.tungsten,'metal')
  cover(b,[.234,-.801,.009],.468,.184,.034,m.deck,'paint')
  cover(b,[.232,-.801,.03],.443,.166,.027,m.shell,'paint')
  studs(b,[.232,-.801,.03],.413,.141,false)
  for(const x of [.079,.173]){
    for(const y of [-.773,-.837]){
      const dx=x+(y<-.8?.046:0)
      b.box([dx,y,.032],[.056,.051,.01],m.iron,'metal')
      studs(b,[dx,y,.037],.046,.041)
      b.detail(()=>legend(b,[dx,y+.017,.0376],.03,.009,'J2'+Math.round(x*100),'dark'))
    }
  }
  for(const [j,s] of pair.entries()){
    const p:XYZ=[.334+s*.044,-.808,.03]
    port(b,p,.021,j?'return':'supply',s)
    legend(b,[p[0],-.761,.0306],.062,.016,j?'RETURN':'SUPPLY',j?'red':'blue')
  }
  b.at([.421,-.803,.031],()=>warning(b,[0,0,0],.078,'power'),[0,0,Math.PI/2])
  for(const s of pair){
    b.box([-.237+s*.224,-.317,-.131],[.016,.767,.263],alloy,'metal')
    for(const y of [-.579,-.417,-.265,-.123,-.023])screw(b,-.237+s*.224,y,.0007,.0037)
  }
  outlets(b)
  cables(b)
}
