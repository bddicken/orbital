import {Build,TAU,V,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {line} from './lines'
import {legend,stock} from './markings'
import {port} from './ports'
import {annulus,turned} from './rings'
import {rim} from './shell'
import {trayCenter} from './plant-tray'

const pair=[-1,1],aluminum=0xb2b2ac,frame=0x999a99,dark=0x191d23
const white=0xe6e5df

function camera(b:Build,p:XYZ,r:number,infrared=false){
  b.at(p,()=>{
    b.disc([0,0,.006],r*1.15,.015,dark,'metal',20)
    b.disc([0,0,.014],r,.014,m.gun,'metal',22)
    annulus(b,[0,0,.025],.88*r,.699*r,.008,0x292c30,'metal',22)
    b.sphere([0,0,.0187],[r*.687,r*.687,.00589],infrared?0x263837:0x242037,'metal')
    b.disc([0,0,.0248],.375*r,.001,0x111320,'rubber',16)
    b.sphere([0,0,.022],[r*.63,r*.63,.00554],infrared?0x7ac1ad:0x9a8fd0,'instrumentGlass')
    b.detail(()=>{
      for(let i=0;i<13;i++){
        const a=i*TAU/13
        b.disc([r*.957*Math.cos(a),r*.957*Math.sin(a),.02],.00162,.005,m.iron,'metal',6)
      }
    })
  })
}

function lightBank(b:Build){
  cover(b,[0,0,.003],.503,.502,.025,0xaaa8ac,'metal')
  for(let i=-5;i<=5;i++){
    const x=.0447*i
    b.box([x,0,.005],[.042,.485,.005],0xbdb6bc,'metal')
    for(let j=-5;j<=5;j++){
      if(Math.abs(i)<1&&Math.abs(j)<1)continue
      const y=.0443*j
      const special=(i+j+14)%5
      const tint=special===1?0xf175a1:special===0?0x9b91ed:0xffe5dc
      b.disc([x,y,.009],.014,.0058,tint,'growLight',10)
      b.detail(()=>{
        annulus(b,[x,y,.0125],.0162,.013,.005,aluminum,'metal',10)
        b.disc([x,y,.012],.0067,.0032,special===1?0xff4c65:special===0?0x7764fa:0xfffbf3,'growLight',8)
      })
    }
  }
  for(const s of pair){
    b.box([.247*s,0,.012],[.011,.502,.016],m.nickel,'metal')
    b.box([0,.248*s,.012],[.498,.013,.016],frame,'metal')
    // Split the lit board around the overhead cameras. Sample the light
    // just in front of the LED lenses, with the beam facing the crop.
    for(const d of pair)b.diffuser([s*.123,d*.121,.016],.225,.224,.139,[1,.813,.922],true)
  }
  camera(b,[0,0,.004],.023)
}

function filter(b:Build,w:number,h:number){
  b.box([0,0,.003],[w,h,.01],0x6a6966,'metal')
  const bays=4,pitch=w/bays
  for(let j=0;j<bays;j++){
    const x=(j-1.5)*pitch
    rim(b,[x,0,.013],pitch-.001,h,.008,.005,.011,aluminum,'metal',3)
    b.detail(()=>{
      const hw=pitch/2-.005,hh=h/2-.005
      for(let j=-19;j<=19;j++){
        const p=j*.0055
        if(Math.abs(p)>hw+hh-.001)continue
        for(const s of pair){
          const lo=Math.max(-hw,p-hh),hi=Math.min(hw,p+hh),z=.0093+s*.00053
          b.rod([x+lo,(lo-p)*s,z],[x+hi,(hi-p)*s,z],.000721,m.silver,'metal',4)
        }
      }
    })
  }
}

function sidewall(b:Build,s:number){
  b.box([0,0,-.011],[.518,.545,.023],aluminum,'metal')
  for(const t of pair){
    const y=.034+t*.134
    cover(b,[0,y,.005],.488,.113,.009,white)
    studs(b,[0,y,.005],.459,.091)
    if(t<0)b.at([0,y,0],()=>filter(b,.446,.086))
  }
  cover(b,[0,.036,.004],.488,.13,.009,0xd4d0c9)
  for(let j=0;j<7;j++)screw(b,-.205+j*.068,.093,.004,.00331)
  b.detail(()=>{
    const colors=[0x704d38,0xc79377,0x5979a2,0x496442,0x8279ab,0x69b9af,
      0xdb7c2a,0x4359ab,0xbf484e,0x5c3977,0x9cbc42,0xe4a72b,
      0x273e95,0x4d923d,0xb63238,0xe9c730,0xb64193,0x168ba8,
      0xebebeb,0xbfbfbf,0x949494,0x777777,0x505050,0x272727]
    b.box([0,.032,.0047],[.097,.067,.001],m.gun)
    for(let j=0;j<24;j++){
      b.box([((j%6)-2.5)*.0156,.032+(1.5-Math.floor(j/6))*.0154,.0054],[.01486,.0147,.0006],colors[j])
    }
  })
  if(s>0){
    for(let j=-1;j<=1;j++){
      const x=j*.084
      b.box([x,.179,.008],[.031,.076,.009],m.ceramic)
      b.rod([x,.148,.015],[x,.211,.015],.0037,m.nickel,'metal',8)
      for(const d of pair)b.disc([x,.179+d*.021,.013],.006,.005,m.bone,'metal',6)
    }
  }else{
    const probe:XYZ=[.127,.082,.005]
    port(b,probe,.009,'plug')
    line(b,[[.127,.082,.029],[.148,.074,.04],[.182,.103,.042],
      [.159,.122,.035],[.087,.118,.026],[.048,.142,.014],[.023,.148,.006]],.0042,
    {color:0xedeae5,jacket:'insulation'})
    b.rod([.128,.025,.029],[.128,.117,.029],.011,m.nickel,'machined',14)
    b.rod([.128,.027,.029],[.128,.072,.029],.012,dark,'rubber',16)
  }
}

function nozzle(b:Build){
  const guide:XYZ[]=[[-.172,.131,.005],[-.164,.188,.041],[-.112,.207,.067],
    [-.061,.196,.122],[-.003,.179,.155],[.025,.146,.16]]
  const path=guide.map(V)
  for(let k=1;k<path.length;k++){
    const a=path[k-1],c=path[k]
    const n=Math.round(a.distanceTo(c)/.018)
    for(let j=0;j<n;j++){
      const start=a.clone().lerp(c,j/n),axis=c.clone().sub(a).normalize()
      b.face(start.toArray(),axis,Math.abs(axis.y)<.81?V([0,1,0]):V([1,0,0]),()=>{
        const h=c.distanceTo(a)/n
        turned(b,[0,0,0],[[.008,-.003],[.012,0],[.011,.42*h],[.0076,.59*h],
          [.0098,.84*h],[.0098,h+.001],[.0048,h+.002],[.0048,0]],0x165186,'paint',10)
      })
    }
  }
  b.rod([.025,.147,.16],[.032,.134,.161],.0094,0xdc6c26,'paint',12)
  b.rod([.03,.138,.161],[.04,.123,.164],.0066,m.iron,'metal',12)
}

function rear(b:Build){
  b.box([0,0,-.011],[.524,.553,.024],0xc6c3bd,'metal')
  cover(b,[0,0,.005],.497,.509,.009,white,'paint')
  for(const s of pair){
    b.box([s*.236,0,.01],[.017,.48,.01],m.aluminum,'metal')
    b.box([0,s*.243,.01],[.487,.017,.01],m.aluminum,'metal')
    for(let j=-3;j<=3;j++){
      b.box([s*.236,j*.061,.016],[.011,.023,.006],dark,'rubber')
      screw(b,.062*j,s*.243,.016,.0037)
    }
  }
  cover(b,[0,.043,.017],.114,.223,.015,m.nickel,'metal',.016)
  studs(b,[0,.043,.017],.093,.199)
  rim(b,[0,.045,.025],.1,.178,.045,.009,.011,aluminum,'metal',8)
  camera(b,[0,.084,.018],.034)
  camera(b,[0,.006,.018],.028,true)
  cover(b,[.132,.071,.012],.136,.064,.008,0xd9d6d2)
  for(let i=0;i<4;i++){
    const x=.132+.029*(i-1.5)
    port(b,[x,.082,.012],.0071,'plug')
    legend(b,[x,.053,.0126],.014,.011,String(i+1))
    const path:XYZ[]=[[x,.082,.031],[x,.11,.041],[x+.006,.186,.02],
      [.136+.016*i,.216,.017],[.107+.015*i,.24,.014],[.101+.014*i,.254,.008]]
    line(b,path,.003,{color:dark,ties:[.38]})
  }
  for(const s of pair){
    const x=.12*s
    port(b,[x,-.074,.006],.01,'plug')
    port(b,[x+.04*s,-.169,.006],.011,'plug')
    line(b,[[x,-.074,.032],[x+.013*s,-.081,.048],[x+.038*s,-.124,.042],[x+.04*s,-.169,.035]],
      .0042,{jacket:'ribbed',color:0xe4ad43,tags:[[.5,'P-14']]})
  }
  stock(b,[.178,.163,.0056],.061,9)
  nozzle(b)
}

function heightScale(b:Build){
  for(const s of pair){
    const x=s*.245
    b.box([x,.027,-.018],[.013,.468,.013],dark,'rubber')
    for(let i=0;i<24;i++){
      const y=-.196+i*.02
      const black=i%2!==0
      b.box([x,y,-.0108],[.013,.0199,.002],black?m.gun:m.tape)
      b.detail(()=>legend(b,[x,y,-.0093],.0122,.012,Math.round(i*2).toString(),black?'dark':'light'))
    }
  }
}

export function plantChamber(b:Build){
  // Floor-to-diffuser distance is 450 mm above the planting face.
  b.at([0,.269,trayCenter],()=>lightBank(b),[Math.PI/2,0,0])
  for(const s of pair){
    b.at([.257*s,0,trayCenter],()=>sidewall(b,s),[0,-s*Math.PI/2,0])
  }
  b.at([0,0,-.521],()=>rear(b))
  b.box([0,-.275,trayCenter],[.515,.023,.519],m.aluminum,'metal')
  heightScale(b)
}
