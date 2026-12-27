import {Color,Matrix4,Vector3} from 'three'
import {Fixture,V,X,Y,Z,type XYZ} from './worksites/machine'
import {lidReach} from '../src/station/mast-layout'

// Solid regions on the IROSA atlas. Keep the modification kit in its
// original moving draw with its own picking identifier and baked light.
const silver=0xd6d6d6,steel=0x73747d,alloy=0xc8c8c8,gold=0xccae7b
const gray=0x8d8d8d,dark=0x3f3f3f,housing=0xb2b6c5,red=0xff0000
const swatch=new Map([
  [silver,[.689,.69]],[steel,[.811,.689]],[alloy,[.938,.687]],[gold,[.688,.564]],
  [gray,[.812,.81]],[dark,[.813,.934]],[housing,[.938,.937]],[red,[.937,.564]],
])
const both=[-1,1]
const aft=X.clone().negate()

// Captive bolt in a long guide. The square foot sinks a little way
// into the bearing surface so that it tolerates the rounding of the
// station positions. Join the washer, shoulder, shank and socket at
// matching rings. This also keeps the head on when reducing the pin.
function pin(b:Fixture,point:XYZ,axis:Vector3,up:Vector3,height=.126,shoulder=height-.055){
  b.face(point,axis,up,()=>{
    const rim=(z:number,r:number,square=false)=>Array.from({length:8},(_,i):XYZ=>{
      const radius=square&&i%2?r*1.27:r
      return [radius*Math.cos(i*Math.PI/4),radius*Math.sin(i*Math.PI/4),z]
    })
    b.strip(rim(-.012,.025,true),rim(.006,.025,true),gray,'metal')
    b.strip(rim(.006,.025,true),rim(.006,.018),alloy,'metal')
    b.turn([0,0,0],[[.018,.006],[.018,shoulder-.004],[.016,shoulder],[.009,shoulder]],steel,8)
    b.turn([0,0,0],[[.009,shoulder],[.009,height-.015]],alloy,8)
    // Two extra points bisect the flats of the hexagon so it shares
    // an eight-point loop with the shank.
    const hex=(z:number,r:number)=>[0,2,3,4,6,8,9,10].map((j):XYZ=>{
      const a=j*Math.PI/6,radius=j%2?r*Math.sqrt(.75):r
      return [radius*Math.cos(a),radius*Math.sin(a),z]
    })
    const z=height-.015
    b.strip(rim(z,.009),hex(z,.0115),silver,'metal')
    b.strip(hex(z,.0115),hex(height-.002,.0115),silver,'metal')
    b.strip(hex(height-.002,.0115),hex(height,.009),silver,'metal')
    b.strip(hex(height,.009),hex(height,.0058),silver,'metal')
    b.strip(hex(height,.0058),hex(height-.005,.0058),dark,'metal')
    const h=hex(height-.005,.0058)
    b.quad(h[0],h[1],h[3],h[4],dark,'metal')
    b.quad(h[4],h[5],h[7],h[0],dark,'metal')
  })
}

function stud(b:Fixture,p:XYZ,axis:Vector3){
  b.face(p,axis,Math.abs(axis.z)>.9?X:Z,()=>{
    b.turn([0,0,0],[[.017,-.011],[.017,.005],[.012,.005]],steel,8)
    b.turn([0,0,0],[[.012,.005],[.012,.013],[.009,.016],[0,.016]],silver,8)
  })
}

function beam(b:Fixture,leg:number){
  for(const s of both){
    const dy=s<0?leg:0
    for(const [y,z] of [[.283,.1675],[.423,.054],[.562,.1675],[.702,.054]])
      pin(b,[-.083,s*y,z],aft,Z)
    stud(b,[-.083,s*.759,.057],aft)
    // Transverse pin on the long brace and the pair under the foot
    // of the lower brace. The latter move with the lower shoulder.
    pin(b,[-.121,s*.668,.155],Y.clone().multiplyScalar(s),Z,.137)
    const y=s*.716+dy
    b.box([-.112,y,-.021],[.116,.121,.039],steel,'metal')
    for(const x of [-.135,-.078])pin(b,[x,y+s*.033,-.036],Z.clone().negate(),Y)
    pin(b,[-.165,y,-.069],aft,Z,.121)
  }
  // Two bent plates hook around the bottom edge of the beam. The
  // wider one takes two of the three red pull handles.
  for(const [y,w] of [[-.548,.134],[.431,.368]]){
    b.box([-.041,y,-.014],[.155,w,.012],housing,'metal')
    b.box([.028,y,-.001],[.016,w,.033],steel,'metal')
    b.box([-.107,y,.002],[.022,w,.029],gray,'metal')
  }
  for(const y of [-.576,.273,.578]){
    b.panel([-.09,y,.038],[.025,.064,.056],housing,.006,.002,'metal')
    b.rod([-.091,y,.039],[-.141,y,.039],.018,steel,'metal',10)
    b.rod([-.125,y,.039],[-.166,y,.039],.008,silver,'metal',8)
    b.panel([-.158,y,.047],[.041,.101,.016],red,.011,.003,'metal')
  }
}

// Transform the six measured shoulders to the centre of the canister.
// The long braces terminate on a flat deck. The four shorter ones use
// three shoes normal to the cylindrical skin. In particular the feet
// cannot follow the 10 degree inclination of the roll-out blanket.
function shoes(b:Fixture,leg:number,mast:Matrix4){
  const toMast=(p:XYZ)=>V(p).applyMatrix4(mast)
  const seat=(p:Vector3,fn:(r:number)=>void)=>{
    const out=new Vector3(0,p.y,p.z),r=out.length()
    b.face([p.x,0,0],out.normalize(),X,()=>fn(r))
  }
  b.local(mast.clone().invert(),()=>{
    for(const s of both){
      const p=toMast([-2.275,.2825*s+.0006,-.347])
      b.panel([p.x+.011,p.y,.648],[.161,.154,.033],steel,.018,.002,'metal')
      b.panel([p.x+.011,p.y,.668],[.141,.133,.025],housing,.013,.002,'metal')
      pin(b,[p.x,p.y,.678],Z,Y,.126,.093)
      const dy=s<0?leg:0
      seat(toMast([-.5902,.7021*s+dy-.0003,-1.5319]),r=>{
        // The flange stops short of the circumferential reinforcing
        // ring. The two cheeks straddle the covered end of the leg.
        b.panel([s*.033,.011,.608],[.207,.216,.049],steel,.019,.003,'metal')
        b.panel([s*.033,.011,.636],[.191,.207,.017],housing,.015,.002,'metal')
        for(const side of both)
          b.box([s*.008,.056*side,(r+.623)*.5],[.066,.015,r-.623],gray,'metal')
        b.rod([s*.008,-.065,r],[s*.008,.065,r],.034,steel,'metal',12)
        pin(b,[s*.008,-.063,r],Y.clone().negate(),Z,.08)
        for(const t of both)stud(b,[s*.101,t*.07,.644],Z)
      })
    }
    seat(toMast([.009,0,-.765]),r=>{
      b.panel([0,0,.609],[.225,.213,.051],steel,.021,.003,'metal')
      b.panel([0,0,.64],[.214,.196,.023],housing,.017,.002,'metal')
      b.panel([0,0,r+.011],[.166,.136,.083],gray,.017,.003,'metal')
      for(const s of both){
        b.box([s*.094,0,r+.022],[.065,.089,.099],steel,'metal')
        pin(b,[s*.122,0,r+.039],X.clone().multiplyScalar(s),Z)
      }
      stud(b,[0,.068,r+.023],Y)
    })
  })
}

export function brackets(leg:number,frame:Matrix4,origin:Vector3,[x,y]:number[]){
  // Inverse of the live FAST mast placement. The lid gives the length
  // and a small independent cant about the beta joint for each wing.
  const along=Math.sign(origin.x),sunward=-Math.sign(origin.z)
  const mast=new Matrix4().makeTranslation(lidReach-Math.hypot(x,y)*.001,0,.127)
    .multiply(new Matrix4().makeRotationZ(-Math.atan2(y*along*sunward,x)))
    .multiply(new Matrix4().makeScale(along,along*sunward,sunward))
    .multiply(new Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z))
    .multiply(frame)
  const b=new Fixture(0)
  beam(b,leg)
  shoes(b,leg,mast)
  const {positions,normals,indices,colors}=b.batch('metal')
  const color=new Color()
  const uv=Array.from({length:positions.length/3},(_,i)=>swatch.get(color.fromArray(colors,3*i).getHex())!)
  return {positions,normals,indices,uv}
}
