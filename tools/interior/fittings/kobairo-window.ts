import {Path} from 'three'
import {Build,TAU,type XYZ} from '../mesh'
import {grab,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {rim,roundRect} from './shell'
import {polygon,stamp} from './punch'
import {annulus} from './rings'
import {line,plumbing} from './lines'
import {port} from './ports'

const black=0x1d2127,dark=0x23292e,alu=0xabaea9,pair=[-1,1]
const xPane=-.026,yPane=.079

function sightGlass(d:Build){
  const path=polygon(roundRect(.363,.669,.063,0,9))
  const clear=roundRect(.078,.294,.0387,0,10)
  const cut=new Path()
  for(const [i,[x,y]] of clear.toReversed().entries()){
    if(i===0)cut.moveTo(x+xPane,y+yPane)
    else cut.lineTo(x+xPane,y+yPane)
  }
  cut.closePath()
  path.holes.push(cut)
  stamp(d,path,.027,.024,black,'metal')
  rim(d,[0,0,.028],.365,.671,.064,.0075,.026,dark,'metal',9)
  d.at([xPane,yPane,0],()=>{
    rim(d,[0,0,.034],.118,.333,.058,.022,.012,dark,'metal',9)
    rim(d,[0,0,.029],.077,.292,.038,.005,.021,alu,'metal',9)
    rim(d,[0,0,.016],.068,.285,.034,.004,.012,m.tungsten,'rubber',7)
    stamp(d,polygon(clear),.012,.006,0xb6d0d9,'instrumentGlass',8)
    for(const s of pair){
      for(let j=-2;j<=2;j++)screw(d,.049*s,.052*j,.034,.0042)
      for(let j=-1;j<=1;j++){
        const a=j*.786
        screw(d,.049*Math.sin(a),s*(.108+.049*Math.cos(a)),.034,.00387)
      }
    }
  })
  d.at([0,0,.003],()=>{
    rim(d,[0,0,.003],.347,.652,.06,.013,.006,m.nickel,'metal')
    rim(d,[0,0,.0046],.321,.629,.05,.007,.008,0x69564a,'rubber')
    rim(d,[-xPane,yPane,.004],.112,.324,.053,.019,.005,alu,'metal')
    legend(d,[-.083,-.17,.0006],.083,.016,'GHF  /  MP','foil')
    for(const s of pair){
      d.disc([s*.057,-.219,.0034],.035,.01,alu,'machined',24)
      d.disc([s*.057,-.219,.008],.021,.006,0x6c706e,'machined',18)
      d.disc([s*.057,-.219,.011],.014,.005,0x3b4043,'metal',18)
    }
  },[0,Math.PI,0])
}

// Two stainless pressure transducers are supported by stand-offs.
// The elbows and flex hoses terminate on the same leaf so they can
// remain attached throughout the inspection swing.
function transducers(d:Build){
  for(const s of pair){
    d.at([.015+.062*s,-.196,.027],()=>{
      for(const end of pair){
        d.disc([0,.091*end,.009],.02,.019,alu,'machined',16)
        d.disc([0,.091*end,.024],.011,.019,m.nickel,'metal',6)
        d.box([0,.087*end,.034],[.017,.023,.018],alu,'metal')
        d.rod([0,.09*end,.034],[0,.051*end,.034],.0057,m.silver,'machined',10)
        d.rod([0,.065*end,.034],[0,.053*end,.034],.01,m.nickel,'metal',6)
      }
      d.rod([0,-.052,.034],[0,.052,.034],.0145,alu,'machined',16)
      for(const k of pair){
        const y=k*.042
        d.rod([0,y-.008,.034],[0,y+.008,.034],.0162,m.nickel,'machined',16)
        d.rod([0,y-.0014,.034],[0,y+.0014,.034],.0168,m.silver,'metal',16)
      }
      d.rod([0,-.018,.034],[0,.018,.034],.01496,m.tape,'soft',20)
      d.at([0,0,.049],()=>stock(d,[0,0,.0005],.031,s+13),[0,0,Math.PI/2])
      d.box([s*.019,0,.014],[.029,.044,.026],alu,'metal')
      screw(d,s*.023,.014,.027,.0031)
      screw(d,s*.023,-.014,.027,.0031)
      d.cable([[0,.072,.038],[s*.023,.05,.054],[s*.026,-.014,.041],[0,-.064,.043]],
        .00081,alu,'metal',18,5)
    })
  }
  port(d,[-.132,-.151,.027],.011,'plug')
  port(d,[-.105,-.249,.027],.01,'plug')
  line(d,[[-.132,-.151,.056],[-.139,-.162,.074],[-.127,-.234,.089],[-.067,-.29,.091],
    [.034,-.307,.092],[.012,-.225,.108],[-.101,-.23,.086],[-.105,-.249,.053]],.0043,
    {jacket:'loom',leads:[m.tape,m.shell,m.ceramic,0x923629],ties:[.207,.49,.857],tie:0xa6412d,tags:[[.47,'J221']]})
}

function cap(d:Build){
  const blue=0x127fa2
  port(d,[-.113,.258,.027],.022,'blank',-1)
  d.at([-.111,.155,.064],()=>{
    d.box([0,0,.001],[.037,.045,.011],blue,'rubber',.004)
    d.disc([0,0,.009],.019,.011,dark,'metal',18)
    annulus(d,[0,0,.016],.024,.017,.012,blue,'paint',20)
    d.box([-.002,-.022,.01],[.027,.009,.019],blue)
    screw(d,-.002,-.022,.02,.0025)
  },[.17,-.326,.19])
  const lead:XYZ[]=[[-.135,.266,.035],[-.147,.237,.069],[-.14,.147,.079],[-.115,.133,.069]]
  line(d,lead,.0025,{color:blue})
  const coil:XYZ[]=[]
  for(let j=0;j<=140;j++){
    const t=j/140,a=t*TAU*17.5
    coil.push([-.118+.039*t+.007*Math.cos(a),.259-.128*t,.078+.006*Math.sin(a)])
  }
  d.cable([[-.113,.258,.054],...coil,[-.088,.113,.074],[-.116,.132,.07]],.00172,blue,'rubber',173,6)
  d.disc([.057,.27,.032],.023,.013,alu,'machined',18)
  d.disc([.057,.27,.042],.018,.012,0x9c603d,'machined',16)
  annulus(d,[.057,.27,.05],.0185,.012,.01,alu,'machined',18)
  d.disc([.057,.27,.047],.012,.003,m.iron,'metal',12)
  plumbing(d,[[.122,.219,.026],[.12,.215,.051],[.11,.146,.052],[.12,.116,.026]],.004)
}

export function shapeWindow(b:Build){
  const axis:XYZ=[-.196,0,.014]
  for(const s of pair){
    const y=.197*s
    b.box([-.196,y,-.022],[.021,.103,.052],m.nickel,'metal')
    for(const k of pair){
      const cy=y+.039*k
      b.box([-.196,cy,.007],[.013,.019,.017],m.aluminum,'metal')
      b.rod([-.196,cy-.01,.014],[-.196,cy+.01,.014],.0085,alu,'machined',10)
    }
  }
  b.part({name:'Kobairo chamber',labels:['Open chamber','Close chamber'],
    pivot:axis,axis:[0,1,0],angle:-1.542,seconds:1.09,shift:[0,0,0]},d=>{
    sightGlass(d)
    for(const s of pair){
      const y=s*.197
      d.rod([-.196,y-.027,.014],[-.196,y+.027,.014],.009,alu,'machined',12)
      d.box([-.178,y,.018],[.039,.047,.017],alu,'metal')
      d.box([-.156,y,.029],[.044,.024,.006],steel,'metal')
      for(const k of pair){
        screw(d,-.155+k*.012,y,.032,.004)
        d.disc([k*.142,s*.281,.027],.008,.009,m.nickel,'metal',6)
      }
      for(let j=-2;j<=2;j++)screw(d,.048*j,s*.318,.028,.00455)
      for(let j=-4;j<=4;j++)screw(d,s*.167,j*.057,.027,.00495)
    }
    grab(d,[.137,.039,.027],.151,.054,.01,0x676a69,true)
    for(const s of pair)d.disc([.137,.039+.075*s,.032],.015,.016,steel,'metal',18)
    cap(d)
    transducers(d)
  })
}
const steel=0x8a8c85
