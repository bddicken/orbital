import {Build,Random,TAU,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {roundRect} from './shell'
import {sheet} from './flexible'

function fish(b:Build,r:Random,z:number,index:number){
  const span=index===0||index===6?.036:.049
  const phase=r.range(0,TAU),t=r.range(.0038,.0051)
  const brown=r.pick([0x793d25,0x713b28,0x5e2f1c,0x843d24,0x83432d])
  const fillet=(u:number,v:number):XYZ=>{
    const a=u*TAU,x=v*2-1
    const width=t*Math.sqrt(1-x**8)*(.91+.07*Math.sin(23*x+phase)+.04*Math.sin(54*x))
    return [.001+span*x,.014+Math.sin(a)*width+.0015*Math.cos(x*6+phase)+.0006*x,
      z+Math.cos(a)*width+.00157*Math.sin(x*4+phase)]
  }
  sheet(b,9,19,fillet,(u,v)=>Math.sin(13*v+phase)+Math.cos(u*6)>.88?0xb37c5a:brown,'fruit',undefined,true)
  b.detail(()=>{
    for(let j=0;j<3;j++){
      const line=Array.from({length:11},(_,k)=>{
        const p=fillet(.21+j*.064+.026*Math.sin(phase+k),k/13+.185)
        p[1]+=.00026
        return p
      })
      b.cable(line,.00031,j===2?0x633122:0x9c6748,'polymer',13,4)
    }
  })
}

function lid(b:Build){
  // The peeled lid is rolled back from a short unbroken strip at the
  // left end. Each layer follows the same arc, including its rolled lip.
  const surface=(u:number,v:number,lift=0):XYZ=>{
    const a=u*2.18
    const w=.0287-.008*Math.max(0,(u-.812)/.188)**3
    const t=v*2-1
    return [-.039+(.0349-lift)*Math.sin(a)-.064*u*u,.021+.034*(1-Math.cos(a))+Math.cos(a)*lift,
      w*t+.003*u*u]
  }
  sheet(b,20,12,(u,v)=>surface(u,v),0xb69344,'metal',undefined,true)
  sheet(b,20,12,(u,v)=>surface(u,v,-.00096),0xbc974a,'metal')
  for(const v of [0,1])b.cable(Array.from({length:18},(_,i)=>surface(i/17,v)),.00078,0xdabc6e,'metal',20,6)
  b.cable(Array.from({length:16},(_,i)=>surface(1,i/15)),.00064,0xd1bd8a,'metal',16,6)
  b.detail(()=>{
    b.cable(Array.from({length:30},(_,i)=>{
      const a=i/29*TAU
      return surface(.824+.097*Math.sin(a),.5+.207*Math.cos(a),-.002)
    }),.0024,0xbaaf8b,'metal',31,6)
  })
}

export function tin(b:Build,at:XYZ,angle:number){
  b.at(at,()=>{
    const profile=(a:number,h:number,r:number,y:number):XYZ[]=>
      roundRect(a,h,r,0,7).map(([x,z])=>[x,y,-z])
    const rings=[[.108,.06,.023,0],[.112,.064,.024,.002],[.118,.068,.024,.019],
      [.119,.069,.025,.021],[.116,.067,.024,.022],[.111,.062,.022,.021],
      [.109,.06,.021,.019],[.105,.057,.02,.002]]
      .map(([w,h,r,y])=>profile(w,h,r,y))
    for(let i=1;i<rings.length;i++)b.strip(rings[i-1],rings[i],i<3?m.aluminum:m.silver,'metal')
    b.box([0,.0011,0],[.101,.0018,.051],m.tungsten,'metal',.001)
    const r=new Random(88432)
    for(let i=0;i<7;i++)fish(b,r,(i-3)*.008,i)
    b.box([0,.008,0],[.094,.009,.054],0x50331d,'polymer',.0034)
    // A thin meniscus climbs towards the rim and between the fillets.
    b.detail(()=>{
      const a=profile(.109,.059,.02,.017),k=profile(.102,.054,.019,.014)
      b.strip(k,a,0xffde9c,'film')
      b.strip(profile(.002,.0012,.0004,.016),k,0xd6ae65,'film')
    })
    lid(b)
  },[0,angle,0])
}
