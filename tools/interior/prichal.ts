import {CatmullRomCurve3,Vector3} from 'three'
import {Build,Random,TAU,X,Y,Z,type Paint,type XYZ} from './mesh'
import {russianPort,sphericalFace} from './docking'
import {hatchCover} from './fittings/prichal-hatches'
import {deck,lowerStowage,stowage} from './fittings/prichal-stowage'
import {led,vent} from './fittings/mechanical'
import {digits} from './fittings/digits'
import {selector,toggle} from './fittings/ports'
import {speaker,softCase} from './fittings/nauka-bays'
import {valve} from './fittings/nauka-systems'
import {airHose,alloy,annulus,box,connector,cover,cream,dial,laced,lathe,legend,mount,paddle,rail,ringBolts,slate,strip,stud,studRow,tag,velcro,webbing} from './fittings/nauka-panels'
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
// Fit a small part off the centre of a rib. Even a hand's breadth from
// the seat the insulation has curved appreciably away from its tangent.
function onLiner(b:Build,x:number,y:number,run:()=>void){
  const normal=new Vector3(-x,-y,R-.018).normalize()
  const at=new Vector3(0,0,R-.018).addScaledVector(normal,-R)
  b.face(at.toArray(),normal,Y,run)
}
// The face of each cable receptacle stands proud of the insulation.
// Extend its metal base back to the sphere, including at the two ends
// where both wires turn into their separate connectors.
function receptacles(b:Build,run:XYZ[],r:number){
  plugs(b,run,r)
  for(const p of [run[0],run[run.length-1]])seat(b,p,Y,()=>{
    box(b,[0,0,-.011],[r*3.03,r*3.03,.023],0x878980,'metal',.002)
  })
}
function harness(b:Build,run:XYZ[],lift:number,r:number,ties:number[],cloth:Paint){
  const path=hug(run,lift,true)
  laced(b,path,r,ties,cloth,[],.075)
  receptacles(b,run,r+.0005)
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  for(const t of ties){
    const p=curve.getPointAt(t),n=p.clone().normalize()
    b.rod(p.addScaledVector(n,r).toArray(),n.multiplyScalar(R+.002).toArray(),.006,alloy,'metal',8)
  }
}
// Clamp the corrugations from both sides. A radial stalk can miss a
// hose on an oblique bend. Start perpendicular to the duct and follow
// that ray out to the spherical liner.
function hanger(b:Build,path:XYZ[],at:number,r:number){
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  const c=curve.getPointAt(at),t=curve.getTangentAt(at)
  const d=c.clone().addScaledVector(t,-c.dot(t)).normalize()
  const radius=R-.01,dist=c.dot(d)
  const base=c.clone().addScaledVector(d,Math.sqrt(dist*dist+radius*radius-c.lengthSq())-dist)
  b.face(c.toArray(),t,d,()=>annulus(b,[0,0,.013],r+.004,r-.011,.026,alloy,'metal',24))
  b.rod(c.clone().addScaledVector(d,r-.007).toArray(),base.toArray(),.009,alloy,'metal',10)
  seat(b,base.toArray(),Y,()=>{
    b.disc([0,0,-.009],.03,.024,0x7a7d76,'metal',16)
    ringBolts(b,[0,0,.003],.021,3)
  })
}

// The guarded tubes stand clear of the instruments on two folded
// brackets. Put the light source just inside the face of the tube.
function lamp(b:Build,y:number,w:number,power:number,rgb:XYZ,depth:number){
  cover(b,[0,y,depth-.026],w+.06,.074,.05,alloy,'metal',.012)
  b.box([0,y,depth-.018],[w+.004,.056,.014],0xf1f3ee,'paint')
  b.rod([-w/2,y,depth-.008],[w/2,y,depth-.008],.016,0xf5f8ff,'lamp',22)
  b.diffuser([0,y,depth+.006],w,.032,power,rgb)
  for(const s of sides){
    const x=s*w*.373,span=depth-.123
    box(b,[x,y,.052],[.04,.046,.005],0x848987,'metal',.0018)
    b.box([x,y,.048+span*.5],[.017,.033,span],0x8a8b82,'metal')
    stud(b,x-.014,y,.0545,.004,alloy)
    stud(b,x+.014,y,.0545,.004,alloy)
  }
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
      b.at([0,0,-span],()=>russianPort(b,r,id===0,names[id],id,()=>hatchCover(b,r,id),id===0||id===1))
    })
  }
  ribs(b,R,.6,[0,1,2])
  // The mixing box straddles the rib between the two side ports.
  // Both collars sit on the same axis, with the hoses bending away
  // from the status lamps and the smoke detector at either end.
  const near:XYZ[]=[
    [.31,.199,-1.296],[.28,.245,-1.054],[.249,.425,-.915],[.253,.639,-.826],
    [.286,.753,-.683],[.369,.788,-.501],[.518,.787,-.367],[.708,.787,-.307],[.787,.787,-.222],[.787,.787,-.154],
  ]
  const far:XYZ[]=[
    [.787,.787,.154],[.787,.787,.216],[.801,.734,.297],[.805,.573,.378],[.794,.383,.54],[.727,.294,.673],[.71,.271,.783],[.762,.287,.858],
  ]
  airHose(b,near,.072)
  airHose(b,far,.065,0xd3cfc0)
  b.face([.787,.787,0],new Vector3(-1,-1,0).normalize(),Z,()=>{
    box(b,[0,0,0],[.196,.247,.177],0xbec2b9,'metal',.016)
    for(const s of sides){
      box(b,[s*.069,0,-.124],[.022,.181,.101],alloy,'metal',.003)
      b.at([0,s*.124,0],()=>{
        annulus(b,[0,0,.012],s<0?.084:.078,s<0?.067:.059,.029,alloy,'metal',28)
      },[-s*Math.PI/2,0,0])
    }
    cover(b,[0,0,.092],.188,.226,.006,0x999f99,'metal',.012)
    annulus(b,[0,.027,.105],.064,.05,.014,alloy,'metal',32)
    b.disc([0,.027,.094],.051,.005,0x1a1e20,'rubber',24)
    for(let i=-3;i<=3;i++){
      const x=i*.0135,h=Math.sqrt(.051**2-x**2)
      b.box([x,.027,.1],[.004,h*2,.007],0xc9c9bf,'metal')
    }
    for(const x of sides)for(const y of sides)stud(b,x*.078,y*.092,.092,.0057,0x4c4c47)
    legend(b,[0,-.067,.0926],.1,.016,'СМЕСИТЕЛЬ')
  })
  // Seat the aft collar in the shell instead of leaving an exposed
  // capped end above the hatch.
  const end=far[far.length-1]
  b.face(end,new Vector3(...end).normalize().negate(),Y,()=>{
    lathe(b,[0,0,0],[[.084,-.118],[.084,-.095],[.072,-.083],[.072,-.028],[.064,-.022],[0,-.022]],alloy,'metal',24)
    annulus(b,[0,0,-.075],.102,.067,.037,0x74766a,'metal',32)
    ringBolts(b,[0,0,-.075],.09,6)
  })
  hanger(b,far,.76,.069)
  hanger(b,near,.59,.074)
  const low=[fan,equaliser,distribution,stowed],high=[intercom,camera,status,detector]
  let l=0,u=0,index=0
  for(const x of sides)for(const y of sides)for(const z of sides){
    const normal=new Vector3(-x,-y,-z).normalize()
    b.face(normal.clone().multiplyScalar(-1.249).toArray(),normal,Z,()=>{
      carrier(b,y<0?0xc3c9bb:cream,String(601+index++))
      if(y<0){lamp(b,.17,.28,.939,[.918,.982,1],.179);low[l++](b)}
      else{lamp(b,-.114,.133,.694,[1,.963,.88],.133);high[u++](b)}
    })
  }
  // White harness with brown lacing, clipped to the ribs between units.
  for(const s of sides){
    const upper:XYZ[]=[[s*.84,.58,-.44],[s*.87,.61,-.35],[s*.93,.716,-.16],[s*.93,.716,.16],[s*.87,.61,.35],[s*.84,.58,.44]]
    const lower:XYZ[]=[[s*.4,-.54,-1],[s*.48,-.53,-1],[s*.66,-.38,-.95],[s*.92,-.42,-.6],[s*.99,-.625,-.3],[s*.99,-.625,.3],[s*.92,-.42,.6],[s*.66,-.38,.95],[s*.48,-.53,1],[s*.4,-.54,1]]
    harness(b,upper,.076,.0155,[.203,.457,.797],0xdedbd0)
    harness(b,lower,.062,.0135,[.16,.33,.518,.67,.84],0xc9612a)
    // Pass around the upper carriers. A straight run here would
    // penetrate four boards, including the smoke detector's face.
    for(const [k,lift] of [[0,.05],[.05,.053]]){
      const run:XYZ[]=[
        [s*(.35+k),.8,-.86],[s*(.381+k),.831,-.76],[s*(.53+k),.954,-.45],
        [s*(.62+k),.96,0],[s*(.53+k),.954,.45],[s*(.381+k),.831,.76],[s*(.35+k),.8,.86],
      ]
      b.cable(hug(run,lift,true),.0065,k?0x2b3033:0xd9d5c7,'rubber',36,7)
      receptacles(b,run,.011)
    }
    // Soft bag lashed to the rib below each side port.
    seat(b,[s,-1,0],Z,()=>lowerStowage(b,s))
    for(const f of sides)seat(b,[s,0,f],Y,()=>{
      for(const k of sides)box(b,[0,k*.18,.014],[.042,.043,.012],alloy,'metal',.002)
      rail(b,0,0,.02,.36,true,.052)
      onLiner(b,-.085,.13,()=>mount(b,0,0,0))
      onLiner(b,.085,-.12,()=>velcro(b,0,0,0,.05,.05,0xd8d4c4))
    })
  }
  // Location plates and latches beside the hatches.
  const plates:XYZ[]=[[1,0,-.72],[-1,.05,.72],[.7,-1,.12],[-.72,1,-.12]]
  for(const [i,d] of plates.entries())seat(b,d,Math.abs(d[1])>.9?Z:Y,()=>onLiner(b,.06,.17,()=>{
    tag(b,0,0,0,String(611+i),{prefix:'УМ'})
  }))
  const catches:XYZ[]=[[.1,.72,-1],[-.1,.72,1],[1,.72,.05],[-1,.72,-.05]]
  for(const d of catches)seat(b,d,Y,()=>onLiner(b,.12,.02,()=>paddle(b,0,0,0)))
  deck(b)
  stowage(b)
  b.detail=separate
}
