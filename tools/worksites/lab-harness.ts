// Destiny's rigid umbilical. The IGOAL frame is canted 5.83 degrees
// about the lab axis. X runs forward, Z away from the pressure shell.
import {readFileSync} from 'node:fs'
import {CatmullRomCurve3,type Vector3} from 'three'
import {railOutline} from '../../src/station/rail-section'
import {cableSections} from './sections'
import {Worksite,type Fixture,type XYZ,V,X,Y,aluminum,charcoal,seal,silver,steel,champagne,white,tau} from './machine'

const both=[-1,1],origin:XYZ=[4.40613,-7.07,-.25021]
const outward=V([0,-.9948355,-.1015004]).normalize()
const across=outward.clone().cross(X)
const enamel=0xcac9c4,edge=0x939391,cloth=0xd8d5ca
const leads=[.1355,-.072,-.1355,.072]

// Extruded box channel with separate cover sections. The visible seam
// and rows of countersunk fasteners follow the STS-102 deployment view.
function spine(b:Fixture){
  b.panel([0,0,0],[2.438,.102,.0064],aluminum,.004,.0009,'metal')
  for(const s of both){
    b.box([0,.028*s,.038],[2.431,.0063,.071],edge,'metal')
    b.box([0,.042*s,.076],[2.435,.017,.005],aluminum,'metal')
  }
  for(const [a,d] of [[-1.219,-.48],[-.48,.555],[.555,1.219]]){
    b.panel([(a+d)/2,0,.076],[d-a-.0016,.1016,.0064],enamel,.003,.0009)
    b.detail(()=>{
      const n=Math.round((d-a)/.097)
      for(let i=0;i<=n;i++)for(const s of both){
        const x=a+.018+(d-a-.036)*i/n
        b.disc([x,s*.028,.07955],.0041,.001,steel,'metal',8)
        b.disc([x,s*.028,.0801],.0021,.0005,charcoal,'rubber',6)
      }
    })
  }
  // Both ends land on the original stanchion plates in IGOAL 543.
  b.panel([.019,0,-.024],[.132,.116,.015],edge,.008,.001,'anodized')
  for(const s of both)b.disc([.019+.036*s,0,-.0095],.017,.015,steel,'metal',12)
  b.corners([.019,0,-.0165],.104,.089,.005)
  b.panel([.019,0,.0918],[.051,.076,.0254],silver,.006,.001,'metal')
  b.turn([.019,0,.104],[[.016,0],[.016,.006],[.008,.006],[.008,.029]],steel,12)
  b.disc([.019,0,.137],.012,.012,champagne,'machined',6)
}

// Keep the measured fastener location. Extend the free end to leave
// six inches between collars for one pressurised glove.
function post(b:Fixture,x:number){
  b.at([x,0,0],()=>{
    b.panel([0,0,.0918],[.102,.051,.0254],enamel,.005,.001)
    b.panel([0,0,.133],[.049,.05,.059],aluminum,.006,.0014,'anodized')
    b.panel([0,0,.158],[.056,.054,.022],steel,.005,.001,'metal')
    b.turn([0,0,.168],[[.022,0],[.022,.004],[.019,.007],[.013,.007],[.013,.003],[0,.003]],aluminum,16)
    b.disc([0,0,.175],.01,.01,champagne,'machined',6)
    const start=.0345,end=start+.1524
    b.loft([.023,end+.011].map(d=>railOutline.map(([y,z]):XYZ=>[d,y,.161+z]).reverse()),0xccc5ae,'anodized')
    b.grip([start,0,.161],[end,0,.161],Y)
    for(const d of [start-.0055,end+.0055])b.panel([d,0,.161],[.011,.042,.023],enamel,.003,.001)
    b.corners([0,0,.1045],.078,.03,.004)
    b.detail(()=>{
      for(const s of both)b.box([s*.017,0,.1695],[.008,.003,.002],0x9a3d2e)
      b.tube([[-.022,-.014,.146],[-.043,-.014,.146],[-.043,.014,.146],[-.022,.014,.146]],.0037,silver,.008,'metal',8)
    })
  })
}

// The two short bridges stand over the channel beside the centre bolt.
function bridges(b:Fixture){
  for(const x of [-.1595,.306])b.at([x,0,0],()=>{
    for(const s of both){
      b.panel([s*.102,0,.085],[.04,.051,.012],aluminum,.004,.001,'metal')
      b.panel([s*.102,0,.131],[.014,.039,.086],silver,.003,.001,'anodized')
    }
    b.panel([0,0,.168],[.205,.035,.016],enamel,.004,.001)
    for(const s of both)b.disc([s*.101,0,.177],.0055,.003,steel,'metal',8)
  })
}

// Spring clips on top of the tray held the folded leads during launch.
// Leave the channels under the crosspieces open in the deployed state.
function clips(b:Fixture){
  for(const x of [-1.181,-.949,-.747,-.341,.088,1.181])b.at([x,0,0],()=>{
    b.panel([0,0,.083],[.076,.099,.008],silver,.004,.0008,'metal')
    for(const s of both)b.at([0,0,0],()=>{
      b.panel([0,.105,.117],[.076,.11,.0125],enamel,.006,.001)
      b.box([0,.049,.099],[.075,.006,.04],aluminum,'metal')
      b.panel([0,.104,.1253],[.029,.032,.0052],steel,.003,.0007,'metal')
      b.rod([-.006,.094,.138],[-.006,.114,.138],.011,edge,'anodized',10)
      b.rod([-.006,.091,.138],[-.006,.117,.138],.0065,seal,'rubber',8)
      b.detail(()=>{
        for(const a of both){
          b.tube([[a*.032,.04,.086],[a*.032,.051,.106],[a*.032,.13,.113]],.003,edge,.009,'metal',6)
          b.bolt(a*.027,.069,.1233,.0038)
        }
        b.panel([.005,.104,.144],[.035,.013,.005],aluminum,.002,.0006,'metal')
        b.box([.015,.104,.147],[.006,.013,.0015],0x464344,'rubber')
      })
    },[0,0,s===1?0:Math.PI])
  })
}

// Four double-ended parking sockets carried the cable plugs until the
// assembly was installed. Their empty recesses face along the beam.
function parking(b:Fixture){
  b.at([.835,0,0],()=>{
    b.panel([0,0,.146],[.005,.48,.134],silver,.006,.001,'anodized')
    b.panel([0,0,.212],[.039,.483,.004],aluminum,.003,.0008,'metal')
    for(const s of both){
      b.panel([0,s*.239,.081],[.114,.006,.005],steel,.001,.0007)
      for(const d of both)b.rod([.017*d,.239*s,.209],[.055*d,.239*s,.081],.0038,aluminum,'metal',6)
      b.rod([0,.23*s,.088],[0,.048*s,.084],.007,aluminum,'metal',8)
    }
    for(const y of [-.1755,-.069,.069,.1755]){
      b.panel([0,y,.173],[.011,.061,.062],edge,.005,.001,'metal')
      b.axis([-.115,y,.173],[.115,y,.173],length=>{
        b.disc([0,0,length*.5],.016,length-.046,white,'paint',12)
        for(const s of both)b.at([0,0,s===1?length:0],()=>{
          b.turn([0,0,0],[[.016,-.061],[.018,-.055],[.018,-.023],[.019,-.022],[.019,-.004],
            [.017,0],[.013,0],[.013,-.008]],enamel,16)
          b.disc([0,0,-.01],.013,.004,seal,'rubber',16)
          b.detail(()=>{
            b.disc([0,0,-.022],.0194,.004,champagne,'machined',16)
            b.disc([0,0,-.006],.008,.004,steel,'metal',12)
            b.turn([0,0,-.004],[[.006,0],[.006,.001],[.002,.001],[.002,0]],silver,8)
          })
        },[0,s===1?0:Math.PI,0])
      })
    }
  })
}

// Insulation stays continuous through each rubber-lined P clip.
function sleeve(b:Fixture){
  b.axis([-.01,0,0],[.01,0,0],len=>{
    b.turn([0,0,0],[[.0063,0],[.0084,0],[.0084,len],[.0063,len]],charcoal,10,'rubber')
    b.turn([0,0,0],[[.0084,.003],[.0101,.003],[.0101,.017],[.0084,.017]],silver,10)
  })
}
const stations=[-.787,-.535,-.166,.075,.367,.609,.838]
function guides(b:Fixture){
  for(const x of stations)for(const s of both){
    const raised=x===stations[0],side=raised?-1:1
    const z=raised?.067:.018,top=raised?z-.009:z+.009
    b.panel([x,.092*s,top+.003*side],[.051,.122,.006],silver,.005,.0009,'anodized')
    b.box([x,.036*s,.043],[.051,.011,.064],enamel)
    b.detail(()=>{
      const h=raised?-.018:.018
      b.rod([x,.039*s,top+h],[x,.141*s,top+.004*side],.0045,aluminum,'metal',6)
      b.disc([x,.104*s,top+h*.44],.007,.018,steel,'metal',8)
    })
    for(const y of [.072,.1355])b.at([x,s*y,z],()=>sleeve(b))
  }
}

const terminals=[.25,.069,-.021,.16]
const feed=[.178,-.011,-.073,.116]
function head(b:Fixture){
  // The hull rolls away near the forward end ring. The small shelf
  // carries the four elbow connectors over that angle change.
  b.panel([1.53,.114,-.017],[.218,.366,.009],aluminum,.012,.001,'anodized')
  for(const y of [-.038,.111,.265]){
    b.box([1.456,y,-.032],[.062,.042,.023],steel,'metal')
    b.panel([1.548,y,-.044],[.174,.006,.048],edge,.005,.001,'metal')
    b.bolt(1.456,y,-.0125,.0056)
  }
  for(const y of [-.042,.147]){
    b.panel([1.388,y,.011],[.051,.03,.076],edge,.004,.0009,'metal')
    b.panel([1.388,y,.047],[.033,.092,.008],aluminum,.004,.001,'metal')
    b.bolt(1.388,y,.051,.0048)
  }
  for(const y of feed)b.at([1.388,y,.06],()=>sleeve(b))
  for(const [i,y] of terminals.entries()){
    b.at([1.61,y,-.012],()=>{
      b.panel([0,0,.004],[.049,.053,.01],white,.005,.001)
      b.corners([0,0,.009],.037,.041,.003)
      b.turn([0,0,0],[[.02,.009],[.02,.016],[.016,.018],[.016,.044],
        [.019,.046],[.019,.057],[.015,.059]],steel,16)
      b.disc([0,0,.031],.017,.006,champagne,'machined',16)
      b.panel([0,0,.07],[.034,.033,.033],silver,.006,.0015,'metal')
      b.disc([0,0,.087],.011,.005,aluminum,'anodized',12)
      b.axis([-.014,0,.07],[-.064,0,.07],len=>{
        b.turn([0,0,0],[[.014,0],[.017,.003],[.017,.018],[.012,.023],[.011,.041],
          [.008,len],[.005,len]],white,12,'paint')
        b.detail(()=>{
          b.disc([0,0,.029],.0126,.007,i<2?0x8d3f35:0x435268,'anodized',12)
          b.disc([0,0,.006],.0176,.003,silver,'machined',16)
        })
      })
    })
  }
}

type Wire={points:XYZ[],radius:number}

// Register the straight sections to the clamp centres. Retain the
// survey at the remote bends, including the dive behind the raised
// shield. Truncate the invisible length below the cover.
function route(wire:Wire,i:number){
  const p=wire.points.map(t=>{
    const v=V(t).sub(V(origin))
    return V([v.x,v.dot(across),v.dot(outward)])
  })
  if(p[0].x<0)p.reverse()
  const y=leads[i],f=feed[i],plug=terminals[i]
  const bends=p.slice(17,p.findIndex(q=>q.x<-1.8))
  // The bottom flange seats on the aft mounting plate. Guide the
  // outer pair around its end before turning toward the lab handrail.
  if(y>0){
    const d=i===0?.037:0
    bends.splice(1,3,V([-1.169,y,.036]),V([-1.232-d,.064+d,.018]),
      V([-1.248-d,-.082,.009]),V([-1.233-d,-.226,0]))
  }else if(i===1)bends[1].z=.023
  // Parallel strain reliefs as the bundle enters the shield.
  const lane=[-.901,-.945,-.967,-.923][i]
  bends.push(V([-1.829,lane,-.177]),V([-1.905,lane-.006,-.209]),V([-1.979,lane-.008,-.276]))
  return new CatmullRomCurve3([
    V([1.56,plug,.058]),V([1.525,plug,.058]),
    V([1.465,(f+plug)*.5,.074]),V([1.412,f,.06]),V([1.365,f,.06]),
    V([1.263,y,.029]),V([1.222,y,.018]),V([1.18,y,.018]),
    ...stations.slice(1).reverse().map(x=>V([x,y,.018])),V([-.575,y,.018]),
    V([-.751,y,.067]),V([-.787,y,.067]),V([-.817,y,.067]),...bends,
  ])
}

function wireRun(b:Fixture,wire:Wire,i:number){
  const path=route(wire,i)
  const steps=path.points.length-1
  const frames=cableSections(path,path.points.map((_,j)=>j/steps),.22)
  let dist=0
  const rows=frames.map(({at,x,y},j)=>{
    if(j)dist+=frames[j-1].at.distanceTo(at)
    return Array.from({length:9},(_,k)=>{
      const a=tau*k/9+dist*.8
      const r=wire.radius*(1+.021*Math.sin(dist*83+a*3))
      return at.clone().addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)).toArray()
    })
  })
  b.loft(rows,(_,k)=>k===0?0xb1ab9e:cloth,'soft')
  b.detail(()=>{
    for(const x of [-.414,.24,1.055])b.face([x,leads[i],.018],X,Y,()=>{
      b.disc([0,0,0],.0075,.017,0xc2b9a5,'braid',10)
      b.disc([0,0,.002],.0078,.0045,0x505253,'rubber',10)
    })
    for(let k=20;k<steps-1;k+=3)hairpin(b,path.points[k],path.getTangent(k/steps))
  })
}

// Stand each saddle off the curved panel along its own local normal.
function hairpin(b:Fixture,p:Vector3,tangent:Vector3){
  const a=p.y-.0236,c=p.z+2.234
  const radial=V([0,a,c]).normalize()
  const leg=Math.hypot(a,c)-2.197
  if(leg<.016)return
  const seat=p.clone().addScaledVector(radial,-leg)
  b.face(seat.toArray(),radial,tangent,()=>{
    b.panel([0,0,.003],[.036,.018,.007],steel,.003,.0006,'anodized')
    b.disc([0,0,leg*.5],.005,leg,edge,'metal',8)
  })
  b.face(p.toArray(),tangent,radial,()=>{
    b.turn([0,0,0],[[.0063,-.006],[.009,-.006],[.009,.006],[.0063,.006]],silver,10)
  })
}

export function labHarness(){
  const wires:Wire[]=JSON.parse(readFileSync('.work/lab-harness.json','utf8'))
  const site=new Worksite('Destiny rigid umbilical')
  site.add(544,b=>b.face(origin,outward,across,()=>{
    spine(b)
    for(const x of [-1.067,1.093])post(b,x)
    bridges(b)
    clips(b)
    parking(b)
    guides(b)
    head(b)
    wires.forEach((wire,i)=>wireRun(b,wire,i))
  }))
  return site
}
