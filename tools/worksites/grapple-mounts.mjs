import {Vector3,Matrix4} from 'three'

// Fittings on the modules, logistics carriers and experiment platforms.
// These are connected-component numbers in IGOAL, before simplification.
// Each entry identifies the source set to replace, then the shaft and
// target bar for each fixture on that element. P denotes a powered base.
const run=(i,end)=>Array.from({length:end-i+1},(_,j)=>i+j)
const plain=[4,6],powered=[3,5,'P']
const assemblies=new Map([
  [5,[76,run(0,15),[5,7],[12,14]]],
  [19,[7,run(0,6),powered]],
  [56,[44,run(5,19),[10,9,'P'],[16,18]]],
  [82,[42,run(4,18),[9,8,'P'],[15,17]]],
  [104,[44,[...run(7,13),...run(17,23)],[12,11,'P'],[22,21,'P']]],
  [113,[32,run(0,7),plain]],
  [124,[53,run(5,27),[10,9,'P'],[16,18],[24,26]]],
  [143,[29,run(0,7),plain]],
  [170,[29,run(0,7),plain]],
  [174,[40,[...run(0,7),15,...run(31,36)],[0,6],[15,35,'P']]],
  [175,[8,run(0,7),[6,5]]],
  [184,[13,run(5,12),[9,11]]],
  [189,[8,run(0,7),plain]],
  [190,[39,run(31,38),[35,37]]],
  [192,[8,run(0,7),[6,5]]],
  [193,[9,run(0,7),plain]],
  [194,[12,run(4,11),[8,10]]],
  [206,[7,run(0,6),plain]],
  [208,[8,run(0,7),[6,3]]],
  [240,[32,run(8,23),[12,14],[20,22,'P']]],
  [245,[9,run(1,8),[5,7]]],
  [249,[11,run(0,7),plain]],
  [262,[7,run(0,6),powered]],
  [316,[75,run(60,74),[63,65,'P'],[71,73]]],
  [319,[27,run(0,14),plain,[11,13,'P']]],
  [335,[16,run(0,15),[5,7],[12,14]]],
  [345,[18,run(0,17),[6,8],[13,15]]],
  [498,[16,run(0,15),[8,10],[13,15]]],
  [518,[16,run(0,15),[1,8],[0,14]]],
  [526,[7,run(0,6),[5,4,'P']]],
  [551,[27,run(0,14),plain,[11,13,'P']]],
])

export const grappleSwaps=Array.from(assemblies,([id,[count,remove]])=>[id+'/ELC_Base',[count,remove]])
const placements=[]

function average(points){
  const p=new Vector3()
  for(const a of points)p.add(a)
  return p.divideScalar(points.length)
}
export function registerGrapples(id,p,pieces){
  const group=assemblies.get(id)
  if(!group||p.getMaterial().getName()!=='ELC_Base')return
  const pos=p.getAttribute('POSITION').getArray()
  const joint=id===498?'PORT_TRRJ_GAMMA_ROT':id===518?'STBD_TRRJ_GAMMA_ROT':undefined
  for(const [pin,bar,version] of group.slice(2)){
    const points=new Map()
    for(const i of pieces[pin].vertices){
      const v=new Vector3().fromArray(pos,3*i)
      points.set(v.toArray().join(),v)
    }
    // All three source shaft meshes end in a single tip. Their inboard
    // vertices form a ring at the mating plane, centred on the axis.
    const vertices=[...points.values()]
    let tip,base
    for(const v of vertices){
      const far=vertices.filter(q=>v.distanceTo(q)>.265)
      if(far.length>=3){tip=v;base=average(far);break}
    }
    if(!tip)throw Error('No grapple axis at '+id+'/'+pin)
    const z=tip.clone().sub(base).normalize()
    const target=pieces[bar]
    const x=new Vector3().fromArray(target.lo).lerp(new Vector3().fromArray(target.hi),.5).sub(base)
    if(target.vertices.length!==132||Math.abs(x.length()-.285)>.01||Math.abs(x.dot(z))>.016)
      throw Error('Unexpected grapple target at '+id+'/'+bar)
    x.projectOnPlane(z).normalize()
    const y=z.clone().cross(x)
    const frame=new Matrix4().makeBasis(x,y,z).setPosition(base)
    placements.push({id,joint,powered:version==='P',matrix:frame.toArray()})
  }
}

export function grappleLayout(){
  if(placements.length!==46)throw Error('Unexpected grapple count '+placements.length)
  return placements
}
