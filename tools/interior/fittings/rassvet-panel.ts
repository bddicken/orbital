import {CylinderGeometry,Matrix4} from 'three'
import {Build,type Paint,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {dacron,number,pin} from './minilab'
import {stock} from './markings'
import {sheet} from './flexible'

const pair=[-1,1]

// Narrow strips of pale pile tape along the joints of the enamel sheets.
export const felt=0xe7e1d5
export function panel(b:Build,w:number,h:number,tint:Paint,trim=.016,d=.05){
  cover(b,[0,0,.018],w,h,d,felt,'soft',.007)
  cover(b,[0,0,.0215],w-trim*2,h-trim*2,.006,tint,'paint',.004)
}

// The black jaws and steel links stay with the webbing at every level
// of detail. The two studs need not be at the same height on an end plate.
export function strap(b:Build,a:XYZ,c:XYZ,w=.021,tint:Paint=dacron,lift=.012){
  const dx=c[0]-a[0],dy=c[1]-a[1],half=Math.hypot(dx,dy)/2,span=half-.037
  const surface=(x:number)=>(c[2]+a[2]+(c[2]-a[2])*x/half)*.5
  b.at([(a[0]+c[0])*.5,(a[1]+c[1])*.5,0],()=>{
    const n=Math.ceil(2*span/.095),rows:XYZ[][]=[]
    for(let i=0;i<=n;i++){
      const t=i/n*2-1,x=t*span,z=surface(x)+lift+.0025*(1-t*t)
      rows.push([[x,-w*.5,z-.0004],[x,w*.5,z-.0004],[x,w*.49,z-.0028],[x,-w*.49,z-.0028]])
    }
    b.loft(rows.reverse(),tint,'soft')
    for(const s of pair){
      const base=surface(s*half),z=surface(s*span)+lift
      b.disc([s*half,0,base+.0035],.0085,.012,m.gun,'metal',8)
      b.disc([s*half,0,base+.011],.0055,.006,0xa19777,'metal',7)
      b.box([s*(span+.003),0,z],[.023,w+.005,.0065],0x292b2b,'metal')
      for(const k of pair)b.rod([s*(span+.011),k*w*.52,z],[s*half,k*.003,base+.008],.0018,m.silver,'metal',5)
      b.detail(()=>{
        b.box([s*span,0,z+.0036],[.014,w-.002,.0012],m.iron,'metal')
        b.rod([s*(span+.01),-w*.63,z],[s*(span+.01),w*.63,z],.002,m.nickel,'metal',6)
      })
    }
  },[0,0,Math.atan2(dy,dx)])
}

// The lamp guards attach to the end blocks and the smaller intake
// grilles to the faceplates. Each bent rib crosses both straight rails.
export function cage(b:Build,at:XYZ,w:number,h:number,z:number,ribs:number,seat:number){
  b.at(at,()=>{
    const rail=w*.36
    for(const s of pair){
      b.rod([s*rail,-h/2,z],[s*rail,h/2,z],.0022,m.nickel,'metal',6)
      for(const k of pair){
        const x=s*rail,y=k*h/2
        b.rod([x,y,seat-.003],[x,y,z+.001],.0036,m.nickel,'metal',6)
        b.disc([x,y,seat+.002],.0075,.005,m.gun,'metal',7)
        b.detail(()=>b.disc([x,y,z-.002],.005,.01,m.silver,'metal',6))
      }
    }
    for(let i=0;i<ribs;i++){
      const y=h*((i+.5)/ribs-.5)*(1-.6/ribs)
      // Form a U from a single flat pattern. Sampling by bend angle
      // leaves the span straight and lands both ends on their seats.
      const bend=Math.min(w*.105,(z-seat)*.54),edge=w*.485
      const leg=(s:number):XYZ[]=>[
        [s*edge,y,seat-.004],[s*edge,y,z-bend],
        [s*(edge-bend*.293),y,z-bend*.293],[s*(edge-bend),y,z],
      ]
      const path=[...leg(-1),...leg(1).reverse()]
      const rows=path.map(([x,y,v],i):XYZ[]=>{
        const a=path[Math.max(i-1,0)],c=path[Math.min(i+1,path.length-1)]
        const angle=i===3||i===4?0:Math.atan2(c[2]-a[2],c[0]-a[0])
        return Array.from({length:5},(_,k)=>{
          const q=k*Math.PI*.4,r=.00185*Math.sin(q)
          return [x-r*Math.sin(angle),y+.00185*Math.cos(q),v+r*Math.cos(angle)]
        })
      })
      b.loft(rows,m.nickel,'metal')
    }
  })
}

// ISS041-E-037528 shows two bright runs behind the clear ribbed cover.
// Encode each curved tube in the frosted interval of fixtureOptics.
const tube=new CylinderGeometry(.022,.022,.37,12,3,true)
const {position,uv}=tube.attributes
for(let i=0;i<position.count;i++){
  uv.setXY(i,.75+.092*position.getY(i)/.37,.5-.92*position.getX(i)/.044)
}
tube.userData.emitter=true
export function lamp(b:Build,text:string,serial:number){
  cover(b,[0,0,.056],.204,.49,.037,0xb9b9ad,'metal',.013)
  cover(b,[0,0,.065],.171,.465,.012,m.iron,'metal',.008)
  cover(b,[0,0,.07],.124,.415,.007,0xdedccb,'metal',.009)
  for(const s of pair){
    b.box([s*.075,0,.082],[.019,.412,.039],m.silver,'metal',.004)
    b.box([0,s*.211,.082],[.171,.048,.039],m.tungsten,'metal',.005)
    const x=s*.027
    b.piece(tube,new Matrix4().makeTranslation(x,0,.097),0xfff6d7,'lamp')
    for(const k of pair){
      b.rod([x,k*.182,.097],[x,k*.199,.097],.0235,m.nickel,'metal',12)
      b.rod([x,k*.197,.097],[x,k*.219,.097],.02,m.ceramic,'polymer',10)
      b.detail(()=>{
        b.rod([x,k*.19,.097],[x,k*.194,.097],.024,m.silver,'metal',12)
        pin(b,s*.092,k*.225,.056,.0055)
      })
    }
  }
  b.diffuser([0,0,.12],.11,.36,1.006,[1,.953,.814])
  const shell=(u:number,v:number):XYZ=>{
    const a=(u-.5)*2.92
    return [.063*Math.sin(a),(v-.5)*.434,.095+.038*Math.cos(a)]
  }
  sheet(b,12,3,shell,0xdcdcd4,'instrumentGlass',undefined,false)
  cage(b,[0,0,0],.155,.435,.148,5,.101)
  b.detail(()=>{
    for(const v of [.012,.034,.966,.988]){
      const band=Array.from({length:13},(_,j)=>shell(j/12,v))
      b.cable(band,.0015,m.nickel,'metal',12,4)
    }
    b.at([0,.086,.1339],()=>stock(b,[0,0,0],.043,serial),[0,0,-Math.PI/2])
    number(b,.159,.227,.0212,text,serial)
    b.rod([.055,.223,.08],[.055,.251,.08],.009,m.gun,'rubber',9)
    b.cable([[.055,.246,.08],[.071,.275,.079],[.12,.29,.04],[.2,.31,.02]],.0032,m.tape,'rubber',10,6)
  })
}
