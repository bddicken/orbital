import {Vector3} from 'three'
import {Build,TAU,type Batch,type Finish,type XYZ} from '../interior/mesh'
import {domeFrame,sideFrame,round,hex,bevel,pane,disc,surround,around} from '../cupola-geometry'
import {cos30,domeGlass as optics,domeStep,nadirPin,sidePin,shutterIndices} from '../../src/station/cupola'
import {label} from './graphics'

const white=0xe9e5da,foil=0xdad8d4,alum=0xbfc2c1,black=0x242629
const lining=0x222634,silver=0xdadbd8,steel=0x74746c,bronze=0x977453
const sides=[-1,1]
function spot(b:Build,x:number,y:number,z:number,r:number,color:number){
  const k=.59*r
  const outline:XYZ[]=[[x+k,y+r,z],[x-k,y+r,z],[x-r,y+k,z],[x-r,y-k,z],[x-k,y-r,z],[x+k,y-r,z],[x+r,y-k,z],[x+r,y+k,z]]
  const batch=b.batch('metal')
  for(const [i,j,k,l] of [[0,1,2,3],[0,3,4,5],[0,5,6,7]]){
    batch.quad(b.point(outline[i]),b.point(outline[j]),b.point(outline[k]),b.point(outline[l]),color)
  }
}
function buildCover(b:Build,top:boolean){
  // A shallow tray with a dark inner bumper, a turned lip of foil,
  // white thermal covering, metal rim and fasteners through the skin.
  // Shapes in ISS067-E-359812 and ISS068-E-036094.
  const base=top?.696:.805
  const thickness=top?.207:.188
  const edge=base+thickness
  const shape=(z:number,inset=0)=>{
    if(top)return round(.454-inset,z,72)
    return bevel(.408-inset*1.28,.253-inset*.76,-.363+inset,.233-inset,z,.094-inset,12)
  }
  const interior=base+.017
  disc(b,shape(interior,.006),lining,'paint',true)
  b.strip(shape(interior,.008),shape(base,.008),steel,'metal')
  b.strip(shape(base,.008),shape(base),alum,'metal')
  const split=top?.034:.11
  b.strip(shape(base),shape(base+split),white,'soft')
  b.strip(shape(base+split),shape(edge-.019),top?0xc6b598:bronze,'metal')
  b.strip(shape(edge-.024,-.001),shape(edge-.002,-.001),top?0x927753:0x80634d,'metal')
  b.strip(shape(edge-.003,-.001),shape(edge),steel,'metal')
  b.strip(shape(edge-.002),shape(edge+.002,.014),white,'soft')
  disc(b,shape(edge+.002,.014),white,'soft')
  around(shape(interior-.0009,.024),.045,(x,y,z)=>spot(b,x,y,z,.0046,silver))
  for(const flip of sides){
    for(let i=1;i<=(top?10:7);i++)spot(b,flip*i*.039,top?0:-.079,interior-.001,.0048,white)
    for(let i=1;i<=(top?10:6);i++)spot(b,0,(top?0:-.079)+flip*i*.04,interior-.001,.0048,white)
  }
  spot(b,0,top?0:-.079,interior-.001,.0048,white)
  around(shape(base,.0004),.036,(x,y,z,a,j)=>{
    b.at([x,y,z],()=>{
      b.quad([-.003,-.002,thickness-.017],[.003,-.002,thickness-.017],[.003,-.002,thickness-.011],[-.003,-.002,thickness-.011],alum,'metal')
      if(j%3===2)b.box([0,-.0005,split*.5],[.002,.0016,split],0xbbb4a7)
    },[0,0,a])
  })
  // Three roller catches sit level with the open lip.
  const rollers:XYZ[]=top?[[0,-.452,0],[-.447,.067,-1.72],[0,.452,Math.PI]]:
    [[0,.232,Math.PI],[-.353,-.157,-1.31],[.353,-.157,1.31]]
  for(const [x,y,angle] of rollers)b.at([x,y,base],()=>{
    b.box([0,0,.043],[.039,.012,.083],steel,'metal')
    b.disc([0,-.018,.044],.015,.049,0x716f6b,'metal',10)
    b.disc([0,-.018,.02],.011,.014,black,'metal',8)
    b.disc([0,-.018,.011],.007,.006,silver,'metal',6)
  },[0,0,angle])
  if(!top){
    b.at([.344,-.111,base+.143],()=>{
      b.decal([0,0,.002],.166,.018,label('SHUTTER  CUP01','#beb4a1'))
    },[Math.PI/2,1.32,0])
  }
  // Double-pinned link between the hand drive and the shutter.
  if(top){
    const [x,y,z]=nadirPin.toArray()
    b.rod([.687,.054,.69],[.455,.054,.792],.012,bronze,'metal',8)
    b.rod([.666,.054,.694],[.538,.054,.717],.011,alum,'metal',8)
    b.box([.466,y,.769],[.061,.043,.083],0xb29a77,'metal')
    b.rod([x,y-.033,z],[x,y+.033,z],.027,alum,'metal',14)
    b.rod([.484,y-.043,.764],[.484,y+.039,.764],.024,steel,'metal',12)
    for(const s of sides)b.rod([.484,y+.038*s,.764],[.484,y+.044*s,.764],.011,silver,'metal',8)
  }else{
    const t=-.5*sidePin.x+cos30*sidePin.z,d=cos30*sidePin.x+.5*sidePin.z
    for(const s of sides)b.box([s*.017,(t-.346)*.5,d-.017],[.009,-.346-t,.028],alum,'metal')
    b.box([0,-.365,d-.048],[.056,.059,.093],0xc2b79f,'metal')
    b.rod([-.048,t,d],[.048,t,d],.021,steel,'metal',12)
    b.rod([-.036,-.371,d-.022],[.036,-.371,d-.022],.02,bronze,'metal',10)
  }
}
function shutter(top:boolean){
  const b=new Build()
  if(top)buildCover(b,true)
  else sideFrame(b,()=>buildCover(b,false))
  return b
}
function digit(index:number){
  const b=new Build()
  const number=label(String(index+1),'#e2e1d7','#353535')
  if(index===6)b.decal([0,0,.9065],.074,.134,number)
  else sideFrame(b,()=>b.decal([0,-.061,.997],.066,.118,number))
  return b
}

function windowBlanket(b:Build,index:number){
  const d=optics.sideExterior
  sideFrame(b,()=>{
    disc(b,pane(d),0x2a3d56,'glazing')
    b.strip(pane(d+.014,.002),pane(d),black,'rubber')
    b.strip(pane(d+.023,.022),pane(d+.014,.002),0x655f54,'metal')
    b.strip(pane(d+.028,.024),pane(d+.023,.022),white,'soft')
    b.strip(pane(d+.03,.063),pane(d+.028,.024),white,'soft')
    const lower=(.045-.785*.5)/cos30,upper=(.645-.785*.5)/cos30
    surround(b,pane(d+.03,.063),.785,lower,upper,white,'soft')
    // Folded tabs, darts and lap joints on the thermal cover.
    for(const y of [lower+.011,upper-.014]){
      const l=(cos30*.785-.5*y)/Math.sqrt(3)
      b.box([0,y,.786],[l*2.006,.016,.004],foil,'soft')
    }
    for(const s of sides){
      for(const y of [-.254,-.108,.049,.191]){
        const x=(.266-.305*(y+.031))*s
        b.at([x+.101*s,y,.789],()=>{
          b.box([0,0,0],[.048,.079,.004],white,'soft')
          b.box([-.005*s,0,.004],[.047,.024,.008],foil,'soft')
        },[0,0,s*.292])
      }
      b.at([s*.351,-.053,.786],()=>{
        b.box([0,0,0],[.012,.701,.004],0xd0cfc7,'soft')
      },[0,0,s*.281])
    }
    b.decal([0,.237,.789],.118,.028,label('CUP02-0'+(index+1),'#d1d0c7'))
    for(const x of [-.194,-.092,0,.092,.194]){
      b.box([x,-.309,.787],[.059,.106,.007],white,'soft')
      b.box([x,-.303,.793],[.022,.044,.012],foil,'soft')
    }
    for(const s of sides){
      b.disc([s*.13,.253,.793],.014,.022,steel,'metal',10)
      b.disc([s*.13,.253,.804],.008,.005,black,'metal',10)
    }
  })
  for(const y of [-.072,.072]){
    b.box([1.073,y,-.012],[.176,.034,.043],alum,'metal')
    b.rod([1.013,y,.015],[1.142,y,-.013],.013,steel,'metal',6)
    b.rod([1.1495,y-.03,-.01],[1.1495,y+.03,-.01],.022,alum,'metal',10)
  }
  b.box([1.023,0,.001],[.039,.18,.072],steel,'metal')
  // The existing IGOAL rails and sockets pass through the top blanket.
  b.box([.515,0,.646],[.075,.134,.006],foil,'soft')
  b.at([.453,0,.648],()=>{
    b.box([0,0,0],[.068,.051,.006],white,'soft')
  })
}

function grapple(b:Build){
  b.face([1.198,0,-.208],new Vector3(1,0,0),new Vector3(0,0,1),()=>{
    b.disc([0,0,.016],.181,.046,steel,'metal',36)
    b.disc([0,0,.042],.241,.014,0x575552,'metal',64)
    b.disc([0,0,.052],.108,.008,0x484746,'metal',36)
    for(let i=0;i<3;i++){
      b.at([0,0,0],()=>{
        b.box([.181,0,.062],[.051,.03,.028],alum,'metal')
        b.rod([.038,0,.048],[.114,0,.117],.029,0xb3a57e,'metal',12)
        b.disc([.101,0,.09],.039,.062,steel,'metal',12)
        b.disc([.101,0,.126],.034,.012,alum,'metal',12)
      },[0,0,i*TAU/3+Math.PI/2])
    }
    b.disc([0,0,.141],.016,.187,0x252626,'metal',12)
    b.disc([0,0,.239],.027,.021,alum,'metal',12)
    for(let j=0;j<8;j++){
      const x=.129*Math.cos(j*TAU/8+.19),y=.129*Math.sin(j*TAU/8+.19)
      b.disc([x,y,.051],.009,.008,alum,'metal',6)
    }
    b.box([0,.245,.053],[.319,.032,.008],black)
    b.box([0,.245,.058],[.262,.003,.004],white)
    b.disc([0,.245,.062],.028,.006,black)
    b.box([0,.245,.067],[.003,.062,.001],white)
  })
}
// From outside the stack the far rails and monitors are still visible
// through the glass. Keep a low-polygon version with the hull so orbit
// mode doesn't download the station's entire interior.
export class Observatory extends Build {
  readonly interior=new Map<Batch,number>()
  readonly pixels=new Map<Batch,Set<number>>()
  screen(at:XYZ,size:XYZ,color:number,finish:Finish='paint'){
    const batch=this.batch(finish),first=batch.positions.length/3
    this.box(at,size,color,finish)
    const pixels=this.pixels.get(batch)??new Set<number>()
    for(let i=first;i<batch.positions.length/3;i++)pixels.add(i)
    this.pixels.set(batch,pixels)
  }
}
function cabin(b:Observatory){
  domeFrame(b,false)
  b.strip(round(.713,-.631),round(.713,-1.087),0x696b6a,'metal')
  b.strip(round(.713,-1.087),round(.612,-1.126),alum,'metal')
  b.strip(round(.612,-1.126),round(.561,-1.134),0x383941,'rubber')
  b.strip(round(.561,-1.134),round(.672,-1.369),0x9d9c8e,'metal')
  b.strip(round(.672,-1.369),round(1.192,-1.405),0x939185)
  b.strip(round(1.192,-1.405),round(1.192,-4.035),0x444750)
  disc(b,round(1.192,-4.035),0x83837b)
  // The paired amber footplates, flywheels and bar on the Advanced
  // Resistive Exercise Device are directly opposite the Cupola hatch.
  b.at([0,0,-4.03],()=>{
    b.box([0,0,.072],[1.691,1.6,.146],0xacb1af)
    for(const s of sides){
      const x=.259*s
      b.box([x,-.116,.175],[.498,1.209,.16],0x0b507b,'metal')
      b.box([x,-.207,.292],[.479,.917,.028],0xb68b42,'metal')
      b.box([x,.526,.219],[.481,.449,.163],0x174b72,'metal')
      b.rod([.492*s,.558,.401],[.492*s,-.314,.534],.048,0x164974,'metal',10)
      b.box([.497*s,-.315,.66],[.069,.084,.38],0x254575,'metal')
      b.rod([s*.345,.552,.39],[s*.522,.552,.39],.156,0x346582,'metal',16)
      for(let j=0;j<3;j++){
        b.box([.71*s,j*.448-.453,.15],[.334,.394,.17],j===1?0xc2c0ac:0xc7c9c6,'soft')
        b.box([.71*s,j*.448-.453,.236],[.086,.394,.026],0x827d67)
      }
    }
    b.rod([-.531,-.321,.845],[.531,-.321,.845],.027,0x373a3e,'rubber',10)
  },[0,0,-Math.PI/2])
  for(let j=0;j<12;j++)b.at([0,0,0],()=>{
    b.rod([1.11,0,-3.921],[1.11,0,-1.456],.032,steel,'metal',6)
    for(let t=0;t<4;t++){
      b.box([1.133,.289,-1.718-.559*t],[.151,.48,.523],0x95989c)
      b.box([1.037,.28,-1.627-.559*t],[.041,.325,.182],0x393f41)
      b.box([1.037,.28,-1.879-.559*t],[.041,.325,.076],j%2?alum:steel)
    }
  },[0,0,j*TAU/12])
  for(let i=0;i<6;i++)b.at([0,0,0],()=>{
    b.rod([.69,-.359,-.124],[.69,.359,-.124],.015,0x2e78ab,'metal',10)
    for(const s of sides)b.rod([.69,.331*s,-.124],[.78,.36*s,-.124],.017,steel,'metal',8)
    b.box([.813,0,-.361],[.083,.557,.328],0x30323a)
    for(const x of [-.164,.019,.179]){
      b.box([.766,x,-.335],[.021,.109,.187],i%2?0x505964:0xbebcb3)
      for(let j=0;j<4;j++)b.box([.748,x,-.416+j*.047],[.031,.073,.013],0x282b35,'metal')
    }
    for(let j=0;j<8;j++){
      const a=j*TAU/48
      const x=Math.cos(a),y=Math.sin(a)
      b.box([x*.712,y*.712,-.8],[.068,.049,.276],0x393b3e,'metal')
    }
    b.at([0,0,0],()=>{
      b.rod([.715,0,-.061],[.439,0,.438],.029,0x525252)
      b.rod([.653,0,-.004],[.468,0,.353],.015,0x256897,'metal')
    },[0,0,domeStep*.5])
  },[0,0,i*domeStep])
  for(const s of sides)b.at([s*.187,-.591,-.247],()=>{
    b.box([0,0,0],[.344,.227,.028],0x171921)
    b.screen([0,0,.016],[.319,.198,.004],0x2a465c,'metal')
    for(let j=0;j<5;j++)b.screen([-.093,.072-.024*j,.02],[.116,.006,.002],0x487e93)
  },[-1.02,-.18*s,0])
  for(const batch of b.batches.values())b.interior.set(batch,batch.positions.length/3)
}
function shell(){
  const b=new Observatory()
  cabin(b)
  const radius=optics.radius,top=optics.exterior
  disc(b,round(radius,top),0x2b3b51,'glazing')
  b.strip(round(radius+.002,top+.013),round(radius,top),black,'rubber')
  b.strip(round(.384,top+.01),round(radius+.002,top+.013),0x554b42,'metal')
  b.strip(round(.397,.648),round(.384,.645),foil,'soft')
  b.strip(hex((.785-.645*.5)/cos30,.645),round(.397,.648),white,'soft')
  b.strip(round(1.036,.045),hex((.785-.045*.5)/cos30,.045),foil,'soft')
  b.strip(round(1.045,.032),round(1.036,.045),alum,'metal')
  b.strip(round(1.045,-.045),round(1.045,.032),white,'soft')
  for(let i=0;i<6;i++){
    b.at([0,0,0],()=>windowBlanket(b,i),[0,0,i*domeStep])
  }
  // The MMOD shield and the CBM collar meet under the thick upper rim.
  b.strip(round(1.197,-.045),round(1.045,-.045),alum,'metal')
  b.strip(round(1.197,-.427),round(1.197,-.045),alum,'metal')
  b.strip(round(.979,-.427),round(1.197,-.427),0x9f9c94,'metal')
  for(const z of [-.052,-.424]){
    b.strip(round(1.199,z-.004),round(1.199,z+.004),steel,'metal')
  }
  for(let j=0;j<12;j++){
    b.at([0,0,0],()=>{
      b.box([1.197,0,-.234],[.003,.005,.378],steel,'metal')
      for(const s of sides)for(let k=0;k<8;k++){
        const z=-.074-k*.047
        b.rod([1.195,.013*s,z],[1.202,.013*s,z],.005,silver,'metal',5)
      }
      for(const s of sides)b.at([0,0,0],()=>{
        b.box([1.171,0,-.043],[.028,.112,.005],0x8d8982,'metal')
        b.disc([1.167,0,-.037],.006,.01,black,'metal',6)
      },[0,0,.102*s])
      for(let k=0;k<12;k++)b.at([0,0,0],()=>{
        for(const z of [-.062,-.406]){
          // Rivets on the cylindrical skins, in the tangent plane.
          b.at([1.199,0,z],()=>spot(b,0,0,0,.0049,steel),[0,Math.PI/2,0])
        }
      },[0,0,(k+.5)*TAU/144])
    },[0,0,(j+.5)*TAU/12])
  }
  for(const a of [-Math.PI/2,Math.PI/6])b.at([0,0,0],()=>grapple(b),[0,0,a])
  return b
}

export function cupolaExterior(){
  const map=new Map<string,Build>()
  map.set('Observatory',shell())
  map.set('Nadir lid',shutter(true))
  map.set('Trapezoidal lid',shutter(false))
  for(const index of shutterIndices)map.set('Lid '+(index+1),digit(index))
  return map
}
