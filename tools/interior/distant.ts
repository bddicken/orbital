import type {Primitive} from '@gltf-transform/core'
import {MeshoptSimplifier,type SimplifierFlags} from 'meshoptimizer'
import {tunnelOwner,type Room} from '../../src/station/layout'
import {Build} from './mesh'

// A visitor can see several rooms beyond the working set. Keep the
// actual cabin silhouettes, signs, and lit fittings at that distance.
// Only the lamp optics need normals. The other parts use the diffuse
// field with the same adaptation and colour temperature as a crossing.
const flags:SimplifierFlags[]=['Prune','Permissive','ErrorAbsolute']
const skip=new Set(['netting','window','screen','optical','film','oil','instrumentGlass'])

export function distantModel(primitives:Primitive[],room:Room){
  const model=new Build(),solid:Primitive[]=[]
  for(const p of primitives){
    const name=p.getMaterial()!.getName()
    if(skip.has(name))continue
    if(name==='print'||name==='laminate'||name==='lamp')markings(model,p,name==='lamp')
    else solid.push(p)
  }
  structure(model,solid,room)
  return model
}

// A pressure tunnel belongs to one room, but the eye can get very
// close to its lining before that room has loaded. Keep the rails,
// sleeves and retaining rings on a tighter tolerance than the racks.
function lining(room:Room,points:Float32Array){
  const near=new Uint8Array(points.length/3)
  for(const port of room.openings){
    const {connection,normal}=port
    if(tunnelOwner(connection)!==room)continue
    const origin=room.local(port.center)
    const axis=normal.clone().transformDirection(room.inverse)
    // The round bore is the walking clearance. Its sliding metal lips
    // and the cloth between them are outside that radius.
    const r=connection.radius+(connection.round?.084:.003)
    const depth=connection.round?.12:.012
    for(let i=0;i<near.length;i++){
      const x=points[3*i]-origin.x,y=points[3*i+1]-origin.y,z=points[3*i+2]-origin.z
      const d=x*axis.x+y*axis.y+z*axis.z
      if(d<-depth||d>connection.length+.07)continue
      const a=x-axis.x*d,b=y-axis.y*d,c=z-axis.z*d
      if(connection.round?a*a+b*b+c*c<=r*r:Math.max(Math.abs(a),Math.abs(b),Math.abs(c))<=r)near[i]=1
    }
  }
  return near
}

function reduce(room:Room,indices:Uint32Array,points:Float32Array,attributes:Float32Array){
  const near=lining(room,points)
  const tunnel=new Uint32Array(indices.length)
  let n=0,k=0
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(near[a]||near[b]||near[c]){tunnel[n++]=a;tunnel[n++]=b;tunnel[n++]=c}
    else{indices[k++]=a;indices[k++]=b;indices[k++]=c}
  }
  const cabin=indices.subarray(0,k),sleeve=tunnel.subarray(0,n)
  // Lock both sides where the two tolerances meet, including seams
  // represented by separate vertices for the two surface finishes.
  const lock=new Uint8Array(near.length)
  if(n){
    const position=MeshoptSimplifier.generatePositionRemap(points,3)
    const uses=new Uint8Array(near.length)
    for(const i of cabin)uses[position[i]]=1
    for(const i of sleeve)uses[position[i]]|=2
    for(let i=0;i<lock.length;i++)if(uses[position[i]]===3)lock[i]=1
  }
  const weights=[.012,.012,.012,.28,.28,.28,.23]
  const simplify=(faces:Uint32Array,tolerance:number)=>MeshoptSimplifier.simplifyWithAttributes(
    faces,points,3,attributes,7,weights,lock,0,tolerance,flags)[0]
  const reduced=[simplify(cabin,.028)]
  // Long circular hems need shorter chords than the flat US hatches.
  if(n)reduced.push(simplify(sleeve,room.isRussian?.0029:.0093))
  return reduced
}

function incident(p:Primitive){
  const field=p.getAttribute('_IRRADIANCE'),light=field?.getArray(),stride=field?.getElementSize()??3
  return (i:number,c:number)=>light?Math.min(1,.107+1.54*(light[i*stride+c]/127.5)**2):1
}

// Simplify the whole structure together. With a separate pass for
// each finish, two edges of the same seal become different chords.
// Preserve changes in visible colour and material across the surface.
function structure(model:Build,parts:Primitive[],room:Room){
  const count=parts.reduce((sum,p)=>sum+p.getAttribute('POSITION')!.getCount(),0)
  if(!count)return
  const points=new Float32Array(3*count),colors=new Float32Array(points.length)
  const attributes=new Float32Array(7*count)
  const indices=new Uint32Array(parts.reduce((sum,p)=>sum+p.getIndices()!.getCount(),0))
  let start=0,at=0
  for(const p of parts){
    const metal=['metal','machined','braid'].includes(p.getMaterial()!.getName())
    const position=p.getAttribute('POSITION')!,normal=p.getAttribute('NORMAL')!.getArray()!
    const color=p.getAttribute('COLOR_0')!.getArray()!,light=incident(p)
    for(const index of p.getIndices()!.getArray()!)indices[at++]=index+start
    points.set(position.getArray()!,start*3)
    for(let i=0;i<position.getCount();i++){
      const j=start+i
      attributes[7*j+6]=metal?1:0
      for(let c=0;c<3;c++){
        const pigment=color[3*i+c],incoming=light(i,c)
        attributes[7*j+c]=normal[3*i+c]
        attributes[7*j+3+c]=Math.sqrt(pigment*(.13+.87*incoming))
        // Approximate the weaker diffuse return from polished metal.
        // Retain at least one code step in the quantised shadow colour.
        colors[3*j+c]=Math.max(1/255,pigment*incoming*(metal?.54:1))
      }
    }
    start+=position.getCount()
  }
  const b=model.batch('paint'),remap=new Int32Array(count).fill(-1)
  for(const list of reduce(room,indices,points,attributes))for(const i of list){
    if(remap[i]===-1){
      const j=3*i
      remap[i]=b.positions.length/3
      b.positions.push(points[j],points[j+1],points[j+2])
      b.colors.push(colors[j],colors[j+1],colors[j+2])
    }
    b.indices.push(remap[i])
  }
}

// Measure connected ink patches by their total area. Otherwise
// a large name on a folded curtain can disappear while much smaller
// flat tags stay. Keep its material coordinates when reducing the folds.
function signs(indices:Uint32Array,points:Float32Array,uv:Float32Array){
  const link=MeshoptSimplifier.generatePositionRemap(points,3)
  function root(i:number){
    while(link[i]!==i){
      link[i]=link[link[i]]
      i=link[i]
    }
    return i
  }
  for(let i=0;i<indices.length;i+=3){
    const a=root(indices[i])
    link[root(indices[i+1])]=a
    link[root(indices[i+2])]=a
  }
  const area=new Float32Array(link.length)
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const x=points[b]-points[a],y=points[b+1]-points[a+1],z=points[b+2]-points[a+2]
    const u=points[c]-points[a],v=points[c+1]-points[a+1],w=points[c+2]-points[a+2]
    area[root(indices[i])]+=.5*Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)
  }
  const selected=new Uint32Array(indices.length)
  let n=0
  for(let i=0;i<indices.length;i+=3){
    if(area[root(indices[i])]<.0035)continue
    selected[n++]=indices[i]
    selected[n++]=indices[i+1]
    selected[n++]=indices[i+2]
  }
  const kept=selected.subarray(0,n)
  return n?MeshoptSimplifier.simplifyWithAttributes(kept,points,3,uv,2,[1,1],null,0,.0025,['Sparse','ErrorAbsolute'])[0]:kept
}

function markings(model:Build,p:Primitive,lamp:boolean){
  const indices=p.getIndices()!.getArray()! as Uint32Array
  const points=p.getAttribute('POSITION')!.getArray()! as Float32Array
  const uv=p.getAttribute('TEXCOORD_0')!.getArray()! as Float32Array
  const faces=lamp?MeshoptSimplifier.simplify(indices,points,3,0,.018,flags)[0]:signs(indices,points,uv)
  if(!faces.length)return
  const b=model.batch(lamp?'lamp':'print')
  const normal=p.getAttribute('NORMAL')!.getArray()!,color=p.getAttribute('COLOR_0')!.getArray()!
  const light=incident(p),remap=new Int32Array(points.length/3).fill(-1)
  for(const i of faces){
    if(remap[i]===-1){
      const j=3*i
      remap[i]=b.positions.length/3
      b.positions.push(points[j],points[j+1],points[j+2])
      b.uv.push(uv[2*i],uv[2*i+1])
      if(lamp)b.normals.push(normal[j],normal[j+1],normal[j+2])
      for(let c=0;c<3;c++)b.colors.push(color[j+c]*light(i,c))
    }
    b.indices.push(remap[i])
  }
}
