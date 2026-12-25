import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {Build,Random,type XYZ} from '../interior/mesh'
import {perforation,pvrPitch,pvrTilt} from '../../src/station/pvr'

// Aligned to the deployment brackets on P4 and S4. The enclosure at
// the edge is thicker than the honeycomb sandwich between the panels.
const w=1.5811,h=.889,depth=.00935
const {x:cx,y:cy}=perforation
const {sin,cos,PI,abs,max}=Math
const tan=0xc3b99e,dark=0x424143,steel=0xb4b5b5
const random=new Random(441046)

function radius(a:number,exit:boolean){
  const roughness=1+.085*sin(3*a+1.31)+.057*cos(7*a)+.034*cos(14*a)+.019*cos(21*a+1.65)
  if(exit)return [cos(a)*.043*roughness,sin(a)*.061*roughness]
  return [cos(a)*.00655*roughness,sin(a)*.00842*roughness]
}

function skin(b:Build,coat:number,side:number,damage:boolean){
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[]
  const z=depth*side
  const point=(x:number,y:number,offset=0)=>{
    const flex=sin((x+w)*PI/(2*w))*sin((y+h)*PI/(2*h))
    const flat=damage&&max(abs(x-cx),abs(y-cy))<.145
    const uneven=flat?0:.00083*flex*sin(x*6+y*3)*cos(y*8)
    vertices.push(x,y,z+offset+uneven)
    // A separate UV tile identifies the spalled entry face without
    // requiring another material or a texture for the rest of the panel.
    uv.push((x/w+1)*.5+(damage&&side>0?2:0),(y/h+1)*.5)
    return uv.length/2-1
  }
  const face=(a:number,b:number,c:number,d:number)=>{
    if(side>0)indices.push(a,b,c,a,c,d)
    else indices.push(a,c,b,a,d,c)
  }
  const half=.144,cols=14,rows=9
  const xs=Array.from({length:cols+1},(_,i)=>w*(2*i/cols-1))
  const ys=Array.from({length:rows+1},(_,i)=>h*(2*i/rows-1))
  if(damage){
    // Split out a local square for the actual aperture. Keep the outer
    // sheet flat at the seam so adjacent triangles cast a clean shadow.
    const splice=(list:number[],v:number)=>{
      const i=list.findIndex(x=>x>v-half)
      list.splice(i,list.filter(x=>abs(x-v)<half).length,v-half,v+half)
    }
    splice(xs,cx)
    splice(ys,cy)
  }
  for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
    const x=xs[i],y=ys[j]
    const d=point(x,y)
    if(!i||!j||(damage&&x===cx+half&&y===cy+half))continue
    face(d-xs.length-1,d-xs.length,d,d-1)
  }
  if(damage){
    const exit=side<0,n=96,steps=[0,.04,.13,.31,.64,1]
    for(let j=0;j<steps.length;j++)for(let i=0;i<n;i++){
      const a=i*2*PI/n
      const f=steps[j],s=half/max(abs(cos(a)),abs(sin(a)))
      const [u,v]=radius(a,exit)
      const x=cx+(1-f)*u+f*s*cos(a),y=cy+(1-f)*v+f*s*sin(a)
      const welt=exit?.00486:.00112
      const offset=side*welt*(1-f)**9*(.774+.428*cos(a*7)+.167*sin(a*21))
      const d=point(x,y,offset)
      const prev=i===0?d+n-1:d-1
      if(j)face(prev,d,d-n,prev-n)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  b.piece(g,new Matrix4(),coat,'pvr')
  g.dispose()
}

// A small aperture on the incident side, a much larger irregular exit
// with torn-back petals on the opposite face. The real apertures were
// reported at 18 by 13 mm and 130 by 100 mm respectively.
function impact(b:Build){
  const plate=0x807661
  for(const [angle,arc,length,bend] of [[.01,1.58,.026,.64],[1.52,.86,.014,.91],[2.37,.68,.017,1.3],
    [3.26,1.45,.031,1.02],[4.44,1.11,.021,.88],[5.37,1.42,.022,.74]]){
    const n=20
    const flap=new BufferGeometry(),positions:number[]=[],faces:number[]=[]
    for(let i=0;i<=n;i++){
      const t=i/n,a=angle+arc*(t-.5)
      const [u,v]=radius(a,true)
      const distortion=length*sin(PI*t)**.72*(.963+.12*cos(a*19)+.08*sin(a*34))
      for(let j=0;j<=7;j++){
        const f=j/7
        const fold=bend+1.33*f+.33*sin(t*5.4)
        const along=cos(fold)*f*distortion
        const height=sin(fold)*f*distortion
        const s:XYZ=[cx+u-along*cos(a),cy+v-along*sin(a),-depth+.0006-height]
        const k=i*8+j
        positions.push(...s)
        if(i&&j)faces.push(k-9,k-8,k,k-9,k,k-1)
      }
    }
    flap.setAttribute('position',new Float32BufferAttribute(positions,3))
    flap.setIndex(faces)
    flap.computeVertexNormals()
    b.piece(flap,new Matrix4(),0xc1bbb6,'metal')
    flap.dispose()
  }
  // Cast side walls, with the torn honeycomb crushed toward the entry.
  const ring=(exit:boolean,depth:number,scale:number):XYZ[]=>Array.from({length:96},(_,i)=>{
    const [u,v]=radius(i*2*PI/96,exit)
    return [cx+u*scale,cy+v*scale,depth]
  })
  b.strip(ring(true,-.0104,1),ring(true,.004,1.04),plate,'metal')
  b.strip(ring(false,.0103,1),ring(false,.0078,1),0x635c58,'metal')
  // Part of a flow tube is visible, offset from the through-hole.
  b.rod([cx-.052,cy+.026,.0004],[cx+.054,cy+.026,.0004],.0012,0xc7c5c2,'metal',12)
  b.box([cx,cy+.026,.003],[.113,.0058,.0039],0x756f60,'metal')
  const size=.00392
  for(let i=-9;i<=9;i++)for(let j=-7;j<=7;j++){
    const x=(j+(i&1)*.5)*size*1.73205,y=i*size*1.5
    const q=(x/.046)**2+(y/.064)**2
    const r=(x/.0103)**2+(y/.0129)**2
    if(q>1.02||r<1.03||abs(y-.026)<.004)continue
    const d=.007-.0125*q+random.range(-.0022,.0019)
    // Each hex shares three walls with the previous row.
    for(let k=0;k<3;k++){
      const a=k*PI/3+PI/6
      const p:XYZ=[cx+x+size*cos(a),cy+y+size*sin(a),d]
      const t=a+PI/3
      const s:XYZ=[cx+x+size*cos(t),cy+y+size*sin(t),d+random.range(-.0014,.0014)]
      b.quad(p,s,[s[0],s[1],depth],[p[0],p[1],depth],random.pick([0x766954,0x595247,0x9d8972,0x413d38]),'metal')
    }
  }
}

function facePair(b:Build,damage=false){
  const tone=random.pick([0xe4e4e4,0xe5e6e3,0xe8e7e3,0xe5e7e6])
  for(const sign of [-1,1])skin(b,tone,sign,damage)
  if(damage)impact(b)
  const edge=(z:number):XYZ[]=>[[-w,-h,z],[w,-h,z],[w,h,z],[-w,h,z]]
  b.strip(edge(-depth),edge(depth),0xa8aaa7,'metal')
}

function straps(b:Build){
  for(const s of [-1,1]){
    // Armoured edges with two feed channels. The narrow dark inlay is
    // visible in imagery from the ram side of the truss.
    b.box([s*(w-.016),0,0],[.033,2*h,.026],0xa0a09c,'metal')
    b.box([s*(w-.011),0,0],[.015,2*h-.04,.028],0x515458,'metal')
    b.box([s*(w+.048),0,0],[.091,2*h+.014,.057],0xc8c9c5,'paint')
    b.box([s*(w+.048),0,0],[.046,2*h-.081,.059],0xbcbdb8,'metal')
    b.box([s*(w+.092),0,0],[.008,2*h+.019,.06],0x817a70,'metal')
    for(const f of [-1,1]){
      const v=s*(w+.05)
      b.rod([v,-h-.012,f*.029],[v,h+.012,f*.029],.0087,0xc4bdac,'metal',8)
      const t=f*(h-.038)
      b.box([v,t,0],[.098,.106,.067],0x595858,'metal')
      b.box([v,t,0],[.102,.036,.07],tan,'metal')
      // Hinges and launch restraints.
      const x=.762*s
      b.box([x,t,0],[.181,.077,.061],0x595957,'metal')
      b.box([x,t,0],[.135,.053,.065],0xa7a6a3,'metal')
      b.box([s*.974,t,0],[.032,.092,.047],0x928776,'metal')
      for(const dx of [-.043,.043])b.disc([x+dx,t,0],.008,.069,tan,'metal',6)
      b.box([s*.48,f*(h-.009),0],[.35,.019,.024],0xd5d5d2,'paint')
    }
    for(const y of [-.501,0,.501])b.box([s*(w+.045),y,0],[.102,.035,.078],tan,'metal')
  }
}

function assembly(b:Build){
  const a=.163
  for(const s of [-1,1]){
    const x=s*(w+.115)
    const k=6
    for(let i=0;i<7;i++){
      const alt=i%2?-1:1
      const reach=i===k?.5:1
      const top=(i-.5)*pvrPitch
      const z=-a*alt
      b.at([x,top,z],()=>{
        b.at([0,0,0],()=>{
          const span=reach*Math.hypot(pvrPitch,2*z)
          b.box([0,span*.5,0],[.024,span,.047],0x8f887f,'metal')
          for(const s of [-1,1])b.box([0,span*.5,.021*s],[.029,span,.009],0xbebbb3,'metal')
          b.box([0,.062,0],[.034,.13,.052],dark,'metal')
        },[-Math.atan2(2*z,pvrPitch),0,0])
        b.rod([-.069*s,pvrPitch*.5,-z],[s*.025,pvrPitch*.5,-z],.0251,steel,'metal',10)
        b.rod([s*.025,pvrPitch*.5,-z],[s*.035,pvrPitch*.5,-z],.015,dark,'metal',6)
        b.rod([-.017,0,0],[.019,0,0],.0261,tan,'metal',10)
        b.rod([s*.017,0,0],[s*.028,0,0],.013,dark,'metal',8)
      })
      if(!i)continue
      const m=s*(w+.049)
      b.at([0,top,-z],()=>{
        const p=s*.762
        b.rod([p-.091,0,0],[p+.091,0,0],.021,tan,'metal',10)
        b.rod([p-.031,0,0],[p+.031,0,0],.024,dark,'metal',10)
        b.rod([m-.043,0,0],[m+.043,0,0],.0221,dark,'metal',10)
        b.rod([s*.963,0,0],[s*.992,0,0],.016,steel,'metal',8)
        for(const d of [-1,1]){
          b.box([p,d*.034,-alt*.013],[.127,.05,.023],0x6c6662,'metal')
          const t=m+d*.019
          b.cable([[m,-.107,-alt*.014],[t,-.067,-alt*.052],[t,0,-alt*.067],
            [t,.067,-alt*.052],[m,.107,-alt*.014]],.0082,0xafaca4,'metal',8,6)
        }
      })
    }
  }
}

export function powerRadiators(){
  const main=new Build(),intact=new Build(),strike=new Build()
  for(const b of [main,intact,strike]){
    b.face([0,0,0],new Vector3(1,0,0),new Vector3(0,-1,0),()=>{
      for(let k=0;k<7;k++){
        const alt=k%2?-1:1
        b.at([0,k*pvrPitch,alt*.0068],()=>{
          if(b===main){
            straps(b)
            if(k!==2)facePair(b)
          }else if(k===2)facePair(b,b===strike)
        },[-alt*pvrTilt,0,0])
      }
      if(b===main)assembly(b)
    })
  }
  return new Map([['Power radiator',main],['Third panel',intact],['Impact opening',strike]])
}
