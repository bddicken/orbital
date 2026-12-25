import {CatmullRomCurve3} from 'three'
import {Build, type XYZ, Random,palette as p,V,TAU,Z,Y} from './mesh'
import {label} from './atlas'
import {flag} from './equipment'
import {glove} from './emu'
import {terminal} from './harness'

const ivory=0xe3decc,cream=0xd0cabb,silver=0xb2b2a8
const rubber=0x292823
const blue=0x204b90,red=0xae3433

// A loose restraint layer on a jointed pressure garment. Recess the
// concertina folds on the inside of a bend, then place the suit stripe
// on top of the same points to avoid intersections at the elbow.
function limb(b:Build,r:Random,at:XYZ[],radii:number[],stripe:number){
  const curve=new CatmullRomCurve3(at.map(V))
  const n=Math.round(curve.getLength()*84)
  const frame=curve.computeFrenetFrames(n,false)
  const phase=r.range(0,TAU)
  const sides=22
  const rows:XYZ[][]=[]
  let band=0
  for(let k=0;k<=n;k++){
    const t=k/n,pt=curve.getPointAt(t)
    const s=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(s))
    const size=radii[i]+(radii[i+1]-radii[i])*(s-i)
    const bend=frame.tangents[Math.min(n,k+1)].clone().sub(frame.tangents[Math.max(0,k-1)])
    const ring:XYZ[]=[]
    let front=-Infinity
    for(let j=0;j<sides;j++){
      const a=j*TAU/sides
      const normal=frame.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[k],Math.sin(a))
      const compression=Math.max(0,normal.dot(bend))
      const ripple=(.0056+.008*compression)*Math.cos(2.196*k+Math.sin(a*3+k*.51)+.727*Math.cos(phase+a+k*.28))+
        .0037*Math.sin(phase+5*a+.82*k)+.002*Math.sin(a*3-k*1.51)
      const d=size+ripple-.009*compression
      if(k===0&&normal.z>front){front=normal.z;band=j}
      ring.push(pt.clone().addScaledVector(normal,d).toArray())
    }
    rows.push(ring)
  }
  b.loft(rows,(k,j)=>{
    const t=(k+.5)/n
    return j===band||(t>.237&&t<.299)||t>.93?stripe:(t>.62?0xe0dac6:ivory)
  })
  return frame.tangents[n]
}
function helmet(b:Build){
  b.at([0,.478,.08],()=>{
    b.sphere([0,.021,0],[.205,.216,.202],ivory,'soft')
    b.box([0,.151,.031],[.351,.151,.323],0xe2ddce,'soft',.066)
    b.disc([0,0,.146],.159,.092,0x626465,'metal',40)
    b.hoop([0,0,.18],.159,.019,cream,'soft',46)
    b.hoop([0,0,.201],.157,.009,silver,'metal',48)
    b.hoop([0,0,.211],.144,.009,rubber,'rubber',48)
    b.sphere([0,.007,.171],[.155,.15,.109],0xb68339,'visor')
    b.at([0,.143,.209],()=>{
      b.box([0,0,0],[.289,.027,.042],p.alum,'metal',.011)
      b.box([0,.019,0],[.211,.017,.033],0xa67e32,'metal',.009)
    },[-.314,0,0])
    for(const s of [-1,1]){
      b.at([s*.172,.071,.144],()=>{
        b.box([0,0,.002],[.057,.141,.114],0xb8b7a7,'metal',.012)
        for(let i=0;i<2;i++){
          const y=i*.061-.029
          b.box([0,y,.061],[.049,.053,.028],0x797a70,'metal',.004)
          b.disc([0,y,.079],.019,.015,0x434240,'rubber',14)
          b.disc([0,y,.088],.016,.006,0xd4cec1,'metal',12)
          b.hoop([0,y,.091],.016,.002,p.alum,'metal',14)
        }
        b.box([0,-.066,.063],[.053,.017,.026],p.padded,'soft',.004)
      },[-.18,s*.333,0])
      b.rod([s*.169,.115,.165],[s*.123,.186,.045],.011,p.alum)
      b.cable([[s*.182,.121,.107],[s*.201,.081,.053],[s*.214,.004,.019],[s*.221,-.123,-.028],[s*.228,-.266,-.143]],.011,0x827e72,'soft',13)
    }
    b.at([0,-.159,.037],()=>{
      b.hoop([0,0,0],.176,.014,silver,'metal',42)
      b.hoop([0,0,.027],.174,.021,cream,'soft',38)
    },[Math.PI/2,0,0])
  },[.091,0,0])
}
function controller(b:Build,r:Random,stripe:number){
  b.box([-.076,.144,.202],[.186,.193,.09],ivory,'soft',.037)
  b.box([-.076,.177,.25],[.124,.091,.019],0x183567,'soft',.008)
  b.decal([-.076,.161,.261],.112,.029,label('ОРЛАН  МКС','#192e57','#f1eede',148,38))
  b.hoop([-.078,.199,.263],.018,.0032,silver,'soft',16)
  b.rod([-.086,.177,.263],[-.065,.22,.264],.0033,stripe,'paint')
  b.disc([-.076,.09,.253],.02,.021,p.white,'soft')
  b.box([.103,.152,.194],[.124,.158,.039],0xa3a297,'metal',.009)
  for(let i=-1;i<2;i++){
    b.box([.109,.143+i*.043,.221],[.076,.021,.022],i===0?0xd1b24d:p.cream,'paint')
    b.disc([.063,.143+i*.043,.218],.009,.019,p.bolt,'metal',6)
  }
  b.at([0,-.006,.22],()=>{
    b.box([0,0,0],[.337,.097,.079],0xb9b6a9,'metal',.011)
    b.box([0,.009,.042],[.124,.068,.017],0x505754,'metal',.008)
    b.decal([0,.012,.053],.102,.039,label('РЕЖИМ','#485752','#b2ceb9',136,47))
    for(const s of [-1,1]){
      terminal(b,[s*.128,-.001,.046],.023,s===1?stripe:p.alum)
      b.box([s*.078,-.006,.05],[.019,.048,.019],0x847d6a,'metal')
      b.disc([s*.076,0,.067],.009,.017,0xe7e2d5,'paint',10)
      b.rod([s*.161,-.052,.068],[s*.161,.049,.068],.006,p.alum)
    }
    b.rod([-.161,-.054,.071],[.161,-.054,.071],.006,p.alum)
  },[-.481,0,0])
  b.cable([[-.124,-.002,.308],[-.116,-.074,.376],[-.051,-.231,.392],[.026,-.365,.369],[.237,-.487,.341],[.266,-.675,.224],[.237,-.726,-.022]],.018,stripe,'soft',23,9)
  for(const s of [-1,1]){
    const gap=r.range(.278,.323)
    b.cable([[s*.078,.243,.198],[s*.162,.229,.25],[s*.185,.131,.238],[s*.176,-.063,gap],[s*.133,-.158,.295],[s*.21,-.263,.093]],.005,p.padded,'soft',17)
    b.cable([[s*.158,-.024,.285],[s*.192,-.114,.319],[s*.202,-.209,gap],[s*.242,-.171,.073],[s*.221,-.05,-.073]],.008,p.black,'rubber',16)
  }
}

export function orlan(b:Build,r:Random,id:number){
  const stripe=id===1?red:blue
  b.box([0,.165,-.122],[.429,.782,.234],0xddd8c4,'soft',.062)
  b.box([0,.244,-.236],[.391,.597,.054],0x9f998d,'metal',.019)
  b.box([0,.088,.021],[.441,.61,.38],ivory,'soft',.129)
  b.sphere([0,.163,.047],[.232,.275,.173],ivory,'soft')
  b.sphere([0,-.156,.063],[.227,.176,.163],0xd2cdb9,'soft')
  for(const s of [-1,1]){
    b.rod([s*.194,-.146,-.123],[s*.188,.423,-.123],.029,0x8f8b80,'metal')
    b.sphere([s*.207,.246,.016],[.134,.133,.133],0xd9d5c6,'soft')
    b.rod([s*.175,.237,.037],[s*.251,.231,.064],.114,0xd9d4c6,'soft',22)
    b.rod([s*.211,.237,.051],[s*.222,.236,.055],.117,p.alum,'metal',20)
    const cuff:XYZ=[s*.283,-.072+(s===id?.113:.012),.321]
    const tangent=limb(b,r,[[s*.238,.231,.066],[s*.294,.144,.104],[s*.352,.006,.129],[s*.349,.001,.225],cuff],[.105,.094,.093,.083,.069],stripe)
    b.face(cuff,tangent,Y,()=>{
      b.disc([0,0,.013],.079,.028,p.alum,'metal',20)
      b.disc([0,0,.033],.074,.023,cream,'soft',20)
      b.disc([0,0,.051],.073,.014,stripe,'paint',20)
      b.at([0,.015,.157],()=>glove(b,s),[0,s*.096,-s*.984])
      b.box([0,.064,.063],[.088,.027,.114],0xe4e0d1,'soft',.01)
    })
    b.at([s*.279,.194,.163],()=>flag(b,0,0,.003,'RU',.076),[-.117,s*.357,-s*.313])
    const ankle:XYZ=[s*.137,-.91,.153]
    const leg=limb(b,r,[[s*.101,-.178,.066],[s*.126,-.34,.102],[s*.152,-.537,.132],[s*.151,-.634,.137],ankle],[.118,.122,.109,.101,.086],stripe)
    b.face(ankle,leg,Z,()=>{
      b.disc([0,0,.006],.089,.032,stripe,'paint',24)
      b.box([0,.047,.095],[.172,.291,.162],0x666257,'rubber',.055)
      b.box([0,.046,.159],[.173,.291,.047],0x363637,'rubber',.017)
      for(let k=-3;k<=3;k++)b.box([0,.048+k*.036,.182],[.13,.017,.009],0x585754,'rubber')
    })
    b.rod([s*.183,-.096,.119],[s*.217,-.13,.071],.041,0xb5b0a6)
    b.box([s*.16,-.119,.189],[.094,.086,.051],cream,'soft',.013)
    b.cable([[s*.074,-.079,.182],[s*.197,-.119,.196],[s*.212,-.15,.133],[s*.208,-.175,-.082]],.011,0x696563,'soft',13)
  }
  helmet(b)
  controller(b,r,stripe)
  for(const y of [-.166,-.14]){
    b.cable([[-.225,y,-.035],[-.204,y,.123],[0,y,.221],[.202,y,.126],[.225,y,-.036]],.013,0xc7c0a7,'soft',16)
  }
  b.box([0,-.154,.217],[.086,.051,.026],silver,'metal',.004)
  b.box([0,-.154,.235],[.039,.027,.011],p.gray,'metal')
}
