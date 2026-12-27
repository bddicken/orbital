import sharp from 'sharp'
import {bays,trayChart,trayMasks} from './rollout-trays.mjs'
import {covers} from './rollout-struts.mjs'
import {brackets} from './rollout-brackets.ts'
import {Accessor} from '@gltf-transform/core'
import {Matrix4,Vector3} from 'three'

const {sin,cos,PI,sign}=Math

// The retaining bands run around the drum. Use the filtered image at
// range and resolve the edges of the bands individually up close. The
// old flat panel artwork below it is free for the two white sleeves.
export async function drumWrap(image){
  const {data,info:{width,height,channels}}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  if(width!==1024||height!==1024)throw Error('Unexpected iROSA atlas layout')
  for(let y=554;y<height;y++){
    const color=y<764?[231,228,218,255]:[239,236,228,255]
    for(let x=0;x<630;x++)data.set(color,(y*width+x)*channels)
  }
  trayMasks(data,width)
  // Wrapped straps. Keep the sewn border in a continuous chart to
  // avoid losing its narrow bands in the distant version of the mesh.
  for(let y=376;y<512;y++)for(let x=632;x<1000;x++){
    const u=(x+.5-648)/336
    const edge=Math.min(u,1-u)
    const color=edge<.063?[147,112,84]:[77,53,51]
    const thread=1+.076*cos(x*.59)-.24*Math.exp(-Math.abs(edge-.084)*314)
    for(let k=0;k<3;k++)data[4*(y*width+x)+k]=Math.round(color[k]*thread)
    data[4*(y*width+x)+3]=255
  }
  const base=[233,180,83]
  for(let x=16;x<528;x++)for(let y=357;y<528;y++){
    const i=(y*width+x)*channels
    const phase=(.51-(x+.5)/width)/.49*18.36-.957
    const edge=Math.abs(phase-Math.round(phase))
    const shade=.88+.098*(1-Math.exp(-edge*17))+.015*sin(phase*PI*2)
    const ink=Math.max(0,Math.min(1,(.069-edge)*26))
    for(let k=0;k<3;k++)data[i+k]=Math.round(base[k]*shade*(1-.79*ink))
  }
  return sharp(data,{raw:{width,height,channels}}).png().toBuffer()
}

// Geometry fitted to the IGOAL deployment frames. The two outer spars
// are spring-open slit tubes. The film itself is a different material,
// with a little slack and a moving edge all the way down its length.
// Solid swatches on IROSA_Diffuse. These parts travel in the original
// hardware mesh, with the original component identifiers and lighting.
const white=[.814,.564],silver=[.689,.69],alloy=[.938,.687]
const dark=[.813,.934],gold=[.688,.564],steel=[.811,.689]
const axis=new Vector3(0,1,0)

export function rollout(doc,pivot){
  const points=[],normals=[],uv=[],elements=[],faces=[]
  const tubes=[],tabs=[],drums=[],endStraps=[],trays=[]
  let material,hems=0,cranks=0,hinges=0,terminals=0,locks=0,ribs=0
  let beam,legY,kitElement,sleeves=0,mounts=0,caps=0
  const along=sign(pivot[0]),sunward=-sign(pivot[2])
  const angle=PI/18
  const span=new Vector3(along*cos(angle),0,sunward*sin(angle))
  const front=new Vector3(-along*sin(angle),0,sunward*cos(angle))
  const origin=new Vector3(...pivot)
  const at=(x,y,z)=>origin.clone().addScaledVector(span,x).addScaledVector(axis,y).addScaledVector(front,z)
  const corner=(p,n,color,element)=>{
    points.push(p.x,p.y,p.z)
    normals.push(n.x,n.y,n.z)
    uv.push(...color)
    elements.push(element)
  }
  function quad(a,b,c,d,color,element,radial){
    const n=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
    const j=elements.length
    corner(a,radial?.[0]??n,color,element)
    corner(b,radial?.[1]??n,color,element)
    corner(c,radial?.[2]??n,color,element)
    const fan=c.equals(d)
    if(!fan)corner(d,radial?.[3]??n,color,element)
    if(fan)faces.push(...(radial&&n.dot(radial[0])<0?[j,j+2,j+1]:[j,j+1,j+2]))
    else if(radial&&n.dot(radial[0])<0)faces.push(j,j+2,j+1,j,j+3,j+2)
    else faces.push(j,j+1,j+2,j,j+2,j+3)
  }
  function tube({start,end,y,z,r,element}){
    const steps=36
    const radial=i=>{
      const angle=-PI+.043+(2*PI-.086)*i/steps
      return axis.clone().multiplyScalar(sin(angle)).addScaledVector(front,cos(angle))
    }
    const ring=(s,n,rad=r)=>at(s,y,z).addScaledVector(n,rad)
    const stations=[start,start+.34,end-.35,end]
    const u=s=>.02+.57*(s-start)/(end-start)
    // The long surface is single thickness. Only the rolled edges
    // and open ends need a short return on the inside.
    for(let i=0;i<steps;i++){
      const a=radial(i),b=radial(i+1)
      const va=.56+.16*i/steps,vb=.56+.16*(i+1)/steps
      for(let k=1;k<stations.length;k++){
        const s=stations[k-1],t=stations[k]
        quad(ring(s,a),ring(s,b),ring(t,b),ring(t,a),alloy,element,[a,b,b,a])
        uv.splice(-8,8,u(s),va,u(s),vb,u(t),vb,u(t),va)
      }
      for(const s of [start,end]){
        const outward=span.clone().multiplyScalar(s===start?-1:1)
        quad(ring(s,a),ring(s,b),ring(s,b,r-.0038),ring(s,a,r-.0038),white,element,
          [outward,outward,outward,outward])
      }
    }
    for(const i of [0,steps]){
      const n=radial(i)
      quad(ring(start,n),ring(end,n),ring(end,n,r-.0038),ring(start,n,r-.0038),steel,element)
    }
  }
  // A cradle wraps the slit tube. The mounting foot seats inside the
  // root beam so it remains connected after reducing the beam's bevels.
  function saddle({start,end,y,z,r,element}){
    const p=(x,w,h)=>at(start+x,y+w,z+h)
    const ring=(x,t,h)=>p(x,sin(t)*h,cos(t)*h)
    const box=(x1,x2,w1,w2,h1,h2,tint)=>{
      const a=p(x1,w1,h1),b=p(x1,w2,h1),c=p(x1,w2,h2),d=p(x1,w1,h2)
      const e=p(x2,w1,h1),f=p(x2,w2,h1),g=p(x2,w2,h2),h=p(x2,w1,h2)
      for(const face of [[a,b,c,d],[e,h,g,f],[a,e,f,b],[d,c,g,h],[a,d,h,e],[b,f,g,c]])
        quad(...(along===sunward?face.reverse():face),tint,element)
    }
    // The two securing flanges are formed in the same curved sheet.
    const profile=[[.019,r-.006],[.019,r+.012],[.037,r+.012],[.042,r+.007],
      [.139,r+.007],[.144,r+.012],[.162,r+.012],[.162,r-.006]]
    const steps=16
    for(let i=0;i<steps;i++){
      const a=(i*2/steps-1)*1.84,b=a+3.68/steps
      for(let j=1;j<profile.length;j++){
        const [x,d]=profile[j-1],[u,e]=profile[j]
        const face=[ring(x,a,d),ring(x,b,d),ring(u,b,e),ring(u,a,e)]
        quad(...(along===sunward?face.reverse():face),j===4?steel:dark,element)
      }
    }
    // The transverse drum is tangent to the end of each boom. Give
    // the bearing block some purchase on both curved surfaces.
    const tip=end-start
    box(tip-.075,tip-.006,-.042,.042,.066,.118,dark)
    box(.025,.158,-.035,.035,.086,.108,alloy)
    box(.06,.175,-.019,.019,.103,.218,steel)
    box(.056,.182,-.058,.058,.209,.24,silver)
    for(const side of [-1,1]){
      // Side flanges and a transverse pin through the clevis.
      const w=side*.022
      box(.055,.167,w-.005,w+.005,.101,.216,alloy)
      const head=(i,r,s)=>p(.107+r*cos(i*PI/3),s*side,.15+r*sin(i*PI/3))
      for(let i=0;i<6;i++){
        const a=head(i,.017,.025),b=head(i+1,.017,.025)
        const c=head(i+1,.017,.037),d=head(i,.017,.037)
        quad(a,b,c,d,dark,element)
        const tip=head(i,0,.037)
        quad(d,c,tip,tip,silver,element)
      }
    }
  }
  function drum({x,z,lo,hi,element},straps){
    const side=sign(hi+lo),width=hi-lo
    const center=at(x,side>0?lo:hi,z)
    // The root and deployment bearings stay in their original frames.
    // Use a continuous stepped surface through the journal and end cap.
    const radius=t=>span.clone().multiplyScalar(sin(t)).addScaledVector(front,cos(t))
    const seat=(s,r,n)=>center.clone().addScaledVector(axis,s*side).addScaledVector(n,r)
    const shoulder=width-.614
    const profile=[
      [0,.1335],[shoulder,.1335,null],[shoulder,.14,dark],[shoulder+.084,.14,dark],
      [shoulder+.084,.131,steel],[width-.026,.131,white],[width-.022,.135,dark],
      [width-.005,.135,dark],[width,.129,dark],[width,.124,dark],
      [width,.041,alloy],[width+.006,.041,gold],[width+.006,.027,gold],
      [width+.009,.027,steel],[width+.009,0,steel],
    ]
    // The first strap lands about one pitch outboard from the inner
    // bearing. Use the actual retained end tabs to register both drums.
    const first=(straps[0]-(side>0?lo:hi))*side
    const pitch=(straps[17]-straps[0])*side/17
    const band=s=>.51-.49*((s-first)/pitch+.957)/18.36
    if(Math.abs(band(0)-.51)>.003||Math.abs(band(shoulder)-.02)>.003)
      throw Error('Band outside the drum atlas at '+pivot)
    const sides=40
    const inward=axis.clone().multiplyScalar(-side)
    for(let i=0;i<sides;i++){
      const a=radius(i*2*PI/sides),b=radius((i+1)*2*PI/sides)
      quad(seat(0,.1335,a),seat(0,.1335,b),center,center,alloy,element,[inward,inward,inward])
      for(let j=1;j<profile.length;j++){
        const [s,r]=profile[j-1],[t,h,paint]=profile[j]
        const normal=v=>v.clone().multiplyScalar(t-s).addScaledVector(axis,(r-h)*side).normalize()
        const na=normal(a),nb=normal(b)
        quad(seat(s,r,a),seat(s,r,b),seat(t,h,b),seat(t,h,a),paint??gold,element,[na,nb,nb,na])
        if(!paint){
          const va=.36+.148*i/sides,vb=.36+.148*(i+1)/sides
          uv.splice(-8,8,band(s),va,band(s),vb,band(t),vb,band(t),va)
        }else if(paint===white){
          const va=.77+.2*i/sides,vb=.77+.2*(i+1)/sides
          uv.splice(-8,8,.02,va,.02,vb,.59,vb,.59,va)
        }
      }
    }
  }

  // Both the flight kit and the lower strut can be displaced relative
  // to the drum and wing. Measure in the inclined deployment plane,
  // where the hardware for either end of the truss is interchangeable.
  function layout(){
    if(!beam||legY===undefined)throw Error('Missing roll-out frame at '+pivot)
    const u=(drums[0].x+drums[1].x)*.5-19
    const y=drums.reduce((sum,d)=>sum+(d.lo+d.hi)*.25,0)
    const h=(drums[0].z+drums[1].z)*.5
    const center=at(u,y,h).sub(origin)
    const offset=beam.clone().sub(new Vector3(u,y*along*sunward,h)).sub(new Vector3(-.10487,-.00049,.09521))
    const leg=legY-y*along*sunward-offset.y+.71075
    if(offset.length()>.006||Math.min(Math.abs(leg),Math.abs(leg-.039))>.0005)
      throw Error('Unexpected roll-out kit displacement at '+pivot)
    const pack=n=>Math.round(n*1e4)
    return {base:center.toArray().map(pack),kit:offset.toArray().map(pack),leg:pack(leg)}
  }

  // Retain the measured spacing between the 96 rows of tabs on each
  // edge. The source has pairs of flat rectangles hovering on either
  // side of the old film. Keep their positions along the wing only.
  function replace(p,{lo,hi,vertices},keep,kit){
    const spanX=hi[0]-lo[0],width=hi[1]-lo[1]
    const element=p.getAttribute('_ELEMENT').getScalar(vertices[0])
    const x=(lo[0]+hi[0])*.5,y=(lo[1]+hi[1])*.5,z=(lo[2]+hi[2])*.5
    const count=vertices.length/3
    if(count===399&&width>1.55&&width<1.58){
      const xyz=p.getAttribute('POSITION').getArray()
      const point=new Vector3()
      const min=new Vector3(Infinity,Infinity,Infinity),max=min.clone().negate()
      for(const i of vertices){
        point.fromArray(xyz,3*i).sub(origin)
        point.set(point.dot(span),point.y*along*sunward,point.dot(front))
        min.min(point);max.max(point)
      }
      beam=min.add(max).multiplyScalar(.5)
    }
    // The diagonal brace shares a connected component with the two
    // handrail saddles and a metal clevis. Keep these original faces.
    if(count===401||count===829||count===236){
      if(count===401){
        const tex=p.getAttribute('TEXCOORD_0').getArray()
        const seats=vertices.filter(i=>tex[2*i+1]>.65)
        if(seats.length!==79*3)throw Error('Unexpected diagonal brace at '+pivot)
        keep.push(...seats)
      }
      if(count===236&&y*along*sunward<-.55)legY=y*along*sunward
      kitElement=element
      sleeves++
      return true
    }
    if(kit){
      // Keep the beam, webs, centre catch and all eight handrail
      // assemblies. Re-seat the shoes, fasteners and red latches below.
      if(count===399||count===176||count===20&&(width<.022||Math.abs(y)<.035)||
        count===85||count===190||count===43||count===16||count===32||count===12&&width<.052)return false
      mounts++
      return true
    }
    // The four plain elbow plugs, two brackets and six posts with
    // their feet are now part of the common inboard beam assembly.
    const station=x*cos(angle)+z*sin(angle)
    if(station>1.075&&station<1.255&&z*cos(angle)-x*sin(angle)>1.287&&Math.abs(y)<2.12){
      terminals++
      return true
    }
    // The four lifting ears and root hinge leaves use the common
    // beam frame. Keep the handholds on their original rail paths.
    const across=Math.abs(y),depth=z*cos(angle)-x*sin(angle)
    const ear=station>1.08&&station<1.23&&across>2.22&&across<2.28&&width<.14&&depth>.95&&depth<1.45
    const leaf=station>1.285&&station<1.465&&(across<.1||Math.abs(across-2.43)<.06)&&
      (count===50&&width>.04&&width<.065||count===12&&width>.01&&width<.02)
    if(ear||leaf){
      locks++
      return true
    }
    // Four formed transverse ribs, two short stays and the two
    // parts of the lower socket on either side of the fold.
    if(station>1.0&&station<1.485&&depth>.723&&depth<1.2){
      const socket=count===122&&across>.69&&across<.75||count===10&&across>.68&&across<.79&&width>.08&&width<.116
      const rib=(count===110||count===76)&&width>.014&&width<.026&&spanX>.35&&spanX<.38
      const stay=(count===12||count===18)&&width>.016&&width<.032&&spanX>.055&&spanX<.08
      if(socket||rib||stay){
        ribs++
        return true
      }
    }
    // The six curved screens originally had holes on just one leg.
    // Retain their measured centre lines and the picking identifier.
    if(station>1.3&&station<1.42&&width>.69&&width<.82&&spanX<.38&&
        count>=68&&count<=72){
      trays.push({y,element})
      return true
    }
    // The arm, axle, strap and guide wheels are one linkage in the
    // shared truss asset. Leave the end flange with the drum itself.
    if(lo[0]>18&&Math.min(Math.abs(lo[1]),Math.abs(hi[1]))>2.53){
      cranks++
      return true
    }
    if(lo[0]>19&&Math.abs(y)<.06&&width>.004&&width<.05&&spanX<.31){
      hinges++
      return true
    }
    // Close each inner drum face on its own rim. The two original
    // flat discs sit just outside the skins on the deployed tubes.
    if(count===18&&lo[0]>19&&Math.abs(y)<.05&&width<.002&&spanX>.25&&spanX<.27){
      caps++
      return true
    }
    // Replace the old flat caps at the inner ends of the booms.
    if(x<1.20&&Math.abs(y)>2.5&&z*cos(angle)-x*sin(angle)<1.105)return true
    // Keep the original narrow flanges dark. The old drum geometry
    // has repeated faces at each journal and is replaced as a whole.
    if(vertices.length===3*250&&lo[0]>19&&width<.06){
      const tex=p.getAttribute('TEXCOORD_0')
      for(const i of vertices)tex.setElement(i,dark)
    }
    if(vertices.length===3*298&&lo[0]>19&&width>2.9){
      drums.push({x:x*cos(angle)+z*sin(angle),z:z*cos(angle)-x*sin(angle),lo:lo[1],hi:hi[1],element})
      return true
    }
    // The flat, straight inner hems miss the rippled edges of the
    // sheets. Fit new bindings directly to the measured folds below.
    if(spanX>18&&spanX<18.8&&width<.06){
      hems++
      return true
    }
    // Two disconnected faces at each of the 36 end fastenings.
    if(vertices.length===6&&lo[0]>19&&spanX>.12&&spanX<.13&&width<.04){
      endStraps.push(y)
      return true
    }
    if(vertices.length===6&&spanX<.03&&width<.116){
      material=p.getMaterial()
      if(lo[1]>0&&lo[1]<.20&&spanX>.02)tabs.push({x:(lo[0]+hi[0])*.5,element})
      return true
    }
    if(vertices.length!==480||spanX<18.8||width>.20)return false
    const position=p.getAttribute('POSITION').getArray()
    const point=new Vector3()
    let start=Infinity,end=-Infinity,low=Infinity,high=-Infinity
    for(const id of vertices){
      point.fromArray(position,3*id).sub(origin)
      const s=point.dot(span),h=point.dot(front)
      start=Math.min(start,s);end=Math.max(end,s)
      low=Math.min(low,h);high=Math.max(high,h)
    }
    tubes.push({start,end,y:(lo[1]+hi[1])*.5,z:(low+high)*.5,r:width*.5,element})
    return true
  }
  // Span the gap between each of the three root channels and the
  // unloaded edge of the laminate. The outboard straps wrap under the
  // drum at the centres of the dark bands. Follow the actual film edge
  // at both ends, including the small height difference at every bay.
  function secure(sheet,columns,{x,z,element},straps){
    const lo=sheet.lo[1],hi=sheet.hi[1]
    const alongEdge=(row,y)=>{
      const t=(y-lo)/(hi-lo)*columns
      const j=Math.min(columns-1,Math.floor(t))
      const point=k=>new Vector3().fromArray(sheet.points,3*(row*(columns+1)+k))
      return point(j).lerp(point(j+1),t-j)
    }
    const fold=(p,s,h)=>p.clone().addScaledVector(span,s).addScaledVector(front,h)
    // ISS065-E-145092 shows daylight through the three support
    // channels between folds. Two separate dark straps span each gap.
    const side=sign(lo+hi)
    const center=drums.reduce((sum,d)=>sum+.25*(d.lo+d.hi),0)
    const channels=trays.filter(t=>t.y*side>0).sort((a,b)=>(a.y-b.y)*side)
    for(const [i,[start,end,offset]] of bays.entries()){
      const tray=channels[i],mid=(start+end)*.5
      if(Math.abs(tray.y-center-mid*side)>.0015)throw Error('Tray offset at '+pivot)
      const across=v=>tray.y+side*(v-mid)
      const point=(a,h,v)=>at(x-19+a,across(v),z+h)
      // Bent, perforated aluminum with a taped return along the lip.
      const panel=(a,h,b,k,paint,tex)=>{
        quad(point(a,h,start),point(a,h,end),point(b,k,end),point(b,k,start),paint,tray.element)
        if(!tex)return
        const [u,v,w,d]=tex.map(n=>n/1024)
        uv.splice(-8,8,u,v,u+w,v,u+w,v+d,u,v+d)
      }
      panel(.036,.012,.058,-.006,silver)
      panel(.058,-.006,.058,-.188,alloy,trayChart(i===1,false))
      let a=.058,h=-.188
      for(let j=1;j<=5;j++){
        const angle=j*PI/10,b=.075-.017*cos(angle),k=-.188-.017*sin(angle)
        panel(a,h,b,k,gold)
        a=b;h=k
      }
      panel(a,h,.334,-.205,alloy,trayChart(i===1,true))
      panel(.334,-.205,.34,-.198,gold)
      panel(.34,-.198,.34,-.188,silver)
      panel(.34,-.188,.335,-.188,steel)

      // Wrap the inner edge of each panel independently. The springs
      // and brackets attach to the loaded side of this narrow channel.
      const hem=v=>{
        const p=alongEdge(0,across(v))
        return [fold(p,-.032,-.003),fold(p,-.031,.009),
          fold(p,-.012,.012),fold(p,.005,.005),fold(p,.012,-.004)]
      }
      const a0=hem(Math.max(start+.005,.153)),b0=hem(end-.005)
      for(const [k,tint] of [steel,silver,gold,white].entries())
        quad(a0[k],b0[k],b0[k+1],a0[k+1],tint,tray.element)
      const link=v=>{
        const p=alongEdge(0,across(v))
        return [point(.042,.011,v),point(.081,-.008,v),point(.088,-.044,v),
          point(.081,-.077,v),point(.105,-.1,v),point(.149,-.103,v),
          fold(p,-.028,.015),fold(p,-.008,.012),fold(p,.008,-.004)]
      }
      for(const d of [-1,1]){
        const y=mid+d*offset
        const l=link(y-.027),r=link(y+.027)
        const u=648/1024,v=984/1024
        for(let n=0;n<8;n++){
          const t=.383+n*.012,h=t+.012
          quad(l[n],r[n],r[n+1],l[n+1],dark,tray.element)
          uv.splice(-8,8,u,t,v,t,v,h,u,h)
        }
      }
    }
    for(const y of straps){
      const seat=Math.max(lo+.019,Math.min(y,hi-.019))
      const web=side=>{
        const p=alongEdge(32,seat+.018*side)
        return [fold(p,-.013,-.006),fold(p,.003,.007),at(x-.046,y+.012*side,z-.131),
          at(x-.011,y+.007*side,z-.127)]
      }
      const [a,b,c,d]=web(-1),[e,f,g,h]=web(1)
      quad(a,e,f,b,white,element)
      quad(b,f,g,c,dark,element)
      quad(c,g,h,d,steel,element)
    }
  }

  function straps(film,columns){
    const [lower,upper]=film.sort((a,b)=>a.lo[1]-b.lo[1])
    const edge=(sheet,x,j)=>{
      const row=(x-sheet.lo[0])/(sheet.hi[0]-sheet.lo[0])*32
      const i=Math.min(31,Math.floor(row)),stride=columns+1
      const point=k=>new Vector3().fromArray(sheet.points,(k*stride+j)*3)
      return point(i).lerp(point(i+1),row-i)
    }
    function hem(sheet,j,side){
      const rim=(k,w,h)=>new Vector3().fromArray(sheet.points,3*(k*(columns+1)+j))
        .addScaledVector(axis,side*w).addScaledVector(front,h)
      for(let k=0;k<32;k++)
        quad(rim(k,-.008,-.004),rim(k+1,-.008,-.004),rim(k+1,.049,.006),rim(k,.049,.006),white,tabs[0].element)
    }
    hem(lower,columns,1)
    hem(upper,0,-1)
    for(const {x,element}of tabs){
      const strip=(p,q,width,tint,endWidth=width)=>{
        const end=(p,k)=>p.clone().addScaledVector(span,k*.5)
        quad(end(p,-width),end(p,width),end(q,endWidth),end(q,-endWidth),tint,element)
      }
      const seat=(p,side,inside)=>{
        const move=(across,height)=>p.clone().addScaledVector(axis,across*side).addScaledVector(front,height)
        // The short fold crosses the edge of the cloth, with enough
        // purchase to survive the independent position quantizers.
        const a=move(-.009,-.005),b=move(.004,.006),c=move(.044,inside?.002:.003)
        strip(a,b,.025,inside?steel:white)
        strip(b,c,.025,inside?silver:gold,inside?.0115:.025)
        return c
      }
      const a=seat(edge(lower,x,columns),1,true)
      const b=seat(edge(upper,x,0),-1,true)
      strip(a,b,.0115,dark)
      seat(edge(lower,x,0),-1,false)
      seat(edge(upper,x,columns),1,false)
    }
  }
  function supports(lid){
    const {base,kit,leg}=layout()
    const frame=new Matrix4().makeBasis(span,axis.clone().multiplyScalar(along*sunward),front)
    const shift=new Vector3(...kit).applyMatrix4(frame).add(new Vector3(...base)).multiplyScalar(.0001)
    frame.setPosition(shift.add(origin))
    const mesh=covers(leg*.0001),start=elements.length
    for(const [j,point] of mesh.points.entries())
      corner(point.clone().applyMatrix4(frame),mesh.normals[j].transformDirection(frame),mesh.uv[j],kitElement)
    for(const j of mesh.faces)faces.push(start+j)
    const feet=brackets(leg*.0001,frame,origin,lid)
    const first=elements.length,p=new Vector3(),n=new Vector3()
    for(let j=0;j<feet.uv.length;j++)
      corner(p.fromArray(feet.positions,3*j).applyMatrix4(frame),
        n.fromArray(feet.normals,3*j).transformDirection(frame),feet.uv[j],kitElement)
    for(const j of feet.indices)faces.push(first+j)
  }
  function build(film,columns,lid){
    if(tubes.length!==2||drums.length!==2||caps!==2||tabs.length!==96||endStraps.length!==72||hems!==2||
        cranks!==30||hinges!==8||terminals!==18||locks!==18||ribs!==16||trays.length!==6||sleeves!==6||mounts!==101)
      throw Error('Unexpected roll-out hardware on '+pivot)
    for(const part of tubes){tube(part);saddle(part)}
    for(const part of drums){
      const side=sign(part.lo+part.hi)
      const ends=endStraps.filter(y=>y*side>0).sort((a,b)=>(a-b)*side)
      const straps=ends.filter((_,i)=>i%2===0).map((a,i)=>(a+ends[2*i+1])*.5)
      if(straps.length!==18||straps.some((y,i)=>Math.abs(y-straps[0]-i*side*.1285)>.001))
        throw Error('Unexpected drum band pitch at '+pivot)
      drum(part,straps)
      secure(film.find(sheet=>sign(sheet.lo[1])===side),columns,part,straps)
    }
    straps(film,columns)
    supports(lid)
    const buffer=doc.getRoot().listBuffers()[0]
    const attr=(type,array)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
    return doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION',attr(Accessor.Type.VEC3,new Float32Array(points)))
      .setAttribute('NORMAL',attr(Accessor.Type.VEC3,new Float32Array(normals)))
      .setAttribute('TEXCOORD_0',attr(Accessor.Type.VEC2,new Float32Array(uv)))
      .setAttribute('_ELEMENT',attr(Accessor.Type.SCALAR,new Uint16Array(elements)))
      .setIndices(attr(Accessor.Type.SCALAR,new Uint32Array(faces)))
  }
  return {replace,build,layout}
}
