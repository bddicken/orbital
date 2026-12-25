import {Build,Random,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {hole,polygon,stamp} from './punch'
import {legend} from './markings'
import {ration} from './rations'
import {pizza,sauce} from './pizza'
import {packet} from './food-wrap'
import {sheet} from './flexible'
import {tin} from './meal-tin'

function citrus(b:Build){
  sheet(b,31,23,(u,v)=>{
    const a=(v-.5)*Math.PI,s=TAU*u
    const w=.0432*(1+.012*Math.cos(9*s-4*v)+.011*Math.cos(4*s-8*v)+.034*Math.sin(2*s))
    const r=Math.cos(a)*w
    return [Math.sin(s)*r,.039*Math.sin(a)-.005*Math.exp(-432*(1-v)**2),Math.cos(s)*r]
  },(u,v)=>Math.sin(37*u+24*v)+Math.sin(u*21-12*v)>.694?0xd96607:0xea8204,'fruit')
  b.rod([0,.034,0],[.001,.041,0],.00262,0x906d34,'soft',7)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    b.rod([0,.035,0],[Math.sin(a)*.0067,.037,Math.cos(a)*.0067],.00165,0x75802c,'soft',6)
  }
}

function foldingTool(b:Build){
  for(const s of [-1,1]){
    const y=s*.008
    cover(b,[-.04,y,.011],.096,.014,.012,m.nickel,'metal',.005)
    cover(b,[-.04,y,.0125],.091,.012,.002,m.aluminum,'metal',.005)
    for(const x of [-.079,0]){
      b.disc([x,y,.009],.0074,.015,m.iron,'machined',16)
      screw(b,x,y,.016,.0039)
    }
    b.detail(()=>{
      for(let i=0;i<3;i++)b.box([-.041,y+s*.007,.0027+.0034*i],[.067,.0015,.00174],m.iron,'metal')
    })
  }
  legend(b,[-.04,.008,.0131],.052,.0076,'STAINLESS','foil')
  b.at([0,-.008,.011],()=>{
    const blade=polygon([[-.006,.005],[.007,.007],[.037,.009],[.07,.007],[.089,.003],
      [.083,-.0004],[.065,-.005],[.024,-.007],[.008,-.006],[.004,-.004],[-.006,-.004]])
    hole(blade,.017,.003,.0026)
    stamp(b,blade,.0022,.003,m.nickel)
    b.quad([.008,-.006,.0023],[.067,-.005,.0023],[.08,-.001,.0023],[.006,-.003,.0023],m.silver,'metal')
  },[0,0,-.455])
}

function cutlery(b:Build){
  for(const i of [0,1]){
    b.at([.288+i*.037,.013,.145],()=>{
      const shape=polygon([[-.006,-.089],[-.008,-.085],[-.007,-.065],[-.004,.011],[-.005,.049],
        [.005,.049],[.004,.012],[.008,-.065],[.007,-.085],[.005,-.089]])
      stamp(b,shape,.004,.003,m.silver)
      if(i===0){
        const cup=(u:number,v:number):XYZ=>{
          const a=TAU*u,r=1-.956*v
          return [Math.sin(a)*r*.016,.066+Math.cos(a)*r*.027,.004+.009*r*r]
        }
        sheet(b,20,6,cup,m.silver,'metal')
        b.cable(Array.from({length:23},(_,j)=>cup(j/22,0)),.0008,m.aluminum,'metal',22,5)
      }else{
        b.box([0,.045,.004],[.02,.021,.004],m.aluminum,'metal',.002)
        for(const k of [-1.5,-.5,.5,1.5]){
          const x=.0058*k
          b.cable([[x,.051,.004],[x,.067,.005],[x,.079,.008],[x,.091,.014]],.00153,m.silver,'metal',7,6)
        }
      }
    },[-Math.PI/2,0,.018-i*.068])
  }
  b.box([.301,.021,.186],[.08,.006,.023],0x2e352d,'soft',.003)
  for(const x of [.262,.341])b.box([x,.015,.186],[.005,.017,.024],0x242922,'soft')
}

function patches(b:Build){
  const r=new Random(71)
  const points=[[.076,.197],[-.211,-.194],[-.256,.184],[-.137,.267],[.236,.136],
    [.143,-.217],[.013,-.012],[-.233,-.026],[-.265,-.26],[.203,-.209]]
  for(const [i,[x,z]] of points.entries()){
    const w=r.range(.044,.069),d=r.range(.044,.069)
    b.at([x,.012,z],()=>{
      const corners:XYZ[]=[[-w*.5,0,-d*.5],[-w*.5,0,d*.5],[w*.5,0,d*.5],[w*.5,0,-d*.5]]
      b.strip(corners.map(([x,,z])=>[x,-.007,z]),corners,0xbab6a7,'soft')
      const tape=i%4===0?m.nickel:i%4===1?0x6e6459:0xcec2ac
      sheet(b,8,4,(u,v)=>[(u-.5)*w,.0003*Math.sin(u*51+i)+.0003*Math.sin(26*v+5*u),
        (v-.5)*d+.0013*Math.sin(u*61)],tape,i%4===0?'metal':'soft',undefined,true)
      if(i%3===0)b.detail(()=>{
        for(let j=0;j<7;j++)b.rod([w*.45,0,d*(j-3)/8],[w*.61,.00041,d*(j-2.63)/8],
          .00035,m.tape,'soft',4)
      })
    },[0,r.range(-.127,.087),0])
  }
}

// ISS071-E-666899. Food stays on stripes, tabs and patches even when
// the viewer rolls to see the work surface as a vertical wall.
export function meal(b:Build){
  const r=new Random(4611)
  patches(b)
  for(const [u,z,angle] of [[-.114,.149,.14],[.169,.151,-.34],[.083,-.262,-.58],[-.073,-.237,.113],[-.285,-.235,.329],[.235,-.217,-.289],[.263,-.119,.27]]){
    b.at([u,.01,z],()=>{
      b.box([0,0,0],[.051,.003,.032],0x777366,'soft')
      b.box([0,.0026,0],[.044,.0033,.025],0x938e82,'soft')
      b.box([0,.009,-.009],[.036,.016,.004],0xaaa597,'soft')
    },[0,angle,0])
  }
  pizza(b,[.034,.012,-.049])
  tin(b,[.062,.013,.187],-.238)
  b.at([-.108,.013,.262],()=>foldingTool(b),[-Math.PI/2,0,-.21])
  cutlery(b)
  sauce(b,[-.202,.012,-.194],.364)
  b.at([-.26,.051,.18],()=>citrus(b),[.61,.075,.394])
  ration(b,r,[-.29,.11,-.253],[-.131,.45,.03],0,.98)
  ration(b,r,[.252,.099,-.227],[-.123,-.263,.045],1,.903)
  packet(b,[-.202,.018,-.015],[-1.545,.089,-.39],[.148,.163,.025],'slices',13)
  packet(b,[-.072,.099,-.273],[-.236,.375,.081],[.143,.183,.032],'slices',.86)
  packet(b,[.109,.089,-.267],[-.26,-2.304,-.094],[.129,.163,.03],'cheese',4)
  packet(b,[-.123,.073,.113],[-.393,.291,-.048],[.101,.133,.024],'olive',1.6)
  packet(b,[.207,.048,.117],[-.903,-.748,-.097],[.098,.124,.024],'olive',6)
  packet(b,[.263,.076,-.124],[-.06,-1.008,.131],[.103,.128,.022],'basil',2.9)
}
