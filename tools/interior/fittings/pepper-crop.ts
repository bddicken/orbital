import {CatmullRomCurve3,Matrix4,Vector3} from 'three'
import {Build,Random,TAU,V,type XYZ} from '../mesh'
import {harvest} from './chile'
import {Field} from './crop-field'
import {bloom} from './pepper-flower'

const side=[-1,1]
export const stems:XYZ[]=[[-108,0,104],[108,0,104],[-108,0,-104],[108,0,-104]]

function stalk(b:Build,guide:Vector3[],base:number,end:number,steps=9){
  const spine=new CatmullRomCurve3(guide)
  const {normals,binormals}=spine.computeFrenetFrames(steps,false)
  const ring:XYZ[][]=[]
  for(let j=0;j<=steps;j++){
    const t=j/steps,c=spine.getPointAt(t)
    const rad=base+(end-base)*t+.136*Math.cos(15*t)
    const row:XYZ[]=[]
    for(let i=0;i<7;i++){
      const a=TAU*i/7
      const r=rad*(1+.041*Math.sin(a*3+1.57*t))
      row.push(c.clone().addScaledVector(normals[j],r*Math.cos(a))
        .addScaledVector(binormals[j],r*Math.sin(a)).toArray())
    }
    ring.push(row)
  }
  b.loft(ring,(_,i)=>i%3===0?0x657f32:0x577537,'paint')
  return spine
}

function support(b:Build,root:Vector3,s:number){
  const x=root.x+s*14,z=root.z-3
  const tint=0x195c91
  b.rod([x,0,z],[x,132,z],2.3,tint,'paint',8)
  b.rod([x-12,132,z],[x+12,132,z],2.57,tint,'paint',8)
  b.rod([x,0,z],[x,8,z],4.17,tint,'paint',8)
  for(const h of [67,108]){
    const cord:XYZ[]=[]
    for(let j=0;j<=18;j++){
      const a=TAU*j/18
      cord.push([x-10*s+15*Math.cos(a),h+1.33*Math.cos(3*a),z+3+8*Math.sin(a)])
    }
    cord.push([x,h-2,z+11],[x+15*s,h+7,z+21])
    b.cable(cord,1.11,0x258c80,'rubber',22,5)
  }
}

// Alternating leaf pairs and axillary shoots emerge from the same
// interpolated stem as the calyx. Space occupied by the instrument
// package and fruit is reserved before fitting the surrounding leaves.
function branches(b:Build,r:Random,field:Field,plant:number){
  const root=V(stems[plant]),s=side[plant%2]
  const shoot=(x:number,y:number,z:number)=>root.clone().add(new Vector3(x,y,z))
  support(b,root,s)
  const crown=shoot(-4*s,114,1)
  const trunk=stalk(b,[root,shoot(-1.9*s,22,3),shoot(-2*s,48,2),shoot(-3*s,78,0),crown],6.3,4.56,12)
  for(let i=0;i<5;i++){
    field.leaf(trunk.getPointAt(.35+.134*i),i*2.4+plant*.87,r.range(54,82),.44)
  }
  // Lower lateral branches spread toward the gap between quadrants.
  // Leaves on these shoots curl toward the root plane, shading the wicks.
  const tipZ=plant<2?.95:-.95
  const fork=stalk(b,[trunk.getPointAt(.726),shoot(-27*s,108,2),
    shoot(-51*s,123,-19*tipZ),shoot(-78*s,164,-12*tipZ),shoot(-96*s,194,6)],3.73,1.487,12)
  for(let i=0;i<11;i++){
    const node=fork.getPointAt(.166+.0821*i)
    field.leaf(node,-s*.713+.763*(i%3-1),68+((i+plant)*23%37),i%2?-.326:.389)
    if(i%2===0)field.leaf(node,2.4*i+s,71+5*(i%4),.331)
  }
  const sprays:Vector3[]=[]
  for(const fruit of harvest.filter(p=>p.plant===plant)){
    const top=fruit.start
    const dir=fruit.axis.getTangent(0)
    const tip=top.clone().addScaledVector(dir,-22)
    // A curved pedicel points along the local growth direction, which
    // can point up, out of the tray or down toward the root module.
    const base=trunk.getPointAt(r.range(.661,.98))
    const start=base.clone().lerp(tip,.27)
    const q=r.range(6,14)
    start.y+=q
    start.x+=r.range(-11,11)
    const elbow=base.clone().lerp(tip,.726)
    elbow.y+=r.range(-8,13)
    elbow.z+=r.range(-18,18)
    const pivot=top.clone().addScaledVector(dir,-16)
    const vine=stalk(b,[base,start,elbow,tip,pivot,top],3.62,2.26,15)
    const angle=Math.atan2(tip.x-root.x,tip.z-root.z)
    for(let i=0;i<4;i++){
      const node=vine.getPointAt(.23+i*.173)
      const a=angle+i*2.39
      field.leaf(node,a,r.range(66,106),r.range(-.107,.681))
    }
    const node=vine.getPointAt(.661)
    const bud=node.clone().lerp(crown,.105)
    bud.y=Math.min(304,node.y+61+r.range(-11,23))
    bud.x+=r.range(-23,23);bud.z+=r.range(-19,19)
    const fork=node.clone().lerp(bud,.467)
    fork.x+=7*Math.cos(angle)
    const branch=stalk(b,[node,fork,bud],2.27,1.22,7)
    for(let j=0;j<4;j++){
      const base=branch.getPointAt(.25+j*.246)
      field.leaf(base,angle+j*2.4+r.range(-.35,.35),r.range(47,85),j>1?.459:.108)
    }
    sprays.push(bud)
    const facing=bud.clone().sub(crown).normalize()
    if(fruit.id===2||fruit.id===4)bloom(b,bud,facing,plant+13*fruit.id,false)
  }
  const blossom=V(([[-9,182,196],[88,259,182],[-171,192,-129],[16,294,-116]] as XYZ[])[plant])
  const tip=sprays.sort((a,c)=>a.distanceToSquared(blossom)-c.distanceToSquared(blossom))[0]
  const up=new Vector3(r.range(-.4,.4),r.range(-.34,.39),plant<2?1:-1).normalize()
  const bent=blossom.clone().addScaledVector(up,-19)
  stalk(b,[tip,tip.clone().lerp(bent,.57).add(new Vector3(0,13,0)),bent,blossom],1.895,1.22,8)
  bloom(b,blossom,up,2.63*plant+.52,true)
}

export function pepperCrop(b:Build){
  const r=new Random(487572)
  const field=new Field()
  b.local(new Matrix4().makeScale(.001,.001,.001),()=>{
    for(const fruit of harvest)fruit.mesh(b)
    for(let i=0;i<stems.length;i++)branches(b,r,field,i)
    for(const blade of field.leaves)blade.mesh(b,blade.length<48,r.chance(.071))
  })
  return field
}
