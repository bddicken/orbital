// Build the plugs and covers from the measured seats on Unity, Harmony
// and Tranquility. X in a socket's local frame is along the end ring.
import {readFileSync} from 'node:fs'
import {type Fixture,Worksite,V,X,Z,steel,seal,charcoal,aluminum,brass,silver,tau,type XYZ} from './machine'
import {pigtail} from './pigtail'
import {pmaLine} from './pma-lines'

export interface Port {
  id:number;i:number;point:XYZ;axis:XYZ;axial:boolean
  lead?:{radius:number;points:XYZ[]}
}

function flange(b:Fixture){
  // Scalloped shoulder with four hold-downs. Bury the back edge past
  // the change of slope at a seam between two panels.
  b.turn([0,0,0],[[.044,-.011],[.044,.007],[.041,.01],[.034,.01],
    [.034,.017],[.032,.019],[0,.019]],0xa2a19a,18,'anodized')
  b.detail(()=>{
    b.turn([0,0,0],[[.034,.011],[.035,.011],[.035,.015],[.034,.015]],seal,18,'rubber')
    b.corners([0,0,.01],.054,.052,.00375)
  })
}

// Tethered dust cover. The recess is real even at oblique angles. The
// thin keeper and the knurling can be culled independently at distance.
function cover(b:Fixture,seed:number){
  const cold=seed%4===0
  b.turn([0,0,0],[[.027,.017],[.029,.02],[.029,.031],[.027,.034],
    [.022,.034],[.02,.032],[0,.032]],cold?0x968a72:0x7d8182,20,'anodized')
  b.detail(()=>{
    const grip=(z:number):XYZ[]=>Array.from({length:48},(_,i)=>{
      const a=tau*i/48,r=i%2?.029:.03035
      return [Math.cos(a)*r,Math.sin(a)*r,z]
    })
    b.strip(grip(.021),grip(.03),silver,'metal')
    b.turn([0,0,0],[[.026,.031],[.0277,.032],[.0265,.0347],[.023,.0347],[.022,.033]],
      cold?brass:aluminum,22,'metal')
    b.turn([0,0,0],[[.016,.032],[.015,.0328],[.013,.0328],[.012,.032]],0x44433e,18,'anodized')
    b.panel([0,0,.0345],[.027,.008,.005],silver,.002,.0009,'metal')
    b.bolt(0,0,.037,.0034)
    b.cable([[.022,-.005,.029],[.032,-.012,.029],[.039,-.024,.021],
      [.045,-.01,.018],[.042,.006,.012],[.038,.003,.009]],.00088,0x92825f,'braid',11,5)
  })
}

function plug(b:Fixture,h:number,small=false,cable=false){
  const r=small?.016:.027
  b.turn([0,0,0],[[.024,.017],[.031,.019],[.031,.032],[.029,.037],[r,.041],
    [r,h-.022],[r+.002,h-.019],[r+.002,h-.008],[r-.002,h-.005],[0,h-.005]],
    small?0x797b7a:0xababa4,18,'metal')
  b.turn([0,0,0],[[r-.003,h-.007],[r-.003,h-.002],[r-.006,h],[0,h]],charcoal,18,'rubber')
  b.detail(()=>{
    b.disc([0,0,.024],.032,.006,steel,'anodized',18)
    b.disc([0,0,.035],.0303,.0036,brass,'metal',18)
    b.disc([0,0,h-.014],r+.0026,.0045,0x5b6364,'rubber',18)
    if(!cable){
      b.disc([0,0,h-.001],r*.49,.003,0x757270,'anodized',16)
      b.bolt(0,0,h+.0005,r*.34)
    }
    if(h>.094){
      // A sprung bail and hinge pins on opposite faces of the connector.
      for(const s of [-1,1]){
        const x=s*(r+.003)
        b.rod([0,0,.057],[x,0,.057],.0055,brass,'metal',12)
        b.bolt(x,0,.057,.0045,X.clone().multiplyScalar(s))
      }
      const x=r+.001
      b.tube([[-x,0,.057],[-x,-.043,h-.025],[x,-.043,h-.025],[x,0,.057]],.0027,silver,.009,'metal',7)
      b.rod([-.014,-.043,h-.025],[.014,-.043,h-.025],.0042,seal,'rubber',10)
      b.disc([0,0,h-.032],r+.0008,.008,small?0xa89362:0x547589,'paint',18)
    }
  })
}

// Axial port bolts sit on the conical transition, in pairs either side
// of a rail. The aft and forward shields have different recess depths.
function endBolt(b:Fixture,h:number){
  b.turn([0,0,0],[[.026,-.016],[.026,.003],[.024,.006],[.021,.006],
    [.021,h-.003],[.018,h],[0,h]],0x999994,18,'metal')
  b.bolt(0,0,h,.015)
  b.detail(()=>b.disc([0,0,.002],.0268,.003,0x665f50,'anodized',18))
}

function unity(site:Worksite,entries:Port[]){
  const mates=new Map<number,number>()
  for(const sign of [-1,1]){
    const row=entries.filter(p=>p.point[0]<-6&&p.point[1]<-6.49&&sign*p.point[2]>0)
      .sort((a,b)=>sign*(a.point[2]-b.point[2]))
    if(row.length!==8)throw Error('Unexpected number of PMA plugs')
    row.forEach((p,i)=>mates.set(p.i,i))
  }
  for(const p of entries){
    const i=p.i
    site.add(p.id,b=>b.face(p.point,V(p.axis),X,()=>flange(b)))
    if(mates.has(i)){
      site.add(320,b=>pmaLine(b,p,mates.get(i)!))
      continue
    }
    // Covers, two sets of connections to the lab, and the adjacent
    // cable looms installed with Z1. Do not leave a cap under a plug.
    const z1=[97,108,109,111,113,114,115].includes(i)
    const lab=[71,72,74,100].includes(i)
    const element=i===104?0:z1||i===72||i===74?553:lab?538:p.id
    site.add(element,b=>b.face(p.point,V(p.axis),X,()=>{
      if(i===104)plug(b,.104,false,true)
      else if(i===81||z1)plug(b,.152+(i%3)*.006)
      else if(lab)plug(b,i===100?.078:i===71?.134:.188,i===71)
      else cover(b,i)
    }))
    if(p.lead)site.add(element,b=>pigtail(b,p,.104))
  }
}

function harmony(site:Worksite,p:Port){
  const i=p.i
  if(p.axial){
    const up=V([0,p.point[1]+4.85,p.point[2]]).normalize()
    site.add(p.id,b=>b.face(p.point,V(p.axis),up,()=>endBolt(b,p.axis[0]<0?.013:.033)))
    return
  }
  const truss=i>=48&&i<=60||i>=77&&i<=81
  const thin=i===77||i===79||i===81||i===58
  const weta=i>=84&&i<=86
  site.add(p.id,b=>b.face(p.point,V(p.axis),X,()=>{
    flange(b)
    if(!truss&&!weta)cover(b,i)
  }))
  if(truss)site.add(512,b=>b.face(p.point,V(p.axis),X,()=>plug(b,thin?.086:p.point[2]<0?.132:.156,thin)))
  if(weta)site.add(314,b=>b.face(p.point,V(p.axis),X,()=>{
    b.turn([0,0,0],[[.029,.017],[.029,.024],[.022,.029],[.022,.032],[0,.032]],steel,18,'anodized')
    b.disc([0,0,.033],.018,.003,seal,'rubber',18)
  }))
  if(weta)site.add(314,b=>pigtail(b,p,.0345))
}

function tranquility(site:Worksite,p:Port){
  const h=p.i===98?.141:.128
  site.add(p.id,b=>b.face(p.point,V(p.axis),Z,()=>{
    flange(b)
    if(p.lead)plug(b,h,false,true)
    else cover(b,p.i)
  }))
  if(p.lead)site.add(p.id,b=>pigtail(b,p,h))
}

export function receptacles(){
  const ports:Port[]=JSON.parse(readFileSync('.work/node-ports.json','utf8'))
  const node1=new Worksite('Unity rings'),node2=new Worksite('Harmony rings'),node3=new Worksite('Tranquility rings')
  unity(node1,ports.filter(p=>p.id===296))
  for(const p of ports){
    if(p.id===307)harmony(node2,p)
    if(p.id===317)tranquility(node3,p)
  }
  return [node1,node2,node3]
}
