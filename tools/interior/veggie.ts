import {Matrix4, PlaneGeometry} from 'three'
import {Build, Random, palette as p,TAU,type XYZ} from './mesh'
import {label} from './atlas'
import {plate} from './instruments'
import {bolts,handle,fan} from './equipment'
import {serviceLoop,distribution} from './harness'

// A whorl of red romaine. The profile of each leaf goes from a narrow
// stem to a cupped blade, with a curled and scalloped outer edge.
function lettuce(b:Build,r:Random,at:XYZ,size:number){
  b.at(at,()=>{
    const n=11
    const origin=r.range(0,TAU)
    for(let i=0;i<n;i++){
      const s=i/(n-1),phase=r.range(0,TAU)
      const length=size*(1.13-.44*s)*r.range(.91,1.19)
      const width=length*r.range(.218,.358)
      const tint=r.pick([0x804548,0x64383f,0x672943,0x703737,0x933947,0x854649,0x76394b])
      const spread=(.62-.48*s)*r.range(.81,1.17)
      const angle=i*2.39996323+origin
      const sample=(u:number,v:number):XYZ=>{
        const taper=Math.pow(Math.max(.002,Math.sin(Math.PI*v**1.47)),.429)
        const wave=.075*Math.cos(36*v+phase)+.044*Math.sin(55*v+u)
        const rim=width*u*taper*(1+wave)
        const notch=width*(.24*u*u+.093*Math.sin(18*u)*v+Math.sin(24*v+phase+u)*.115)*taper
        return [
          rim+.009*v*v*Math.sin(phase*2),
          length*(v*(1.08-.26*spread)-spread*v**3)+notch,
          length*spread*(.772*v*v+.227*v)+.009*taper*Math.cos(phase)+.12*Math.abs(rim)
        ]
      }
      b.at([0,0,0],()=>{
        const leaf=new PlaneGeometry(1,1,12,24)
        const uv=leaf.getAttribute('uv')
        const pos=leaf.getAttribute('position')
        // Curl away from the rosette with the lit side of the blade
        // facing up toward the LED panel. The petiole stays attached.
        for(let j=0;j<pos.count;j++)pos.setXYZ(j,...sample(1-2*uv.getX(j),uv.getY(j)))
        leaf.computeVertexNormals()
        b.piece(leaf,new Matrix4(),tint,'leaf')
        const vein=Array.from({length:5},(_,j)=>sample(0,j/12))
        b.cable(vein,.00134,i>7?0xd9bb8d:0x9c7772,'soft',8,4)
      },[r.range(-.11,.11),angle,r.range(-.165,.153)])
    }
  })
}

export function veggie(b:Build,r:Random,w:number,h:number){
  // A three-by-two root mat under the LED light cap on EXPRESS 3.
  const width=.633,height=.432
  const mid=.174
  const key=0xdda44a
  b.box([0,0,.078],[w-.008,h,.085],p.gray,'metal')
  plate(b,'express',[0,.12,.123],w-.021,h-.291)
  plate(b,'drawer',[0,-h*.5+.121,.124],w-.024,.234)
  b.at([-.061,mid,.092],()=>{
    b.box([0,0,.065],[width+.073,height+.057,.125],p.white,'paint',.014)
    b.box([0,0,.129],[width-.019,height-.022,.015],0x71435c,'metal')
    for(const s of [-1,1]){
      b.box([0,s*height*.5,.227],[width,.056,.417],p.silver,'metal',.012)
      b.box([0,s*height*.5,.431],[width+.017,.049,.021],p.cream,'paint',.008)
      b.box([0,s*height*.5,.446],[width-.011,.022,.009],key,'metal')
      b.box([s*(width*.5-.008),0,.277],[.009,height-.018,.303],0xf8c1e2,'window')
      b.box([s*(width*.5-.014),0,.147],[.029,height,.036],0xbdb6a0,'metal')
      b.box([s*(width*.5-.014),0,.43],[.024,height,.021],0xe7b958,'paint',.003)
      for(let i=0;i<7;i++){
        const y=(i-3)*.051
        b.rod([s*(width*.5-.005),y,.145],[s*(width*.5-.005),y+.006,.424],.004,0xcf6599,'soft',6)
      }
    }
    b.box([0,-.175,.275],[width-.05,.037,.298],0x38343a,'rubber')
    b.box([0,.181,.279],[width-.041,.025,.31],0x47263e,'metal')
    for(let j=0;j<6;j++){
      const z=.153+j*.048
      b.box([0,.167,z],[width-.108,.006,.016],j===1||j===4?0x8449ff:0xff1472,'lamp')
      for(let k=-5;k<=5;k++)
        b.box([k*.047,.162,z],[.016,.006,.012],k%2===0?0xff8bb2:0xf834cc,'lamp')
    }
    for(let col=0;col<3;col++)for(let row=0;row<2;row++){
      const x=(col-1)*.176,z=.209+row*.137
      b.box([x,-.14,z],[.157,.039,.124],0x211e28,'soft',.015)
      b.box([x,-.117,z],[.031,.014,.046],0xc7b995,'soft',.004)
      for(const k of [-1,1])b.rod([x+k*.052,-.119,z-.068],[x+k*.052,-.119,z+.066],.0016,0xbb4227,'rubber')
      lettuce(b,r,[x,-.11,z],r.range(.104,.147))
    }
    b.box([0,-.014,.433],[width-.032,height-.052,.002],0xeac9ef,'window')
    b.box([0,.277,.221],[width+.01,.104,.325],p.cream,'paint',.018)
    b.decal([0,.282,.385],.408,.052,label('VEGGIE   /   VEG-03','#dfdcc8','#25332c'))
    for(const s of [-1,1]){
      b.disc([s*.242,.279,.392],.008,.021,s>0?0x5cfe9b:0xff7182,'lamp')
      b.at([s*.127,.156,.274],()=>b.diffuser([0,0,0],.248,.257,.223,[1,.018,.45],true),[Math.PI/2,0,0])
    }
    bolts(b,.271,.216,.452)
    handle(b,-.061,-.27,.342,.337,p.blue)
  })
  fan(b,w*.337,.429,.123,.088)
  distribution(b,r,-w*.491,h,.159,true)
  serviceLoop(b,r,-w*.215,-.338,.124,w*.391,1,4)
  serviceLoop(b,r,w*.061,h*.437,.126,w*.263,1,2)
  handle(b,w*.453,0,.177,.651,p.blue,true)
}
