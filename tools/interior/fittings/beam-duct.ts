import {CatmullRomCurve3} from 'three'
import {Build,TAU,V,Y,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {strap} from './eva-tools'
import {rivet} from './fasteners'

// Local +z runs from the aft plate back to Tranquility. Match the
// supply on the port side and the screened return on the other side.
const x=.787,orange=0x99402b,ivory=0xd6cfb2,steel=0x858780

function flange(b:Build,s:number){
  b.at([x*s,0,3],()=>b.at([0,0,0],()=>{
    b.fitting('Vent flange',[0,0,0],.194,.194,()=>{
      annulus(b,[0,0,.031],.091,.066,.033,m.aluminum,'anodized')
      annulus(b,[0,0,.043],.08,.066,.029,steel,'metal')
      annulus(b,[0,0,.045],.081,.067,.007,m.silver,'metal')
      ringBolts(b,[0,0,.031],.085,8,.004)
      b.disc([0,0,.004],.067,.007,m.gun,'rubber',32)
      if(s<0){
        for(let i=-7;i<=7;i++){
          const h=Math.sqrt(.067**2-(.0085*i)**2)
          b.box([.0085*i,0,.034],[.0022,2*h,.007],m.nickel,'metal')
          b.box([0,.0085*i,.028],[2*h,.0022,.007],steel,'metal')
        }
      }else{
        b.disc([0,0,.072],.08,.066,orange,'rubber',28)
        annulus(b,[0,0,.071],.083,.079,.019,m.aluminum,'metal')
      }
    })
  },[Math.PI,0,0]))
}

export function ventilation(b:Build){
  for(const s of [-1,1])flange(b,s)
  // The IMV extension discharges short of the far wall. Keep its mouth
  // open and shape the coupling around the bend, clear of the net.
  // Offset the long straight run with two tangent arcs. On a tight
  // turn a tube wider than the centreline radius folds through itself.
  const dx=x-.486,dy=.434,reach=Math.hypot(dx,dy)
  const radius=.177,angle=TAU*.219,end=2.887
  const run=reach-2*radius*(1-Math.cos(angle))
  const start=end-2*radius*Math.sin(angle)-run/Math.tan(angle)
  const elbow=(j:number,last:boolean):XYZ=>{
    const a=j*angle/4,k=radius*(1-Math.cos(a))/reach,d=radius*Math.sin(a)
    return last?[x-dx*k,-dy*k,end-d]:[x-dx*(1-k),-dy*(1-k),start+d]
  }
  const path:XYZ[]=[
    [.469,-.308,.411],[.477,-.34,.5],[.486,-.408,.68],
    [.492,-.448,1.08],[.483,-.46,1.642],[.488,-dy,2.335],
    ...[0,1,2,3,4].map(i=>elbow(i,false)),...[4,3,2,1,0].map(i=>elbow(i,true)),[x,0,2.918],
  ]
  const curve=new CatmullRomCurve3(path.map(V))
  // Follow a rotation-minimising frame through both bends.
  const turns=63,sides=20,steps=turns*sides
  const {normals,binormals,tangents}=curve.computeFrenetFrames(steps,false)
  const at=(i:number,a:number,r:number)=>curve.getPointAt(i/steps)
    .addScaledVector(normals[i],r*Math.cos(a)).addScaledVector(binormals[i],r*Math.sin(a)).toArray()
  const joint=(i:number,fn:()=>void)=>b.face(at(i,0,0),tangents[i],Y,fn)
  const cuff=4*sides
  const neck=Array.from({length:10},(_,i)=>Array.from({length:sides},(_,j)=>
    at(i*10,TAU*j/sides,i<8?.079:.076)))
  b.loft(neck,ivory,'rubber')
  // One helical strip, a pitch wide. Each column runs from one valley
  // to the next. The last row coincides with the first one a turn
  // further along, so there is no second tube under the wire.
  const first=cuff-sides/2
  const profile=[[0,.079],[4,.079],[9,.0854],[11,.0854],[16,.079],[sides,.079]]
  const rows=profile.map(([offset,r])=>Array.from({length:steps-sides-first+1},(_,j)=>
    at(first+j+offset,TAU*(j%sides)/sides,r)))
  b.lining(rows,i=>i===2?0xe5d2b9:orange,'rubber',{open:true,vertexLit:true})
  joint(0,()=>{
    turned(b,[0,0,0],[[.085,-.019],[.085,.019],[.081,.022],[.079,.022],[.077,.016],[.076,-.016],[.078,-.019]],orange,'rubber',32)
    annulus(b,[0,0,-.017],.086,.078,.006,m.nickel,'metal')
  })
  for(const i of [cuff,steps-sides/2])joint(i,()=>{
    annulus(b,[0,0,.025],.087,.074,.05,orange,'rubber')
    annulus(b,[0,0,.006],.088,.086,.013,m.aluminum,'metal')
    b.box([-.087,0,0],[.009,.032,.014],steel,'metal',.002)
  })
  for(const i of [166,640,1010]){
    const [u,v,z]=at(i,0,0)
    strap(b,[[u+.043,v-.067,z],[.587,-.587,z]],.021,ivory,[-1,-.63,0])
    joint(i,()=>{
      annulus(b,[0,0,.012],.088,.08,.024,ivory,'soft',24)
      b.fitting('Duct cinch',[0,0,0],.18,.18,()=>b.detail(()=>{
        b.box([-.09,0,0],[.009,.035,.031],steel,'anodized',.002)
        b.at([-.094,0,0],()=>rivet(b,0,0,0,.006),[0,-Math.PI/2,0])
      }))
    })
  }
}
