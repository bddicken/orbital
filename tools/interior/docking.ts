import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build, type XYZ, Random, palette as p, TAU, X, Y, Z} from './mesh'
import {loom} from './harness'
import {duct} from './textiles'
import {label} from './atlas'
import {head,pin,stud} from './fittings/small'
import {sheet} from './fittings/flexible'
import {engrave} from './fittings/engraving'
import {hooks,keeper,latch,plaque,pull} from './fittings/cabin-panels'
import {clamps,cord,dish,drive,enamel,flat,grip,hook,land,mount,paddles,revolve,sensor,warm,wrapped} from './fittings/hatchware'
import type {Room} from '../../src/station/layout'

const emerald=0x227048
const dull=0x798387
const light=0xdad9cc

const revolveSmall=(b:Build,path:[number,number][],color:number,f:'rubber'|'metal',n=28)=>b.loft(path.map(([r,z])=>
  Array.from({length:n},(_,i):XYZ=>[r*Math.cos(TAU*i/n),r*Math.sin(TAU*i/n),z])),color,f)

// An insulated pressure hatch. The blanket has a drawstring at the stem,
// a central release fitting and a visibly gathered perimeter.
function blanket(b:Build,r:Random,probe:boolean){
  const seed=r.f()*TAU
  const cloth=probe?0x55534d:0xe3dfd5,around=144,rows=18
  // Height of the cloth. The folds die out where the hem is drawn tight.
  const drape=(a:number,d:number)=>{
    const v=1-(d-.071)/.355
    const ripple=.005*Math.sin(19*a+seed+v*6)+.003*Math.cos(35*a+Math.sin(13*v))+.004*Math.cos(54*a+seed+v*9)
    return .129+.07*Math.sin(Math.PI*Math.pow(Math.max(0,v),.8))+.056*v+ripple*(1+.48*Math.cos(a*6))*Math.min(1,.12+v*5)
  }
  const over=(a:number,d:number,lift:number):XYZ=>[d*Math.cos(a),d*Math.sin(a),drape(a,d)+lift]
  const cover=new ParametricGeometry((u,v,out)=>{
    out.set(...over(u*TAU,.071+.355*(1-v),0))
  },around,rows)
  b.piece(cover,new Matrix4(),cloth,'soft')
  b.hoop([0,0,.147],.417,.011,probe?0x3d3c38:0xbdbbab,'soft',72)
  // The hem is laced over its drawstring to studs on the rim of the lid.
  b.fitting('Blanket lacing',[0,0,.15],.9,.9,()=>b.at([0,0,-.15],()=>b.detail(()=>{
    // Quilting tapes are sewn along two rows of the cloth and follow
    // every fold.
    for(const row of [3,16]){
      const d=.071+.355*(1-row/rows)
      b.loft([-.0026,.0026].map(e=>Array.from({length:around},(_,i)=>over(TAU*i/around,d-e,.0012))),probe?0x77756c:0xcfc8b6,'soft')
    }
    const count=36,lace:XYZ[]=[]
    for(let i=0;i<count;i++){
      const a=TAU*i/count,step=TAU/count,over2=(q:number):XYZ=>[.4175*Math.cos(q),.4175*Math.sin(q),.1602]
      lace.push(over(a,.4,.0014),over2(a+step*.25),[.4385*Math.cos(a+step/2),.4385*Math.sin(a+step/2),.1555],over2(a+step*.75))
      stud(b,[.4395*Math.cos(a+step/2),.4395*Math.sin(a+step/2),.1525],.0046,.0055,p.alum,'metal',8,.7)
    }
    lace.push(lace[0])
    for(let k=0;k<4;k++)b.cable(lace.slice(k*count,(k+1)*count+1),.0016,probe?0xb9b6a9:0xb4895a,'soft',count,4)
    // Cloth tags sewn on across the folds.
    const tags:[number,number,number,number,string][]=probe?[[-.235,-.185,.1,.032,'КРЫШКА ЛЮКА'],[.235,-.185,.1,.032,'НЕ НАЖИМАТЬ']]:[[0,-.27,.13,.036,'ЛЮК ЗАКРЫТ']]
    for(const [x,y,w,h,text] of tags){
      const lift=probe?.0035:.003
      sheet(b,14,4,(u,v)=>{
        const e=x+(u-.5)*w,f=y+(v-.5)*h
        return [e,f,drape(Math.atan2(f,e),Math.hypot(e,f))+lift]
      },0xffffff,'print',label(text,'#d9d3c0','#4a2219',230,Math.round(230*h/w)))
    }
  })))
  revolve(b,[[.104,.14],[.104,.216],[.1015,.2205],[.096,.2222]],p.alum,'machined',72)
  revolve(b,[[.096,.2222],[.084,.2222]],p.alum,'machined',72)
  b.hoop([0,0,.223],.096,.007,p.bolt,'metal',56)
  b.disc([0,0,.23],.082,.024,p.dark,'rubber',48)
  b.disc([0,0,.246],.052,.019,p.gray,'metal',36)
  for(let j=0;j<6;j++){
    const a=j*TAU/6
    b.disc([.098*Math.sin(a),.098*Math.cos(a),.227],.011,.018,p.alum,'metal',6)
  }
  if(probe){
    // The docking probe is folded away behind its fairing, with ten sheet
    // metal petals that steer the probe into the cone of the other craft.
    for(const [path,color] of [
      [[[.164,.198],[.1635,.226],[.161,.242]],0xb6b4a8],
      [[[.161,.242],[.128,.2745],[.1,.303],[.094,.312]],0xc2c1b8],
      [[[.094,.312],[.093,.352]],0xb0afa6],
      [[[.093,.352],[.088,.369],[.082,.381],[.073,.387]],0x9d9c96],
    ] as [[number,number][],number][])revolve(b,path,color,'machined',72)
    b.hoop([0,0,.243],.162,.0035,0x8d8c86,'metal',60)
    b.hoop([0,0,.311],.0955,.003,0x8d8c86,'metal',44)
    for(let j=0;j<10;j++)b.at([0,0,0],()=>{
      b.at([0,.199,.262],()=>{
        // A folded channel with a rolled lip, screwed on by its foot.
        for(const s of [-1,1])b.box([s*.0185,0,-.004],[.0024,.122,.034],0xbcbeb9,'metal',.001)
        b.box([0,0,.0128],[.0395,.124,.0032],0xc9cac5,'metal',.0014)
        b.rod([-.0195,.061,.008],[.0195,.061,.008],.0065,0xc9cac5,'metal',12)
        b.box([0,-.044,-.017],[.046,.041,.006],0xa3a49e,'metal',.002)
        b.box([0,.012,.0146],[.0125,.071,.0016],0xaeb0ab,'metal',.0007)
      },[-.32,0,0])
      b.rod([0,.176,.231],[0,.17,.186],.014,0x676354,'metal',12)
    },[0,0,j*TAU/10])
    b.fitting('Probe fasteners',[0,0,.25],.5,.5,()=>b.detail(()=>{
      for(let j=0;j<10;j++)b.at([0,0,-.25],()=>{
        b.at([0,.199,.262],()=>{
          for(const s of [-1,1]){
            head(b,s*.0165,-.056,-.0142,.0036)
            head(b,s*.0125,.048,.0144,.0024)
            head(b,s*.0125,-.031,.0144,.0024)
          }
        },[-.32,0,0])
        b.at([0,.1115,.2915],()=>{for(const s of [-1,1])head(b,s*.013,0,.0002,.0032)},[-.79,0,0])
      },[0,0,j*TAU/10])
    }))
    revolve(b,[[.0755,.386],[.0815,.392],[.0825,.405],[.0815,.422],[.0775,.4285]],0x272627,'rubber',56)
    revolve(b,[[.0775,.4285],[.071,.443],[.058,.456],[.04,.4645],[.0195,.468],[.0004,.469]],0x2c2a2d,'rubber',56)
    b.hoop([0,0,.4295],.0785,.0035,p.dark,'metal',48)
    for(let j=0;j<4;j++)b.at([0,0,.404],()=>{
      b.box([.081,0,0],[.012,.026,.022],0x8b8478,'metal',.003)
      b.rod([.082,-.016,0],[.082,.016,0],.0042,p.silver,'metal',8)
    },[0,0,j*TAU/4+.4])
    // Vent in the blanket, a rubber ring clamped through the cloth.
    b.at([0,0,0],()=>b.at([.349,0,drape(2.88,.349)],()=>{
      revolveSmall(b,[[.044,-.012],[.044,.01],[.0415,.0135],[.036,.0145],[.031,.0125],[.0295,.0035]],0x3a3936,'rubber')
      b.disc([0,0,.002],.03,.004,0x6b6961,'soft',24)
      for(let i=0;i<6;i++)b.at([0,0,0],()=>stud(b,[.0368,0,.0142],.003,.0016,p.silver,'metal',6),[0,0,i*TAU/6])
      stud(b,[0,0,.0035],.0105,.007,0x9a948a,'metal',6,.9)
    },[0,.46,0]),[0,0,2.88])
  }else{
    b.rod([0,0,.247],[.127,-.017,.294],.019,dull,'metal',16)
    b.rod([.127,-.017,.294],[.201,.002,.295],.023,p.black,'rubber',16)
    b.sphere([.201,.002,.295],[.023,.023,.023],p.black,'rubber')
    b.disc([0,0,.265],.042,.022,0x1d2024,'metal',32)
    b.disc([0,0,.2765],.03,.004,p.gray,'metal',28)
    b.disc([0,0,.28],.012,.006,p.silver,'metal',6)
  }
}
/** A docking port seen from the cabin. The bore is lined by the sleeve of
 * the passage beyond it. Gold ports have a brass-coloured land. */
export function russianPort(b:Build,r:Random,open:boolean,name:string,index=0,plug:boolean|(()=>void)=false,gold=false){
  const face=gold?0xcdb98b:land
  // Fairing, land with two cord seals, bevel, clamp shelf, lip and bore.
  revolve(b,[[.6385,-.015],[.6385,.128]],0xb9b8ae,'paint')
  revolve(b,[[.6385,.128],[.6375,.1385],[.633,.1448],[.626,.1465],[.612,.1412],[.596,.134],[.581,.1275],[.571,.1242],[.5672,.1222]],enamel,'paint')
  revolve(b,[[.5672,.1222],[.5556,.1222]],face,'machined')
  for(const c of [.552,.5385]){
    revolve(b,[[c+.0036,.1222],[c+.0027,.1243],[c,.1254],[c-.0027,.1243],[c-.0036,.1222]],cord,'rubber')
    if(c>.55)revolve(b,[[c-.0036,.1222],[.5421,.1222]],face,'machined')
  }
  revolve(b,[[.5349,.1222],[.5285,.1222]],face,'machined')
  revolve(b,[[.5285,.1222],[.5268,.1188],[.5212,.0835]],gold?0xc6a56a:warm,'machined')
  revolve(b,[[.5212,.0835],[.4936,.0805]],face,'machined')
  revolve(b,[[.4936,.0805],[.4928,.0845],[.4886,.0862],[.4828,.0846],[.4798,.0796]],0x2b2826,'rubber')
  revolve(b,[[.4798,.0796],[.4782,.0757],[.4782,-.001]],face,'machined')
  const quarter=(draw:(s:number)=>void)=>{for(const s of [-1,1])draw(s)}
  for(const a of [.52,2.62,3.67,5.76])mount(b,a,.606,.1385,dish,()=>paddles(b))
  mount(b,-2.18,.6065,.1388,dish,()=>drive(b))
  quarter(s=>mount(b,s>0?0:Math.PI,.606,.1385,dish,()=>b.at([0,0,0],()=>grip(b,.236,.043,.0125),[0,0,Math.PI/2])))
  b.box([0,.591,.152],[.325,.062,.036],p.dark,'metal',.006)
  b.decal([0,.591,.1722],.303,.05,label(name,'#e6e2cf','#282b24',268,46))
  b.box([0,-.588,.1445],[.104,.056,.03],dull,'metal',.004)
  b.decal([0,-.588,.1612],.084,.042,label(''+(401+index),'#efeeea','#202520',92,54))
  b.fitting('Hatch ring',[0,0,.12],1.3,1.3,()=>b.at([0,0,-.12],()=>b.detail(()=>{
    if(open)clamps(b,12,.507,.0822)
    // Drive windows of the docking hooks, between the larger parts.
    for(const [i,a] of [.27,.8,2.34,2.87,3.41,4.98].entries())mount(b,a,.6055,.1383,dish,()=>hook(b,i%2?1:-1))
    for(let i=0;i<28;i++){
      const a=TAU*(i+.5)/28
      mount(b,a,.6295,.146,[1,.1],()=>pin(b,0,0,0,.0038,i))
      if(i%2)mount(b,a,.5735,.1252,dish,()=>head(b,0,0,0,.0034))
    }
    for(let i=0;i<20;i++)mount(b,TAU*(i+.25)/20,.5605,.1222,flat,()=>pin(b,0,0,0,.0032,i))
    mount(b,1.13,.6055,.1383,dish,()=>sensor(b,[[-.004,.085,.0115],[.002,.121,.006],[.009,.16,.0052],[.021,.196,.005],[.038,.224,-.002]]))
    for(const [x,y] of [[-.153,.021],[.153,.021],[-.153,-.021],[.153,-.021]])head(b,x,.591+y,.1701,.0032)
    if(open)for(const [a,text] of [[-.62,'ВЫРАВНИВАНИЕ ДАВЛЕНИЯ'],[1.96,'НЕ ЗАГРОМОЖДАТЬ ПРОХОД']] as const){
      // Rolled to the bore and riveted, to be read by whoever enters.
      const d=.4776,z=.031
      wrapped(b,a,z,d,.137,.0245,0xbfc0ba,'metal')
      wrapped(b,a,z,d-.0006,.121,.0135,0xffffff,'print',label(text,'#c9cac4','#1b1e21',245,27))
      for(const s of [-1,1]){
        const q=a+s*.0645/d
        b.face([(d-.0004)*Math.cos(q),(d-.0004)*Math.sin(q),z],new Vector3(-Math.cos(q),-Math.sin(q),0),Z,()=>head(b,0,0,0,.0021))
      }
    }
  })))
  if(!open)russianPlug(b,r,plug)
}

export function russianPlug(b:Build,r:Random,plug:boolean|(()=>void)=false){
  revolve(b,[[.4945,.0862],[.4945,.0925],[.49,.0932],[.47,.0932]],0xc0c3bf,'machined')
  b.disc([0,0,.05],.49,.085,0xc0c3bf,'paint',96)
  b.hoop([0,0,.118],.459,.036,light,'paint',96)
  b.hoop([0,0,.139],.451,.018,0xbec2c2,'metal',96)
  if(typeof plug==='function')plug()
  else blanket(b,r,plug)
}

// One sixth of a sphere from the circular flange to the four edges of a
// cube map face. Edge vertices coincide exactly with neighbouring panels.
export function sphericalFace(b:Build,r:Random,R:number,id:number,axis:Vector3){
  b.shell??={center:b.point([0,0,0]).toArray(),radius:R}
  const cols=64
  const start=Math.asin(.627/R)
  const ring=(v:number,depth=0,count=cols):XYZ[]=>Array.from({length:count},(_,i)=>{
    const a=i*TAU/count,c=Math.cos(a),s=Math.sin(a)
    const extent=Math.atan(1/Math.max(Math.abs(c),Math.abs(s)))
    const theta=start+(extent-start)*v
    const d=Math.sin(theta)*(R-depth)
    return [d*c,d*s,-Math.cos(theta)*(R-depth)]
  })
  // Separate finishes also keep the six light-map islands independent
  // when the exporter welds otherwise coincident edge vertices.
  const paint=[0xd1d1cd,0xcaccca,0xc2c6ca,0xd7d6d1,0xd2d1cd,0xcbccca][id]
  // The shell is curved in both directions. Flat, independently lit
  // quads let one triangle of a twisted quad pass the planar light-map
  // test while the other sampled the vertex field. Use one periodic
  // surface per finish and the inward radius as the exact shading normal.
  const skin=(first:number,last:number,metal:boolean)=>{
    const n=cols*2,positions:number[]=[],indices:number[]=[]
    for(let j=last;j>=first;j--){
      const row=positions.length/3
      for(const point of ring(j/18,0,n))positions.push(...point)
      if(j===first)break
      for(let i=0;i<n;i++){
        const a=row+i,c=row+(i+1)%n
        indices.push(a,c,c+n,a,c+n,a+n)
      }
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(positions,3))
    g.setAttribute('normal',new Float32BufferAttribute(positions.map(v=>-v/R),3))
    g.setIndex(indices)
    b.piece(g,new Matrix4(),metal?0x737b7f:paint,metal?'metal':'paint')
  }
  skin(0,2,true)
  skin(2,18,false)
  for(const v of [1/9,5/9,1]){
    const outer=ring(v)
    for(let j=0;j<cols;j+=8)b.disc(outer[j+1],.011,.018,0x707375,'metal',6)
  }
  for(let j=0;j<cols;j+=8){
    const wire:XYZ[]=[]
    for(let k=0;k<6;k++)wire.push(ring(k/5,.006)[j])
    b.cable(wire,.003,0x737575,'rubber',6,4)
    const at=ring(.5,.008)[j+3]
    if(j%16===0){
      const n=new Vector3(...at).normalize().negate()
      b.face(at,n,Y,()=>{
        b.disc([0,0,.008],.059,.029,0x8b9490,'metal',16)
        b.disc([0,0,.029],.049,.023,0xb8bcb9,'paint',16)
        b.decal([0,0,.043],.04,.016,label(r.pick(['311','32','41','СБ']),'#fff9e3','#24201b',62,25))
      })
    }
  }
  // Each seam belongs to one panel. The two axial panels cover eight
  // edges and the two lateral panels finish the four top/bottom edges.
  const edge=ring(1,.012)
  for(const side of [0,1,2,3]){
    if(!axis.z&&!(axis.x&&side%2))continue
    const start=(side*2+7)*cols/8
    const run=Array.from({length:cols/4+1},(_,i)=>edge[(start+i)%cols])
    b.cable(run,.009,p.gray,'metal',20,6)
  }
  return ring(0,0,cols*2)
}

function corner(b:Build,r:Random,origin:XYZ,normal:Vector3,number:number){
  const low=normal.y>0
  b.face(origin,normal,Z,()=>{
    b.box([0,0,.025],[.465,.413,.069],0x353e41,'metal',.027)
    b.box([0,0,.065],[.433,.38,.038],low?emerald:0xd3cfc1,'paint',.014)
    b.fitting('Corner panel',[0,0,.084],.433,.38,()=>b.detail(()=>{
      for(const x of [-1,1])for(const y of [-1,1])latch(b,x*.187,y*(low?.14:.146),0)
      plaque(b,.118,low?.045:.02,0,String(110+number))
      if(low){
        keeper(b,-.13,.04,0);hooks(b,.115,-.02,0,.06,.045,0x46574c)
        engrave(b,[0,-.166,.0004],'КРЫШКУ ОТКРЫВАТЬ ЗА КОЛЬЦО',emerald,.0105)
        pull(b,-.09,-.115,0)
      }
    }))
    if(low){
      for(const y of [-.092,.092]){
        b.box([0,y,.092],[.07,.068,.019],0x30353a,'metal',.005)
        b.disc([0,y,.104],.021,.014,p.alum,'metal',20)
        b.rod([-.016,y,.118],[.016,y,.118],.007,p.dark,'metal',12)
      }
      b.box([0,.173,.123],[.32,.072,.075],light,'paint',.013)
      b.box([0,.176,.165],[.288,.064,.024],0xf1f5ff,'lamp',.009)
      b.diffuser([0,.176,.179],.28,.061,.416,[.898,.975,1])
    }else{
      for(const s of [-1,1]){
        b.box([s*.105,.065,.088],[.127,.114,.022],dull,'metal')
        b.disc([s*.105,.065,.107],.037,.024,0x252831,'rubber',10)
        b.disc([s*.105,.065,.121],.029,.015,0x737979,'metal',12)
        loom(b,r,[[s*.105,.065,.125],[s*.118,.046,.175],[s*.149,-.128,.18],[s*.246,-.142,.133],[s*.321,-.163,.067]],.024,3,light,false)
      }
      b.box([0,-.114,.105],[.186,.071,.031],p.gray,'metal',.007)
      b.box([0,-.114,.125],[.14,.048,.012],0xf7efe4,'lamp',.006)
      b.diffuser([0,-.114,.133],.133,.046,.316,[1,.943,.818])
    }
  })
}
export function prichal(b:Build,room:Room,r:Random){
  const R=1.284
  const span=room.length/2
  const names=['НАУКА','СОЮЗ МС-29','ПРИЧАЛ   I','ПРИЧАЛ   III','ПРИЧАЛ   II','ПРИЧАЛ   IV']
  for(const [id,axis] of [Z,Z.clone().negate(),X,X.clone().negate(),Y,Y.clone().negate()].entries()){
    b.face([0,0,0],axis,Math.abs(axis.y)>.99?Z:Y,()=>{
      sphericalFace(b,r,R,id,axis)
      b.at([0,0,-span],()=>russianPort(b,r,id===0,names[id],id,id===2,id===0||id===1))
    })
  }
  // Ventilation and instrumentation plugged in alongside the open
  // transfer hatch. Sleeves stay clear of the crew translation path.
  duct(b,[[.31,.199,-1.296],[.347,.287,-.916],[.591,.485,-.632],[.662,.66,-.333],[.502,.891,-.124],[.315,1.039,.06]],.072)
  duct(b,[[.316,1.024,.061],[.337,.939,.271],[.426,.856,.462],[.444,.556,.782],[.597,.38,.841]],.065,0xc8c9ca)
  b.sphere([.309,1.036,.069],[.115,.087,.132],p.dark,'metal')
  for(const s of [-1,1]){
    loom(b,r,[[s*.456,.36,-1.047],[s*.583,.365,-.932],[s*.704,.541,-.627],[s*.847,.534,-.211],[s*.938,.546,.049],[s*.809,.629,.296],[s*.673,.581,.672],[s*.579,.337,.957]],.035,4,p.padded)
    loom(b,r,[[s*.405,.526,-1.03],[s*.528,.657,-.836],[s*.641,.686,-.467],[s*.772,.673,-.254],[s*.752,.647,.018],[s*.859,.593,.166]],.027,2,p.gray)
    b.cable([[s*.48,-.384,-1.051],[s*.655,-.495,-.73],[s*.783,-.632,-.35],[s*.738,-.743,.328],[s*.645,-.546,.716],[s*.368,-.453,1.09]],.012,0xb3ae9a,'soft',30)
    b.rod([s*.635,-.608,.736],[s*.599,-.676,.302],.017,0x413e36)
    b.rod([s*.635,-.608,.737],[s*.716,-.699,.74],.015,dull)
    b.rod([s*.599,-.676,.302],[s*.679,-.858,.327],.015,dull)
  }
  let index=0
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
    const normal=new Vector3(-x,-y,-z).normalize()
    corner(b,r,normal.clone().multiplyScalar(-1.249).toArray(),normal,index++)
  }
}
