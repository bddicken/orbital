import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {annulus} from './rings'
import {polygon,stamp} from './punch'
import {legend,stock} from './markings'
import {webbing} from './restraints'

const sides=[-1,1]

export function driver(b:Build,p:XYZ,angle:number,rubber:Paint=m.black){
  b.at(p,()=>{
    b.rod([-.065,0,0],[0,0,0],.0089,rubber,'rubber',10)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,y=.0086*Math.sin(a),z=.0086*Math.cos(a)
      b.rod([-.057,y,z],[-.012,y,z],.0017,m.tungsten,'rubber',6)
    }
    b.rod([-.006,0,0],[.006,0,0],.0063,m.nickel,'metal',8)
    b.rod([.003,0,0],[.062,0,0],.0023,m.silver,'metal',8)
    b.rod([.061,0,0],[.069,0,0],.00168,m.iron,'metal',5)
    b.rod([-.068,0,0],[-.062,0,0],.00962,0x526785,'rubber')
    b.disc([-.056,0,.009],.0024,.002,m.blue,'paint',6)
  },[0,0,angle])
}

// The two joined halves use opposite offsets in depth like a real
// crossed linkage. Model a short tapered nose with milled inner teeth.
export function pliers(b:Build,p:XYZ,angle:number,grip:Paint=m.red){
  b.at(p,()=>{
    for(const s of sides){
      const z=s*.0022
      const profile=[[.052,.0009],[.052,.005],[.02,.0075],[.01,.012],[0,.014],
        [-.015,.004],[-.036,-.008],[-.035,-.015],[-.006,-.009],[.011,-.003],[.019,.0009]]
      stamp(b,polygon(profile.map(([x,y])=>[x,s*y])),z+.0021,.0042,m.nickel,'metal')
      const bend:XYZ[]=[[-.021,-.006*s,z],[-.042,-.013*s,z],[-.071,-.019*s,z],[-.097,-.018*s,z]]
      b.cable(bend,.0066,grip,'rubber',10,8)
      b.rod(bend[0],[-.027,-.008*s,z],.0071,m.gun,'rubber',8)
      for(let j=0;j<9;j++)b.box([.0216+j*.00347,.0008*s,z],[.00165,.0016,.0034],m.iron,'metal')
    }
    b.disc([0,0,.0001],.0088,.0118,m.silver,'metal',13)
    screw(b,0,0,.006,.0052)
  },[0,0,angle])
}

export function spanner(b:Build,p:XYZ,length:number,angle:number){
  b.at(p,()=>{
    const x=length/2-.013
    annulus(b,[-x,0,.0026],.011,.0063,.0052,m.aluminum,'metal',12)
    cover(b,[.001,0,.0023],2*x-.013,.011,.0046,m.aluminum,'metal',.002)
    b.box([0,0,.00245],[length*.433,.007,.0006],m.nickel,'metal')
    legend(b,[0,0,.00292],.024,.005,'8 mm','foil')
    b.at([x,0,0],()=>{
      const jaw=[[-.013,.004],[-.007,.012],[.003,.013],[.012,.007],[.012,.005],
        [-.001,.005],[-.005,0],[-.001,-.005],[.012,-.005],[.012,-.007],
        [.004,-.013],[-.007,-.012],[-.013,-.004]]
      stamp(b,polygon(jaw),.0034,.0068,m.silver)
    },[0,0,.215])
  },[0,0,angle])
}

export function smallKit(b:Build){
  cover(b,[0,0,0],.174,.112,.006,m.ceramic,'soft')
  spanner(b,[.011,.034,.005],.137,.012)
  driver(b,[-.012,-.0007,.011],-.009,0x384249)
  for(const s of sides)webbing(b,[s*.035,.018,.023],.065,.011,Math.PI*.5,m.tape,.003)
  for(let i=0;i<6;i++){
    const x=.013+.0127*i
    b.at([x,-.035,.006],()=>{
      b.rod([0,-.008,0],[0,.007,0],.005,m.nickel,'metal',8)
      b.rod([0,.007,0],[0,.014,0],.003,m.tungsten,'metal',6)
    })
  }
  b.box([.045,-.038,.01],[.085,.011,.012],0x36577a,'rubber')
  stock(b,[-.041,-.035,.0006],.069,13)
}
