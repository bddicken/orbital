import {Build,type XYZ} from '../mesh'
import {rim} from './shell'
import {cover,grab,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock} from './markings'
import {dataSocket,port,toggle} from './ports'
import {line,plumbing} from './lines'
import {annulus} from './rings'

const sides=[-1,1]
const cellY=-.037,cellZ=-.188
const stainless=0xb2b6b6,acetal=0xd8d9cd,iron=0x4f5151
const dim=0x797e7f,alu=0xc3c6c5

function pumpKnob(b:Build,x:number,y:number,name:string,on=true){
  b.at([x,y,0],()=>{
    b.disc([0,0,.002],.0169,.005,dim,'metal',14)
    b.disc([0,0,.009],.0148,.012,stainless,'metal',16)
    b.disc([0,0,.014],.0141,.004,0xccccbf,'metal',20)
    b.at([0,0,.01637],()=>{
      b.box([0,.0097,0],[.0025,.008,.00073],m.seal)
      b.detail(()=>{
        for(let i=-3;i<=3;i++){
          const a=i*.174
          b.box([.02*Math.cos(a),.02*Math.sin(a),-.01586],[.0016,.0016,.0007],iron)
        }
      })
    },[0,0,on?1.212:-1.16])
    b.detail(()=>{
      legend(b,[0,.022,.00054],.028,.007,'CLOSE','foil')
      legend(b,[0,-.022,.00058],Math.min(.052,.0053*name.length+.006),.0075,name,'foil')
    })
  })
}

// From the front, the two white waste cartridges obscure much of the
// actual fish. Leave the long viewing walls and the space to the CCD
// lenses clear so they can be seen from either side of the assembly.
function cartridge(b:Build,x:number,id:number){
  b.at([x,cellY,cellZ+.079],()=>{
    cover(b,[0,0,.011],.111,.127,.012,stainless,'metal')
    cover(b,[0,-.004,.017],.088,.098,.007,m.nickel,'metal')
    cover(b,[0,.003,.03],.066,.083,.02,0xb3b5aa,'paint',.011)
    b.box([0,.004,.033],[.061,.073,.027],acetal,'paint',.008)
    b.box([0,.019,.047],[.013,.017,.005],0xbebeb2,'paint',.001)
    b.disc([0,.018,.05],.0051,.005,stainless,'metal',10)
    b.detail(()=>{
      b.disc([0,.018,.053],.0027,.003,m.gun,'metal',6)
      for(const s of sides){
        for(const j of [-1,0,1]){
          const dx=s*.042,y=.032*j
          b.disc([dx,y,.02],.0055,.007,stainless,'metal',10)
          screw(b,dx,y,.024,.0031)
        }
        b.box([s*.029,0,.034],[.004,.062,.012],0xcccec3)
        b.box([0,s*.027+.004,.046],[.049,.002,.002],0xcecfc4)
      }
    })
    for(const s of sides){
      b.box([s*.047,.054,.012],[.016,.019,.017],0x959a9a,'metal')
      screw(b,.047*s,.056,.021,.0033)
      const y=-.053
      b.box([.046*s,y,.012],[.018,.018,.017],alu,'metal')
      screw(b,.046*s,y,.021,.0032)
    }
    b.rod([0,.036,.03],[0,.057,.03],.0082,alu,'metal',10)
    b.rod([0,.05,.03],[0,.061,.03],.0118,stainless,'metal',6)
    b.rod([0,.058,.03],[0,.066,.03],.009,m.ceramic,'paint',10)
    legend(b,[0,-.049,.0175],.061,.012,'AQ '+id,'dark')
  })
}

// An optical axis of 108 mm matches the camera in station/aquarium.
// The open rings, focusing collar, retaining shoe and paired sensors
// are placed outboard of the acrylic inspection panel.
function optics(b:Build,sign:number,index:number){
  b.at([0,0,.108],()=>{
    for(const [r,z,depth,c] of [
      [.031,0,.013,iron],[.031,.009,.007,stainless],[.029,.017,.011,dim],[.022,.026,.012,iron],
    ])b.disc([0,0,z],r,depth,c,'metal',24)
    b.at([0,0,-.007],()=>{
      annulus(b,[0,0,.003],.031,.022,.007,m.black,'rubber',20)
      b.disc([0,0,.00026],.022,.001,0x273b3c,'metal',24)
      b.disc([0,0,.00083],.017,.00055,0x18353a,'instrumentGlass',24)
    },[0,Math.PI,0])
    for(let j=0;j<3;j++)b.disc([0,0,.0032*j],.0317,.00148,0x333536,'rubber',24)
    cover(b,[0,0,.075],.077,.074,.044,0x383e42,'metal')
    cover(b,[0,.06,.082],.094,.042,.074,m.seal,'rubber')
    for(const s of sides){
      b.box([.048*s,.031,.046],[.004,.104,.068],0x949894,'metal')
      b.box([.045*s,.084,.049],[.019,.006,.071],alu,'metal')
      b.detail(()=>{
        for(let j=-3;j<=3;j++){
          b.box([.039*s,j*.008,.059],[.0045,.0033,.032],dim,'metal')
        }
      })
    }
    for(const k of [-1,1]){
      b.box([0,k*.027,.075],[.066,.005,.008],dim,'metal')
      for(const s of sides)screw(b,s*.027,k*.026,.08,.0035)
    }
    b.rod([0,.054,.008],[0,.054,.033],.016,m.iron,'metal',15)
    port(b,[0,.059,.082],.008,'plug',sign)
    legend(b,[0,.001,.0758],.041,.016,'CCD '+index)
    for(const k of sides)b.at([k*.0501,.032,.045],()=>{
      b.box([0,.001,.0008],[.061,.09,.002],0x9a9e9e,'metal')
      studs(b,[0,.001,.0018],.049,.081,false,.0031)
      stock(b,[0,.026,.00228],.04,11+index)
      b.box([0,-.01,.0027],[.041,.017,.002],0x797b75,'metal')
      legend(b,[0,-.01,.00394],.036,.012,k===sign?'AQH':'CCD '+index,'dark')
    },[0,k*Math.PI/2,0])
  })
}

function cell(b:Build,sign:number){
  const id=sign===-1?1:2
  const x=-.137+.067*sign
  // All axes below lie in the cell's local frame. The long dimension
  // is parallel to the depth of the rack.
  b.at([x,cellY,cellZ],()=>{
    b.tank([0,0,0])
    for(const s of sides){
      b.box([0,s*.04,0],[.159,.008,.08],0xb5bfbd,'metal')
      b.box([0,s*.044,0],[.157,.004,.073],0xd6d5c4,'paint')
      b.box([0,s*.0357,0],[.147,.0014,.066],0xddf0fc,'lamp')
      for(const k of sides){
        b.box([s*.079,0,k*.04],[.009,.112,.009],alu,'metal')
        b.box([s*.078,k*.049,.039],[.021,.017,.015],dim,'metal')
        screw(b,s*.078,k*.05,.047,.00326)
      }
      b.box([0,s*.046,.041],[.142,.01,.008],alu,'metal')
    }
    b.box([0,0,-.042],[.156,.087,.007],iron,'metal')
    rim(b,[0,0,.041],.157,.083,.01,.0064,.005,stainless,'metal',3)
    b.quad([-.074,-.035,.037],[.074,-.035,.037],[.074,.035,.037],[-.074,.035,.037],
      0xb2cdcd,'instrumentGlass')
    for(const s of sides)for(const k of sides){
      b.box([.053*s,-.067,k*.033],[.018,.047,.019],stainless,'metal')
    }
    b.box([0,-.081,0],[.215,.018,.104],0x9da2a1,'metal')
    b.box([0,-.061,.044],[.119,.021,.011],m.tungsten,'metal')
    legend(b,[0,-.061,.05],.063,.013,'AQUARIUM '+id)
    b.box([0,.054,.002],[.131,.013,.064],0x6e7271,'metal')
    b.rod([sign*.032,.054,0],[sign*.032,.071,0],.0192,iron,'metal',16)
    for(let j=0;j<3;j++){
      b.rod([sign*(-.055+j*.016),.057,.007],[sign*(-.055+j*.016),.069,.007],.0058,m.ceramic,'paint',9)
    }
    b.box([0,.079,.095],[.045,.01,.209],dim,'metal')
    optics(b,sign,id)
  },[0,sign*Math.PI/2,0])
  cartridge(b,x,id)
  // Flexible power umbilical between the outer camera block and
  // electronics controller. Route over the recirculation plumbing.
  const start:XYZ=[x+sign*.211,cellY+.059,cellZ]
  line(b,[start,[x+sign*.228,.059,-.215],[x+sign*.234,.111,-.393],
    [sign*.117,.161,-.476],[.131,.156,-.51],[.24+sign*.035,.097,-.476],
    [.245+sign*.038,-.011,-.474],[.245+sign*.038,-.126,-.433]],.0061,
    {jacket:'insulation',color:m.black,ties:[.146,.508,.79],tags:[[.244,'CCD '+id]]})
}

function cradle(b:Build,x:number,w:number,d:number,z:number){
  const center=z-d*.5
  b.box([x,-.289,center],[w,.013,d],dim,'metal',.005)
  b.box([x,-.274,center-.016],[w-.067,.016,d-.071],0x858983,'metal')
  b.box([x,-.268,center-.016],[w-.054,.007,d-.064],0xbbbdbb,'metal')
  for(const s of sides){
    const u=x+s*(w*.5-.029)
    b.box([u,-.28,center],[.036,.009,d-.014],stainless,'metal')
    for(let i=0;i<4;i++){
      const v=z-.014-(d-.031)*i/3
      b.rod([u,-.277,v],[u,-.265,v],.0065,m.nickel,'metal',6)
    }
    for(let i=0;i<3;i++){
      const q=z-.014-i*.033
      b.box([u,-.252,q],[.043,.046,.006],alu,'metal',.0022)
      screw(b,u,-.241,q+.003,.0032)
    }
  }
}

function circulation(b:Build){
  cradle(b,-.137,.395,.541,-.018)
  b.at([-.137,-.195,-.069],()=>{
    cover(b,[0,0,-.006],.292,.144,.404,0x888b85,'metal',.006)
    cover(b,[0,0,0],.289,.142,.007,0xb3b6b6,'metal',.005)
    studs(b,[0,0,0],.269,.125,false,.0042)
    for(const s of sides){
      grab(b,[s*.134,0,.001],.084,.028,.00345,alu,true)
      for(let j=0;j<3;j++)screw(b,s*.137,(j-1)*.036,0,.00278)
      pumpKnob(b,s*.078,.031,'AQUARIUM '+(s<0?1:2))
      pumpKnob(b,s*.047,-.035,'SHUTOFF '+(s<0?1:2))
    }
    pumpKnob(b,.105,-.014,'BYPASS',false)
    pumpKnob(b,-.012,.032,'DRAIN',false)
    port(b,[-.105,-.011,0],.012,'supply')
    led(b,.019,.014,0,true,0x73fa80,.0035)
    legend(b,[.019,.025,.00053],.022,.006,'PWR','foil')
    for(const j of [0,1])b.at([.146,.029,-.068-j*.067],()=>{
      port(b,[0,0,.001],.015,'hose')
      b.disc([0,0,.02],.0146,.0064,j?0x9f3934:0x1264ad,'paint',10)
    },[0,Math.PI/2,0])
  })
  // A pair of biological filters and the gas exchange manifold
  // sit behind the troughs, connected to the base pump by hardlines.
  for(const s of sides){
    const x=-.137+s*.081
    const z=-.402
    b.rod([x,-.119,z],[x,.024,z],.056,0x8d9286,'metal',20)
    for(const y of [-.112,-.026,.019]){
      b.rod([x,y,z],[x,y+.017,z],.059,m.aluminum,'metal',16)
      b.rod([x,y+.017,z],[x,y+.023,z],.055,m.seal,'rubber',16)
    }
    b.rod([x,.038,z],[x,.056,z],.032,acetal,'paint',14)
    plumbing(b,[[x,.05,z],[x,.078,z],[x,.078,-.332],
      [x-.014*s,.078,-.332],[x-.014*s,cellY,-.332],[x-.014*s,cellY,-.259]],.0074)
    b.box([x,cellY,-.279],[.089,.108,.022],alu,'metal')
  }
  for(const j of [0,1]){
    plumbing(b,[[.052,-.166,-.137-j*.067],[.076,-.166,-.137-j*.067],
      [.076,-.166,-.435-j*.065],[.007,-.166,-.435-j*.065]],.0113,0x919491)
    b.rod([.059,-.166,-.137-j*.067],[.069,-.166,-.137-j*.067],.0162,iron,'metal',7)
  }
  b.box([-.137,-.145,-.494],[.289,.222,.05],0x74766c,'metal')
  b.rod([-.272,.031,-.501],[-.002,.031,-.501],.038,m.aluminum,'metal',16)
  for(let j=0;j<5;j++){
    const x=-.26+.053*j
    b.rod([x,.031,-.501],[x+.014,.031,-.501],.041,dim,'metal',12)
    b.rod([x+.006,.03,-.501],[x+.006,-.037,-.501],.011,stainless,'metal',8)
  }
  for(const s of sides){
    const x=-.137+s*.067
    // Brackets for the hinged LED arrays.
    b.box([x,.107,-.301],[.018,.029,.086],alu,'metal')
    b.rod([x,.101,-.34],[x,-.059,-.325],.011,alu,'metal',8)
    b.rod([x,.11,-.287],[x,.159,-.236],.0071,dim,'metal',8)
    for(const k of sides){
      b.box([x+.048*k,.16,-.202],[.011,.006,.141],alu,'metal')
      b.box([x,.16,-.202+.066*k],[.091,.006,.009],alu,'metal')
      b.rod([x-.015,.16,-.239],[x+.015,.16,-.239],.0086,m.nickel,'metal',9)
    }
    b.box([x,.16,-.239],[.104,.005,.012],dim,'metal')
    b.box([x,.059,-.191],[.108,.021,.157],0x858887,'metal',.003)
    b.box([x,.061,-.188],[.097,.021,.138],stainless,'metal')
    for(const k of sides){
      b.box([x+k*.044,.032,-.185],[.008,.037,.032],alu,'metal')
      screw(b,x+k*.044,.057,-.112,.0031)
    }
    b.box([x,.045,-.189],[.073,.007,.137],0xd7e4f2,'lamp')
    b.box([x,.143,-.25],[.026,.022,.016],0x959895,'metal')
    for(const k of sides)b.rod([x+.01*k,.148,-.251],[x+.01*k,.161,-.239],.0045,alu,'metal',7)
    b.rod([x-.014,.1,-.281],[x+.014,.1,-.281],.0132,iron,'metal',8)
    b.rod([x,.105,-.28],[x,.058,-.251],.009,stainless,'metal',7)
  }
}

function controller(b:Build){
  cradle(b,.263,.31,.449,-.037)
  b.at([.263,-.156,-.084],()=>{
    cover(b,[0,0,-.009],.274,.216,.352,0x8d918c,'metal')
    cover(b,[0,0,-.002],.275,.216,.009,stainless,'metal',.005)
    cover(b,[0,.039,.001],.247,.112,.006,0xaaadac,'metal',.003)
    studs(b,[0,.039,.001],.233,.095,false,.0033)
    studs(b,[0,0,-.002],.261,.201,false,.0041)
    stock(b,[.077,.065,.00158],.065,4)
    legend(b,[-.033,.066,.00153],.128,.015,'AQH CONTROLLER','foil')
    b.detail(()=>{
      for(const s of sides)for(let j=0;j<3;j++){
        screw(b,(j-1)*.081,s*.102,-.002,.0034)
        screw(b,s*.129,(j-1)*.059,-.002,.0034)
      }
    })
    for(let j=0;j<2;j++){
      const y=-.04-.038*j
      for(const s of sides){
        const x=.092*s
        b.box([x,y,.00097],[.028,.034,.005],alu,'metal')
        toggle(b,[x,y,.003],.0059,j===0||s<0,false)
        led(b,x-s*.022,y,-.002,j===0||s>0,0x68ee62,.0041)
        b.detail(()=>legend(b,[x,y+.013,.004],.023,.0064,j?'AIR':'PWR','foil'))
      }
    }
    for(let j=0;j<5;j++){
      const x=.022*(j-2)
      led(b,x,-.049,-.001,j!==1,0x77e674,.003)
      led(b,x,-.082,-.001,j===0||j===4,0x56d960,.003)
      legend(b,[x,-.037,-.00142],.018,.008,['PUMP','HEAT','RUN','FLOW','FAN'][j],'foil')
      legend(b,[x,-.069,-.00142],.019,.007,'CH '+(j+1),'foil')
    }
    for(const s of sides){
      b.at([.138*s,0,-.193],()=>{
        vent(b,[0,-.048,0],.217,.064,true)
        for(let j=0;j<2;j++)dataSocket(b,[.15*(j-.5),.051,0],.066,15)
        stock(b,[0,.004,.001],.096,s)
      },[0,s*Math.PI/2,0])
      b.box([s*.12,-.091,.005],[.016,.047,.013],dim,'metal')
    }
  })
  for(let j=0;j<3;j++){
    const x=.121+.064*j
    const end=.271+.036*j
    const z=-.297-j*.036
    b.at([end,-.049,z],()=>port(b,[0,0,0],.014,'plug',-1),[-Math.PI/2,0,0])
    b.at([x,.271,-.416],()=>port(b,[0,0,0],.014,'plug',1),[Math.PI/2,0,0])
    b.box([x,.285,-.416],[.061,.03,.071],dim,'metal')
    const path:XYZ[]=[[x,.236,-.416],[x+.022,.182,-.419],[.318+.026*j,.156-j*.023,-.436],
      [.386+.018*j,.113-j*.012,-.318],[.32+.036*j,.055-j*.012,z+.046],[end,.023,z],[end,-.013,z]]
    line(b,path,.0074,{jacket:'insulation',color:j===1?m.gun:m.black,ties:[.234,.583,.863],
      tags:[[.39,'J'+(j+14)],[.76,'serial']]})
  }
  for(const s of sides)b.at([.245+s*.038,-.126,-.433],()=>port(b,[0,0,0],.011,'plug'),[0,Math.PI,0])
}

export function aquaticHardware(b:Build){
  circulation(b)
  cell(b,-1)
  cell(b,1)
  controller(b)
}
