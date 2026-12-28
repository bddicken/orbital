import {Vector3} from 'three'
import {Build,TAU,Y,Z,type XYZ} from '../interior/mesh'
import {boot,leg} from '../exterior/rider'
import type {Bind,Garment} from './assembly'
import {O,white,thread,ivory,nylon,alu,oring,steel,sgnPow,smoothstep,rivet,edge} from './textile'

const {sin,cos,PI}=Math
const sole=0x89857c
const concrete=0x54504d

// A stepped heel with an exposed groove sits behind the fabric toe.
// The boot heel fits the two spring-loaded clips on the foot plate.
function heel(b:Build){
  const section=(a:number,y:number,f:number):XYZ=>{
    const z=sgnPow(sin(a),.66)
    return [.082*f*sgnPow(cos(a),.66)*(1+.043*z),y,-.046-.1555*f*z]
  }
  b.loft([[.012,.974],[.011,.967],[.008,.886],[.008,.002]]
    .map(([y,f])=>Array.from({length:42},(_,i)=>section(i*TAU/42,y,f))),sole,'rubber')
  b.face([0,.007,-.099],Y.clone().negate(),Z,()=>{
    // Smooth reinforcement with two long creases sewn into the fabric
    // sole. Spacewalking boots have no outdoor walking tread.
    b.box(O,[.107,.178,.006],nylon,'soft',.003)
    for(const s of [-1,1]){
      b.cable([[s*.05,-.059,.004],[s*.045,-.082,.004],[0,-.091,.004],
        [-s*.045,-.082,.004],[-s*.049,.086,.004]],.0027,thread,'soft',19)
      b.box([s*.037,.012,.004],[.006,.141,.0025],thread,'soft')
    }
    b.box([0,-.077,.004],[.032,.021,.004],ivory,'soft')
  })
  // Heel top flange with the tapered lock below it.
  b.box([0,.035,.058],[.139,.037,.102],concrete,'metal',.013)
  b.box([0,.029,.069],[.136,.02,.096],alu,'metal',.007)
  b.box([0,.02,.068],[.107,.024,.072],steel,'metal',.006)
  b.box([0,.009,.071],[.123,.012,.087],0xb0aba1,'metal',.005)
  b.box([0,.018,.111],[.071,.009,.019],oring,'metal',.003)
  for(const s of [-1,1]){
    b.face([s*.064,.052,.065],new Vector3(s,0,0),Y,()=>{
      b.box(O,[.091,.033,.013],alu,'metal',.006)
      b.box([0,.002,.008],[.066,.017,.012],steel,'metal',.003)
      for(const j of [-1,1])rivet(b,[j*.022,.002,.015],.0047)
    })
    b.at([s*.066,.071,.083],()=>{
      b.box(O,[.028,.078,.038],ivory,'soft',.008)
      b.box([0,.014,.021],[.031,.069,.014],white,'soft',.005)
      rivet(b,[0,.028,.03],.005)
    },[-.252,.24*s,-.12*s])
    for(const z of [.042,.095])b.rod([s*.038,.004,z],[s*.038,.001,z],.0056,steel,'metal',7)
  }
  b.box([0,.111,.096],[.116,.014,.014],thread,'soft',.004)
  for(let j=0;j<4;j++){
    const r=.086+.0041*j
    const y=.142+.017*j
    const ring=(t:number):XYZ=>[r*cos(t*TAU),y+.0041*sin(22*t+j*.43),.003-r*sin(t*TAU)]
    edge(b,ring,24,.0032,j===2?thread:ivory)
  }
}

export function trouserFit(id:string):Bind{
  const thigh='Hip'+id,knee='Knee'+id,ankle='Ankle'+id
  return p=>{
    const h=p.y
    if(h<.258)return [ankle,knee,smoothstep(h,.146,.258)]
    if(h<.424)return knee
    if(h<.598)return [knee,thigh,smoothstep(h,.418,.598)]
    return [thigh,'Waist',.772*smoothstep(h,.753,.875)]
  }
}

export function lower(out:Garment){
  for(const s of [-1,1]){
    const id=s<0?'L':'R'
    const ankle='Ankle'+id
    out.add(ankle,b=>b.at([s*.126,0,0],()=>{
      boot(b)
      heel(b)
    },[0,-s*.102,0]))
    out.add(trouserFit(id),b=>b.at([s*.126,0,0],()=>{
      leg(b,s)
      // Lateral tension tapes disappear below the thigh sizing ring.
      for(const angle of [PI/2-.303*s,1.5*PI+.321*s]){
        edge(b,u=>{
          const h=.235+u*.216
          const r=.095+.0263*Math.exp(-(((h-.348)/.091)**2))
          const z=.017-.088*Math.exp(-(((h-.526)/.259)**2))
          return [cos(angle)*r,h,z-sin(angle)*r]
        },19,.0027,thread)
      }
    }))
  }
}
