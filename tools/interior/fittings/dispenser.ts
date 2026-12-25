import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,grab,led,metal as m,screw} from './mechanical'
import {inscription,stock,warning} from './markings'
import {pad} from './restraints'
import {port} from './ports'
import {rim} from './shell'
import {turned} from './rings'
import {line} from './lines'

const sides=[-1,1],enamel=0xe2dfd2,black=0x252122,ink=0x2d2a28
// Reference NASA 20080013432, figs 4 and 8. The rehydration fixture
// and grab handles follow the later configuration in ISS071-E-051169.
export function dispenser(b:Build){
  b.fitting('Potable water',[.253,.321,.202],.495,.605,()=>{
    cover(b,[0,0,-.004],.496,.604,.092,m.iron,'metal')
    cover(b,[0,0,0],.49,.6,.015,enamel,'paint',.008)
    for(const s of sides){
      for(const t of sides){
        const x=.227*s,y=.282*t
        cover(b,[x,y,.004],.034,.033,.006,m.aluminum,'metal',.006)
        b.disc([x,y,.006],.012,.006,m.tungsten,'metal',18)
        screw(b,x,y,.009,.0082)
        b.disc([s*.137,t*.27,.0009],.008,.002,m.seal,'rubber',12)
      }
      grab(b,[s*.229,-.142,.0001],.176,.046,.009,m.silver,true)
      pad(b,[s*.201,.002,0],.03,.019,m.tape)
      pad(b,[s*.072,-.28,0],.026,.023)
      b.detail(()=>{
        for(const y of [-.242,-.102,-.028,.071,.195,.243])
          screw(b,s*.204,y,0,.0043)
      })
    }
    inscription(b,[-.034,.279,.0007],.211,.019,['*POTABLE WATER DISPENSER'],enamel)
    stock(b,[.111,.279,.00072],.049,9)
    inlet(b)
    selector(b)
    adapter(b)
    flush(b)
  })
}

function inlet(b:Build){
  const p:XYZ=[.158,.225,0]
  port(b,p,.023,'hose',-1)
  line(b,[[p[0],p[1],.068],[.178,.225,.13],[.202,.282,.148],[.162,.375,.09],[.143,.41,.056]],
    .011,{color:0x858984,jacket:'braid',sleeves:[[.32,.138,m.ceramic]],ties:[.512]})
  port(b,[.143,.41,-.007],.021,'hose')
  port(b,[.18,.115,0],.024,'blank',-1)
  for(const s of sides){
    const x=-.144+s*.035
    port(b,[x,.234,0],.013,'plug',s)
    line(b,[[x,.234,.034],[x,.246,.079],[x-.017,.329,.076],[x-.045,.392,.052]],
      .0052,{jacket:'loom',color:s>0?m.shell:m.tungsten,ties:[.26],index:8+s})
    port(b,[x-.045,.392,-.007],.019,'plug',s)
  }
  inscription(b,[.097,.218,.00073],.052,.024,['*WATER','INLET'],enamel)
  inscription(b,[.121,.112,.00073],.049,.028,['AUX. WATER','OUTLET'],enamel)
  b.detail(()=>{
    for(const s of sides){
      const u=-.144+s*.035
      inscription(b,[u,.201,.0008],.061,.009,[s===1?'J2   DATA':'J1   POWER'],enamel)
    }
    inscription(b,[-.116,.152,.00072],.046,.011,['*POWER'],enamel)
    for(const x of [-.202,-.16])grab(b,[x,.149,0],.027,.024,.0025,m.nickel,true)
  })
  b.disc([-.18,.149,.004],.008,.009,m.aluminum,'metal',6)
  b.rod([-.18,.149,.006],[-.18,.155,.026],.0036,m.nickel,'machined')
  led(b,-.18,.179,.0001,true,0xbfbb19,.0044)
  led(b,-.203,.053,.0001,false,0xffab12,.0046)
  inscription(b,[-.195,.035,.00062],.035,.019,['REPLACE','FILTER'],enamel)
}

function key(b:Build,x:number,y:number,size:number,tint:number){
  cover(b,[x,y,.014],size*1.33,size*1.29,.015,black,'polymer',.003)
  cover(b,[x,y,.017],size,size,.006,tint,'polymer',.002)
  for(const sign of sides){
    b.box([x+.795*sign*size,y,.002],[size*.32,size*.827,.005],m.gun,'metal')
    screw(b,x+sign*size*.802,y,.004,.0028)
  }
}

function selector(b:Build){
  // Manual valve, backing plate and mode markings.
  b.at([.017,.121,.0002],()=>{
    turned(b,[0,0,0],[[.066,0],[.066,.006],[.063,.009],[.017,.009],[.017,0]],black,'anodized',46)
    b.disc([0,0,.015],.021,.028,m.iron,'machined')
    b.box([0,.039,.035],[.024,.157,.025],black,'polymer',.007)
    b.box([0,0,.049],[.024,.018,.006],m.seal,'rubber',.003)
    screw(b,0,0,.052,.004)
    b.detail(()=>{
      for(const s of sides){
        b.box([s*.006,-.026,.048],[.002,.015,.002],m.ceramic,'paint')
        b.rod([s*.008,-.028,.049],[0,-.035,.049],.00145,m.ceramic,'paint')
        b.box([0,s*.062,.009],[.002,.009,.001],m.silver)
      }
      for(const path of [[[-.11,.028,0],[-.081,.028,0],[-.081,.019,0],[-.061,.019,0]],
        [[0,-.062,0],[0,-.088,0],[.082,-.088,0],[.082,-.1,0]],
        [[.021,.06,0],[.021,.103,0],[.059,.103,0]]]){
        for(let i=1;i<path.length;i++){
          b.rod(path[i-1] as XYZ,path[i] as XYZ,.00116,ink,'paint',5)
        }
      }
    })
  })
  inscription(b,[-.078,.137,.00072],.041,.015,['FLUSH','WATER'],enamel)
  b.at([-.114,.057,.00056],()=>{
    const card=tile('Water volume',191,152,g=>{
      g.fillStyle='#fff';g.fillRect(0,0,191,152)
      g.fillStyle='#222';g.textAlign='center';g.font='bold 14px Helvetica'
      for(let i=0;i<10;i++){
        const a=2.67+i*.447,c=Math.cos(a),s=Math.sin(a)
        g.fillText(String(25+i*25),95+c*74,86+s*69,34)
        g.save();g.translate(95,82);g.rotate(a)
        g.fillRect(21,-1.3,33,2.6);g.restore()
      }
      g.fillText('WATER DISPENSE',95,138,156);g.fillText('VOLUME (mL)',95,151,140)
    })
    b.decal([0,0,0],.098,.083,card,enamel)
    b.disc([0,-.004,.012],.015,.024,black,'anodized',24)
    b.at([0,-.004,.024],()=>{
      cover(b,[0,0,.008],.044,.012,.013,m.seal,'polymer',.004)
      b.box([.011,0,.008],[.018,.0015,.0015],m.ceramic)
    },[0,0,.644])
  })
  for(const s of sides){
    const u=-.112+s*.034
    key(b,u,-.041,.029,s>0?0x1973ae:m.ceramic)
    inscription(b,[u,-.075,.0007],.05,.019,['*DISPENSE',s>0?'AMBIENT':'HOT'],enamel)
  }
}

function adapter(b:Build){
  const steel=0x746e62
  inscription(b,[.099,.01,.00072],.079,.019,['*REHYDRATION','STATION'],enamel)
  b.at([.096,-.136,0],()=>{
    cover(b,[0,0,.003],.154,.255,.005,steel,'metal',.011)
    rim(b,[0,.002,.019],.126,.203,.014,.011,.016,0x46423b,'anodized')
    cover(b,[0,.057,.025],.117,.074,.012,m.iron,'anodized')
    cover(b,[0,-.052,.005],.09,.086,.004,enamel,'paint')
    for(const s of sides){
      for(const t of sides){
        screw(b,s*.066,t*.113,.003,.0044)
        const x=.041*s,y=.057+t*.023
        b.disc([x,y,.029],.008,.011,m.seal,'anodized',16)
        screw(b,x,y,.035,.005,true)
      }
      // Narrower rectangular-section grips on the adapter itself.
      const u=.061*s
      b.box([u,-.045,.064],[.013,.129,.012],m.aluminum,'metal',.004)
      for(const t of sides){
        const y=-.045+.062*t
        b.box([u,y,.041],[.013,.012,.051],m.silver,'metal',.003)
        b.box([u,y,.013],[.023,.023,.016],m.iron,'metal',.003)
        screw(b,u,y,.066,.0035)
      }
    }
    turned(b,[0,.056,.025],[[.013,0],[.012,.004],[.008,.007],[.004,.006],[.004,0]],m.gun,'metal',20)
    b.disc([0,.056,.0256],.004,.0014,m.black,'rubber')
    b.box([0,.003,.032],[.112,.01,.039],0x363331,'anodized',.003)
    b.disc([0,-.052,.013],.009,.017,m.tungsten,'metal',8)
    b.rod([0,-.052,.02],[-.011,-.046,.036],.0034,m.silver,'metal')
    b.disc([.032,-.052,.0063],.0034,.0034,m.iron)
    b.detail(()=>{
      inscription(b,[.008,-.078,.006],.045,.01,['DISPENSE'],enamel)
      b.cable([[.062,-.004,.061],[.073,-.014,.09],[.111,-.02,.117],[.15,.031,.062],[.13,.073,.044]],
        .00142,0xe5d3b0,'braid',24,6)
    })
  })
}

function flush(b:Build){
  b.at([-.108,-.174,0],()=>{
    cover(b,[0,0,.002],.187,.126,.003,m.bone,'paint')
    warning(b,[.046,.036,.003],.076,'hot')
    for(const s of sides){
      key(b,.047+s*.018,-.007,.022,0xdba32c)
      inscription(b,[.047+s*.018,-.034,.0027],.032,.015,['FLUSH',s>0?'AMB':'HOT'],m.bone)
      b.box([s*.067,.075,.006],[.028,.018,.012],m.nickel,'metal',.002)
      b.rod([.067*s-.013,.065,.017],[.067*s+.013,.065,.017],.0048,m.silver,'machined',12)
      screw(b,.067*s,.075,.012,.0038)
    }
    b.disc([-.047,0,.013],.014,.024,m.seal,'polymer')
    b.box([-.047,.003,.024],[.004,.031,.006],m.tungsten,'metal')
    inscription(b,[-.046,.029,.003],.062,.012,['OFF      FLUSH'],m.bone)
    inscription(b,[0,-.056,.0028],.12,.012,['*FLUSH CONTROLS'],m.bone)
    rim(b,[0,0,.031],.184,.13,.008,.012,.006,enamel,'paint')
    b.box([0,0,.028],[.164,.109,.002],0xf8f9f5,'instrumentGlass')
    for(const s of sides)b.box([s*.067,.057,.021],[.02,.021,.018],m.nickel,'metal')
    b.disc([0,-.068,.031],.008,.021,m.seal,'rubber',16)
  })
}
