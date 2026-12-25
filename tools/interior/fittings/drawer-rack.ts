import {Build} from '../mesh'
import {cover,grab,led,metal as m,screw,studs} from './mechanical'
import {inscription,legend,stock,warning} from './markings'
import {dataSocket,port,toggle} from './ports'
import {patch} from './lines'
import {annulus} from './rings'
import {columbusBay,pair,blue,bone,alloy,bin,clasp,door,patchPanel} from './columbus-shell'
import {rim} from './shell'
import {pad,webbing} from './restraints'

const left=-.23,right=.23
const body=0xb8b4a8,dull=0x61625c,deck=0x77796d

// The common resource interface at the top contains a removable card
// cage. The open grille reveals folded guides, ejector tabs and plugs.
function computer(b:Build){
  b.at([right,.545,0],()=>{
    door(b,0,0,.445,.494)
    cover(b,[.022,.126,.005],.304,.169,.014,m.tungsten,'metal')
    cover(b,[.022,.126,.007],.284,.151,.004,m.seal,'rubber')
    rim(b,[.022,.126,.018],.3,.167,.007,.014,.021,alloy,'metal')
    for(let i=0;i<8;i++){
      const x=.022+(i-3.5)*.033
      cover(b,[x,.126,.016],.031,.135,.019,i===2?m.aluminum:body,'metal',.003)
      b.rod([x-.009,.08,.025],[x-.009,.18,.025],.0027,m.silver,'metal',9)
      for(const s of pair){
        const y=.126+s*.054
        b.box([x,y,.021],[.024,.009,.017],m.nickel,'metal')
        screw(b,x,y,.029,.00287)
      }
      led(b,x+.004,.163,.017,i===0||i===4||i===7)
      b.detail(()=>inscription(b,[x+.004,.101,.01668],.016,.011,[String(i+1)],body))
    }
    inscription(b,[.006,.226,.00076],.218,.015,['*RACK COMPUTER'],bone)
    for(const s of pair){
      warning(b,[-.167,.124+.068*s,.00066],.062,'power')
      toggle(b,[-.165,.126+.023*s,.002],.0063,s>0,true)
    }
    cover(b,[-.033,-.088,.006],.212,.157,.014,alloy,'metal',.009)
    cover(b,[-.033,-.083,.009],.189,.131,.008,m.nickel,'metal')
    studs(b,[-.033,-.083,.009],.165,.116)
    for(const sign of pair)for(let k=0;k<3;k++){
      const u=sign<0?-.172:.14,v=-.151+.072*k
      port(b,[u,v,.001],.017,sign>0&&k===1?'signal':'blank')
      b.detail(()=>inscription(b,[u+.027,v,.0008],.019,.008,['J'+(k+3)],bone))
    }
    stock(b,[-.054,-.083,.01],.105,9)
    inscription(b,[-.033,-.126,.00978],.13,.019,['*EDR DMS'],alloy)
    legend(b,[.012,-.209,.0008],.189,.018,'SYSTEM ACCESS')
  })
}

function transport(b:Build){
  b.fitting('Transport drawer',[left,.128,0],.446,.331,()=>{
    rim(b,[0,0,-.03],.449,.332,.011,.011,.479,m.nickel,'metal')
    cover(b,[0,0,-.504],.432,.317,.016,m.tungsten,'metal',.008)
    for(const s of pair){
      b.box([s*.205,-.109,-.268],[.017,.048,.441],m.iron,'metal')
      b.box([s*.197,-.109,-.267],[.007,.031,.436],m.aluminum,'metal')
      b.box([s*.191,-.098,-.267],[.006,.006,.436],m.nickel,'metal')
      b.box([s*.191,-.121,-.267],[.006,.006,.436],m.nickel,'metal')
    }
    b.part({name:'EDR drawer',labels:['Pull drawer','Stow drawer'],pivot:[0,0,-.021],axis:[0,1,0],
      angle:0,shift:[0,0,.336],seconds:1.252},d=>{
      // Rails ride inside the fixed carrier. Their undercut stays in
      // the channel throughout the full stroke.
      cover(d,[0,0,.001],.442,.323,.021,bone,'paint')
      cover(d,[0,0,-.017],.39,.278,.012,body,'metal')
      for(const s of pair){
        const x=.181*s
        d.box([x,-.056,-.26],[.009,.14,.461],body,'metal')
        d.box([.189*s,-.109,-.265],[.008,.014,.451],m.silver,'metal')
        d.box([x,.009,-.26],[.015,.017,.451],m.nickel,'metal')
        for(const t of pair)clasp(d,[s*.197,t*.105,.001],s)
        grab(d,[s*.133,0,.002],.122,.033,.008,m.aluminum,true)
        d.box([s*.072,-.061,-.03],[.011,.137,.024],m.gun,'rubber')
      }
      d.box([0,-.127,-.26],[.362,.011,.458],m.nickel,'metal')
      d.box([0,-.018,-.487],[.361,.226,.012],body,'metal')
      d.box([0,-.074,-.25],[.349,.094,.435],0x383a35,'rubber',.007)
      for(const z of [-.226,-.098]){
        for(const s of pair){
          const x=s*.082
          d.at([x,-.014,z],()=>{
            cover(d,[0,0,.033],.139,.114,.05,dull,'anodized',.011)
            cover(d,[0,0,.035],.112,.086,.008,0x515550,'metal')
            studs(d,[0,0,.035],.098,.07,false)
            stock(d,[0,0,.0358],.066,z===-.226?7+s:4+s)
            annulus(d,[.027,.022,.041],.009,.005,.009,alloy,'machined',18)
          },[-Math.PI/2,0,0])
        }
        d.at([0,.037,z+.026],()=>webbing(d,[0,0,0],.347,.017,0,m.tape,-.008),[-Math.PI/2,0,0])
      }
      for(const s of pair){
        d.box([.173*s,.022,-.137],[.007,.046,.233],m.tungsten,'metal')
        for(const v of [-.226,-.098])d.box([.172*s,.034,v+.026],[.011,.013,.023],deck,'metal')
      }
      inscription(d,[0,.107,.00182],.19,.025,['*EUROPEAN DRAWER RACK'],bone)
      stock(d,[0,.024,.00182],.119,15)
      warning(d,[0,-.065,.0018],.089,'impact')
      for(const s of pair)for(const t of pair)screw(d,s*.207,t*.144,.001)
    })
  })
}

function locker(b:Build,x:number,y:number,id:number){
  door(b,x,y,.446,.256)
  rim(b,[x,y,.009],.423,.227,.018,.009,.014,m.nickel,'metal')
  for(const s of pair){
    const u=x+s*.104
    cover(b,[u,y,.008],.196,.199,.012,id===3?0xc9c9ba:0xd2d0c1,'paint',.011)
    studs(b,[u,y,.008],.166,.176)
    pad(b,[u-.032*s,y+.041,.009],.051,.033)
    if(s>0)stock(b,[u,y-.02,.00865],.08,id)
    else inscription(b,[u,y-.021,.00874],.128,.024,['*LOCKER '+id],0xd2d0c1)
    for(const t of pair)screw(b,u+s*.086,y+t*.063,.01,.0054)
  }
}

export function drawerRack(b:Build,w:number,h:number){
  columbusBay(b,'European drawer rack',w,h,.532,()=>{
    patchPanel(b,left,.715,.447,.163,6,'EDR INTERFACE')
    bin(b,left,.463,.331,'EDR   /   01',10)
    bin(b,right,.128,.331,'EDR   /   03',8)
    transport(b)
    computer(b)
    for(const [i,x] of [left,right].entries()){
      for(let j=0;j<2;j++)locker(b,x,-.187-j*.27,1+i+2*j)
      door(b,x,-.693,.446,.195)
      for(let k=0;k<4;k++){
        const u=x+(k-1.5)*.087
        if(k!==1)port(b,[u,-.667,.001],k===0?.028:.019,k===2?'signal':'blank')
        if(k===2)dataSocket(b,[u,-.744,.002],.112)
        inscription(b,[u,-.62,.0007],.067,.013,['*J'+(k+11)],bone)
      }
    }
    patch(b,[left-.0435,-.667,0],[right-.0435,-.667,0],[
      [-.233,-.673,.121],[-.102,-.748,.091],[.141,-.783,.125],[.254,-.671,.136]],
      .014,{jacket:'loom',leads:[m.seal,m.iron,m.black],tags:[[.179,'J12'],[.678,'EDR']],ties:[.29,.76]})
    grab(b,[.461,.358,.009],.392,.071,.011,blue,true)
  })
}
