import {Vector3} from 'three'
import {Build,TAU,X,Y,Z,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m} from './mechanical'
import {turned} from './rings'
import {polygon,stamp} from './punch'
import {inscription} from './markings'
import {pouch,labelPatch} from './food-wrap'
import {sheet} from './flexible'
import {roundRect} from './shell'
import {scissors} from './tool-board'
import {port as connector} from './ports'
import {bead,belt,bezel,can,caption,clip,dropper,footbar,over,pull,screw,slab,sm,spoon,squeezeTube,tapes} from './zvezda-parts'
import {drink} from './zvezda-galley'

const sides=[-1,1]
const black=0x1d1d1e,wine=0x552329

// Waste port with a slit rubber diaphragm in a bolted oval ring.
function port(b:Build,p:XYZ){
  b.at(p,()=>{
    const plate=polygon([[-.1,.055],[-.066,.096],[.066,.096],[.1,.055],[.1,-.055],[.066,-.096],[-.066,-.096],[-.1,-.055]].reverse())
    plate.holes.push(polygon(roundRect(.14,.13,.036,0,5).map(([x,y])=>[x,y]).reverse()))
    stamp(b,plate,.004,.012,0x77785e,'anodized')
    bezel(b,[0,0,.0085],.168,.158,.05,.018,.006,0x6d706f,'metal',7)
    // The two halves of the membrane sag away from the slit.
    for(const s of sides)sheet(b,8,10,(u,v)=>{
      const y=(v-.5)*.128,half=.066-.013*Math.max(0,Math.abs(v-.5)*2-.55)**2/.2
      const x=s*u*half
      return [x,y,.0045-.0075*(1-u)*Math.cos(Math.PI*(v-.5))-.0035*Math.sin(Math.PI*u)*Math.cos(Math.PI*(v-.5))]
    },0x151617,'grip',undefined,s<0)
    b.detail(()=>{
      const ring=roundRect(.15,.14,.043,.0088,2)
      for(const [x,y] of ring)b.disc([x,y,.0091],.0038,.0016,0xbfa764,'metal',10)
      for(const s of sides)for(const t of sides){b.disc([s*.012,t*.0705,.0091],.0038,.0016,0xbfa764,'metal',10);b.disc([s*.0755,t*.012,.0091],.0038,.0016,0xbfa764,'metal',10)}
    })
    for(const s of sides){
      b.rod([0,s*.088,.003],[0,s*.088,.0175],.004,m.silver,'metal',12)
      b.disc([0,s*.088,.019],.0105,.004,m.silver,'metal',18)
      if(s>0)b.disc([0,s*.088,.0216],.0092,.0016,m.ceramic,'soft',14)
    }
  })
}

// Heated trough with round wells. The hinged lid is up on one of the
// two warmers and carries strips of tape for parking hot tins.
function warmer(b:Build,y:number,open:boolean){
  const w=.68,h=.2,x=.02
  b.at([x,y,0],()=>{
    if(open){
      // One tile of plate per well. Cut from a single sheet, the long
      // slivers between the holes caught the light as cracks.
      const tint=0xa3a7a7,cell=(x0:number,x1:number,y0:number,y1:number,u:number,v:number,r:number)=>{
        const n=32,hole:XYZ[]=[],rim:XYZ[]=[]
        for(let i=0;i<n;i++){
          const a=TAU*(i+.5)/n,c=Math.cos(a),s=Math.sin(a)
          const k=Math.min((c>0?x1-u:u-x0)/Math.abs(c),(s>0?y1-v:v-y0)/Math.abs(s))
          hole.push([u+r*c,v+r*s,.012]);rim.push([u+k*c,v+k*s,.012])
        }
        b.strip(rim,hole,tint,'anodized')
        // Rays miss the corners of the tile.
        for(let i=0;i<n;i++){
          const p=rim[i],q=rim[(i+1)%n]
          if(Math.abs(p[0]-q[0])<1e-6||Math.abs(p[1]-q[1])<1e-6)continue
          const x=p[0]+q[0]>2*u?x1:x0,y=p[1]+q[1]>2*v?y1:y0
          b.quad(p,[x,y,.012],[x,y,.012],q,tint,'anodized')
        }
      }
      const wells:[number,number,number][]=[[-.25,.0,.056],[-.115,.0,.056],[.02,.0,.056],[.155,.0,.056],[.27,.043,.035],[.27,-.043,.035]]
      for(const [u,v,r] of wells){
        if(r>.05)cell(u-(u<-.2?w/2+u:.0675),u+.0675,-h/2,h/2,u,v,r)
        else cell(.2225,w/2,v>0?0:-h/2,v>0?h/2:0,u,v,r)
        turned(b,[u,v,0],[[r+.006,.012],[r+.004,.0155],[r,.0155],[r-.002,.012],[r-.002,-.06],[r+.006,-.06]],0x9da09d,'metal',26)
        b.disc([u,v,-.058],r,.004,0x77796f,'metal',26)
      }
      const edge=(z:number):XYZ[]=>[[-w/2,-h/2,z],[w/2,-h/2,z],[w/2,h/2,z],[-w/2,h/2,z]]
      b.strip(edge(.004),edge(.012),tint,'anodized')
      b.detail(()=>{for(const u of [-.183,-.048,.088,.213])for(const s of sides)screw(b,u,s*.082,.012,.0036)
        for(const [i,[u]] of wells.slice(0,4).entries())inscription(b,[u+.05,.078,.0125],.02,.013,[String(i+1)],0xa3a7a7)})
      can(b,[-.25,0,-.05],.049,.064,0,0x8a5a37)
      can(b,[-.115,0,-.05],.049,.064,3)
      can(b,[.155,0,-.05],.049,.064,2,0x5f3a26)
      can(b,[.27,.043,-.05],.03,.07,5)
      spoon(b,[-.235,.01,.058],[-.75,.12,-.35],.16)
      // Lid hinged on the wall side of the trough.
      b.at([-w/2-.012,0,.014],()=>{
        slab(b,[-.0,0,.006],.004,h,.0015,.006,0xa3a7a7,'anodized',1,.0004)
        b.at([0,0,.004],()=>{
          b.box([.045,0,.0025],[.09,h-.004,.005],0xa9adad,'anodized')
          for(const s of sides)b.box([.045,s*.055,.0062],[.075,.036,.0026],0xdcd8c8,'soft')
        },[0,-1.78,0])
        for(const s of sides)b.rod([0,s*.05-.025,.004],[0,s*.05+.025,.004],.0052,m.nickel,'metal',12)
      })
    }else{
      cover(b,[0,0,.02],w,h,.03,0xa9adad,'anodized',.006)
      cover(b,[0,0,.0225],w-.05,h-.034,.004,0x9ea2a2,'anodized',.006)
      for(const u of [-.19,.02,.22])b.box([u,0,.0236],[.052,h-.012,.0024],0xd9d4c3,'soft')
      for(const s of sides)b.box([.0,s*(h/2+.002),.004],[.09,.006,.018],m.silver,'metal')
      b.detail(()=>{
        for(const s of sides)for(const t of sides)screw(b,s*(w*.5-.014),t*(h*.5-.014),.02,.0036)
        for(const u of [-.24,.27])b.box([u,.05,.0236],[.042,.034,.0026],0xc9c9c2,'soft')
        inscription(b,[.12,-.077,.0231],.12,.012,['*ПОДОГРЕВАТЕЛЬ  1'],0x9ea2a2)
      })
    }
  })
}

// Woven wire over the crumb intake in the middle of the table.
function intake(b:Build,x:number,y:number,w:number,h:number){
  bezel(b,[x,y,.0105],w,h,.007,.012,.01,black,'anodized',3)
  b.box([x,y,-.016],[w-.02,h-.02,.004],0x0d0e0f,'rubber')
  const nx=Math.round((w-.024)/.0125),ny=Math.round((h-.024)/.0125)
  for(let i=1;i<nx;i++){
    const u=x-w/2+.012+(w-.024)*i/nx
    b.rod([u,y-h/2+.011,.0045],[u,y+h/2-.011,.0045],.00125,0xb4b6b0,'anodized',4)
  }
  for(let j=1;j<ny;j++){
    const v=y-h/2+.012+(h-.024)*j/ny
    b.rod([x-w/2+.011,v,.0058],[x+w/2-.011,v,.0058],.00125,0xbfc1ba,'anodized',4)
  }
  b.detail(()=>{for(const s of sides)for(const t of [-1,0,1]){screw(b,x+s*(w/2-.006),y+t*h*.42,.0105,.003);screw(b,x+t*w*.42,y+s*(h/2-.006),.0105,.003)}})
}

function loaf(b:Build,p:XYZ,angle:number,dark:boolean){
  // Bite-sized loaves, vacuum packed so that nothing crumbles.
  b.at(p,()=>{
    for(let i=0;i<4;i++)b.box([(i-1.5)*.0265,0,.0135],[.0245,.042,.023],dark?0x4c2f1b:0xa07a48,'soft',.0085)
    const f=(u:number,v:number):XYZ=>{
      const x=u*2-1,y=v*2-1,e=Math.max(0,(1-x**8)*(1-y**6))
      return [x*.071,y*.036,.002+.0255*e**.45+.0012*Math.sin(x*21+y*9)*e]
    }
    sheet(b,16,8,f,0xe6e2d4,'film')
    b.box([0,0,.0012],[.142,.072,.0012],0xd5d2c6,'film')
    b.at([0,0,.0287],()=>b.decal([0,0,0],.052,.022,tile('Zvezda bread '+dark,128,54,g=>{
      g.fillStyle='#f2efe4';g.fillRect(0,0,128,54);g.fillStyle='#26282a';g.textAlign='center'
      g.font='bold 21px Helvetica';g.fillText('ХЛЕБ',64,24);g.font='14px Helvetica';g.fillText(dark?'Бородинский 30 г':'Столовый 30 г',64,44,122)
    })))
  },[0,0,angle])
}

function retort(b:Build,p:XYZ,angle:XYZ,name:string,seed:number){
  b.at(p,()=>{
    const f=pouch(.15,.11,.024,seed,1)
    sheet(b,14,12,f,0x7f8272,'metal')
    sheet(b,8,7,pouch(.15,.11,.024,seed,-1),0x77796b,'metal',undefined,true)
    labelPatch(b,f,.2,.33,.6,.36,tile('Zvezda retort '+name,190,84,g=>{
      g.fillStyle='#eceadf';g.fillRect(0,0,190,84);g.fillStyle='#23272a';g.textAlign='center'
      g.font='bold 23px Helvetica';g.fillText(name,95,31,180);g.font='14px Helvetica';g.fillText('Разогреть. Годен 24 мес.',95,52,180)
      for(let i=0,x=30;x<160;i++){const s=1+(name.charCodeAt(i%name.length)*3+i)%3;g.fillRect(x,60,s,18);x+=s+1.6+(i*5)%3}
    }))
  },angle)
}

function wipes(b:Build,p:XYZ,angle:XYZ){
  b.at(p,()=>{
    b.box([0,0,0],[.2,.105,.05],0xd8dfd9,'polymer',.016)
    bezel(b,[0,0,.0275],.088,.054,.022,.008,.004,0xeeeee9,'polymer',5)
    slab(b,[0,0,.0268],.07,.037,.015,.002,0xf2f1ec,'polymer',5)
    b.decal([-.069,.012,.0254],.036,.055,tile('Zvezda wipes',90,138,g=>{
      g.fillStyle='#3f8c8a';g.fillRect(0,0,90,138);g.fillStyle='#f4f3ea'
      g.save();g.translate(56,69);g.rotate(-Math.PI/2);g.textAlign='center';g.font='bold 24px Helvetica';g.fillText('САЛФЕТКИ',0,-6,126);g.font='16px Helvetica';g.fillText('влажные',0,18);g.restore()
    }))
    for(const s of sides)b.box([s*.099,0,0],[.012,.1,.004],0xdfe5df,'polymer')
  },angle)
}

function wasteBag(b:Build,p:XYZ){
  // Oiled cloth sack closed by a rubber cord.
  b.at(p,()=>{
    const rows=[[.0,.001],[.004,.03],[.02,.072],[.06,.096],[.12,.102],[.17,.086],[.2,.045],[.212,.02],[.222,.02],[.24,.044],[.252,.056]].map(([y,r],j)=>
      Array.from({length:26},(_,i):XYZ=>{
        const a=TAU*i/26,k=1+(j>5?.13:.045)*Math.sin(a*(j>5?9:4)+j*.9)+.03*Math.sin(a*7-j*1.7)
        return [r*.86*k*Math.cos(a),y*.92-.23,-r*k*.7*Math.sin(a)]
      }))
    b.loft(rows,0xa58b64,'soft')
    b.at([0,-.033,0],()=>b.hoop([0,0,0],.0205,.0036,0x7c5a33,'rubber',18),[Math.PI/2,0,0])
  })
}

export function serviceTable(b:Build){
  b.face([.738,-.437,2.607],Y,Z,()=>b.fitting('Dining table',[0,0,0],.87,1.34,()=>{
    // World +X is local -X. The aisle edge is on the right.
    const L=.67,edge=.398,wall=-.392
    const cx=(edge+wall)/2,W=edge-wall,deep=.155
    // Four boxes round the open warmer keep its wells really open.
    const hot=.34,hh=.104
    b.box([cx,(-L+hot-hh)/2,-.012-deep/2],[W,L+hot-hh,deep],wine,'paint',.004)
    b.box([cx,(L+hot+hh)/2,-.012-deep/2],[W,L-hot-hh,deep],wine,'paint',.004)
    b.box([edge-.02,hot,-.012-deep/2],[.036,hh*2+.004,deep],wine,'paint',.003)
    b.box([wall+.02,hot,-.012-deep/2],[.036,hh*2+.004,deep],wine,'paint',.003)
    b.box([cx,hot,-.012-deep+.004],[W-.02,hh*2,.006],0x3a1b20,'paint')
    // Black anodized top plates between the modules.
    b.box([.21,-.545,-.004],[.37,.245,.014],black,'anodized')
    b.box([-.188,-.545,-.004],[.4,.245,.014],black,'anodized')
    b.box([cx,.006,-.004],[W,.446,.014],black,'anodized')
    b.box([cx,.56,-.004],[W,.215,.014],0x88958c,'paint')
    for(const v of [-.42,-.218,.232,.448])b.box([cx,v,.0032],[W,.006,.004],0x8b8f8d,'metal')
    port(b,[.235,-.545,.0145])
    warmer(b,-.32,false)
    warmer(b,hot,true)
    intake(b,.215,-.01,.3,.33)
    // Lacquered lid of the utensil well.
    slab(b,[-.185,-.01,.013],.35,.33,.03,.012,0x202122,'anodized',5,.004)
    bezel(b,[-.185,-.01,.0145],.29,.27,.022,.005,.003,0x2a2b2c,'anodized',5)
    pull(b,-.185,-.153,.013,Math.PI/2,.8)
    // Riveted edges all round
    b.detail(()=>{
      for(const u of [-.375,-.29,-.2,-.11])for(const v of [-.655,-.435])screw(b,u,v,.003,.0042)
      for(const u of [.04,.12,.3,.385])for(const v of [-.658,-.433])screw(b,u,v,.003,.0042)
      for(let i=0;i<8;i++)for(const v of [-.205,.22])screw(b,-.37+i*.107,v,.003,.0042)
      for(const s of sides)for(let i=0;i<9;i++)b.at([cx+s*W/2,(i-4)*.155,-.05],()=>screw(b,0,0,0,.0055),[0,s*Math.PI/2,0])
    })
    // Aisle face: drawers with worn hook tape where crews park things.
    b.face([edge,0,-.095],X,Z,()=>{
      for(const [i,[v,w]] of [[-.44,.42],[.02,.44],[.47,.38]].entries()){
        cover(b,[v,0,.0065],w,.112,.008,i===1?0x5d2830:0x4c1f26,'paint',.006)
        b.box([v,.049,.009],[w-.02,.007,.006],0x2c2526,'anodized')
        pull(b,v,0,.0065,Math.PI/2,.95)
        b.detail(()=>{
          for(const s of sides)for(const t of sides)screw(b,v+s*(w/2-.014),t*.043,.0065,.0036)
          for(const [u,q,a,c] of [[-.13,.012,.05,.036],[.12,-.014,.06,.024],[.06,.03,.03,.016]])b.box([v+u,q,.0078],[a,c,.0022],0xc9c5b8,'soft')
        })
      }
      caption(b,[-.535,-.036,.0065],.09,.019,'ПОСУДА','light')
      caption(b,[.335,-.027,.0065],.07,.019,'ХЛЕБ','light')
      wipes(b,[.5,-.012,.0335],[0,0,0])
    })
    for(const s of sides)b.face([cx,s*L,-.095],new Vector3(0,s,0),Z,()=>{
      cover(b,[0,0,.005],W-.06,.112,.006,0x4c1f26,'paint',.006)
      b.detail(()=>{for(const t of sides)for(const q of sides)screw(b,t*(W/2-.045),q*.043,.005,.0042)
        b.box([-.1*s,.008,.0062],[.07,.04,.0022],0xc9c5b8,'soft');b.box([.13*s,-.02,.0062],[.045,.03,.0022],0xc9c5b8,'soft')})
    })
    // Continuous rail along the aisle for hands, hips and bag strings.
    const rail=.446
    b.box([rail,0,-.02],[.022,1.316,.03],0xc2c5c1,'anodized',.003)
    for(const v of [-.625,.0,.625]){
      b.box([rail-.022,v,-.024],[.044,.034,.022],sm.brown,'anodized',.004)
      b.box([rail,v,-.02],[.03,.05,.037],sm.brown,'anodized',.004)
      b.disc([rail,v,-.0005],.0085,.003,m.silver,'metal',14)
      b.box([rail,v,.0011],[.013,.002,.0008],m.black,'rubber')
    }
    // Underside: a pan carrying the warmers' wiring, stiffened across,
    // and the supply cable down to the wall.
    b.face([cx,0,-.165],new Vector3(0,0,-1),Y,()=>{
      b.box([0,0,.0095],[W-.024,2*L-.03,.021],0x6c7064,'anodized',.004)
      for(const v of [-.62,-.27,.0,.27,.62])b.box([0,v,.0235],[W-.06,.03,.009],0x7d8173,'anodized',.003)
      for(const s of sides){
        cover(b,[s*.17,s*.135,.026],.24,.18,.007,0x767a6d,'anodized',.006)
        b.detail(()=>{for(const u of sides)for(const v of sides)screw(b,s*.17+u*.108,s*.135+v*.078,.026,.0042)})
      }
      b.detail(()=>{
        for(const s of sides)for(let i=0;i<9;i++)screw(b,s*(W/2-.026),(i-4)*.155,.02,.0042)
        for(const s of sides)caption(b,[s*.17,s*.135,.026],.12,.016,s<0?'ПОДОГРЕВАТЕЛЬ 1':'ПОДОГРЕВАТЕЛЬ 2','foil')
      })
    })
    for(const v of [-.18,.18]){
      b.face([-.31,v,-.185],new Vector3(0,0,-1),Y,()=>connector(b,[0,0,0],.0155,'power'))
      b.cable([[-.31,v,-.222],[-.312,v,-.27],[-.345,v*.9,-.325],[-.4,v*.75,-.35],[-.45,v*.7,-.352]],.0075,0x2c2f31,'rubber',20,8)
      b.rod([-.417,v*.72,-.352],[-.43,v*.72,-.352],.0135,m.nickel,'metal',14)
    }
    // Column, braces and floor plates.
    for(const s of sides){
      b.box([-.05,s*.5,-.472],[.05,.05,.62],0x8f9382,'anodized',.006)
      b.box([-.05,s*.5,-.2],[.2,.075,.03],0x6d705f,'anodized',.004)
      b.rod([.24,s*.5,-.17],[-.03,s*.5,-.44],.0115,m.nickel,'metal',12)
      b.rod([-.28,s*.5,-.17],[-.07,s*.5,-.44],.0115,m.nickel,'metal',12)
      b.box([-.05,s*.5,-.773],[.13,.11,.014],0x6d705f,'anodized',.004)
      b.box([-.05,s*.5,-.45],[.062,.062,.05],sm.brown,'anodized',.005)
      b.detail(()=>{for(const u of sides)for(const v of sides)screw(b,-.05+u*.05,s*.5+v*.04,-.766,.0058)})
    }
    // Foot bar on the deck for whoever is eating on the aisle side.
    footbar(b,[.29,0,-.722],1.06,Math.PI/2,4)
    supper(b)
    // Packed under the table: a ration box and the wet waste sack.
    b.at([-.02,.02,-.687],()=>rationBox(b))
    b.cable([[rail,-.37,.0],[rail+.014,-.37,-.012],[rail+.013,-.37,-.05],[rail-.03,-.372,-.13],[.36,-.375,-.205]],.0022,0xe5e1d2,'soft',14,6)
    b.face([.335,-.38,-.195],X,Z,()=>wasteBag(b,[0,0,0]))
  }))
}

function rationBox(b:Build){
  b.box([0,0,0],[.36,.4,.17],0x8d999f,'metal',.006)
  for(const z of [-.055,-.02,.015,.05])b.box([.181,0,z],[.006,.38,.018],0x9ba6ab,'metal')
  for(const v of [-.12,.12]){
    b.box([0,v,.0862],[.366,.03,.003],0x1f61a0,'soft')
    b.box([.1846,v,0],[.003,.03,.176],0x1f61a0,'soft')
  }
  b.face([.1858,0,.01],X,Z,()=>caption(b,[0,0,0],.16,.05,'РАЦИОН  3412','light'))
}

// The meal in progress. Everything is held by tape, elastic, a clip or
// its own magnet.
function supper(b:Build){
  // Cords across the intake keep packets from drifting off.
  for(const v of [-.075,.07]){
    for(const s of sides){b.rod([.215+s*.158,v+.02*s,.006],[.215+s*.158,v+.02*s,.023],.003,m.silver,'metal',8);bead(b,[.215+s*.158,v+.02*s,.025],.0062)}
  }
  loaf(b,[.155,-.075,.012],.22,true)
  loaf(b,[.262,.075,.012],-1.35,false)
  b.cable([[.057,-.095,.021],[.08,-.093,.034],[.1,-.09,.0435],[.155,-.08,.0445],[.21,-.069,.0435],[.232,-.066,.034],[.29,-.061,.024],[.373,-.055,.021]],.0019,0xb9955a,'rubber',22,6)
  b.cable([[.057,.05,.021],[.085,.052,.035],[.12,.055,.043],[.18,.062,.0455],[.225,.068,.0455],[.262,.075,.0455],[.3,.081,.0435],[.325,.084,.032],[.373,.09,.021]],.0019,0xb9955a,'rubber',22,6)
  retort(b,[.165,.045,.015],[.02,0,.5],'ГОВЯДИНА',1.2)
  squeezeTube(b,[.31,-.03,.03],[0,0,-.35],'СЫР',0xb9bcba,.115,.0155)
  dropper(b,[-.09,-.1,.014],[0,0,1.2],0x5f5a2d,'ЧЕСНОК',1.05)
  dropper(b,[-.13,-.075,.014],[0,0,2],0xa1371f,'АДЖИКА',1.05)
  can(b,[-.265,.065,.0135],.051,.034,4,0x7d5a3a)
  spoon(b,[-.16,.055,.017],[0,0,-.7])
  b.detail(()=>{for(const [u,v,a,c] of [[-.17,-.055,.07,.045],[-.305,-.09,.05,.05],[-.1,.09,.045,.03]])b.box([u,v,.0142],[a,c,.0024],0xc9c5b8,'soft')})
  scissors(b,[-.27,-.55,.0095],-.6)
  b.cable([[-.3,-.59,.006],[-.34,-.6,.013],[-.36,-.55,.01],[-.368,-.47,.006],[-.375,-.435,.004]],.0014,0x5a6b4d,'soft',16,5)
  retort(b,[-.13,-.555,.012],[0,0,-.18],'ТВОРОГ',3.7)
  clip(b,[-.06,-.51,.031],-1.75)
  // Pale serving leaf at the aft end, crossed by white elastic.
  drink(b,[-.24,.555,.012],[0,0,.32],'КОФЕ С МОЛОКОМ',.6)
  drink(b,[-.09,.56,.012],[0,0,-.12],'СОК ЯБЛОЧНЫЙ',2.9)
  drink(b,[.045,.555,.012],[0,0,.2],'ЧАЙ ЧЁРНЫЙ',4.4)
  loaf(b,[.19,.585,.006],.06,true)
  squeezeTube(b,[.32,.56,.02],[0,0,.25],'МЁД',0xb3873e,.12,.0155)
  for(const v of [.525,.6])belt(b,v,over(-.375,.38,.008,.043,.05),.014,0xe4e0d2)
  spoon(b,[.21,.5,.0065],[0,0,1.52])
  spoon(b,[.21,.483,.0065],[0,0,1.6])
  // Wipes strapped to the end of the rail, clips parked on it.
  clip(b,[.4465,-.18,-.0035],0);clip(b,[.4465,.27,-.0035],Math.PI)
  tapes(b,.0035,[[-.33,-.63,.05,.03],[.1,-.63,.05,.035],[.37,-.6,.03,.04]],0xc9c5b8)
}
