import {Build,TAU,type XYZ} from '../mesh'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {legend,stock} from './markings'
import {stamp,sheet,hole} from './punch'

const pair=[-1,1]
const ceramic=0xd9d5c6,alloy=0xadaca4,cap=0x222729

// A removable, indexed specimen holder. A separate 2 mm bead sits in
// each well under the retainer. The small bores pass through the metal.
function wheel(d:Build){
  const shape=sheet(.068,.068,.019)
  const wells:XYZ[]=[]
  for(let j=0;j<15;j++){
    const angle=TAU*j/15
    const x=.0245*Math.sin(angle),y=.0245*Math.cos(angle)
    hole(shape,x,y,.00391)
    wells.push([x,y,0])
  }
  hole(shape,0,0,.0061)
  d.disc([0,0,-.002],.035,.013,alloy,'metal',32)
  stamp(d,shape,.009,.005,ceramic,'paint',5)
  d.disc([0,0,.007],.0056,.009,m.nickel,'metal',16)
  screw(d,0,0,.0114,.0026)
  for(const [i,[x,y]] of wells.entries()){
    d.disc([x,y,.0054],.0036,.0031,0x5b5049,'rubber',9)
    d.disc([x,y,.0069],.00251,.00076,i%3===0?0x9b6332:0x936953,'metal',10)
    d.sphere([x,y,.00791],[.001,.001,.001],i%2?0xefce8f:0xe7e8de,'paint')
  }
  for(let j=0;j<3;j++){
    const a=j*TAU/3
    screw(d,.013*Math.cos(a),.013*Math.sin(a),.009,.00182)
  }
  d.box([0,.031,.0096],[.0029,.0051,.0017],m.red)
  legend(d,[.006,-.013,.00942],.014,.0047,'04','dark')
}

function cartridge(d:Build){
  // Outer closure and keyed plug. The flanged end stays outside the
  // receiver while the cartridge body slides through its bearing.
  d.disc([0,0,.026],.068,.025,m.nickel,'metal',32)
  d.disc([0,0,.036],.062,.012,cap,'metal',32)
  cover(d,[0,0,.056],.096,.098,.021,cap,'metal',.014)
  studs(d,[0,0,.056],.078,.071,false,.0043)
  d.disc([0,0,.013],.042,.018,cap,'metal',24)
  d.disc([0,0,.001],.043,.023,m.nickel,'metal',20)
  d.disc([0,0,-.047],.037,.106,0x4b4f4d,'metal',26)
  for(let i=0;i<7;i++){
    d.disc([0,0,-.017-i*.009],.0386,.0048,i<2?m.aluminum:m.gun,'metal',24)
  }
  for(const s of pair){
    d.box([s*.043,-.021,.066],[.012,.039,.029],0x4c4e50,'metal',.0034)
    d.disc([s*.043,-.028,.082],.004,.006,m.silver,'metal',9)
    d.box([s*.027,.047,.057],[.022,.016,.013],m.gun,'rubber')
    d.disc([s*.027,.047,.067],.009,.016,0x9a9484,'metal',10)
    d.disc([s*.027,.047,.075],.0075,.0032,m.black,'rubber',9)
  }
  grab(d,[0,-.021,.066],.084,.047,.0052,m.silver)
  d.box([0,.013,.0569],[.066,.034,.0018],m.tape)
  legend(d,[0,.021,.05824],.06,.009,'CARTRIDGE 4')
  stock(d,[0,.005,.05826],.049,8)
  for(let i=0;i<8;i++){
    const a=(i+.5)*TAU/8
    screw(d,.062*Math.cos(a),.062*Math.sin(a),.039,.0039,true)
  }
  // Open cradle. Its cross axle aligns the 15-position disk with the
  // selectable end. The guides and barrel stay captive in the tube.
  d.disc([0,0,-.129],.039,.067,ceramic,'paint',28)
  d.disc([0,0,-.152],.042,.024,alloy,'metal',24)
  for(const s of pair){
    d.box([0,.0383*s,-.23],[.041,.0074,.15],0x918e84,'metal')
    d.box([-.023,s*.022,-.23],[.013,.023,.15],m.tungsten,'metal')
    for(const t of pair){
      d.rod([.023*t,.0365*s,-.149],[.023*t,.0365*s,-.322],.0029,m.silver,'metal',8)
      d.disc([t*.023,s*.0365,-.165],.0049,.009,0x918779,'metal',6)
    }
  }
  d.rod([-.036,0,-.224],[.013,0,-.224],.007,m.nickel,'metal',12)
  d.at([.019,0,-.224],()=>wheel(d),[0,Math.PI*.5,0])
  d.at([-.028,0,-.222],()=>{
    d.box([0,0,0],[.117,.05,.012],alloy,'metal')
    d.box([0,0,.0072],[.081,.042,.004],m.nickel,'metal')
    studs(d,[0,0,.01],.07,.032,false,.0023)
    stock(d,[.002,.003,.0098],.042,4)
    d.box([0,-.012,.0094],[.061,.0015,.00094],m.red)
  },[0,-Math.PI*.5,0])
  d.disc([0,0,-.311],.043,.025,alloy,'metal',24)
  d.disc([0,0,-.355],.036,.071,m.gun,'metal',24)
  for(const z of [-.308,-.327,-.353,-.374]){
    d.disc([0,0,z],.039,.006,alloy,'metal',26)
    d.disc([0,0,z-.004],.0376,.003,m.black,'rubber',24)
  }
  d.disc([0,0,-.434],.028,.109,m.aluminum,'metal',26)
  d.disc([0,0,-.492],.023,.01,m.seal,'rubber',24)
}

export function holder(b:Build){
  const at:XYZ=[-.062,0,-.148]
  b.at(at,()=>{
    turned(b,[0,0,0],[[.088,-.484],[.088,-.021],[.082,-.012],[.079,-.012],
      [.079,.002],[.076,.006],[.056,.006],[.051,-.001],[.051,-.484]],m.nickel,'metal',36)
    annulus(b,[0,0,.009],.077,.069,.006,m.gun,'rubber',24)
    annulus(b,[0,0,-.018],.106,.073,.024,m.aluminum,'metal',32)
    ringBolts(b,[0,0,-.018],.094,12,.0054)
    b.disc([0,0,-.515],.083,.016,m.seal,'rubber',24)
    b.part({name:'ELF cartridge',pivot:[0,0,.013],axis:[0,0,1],angle:0,
      shift:[0,0,.479],seconds:1.31,labels:['Extend cartridge','Stow cartridge'],behind:'Furnace lid'},cartridge)
  })
}
