import {Build,Random,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,grab,led,metal as m,screw} from './mechanical'
import {stock,warning,inscription} from './markings'
import {rim} from './shell'
import {pad,webbing} from './restraints'
import {port} from './ports'
import {line} from './lines'
import {ration} from './rations'

const sides=[-1,1],white=0xdeddd5,casework=0xc3c4be,hinge=0x302d28

// Two separate cold lockers above the left food warmer. Coordinates are
// relative to the front of the cabinet and the centreline of its door.
export function fridge(b:Build,id:number){
  const x=.033
  b.fitting('FRIDGE '+id,[-.253+x,.475-(id-1)*.308,.182],.495,.299,()=>{
    b.box([-x,0,-.11],[.493,.298,.014],m.iron,'metal')
    cover(b,[-.234,0,0],.091,.296,.109,casework,'paint',.007)
    cover(b,[.1975,0,0],.034,.296,.108,casework,'paint',.006)
    for(const s of sides){
      cover(b,[-.004,.131*s,0],.374,.034,.108,casework,'paint',.004)
      for(const u of [-.269,.202])screw(b,u,.135*s,0,.0059)
    }
    // Lined recess with stepped insulation and double compression seal.
    cover(b,[0,0,-.098],.382,.24,.009,m.aluminum,'metal')
    rim(b,[0,0,-.003],.389,.247,.027,.025,.103,m.nickel,'metal')
    rim(b,[0,0,.004],.38,.237,.023,.019,.013,casework,'paint')
    rim(b,[0,0,.007],.356,.219,.018,.007,.01,0x646054,'rubber')
    rim(b,[0,0,.008],.338,.201,.013,.006,.011,0x363334,'rubber')
    for(const s of sides){
      const u=s*.129
      b.box([u,-.135,.003],[.046,.021,.009],hinge,'anodized')
      for(const side of sides){
        const a=u+.017*side
        b.box([a,-.13,.024],[.01,.018,.038],hinge,'anodized')
        b.rod([a-.005,-.13,.044],[a+.005,-.13,.044],.0064,hinge,'anodized',13)
        screw(b,u+.009*side,-.135,.007,.0034)
      }
      pad(b,[s*.174,.133,0],.035,.016)
    }
    refrigeration(b,id)
    chilledFood(b,id)
    lid(b,id)
  })
}

function refrigeration(b:Build,id:number){
  const u=-.23
  for(const s of sides){
    const at:XYZ=[u,.081+s*.029,0],x=id===1?-.15+s*.034:-.035+s*.036
    port(b,at,.015,'plug',-1)
    const top=id===1?.212:.562
    const d=s>0?.098:.076
    const route:XYZ[]=[[u,at[1],.039],[-.259,at[1]+.001,d],[-.288,at[1]+.063,d+.033]]
    if(id===2)route.push([-.336,.201,.136],[-.339,.421,.124])
    route.push([-.294,top-.06,.103],[x-.071,top-.003,.116],[x,top,.058])
    line(b,route,s>0?.0062:.0051,{jacket:'loom',color:s>0?m.ceramic:m.tungsten,
      ties:id===1?[.54]:[.31,.63],tags:[[.72,'serial']],index:13+id*3+s})
    port(b,[x,top,.013],.016,'plug')
  }
  cover(b,[u,-.032,.005],.06,.102,.007,m.seal,'rubber',.002)
  cover(b,[u,-.032,.0066],.053,.095,.003,0x191b22,'instrumentGlass',.002)
  led(b,u,-.101,.001,true,0x73cb34,.0058)
  b.disc([u,-.124,.007],.006,.016,m.black,'polymer',12)
  for(const sign of sides)grab(b,[u+sign*.014,-.118,0],.029,.023,.0026,m.aluminum,true)
  b.detail(()=>{
    inscription(b,[u,-.091,.00067],.043,.008,['*POWER'],casework)
    inscription(b,[u+.046,.079,.00073],.02,.02,['J2','J1'],casework)
    for(const s of sides)screw(b,u+s*.03,-.114,.0002,.0034)
  })
}

function chilledFood(b:Build,id:number){
  const r=new Random(7074+id)
  for(const s of sides){
    // Between two rails a short elastic retainer keeps the cold packs
    // secured when the crew pulls down the insulated door.
    b.box([s*.157,0,-.05],[.015,.186,.084],m.aluminum,'metal',.004)
    cover(b,[s*.154,-.012,-.001],.016,.046,.014,m.silver,'metal')
    screw(b,s*.154,-.012,-.001,.0038)
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*.097
    for(let layer=0;layer<2;layer++){
      const type=[2,4,7,6,2,3,5,7][(i*2+layer+id*3)%8]
      const scale=type<2?.52:.642
      ration(b,r,[x,r.range(-.016,.009),-.085+layer*.039],[.079,.062*i-.02,r.range(-.073,.08)],type,scale)
    }
  }
  webbing(b,[0,-.012,-.003],.301,.028,.03,0x435770,.004)
}

function doorMarkings(d:Build,id:number,z:number){
  d.decal([-.095,.057,z],.164,.054,tile('Galley FRIDGE card',365,120,g=>{
    g.fillStyle='#edece4';g.fillRect(0,0,365,120)
    g.fillStyle='#232322'
    g.font='bold 30px Helvetica';g.fillText('FRIDGE',9,31)
    g.fillRect(9,38,345,2)
    g.font='bold 13px Helvetica'
    g.fillText('Freezer Refrigerator Incubator Device for Galley and Experimentation',9,57,346)
    g.font='11px Helvetica';g.fillText('ISS   /   Cold stowage',9,94)
    g.fillText('BioServe Space Technologies',9,109)
  }))
  stock(d,[-.048,.042,z+.00041],.051,18+id)
  warning(d,[.04,.07,z],.084,'cold')
  pad(d,[-.11,-.038,z],.05,.026,m.tape)
  pad(d,[.101,.016,z],.052,.026,m.tape)
  d.disc([-.042,-.079,z+.00053],.008,.0012,0x5d929c,'paint',15)
  inscription(d,[.1,-.066,z],.126,.052,['*BioServe','SPACE TECHNOLOGIES'],0xe9e9e2)
  if(id===2){
    d.at([-.092,.009,z],()=>{
      d.box([0,0,.0008],[.163,.022,.002],0xd58b24,'soft')
      d.decal([0,0,.0023],.156,.017,tile('Refrigerator tape',240,29,g=>{
        g.fillStyle='#d8922c';g.fillRect(0,0,240,29)
        g.fillStyle='#221b13';g.font='italic bold 20px Georgia'
        g.fillText('Refrigerator mode only',6,22,224)
      }))
    },[0,0,.042])
    d.box([-.11,-.038,z+.007],[.023,.038,.007],m.aluminum,'metal',.002)
    for(const s of sides)d.rod([-.124,-.038+s*.018,z+.011],[-.096,-.038+s*.018,z+.011],.003,m.silver)
  }
}

function lid(b:Build,id:number){
  b.part({name:'FRIDGE '+id,pivot:[0,-.13,.044],axis:[1,0,0],angle:1.58,
    seconds:.93,shift:[0,0,0],labels:['Open fridge','Close fridge']},d=>{
    cover(d,[0,.003,.034],.372,.238,.021,white,'paint',.012)
    cover(d,[0,.003,.015],.309,.177,.007,m.silver,'metal',.013)
    rim(d,[0,.003,.018],.33,.197,.014,.008,.008,0xa6a89d,'rubber')
    for(const s of sides){
      const u=s*.129
      d.rod([u-.011,-.13,.044],[u+.011,-.13,.044],.0061,m.nickel,'machined',14)
      d.box([u,-.116,.038],[.019,.029,.01],hinge,'anodized')
      d.box([u,-.106,.039],[.041,.017,.011],hinge,'anodized')
      for(const t of sides)screw(d,u+.011*t,-.105,.044,.0033)
      d.disc([u,.106,.041],.0138,.015,m.aluminum,'machined',24)
      d.box([u-.007,.106,.049],[.016,.0026,.0016],m.seal,'rubber')
      inscription(d,[u,.086,.03462],.038,.006,['UNLOCK'],white)
      inscription(d,[u-.034,.106,.03462],.038,.008,['LOCKED'],white)
      for(const k of [-2,-1,0,1,2])screw(d,.174*s,k*.034,.034,.0029)
      for(const k of [-1,0,1])d.at([.102*k,.078*s,.008],()=>screw(d,0,0,0,.0029),[0,Math.PI,0])
    }
    grab(d,[0,.106,.034],.111,.029,.0049,m.silver)
    doorMarkings(d,id,.03462)
  })
}
