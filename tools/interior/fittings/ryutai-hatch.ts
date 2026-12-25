import {Build} from '../mesh'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {rim} from './shell'
import {pad} from './restraints'
import {legend,stock,warning} from './markings'

const pair=[-1,1]
const latchColor=0x8e8a82

// Both of the observation units in JPM1A3 use left hand doors, with
// the hinge knuckles interleaved outside the opening. Dimensions are
// estimates from the widths of the IPU and the two half-rack frames.
export function observationHatch(b:Build,fluid:boolean){
  const h=fluid?.576:.411,front=fluid?.042:.037
  const pivot=-.204,knuckle=.027,catchX=.175
  const name=fluid?'Ryutai cell':'SCOF optics'
  const hinge=h*.318
  b.box([0,0,-.539],[.466,h,.016],m.tungsten,'metal')
  for(const s of pair){
    b.box([s*.212,0,-.263],[.039,h,.53],m.nickel,'metal')
    b.box([0,s*(h*.5-.017),-.262],[.391,.034,.531],m.aluminum,'metal')
    b.box([s*.226,0,-.001],[.013,h,.015],m.shell)
    b.detail(()=>{
      for(let j=-3;j<=3;j++)screw(b,s*.224,j*h*.143,.0065,.0041)
    })
  }
  rim(b,[0,0,.006],.435,h-.004,.012,.027,.011,m.shell,'paint',3)
  rim(b,[0,0,.01],.395,h-.037,.012,.009,.009,m.seal,'rubber',4)
  for(const s of pair){
    const y=s*hinge
    b.box([pivot,y,.008],[.018,.085,.009],m.aluminum,'metal')
    for(const k of pair){
      const ay=y+.032*k
      b.box([pivot,ay,.019],[.012,.017,.015],m.nickel,'metal')
      b.rod([pivot,ay-.009,knuckle],[pivot,ay+.009,knuckle],.0072,m.silver,'machined',12)
    }
    cover(b,[.211,y,.019],.027,.057,.014,m.nickel,'metal',.004)
    studs(b,[.211,y,.019],.017,.043,true,.0029)
    b.rod([.207,y-.012,.021],[.207,y+.012,.021],.006,m.tungsten,'metal',9)
  }
  b.part({name,labels:fluid?['Open FPEF','Close FPEF']:['Open optics','Close optics'],
    pivot:[pivot,0,knuckle],axis:[0,1,0],angle:-1.599,shift:[0,0,0],seconds:fluid?.91:.74},d=>{
    cover(d,[0,0,front],.388,h-.031,front-.014,fluid?0xd5d2c9:0xdad3c3)
    for(const s of pair){
      const y=s*hinge
      d.rod([pivot,y-.021,knuckle],[pivot,y+.021,knuckle],.0083,m.aluminum,'metal',14)
      d.box([-.179,y,.028],[.055,.037,.013],m.nickel,'metal')
      d.box([-.168,y,front+.002],[.047,.036,.005],m.silver,'metal')
      for(const k of pair)screw(d,-.168+.013*k,y,front+.0045,.0042)
      d.box([catchX-.014,y,front+.0015],[.05,.08,.005],m.aluminum,'metal')
      d.box([catchX-.012,y,front+.009],[.042,.033,.014],latchColor,'metal')
      d.rod([catchX-.023,y-.018,front+.021],[catchX-.023,y+.018,front+.021],.007,m.silver,'machined')
      d.box([catchX-.017,y+.016*s,front+.022],[.031,.052,.007],latchColor,'metal')
      d.box([catchX-.017,y+.039*s,front+.027],[.03,.008,.01],m.silver,'metal')
      screw(d,catchX-.016,y-.031*s,front+.004,.0034)
      for(let j=-2;j<=2;j++)screw(d,j*.079,s*(h*.5-.026),front,.0034)
    }
    d.at([0,0,.014],()=>{
      rim(d,[0,0,.0017],.373,h-.058,.01,.009,.006,0x939087,'metal',3)
      cover(d,[0,0,.0012],.334,h-.094,.0037,m.deck)
      for(const k of pair){
        d.box([k*.134,0,.0022],[.017,h-.121,.0023],m.aluminum,'metal')
        for(const s of pair)screw(d,k*.134,s*(h*.5-.078),.0033,.003)
      }
      legend(d,[0,.057,.00173],.155,.017,fluid?'FPEF / JPM1A3':'SCOF / JPM1A3')
      warning(d,[.001,-.029,.00175],.101,'impact')
    },[0,Math.PI,0])
    if(fluid){
      for(const s of pair)for(let j=-1;j<=1;j++){
        const x=s*.115,y=.164*j-.042
        pad(d,[x,y,front],.07,.033,0x72726a)
        pad(d,[x,y,front+.0036],.064,.027,0xdcdace)
      }
      legend(d,[-.06,.21,front+.00058],.158,.034,'FPEF')
      legend(d,[-.059,.185,front+.00059],.173,.016,'Fluid Physics Experiment Facility')
      stock(d,[.096,.202,front+.00059],.079,18)
      grab(d,[.159,0,front],.154,.032,.0062,m.aluminum,true)
      cover(d,[.005,-.078,front+.0066],.167,.103,.006,0xe5e4db,'soft',.002)
      legend(d,[.005,-.055,front+.0071],.147,.036,'Do NOT touch','dark')
      legend(d,[.005,-.094,front+.0072],.141,.031,'Ryutai rack','dark')
      d.at([-.039,-.026,front+.008],()=>d.box([0,0,0],[.078,.022,.002],0xc9b883,'soft'),[0,0,.122])
    }else{
      cover(d,[.048,.016,front+.0025],.118,.102,.0028,0x88867e,'metal')
      studs(d,[.048,.016,front+.0026],.099,.086,false,.0026)
      legend(d,[-.07,.046,front+.00065],.089,.017,'SCOF')
      stock(d,[-.069,.019,front+.00062],.078,19)
      pad(d,[-.114,.115,front],.066,.031)
      for(const s of pair){
        const y=.117*s
        d.box([-.139,y,front+.006],[.058,.063,.012],m.aluminum,'metal')
        d.box([-.138,y,front+.013],[.045,.05,.009],m.gun,'rubber')
        d.box([-.158,y,front+.02],[.008,.049,.023],m.silver,'metal')
      }
      legend(d,[0,.149,front+.00066],.183,.016,'CRYSTAL OBSERVATION')
      legend(d,[.105,-.151,front+.00066],.049,.011,'LOCK')
    }
  })
  b.light([-.092,.113,-.172],.029,[1,.934,.82])
  return name
}
