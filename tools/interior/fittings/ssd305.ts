import {Float32BufferAttribute,Matrix4} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {type Build,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {head,stud} from './small'

// Batrakov et al. (2020), fig. 1. Two rows of ten LEDs light a single
// opal face. Only the rolled edge reveals the thickness of the diffuser.
// The opaque rim behind it masks the back and darkens the return.
const width=.404,height=.108,thickness=.036
const lens=new RoundedBoxGeometry(width,height,thickness,2,.013)
const {position,uv}=lens.attributes
const shade=new Float32BufferAttribute(new Float32Array(3*position.count),3)
for(let i=0;i<position.count;i++){
  const t=position.getZ(i)/thickness+.5,l=.09+.91*t
  shade.setXYZ(i,l,l,l)
  // The frosted band of fixtureOptics also accounts for the eye angle.
  uv.setXY(i,.75+.092*position.getX(i)/width,.5+.92*position.getY(i)/height)
}
lens.setAttribute('color',shade)
lens.userData.emitter=true
const sides=[-1,1]

/** Local Z points into the cabin from the mounting panel. */
export function ssd305(b:Build,at:XYZ,power:number,rgb:XYZ){
  b.fitting('ССД305',at,.472,.14,()=>{
    cover(b,[0,0,.006],.47,.136,.009,0xb9b7aa,'paint',.012)
    cover(b,[0,0,.022],.429,.119,.018,m.tungsten,'metal',.008)
    cover(b,[0,0,.026],.415,.115,.005,m.gun,'metal',.01)
    b.piece(lens,new Matrix4().makeTranslation(0,0,.043),0xebe7db,'lamp')
    // Sample just outside the opal so the fixture does not screen its own
    // light. The metalwork and cables still occlude rays at grazing angles.
    b.diffuser([0,0,.063],width-.012,height-.012,power,rgb)
    for(const s of sides){
      cover(b,[s*.216,0,.015],.028,.039,.01,m.iron,'metal',.005)
      cover(b,[s*.21,0,.032],.013,.027,.018,m.silver,'metal',.002)
      b.detail(()=>{
        head(b,s*.222,0,.0148,.0052,s*.8)
        for(const t of sides){
          head(b,s*.219,t*.047,.0058,.0043,s+t*.35)
          stud(b,[s*.209,t*.007,.0317],.003,.002,m.nickel,'metal',7)
        }
      })
    }
  })
}

// The shorter finned luminaire in fig. 2 informs the console task lights.
// One source behind the face also supplies the panel shadow field.
export function taskLight(b:Build,at:XYZ,power:number){
  b.fitting('Console light',at,.313,.117,()=>{
    cover(b,[0,0,.074],.308,.114,.076,0xb9bbad,'paint',.011)
    cover(b,[0,0,.082],.277,.099,.01,m.iron,'metal',.006)
    cover(b,[0,0,.115],.245,.094,.035,m.aluminum,'metal',.007)
    b.piece(lens,new Matrix4().makeScale(.531,.706,.68).setPosition(0,0,.126),0xe6e1d2,'lamp')
    b.diffuser([0,0,.14],.21,.071,power,[1,.946,.856])
    for(const s of sides){
      b.rod([s*.114,0,.093],[s*.145,0,.093],.01,m.tungsten,'metal',10)
      b.detail(()=>{
        for(const t of sides)head(b,s*.143,t*.044,.0738,.004,s+t)
        for(let j=-4;j<=4;j++)b.box([s*.122,j*.009,.103],[.014,.003,.023],m.nickel,'metal')
      })
    }
  })
}
