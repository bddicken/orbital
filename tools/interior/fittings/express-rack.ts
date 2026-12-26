import {Build,type XYZ} from '../mesh'
import {fasteners} from './closeout'
import {pad} from './restraints'
import {cover,grab,latch,led,metal as m,screw,studs} from './mechanical'
import {legend,placard,stock,warning} from './markings'
import {line,patch} from './lines'
import {annulus} from './rings'
import {port,toggle} from './ports'
import {coldAtom} from './cold-atom'
import {expressEight} from './express-eight'
import {expressPack} from './express'
import {powerPin,dataPin,distributionPanel} from './utilities'
import {rim} from './shell'

const sides=[-1,1]
export function midDeck(b:Build,h:number,key:number){
  cover(b,[0,0,.006],.468,h-.003,.032,m.gun,'metal')
  cover(b,[0,0,.014],.462,h-.009,.021,key%3===1?0xd8d5c9:0xcacac2,'paint',.018)
  for(const s of sides){
    latch(b,s*.215,h*.5-.026,.014,Math.atan2(-1,-s),.012)
    for(const i of sides){
      b.box([s*.134,i*.201*h,.0162],[.049,.044,.005],m.shell,'soft')
      b.detail(()=>screw(b,.218*s,i*.211*h,.014,.0033))
    }
  }
  const bottom=-h*.5+.013
  b.box([0,bottom+.006,.016],[.39,.023,.005],m.aluminum,'metal')
  for(let i=-8;i<=8;i++){
    const x=.0227*i
    b.rod([x-.011,bottom,.021],[x+.011,bottom,.021],.0053,
      i%2===0?m.tungsten:m.silver,'metal',7)
    if(i%2===0)b.detail(()=>{
      screw(b,x,bottom+.011,.019,.00276)
      screw(b,x,h*.5-.017,.014,.0032)
    })
  }
  legend(b,[0,.032,.0147],.112,.016,'MIDDECK    '+key)
  stock(b,[0,.009,.0146],.104,2*key)
  b.box([0,-.03,.016],[.119,.026,.0042],0xbdb4a4,'soft')
}

// Stowed stainless vessel on the four lower lockers in Kibo. Its
// flange and the tall return handle stand proud of both lashing cords.
function tank(b:Build,h:number){
  const H=h-.066,top=H/2
  b.at([-.294,-.006,.106],()=>{
    cover(b,[0,0,.078],.277,H,.158,0x9e9992,'metal',.005)
    // The lid is screwed down all round and carries its own paperwork.
    b.at([0,0,.0782],()=>fasteners(b,.277,H-.012,0,.052,.011,.0042))
    legend(b,[-.03,H*.31,.0787],.15,.02,'SAMPLE VESSEL')
    stock(b,[-.055,H*.2,.0787],.1,22)
    warning(b,[.075,H*.2,.0787],.08,'lift')
    cover(b,[0,-H*.14,.0815],.19,H*.3,.004,0xb5b1aa,'metal',.012)
    b.at([0,-H*.14,.0815],()=>fasteners(b,.19,H*.3,0,.06,.01,.0036))
    grab(b,[0,-H*.14,.0815],.11,.03,.0062,m.silver)
    for(const s of sides)pad(b,[s*.105,-H*.38,.0785],.04,.03)
    for(const s of sides){
      const y=(top-.006)*s
      b.box([0,y,.078],[.278,.004,.003],m.silver,'metal')
      b.box([.203,y,0],[.153,.014,.146],m.aluminum,'metal')
      b.box([.14,y,0],[.056,.02,.108],m.nickel,'metal')
    }
    b.box([.267,0,0],[.014,H,.136],0x978e81,'metal',.004)
    b.box([.27,0,.069],[.009,H,.006],m.silver,'metal')
    b.at([-.046,top,0],()=>{
      annulus(b,[0,0,.013],.058,.043,.018,m.nickel,'metal',24)
      annulus(b,[0,0,.023],.071,.045,.011,m.aluminum,'metal',24)
      b.disc([0,0,.005],.043,.01,m.seal,'rubber',20)
      b.rod([.066,0,.012],[.243,0,.012],.0128,m.aluminum,'metal',9)
      b.rod([.172,0,.012],[.214,0,.012],.019,m.nickel,'metal',8)
      b.box([.235,0,.006],[.048,.036,.026],m.tungsten,'metal')
    },[-Math.PI/2,0,0])
    b.at([.226,top+.001,.017],()=>{
      port(b,[0,0,0],.022,'blank')
      b.box([-.016,.009,.017],[.076,.018,.016],m.gun,'rubber')
    },[.296,-.111,.044])
  },[.009,.015,.074])
  for(const s of sides){
    const left:XYZ=[-.472,.026*s,.067],right:XYZ=[.477,s*h*.373,.084]
    for(const [x,y] of [left,right]){
      b.rod([x,y,0],[x,y,.083],.0073,m.nickel,'metal',9)
      b.hoop([x,y,.079],.013,.0031,m.aluminum,'metal',12)
    }
    line(b,[left,[-.442,.033*s,.193],[-.345,.06*s,.203],[-.137,.113*s,.198],
      [.194,s*h*.292,.135],right],.00346,{color:m.black,tags:s>0?[[.51,'LOCK']]:[]})
  }
}

function band(b:Build){
  // Stowed leads on EXPRESS 8. Tubular bundle tied to the rail with
  // short Velcro wraps, routed around the three opening doors above.
  const path:XYZ[]=[[-.354,.298,.051],[-.351,.234,.131],[-.286,.152,.138]]
  for(let i=0;i<=24;i++){
    const a=-i*Math.PI/6+.888
    path.push([-.191+.157*Math.cos(a),.128*Math.sin(a),.161+i*.0012])
  }
  path.push([-.134,.187,.173],[-.177,.226,.151],[-.229,.31,.059])
  line(b,path,.0097,{jacket:'loom',color:m.tape,
    ties:[.053,.156,.275,.38,.57,.741,.873,.918],
    tags:[[.193,'J 23'],[.532,'serial'],[.845,'DATA   2']]})
  b.box([.236,-.027,.045],[.026,.487,.024],m.seal,'soft')
  for(const s of sides){
    b.box([.236,.167*s,.061],[.049,.054,.013],m.black,'rubber')
    rim(b,[.236,.161*s,.075],.038,.031,.003,.006,.008,m.nickel,'metal',2)
  }
  const y=.368
  grab(b,[0,y,.023],.974,.185,.0126,0x166190)
  b.at([.318,y,.216],()=>{
    cover(b,[0,0,.015],.144,.089,.033,0x145685,'metal',.017)
    cover(b,[0,0,.024],.116,.077,.013,0x1d6492,'metal',.005)
    for(const side of sides)for(const s of sides)screw(b,.056*side,.029*s,.025,.0049)
    legend(b,[0,-.027,.02468],.086,.0094,'LATCH LOCK','blue')
    for(const s of sides)b.box([s*.058,0,.039],[.023,.051,.037],m.aluminum,'metal')
    const loop=Array.from({length:15},(_,i)=>{
      const angle=i*Math.PI/14
      const point=(h:number,t=0):XYZ=>[(.059-t)*Math.cos(angle),h,.058+(.063-t)*Math.sin(angle)]
      return [point(-.023),point(.023),point(.023,.002),point(-.023,.002)]
    })
    b.loft(loop,(i,j)=>j===0?i===7?m.iron:m.tape:m.shell,'soft')
  },[0,.031,-.018])
}

export function drawers(b:Build,id:number){
  for(const s of sides){
    const active=id===4?s>0:id===8
    b.at([.235*s,0,0],()=>{
      cover(b,[0,0,.014],.464,.188,.087,m.nickel,'metal')
      if(active)cover(b,[0,0,.018],.426,.159,.016,m.shell)
      studs(b,[0,0,.018],.392,.14)
      for(const i of sides){
        const x=.205*i
        b.box([x,0,.023],[.027,.129,.011],m.nickel,'metal')
        b.box([x,.048,.034],[.029,.022,.016],m.aluminum,'metal')
        b.rod([x,-.062,.026],[x,.055,.038],.0073,m.silver,'metal',7)
        b.box([x-.016*i,.055,.034],[.043,.012,.013],m.aluminum,'metal')
        screw(b,x,-.048,.031,.0042,true)
      }
      if(!active){
        placard(b,[-.072,.012,.01451],.091,.067,id===4?4:3)
        b.at([.081,-.022,.01454],()=>placard(b,[0,0,0],.097,.072,3),[0,0,-.118])
      }else{
        legend(b,[-.105,.01,.01845],.128,.03,id===4?'SAMS–II':s===1?'IMAGE LINK':'MUX     8','blue')
        stock(b,[-.102,-.031,.0184],.083,17)
        if(id===4)for(const i of sides)port(b,[.01,i*.029,.018],.014,'blank')
        else for(const i of sides)port(b,[.01,i*.029,.018],.014,i<0?'signal':'blank')
        for(const i of sides){
          toggle(b,[.12+.044*i,-.002,.018],.0071,i>0)
          led(b,.12+.044*i,.032,.018,i>0)
        }
        warning(b,[.116,-.045,.01858],.063,'power')
      }
    })
  }
}

export function auxiliaryRow(b:Build){
  cover(b,[0,0,.005],.936,.061,.033,m.shell)
  const blocks=['DRAWER  1','DRAWER  2','SAMS','LAPTOP','WATER','NITROGEN','ARIS','LAPTOP']
  for(let k=0;k<8;k++){
    const x=(k-3.5)*.115
    legend(b,[x,.019,.0056],.078,.0097,blocks[k],'foil')
    b.box([x-.056,0,.00536],[.001,.043,.001],m.tungsten,'metal')
    for(const j of sides)port(b,[x+j*.021,-.008,.005],.0113,k===4?j<0?'return':'supply':'blank',j)
  }
  b.detail(()=>studs(b,[0,0,.005],.911,.039))
}

export function expressRack(b:Build,w:number,h:number,id:4|7|8){
  // 8 locker positions and 2 ISIS drawers, with two service rows.
  const eight=id===8,seven=id===7,short=eight||seven
  const upper=short?.62:.69,lower=short?.536:.563
  b.fitting('EXPRESS '+id,[0,0,.141],w,h,()=>{
    b.box([0,0,eight?-.451:-.053],[.949,h,.019],m.gun,'metal')
    for(const s of sides)b.box([.469*s,0,eight?-.231:-.029],[.012,h,eight?.45:.063],m.iron,'metal')
    const y=h*.5-.1-upper*.5
    b.at([0,y,0],()=>{
      b.at([0,upper*.5+.05,0],()=>distributionPanel(b,eight?
        {occupied:[0,1,2,3,4,5,6,7],live:[0,1,2,3],wet:[0,1]}:seven?
          {occupied:[2,3,4,5],live:[1,2],wet:[0,1]}:{occupied:[7],live:[3]}))
      if(eight)expressEight(b)
      else if(seven)coldAtom(b)
      else{
        expressPack(b,.94,upper)
        patch(b,[powerPin[3],upper*.5+.047,.0064],[.407,-.124,.013],[
          [.392,.391,.071],[.463,.358,.101],[.521,.24,.148],
          [.529,.039,.168],[.511,-.086,.142],[.431,-.125,.111],
        ],.0087,{jacket:'loom',leads:[0x248361,m.tape,m.ceramic,0x488557,0x287b5d],
          ties:[.08,.239,.383,.483,.786,.925],tags:[[.118,'serial']]})
      }
      b.at([0,-upper*.5-.033,0],()=>auxiliaryRow(b))
      b.at([0,-upper*.5-.113,0],()=>distributionPanel(b,eight?
        {lower:true,occupied:[1,2],live:[0],wet:[0,1]}:seven?
          {lower:true,occupied:[0,1,2,4,5,6,7],live:[0,1,2],wet:[0,1]}:{lower:true}))
    })
    const middle=y-upper*.5-.164-lower*.5
    if(!seven)for(const s of sides)for(const i of sides)
      b.at([s*.235,middle+i*lower*.25,0],()=>midDeck(b,lower*.5,(s<0?3:7)+(i<0?1:0)))
    if(eight){
      b.at([0,middle,0],()=>band(b))
      port(b,[powerPin[0],middle+.316,.006],.0165,'plug')
      port(b,[dataPin[1],middle+.316,.006],.0195,'plug')
    }else if(!seven)tank(b,lower)
    const base=middle-lower*.5-.105
    b.at([0,base,0],()=>drawers(b,id))
    if(!short){
      for(const s of sides)patch(b,[.102*s,base-.132,-.029],[.346*s,base-.133,-.025],[
        [.109*s,base-.157,.057],[.155*s,base-.198,.083],[.246*s,base-.21,.09],
        [.312*s,base-.169,.08],[.34*s,base-.138,.067],
      ],.0136,{jacket:s<0?'ribbed':'braid',tags:[[.424,'serial']],index:6},true)
      grab(b,[.49,y+.037,.012],.588,.093,.012,0x196392,true)
    }
  })
}
