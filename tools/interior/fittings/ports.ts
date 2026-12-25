import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {metal as m,screw,led} from './mechanical'
import {legend} from './markings'

export type Socket='blank'|'signal'|'power'|'return'|'supply'|'plug'|'hose'
const pair=[-1,1]

// Deck-mounted electrical and fluid feed-throughs. The turned parts
// share a local axis with the mating connector, with the mounting plane
// at z=0. Two attached types end in a ferrule at 2.75 or 3 radii.
export function port(b:Build,p:XYZ,r:number,type:Socket='blank',side=1){
  const wet=type==='return'||type==='supply'||type==='hose'
  b.at(p,()=>{
    // Retaining nut, threaded stem, backshell or recessed contacts.
    const seat=wet?m.aluminum:m.nickel
    b.disc([0,0,r*.17],r*1.18,.38*r,seat,'metal',6)
    b.disc([0,0,r*.462],r*.875,r*.298,m.tungsten,'metal',10)
    b.detail(()=>{
      b.disc([0,0,r*.328],r,.09*r,m.silver,'metal',14)
      if(!wet){
        b.at([0,0,r*.082],()=>{
          b.box([0,0,0],[3.05*r,.65*r,.16*r],m.aluminum,'metal')
          for(const s of pair)screw(b,s*1.303*r,0,.095*r,r*.174)
        },[0,0,-side*.527])
      }
    })
    if(type==='blank'){
      b.disc([0,0,.796*r],r,.601*r,0x989187,'metal',12)
      b.disc([0,0,1.107*r],r*.807,.094*r,0xb9ac96,'metal',12)
      b.detail(()=>{
        b.disc([0,0,1.219*r],r*.216,.186*r,m.silver,'metal',9)
        // The stainless dust cap stays attached by a fine safety lanyard.
        b.cable([[0,0,r*1.25],[r*side,-.5*r,1.64*r],[r*side*1.204,-1.45*r,1.67*r],
          [.25*r*side,-1.83*r,1.1*r],[-r*side*1.27,-.684*r,.19*r]],.00106,m.nickel,'metal',11,5)
        b.disc([0,0,.6*r],r*1.026,r*.15,m.tungsten,'metal',14)
      })
    }else if(type==='power'||type==='signal'){
      b.disc([0,0,.71*r],r,.37*r,m.aluminum,'metal',10)
      b.disc([0,0,.918*r],.794*r,.104*r,m.black,'rubber',10)
      const n=type==='power'?3:7
      b.detail(()=>{
        for(let i=0;i<n+(n===7?1:0);i++){
          const t=i*TAU/n,span=i<n?r*.536:0
          b.disc([Math.cos(t)*span,Math.sin(t)*span,.994*r],r*(n===3?.15:.082),r*.12,
            0xdbc086,'metal',5)
        }
        b.box([0,r*.758,.992*r],[r*.202,r*.214,.219*r],m.silver,'metal')
      })
    }else if(type==='plug'||type==='hose'){
      const k=type==='hose'
      b.disc([0,0,.948*r],1.035*r,.802*r,seat,'metal',k?8:12)
      b.disc([0,0,1.553*r],r*.88,.56*r,0xaea99c,'metal',10)
      b.disc([0,0,2.095*r],r*.67,.81*r,k?0x96958d:0x524e4b,k?'metal':'rubber',9)
      b.disc([0,0,2.56*r],r*(k?.747:.629),r*(k?.93:.58),k?m.silver:m.seal,k?'metal':'rubber',k?6:10)
      b.detail(()=>{
        b.disc([0,0,1.303*r],1.064*r,r*.111,m.silver,'metal',12)
        for(let n=0;n<3;n++)b.disc([0,0,r*(.737+.162*n)],1.052*r,.073*r,m.tungsten,'metal',14)
        b.disc([0,0,1.684*r],r*.89,r*.124,m.iron,'metal',10)
        if(k)b.disc([0,0,2.139*r],.73*r,r*.157,m.nickel,'metal',12)
        else for(let n=0;n<3;n++)b.disc([0,0,r*(2.222+.182*n)],.71*r,r*.09,m.iron,'rubber',9)
      })
    }else{
      b.disc([0,0,r*.91],r,r*.72,m.iron,'metal',12)
      b.disc([0,0,r*1.3],r*.91,r*.873,0xb3aca4,'metal',12)
      b.disc([0,0,r*1.82],r*.837,r*.237,m.nickel,'metal',12)
      b.detail(()=>{
        b.disc([0,0,r*1.991],r*.182,r*.174,m.silver,'metal',9)
        b.disc([0,0,r*.741],r*1.035,r*.12,type==='supply'?m.blue:m.red,'paint',12)
        b.cable([[0,0,2*r],[-1.33*side*r,-.25*r,2.17*r],[-1.82*side*r,-1.34*r,1.719*r],
          [-1.13*side*r,-1.134*r,.088*r]],.00127,0x8c9297,'metal',9,5)
        screw(b,-1.13*side*r,-1.134*r,.0001,.207*r)
      })
    }
  })
}

export function dataSocket(b:Build,p:XYZ,w:number,pins=9,connected=false){
  const h=.431*w
  b.at(p,()=>{
    b.box([0,0,.002],[w,h,.005],m.nickel,'metal')
    b.box([0,0,.004],[.748*w,.761*h,.007],m.silver,'metal')
    b.box([0,0,.007],[.681*w,.593*h,.0035],m.iron,'rubber')
    for(const s of pair)b.disc([s*.429*w,0,.005],h*.131,.009,m.tungsten,'metal',6)
    if(connected){
      b.box([0,0,.016],[.899*w,h,.027],m.gun,'rubber',.003)
      b.disc([0,0,.034],h*.391,.016,m.black,'rubber',9)
      for(const s of pair)b.disc([s*.425*w,0,.023],h*.185,.028,m.aluminum,'metal',8)
    }else b.detail(()=>{
      let i=0
      for(const s of pair){
        const n=Math.ceil(pins/2)-(s===1?0:1)
        for(let k=0;k<n&&i<pins;k++,i++)
          b.disc([w*.581*((k+.5)/n-.5),s*h*.152,.009],.00113,.002,0xdab66d,'metal',5)
      }
    })
  })
}

export function toggle(b:Build,p:XYZ,r=.0072,on=true,caged=true){
  b.at(p,()=>{
    if(caged){
      b.box([0,0,.0015],[4.44*r,5.5*r,.003],0xc4beac,'metal')
      for(const s of pair)b.box([s*2.08*r,0,r*1.534],[.366*r,5.5*r,r*3.16],m.shell,'paint')
    }
    b.disc([0,0,.455*r],r*1.35,.896*r,m.iron,'metal',6)
    b.disc([0,0,.909*r],r*1.09,.54*r,m.silver,'metal',10)
    const d=on?1:-1
    b.rod([0,0,.721*r],[0,d*1.391*r,r*3.32],.51*r,m.nickel,'metal',7)
    b.rod([0,d*1.05*r,r*2.69],[0,d*1.599*r,r*3.764],.647*r,m.aluminum,'metal',8)
    b.detail(()=>{
      b.disc([0,0,1.197*r],r*.879,r*.226,on?m.iron:0x912f1d,'rubber',9)
      if(caged){
        legend(b,[0,2.093*r,.00347],r*2.193,r*.967,'ON','foil')
        legend(b,[0,-2.093*r,.00347],r*2.541,r*.967,'OFF','foil')
      }
    })
  })
}

// Multi-turn selector with a contrasting index, screw and knurled rim.
export function selector(b:Build,p:XYZ,r:number,angle=0,tint:Paint=m.gun){
  b.at(p,()=>{
    b.disc([0,0,.003],r*1.14,.006,m.aluminum,'metal',15)
    b.disc([0,0,r*.693],r,r*1.081,tint,'rubber',16)
    b.disc([0,0,r*1.225],r*.831,.183*r,m.tungsten,'metal',16)
    b.box([0,r*.51,r*1.315],[r*.154,r*.861,r*.094],m.ceramic)
    b.detail(()=>{
      for(let i=0;i<16;i++)b.at([0,0,0],()=>{
        b.box([r*.992,0,r*.754],[r*.11,r*.157,r*.769],tint,'rubber')
      },[0,0,i*TAU/16])
      screw(b,0,0,r*1.344,.146*r,true)
    })
  },[0,0,angle])
}

export function status(b:Build,p:XYZ,w:number,h:number,labels:string[],lit:number,bright=false){
  const pitch=h/(labels.length+.31)
  b.at(p,()=>{
    b.box([0,0,.00127],[w,h,.0026],m.iron,'metal')
    b.box([0,0,.00246],[w-.003,h-.003,.002],bright?m.shell:m.deck)
    for(const [i,title] of labels.entries()){
      const y=pitch*((labels.length-1)*.5-i)
      legend(b,[-w*.1,y,.00379],w*.617,Math.min(.011,pitch*.563),title,'foil')
      led(b,w*.336,y,.0034,!!((lit>>i)&1),title==='ALARM'?0xf35118:
        title==='WAIT'||title==='STBY'?0xf6b231:0x55cf75,Math.min(.00479,w*.068,pitch*.188))
    }
  })
}
