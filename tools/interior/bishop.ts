import {nameplate} from './fittings/nameplate'
import type {Room} from '../../src/station/layout'
import {Build,outline,Random,TAU,V,Y,Z,palette as p,type XYZ} from './mesh'
import {label} from './atlas'
import {controls} from './fittings/controls'
import {bolts,handle} from './equipment'
import {loom,terminal} from './harness'

const shell=0x929298,seal=0x463b40,alum=0xa9aaad
const radial=(a:number,r:number,z:number):XYZ=>[Math.cos(a)*r,Math.sin(a)*r,z]
const ring=(r:number,z:number)=>outline(r,r,z,1,96)
function fasteners(b:Build,r:number,z:number,count:number,size=.008){
  for(let i=0;i<count;i++){
    const a=(i+.5)*TAU/count
    b.disc(radial(a,r,z),size,.008,p.bolt,'metal',8)
    b.disc(radial(a,r,z-.005),size*.51,.002,p.dark,'metal',6)
  }
}

// Central fixture and the surrounding access plate on the domed end.
function plate(b:Build,z:number){
  b.disc([0,0,z],.331,.018,0x7f7e7b,'metal',64)
  b.hoop([0,0,z-.008],.316,.006,p.silver,'metal',64)
  b.disc([0,0,z-.014],.262,.014,0x5d5a58,'metal',48)
  b.disc([0,0,z-.023],.178,.019,0xbdb9a4,'metal',32)
  for(let i=0;i<8;i++){
    const a=i*TAU/8+TAU/16
    b.at(radial(a,.217,z-.03),()=>{
      b.box([0,0,0],[.174,.046,.014],0xb3ae9a,'metal',.006)
      for(const x of [.068,.031,-.065])b.disc([x,0,-.009],.009,.007,p.bolt,'metal',8)
    },[0,0,a])
    const theta=a+TAU/16
    b.face(radial(theta,.235,z-.026),Z.clone().negate(),V(radial(theta,1,0)),()=>{
      nameplate(b,[0,0,0],.082,.023,.006,label('PL '+(i+1),'#e6e2d9','#2c2729',82,23))
    })
  }
  for(const x of [-.066,.066])for(const y of [-.065,.065]){
    b.disc([x,y,z-.038],.027,.029,p.silver,'metal',10)
    b.disc([x,y,z-.055],.014,.008,p.dark,'rubber',8)
    for(let j=0;j<4;j++)b.disc([x+.026*Math.cos(j*TAU/4),y+.026*Math.sin(j*TAU/4),z-.049],.005,.012,p.bolt,'metal',6)
  }
  b.box([0,0,z-.048],[.048,.05,.034],p.bolt,'metal')
  b.disc([0,0,z-.066],.012,.013,p.black)
  b.at([0,-.126,z-.042],()=>nameplate(b,[0,0,0],.122,.033,.011,label('NANORACKS','#ddd9ca','#3e3e3d',144,34)),[0,Math.PI,0])
}
function payloadShelf(b:Build,r:Random,index:number){
  b.box([0,0,.024],[.397,.729,.078],0x484849,'metal',.011)
  b.box([0,0,.068],[.381,.702,.054],p.silver,'metal',.009)
  for(const s of [-1,1]){
    b.box([s*.18,0,.088],[.018,.677,.05],p.gray,'metal')
    for(let j=-5;j<=5;j++)b.disc([s*.18,.062*j,.117],.006,.006,p.dark,'metal',6)
  }
  b.box([0,-.004,.131],[.332,.603,.107],0x909294,'metal',.008)
  if(!index){
    // The low power/data connector block, two blue guards and a gold
    // dust cover are visible just inside the lower edge of the hatch.
    b.box([0,-.066,.19],[.258,.206,.027],0x222831,'rubber')
    for(let j=-1;j<=1;j++){
      const color=j===0?0xba7626:0x155980
      b.box([j*.084,-.062,.239],[.074,.175,.101],color,'metal',.005)
      b.box([j*.084,-.062,.29],[.051,.146,.005],j===0?0xd29036:0x081a2d,'rubber')
      for(const s of [-1,1])b.disc([j*.084,-.061+s*.065,.295],.005,.007,p.gray,'metal',8)
    }
    for(const x of [-.11,.11])terminal(b,[x,.251,.187],.019)
  }else{
    const y=r.range(-.114,.105)
    controls(b,[0,y,.187],.288,.229,index*2)
    for(const s of [-1,1]){
      terminal(b,[s*.089,-.238,.186],.024)
      terminal(b,[s*.081,.23,.186],.022)
    }
    b.cable([[.089,-.238,.239],[.134,-.131,.256],[.133,.155,.251],[.081,.23,.237]],.006,p.rubber)
  }
  b.at([0,0,.188],()=>bolts(b,.151,.282,.001))
}

export function bishop(b:Build,room:Room,r:Random){
  const end=room.length*.5,start=-end
  // The far end of the common berthing mechanism is also the open end
  // of Bishop. There is no independent outer EVA door on the payload bell.
  const throat=(x:number,z:number)=>outline(x,x,z,.31,96)
  const steps=[
    [.655,start-.004,p.alum],[.655,start+.033,p.silver],[.673,start+.039,seal],
    [.68,start+.041,0xb94f34],[.692,start+.042,0xbd5740],[.703,start+.035,0x302c2c],
    [.719,start+.032,alum],[.742,start+.032,p.gray],
  ]
  for(let j=1;j<steps.length;j++){
    const [d,z,c]=steps[j],[before,z0]=steps[j-1]
    b.strip(throat(before,z0),throat(d,z),c,'metal')
  }
  b.strip(throat(.742,start+.032),ring(.931,start+.191),0x5e5b59,'metal')
  const profile=[
    [.931,start+.191,p.bolt],[.94,start+.226,p.silver],[.941,.104,shell],[.941,.228,shell],
    [.933,.266,p.alum],[.916,.282,p.silver],[.909,.282,p.dark],[.904,.283,p.alum],
    [.881,.315,alum],[.841,.391,shell],[.796,.462,shell],[.739,.536,shell],
    [.655,.592,shell],[.591,.616,shell],[.587,.613,0x6a6661],[.543,.625,alum],
    [.535,.636,0x5d5656],[.529,.641,shell],[.319,end-.025,shell],[.308,end-.013,shell],
  ]
  // Share normals along the cylindrical wall and spun dome, leaving
  // sharp edges only at the actual fastener rings.
  for(const [from,to] of [[0,4],[4,6],[6,8],[8,13],[13,15],[15,17],[17,19]]){
    b.loft(profile.slice(from,to+1).map(([r,z])=>ring(r,z)),j=>profile[from+j+1][2],'metal')
  }
  fasteners(b,.919,.267,64)
  fasteners(b,.565,.614,56,.0081)
  plate(b,end-.038)
  for(let j=0;j<4;j++){
    // Padded grab rails surround all four sides of the entrance.
    b.at([0,0,0],()=>{
      b.box([.697,0,start+.08],[.068,.546,.179],0x4f5152,'metal',.013)
      for(let i=-3;i<=3;i++)b.box([.685,i*.074,start+.092],[.048,.014,.202],p.alum,'metal')
      b.rod([.659,-.263,start+.173],[.659,.263,start+.173],.03,p.padded,'soft')
      b.box([.652,0,start+.181],[.057,.533,.081],p.white,'soft',.026)
      for(const s of [-1,1])b.box([.677,s*.261,start+.14],[.079,.031,.132],p.gray,'metal',.006)
    },[0,0,TAU*j/4])
  }
  for(const [i,a] of [-.5*Math.PI,-2.374,-2.759,2.317,.877].entries()){
    const inward=Z.clone().set(-Math.cos(a),-Math.sin(a),0)
    b.face(radial(a,.912,-.075),inward,Z,()=>payloadShelf(b,r,i))
  }
  for(const a of [-.267,.311,1.302,1.703,Math.PI-.093]){
    const normal=Z.clone().set(-Math.cos(a),-Math.sin(a),0)
    b.face(radial(a,.933,-.081),normal,Z,()=>{
      b.box([0,0,.015],[.031,.707,.027],p.bolt,'metal')
      for(let j=-6;j<=6;j++)b.disc([0,.05*j,.03],.006,.007,p.dark,'metal',7)
      if(a<.4)handle(b,0,0,.031,.419,p.gray,true,.01)
    })
  }
  const run:XYZ[]=Array.from({length:16},(_,i)=>radial(2.081+i*.111,.874,.187+.016*Math.sin(i*.827)))
  loom(b,r,run,.051,3,0xcfcfc5)
  for(let i=0;i<16;i+=3){
    const a=2.081+i*.111
    b.rod(radial(a,.942,.188),radial(a,.871,.187),.024,p.silver)
  }
  for(const side of [-1,1]){
    const x=side*.587
    b.cable([[x,.439,-.093],[side*.591,.537,.127],[side*.412,.678,.172],
        [side*.173,.855,.153],[side*.123,.882,-.184]],.008,p.black,'rubber',33)
  }
  b.cable([[.518,.501,-.053],[.676,.376,.129],[.717,-.039,.202],[.639,-.537,.135],
    [.423,-.729,.039],[.054,-.838,.144]],.006,p.padded,'rubber',41)
  for(let i=0;i<3;i++)b.hoop([.271+i*.019,.639-i*.013,.286],.146-i*.008,.009,p.padded,'rubber',29)
  b.face([.934,.02,-.071],Z.clone().set(-1,0,0),Y,()=>{
    nameplate(b,[0,0,.008],.126,.05,.018,label('AFT','#d9d4c9','#201d1c',128,46))
  })
  b.light([.117,.343,-.391],.695,[.972,.957,.973])
  b.light([-.393,-.337,.054],.277,[.93,.951,1])
}
