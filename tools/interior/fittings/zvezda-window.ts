import {deckWindows} from '../../../src/station/layout'
import {serviceLid} from '../../../src/station/service-window'
import {tile} from '../atlas'
import {type Build,outline,TAU} from '../mesh'
import {sheet} from './flexible'
import {cover,metal as m} from './mechanical'
import {toggle} from './ports'
import {annulus,turned} from './rings'
import {bead,footbar,plate,pull,screw,sm} from './zvezda-parts'

// Window No. 9. The bright annulus is at the bottom of the well. The
// black pads, yellow fastener and exposed seal follow ISS020-E-031541
// and photographs of the Mini-EUSO installation.
// Local +Y runs aft. Positive Z points up into the living compartment.
const port=deckWindows.zvezda!,{seat}=serviceLid,rim=.337
const sides=[-1,1],dull=0x999991,green=0x9ba476,brass=0xcead57
const metal=0xb1afa5,felt=0xb3988f
const legend=(text:string)=>tile('Window fittings '+text,96,18,g=>{
  g.fillStyle='#e4dfcf';g.fillRect(0,0,96,18)
  g.fillStyle='#232526';g.font='bold 12px Helvetica'
  g.textAlign='center';g.fillText(text,48,13,91)
},true)
const guard=()=>tile('Window 9 safety marking',320,48,g=>{
  g.fillStyle='#e4c55a'
  g.fillRect(0,0,320,48)
  g.fillStyle='#292721'
  for(let k=-1;k<21;k++)for(const y of [0,41]){
    const x=16*k
    g.beginPath()
    g.moveTo(x,y);g.lineTo(x+8,y);g.lineTo(x,y+7);g.lineTo(x-8,y+7);g.fill()
  }
  g.font='bold 19px Helvetica'
  g.textAlign='center'
  g.fillText('ИЛЛЮМИНАТОР  № 9',160,31,268)
})

function glazing(b:Build){
  const {depth,radius:r}=port,n=72
  // The window shader and the actual clear edge coincide even when
  // seen from the side. All the metal stays outside the glass radius.
  b.disc([0,0,-depth],r,.003,0xbfd1de,'window',n)
  // The trim and flange hide both ends of this cloth. On Fast, shading
  // comes from the vertices, so put samples out on the visible fabric.
  const edge=outline(.4125,.414,seat,0,n),flange=outline(rim+.001,rim+.001,seat,1,n)
  sheet(b,n,8,(u,v)=>{
    const i=Math.round(u*n)%n,a=edge[i],c=flange[i]
    return [a[0]+(c[0]-a[0])*v,a[1]+(c[1]-a[1])*v,seat]
  },felt,'soft')
  b.strip(flange,outline(.278,.278,seat,1,n),felt,'soft')
  b.strip(outline(.278,.278,seat,1,n),outline(.278,.278,-depth,1,n),sm.brown,'metal')
  b.at([0,0,seat],()=>{
    const back=-depth-seat
    turned(b,[0,0,0],[[.286,back],[.286,.005],[.25,.009],[r+.011,-.012],[r+.007,back+.025],
      [r,back+.019],[r,back]],m.iron,'metal',n)
    annulus(b,[0,0,back+.013],r+.006,r,.016,m.seal,'rubber',n)
    annulus(b,[0,0,.006],rim,.265,.009,metal,'metal',n)
    annulus(b,[0,0,.014],.273,.249,.012,dull,'machined',n)
    annulus(b,[0,0,.015],.258,r+.003,.01,0x484645,'rubber',n)
    annulus(b,[0,0,.0165],r+.007,r,.007,m.silver,'metal',n)
    for(let i=0;i<18;i++){
      const a=TAU*i/18
      b.at([0,0,0],()=>{
        b.disc([.249,0,.0152],.0108,.005,m.nickel,'metal',10)
        b.disc([.249,0,.0187],.0085,.004,m.aluminum,'metal',6)
        if(i%3!==0)bead(b,[.325,0,.006],.0078)
        b.detail(()=>{
          screw(b,.265,.019,.0135,.0047)
          cover(b,[.231,.04,.0166],.012,.044,.0022,0x605c56,'metal',.004)
        })
      },[0,0,a+Math.PI/2])
    }
    for(let j=0;j<6;j++)b.at([0,0,0],()=>{
      b.box([.297,0,.007],[.049,.053,.003],0x19181c,'soft',.003)
    },[0,0,TAU*j/6-Math.PI/2])
    b.at([.07,-.295,.0065],()=>b.decal([0,0,0],.086,.016,guard()),[0,0,.23])
    b.disc([0,-.372,.003],.017,.009,m.iron,'metal',6)
    b.decal([0,-.372,.008],.023,.023,tile('Port number 9',20,20,g=>{
      g.fillStyle='#292725';g.fillRect(0,0,20,20)
      g.fillStyle='#e1dfda';g.font='bold 18px Helvetica';g.fillText('9',5,17)
    },true))
    // Two witness arrows mark the orientation of the Relaxation camera.
    b.at([-.299,.025,.0065],()=>{
      b.decal([0,.012,0],.091,.015,legend('КЭ Релаксация'))
      for(const s of sides)b.at([s*.021,-.011,0],()=>{
        const color=s<0?0x9f200f:0x1a1816
        b.box([0,0,0],[.004,.019,.0017],color,'paint')
        for(const k of sides)b.at([k*.0025,-.006,0],()=>b.box([0,0,0],[.003,.01,.002],color,'paint'),[0,0,-k*.55])
      })
    },[0,0,Math.PI/2])
  })
}

// The two brass journals carry a shallow spun cover. Its lined inner
// surface faces the crew when it is parked over the aft end of the well.
function hatch(b:Build){
  const {pin,arc,lift,radius,seal,lip}=serviceLid,z=seat+lift
  const {catchX,catchY}=serviceLid,latch=Math.atan2(catchX,-catchY)
  b.at([0,pin,z],()=>{
    for(const s of sides){
      const x=s*.127
      cover(b,[x,-.021,-.008],.062,.064,.036,dull,'metal',.007)
      b.rod([x-.034,0,0],[x+.034,0,0],.016,brass,'metal',16)
      b.detail(()=>{
        for(const t of sides)screw(b,x+t*.02,-.041,-.008,.004)
        b.rod([x+s*.028,0,0],[x+s*.042,0,0],.0105,m.silver,'metal',6)
      })
    }
    b.rod([-.163,0,0],[.163,0,0],.0085,m.iron,'metal',12)
    b.part({name:'Window No. 9 cover',shade:0,pivot:[0,0,0],axis:[1,0,0],angle:arc,
      labels:['Close window cover','Open window cover'],shift:[0,0,0],seconds:1.32},b=>{
      b.at([0,0,0],()=>{
        for(const s of sides){
          b.rod([s*.034,0,0],[s*.091,0,0],.0155,brass,'metal',16)
          b.box([s*.062,-.037,0],[.044,.074,.021],m.nickel,'metal',.005)
        }
        b.at([0,-pin,0],()=>{
          turned(b,[0,0,0],[[.297,-.021],[.298,.008],[.294,.012],[.263,.012],
            [.247,.024],[0,.024],[0,.012],[.238,.012],[.259,.003],[.284,.003],[.284,-.021]],green,'paint',64)
          annulus(b,[0,0,.006],radius,.293,.013,m.aluminum,'metal',64)
          annulus(b,[0,0,-.013],seal,.284,lip-.013,m.seal,'rubber',64)
          b.disc([0,0,.009],.236,.007,0xc0bd95,'paint',64)
          b.detail(()=>{
            for(let i=0;i<16;i++){
              const a=TAU*i/16
              b.at([.273*Math.cos(a),.273*Math.sin(a),.0035],()=>screw(b,0,0,0,.0037),[Math.PI,0,a])
            }
          })
          // When seated, the retaining tongue rests on the yellow catch.
          b.at([0,0,0],()=>{
            cover(b,[0,-.312,.008],.02,.064,.008,brass,'metal',.0035)
            b.disc([0,-.289,.009],.005,.005,m.silver,'metal',6)
          },[0,0,latch])
          for(const s of sides)cover(b,[s*.08,-.17,.031],.031,.036,.009,m.iron,'metal',.005)
          b.cable([[-.08,-.17,.029],[-.077,-.17,.063],[0,-.17,.064],[.077,-.17,.063],[.08,-.17,.029]],.007,m.nickel,'metal',14,8)
        })
      },[-arc,0,0])
    // Include the well and both edges of the felt strip behind the parked lid.
    },[[-.422,-.419-pin,-lift-.019],[.422,.897-pin,.065-z]])
  })
  b.at([catchX,catchY,seat],()=>{
    cover(b,[0,0,.012],.067,.04,.016,brass,'metal',.004)
    b.rod([0,-.024,.019],[0,.033,.019],.0135,0xddc573,'paint',12)
    for(const s of sides)b.disc([s*.024,0,.014],.005,.006,m.nickel,'metal',6)
    b.hoop([.019,-.009,.022],.012,.0019,m.silver,'metal',12)
  },[0,0,latch])
}

function controls(b:Build,x:number,y:number,w:number){
  b.at([x,y,.057],()=>{
    cover(b,[0,0,.012],w,.25,.015,sm.blue,'paint',.008)
    for(const s of sides){
      for(const t of sides)screw(b,s*(w/2-.014),t*.111,.0119)
      b.box([0,s*.092,.012],[w-.067,.004,.002],0x465564,'paint')
    }
    const n=Math.floor(w/.054)
    b.decal([0,.103,.0126],.086,.014,legend(x>0?'ПИТАНИЕ':'СВЯЗЬ'))
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*.053
      toggle(b,[u,-.052,.0117],.007,i%4!==2,false)
      b.disc([u,.036,.02],.019,.019,m.nickel,'metal',6)
      b.disc([u,.036,.031],.015,.013,i%3===1?0x343535:0xb17c39,'polymer',18)
      b.detail(()=>{
        for(let j=-1;j<=1;j++)b.disc([u+j*.006,.036,.038],.0017,.0018,m.gun,'metal',7)
      })
    }
  })
}

function equipment(b:Build){
  // A small pleated pouch on the inside wall, below the handhold.
  b.at([-.401,-.052,-.086],()=>{
    b.box([0,0,.001],[.207,.289,.009],0x7e8957,'soft',.004)
    const pleat=(u:number,v:number)=>{
      const edge=Math.min(1,9*u,9*(1-u),v*8)
      return .004+edge*(.025+.016*v+.006*Math.sin(11*u+v)+.0025*Math.cos(30*u-v))
    }
    sheet(b,18,12,(u,v)=>[(u-.5)*.2,(v-.5)*.275,pleat(u,v)],
      (_,v)=>v<.06||v>.9?0xb5bd8e:0xa5ac7a,'soft')
    // A separate flap folds over the lip, back against the felt at its seam.
    sheet(b,18,6,(u,v)=>[(u-.5)*.202,.039+.1*v+.006*Math.sin(u*7)*v,
      pleat(u,.64+.36*v)*(1-v**6)+.004+.011*Math.sin(v*Math.PI)],0xb4b987,'soft')
    for(const s of sides)b.disc([s*.085,.13,.006],.006,.008,m.nickel,'metal',8)
  },[0,Math.PI/2,0])
  for(const s of sides){
    const x=s*.382
    for(let i=0;i<2;i++){
      const z=-.072-i*.018
      b.rod([s*.406,.11,z],[s*.397,.121,z],.009,m.tungsten,'metal',10)
      b.cable([[s*.411,.11,z],[x,.147,z],[x-s*.014,.246,z-.038],[x,.387,z-.01],
        [x+s*.007,.479,z+.041],[x,.748,z+.018],[x,.885,z+.015]],.0058,i?0xbcbdb5:0xebe6d6,'soft',24,7)
    }
    for(const [y,z] of [[.388,-.089],[.751,-.063]]){
      b.box([s*.392,y,z],[.03,.021,.055],m.nickel,'metal',.004)
      b.box([s*.373,y,z],[.009,.018,.045],0xa8a390,'soft')
    }
  }
}

// The two floor bays ahead of the treadmill share a single well. The
// optical axis is offset from the panel joints, unlike the other ports.
export function observationDeck(b:Build,w:number,start:number,end:number){
  const first=start-port.offset,last=end-port.offset
  const half=.406,fore=-.412,aft=.879,mid=(fore+aft)*.5,span=aft-fore
  const side=w/2-half,x0=half+side/2,top=.058
  b.fitting('Window No. 9',[0,port.offset-start,0],w,end-start,()=>{
    const panel=(x:number,y0:number,y1:number,width:number,color=sm.deck)=>{
      const y=(y0+y1)/2,h=y1-y0
      b.box([x,y,0],[width,h,.052],0x4e5047,'metal')
      b.box([x,y,.04],[width-.005,h-.006,.036],color,'soft',.004)
      for(const s of sides)for(const t of sides)
        screw(b,x+s*(width/2-.019),y+t*(h/2-.019),top-.0002,.004)
    }
    panel(0,first,fore,.816,sm.olive)
    panel(0,aft,last,.816)
    plate(b,.064,fore-.074,top-.0003,117,false,.058)
    for(const s of sides){
      const x=s*x0
      panel(x,first,fore,side,sm.olive)
      panel(x,fore,.34,side)
      panel(x,.34,aft,side)
      panel(x,aft,last,side)
      pull(b,x,.551,top-.001)
      // A rolled steel edging protects the cloth beside the recess.
      b.box([s*(half+.007),mid,top],[.019,span,.006],m.aluminum,'metal')
      b.box([s*(half+.005),mid,seat/2],[.014,span+.008,.056-seat],sm.enamel,'paint')
      cover(b,[x,.013,top+.003],.056,.413,.006,m.tungsten,'metal',.005)
      // Grey handhold with two yellow tape bands and bolted brackets.
      for(const t of sides){
        b.box([x,t*.183,.095],[.049,.04,.079],m.nickel,'metal',.004)
        b.rod([x,t*.124,.131],[x,t*.151,.131],.014,0xe8b02c,'paint',14)
      }
      b.rod([x,-.194,.131],[x,.194,.131],.0135,m.aluminum,'metal',14)
      plate(b,x+s*.219,.38,top-.0003,s>0?116:118,s>0,.058)
      controls(b,s*(half+.18),s>0?-.548:.167,.26)
      for(let i=0;i<5;i++)b.detail(()=>screw(b,s*(half+.011),fore+.031+i*(span-.062)/4,top+.0028,.0036))
    }
    for(const y of [fore,aft]){
      b.box([0,y,seat/2],[half*2+.012,.012,.056-seat],sm.olive,'paint')
      b.box([0,y,top-.003],[half*2+.014,.025,.011],sm.edge,'metal')
    }
    // The liner, gasket and back wall reach the underside of the
    // flange all the way around the well. No flat deck crosses the bore.
    // Keep the seam between the two felt panels recessed. The old
    // overlapping top faces sat on exactly the same plane at this join.
    b.box([0,.415,seat-.005],[.825,.012,.007],sm.pleat,'soft')
    sheet(b,26,15,(u,v)=>[(u-.5)*.825,.416+v*(aft-.416),seat],felt,'soft')
    for(const s of sides)b.box([0,s*.374,seat],[.002,.076,.002],sm.pleat,'soft')
    footbar(b,[0,first+.111,top+.055],.621,0,2)
    for(const s of sides)footbar(b,[s*.627,1.162,top+.055],.421,Math.PI/2,5)
    glazing(b)
    hatch(b)
    equipment(b)
  })
}
