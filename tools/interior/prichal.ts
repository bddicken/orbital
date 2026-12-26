import {CatmullRomCurve3,Vector3} from 'three'
import {Build,Random,TAU,X,Y,Z,type Paint,type XYZ} from './mesh'
import {russianPort,sphericalFace} from './docking'
import {led,vent} from './fittings/mechanical'
import {digits} from './fittings/digits'
import {selector,toggle} from './fittings/ports'
import {cargoTag,speaker,softCase} from './fittings/nauka-bays'
import {bag} from './textiles'
import {Restraints} from './fittings/cargo-strap'
import {valve} from './fittings/nauka-systems'
import {airHose,alloy,annulus,band,box,connector,cover,cream,dial,laced,lathe,legend,mount,paddle,rail,ringBolts,slate,strip,stud,studRow,tag,velcro,webbing} from './fittings/nauka-panels'
import type {Room} from '../../src/station/layout'

const sides=[-1,1],R=1.284
// Six near tones of the tan insulation. The panels meet edge to edge, and
// a shared colour would join their separate light maps.
const liner=[0xd9bd98,0xd6ba95,0xdbc09c,0xd8bc99,0xdabf99,0xd7bb97]
/** A spherical panel of the docking nodes lined in tan, as photographed
 * in ISS074-E-0813891, in place of the white of the older modules. */
export function tanFace(b:Build,r:Random,radius:number,id:number,axis:Vector3){
  const draw=b.piece
  b.piece=(g,m,c,f,rect)=>draw.call(b,g,m,f==='paint'&&g.getAttribute('position').count>1000?liner[id]:c,f,rect)
  const lip=sphericalFace(b,r,radius,id,axis)
  b.piece=draw
  return lip
}
/** Green structural ribs under aluminium strips on the seams of a node. */
export function ribs(b:Build,radius:number,reach=.6,axes=[2]){
  const profile:[number,number][]=[[-.034,-.004],[-.034,.012],[-.014,.014],[-.012,.02],[.012,.02],[.014,.014],[.034,.012],[.034,-.004]]
  for(const axis of axes)for(const su of sides)for(const sv of sides){
    const n=14,at=(i:number,[wide,lift]:[number,number]):XYZ=>{
      const t=(i/n*2-1)*reach,q=radius-lift,c=Math.cos(t)*q*Math.SQRT1_2
      const p:XYZ=[0,0,0];p[(axis+1)%3]=su*c-sv*Math.SQRT1_2*wide;p[(axis+2)%3]=sv*c+su*Math.SQRT1_2*wide;p[axis]=Math.sin(t)*q
      return p
    }
    for(let i=0;i<n;i++)for(let j=0;j<7;j++)b.quad(at(i,profile[j]),at(i+1,profile[j]),at(i+1,profile[j+1]),at(i,profile[j+1]),
      j===3?0xb9bbb4:j===2||j===4?0x9a9c95:0x2f6b3d,j>1&&j<5?'metal':'paint')
  }
}
// Draw in a frame seated on the sphere in the given direction.
export const seat=(b:Build,d:XYZ,up:Vector3,run:()=>void,radius=R)=>{
  const n=new Vector3(...d).normalize()
  b.face(n.clone().multiplyScalar(radius-.018).toArray(),n.negate(),up,run)
}
// Follow the wall between directions. Both ends dive into a connector.
export const hug=(points:XYZ[],lift=.05,plug=false,radius=R)=>points.map((p,i)=>new Vector3(...p).normalize().multiplyScalar(radius-(plug&&(i===0||i===points.length-1)?.052:lift)).toArray() as XYZ)
export const plugs=(b:Build,points:XYZ[],r:number,radius=R)=>{for(const p of [points[0],points[points.length-1]])seat(b,p,Y,()=>connector(b,0,0,0,r,true),radius)}
// Clamp that carries a duct on a stalk from the wall.
export function hanger(b:Build,path:XYZ[],at:number,r:number,radius=R){
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  const c=curve.getPointAt(at),wall=c.clone().normalize().multiplyScalar(radius-.012),d=wall.clone().sub(c).normalize(),t=curve.getTangentAt(at).multiplyScalar(.013)
  band(b,c.clone().sub(t),c.clone().add(t),r+.004,alloy,'metal',24)
  b.rod(c.clone().addScaledVector(d,r).toArray(),wall.toArray(),.009,alloy,'metal',10)
  seat(b,wall.toArray(),Y,()=>{b.disc([0,0,-.002],.028,.01,0x7a7d76,'metal',14);for(let i=0;i<3;i++)stud(b,.02*Math.cos(i*2.1),.02*Math.sin(i*2.1),.003,.0045)},radius)
}

// Tube lamp in a wire-guarded reflector. It keeps the emitting area and
// position used by the light bake.
function lamp(b:Build,y:number,w:number,power:number,rgb:XYZ,depth:number){
  cover(b,[0,y,depth-.026],w+.06,.074,.05,alloy,'metal',.012)
  b.box([0,y,depth-.018],[w+.004,.056,.014],0xf1f3ee,'paint')
  b.rod([-w/2,y,depth-.008],[w/2,y,depth-.008],.016,0xf5f8ff,'lamp',22)
  b.diffuser([0,y,depth],w,.061,power,rgb)
  for(const s of sides){box(b,[s*(w/2+.013),y,depth-.012],[.026,.062,.04],0xdedccf,'polymer',.005);stud(b,s*(w/2+.013),y+.02,depth+.0085,.0044);stud(b,s*(w/2+.013),y-.02,depth+.0085,.0044)}
  for(let i=0;i<4;i++)b.cable([[w*(i/3-.5)*.8,y-.033,depth-.02],[w*(i/3-.5)*.8,y-.026,depth+.006],[w*(i/3-.5)*.8,y,depth+.013],[w*(i/3-.5)*.8,y+.026,depth+.006],[w*(i/3-.5)*.8,y+.033,depth-.02]],.0016,0xc7c9c4,'metal',8,4)
}
// Mounting frame that lifts a unit off the curve on four stand-offs.
function carrier(b:Build,tint:Paint,number:string){
  for(const i of sides)for(const j of sides){b.rod([i*.19,j*.165,-.06],[i*.19,j*.165,.03],.012,alloy,'metal',10);b.disc([i*.19,j*.165,-.012],.024,.01,0x7a7d76,'metal',12)}
  cover(b,[0,0,.05],.455,.4,.024,tint,'paint',.03);studRow(b,.455,.4,.05,.19,.018)
  tag(b,.155,-.168,.05,number,{w:.07,prefix:'УМ'})
}
function fan(b:Build){
  // Air mixing fan: bell mouth, seven swept blades and a finger guard.
  b.at([0,-.035,.05],()=>{
    lathe(b,[0,0,0],[[.128,0],[.128,.012],[.12,.05],[.112,.062],[.098,.062],[.093,.05],[.091,.004],[.128,0]].slice(0,7),0x4d565a,'polymer',36)
    b.disc([0,0,.004],.092,.004,0x14181a,'rubber',28)
    for(let i=0;i<7;i++)b.at([0,0,.03],()=>b.quad([.018,-.012,.01],[.088,-.03,.013],[.088,.026,-.012],[.018,.012,-.01],0x7c868a,'polymer'),[0,0,TAU*i/7])
    lathe(b,[0,0,.02],[[.026,-.01],[.026,.024],[.02,.03],[0,.03]],0x2d3437,'polymer')
    for(const q of [.035,.055,.075,.094])b.hoop([0,0,.064],q,.0014,0xc4c6c0,'metal',26)
    for(let i=0;i<4;i++)b.at([0,0,.0655],()=>b.box([0,0,0],[.2,.003,.0025],0xc4c6c0,'metal'),[0,0,i*Math.PI/4])
  })
  connector(b,-.18,-.02,.05,.013,true);toggle(b,[.18,-.0,.05],.008,true,false);led(b,.18,.028,.05);legend(b,[.18,-.03,.0506],.055,.012,'ВЕНТ','foil')
  b.cable([[-.18,-.02,.086],[-.185,-.03,.105],[-.17,-.1,.09],[-.13,-.115,.07],[-.11,-.08,.066]],.0045,0x23282a,'rubber',14,6)
}
function equaliser(b:Build){
  b.at([-.075,-.045,.05],()=>{
    lathe(b,[0,0,0],[[.07,0],[.07,.02],[.05,.026],[.05,.05],[.056,.054],[.056,.07],[.03,.074],[0,.074]],0xa9aca5,'metal');ringBolts(b,[0,0,.02],.06,8,.005)
    valve(b,[0,0,.07],.052,0xb3372a)
    b.rod([0,-.05,.036],[0,-.115,.036],.014,0xb9beb8,'metal',12);box(b,[0,-.122,.02],[.05,.03,.05],alloy,'metal',.004)
  })
  dial(b,[.1,.0,.05],.05,.63,160,'кПа')
  strip(b,-.03,.088,.05,.24,.026,'ВЫРАВНИВАНИЕ ДАВЛЕНИЯ');legend(b,[.1,-.073,.0506],.1,.018,'ОТКР.  →','red')
  connector(b,.185,-.08,.05,.012,true)
}
function distribution(b:Build){
  b.at([-.01,-.04,.05],()=>{
    cover(b,[0,0,.056],.36,.2,.056,slate,'metal',.012)
    for(let j=0;j<2;j++)for(let i=0;i<5;i++)connector(b,-.13+i*.065,.045-j*.075,.056,.0135,j===1&&i%2===0||(i+j*2)%3!==1,'Х'+(1+i+j*5))
    legend(b,[-.09,.084,.0566],.12,.016,'РАСПРЕДЕЛИТЕЛЬ','dark');led(b,.13,.084,.056);led(b,.15,.084,.056,false)
    for(const i of sides)for(const j of sides)stud(b,i*.168,j*.088,.056,.0055)
    for(let k=0;k<3;k++){
      const x=-.13+k*.13
      const y=-.03
      b.cable([[x,y,.092],[x,y-.02,.12],[x+.012,-.12,.1],[x+.022,-.165,.04],[x+.028,-.205,.012],[x+.03,-.235,-.014],[x+.03,-.237,-.03]],.0058,[0x23282a,0xdad6c8,0x23282a][k],'rubber',26,7)
      b.at([x+.03,-.237,-.058],()=>connector(b,0,0,0,.0125,true))
    }
  })
}
function stowed(b:Build){
  softCase(b,-.07,-.04,.05,.24,.23,.085,0x4c5a45,['ИНСТРУМЕНТ ЛЮКОВ','Рукоятка привода','Заглушки КВД','Манометр'],.02)
  webbing(b,[-.07,.04,.142],.27,.026,0,0x2a2e31,.006);webbing(b,[-.07,-.11,.142],.27,.026,0,0x2a2e31,.006)
  for(const s of sides)for(const y of [.04,-.11])box(b,[-.07+s*.142,y,.09],[.02,.034,.085],alloy,'metal',.003)
  // Hatch drive crank in two spring clips.
  b.rod([.13,-.13,.075],[.13,.07,.075],.0095,0xc3c5bf,'metal',12);b.rod([.13,.07,.075],[.185,.07,.075],.0095,0xc3c5bf,'metal',12);b.rod([.185,.07,.065],[.185,.07,.13],.013,0x2a2f31,'grip',14)
  lathe(b,[.13,-.13,.075],[[.017,-.012],[.017,.012],[.013,.016],[0,.016]],alloy,'metal')
  for(const y of [-.07,.03])box(b,[.13,y,.062],[.036,.02,.03],0x33393b,'polymer',.004)
}
function intercom(b:Build){
  speaker(b,-.1,.05,.05,.068);cover(b,[.09,.05,.066],.17,.17,.016,slate,'metal',.01)
  digits(b,[.09,.1,.066],.1,.036,'12-04',0x8fd45a);for(let i=0;i<6;i++){box(b,[.055+(i%3)*.036,.052-Math.floor(i/3)*.032,.07],[.027,.023,.008],i===5?0xb8452f:0xd8d6ca,'polymer',.003)}
  legend(b,[.09,-.018,.0666],.12,.014,'СВЯЗЬ  •  УМ','dark')
  connector(b,-.19,-.06,.05,.0125,true);connector(b,.19,-.06,.05,.0125,false)
}
function camera(b:Build){
  // Fixed television camera watching the approach to the hatch.
  b.disc([-.06,.06,.064],.045,.028,alloy,'metal',22);b.rod([-.06,.06,.075],[-.06,.06,.12],.014,0x3a4144,'metal',14)
  b.at([-.06,.06,.13],()=>{
    box(b,[0,0,.0],[.075,.14,.07],0xcfd1c8,'paint',.008)
    b.at([0,-.07,0],()=>{lathe(b,[0,0,0],[[.031,0],[.031,.045],[.028,.049],[.024,.049],[.022,.03],[0,.03]],0x24292b,'anodized');b.disc([0,0,.031],.021,.001,0x32485c,'instrumentGlass',20)},[Math.PI/2,0,0])
    legend(b,[0,.02,.0355],.06,.016,'ТК-6');led(b,.022,-.05,.035,true,0xd8402c)
  },[-.25,0,.35])
  for(const s of sides)connector(b,.1+s*.045,.08,.05,.013,true);legend(b,[.1,.028,.0506],.14,.014,'ТВ-КАМЕРА  6','foil')
  selector(b,[.1,-.01,.05],.017,.5);b.cable([[-.03,.125,.13],[.0,.15,.12],[.04,.13,.105],[.055,.1,.095],[.055,.08,.086]],.0045,0x23282a,'rubber',14,6)
}
function status(b:Build){
  cover(b,[0,.055,.07],.38,.18,.02,slate,'metal',.012)
  for(let i=0;i<8;i++){
    const x=-.135+(i%4)*.09,y=.098-Math.floor(i/4)*.05,on=i===0||i===5
    box(b,[x,y,.0725],[.08,.036,.006],0x23282a,'polymer',.002);cover(b,[x,y,.0775],.07,.027,.004,on?0x8fb576:0x92958c,'polymer',.003)
    legend(b,[x,y,.0779],.062,.016,['НАДИР','ЗЕНИТ','БОРТ I','БОРТ II','БОРТ III','БОРТ IV','ЗАХВАТ','СТЯЖКА'][i],on?'light':'foil')
  }
  strip(b,0,-.013,.0705,.26,.02,'СТЫКОВОЧНЫЕ АГРЕГАТЫ');for(const s of sides)connector(b,s*.17,-.06,.05,.0125,true)
}
function detector(b:Build){
  lathe(b,[-.1,.05,.05],[[.075,0],[.075,.02],[.066,.03],[.05,.034],[.047,.05],[.03,.056],[0,.056]],0xe5e3d8,'polymer');for(let i=0;i<10;i++){const a=TAU*i/10;b.at([-.1+.056*Math.cos(a),.05+.056*Math.sin(a),.0835],()=>b.box([0,0,0],[.012,.004,.003],0x2b3032,'rubber'),[0,0,a+Math.PI/2])}
  led(b,-.1,.05,.106,true,0xd8402c,.004);legend(b,[-.1,-.046,.0506],.1,.014,'ДЫМ  •  ИДЭ-3','foil')
  vent(b,[.1,.05,.05],.15,.15,true);connector(b,.19,-.06,.05,.0125,true);connector(b,-.19,-.06,.05,.0125,true)
}

export function prichal(b:Build,room:Room,r:Random){
  // Parts of the wall itself have no assembly to stream with.
  const separate=b.detail
  b.detail=run=>b.mounted?separate.call(b,run):run()
  const span=room.length/2
  const names=['НАУКА','СОЮЗ МС-29','ПРИЧАЛ   I','ПРИЧАЛ   III','ПРИЧАЛ   II','ПРИЧАЛ   IV']
  for(const [id,axis] of [Z,Z.clone().negate(),X,X.clone().negate(),Y,Y.clone().negate()].entries()){
    b.face([0,0,0],axis,Math.abs(axis.y)>.99?Z:Y,()=>{
      // Here the pressure ring sits behind the spherical insulation.
      // Turn the lining under the machined shoulder on all six ports.
      const lip=tanFace(b,r,R,id,axis)
      b.strip(lip,lip.map(([x,y,z])=>[x*.991,y*.991,z-.026]),0x60594e,'rubber')
      b.at([0,0,-span],()=>russianPort(b,r,id===0,names[id],id,id===2,id===0||id===1))
    })
  }
  ribs(b,R,.6,[0,1,2])
  // Duct from Nauka to a mixing box overhead and on to the far hatch.
  const near:XYZ[]=[[.31,.199,-1.296],[.347,.287,-.916],[.591,.485,-.632],[.662,.66,-.333],[.502,.891,-.124],[.36,1.0,-.02]],far:XYZ[]=[[.37,.985,.1],[.36,.93,.271],[.426,.856,.462],[.5,.68,.68],[.597,.42,.841]]
  airHose(b,near,.072);airHose(b,far,.065,0xd3cfc0)
  b.at([.335,1.03,.035],()=>{
    box(b,[0,0,0],[.2,.17,.22],0x9aa09a,'metal',.02);for(const s of sides)b.box([s*.105,.03,0],[.012,.2,.05],alloy,'metal')
    b.at([0,-.087,0],()=>{annulus(b,[0,0,.006],.05,.036,.01);b.disc([0,0,.002],.036,.004,0x1a1e20,'rubber',18);legend(b,[0,.072,.0006],.1,.016,'СМЕСИТЕЛЬ')},[Math.PI/2,0,0])
  })
  hanger(b,far,.985,.069);hanger(b,far,.55,.067);hanger(b,near,.6,.074)
  const low=[fan,equaliser,distribution,stowed],high=[intercom,camera,status,detector]
  let l=0,u=0,index=0
  for(const x of sides)for(const y of sides)for(const z of sides){
    const normal=new Vector3(-x,-y,-z).normalize()
    b.face(normal.clone().multiplyScalar(-1.249).toArray(),normal,Z,()=>{
      carrier(b,y<0?0xc3c9bb:cream,String(601+index++))
      if(y<0){lamp(b,.176,.28,.416,[.898,.975,1],.179);low[l++](b)}
      else{lamp(b,-.114,.133,.316,[1,.943,.818],.133);high[u++](b)}
    })
  }
  // White harness with brown lacing, clipped to the ribs between units.
  for(const s of sides){
    const upper:XYZ[]=[[s*.84,.58,-.44],[s*.87,.61,-.35],[s*.93,.68,-.16],[s*.93,.68,.16],[s*.87,.61,.35],[s*.84,.58,.44]]
    const lower:XYZ[]=[[s*.4,-.54,-1],[s*.48,-.53,-1],[s*.66,-.38,-.95],[s*.92,-.42,-.6],[s*.99,-.625,-.3],[s*.99,-.625,.3],[s*.92,-.42,.6],[s*.66,-.38,.95],[s*.48,-.53,1],[s*.4,-.54,1]]
    laced(b,hug(upper,.066,true),.0155,[.25,.5,.75],0xdedbd0,[],.075);plugs(b,upper,.016)
    laced(b,hug(lower,.062,true),.0135,[.16,.33,.5,.67,.84],0xc9612a,[],.075);plugs(b,lower,.014)
    for(const [k,lift] of [[.0,.05],[.05,.053]]){
      const run:XYZ[]=[[s*(.5+k),.66,-.86],[s*(.53+k),.72,-.76],[s*(.58+k),.92,-.45],[s*(.62+k),.96,0],[s*(.58+k),.92,.45],[s*(.53+k),.72,.76],[s*(.5+k),.66,.86]]
      b.cable(hug(run,lift,true),.0065,k?0x2b3033:0xd9d5c7,'rubber',36,7);plugs(b,run,.011)
    }
    // Soft bag lashed to the rib below each side port.
    seat(b,[s,-1,0],Z,()=>{
      const load=new Restraints(b)
      bag(b,new Random(s>0?4021:777),[0,0,.03],.38,.302,.15,0,{card:s>0?cargoTag('УПЛОТНЕНИЯ','Стыковочные узлы, 8 шт.','0083-012','#a33b2c'):cargoTag('ВОЗДУХОВОДЫ','УМ, комплект 2','0083-026','#2c5f8f')})
      for(const x of [-.13,.13])load.strap([x,-.186,.014],[x,.186,.014],.03,0x676951,.65)
    })
    for(const f of sides){
      seat(b,[s,0,f],Y,()=>{rail(b,0,0,0,.36,true,.062);mount(b,-.085,.13,0);velcro(b,.085,-.12,.002,.05,.05,0xd8d4c4)})
    }
  }
  // Location plates and latches beside the hatches.
  for(const [d,n] of [[[1,.0,-.72],'611'],[[-1,.05,.72],'612'],[[.7,-1,.12],'613'],[[-.72,1,-.12],'614']] as [XYZ,string][])seat(b,d,Math.abs(d[1])>.9?Z:Y,()=>tag(b,.06,.17,0,n,{prefix:'УМ'}))
  for(const [d,a] of [[[.1,.72,-1],0],[[-.1,.72,1],0],[[1,.72,.05],0],[[-1,.72,-.05],0]] as [XYZ,number][])seat(b,d,Y,()=>paddle(b,.12,.02,0,a))
  b.detail=separate
}
