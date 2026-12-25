import {Build,Random,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m,screw} from './mechanical'
import {inscription,legend,stock} from './markings'
import {annulus,turned} from './rings'
import {pad,webbing} from './restraints'
import {pen} from './stationery'
import {polygon,stamp} from './punch'

const sides=[-1,1],orange=0xe4671d,navy=0x1c5681,light=0xe3e3dc

// Portable tools on removable squares of pile fabric. The two boards
// share the real dimensions of individual items but have different loads.
export function handTorch(b:Build,at:XYZ,rotation:number,forward:boolean){
  b.at(at,()=>{
    const blue=forward?0x205c91:0x243e71
    b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.011,-.077],[.012,-.075],[.012,-.062],[.0107,-.061],
        [.0107,.039],[.012,.041],[.017,.056],[.017,.063],[.016,.064],[.018,.065],[.018,.075],
        [.016,.077],[.013,.077],[.013,.06],[0,.053],[0,-.077]],blue,'anodized',20)
      turned(b,[0,0,.068],[[.014,-.01],[.014,.006],[.013,.008],[.004,.002],[.004,-.01]],
        m.silver,'machined',20)
      b.disc([0,0,.0754],.014,.001,0xd8dcda,'instrumentGlass',20)
      b.disc([0,0,.068],.004,.003,m.ceramic,'polymer',10)
      b.disc([0,0,-.039],.01096,.023,m.tape,'soft',16)
      b.detail(()=>{
        for(const end of [-.071,.061]){
          for(let i=0;i<3;i++)b.hoop([0,0,end-.002*i],end>0?.0169:.012,.00061,navy,'anodized',20)
        }
        for(let i=0;i<17;i++){
          const a=i*TAU/17,x=.01065*Math.cos(a),y=.01065*Math.sin(a)
          b.rod([x,y,-.026],[x,y,.022],.00046,0x2d6990,'anodized',4)
        }
      })
    },[forward?-Math.PI/2:Math.PI/2,0,0])
    b.box([0,0,-.013],[.023,.022,.016],m.seal,'rubber',.003)
    b.box([0,-.03,.0101],[.014,.027,.002],m.tape,'soft')
    b.at([0,-.03,.01186],()=>stock(b,[0,0,0],.024,forward?17:11),[0,0,Math.PI*.5])
    const y=forward?-.074:.074
    b.rod([0,y,0],[0,y*1.12,0],.0048,m.iron,'metal',7)
    b.hoop([0,y*1.179,0],.0049,.00125,m.silver,'metal',10)
  },[0,0,rotation])
}

function timer(b:Build,x:number,y:number,n:number){
  b.at([x,y,.001],()=>{
    cover(b,[0,0,.009],.048,.055,.011,m.bone,'polymer',.005)
    cover(b,[0,0,.013],.048,.054,.006,light,'polymer',.005)
    cover(b,[0,.012,.0136],.034,.017,.002,0x494b42,'rubber',.002)
    const lcd=tile('Interval '+n,97,38,g=>{
      g.fillStyle='#85887c';g.fillRect(0,0,97,38)
      g.fillStyle='#222626';g.textAlign='center';g.font='bold 26px Courier'
      g.fillText(['00:00','00:05','02:30','00:00','08:00','01:00'][n],48,29,92)
    })
    b.decal([0,.012,.01435],.031,.014,lcd)
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const u=(i-1)*.012,v=-.003-j*.0084
      b.box([u,v,.014],[.0089,.0051,.004],n===4&&j===2?m.red:m.seal,'polymer')
      b.detail(()=>{
        const key=i+j*3
        legend(b,[u,v,.01657],.008,.0046,['H','M','S','+','0','−','C','II','▶'][key],'dark')
      })
    }
    b.detail(()=>{
      inscription(b,[0,.0236,.0137],.03,.0047,['*ТАЙМЕР'],light)
      b.box([-.022,.014,.006],[.007,.012,.005],m.nickel,'metal')
    })
  },[0,0,.049*Math.sin(3.76*n)])
}

function clip(b:Build,r:Random,x:number,y:number,black:boolean){
  const paint=black?0x292626:0xa26227
  b.at([x,y,.003],()=>{
    cover(b,[0,0,.003],.04,.057,.004,paint,'anodized',.003)
    b.box([0,.011,.007],[.024,.024,.008],black?0x6392a8:0xb5aba1,'soft')
    b.at([0,.018,.014],()=>{
      const clamp=polygon([[-.017,.004],[-.015,.01],[.016,.01],[.017,.002],[.007,0],
        [.005,-.009],[-.005,-.01],[-.008,.001]])
      stamp(b,clamp,.001,.002,black?m.gun:0xab6d32)
    },[-.216,0,0])
    b.detail(()=>{
      screw(b,0,.017,.016,.0032)
      for(const s of sides)b.rod([s*.012,.026,.004],[s*.012,.026,.016],.00169,m.silver,'metal',7)
      b.rod([-.014,.026,.016],[.014,.026,.016],.00162,m.silver,'metal',7)
    })
  },[0,0,r.range(-.233,.096)])
}

export function scissors(b:Build,at:XYZ,rotation:number){
  b.at(at,()=>{
    for(const s of sides){
      const outline=polygon([[-.003,-.006],[.004,-.005],[.004,.011],[-.001,.057],[-.003,.065]])
      b.at([0,0,s*.00142],()=>{
        stamp(b,outline,.00126,.0024,s<0?m.nickel:m.silver)
        b.rod([.001,-.004,0],[.008,-.028,0],.0023,m.nickel,'metal',8)
        annulus(b,[.011,-.039,0],.013,.0107,.0035,m.aluminum,'machined',18)
      },[0,s>0?0:Math.PI,.041*s])
    }
    screw(b,0,0,.0028,.0039)
    b.disc([0,.022,-.004],.009,.005,0x718592,'soft',10)
    webbing(b,[0,.021,.006],.023,.008,.041,m.tape,.001)
  },[0,0,rotation])
}

export function pouchCase(b:Build,at:XYZ,w:number,h:number,d:number){
  b.at(at,()=>{
    b.box([0,0,0],[w,h,d],orange,'soft',.012)
    b.box([0,0,d*.428],[w*.91,h*.899,d*.247],0xef7627,'soft',.008)
    for(const s of sides){
      const x=w*.394*s
      b.box([x,0,0],[.02,h+.003,d+.002],0xd55a17,'soft',.004)
      pad(b,[x,.021*s,d*.556],.019,.021,0xc64a15)
      b.detail(()=>{
        for(const j of sides)b.rod([x+j*.008,-h*.446,d*.54],[x+j*.008,h*.441,d*.54],.00064,0xf49865,'soft',5)
      })
    }
    webbing(b,[0,0,d*.568],h*.94,.019,Math.PI*.5,0xef872e,.004)
    b.box([0,0,d*.492],[w*.83,h*.84,.005],orange,'soft')
    for(const s of sides)b.rod([-w*.431,h*.437*s,d*.542],[w*.436,h*.437*s,d*.542],.0013,0xda6019,'soft')
  })
}

export function toolBoard(b:Build,at:XYZ,station:'zvezda'|'nauka'){
  const lab=station==='nauka',r=new Random(lab?377:117)
  b.fitting('Portable tools',at,.405,.757,()=>{
    cover(b,[0,0,0],.401,.755,.013,0xbdbbad,'soft',.008)
    for(const s of sides)for(const t of sides){
      cover(b,[.174*s,t*.352,.002],.032,.021,.004,m.nickel,'metal',.003)
      for(const i of sides)screw(b,.174*s+.009*i,t*.352,.002,.003)
    }
    for(let i=0;i<7;i++)for(let j=0;j<2;j++){
      if((i===2&&j===1)||i===6&&lab)continue
      clip(b,r,-.145+i*.047,.308-j*.067,i+j<3||j===1&&i>4)
    }
    for(let k=0;k<6;k++){
      if(lab&&k===3)continue
      timer(b,.072+(k%2)*.055,.161-Math.floor(k/2)*.061,k)
    }
    if(lab)stock(b,[.126,.098,.00082],.048,10)
    handTorch(b,[-.163,.044,.02],.074,true)
    handTorch(b,[-.119,.052,.02],.012,false)
    if(!lab)handTorch(b,[-.071,-.007,.023],.059,true)
    b.cable([[-.16,-.041,.02],[-.133,-.086,.041],[-.169,-.187,.072],[-.189,-.286,.038],[-.177,-.343,.012]],
      .0023,0x736e5c,'soft',19,5)
    scissors(b,[-.01,.095,.007],.506)
    pen(b,[.001,-.034,.009],m.black,-Math.PI*.48)
    clip(b,r,-.044,.185,true)
    pouchCase(b,[.119,-.057,.035],.132,.08,.064)
    // Elastic strips retain the barrel ends, leaving the clips exposed.
    for(let i=0;i<10;i++){
      const x=-.086+i*.0262,y=-.222+r.range(-.018,.024)
      const color=r.pick([0x151618,0x35332e,0x1d2637,lab?m.blue:m.black])
      if(i===1&&lab)continue
      pen(b,[x,y,.012],color,-Math.PI/2+r.range(-.032,.036),i===0||i===9)
      b.box([x,y+.039,.008],[.011,.022,.024],m.tape,'soft')
      if(i%3===0)b.box([x,y-.035,.006],[.013,.009,.021],m.nickel,'metal')
    }
    webbing(b,[.028,-.181,.019],.269,.009,-.021,0xb1ac99,.002)
    cover(b,[.014,-.329,.006],.258,.023,.007,m.silver,'metal',.003)
    b.detail(()=>{
      for(let i=0;i<=75;i++){
        const h=i%5===0?.011:.005
        b.box([-.105+i*.0032,-.319-h*.5,.0065],[.00062,h,.0007],m.iron,'paint')
      }
      inscription(b,[.013,-.337,.0068],.233,.0053,['0            3            6            9            12           15'],m.silver)
    })
  })
}
