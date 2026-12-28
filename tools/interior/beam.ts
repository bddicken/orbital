import {Color, Vector3} from 'three'
import {Build, type XYZ, Random, TAU, V, Z, Y} from './mesh'
import {bag} from './equipment'
import {label} from './atlas'
import {aftBulkhead,instrumentLeads,restraintNet} from './fittings/beam-end'
import {ventilation} from './fittings/beam-duct'
import {annulus} from './fittings/rings'
import {metal as m} from './fittings/mechanical'
import {strap} from './fittings/eva-tools'
import {Restraints} from './fittings/cargo-strap'
import {wallCode} from './fittings/liner-stencil'
import {slotted,wallSensor} from './fittings/beam-bay'
import {hatch} from './bulkheads'
import type {Room} from '../../src/station/layout'

// ISS047-E-143141 shows the liner before cargo obscured it. The
// occupied configuration follows the later ISS067-E-123265/6 views.
const half=1.50
const pair=[-1,1]
function radius(z:number){
  return 1.358-.081*(z/half)**2-.396*(z/half)**6
}
function polar(a:number,z:number,inset=0):XYZ{
  const r=radius(z)-inset
  return [r*Math.cos(a),r*Math.sin(a),z]
}
function liner(b:Build){
  const rnd=new Random(32857291)
  // The 16 gores are not concentric tubes. Small amounts of slack between
  // the stitched longitudinal webs create lengthwise and transverse folds.
  const segments=16
  // Gore, axial row and seam carrying the coil. Leave the stencils,
  // retaining cords, cargo and the spiral duct clear.
  const mounts=[[1,53,-1],[3,83,1],[5,61,-1],[7,47,1],[9,43,-1],[14,69,1],[6,87,1]]
  for(let g=0;g<segments;g++){
    const phase=rnd.range(0,TAU)
    const fold=(u:number,v:number):XYZ=>{
      const a=TAU*(u+g)/segments
      const z=half*(1-2*v)
      const sin=Math.sin
      const dr=.022*sin(Math.PI*u)**2 + (.009*sin(61*v+phase+u*1.7)+
        .006*sin(99*v+3*sin(u*3.9+v*9)+phase)+.004*sin(167*v-7*u))*
        (.24+.76*(1-Math.abs(2*u-1)**2))+.006*sin(u*33+v*12+phase)
      // Both edges of a gore are sewn to common load tapes. The
      // folds also flatten where the fabric clamps to the end rings.
      const free=Math.min(1,14*u,14*(1-u),39*v,39*(1-v))
      return polar(a,z,dr*free)
    }
    const paint=new Color(0x3c4654).multiplyScalar(rnd.range(.79,1.03))
    // Resolve the shortest folds, 11 cm apart along the module.
    const install=mounts.findIndex(([gore])=>gore===g)
    const row=mounts[install]?.[1]
    const rows=Array.from({length:131},(_,j)=>Array.from({length:15},(_,i)=>{
      const edge=Math.min(i,14-i)
      if(edge<=2){
        // Form the crown and the amber binding out of the gores
        // themselves, tapering back to the flange at either end.
        const offset=[0,.041,.0475][edge],end=Math.min(1,j/3,(130-j)/3)
        const a=(i<7?g:g+1)*TAU/segments+(i<7?offset:-offset)
        return polar(a,half*(1-j/65),[.031,.029,.022][edge]*end)
      }
      const p=fold(i/14,j/130)
      if(install>=0&&Math.abs(i-7)<=1&&Math.abs(j-row)<=2){
        // The taped patch pulls a seat flat against the sensor.
        const a=(g+.5)*TAU/segments,c=Math.cos(a),s=Math.sin(a)
        const plane=radius(half*(1-row/65))-.026
        const d=plane-p[0]*c-p[1]*s
        const skew=.0026*Math.sin(3*j+install)+.002*(j-row)*Math.cos(install)
        p[0]+=d*c-skew*s
        p[1]+=d*s+skew*c
        if(Math.abs(j-row)===2)p[2]+=.0034*Math.sin(17*install+5*i+j)
      }
      return p
    }))
    b.lining(rows,(j,i)=>{
      const edge=Math.min(i,13-i)
      if(edge<2)return edge===0?0x171d26:0xa8742a
      if(install>=0&&i>=6&&i<8&&j>=row-2&&j<row+2)return 0xc98a24
      return paint
    },'rubber',{open:true})
    if(install>=0)wallSensor(b,rows,row,mounts[install][2],install)
    if(g%2===0)continue
    wallCode(b,rows,'B1W'+(1+(g>>1)))
  }
  for(const z of [-.794,.785]){
    b.hoop([0,0,z],radius(z)-.036,.009,0x515665,'rubber',104)
    b.hoop([0,0,z+.019],radius(z+.019)-.034,.006,0x202834,'soft',104)
  }
}

// Longitudinal supports run between the pressure bulkheads. The blue
// slotted beams close the sides of the frame at each end of the load.
const corner=.587,rail=.635
const railEnds=[-1.052,1.085]
function supports(b:Build){
  for(const s of pair){
    for(const t of pair)b.at([corner*s,corner*t,0],()=>{
      b.disc([0,0,0],.023,2.93,m.aluminum,'anodized',16)
      b.disc([0,0,.011],.028,2.234,0x212124,'soft',16)
      for(const q of pair){
        b.disc([0,0,1.452*q],.037,.094,0x414143,'rubber',16)
        b.disc([0,0,1.414*q],.041,.025,m.nickel,'metal',16)
      }
      for(const z of railEnds){
        b.box([s*.021,0,z],[.088,.066,.072],m.gun,'anodized',.006)
        b.disc([0,0,z],.043,.029,m.aluminum,'anodized',16)
      }
      for(const z of [-.946,-.68,-.36,-.093,.092,.39,.71,.951]){
        annulus(b,[0,0,z],.033,.027,.022,0xd5d1c1,'soft',14)
      }
    })
    for(const z of railEnds){
      b.face([s*rail,0,z],V([-s,0,0]),Z,()=>slotted(b,1.176,[-.1877,.1877]))
    }
  }
}

function stowage(b:Build,r:Random){
  // Two bags per face. When the crew need to get at a bag or the
  // sensors the temporary stack of triples in the middle is removed.
  const codes=[['M01-1111','M01-1113'],['M03-1320','M03-1319'],['M01-1116','M01-1114'],['M03-1321','M03-1322']]
  for(let i=0;i<4;i++){
    const a=i*TAU/4,base=1.144
    const normal=new Vector3(-Math.sin(a),Math.cos(a),0)
    b.face([Math.sin(a)*base,-Math.cos(a)*base,0],normal,Z,()=>{
      const load=new Restraints(b)
      for(const [j,sign] of pair.entries()){
        const depth=(i%2?.571:.585)+r.range(-.015,.018)
        bag(b,r,[r.range(-.009,.009),sign*.524,0],i%2?1.18:1.126,1.048,depth,r.range(-.023,.023),{
          kind:'large',code:codes[i][j],edge:0xc8c3b8,web:0xe9e7de,tape:0xe3e1d9,
          ink:0x515058,cloth:r.pick([0xedece8,0xecebe3,0xe6e5e0,0xf0ede6]),
        })
      }
      // Short sewn ties run from the side seams under the collars.
      for(const y of [-.68,-.36,.39,.71])for(const s of pair){
        strap(b,[[s*.479,y,.376],[s*.563,y,.424],[corner*s,y,base-corner]],.019,0xece9df,[s,0,0])
      }
      // Recess the load ends behind the rounded faces. From here the
      // tensioned straps bear on the folds and turn back to the poles.
      const ends=[-.946,-.093,.092,.951]
      const anchor=(s:number,y:number):XYZ=>[s*.574,y-s*.003,base-.757]
      for(const y of ends)load.strap(anchor(-1,y),anchor(1,y),.025,0xe2ded1,0)
      for(const y of ends)for(const s of pair){
        strap(b,[anchor(s,y),[s*.58,y,base-.71],[s*corner,y,base-corner]],.025,0xd9d5ca,[s,0,0])
      }
    })
  }
}

function workLight(b:Build){
  b.at([corner,corner,-.68],()=>{
    b.rod([0,0,0],[-.073,-.082,.012],.019,m.aluminum,'anodized')
    b.rod([-.134,-.021,.012],[-.012,-.143,.012],.013,m.nickel,'metal')
    b.face([-.104,-.108,.067],V([-.46,-.54,.84]).normalize(),Z,()=>{
      b.box([0,0,-.042],[.149,.107,.113],0x282c30,'rubber',.012)
      b.box([0,0,.019],[.147,.105,.029],m.gun,'metal',.006)
      b.box([0,0,.034],[.127,.086,.014],0xf5f6ff,'lamp',.004)
      b.diffuser([0,0,.043],.122,.08,1.684,[.945,.974,1])
      for(const s of pair)b.box([s*.078,0,-.032],[.012,.027,.086],m.aluminum,'anodized',.004)
    })
  })
}

export function beam(b:Build,room:Room,r:Random){
  liner(b)
  const lip=radius(half)
  b.face([0,0,-half],Z,Y,()=>{
    hatch(b,room,lip+.009,lip+.009,1,room.openings[0])
    for(const s of pair)for(const t of pair)b.at([0,0,0],()=>{
      b.box([0,.839,.042],[.143,.059,.081],m.gun,'rubber',.007)
      b.box([0,.839,.09],[.127,.048,.021],0xfff7ed,'lamp',.006)
      b.diffuser([0,.839,.103],.121,.045,.925,[1,.963,.895])
    },[0,0,s*.569+(t===1?0:Math.PI)])
  })
  b.face([0,0,half],Z.clone().negate(),Y,()=>aftBulkhead(b,lip))
  b.face([0,0,-half],Z,Y,()=>{
    for(const [i,name] of ['OVHD','PORT','DECK','STBD'].entries()){
      b.at([0,0,0],()=>{
        b.box([0,.671,.043],[.15,.042,.008],m.aluminum,'metal')
        b.decal([0,.671,.0478],.126,.039,label(name,'#314355','#fffff7',140,44))
      },[0,0,i*TAU/4])
    }
  })
  supports(b)
  b.face([0,0,half],Z.clone().negate(),Y,()=>{
    instrumentLeads(b)
    restraintNet(b)
    ventilation(b)
  })
  stowage(b,r)
  workLight(b)
}
