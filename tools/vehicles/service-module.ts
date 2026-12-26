import {type Build,type XYZ,palette as p,TAU} from '../interior/mesh'
import {polar,radial,shell} from './shell'

// The service module is common to Soyuz and Progress. ISS072-E-000032
// and ISS075-E-0145003 show the break between the insulated bay and
// the radiator, the stepped orange seams, and the fittings on the skirt.
const n=96,white=0xdbdbd7,coal=0x242326,tape=0xad481a
const divide=5.65
const ring=(z:number,r:number)=>Array.from({length:n},(_,k)=>polar(r,k*TAU/n,z))

function equipment(b:Build,cargo:boolean){
  const rows:XYZ[][]=Array.from({length:10},()=>[])
  const offset=(k:number)=>Math.abs((k+24)%48-24)
  for(let i=0;i<n;i++){
    const d=offset(i),side=i%48<24?1:-1
    const step=4.566+.239*Math.min(1,Math.max(0,(20-d)*.59))
    const ripple=.008*Math.sin(1.387*i)+.005*Math.cos(.587*i)
    const belt=d<8?.028:0
    const x=i+(d===8?.354:d===9?-.354:0)*side
    const rowsAt=[
      [4.4,1.102],[4.432,1.121],[4.477,1.112],[step-.018,1.119+ripple],
      [step+.018,1.121+ripple],[5.117,1.112+ripple],[5.318,1.114-ripple*.5+belt],
      [5.486,1.115+ripple*.5+belt],[5.629,1.114],[divide,1.112],
    ]
    for(const [j,[z,r]] of rowsAt.entries())
      rows[j].push(polar(r,(j&&j<9?x:i)*TAU/n,z))
  }
  b.loft(rows,(j,k)=>{
    const d=offset(k+.5)
    if(j===3||j===8||j>3&&d===8.5)return tape
    if(j===1)return 0x29272a
    if(j===6&&d<9)return d<2?coal:0x513e31
    if(j<3&&d>21)return 0x282325
    return d<8?0x303137:cargo?0x393a40:0x474648
  },'soft')
}

function radiator(b:Build){
  // Continuous axial profile, including the shoulder and the rolled
  // black edge of the thermal blanket at the very back. Each band
  // terminates at the start of the next, with no backing cylinder.
  const profile=[
    [divide,1.112,white],[5.813,1.113,0xd6d8d5],[5.983,1.114,white],
    [6.155,1.115,0xd9d9d6],[6.316,1.116,0xc5c4c2],[6.333,1.122,white],
    [6.602,1.232,0xdadbd7],[6.879,1.345,p.silver],[6.901,1.353,0x5a5755],
    [6.958,1.355,0x807d79],[6.984,1.33,0x807d79],
  ]
  b.loft(profile.map(([z,r])=>ring(z,r)),i=>profile[i][2],c=>c===p.silver?'metal':c===0x5a5755?'soft':'paint')
  for(let i=0;i<12;i++){
    const a=TAU*(i+.5)/12
    for(const z of [5.848,6.157,6.722]){
      const flare=z>6.333
      radial(b,flare?1.28:1.114,a,z,()=>{
        b.disc([0,0,.002],.014,.009,0x4a4442,'metal',7)
      },flare?.385:0)
    }
    if(i%3===0)radial(b,1.127,a,6.362,()=>{
      b.box([0,0,.004],[.084,.128,.054],0x83807b,'metal')
      b.rod([0,.031,.024],[0,-.104,.137],.018,p.alum,'metal',7)
      b.rod([-.038,-.103,.136],[.038,-.103,.136],.02,p.gray,'metal',8)
    },.263)
  }
}

// Two raised instrument heads straddle the radiator. Their reflective
// caps sit inside a narrow turned bezel, above the gathered shroud.
function head(b:Build,pale:boolean){
  const c=pale?0xbdb7a9:0x373237
  b.box([0,0,-.006],[.235,.22,.099],c,'soft')
  shell(b,[[-.022,.115],[.041,.119],[.166,.108],[.213,.093],[.226,.074]],c,'soft',14,.061,5)
  shell(b,[[.226,.074],[.243,.076],[.253,.068],[.252,.063],[.226,.058]],p.alum,'metal',14)
  b.disc([0,0,.231],.062,.014,0x393636,'metal',14)
  shell(b,[[.236,.053],[.265,.049],[.281,.032],[.287,.011]],0xd1d2cf,'metal',14)
  b.disc([0,0,.284],.013,.009,p.gray,'metal',8)
}

function conduit(b:Build,a:number){
  const path=[
    [5.555,1.11,-.016],[5.632,1.114,.031],[5.728,1.112,.033],[6.209,1.116,.034],
    [6.316,1.116,.038],[6.377,1.139,.042],[6.592,1.228,.032],[6.748,1.291,.031],[6.801,1.313,-.012],
  ]
  const section=path.map(([z,r,h])=>{
    const corners=[[0,h],[.068,h],[.081,h-.012],[.081,-.031],[-.081,-.031],[-.081,h-.012],[-.068,h]]
    return corners.map(([x,d])=>polar(r+d,a+x/r,z))
  })
  b.loft(section,0xd1d1cc,'paint')
  for(let k=0;k<8;k++){
    const z=5.786+k*.067
    radial(b,1.146,a,z,()=>b.box([0,0,0],[.138,.007,.015],0xb7b8b5))
  }
}
function fittings(b:Build){
  for(const angle of [TAU*.25,TAU*.75]){
    conduit(b,angle+.149)
    radial(b,1.111,angle-.114,5.575,()=>head(b,false))
    radial(b,1.139,angle-.114,6.39,()=>head(b,true),.267)
    radial(b,1.116,angle+.396,4.455,()=>{
      b.box([0,0,0],[.158,.14,.092],0x403b39,'soft')
      b.disc([0,0,.084],.068,.091,0x90816c,'metal',14)
      b.disc([0,0,.131],.061,.017,white,'soft',14)
    },.241)
  }
  for(let k=0;k<8;k++){
    const a=(k+.41)*TAU/8
    radial(b,1.343,a,6.893,()=>{
      b.box([0,0,0],[.062,.071,.053],p.bolt,'metal')
      shell(b,[[.012,.011],[.111,.011],[.113,.013],[.123,.024],[.142,.024],[.155,.01],[.156,.0001]],0xd4d5ce,'paint',7)
    },.143)
  }
}

// ISS074-E-0494674, aft side. A hinged heat shield covers the
// central engine when docked. Four pairs of small outlets surround it.
function engineCover(b:Build){
  const crease=(r:number,z:number,amount:number)=>ring(z,r).map(([x,y],i):XYZ=>[
    x,y,z+amount*(.71*Math.sin(i*1.44+r*4)+.47*Math.cos(i*2.61+r*11)+
      .34*Math.sin(i*.59)+.63*Math.sin(i*.39+r*18))])
  const foil=[
    ring(6.984,1.33),ring(6.985,1.292),crease(1.22,6.985,.006),
    crease(.935,6.979,.014),crease(.772,6.978,.008),ring(6.984,.721),
  ]
  b.loft(foil,(i,k)=>i===0?0x84817d:k%17===7?0x929292:0xa19f9d,c=>c===0x84817d?'metal':'soft')
  b.loft([ring(6.984,.721),ring(6.992,.71),ring(6.993,.38),ring(6.982,.366),
    ring(6.984,.353),ring(7.008,.348)],i=>[0xbfbdb6,0xe4e2db,0xb6a98c,0x514b41,0xa59074][i],'paint')
  b.loft([ring(7.008,.348),crease(.326,7.032,.003),crease(.265,7.045,.005),
    crease(.167,7.054,.006),crease(.052,7.058,.001)],0xc2beb5,'soft')
  b.disc([0,0,7.057],.054,.009,0xc7c2b8,'soft',32)
  b.at([0,0,0],()=>{
    b.box([0,-.365,7.007],[.292,.096,.043],0xb0a489,'metal')
    b.rod([-.177,-.424,7.025],[.177,-.424,7.025],.041,0xd6d1c3,'metal',12)
    for(const s of [-1,1]){
      b.rod([s*.096,-.369,7.021],[s*.159,-.409,7.026],.022,p.gray,'metal',7)
      b.box([s*.162,-.47,7.009],[.056,.097,.041],0x847866,'metal')
    }
  },[0,0,-.458])
}

// A rolled metal throat and a dark recessed face. All outlets are
// open up to that face, including the ones on the paired mounting pads.
function outlet(b:Build,r:number){
  const count=12
  const profile=[[-.53,1.14],[.09,1.08],[.77,.946],[.8,.809],[.17,.639]]
  const rows=profile.map(([z,width])=>Array.from({length:count},(_,k)=>polar(width*r,k*TAU/count,z*r)))
  b.loft(rows,i=>[0x78736b,0xaca99e,0xe1ded7,0x564e4a][i],'metal')
  b.disc([0,0,.164*r],.69*r,.195*r,0x161718,'rubber',count)
}

function steering(b:Build){
  for(let i=0;i<4;i++){
    const a=i*TAU/4
    b.at(polar(1.084,a,6.98),()=>{
      b.box([0,0,.001],[.28,.387,.068],0x848284,'metal')
      b.box([.004,0,.036],[.233,.332,.027],0xb1afb0,'metal')
      for(const side of [-1,1]){
        b.at([0,side*.084,.049],()=>outlet(b,.068))
        b.disc([.074,side*.136,.052],.013,.015,0x665748,'metal',6)
      }
    },[0,0,a])
    b.at(polar(1.215,a+.413,6.986),()=>{
      b.box([0,0,.006],[.147,.235,.043],p.alum,'metal')
      for(const side of [-1,1])
        b.disc([0,side*.046,.03],.022,.011,0x85644a,'metal',8)
    },[0,0,a+.413])

    if(i%2){
      for(const side of [-1,1]){
        radial(b,1.112,a+side*.242,4.327,()=>{
          b.box([0,0,-.01],[.146,.26,.10],0x302c2e,'soft')
          for(const sign of [-1,1])
            b.at([0,sign*.059,.046],()=>outlet(b,.052))
        })
      }
    }else{
      for(const side of [-1,1]){
        radial(b,1.105,a+side*.44,4.309,()=>{
          b.box([0,0,-.006],[.193,.242,.17],0x858386,'soft')
          for(const sign of [-1,1])
            b.at([0,sign*.057,.08],()=>outlet(b,.049))
          b.rod([-.075,.092,.067],[.076,.092,.067],.013,p.alum,'metal',6)
        })
      }
      radial(b,1.108,a+.332,4.893,()=>{
        b.box([0,0,.027],[.236,.182,.102],0x958d82,'soft')
        for(const side of [-1,1])
          b.at([side*.057,0,.077],()=>outlet(b,.05))
      })
    }
  }
}

export function serviceModule(b:Build,cargo:boolean){
  equipment(b,cargo)
  radiator(b)
  fittings(b)
  engineCover(b)
  steering(b)
}
