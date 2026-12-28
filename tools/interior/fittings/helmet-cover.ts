import {Build,TAU,V,X,type XYZ} from '../mesh'
import {sheet} from './flexible'
import {write} from './thread'

// A fitted dust cover, broad over the lamps and gathered under the chin.
// Cross sections run from the rear elastic to the nose. In each section
// specify the half span, two heights and the depth at side, crown and chin.
const profiles=[
  [.265,.616,.212,.322,.402,.492],
  [.272,.622,.198,.367,.423,.514],
  [.273,.628,.192,.408,.44,.524],
  [.263,.612,.201,.445,.461,.534],
  [.227,.588,.218,.47,.472,.533],
  [.17,.551,.254,.501,.502,.536],
  [.106,.478,.313,.527,.525,.535],
  [.001,.402,.4,.538,.538,.538],
]
function section(t:number,k:number){
  const v=t*(profiles.length-1),i=Math.floor(v),s=v-i
  const at=(j:number)=>profiles[Math.max(0,Math.min(profiles.length-1,i+j))][k]
  const a=at(-1),b=at(0),c=at(1),d=at(2)
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
}
const signed=(x:number,p:number)=>Math.sign(x)*Math.abs(x)**p

export function helmetCover(b:Build,number:number){
  const phase=number===3006?.17:1.89
  const fabric=number===3006?0xc3a881:0xbfa485
  const point=(a:number,t:number):XYZ=>{
    const u=signed(Math.cos(a),.435),v=signed(Math.sin(a),.53),chin=Math.max(0,-v)
    const high=section(t,1),low=section(t,2)
    const pleat=Math.sin(12*a+phase+3*t)*.005+Math.sin(21*a-phase-4*t)*.0035
    const gather=pleat*(1-t)**2*(1+chin)
    const x=u*(section(t,0)*(1-.38*chin*chin)+gather)
    const y=low+(high-low)*(.5+.5*v)+v*gather
    const side=section(t,3)
    const z=side+(section(t,v>0?4:5)-side)*Math.abs(v)
    const wrinkle=Math.sin(7*a+5*t+phase)*.003+Math.sin(16*a-9*t+phase)*.0013
    const tension=(1-t)*(.004*Math.sin(19*t+4*a+phase)*u*u+wrinkle)
    return [x+u*tension,y+v*tension,z+gather+.003*(1-t)*Math.sin(27*t+7*a+phase)]
  }
  const pivot:XYZ=[0,.56,.34],shift:XYZ=[0,.42,.064],angle=-.14
  // The two keepers on the glove rack catch the rolled hem when raised.
  // Use the actual open pose so each rests against a pleat.
  for(const a of [1.19,Math.PI-1.19]){
    const {x,y,z}=V(point(a,0)).sub(V(pivot)).applyAxisAngle(X,angle).add(V(pivot)).add(V(shift))
    b.cable([[x,.868,.003],[x,.961,.042],[x,1.034,.229],[x,y+.023,z-.056],[x,y+.008,z]],
      .0052,0xbdb8ab,'soft',19,6)
    b.box([x,y+.008,z],[.031,.009,.026],0x847972,'soft',.003)
  }
  b.part({name:'EMU '+number+' cover',labels:['Uncover visor','Cover visor'],
    pivot,axis:[1,0,0],angle,shift,seconds:1.12},part=>{
    sheet(part,96,35,(u,v)=>point(TAU*u,v),fabric,'canvas')
    part.disc([0,.401,.5375],.0022,.0013,fabric,'soft',12)
    // Raised double seams on the shoulders, a rolled edge and two
    // registration marks under the suit number.
    for(const [t,r] of [[0,.0055],[.041,.0017],[4/7,.0019],[4/7+.011,.0011]]){
      const line=Array.from({length:97},(_,j)=>point(TAU*j/96,t))
      part.cable(line,r,0xb89d7c,'soft',96,6)
    }
    for(const a of [Math.PI*.203,Math.PI*.797]){
      const line=Array.from({length:31},(_,j)=>point(a,j*(4/7)/30))
      part.cable(line,.0019,0xceba9d,'soft',30,5)
    }
    part.at([.006,.393,.54],()=>{
      part.box([0,0,0],[.058,.021,.002],0xaca9a3,'soft',.001)
      write(part,[0,0,.0012],.011,String(number),0x323336,{weight:.123,slant:.13,finish:'soft'})
    },[0,0,-.061])
    part.at([0,.241,.532],()=>{
      part.box([0,0,0],[.055,.038,.002],0xe5e1d7,'soft')
      write(part,[0,.007,.0013],.006,'EMU COVER',0x47443f,{finish:'soft'})
      for(let i=0;i<13;i++)part.box([-.019+.003*i,-.007,.0013],[i%3?.0014:.002,.009,.0005],0x484644,'soft')
    },[-.19,.02,.033])
    part.cable([[-.026,.28,.533],[-.025,.286,.542],[0,.289,.546],[.026,.286,.541],[.028,.28,.533]],
      .0031,0xe5dfcb,'soft',14,6)
  },[[-.313,.085,.118],[.313,1.075,.633]])
}
