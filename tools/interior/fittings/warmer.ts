import {Build,Random,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw} from './mechanical'
import {inscription,legend,stock} from './markings'
import {rim} from './shell'
import {pad} from './restraints'

const sides=[-1,1],enamel=0xe3e2da,phenolic=0x9e8153
const slots=[-.132,-.044,.044,.132]

// Foil packages held between heater plates in ISS059-E-006478. The
// crimped overhang has a common edge on the front and back sheets.
function packet(b:Build,r:Random,x:number){
  const c=r.pick([0xcdc9bd,0xb3aea3,0xcecac5,0xbebcbb])
  const w=r.range(.061,.081),d=r.range(.077,.103)
  const u=r.range(-.013,.014),offset=r.range(-.114,-.105),twist=r.range(-.082,.079)
  const ny=14,nz=13,phase=r.range(0,Math.PI)
  const grid:XYZ[][]=[]
  for(let i=0;i<=ny;i++){
    const y=i*2/ny-1
    const row:XYZ[]=[]
    for(let j=0;j<2*nz;j++){
      const t=(j>nz?2*nz-j:j)*2/nz-1
      const body=(1-t**6)*(1-y**8)
      const fold=body*(.011+.0027*Math.cos(y*25+t*7+phase)+r.range(-.0021,.0017))
      const flange=.0029*Math.sin(y*23+t*5)+.00185*Math.cos(y*10-t*12+phase)
      row.push([x+flange+(j>=nz?fold:-fold)+t*twist*.049,
        u+y*w+.0019*Math.cos(t*28+phase),offset+d*t+.0025*Math.cos(25*y+t*6)])
    }
    grid.push(row)
  }
  b.loft(grid,c,'metal')
}

function heater(b:Build,id:number){
  const r=new Random(8759+id*31)
  cover(b,[0,0,-.241],.401,.256,.016,m.iron,'metal')
  rim(b,[0,0,-.001],.424,.278,.019,.022,.247,m.tungsten,'metal',4)
  rim(b,[0,0,.004],.42,.285,.019,.017,.012,m.aluminum,'machined',5)
  rim(b,[0,0,.006],.399,.259,.016,.006,.01,m.seal,'rubber',4)
  for(const [i,x] of slots.entries()){
    // A thin hinge pin runs the depth of each heater plate.
    const side=i===3||i===1?-1:1
    const panel=x-side*.014
    b.box([panel,0,-.122],[.004,.217,.22],m.nickel,'metal')
    for(const s of sides){
      b.box([panel,.108*s,-.123],[.011,.011,.234],m.silver,'metal')
      b.box([panel,.109*s,-.022],[.014,.02,.02],phenolic,'polymer',.002)
      b.disc([panel,.108*s,-.009],.0036,.009,m.nickel,'metal',10)
    }
    if((i+id)%4!==0)packet(b,r,x+side*.004)
    const mate=panel+side*.036
    b.box([mate,0,-.136],[.003,.177,.186],m.gun,'anodized')
    for(let j=0;j<4;j++){
      const y=(j-1.5)*.036
      b.box([mate,y,-.097],[.008,.018,.135],phenolic,'polymer',.004)
    }
    b.detail(()=>{
      inscription(b,[x,.134,.005],.018,.012,['*'+'ABCD'[i]],m.shell)
      for(let j=0;j<4;j++){
        const u=x+side*.018
        b.rod([u,.103,-.019-j*.042],[u,.113,-.017-j*.042],.003,m.aluminum,'metal',6)
      }
    })
  }
}

function bank(b:Build,id:number){
  cover(b,[.243,0,.005],.058,.294,.211,enamel,'paint')
  b.disc([.242,.104,.011],.0087,.012,m.gun,'anodized',12)
  for(const s of sides){
    screw(b,.243+s*.017,.134,.005,.004)
    screw(b,.243+s*.017,-.134,.005,.004)
    b.disc([.243+s*.012,.083,.011],.006,.01,m.nickel,'metal',6)
    b.disc([.243+s*.012,.083,.016],.0044,.005,m.seal,'rubber',10)
  }
  b.detail(()=>inscription(b,[.243,.12,.006],.027,.009,['2.5 A'],enamel))
  for(let i=0;i<4;i++){
    const y=.039-i*.046,on=id===2&&i!==2
    cover(b,[.243,y,.009],.045,.026,.005,m.nickel,'metal',.003)
    for(const s of sides)grab(b,[.243+s*.016,y,.009],.019,.023,.0022,m.silver,true)
    b.disc([.243,y,.014],.008,.012,m.tungsten,'machined',6)
    b.rod([.243,y,.018],[.243,y+(on?.008:-.008),.034],.0028,m.silver,'metal')
    led(b,.235,y+.022,.005,on,0xb5cf2f,.0046)
    led(b,.253,y+.022,.005,false,0xc74d20,.0036)
    b.detail(()=>inscription(b,[.265,y,.01],.007,.012,['*'+'ABCD'[i]],m.shell))
  }
}

function door(b:Build,id:number){
  b.part({name:'Food warmer '+id,pivot:[0,-.131,.038],axis:[1,0,0],angle:1.584,
    seconds:.85,shift:[0,0,0],labels:['Open warmer','Close warmer']},d=>{
    cover(d,[0,.003,.027],.412,.253,.019,enamel,'paint',.012)
    cover(d,[0,.003,.015],.364,.212,.013,m.aluminum,'metal',.012)
    rim(d,[0,.003,.01],.383,.23,.016,.008,.009,0x625c53,'rubber')
    grab(d,[0,.094,.027],.216,.041,.0054,m.silver)
    for(const s of sides){
      const u=s*.126
      d.rod([u-.013,-.131,.038],[u+.013,-.131,.038],.0058,m.nickel,'machined',12)
      d.box([u,-.119,.032],[.022,.023,.01],m.silver,'metal')
      for(const t of sides){
        screw(d,u+.006*t,-.114,.037,.0035)
        screw(d,s*.19,t*.102,.027,.0031)
      }
      pad(d,[s*.127,s*.027,.027],.054,.029,m.tape)
    }
    pad(d,[0,.003,.027],.048,.045,0xddd9cc)
    stock(d,[-.156,.077,.0276],.067,11+id)
    legend(d,[-.12,-.088,.0277],.118,.018,'FOOD WARMER','foil')
    if(id===1){
      // A small pair of stainless scissors secured by a fabric loop.
      d.at([.124,.027,.033],()=>{
        for(const s of sides){
          d.hoop([s*.012,.006,.004*s],.011,.0018,m.tungsten,'metal',16)
          d.rod([s*.01,-.003,.003*s],[0,-.031,.002*s],.0021,m.iron)
          d.rod([0,-.03,.002*s],[-s*.004,-.072,.001*s],.0021,m.silver)
        }
        d.disc([0,-.03,.002],.0038,.009,m.aluminum)
        d.box([0,.011,.009],[.044,.009,.004],m.shell,'soft')
      },[0,0,.46])
    }
  })
}

export function warmer(b:Build,id:number){
  b.fitting('Food warmer '+id,[id===1?-.284:.222,-.141,.189],.493,.294,()=>{
    heater(b,id)
    bank(b,id)
    cover(b,[-.216,0,0],.01,.294,.265,m.silver,'metal',.003)
    for(const s of sides){
      const x=s*.126
      for(const t of sides){
        const u=x+t*.019
        b.rod([u-.005,-.131,.038],[u+.005,-.131,.038],.0057,m.silver,'machined',10)
        b.box([u,-.137,.021],[.009,.014,.034],m.nickel,'metal')
      }
      b.box([0,s*.144,-.105],[.425,.007,.219],m.tungsten,'metal')
    }
    door(b,id)
  })
}
