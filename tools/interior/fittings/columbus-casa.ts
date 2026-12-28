import {casa} from '../../../src/station/layout'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {duct} from '../textiles'
import type {Plates} from './columbus-plates'
import {cover,grab,metal as m,screw,studs,vent} from './mechanical'
import {seatTrack} from './closeout'
import {stock} from './markings'
import {headset,quilt} from './quarters-kit'
import {tieRing} from './crew-quarters'
import {pad,webbing} from './restraints'
import {workLight} from './work-light'
import {line} from './lines'
import {sheet} from './flexible'

const cream=0xe5e2d8,navy=0x173b7b,blue=0x214889,ochre=0xe79629
const pair=[-1,1],w=casa.halfWidth,h=casa.halfLength

// The bag is gathered against the right wall during the day. Pinch the
// quilt under the bands, leaving the ends and the open collar free.
function sleepBag(b:Build){
  const shape=(t:number,a:number):XYZ=>{
    const y=.64*t-.324,x=Math.cos(a),z=-Math.sin(a)
    const edge=Math.sin(Math.PI*t)
    const gather=Math.cos(11*t+.42*x)
    const fold=.004*Math.sin(44*t+4*a)+.007*Math.cos(23*t-3*x)+.005*Math.sin(5*a+15*t)
    const belt=Math.exp(-((Math.abs(y)-.155)**2)/.00049)
    const loft=.79+.166*edge+.091*gather-.12*belt+fold*4
    return [.012*Math.sin(8*t)+x*.124*loft+fold,y+.008*Math.cos(3*a+12*t)+.039*x*t**9,
      .108*z*loft+fold+.02*(1-edge)]
  }
  const rows=Array.from({length:34},(_,i)=>Array.from({length:24},(_,j)=>shape(i/33,j*TAU/24)))
  b.loft(rows,(i,j)=>i===32||j===20?0x122955:blue,'soft',undefined,undefined,0x102248)
  const lip=rows.at(-1)!
  const inside=lip.map(([x,y,z]):XYZ=>[x*.85,y-.014,z*.85])
  b.loft([lip,inside,inside.map(([x,y,z]):XYZ=>[x*.45,y-.115,z*.56])],0x111e36,'soft',undefined,0x181e2c)
  const seam=(angle:number)=>Array.from({length:33},(_,j)=>shape((j+.45)/33,angle))
  b.cable(seam(4.35),.0049,0xb7c3c8,'soft',41,6)
  b.detail(()=>{
    b.cable(seam(4.44),.002,0x152848,'soft',41,5)
    for(let i=1;i<6;i++){
      const stripe=Array.from({length:19},(_,j)=>shape(i*.16+.021*Math.cos(j*.56+i),TAU*(.505+.49*j/18)))
      b.cable(stripe,.0016,0x7b93b8,'soft',28,4)
    }
    const [x,y,z]=shape(.819,4.35)
    cover(b,[x,y,z+.007],.015,.024,.009,m.silver,'metal',.003)
    b.cable([[x,y,z+.008],[x-.008,y-.015,z+.029],[x-.011,y-.043,z+.026]],.0031,cream,'soft',8)
  })
  for(const s of pair){
    const y=s*.155
    const rows=Array.from({length:17},(_,i)=>{
      const a=TAU*(.441+.612*i/16),x=.116*Math.cos(a),z=-.101*Math.sin(a)+.009
      return [[x,y-.015,z],[x,y+.015,z],[x*1.024,y+.015,z+.002],[x*1.024,y-.015,z+.002]] as XYZ[]
    })
    b.loft(rows,0x1b2b4b,'soft')
    b.box([-.065,y,.103],[.033,.038,.009],m.nickel,'metal',.004)
    b.box([-.065,y,.108],[.022,.03,.004],m.gun,'rubber')
    for(const sign of pair)tieRing(b,[sign*.114,y,-.053],Math.PI*sign*.5)
  }
}

function pocket(b:Build,tint:Paint,k:number){
  cover(b,[0,0,.011],.137,.176,.017,navy,'soft')
  cover(b,[0,-.006,.036],.107,.118,.027,tint,'soft',.01)
  stock(b,[.009,.019,.0367],.07,4+k)
  // Map a small section of the same fine mesh as the cargo restraint.
  // Preserve its physical weave pitch at close range.
  const net=(u:number,v:number):XYZ=>[(u-.5)*.131,(v-.5)*.128-.009,
    .021+.025*(1-(u*2-1)**8)+.003*Math.sin(v*6+u*2)]
  sheet(b,12,6,net,0x1b2340,'netting',[.4,.4,.093,.09])
  for(const s of [0,1]){
    b.cable(Array.from({length:13},(_,i)=>net(i/12,s)),.0053,blue,'soft',14,6)
    b.box([.064*(2*s-1),-.008,.018],[.012,.15,.018],blue,'soft')
  }
  pad(b,[0,.073,.012],.083,.017,0x7181a0)
}

function personalGear(b:Build){
  // Paired blue organisers, a striped restraint, communications headset
  // and small pouches follow the ESA photograph from Cosmic Kiss.
  cover(b,[-.173,.402,.019],.363,.504,.022,navy,'soft',.018)
  for(let i=0;i<4;i++)b.at([-.255+.166*(i%2),.295+Math.floor(i/2)*.212,.018],
    ()=>pocket(b,[0x303138,m.iron,m.bone,0x8391a8][i],i),[0,0,.031*(i-2)])
  for(const x of [-.337,-.178,-.014])pad(b,[x,.406,.02],.014,.479,blue)
  for(const s of pair)tieRing(b,[-.173+s*.149,.662,.012],0)
  // Sewn flat against the back, with the orange edge facing the bag.
  pad(b,[.05,-.242,.016],.061,1.164,navy)
  b.box([.071,-.242,.02],[.014,1.164,.002],ochre,'soft')
  for(const [i,y] of [.063,-.109,-.359].entries()){
    b.at([.026,y,.04],()=>{
      cover(b,[0,0,.042],.172,.095,.053,i===1?m.black:blue,'soft',.02)
      pad(b,[.015,0,.043],.092,.023,m.bone)
      b.detail(()=>b.cable([[-.078,.012,.04],[-.071,.041,.04],[.065,.041,.04],[.08,.02,.04]],
        .0024,0x969796,'soft',12,5))
    },[0,0,i===1?.196:-.118])
  }
  for(const y of [-.576,.463]){
    pad(b,[.039,y,.019],.071,.045,m.bone)
    cover(b,[.039,y,.037],.067,.031,.014,m.nickel,'metal',.004)
    b.box([.039,y,.038],[.042,.014,.004],navy,'soft')
  }
  b.at([.267,.018,.127],()=>sleepBag(b),[0,.08,-.089])
  b.at([-.217,-.164,.027],()=>{
    quilt(b,[0,0,0],.251,.187,2,2,.028,0xa3a199)
    webbing(b,[0,-.032,.043],.286,.022,-.086,0x344767)
    for(const s of pair)tieRing(b,[s*.128,.095,-.021],s*.36)
  })
}

function cabinLiner(b:Build,d:number){
  const side=.5*d
  b.box([0,0,-d-.009],[2*w+.044,2*h+.028,.018],m.iron,'metal')
  for(const s of pair){
    b.box([s*(w+.01),0,-side],[.02,2*h,d],m.nickel,'metal')
    b.box([0,s*(h+.007),-side],[2*w+.04,.014,d],m.nickel,'metal')
    // The folded liner returns around the four corners. All the
    // structural members stay behind the acoustic padding.
    b.at([w*s,0,-side],()=>{
      quilt(b,[0,0,0],d,h*2,4,9,.014,cream)
      for(const edge of pair)pad(b,[edge*(side-.02),0,.012],.029,2*h,0xcecdc3)
    },[0,-Math.PI*s/2,0])
    b.at([0,s*h,-side],()=>{
      quilt(b,[0,0,0],w*2,d,5,4,.019,0xdddbd2)
      vent(b,[0,.137,.02],.32,.104,true)
    },[Math.PI*s/2,0,0])
  }
  // Slightly slack fabric stretched over the back of the aluminium tub.
  sheet(b,29,53,(u,v)=>{
    const tension=Math.sin(u*Math.PI)*Math.sin(v*Math.PI)
    const folds=Math.sin(16*u+11*v)+.51*Math.cos(36*u-27*v)+.26*Math.sin(53*u+71*v)
    return [(2*u-1)*w,(2*v-1)*h,-d+.007+.006*tension*(1.25+folds)]
  },0xe7e3db,'canvas')
  b.at([0,0,-d+.015],()=>personalGear(b))
  // The overhead strip follows the laboratory lighting program. The
  // portable lamp on the side panel has a separate battery and switch.
  b.at([0,h-.014,-.493],()=>{
    cover(b,[0,0,.019],.651,.119,.038,0xe1dfd4,'paint',.013)
    cover(b,[0,0,.023],.598,.083,.011,m.aluminum)
    b.box([0,0,.026],[.576,.065,.009],0xfff6e6,'lamp')
    studs(b,[0,0,.019],.624,.085,false,.0042)
    b.diffuser([0,0,.032],.571,.061,.226,[1,.947,.875])
  },[Math.PI/2,0,0])
  b.at([-w,.35,-.377],()=>{
    cover(b,[0,.119,.027],.078,.09,.018,0x475b71)
    b.rod([0,.124,.022],[0,.124,.13],.012,m.aluminum,'metal')
    b.disc([0,.124,.13],.019,.01,m.nickel,'metal',12)
    headset(b,[0,0,.093],[0,0,0],0x32363b,false)
    line(b,[[.089,-.026,.095],[.097,-.165,.126],[.047,-.278,.09],[-.098,-.233,.078],[-.084,-.144,.029]],
      .0034,{jacket:'fabric',color:m.black})
    cover(b,[-.084,-.144,.035],.06,.064,.022,navy)
  },[0,Math.PI/2,0])
  b.at([w-.018,.417,-.326],()=>{
    cover(b,[0,0,.003],.088,.124,.019,m.aluminum)
    workLight(b,{anchor:[0,0,.003],head:[.004,.051,.182],target:[-.176,-.275,.513],
      bow:[-.032,.025,0],white:[1,.849,.71]})
  },[0,-Math.PI/2,0])
}

// The intake elbow and spring-supported fabric duct are visible on
// the cover during the 2026 refit. Both collars turn into the foot panel.
function ventilation(b:Build,p:Plates){
  cover(b,[.068,-.662,.046],.199,.162,.037,0x787c7e,'paint',.02)
  const ring=(x:number,y:number,z:number,r:number,s:number):XYZ[]=>Array.from({length:20},(_,j)=>{
    const a=TAU*j/20,c=Math.cos(a),t=Math.sin(a)
    return [x,y+r*Math.sign(c)*Math.abs(c)**s,z+r*Math.sign(t)*Math.abs(t)**s]
  })
  b.loft([ring(.123,-.658,.054,.058,.45),ring(.081,-.658,.078,.077,.51),
    ring(.024,-.658,.111,.064,.79),ring(-.046,-.658,.116,.063,1)],0xa4acb2,'paint',undefined,m.iron,m.tungsten)
  duct(b,[[-.046,-.658,.116],[-.145,-.662,.114],[-.233,-.672,.137],[-.324,-.671,.106],
    [-.351,-.667,.04]],.059,m.ceramic,.029)
  cover(b,[.306,-.724,.035],.17,.032,.023,m.tape,'soft',.004)
  b.decal([.306,-.724,.036],.136,.019,p.vent)
  cover(b,[.306,-.651,.037],.194,.101,.024,m.nickel,'metal')
  vent(b,[.306,-.651,.038],.173,.082)
}

function screen(b:Build){
  // Keep a clear opening through the bunched privacy liner. The pleats
  // widen away from the two ties, and return under the metal guides.
  const edge=(u:number,v:number):XYZ=>{
    const y=v*1.096-.534
    const ties=Math.exp(-((Math.abs(y)-.301)**2)/.0031)
    const phase=30*u+.34*Math.cos(11*v)+.42*Math.sin(15*v+u*6)
    return [-.427+(.139-.052*ties+.023*Math.sin(12*v))*u,y,
      .028+(.035-.024*ties)*Math.cos(phase)+.005*Math.sin(31*v+4*u)]
  }
  sheet(b,31,35,edge,cream,'canvas')
  sheet(b,31,35,(u,v)=>{
    const [x,y,z]=edge(u,v)
    return [x,y,z-.004]
  },0xd1cfc6,'canvas',undefined,true)
  for(const u of [0,1])b.cable(Array.from({length:31},(_,j)=>edge(u,j/30)),.005,0xc3beae,'soft',40,6)
  for(const s of pair){
    const y=s*.301
    webbing(b,[-.381,y,.053],.127,.036,.06*s,0xb7b29f)
    cover(b,[-.344,y,.059],.023,.044,.009,m.nickel,'metal',.004)
    pad(b,[-.343,y,.059],.014,.025,navy)
  }
  const handle=edge(1,.49)
  b.at(handle,()=>{
    b.box([0,0,.004],[.024,.05,.009],navy,'soft')
    grab(b,[0,0,.009],.033,.041,.0055,m.aluminum,true)
  })
}

export function alternateQuarters(b:Build,p:Plates,front:number){
  b.fitting('Crew Alternate Sleep Accommodation',[0,0,0],.947,1.721,()=>{
    cabinLiner(b,casa.back-front)
    for(const s of pair){
      b.box([s*.451,0,.003],[.042,1.714,.057],m.nickel,'metal')
      seatTrack(b,[s*.451,0,.037],1.674,true,.031)
      b.box([0,s*.842,-.016],[.902,.052,.089],m.aluminum,'metal')
      const y=s<0?-.675:.691,span=s<0?.291:.261
      b.box([0,y,-.011],[.866,span,.035],m.shell,'soft')
      quilt(b,[0,y,.006],.861,span,6,2,.017,0xeeeae0)
      quilt(b,[0,y,-.027],.861,span,6,2,.012,0xe6e2d7,true)
      const edge=y-s*span*.5
      b.box([0,edge,.002],[.867,.018,.049],0xc6c2b7,'soft',.006)
      b.rod([-.422,edge,.022],[.422,edge,.022],.0062,m.tape,'soft',10)
      grab(b,[-.451,s*.503,.041],.204,.058,.011,0x226896,true)
      b.detail(()=>{for(let i=-3;i<=3;i++)screw(b,i*.116,s*.841,.029,.0042)})
    }
    screen(b)
    ventilation(b,p)
    cover(b,[-.001,.689,.033],.432,.092,.018,0xcac6b8,'soft')
    b.decal([-.017,.691,.0338],.342,.029,p.title)
    studs(b,[-.001,.689,.033],.406,.064,false,.0037)
    cover(b,[.314,.681,.029],.132,.112,.022,m.ceramic,'soft')
    b.decal([.314,.702,.03],.081,.023,p.bunk)
    stock(b,[.314,.663,.03],.09,12)
  })
}
