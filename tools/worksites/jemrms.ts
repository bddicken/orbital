// Kibo's main and small fine arms in their original IGOAL poses. The
// shoulder, elbow and wrist rotate about six differently oriented axes.
// Draw the thermal covers in each joint's frame, never across a bearing.
import {readFileSync} from 'node:fs'
import {Matrix4} from 'three'
import {railOutline} from '../../src/station/rail-section'
import {ring,wrinkle,blanket} from '../exterior/arm-blanket'
import {Blanket,cloth} from './blanket'
import {Fixture,Worksite,V,X,Y,Z,tau,white,steel,aluminum,brass,gold,seal,silver,type XYZ} from './machine'
import {cameraHead,panHead,tool,restraint} from './jem-end'
import {smallArm} from './jem-fine'

const origin:XYZ=[0,0,0],both=[-1,1],seam=0xc4bfb1
const nx=V([-1,0,0]),ny=V([0,-1,0]),nz=V([0,0,-1])

// The outer motor housing is offset from the axis. Insulated ears on
// either side flank a metal radiator with a folded lip and two ties.
function motor(b:Fixture){
  b.face([-.142,0,-.036],nx,Z,()=>{
    for(const s of both){
      b.at([.137*s,0,-.052],()=>new Blanket({size:[.139,.188,.185],round:.021,
        puff:.005,crease:.008,step:.05,seed:b.element+s,warp:p=>{
          p.z-=Math.max(0,p.x*s)*.82
          p.x+=s*.012*Math.sin(p.y*12)
        }}).draw(b))
    }
    b.panel([0,0,.036],[.184,.187,.068],0xaba89c,.022,.004,'anodized')
    b.panel([0,0,.071],[.165,.171,.013],steel,.01,.002,'metal')
    for(const s of both){
      b.panel([s*.0395,0,.078],[.078,.159,.005],s>0?0xbcc5ca:0xb1bcc2,.004,.001,'machined')
      b.detail(()=>{
        b.box([s*.085,0,.069],[.005,.192,.023],brass,'anodized')
        for(const y of [-.069,0,.069])b.stud([s*.069,y,.0805],.0035,.003,steel)
        b.box([0,s*.084,.076],[.165,.004,.01],silver,'metal')
      })
    }
    b.at([0,.123,.022],()=>new Blanket({size:[.164,.082,.099],round:.014,step:.044,
      seed:b.element+1,puff:.006,crease:.005}).draw(b))
    b.detail(()=>{
      for(const s of both){
        b.rod([s*.058,.093,.061],[s*.058,.132,.061],.009,brass,'metal',8)
        b.disc([s*.058,.098,.067],.007,.012,steel,'metal',8)
        b.cable([[s*.072,.102,.055],[s*.107,.104,.033],[s*.113,.067,.028],
          [s*.107,.033,.006]],.0056,0xbdb9ad,'braid',9)
      }
    })
  })
}

// +Z points out of the joint, +X towards the adjoining boom.
function joint(b:Fixture,handle=true){
  const seed=b.element+b.matrix.elements[13]
  b.turn(origin,[[0,-.246],[.186,-.246],[.194,-.24],[.194,-.154],
    [.171,-.151],[.171,-.139],[.161,-.135],[.144,-.135]],steel,28,'anodized')
  blanket(b,[[-.249,.153,.23],[-.248,.188,.5],[-.243,.207,.63],[-.229,.212,.83],
    [-.19,.212,1],[-.161,.211,.68],[-.149,.205,.48],[-.146,.183,.33],[-.147,.17,.24]],cloth,seed,28)
  b.turn(origin,[[.176,-.147],[.176,-.138],[.163,-.135],[.163,-.127],
    [.154,-.124]],seal,28,'rubber')
  blanket(b,[[-.132,.143,.3],[-.129,.158,.61],[-.118,.16,.82],[-.087,.161,1.2],
    [-.042,.16,1.1],[.004,.16,1.31],[.046,.159,1.37],[.085,.16,1],[.121,.159,1.06],
    [.155,.158,.87],[.17,.149,.56],[.176,.121,.49]],cloth,seed-9,28)
  b.turn(origin,[[.129,.161],[.13,.177],[.12,.183]],silver,28)
  blanket(b,[[.177,.112,.21],[.18,.127,.51],[.194,.129,.81],[.203,.123,.56],
    [.206,.098,.58],[.203,.057,.18]],white,seed-3,24)
  b.turn(origin,[[.068,.196],[.068,.213],[.061,.219],[.061,.234],[.057,.24],[0,.24]],
    0xbeb9a5,16,'anodized')
  b.detail(()=>{
    b.turn(origin,[[.049,.239],[.049,.242],[.044,.244],[.042,.244],[.042,.238]],steel,16)
    b.disc([0,0,.241],.032,.005,aluminum,'metal',10)
    for(let j=0;j<6;j++)b.at(origin,()=>{
      b.stud([0,.054,.24],.004,.003,steel)
      b.panel([0,.104,.203],[.024,.032,.017],0xc5c0b1,.003,.001,'soft')
    },[0,0,tau*(j+.5)/6])
  })
  motor(b)
  if(!handle)return
  // Short override grips on top of the drive housings.
  b.panel([0,0,.309],[.185,.044,.024],gold,.006,.003,'anodized')
  for(const s of both){
    b.box([s*.088,0,.25],[.007,.033,.101],brass,'anodized')
    b.panel([s*.088,0,.208],[.032,.052,.023],silver,.006,.002,'metal')
    b.panel([s*.088,0,.305],[.019,.047,.03],0xba882e,.004,.002,'anodized')
    b.bolt(s*.088,0,.32,.005)
  }
}

// Fold the long cover at two rolled cuffs. One strip of the grid doubles
// back into a narrow raised lap so there is no floating line of tape.
function boom(b:Fixture,start:number,end:number,seed:number){
  const z0=start+.026,z1=end-.026,n=Math.ceil((z1-z0)/.048)
  const profile=[
    [start-.059,.116,.14],[start-.056,.131,.41],[start-.049,.136,.49],[start-.011,.136,.68],
    [start-.006,.132,.4],[start,.133,.34],[start+.008,.144,.65],
    ...Array.from({length:n+1},(_,i)=>[z0+(z1-z0)*i/n,.1445,1]),
    [end-.008,.144,.63],[end,.134,.35],[end+.006,.131,.42],[end+.011,.135,.65],
    [end+.044,.136,.52],[end+.055,.132,.4],[end+.059,.116,.15],
  ]
  const steps=28
  const rows=profile.map(([z,r,k])=>Array.from({length:steps+2},(_,i)=>{
    const a=seed+.031*Math.sin(z*4.4+seed)+(i===1?.105:i===2?.122:Math.max(i-2,0)*tau/steps)
    const lap=i===1?.004:i===0?.002:0
    return ring(a,r+k*(wrinkle(a,z,seed)*.83+lap),z+.0038*k*Math.sin(4*a+seed))
  }))
  b.loft(rows,(i,j)=>i===4||i===n+9||j===1?seam:j===0?0xd2cec2:cloth)
}

// Small diameter spigots turn the corners between perpendicular bearings.
function coupler(b:Fixture,a:XYZ,c:XYZ,r=.1205){
  b.axis(a,c,len=>{
    const n=Math.ceil(len/.053)
    const profile=Array.from({length:n+1},(_,i)=>[len*i/n,r,i===0||i===n?.3:.85])
    blanket(b,profile,cloth,b.element+len,22)
    b.disc([0,0,len-.008],r-.001,.016,seam,'soft',22)
  })
}

// The two IGOAL handholds on the upper arm have the station's full-size
// section. End the interactive length at the inboard faces of the clamps.
function handhold(b:Fixture,x:number,y:number){
  b.face([x,y,.5],y>0?Y:ny,y>0?nz:Z,()=>{
    b.loft(both.map(s=>railOutline.map(([y,z]):XYZ=>[s*.117,y,z]).reverse()),0xd8aa50,'anodized')
    b.grip([-.105,0,0],[.105,0,0],Y)
    for(const s of both)b.at([s*.118,0,0],()=>{
      b.turn(origin,[[.026,-.087],[.026,-.05],[.021,-.041],[.016,-.038],
        [.011,-.038],[.009,-.033],[.009,-.006]],aluminum,14)
      b.panel(origin,[.028,.043,.026],0xbd8c3c,.004,.002,'anodized')
      b.bolt(0,0,.013,.0058)
    })
  })
}

function upper(b:Fixture){
  b.at([0,0,.5],()=>joint(b,false))
  b.face([0,0,.5],X,Y,()=>{
    coupler(b,[0,0,.077],[0,0,.246])
    boom(b,.275,3.707,3.57)
    coupler(b,[0,0,3.746],[0,0,3.97])
  })
  // The outer corner is rounded under the second rail.
  b.face([3.932,0,.5],nz,Y,()=>{
    blanket(b,[[-.114,.027,.3],[-.1,.066,.55],[-.071,.101,.69],[-.022,.12,.73],
      [.045,.121,.8],[.11,.12,1],[.172,.12,.82],[.213,.12,.61],[.258,.12,.3]],white,239,24)
    b.disc([0,0,-.111],.03,.009,seam,'soft',16)
  })
  handhold(b,.495,.214)
  handhold(b,3.904,-.191)
}

function forearm(b:Fixture){
  b.face([0,.002,0],nz,ny,()=>joint(b))
  b.face(origin,X,Y,()=>{
    coupler(b,[0,0,.078],[0,0,.741])
    boom(b,.777,3.193,1.9)
    coupler(b,[0,0,3.229],[0,0,4.008])
    for(const z of [.435,3.41])b.at([0,.184,z],()=>restraint(b,.182))
  })
  b.at([.56,-.035,-.125],()=>new Blanket({size:[.249,.218,.202],round:.017,
    step:.044,seed:31,puff:.007,crease:.007,seams:[[],[],[.025]]}).draw(b))
  b.face([.5,-.075,-.222],nz,Y,()=>{
    b.panel(origin,[.125,.119,.024],silver,.017,.002,'anodized')
    b.disc([0,0,.012],.057,.013,steel)
  })
  b.face([3.945,0,0],nz,Y,()=>{
    coupler(b,[0,0,-.022],[0,0,.266])
    b.at([0,0,-.035],()=>new Blanket({size:[.237,.231,.161],round:.052,
      seed:60,puff:.006,step:.055}).draw(b))
  })
}

export function kibo(){
  const frames:Record<number,number[]>=JSON.parse(readFileSync('.work/kibo-poses.json','utf8'))
  const arm=new Worksite('Kibo main arm'),wrist=new Worksite('Kibo wrist')
  const fine=new Worksite('Kibo small fine arm'),eyes=new Worksite('Kibo porch cameras')
  function mounted(site:Worksite,id:number,draw:(b:Fixture)=>void){
    const m=new Matrix4().fromArray(frames[id])
    // Translation is already in metres. The basis vectors still include
    // the assembly's inch to metre scale, which must be applied only once.
    const pose=new Matrix4().extractRotation(m).copyPosition(m)
    // The aft heads are mirrored instances. Reverse the transverse axis
    // to keep the winding, optical direction and lamp side intact.
    if(id===176||id===177||id===210)pose.scale(V([1,1,-1]))
    if(id>=176&&id<=180){
      // The supplied tilt angle buries the lens in its own pedestal.
      // Pivot the two deck cameras inward over the equipment instead.
      if(id===176||id===179)pose.multiply(new Matrix4().makeRotationZ(1.32))
      pose.premultiply(new Matrix4().makeRotationY(id<178?-.79:.94)).copyPosition(m)
    }
    if(Math.abs(pose.determinant()-1)>1e-5)throw Error('Invalid Kibo frame '+id)
    site.add(id,b=>b.local(pose,()=>draw(b)))
  }
  mounted(arm,239,b=>{
    b.face([-.023,.537,0],Y,nx,()=>joint(b))
    coupler(b,[-.023,.533,.083],[-.023,.533,.311])
  })
  mounted(arm,237,upper)
  mounted(arm,235,forearm)
  mounted(arm,221,panHead)
  mounted(arm,222,cameraHead)
  mounted(wrist,233,b=>{
    b.face([0,0,-.5],nz,ny,()=>joint(b))
    coupler(b,[.078,0,-.5],[.359,0,-.5])
    b.face([.437,0,-.5],ny,nz,()=>joint(b,false))
  })
  mounted(wrist,231,b=>{
    b.face([0,.5,0],nx,Z,()=>joint(b))
    coupler(b,[0,.22,0],[0,.43,0])
  })
  mounted(wrist,230,b=>b.face(origin,X,Y,()=>tool(b)))
  mounted(wrist,225,panHead)
  mounted(wrist,227,cameraHead)
  for(const head of [176,179,210,212]){
    mounted(eyes,head,cameraHead)
    mounted(eyes,head+1,panHead)
  }
  for(let id=197;id<=202;id++)mounted(fine,id,smallArm)
  return [arm,wrist,fine,eyes]
}
