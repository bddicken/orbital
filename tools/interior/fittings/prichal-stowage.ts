import {Vector3} from 'three'
import {Build,Random,X,Y,Z,type XYZ} from '../mesh'
import {bag,marker} from '../cargo-bag'
import {Restraints} from './cargo-strap'
import {cargoTag} from './nauka-bays'
import {alloy,box,cover,rail,stud,studRow} from './nauka-panels'

const sides=[-1,1]

// Removable panels over the lower side port. The two arrival views
// ISS072-E-939997 and ISS074-E-0813850 show the square recessed catches,
// green faces, silver grips and the markings 103 and 110.
export function deck(b:Build){
  b.face([0,-.878,0],Y,Z,()=>b.fitting('Stowage platform',[0,0,0],.728,1.46,()=>{
    for(const s of sides){
      box(b,[s*.34,0,-.019],[.038,1.458,.037],0xaba58a,'metal',.004)
      for(const k of sides){
        const x=s*.308,y=k*.68
        // Reach the curved liner behind the platform without
        // running a support through the crank under the middle.
        box(b,[x,y,-.104],[.04,.042,.167],alloy,'metal',.005)
        box(b,[x,y,-.035],[.093,.076,.012],0x857c62,'metal',.003)
      }
    }
    for(const x of [0,-.319,.319])b.box([x,0,-.016],[.021,1.44,.028],0x928b72,'metal')
    for(const [j,y] of [-.482,0,.482].entries()){
      cover(b,[0,y,0],.694,.479,.024,0xdacaa4,'paint',.008)
      for(const s of sides)b.at([s*.166,y,0],()=>{
        cover(b,[0,0,.004],.315,.45,.008,0x343e2c,'rubber',.009)
        cover(b,[0,0,.008],.31,.444,.006,j===1?0x196434:0x216733,'paint',.007)
        studRow(b,.31,.444,.008,.23,.013,alloy)
        if((s===1&&j===0)||(s===-1&&j===2)){
          for(const k of sides){
            cover(b,[0,k*.092,.013],.063,.065,.007,0x202522,'polymer',.008)
            cover(b,[0,k*.092,.0144],.042,.043,.004,0x393d36,'metal',.003)
            b.rod([-.008,k*.092,.015],[.01,k*.092,.015],.004,alloy,'metal',8)
            for(const f of sides)stud(b,f*.023,k*.092+.023,.013,.0035,alloy)
          }
          cover(b,[.02,0,.0096],.106,.056,.002,0xf3efde,'polymer',.002)
          marker(b,(u,v)=>[u+.02,v,.0102],j===0?'110':'103',.033,0x242521,.0037)
        }else if(j!==1)rail(b,0,0,.008,.293,true,.05,.011,0xb0b6b6)
        else for(const k of sides)cover(b,[s*.102,k*.133,.0096],.034,.079,.002,0xb1b491,'soft',.002)
      })
    }
  }))
}

// Tie-downs stand on the end shoes, with the cord folded through a
// swivel. The two ends share a centre even on the inclined shoulders.
function eye(b:Build,at:XYZ){
  b.at(at,()=>{
    b.hoop([0,0,0],.015,.0036,0xc6a15a,'metal',14)
    cover(b,[0,0,-.005],.039,.041,.011,alloy,'metal',.005)
    b.disc([0,0,0],.006,.013,0x57534a,'metal',8)
    for(const s of sides)stud(b,.013*s,.014,-.005,.0033)
  })
}

// A shallow webbing cradle spans the raised centre handle. Route its
// broad bands back to the fixed shoulder and close a separate elastic
// over the cargo. All heights are local to the back of the load.
function cradle(b:Build,overhead:boolean,pack:()=>void){
  const span=overhead?.13:.159
  for(const side of sides){
    const x=span*side,u=side*(overhead?.347:.223),v=overhead?.491:.554
    // Stay off the lower drive on the overhead port.
    const a=overhead&&side<0?-.207:u,c=overhead&&side<0?.56:v
    const line:XYZ[]=[
      [a,-c,-.224],[x,-.491,-.054],[x,-.505,-.025],[x,-.481,-.009],
      [x,-.437,-.007],[x,0,-.007],[x,.437,-.007],[x,.481,-.009],
      [x,.505,-.025],[x,.491,-.054],[u,v,-.224],
    ]
    for(const k of sides){
      const p=k===1?u:a,q=k===1?v:-c
      eye(b,[p,q,-.226])
      b.disc([p,q,-.246],.013,.041,alloy,'metal',12)
      eye(b,[x,k*.48,.004])
    }
    b.loft(line.map(([u,v,z],i)=>{
      const a=line[Math.max(0,i-1)],c=line[Math.min(i+1,line.length-1)]
      const m=c[1]-a[1],n=c[2]-a[2],d=Math.hypot(m,n)
      return [[-.021,0],[-.016,.002],[.016,.002],[.021,0],[.02,-.003],[-.02,-.003]]
        .map(([w,t]):XYZ=>[u+w,v-t*n/d,z+t*m/d])
    }),(_,j)=>j===1?0xc6c3b6:0x999784,'soft')
  }
  const load=new Restraints(b)
  pack()
  for(const s of sides)load.cord([span*s,-.48,.004],[span*s,.48,.004],.004,
    overhead?(s===1?0xc7c6bd:0x2a2b2c):0xe9e7dc)
}

const white={edge:0xd6d3c8,tape:0xd3d0c0,ink:0x465057,packed:true,barcode:true}

export function lowerStowage(b:Build,side:number){
  for(const x of [-.145,.145])for(const y of [-.253,.253]){
    b.disc([x,y,.045],.021,.068,0x80817b,'metal',12)
  }
  const load=new Restraints(b)
  bag(b,new Random(side>0?4021:777),[0,0,.094],.455,.417,.222,side*.016,{
    ...white,kind:'transfer',cloth:0xeeeade,edge:0xddd9c9,web:0xd1d1ca,
    card:side<0?cargoTag('УПЛОТНЕНИЯ','Стыковочные узлы, 8 шт.','0083-012','#a33b2c'):undefined,
  })
  if(side>0)bag(b,new Random(545),[-.005,.01,.331],.445,.422,.22,-.016,{
    ...white,kind:'large',cloth:0xeeeae2,web:0xe9e6db,edge:0xdcdacc,code:'3059',
  })
  for(const x of [-.145,.145])load.strap([x,-.253,.086],[x,.253,.086],.03,side>0?0x35558a:0x87856b,.65)
}

// ISS074-E-0813850 shows soft white cargo around the upper sides,
// secured with light and dark elastic cords and a few blue straps.
// The runs over these bags are laid on their actual folded triangles.
export function stowage(b:Build){
  const v=new Vector3(-1,1,0).normalize()
  b.face(v.clone().multiplyScalar(1.074).toArray(),v.negate(),Z,()=>{
    b.fitting('Upper stowage',[0,0,0],.49,.912,()=>{
      for(const s of sides){
        box(b,[0,s*.444,-.061],[.037,.031,.127],alloy,'metal',.003)
        box(b,[0,s*.444,-.016],[.47,.03,.021],0xc4baa0,'metal',.003)
        for(const x of sides)eye(b,[s*x*.204,s*.444,.007])
      }
      const load=new Restraints(b)
      bag(b,new Random(17204),[0,-.216,0],.451,.396,.295,.038,
        {...white,kind:'large',cloth:0xeee9dc,web:0xe1ddce,code:'40201'})
      bag(b,new Random(12910),[.004,.211,0],.44,.399,.269,-.029,
        {...white,kind:'transfer',cloth:0xf2efe7,web:0xede7da,code:'40-29'})
      load.cord([-.204,-.444,.007],[.204,.444,.007],.0039,0x26272a)
      load.cord([.204,-.444,.007],[-.204,.444,.007],.0035,0xdcd5bf)
    })
  })
  b.face([.877,0,0],X.clone().negate(),Z,()=>{
    b.fitting('Side stowage',[0,0,0],.51,1.17,()=>cradle(b,false,()=>{
      bag(b,new Random(405057),[.012,-.234,0],.458,.427,.235,-.046,
        {...white,kind:'transfer',cloth:0xe9e5dd,web:0x365997,code:'4057'})
      bag(b,new Random(5196),[-.01,.223,0],.475,.442,.242,.023,
        {...white,kind:'large',cloth:0xf4eee4,web:0xeae7dd,code:'40-5169'})
    }))
  })
  b.face([0,.877,0],Y.clone().negate(),Z,()=>{
    b.fitting('Overhead stowage',[0,0,0],.48,1.17,()=>cradle(b,true,()=>{
      bag(b,new Random(2794),[-.045,-.221,0],.42,.402,.205,.048,
        {...white,kind:'flap',cloth:0xe5e1d4,web:0xdedccc,code:'4029'})
      bag(b,new Random(7308),[.022,.198,0],.478,.398,.233,-.012,
        {...white,kind:'transfer',cloth:0xede9de,web:0xccc9c1,code:'3062'})
    }))
  })
}
