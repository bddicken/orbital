import {Build,TAU,type XYZ} from '../mesh'
import {annulus,turned} from './rings'
import {observationHatch} from './ryutai-hatch'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line,plumbing} from './lines'
import {port} from './ports'

const pair=[-1,1],alu=0xb6b6aa,black=0x181a1c
const drumZ=-.157

function aperture(d:Build,number:number){
  // Machined lip, a recessed glass element, a soft folded light
  // seal and wrinkled tape at the base of the seal.
  d.disc([0,0,.001],.021,.002,0xa26b2a,'metal')
  annulus(d,[0,0,.004],.019,.014,.0038,alu,'machined',22)
  d.disc([0,0,.002],.0142,.001,number===1?0x284650:0x202c3e,'metal',18)
  d.disc([0,0,.0034],.014,.001,0xaed4da,'instrumentGlass',18)
  const ring=(r:number,z:number,level:number)=>Array.from({length:48},(_,i):XYZ=>{
    const t=i*TAU/48
    const wall=r+.00093*Math.sin(6*t+level*.317)+.00037*Math.cos(13*t+level*.84)
    return [wall*Math.cos(t),wall*Math.sin(t),z+level*(.0006*Math.sin(4*t)+.00044*Math.cos(7*t))]
  })
  d.loft([ring(.0198,.0015,0),ring(.018,.005,.3),ring(.0186,.014,.9),ring(.0181,.015,1),
    ring(.0168,.0148,1),ring(.0161,.005,.2),ring(.0167,.003,0)],0xe0d9c0,'soft')
  for(let j=0;j<3;j++){
    d.at([0,0,.00034*j],()=>{
      d.box([0,.021,.00054],[.063,.011,.00075],j===2?0xb76a16:0x945722,'metal')
      d.box([-.025,.015,.00065],[.014,.016,.001],0xa86517,'metal')
    },[0,0,2.094*j+.36])
  }
  d.at([-.029,0,.00194],()=>{
    legend(d,[0,0,0],.021,.011,'CELL '+number,'yellow')
  },[0,0,Math.PI/2])
}

function stage(b:Build,behind:string){
  // Rotate the cartridge around the optical column in two detents.
  // The centre of the turntable is bored out around the fixed spindle.
  b.part({name:'SCOF stage',pivot:[0,-.026,drumZ],axis:[0,1,0],
    angle:Math.PI,shift:[0,0,0],seconds:1.437,behind,contained:true,labels:['Rotate stage','Rotate stage']},d=>{
    d.at([0,-.027,drumZ],()=>{
      turned(d,[0,0,0],[[.102,-.066],[.104,-.063],[.104,-.0017],[.102,0],
        [.028,0],[.026,-.002],[.026,-.066]],black,'machined',52)
      annulus(d,[0,0,-.065],.1048,.035,.0055,alu,'machined',52)
      for(let j=0;j<12;j++){
        const t=j*TAU/12
        screw(d,.095*Math.cos(t),.095*Math.sin(t),0,.00214)
        if(j%3===0)continue
        screw(d,.031*Math.cos(t),.031*Math.sin(t),0,.0027)
      }
      for(const s of pair)d.at([0,0,0],()=>{
        d.box([0,-.104,-.058],[.0018,.001,.01],m.ceramic)
        d.box([0,-.104,-.05],[.0018,.001,.003],m.ceramic)
        d.at([0,-.063,.00034],()=>aperture(d,s>0?2:1))
        annulus(d,[.066,0,.0018],.011,.006,.003,0x373737,'machined',14)
        d.disc([.066,0,.001],.006,.001,0x101113,'rubber',12)
        d.box([.041,-.055,-.001],[.019,.019,.003],0xa26c2c,'metal')
      },[0,0,s<0?Math.PI:0])
      d.at([-.047,-.015,0],()=>{
        legend(d,[0,.008,.00054],.044,.011,'FACET CELL')
        stock(d,[0,-.004,.00055],.041,2)
      },[0,0,Math.PI/2])
    },[-Math.PI/2,0,0])
  })
  b.rod([0,-.145,drumZ],[0,.089,drumZ],.021,m.nickel,'machined',24)
  b.at([0,-.102,drumZ],()=>{
    b.disc([0,0,-.024],.08,.044,m.tungsten,'machined',32)
    b.disc([0,0,-.002],.049,.007,alu,'machined',26)
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      b.disc([.061*Math.cos(a),.061*Math.sin(a),-.003],.0047,.011,m.silver,'metal',6)
    }
  },[-Math.PI/2,0,0])
}

function microscope(b:Build){
  b.at([0,.106,drumZ],()=>{
    cover(b,[0,0,.045],.195,.113,.153,alu,'metal')
    studs(b,[0,0,.045],.181,.097)
    b.box([0,-.046,.046],[.156,.009,.004],m.nickel,'metal')
    warning(b,[-.046,-.024,.04564],.063,'impact')
    warning(b,[.046,-.024,.04564],.063,'data')
    for(let i=-2;i<=2;i++){
      b.disc([.023*i,.026,.046],.0033,.012,m.tungsten,'metal',8)
      b.detail(()=>b.disc([.023*i,.026,.052],.0015,.002,m.black,'rubber',6))
    }
    for(const s of pair){
      const x=s*.081
      b.box([x,.036,.051],[.015,.03,.014],steel,'metal')
      screw(b,x,.034,.059,.004)
    }
    b.at([0,-.106,0],()=>{
      annulus(b,[0,0,.059],.029,.0216,.062,0x444646,'machined',28)
      for(let j=0;j<5;j++)annulus(b,[0,0,.003+.0064*j],.03,.028,.004,m.gun,'machined',24)
      b.detail(()=>{
        for(let j=0;j<48;j++){
          const t=j*TAU/48
          const x=.029*Math.cos(t),y=.029*Math.sin(t)
          b.rod([x,y,.006],[x,y,.023],.0014,m.tungsten,'metal',5)
        }
      })
    },[-Math.PI/2,0,0])
  })
}
const steel=0xa7aaa9

export function crystalOptics(b:Build){
  const behind=observationHatch(b,false)
  b.box([0,-.158,-.263],[.365,.019,.49],m.nickel,'metal')
  b.box([0,-.029,-.395],[.332,.219,.202],m.iron,'metal')
  for(const s of pair){
    b.box([s*.122,.033,-.232],[.029,.259,.098],steel,'metal')
    b.box([s*.122,.032,-.179],[.024,.248,.01],alu,'metal')
    for(let j=-2;j<=2;j++)screw(b,s*.122,.03+j*.051,-.174,.0043)
    for(const k of pair){
      const x=s*.152,y=.075+k*.047
      b.box([x,y,-.134],[.049,.079,.17],alu,'metal')
      port(b,[x,y,-.049],.012,k>0?'signal':'plug')
      if(k<0)line(b,[[x,y,-.018],[x+s*.005,-.037,-.016],[s*.116,-.099,-.04],
        [s*.109,-.118,-.109],[s*.146,-.122,-.207],[s*.147,-.118,-.417]],.0067,
        {jacket:s>0?'fabric':'braid',ties:[.134,.43,.712],tie:0x348478})
    }
    plumbing(b,[[s*.106,-.144,-.24],[s*.156,-.111,-.241],[s*.155,.031,-.23],[s*.134,.136,-.246]],.006)
  }
  line(b,[[-.086,-.144,-.254],[-.12,-.131,-.105],[-.115,-.107,-.047],
    [-.072,-.097,-.045],[-.05,-.134,-.098]],.009,{jacket:'braid',color:0xb57230,ties:[.6]})
  microscope(b)
  stage(b,behind)
}
