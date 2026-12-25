import {Matrix4} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {keyPitch} from '../../src/station/ssla'
import {tile} from './atlas'
import {Build,Y,Z,type XYZ} from './mesh'
import {indicator,type Signal} from './indicators'
import {metal as m,cover,screw} from './fittings/mechanical'
import {stock} from './fittings/markings'

// Front view proportions, two guards, and switch layout from JSC
// NTRS 20160005080 pp. 6–11. The long axis is local X. A support tray
// carries the power interface behind the visible metal faceplate.
const width=.354,height=.102
const diffuser=new RoundedBoxGeometry(width,height,.036,3,.0174)
const pos=diffuser.getAttribute('position'),uv=diffuser.getAttribute('uv')
for(let i=0;i<pos.count;i++){
  uv.setXY(i,.75+.092*pos.getX(i)/width,.5+.92*pos.getY(i)/height)
}
diffuser.userData.emitter=true
const keyX=-.295
const plateX=-.266
const ledX=-.256
const lightX=-.016

function legends(){
  return tile('SSLA control plate',246,381,g=>{
    g.fillStyle='#ecebe4'
    g.fillRect(0,0,246,381)
    g.fillStyle=g.strokeStyle='#292d32'
    g.lineWidth=1.7
    g.textBaseline='middle'
    const text=(s:string,x:number,y:number,w:number)=>{
      g.font='bold 14px Helvetica'
      g.fillText(s,x,y,w)
    }
    for(let i=0;i<2;i++){
      g.beginPath()
      g.roundRect(3,3+188*i,240,186,13)
      g.stroke()
    }
    const sun=(x:number,y:number,r:number)=>{
      g.beginPath()
      g.arc(x,y,r,0,2*Math.PI)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        g.moveTo(x+(r+3)*Math.cos(a),y+(r+3)*Math.sin(a))
        g.lineTo(x+(r+8)*Math.cos(a),y+(r+8)*Math.sin(a))
      }
      g.stroke()
    }
    sun(88,46,11)
    sun(88,140,6)
    text('MODE',74,236,52)
    text('PWR',76,327,48)
    for(const [i,word] of ['MAX','MIN','GENERAL','PRE-SLEEP','PHASE SHIFT'].entries()){
      const y=[53,116,227,279,332][i]
      text(word,169,y,70)
    }
  })
}

function switches(b:Build){
  b.decal([plateX,0,.00044],.082,.127,legends())
  for(let i=0;i<4;i++){
    const y=(1.5-i)*keyPitch
    b.disc([keyX,y,.00081],.01161,.00116,m.iron,'rubber',16)
    b.disc([keyX,y,.00201],.01037,.00239,0xc1bdb2,'rubber',16)
    b.disc([keyX,y,.00326],.00894,.00057,0xd4cfc0,'rubber',16)
  }
  const signal:Signal[]=['max','min','general','sleep','alert']
  for(let i=0;i<signal.length;i++){
    const y=[.0458,.0248,-.0122,-.0295,-.0472][i]
    indicator(b,[ledX,y,.00046],.00317,
      [0x4bcc53,0x3b87f1,0x58c664,0xff9838,0x477dff][i],true,signal[i])
  }
}

export function luminaire(b:Build,at:XYZ,rotation:number,power:number,rgb:XYZ,serial=0){
  b.at(at,()=>{
    b.box([-.012,0,-.04],[.53,.134,.069],0x858682,'metal',.007)
    b.box([.134,0,-.058],[.231,.146,.069],0x838686,'metal',.005)
    b.rod([.25,0,-.047],[.27,0,-.047],.018,m.nickel,'metal',10)
    b.rod([.268,0,-.047],[.279,0,-.047],.016,m.red,'rubber',10)
    cover(b,[0,0,0],.642,.163,.006,0xd4d2c8,'paint',.008)
    for(const side of [-1,1]){
      for(const x of [-.305,-.195,-.082,.034,.152,.29])
        screw(b,x,side*.0715,0,.0046)
      // U-shaped guards are open behind the grasping surface.
      const x=lightX+side*.19
      for(const s of [-1,1]){
        b.box([x,s*.053,.024],[.019,.012,.049],m.silver,'metal',.003)
        b.box([x,s*.053,.002],[.023,.019,.004],m.nickel,'metal',.0013)
      }
      b.box([x,0,.047],[.019,.118,.012],m.silver,'metal',.005)
    }
    cover(b,[lightX,0,.009],.369,.121,.01,0x727471,'metal',.013)
    cover(b,[lightX,0,.011],.36,.111,.003,m.seal,'rubber',.014)
    b.piece(diffuser,new Matrix4().makeTranslation(lightX,0,.009),0xfffdf9,'lamp')
    stock(b,[.246,.002,.00039],.086,serial)
    switches(b)
    // Clear the highest point of the diffuser by 0.8 mm. Both
    // handles still cast short shadows along its edges.
    const lamp=b.diffuser([lightX,0,.0278],width-.009,height-.009,power,rgb)
    lamp.controls={at:b.point([keyX,0,.00356]).toArray(),
      normal:Z.clone().transformDirection(b.matrix).toArray(),
      up:Y.clone().transformDirection(b.matrix).toArray()}
  },[0,0,rotation])
}
