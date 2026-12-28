import {Build,TAU,outline,type XYZ} from '../mesh'
import {label} from '../atlas'
import {cover,metal as m} from './mechanical'
import {dot,rivet} from './fasteners'
import {annulus} from './rings'
import {port} from './ports'
import {legend} from './markings'
import {strap} from './eva-tools'

const signs=[-1,1],quarter=TAU/4,tilt=TAU/16,web=0xdddcd2
const point=(a:number,r:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

// Looking aft from the hatch. The shear panels stayed in place after
// the eight pressurization tanks and their plumbing came out in 2017.
export function aftBulkhead(b:Build,radius:number){
  b.disc([0,0,-.001],radius+.004,.038,0xc6c7c3,'anodized',96)
  annulus(b,[0,0,.026],radius+.003,radius-.023,.017,0xc09037,'anodized',96)
  for(let i=0;i<8;i++)b.at([0,0,0],()=>{
    const half=.332
    b.box([0,.81,.167],[2*half,.016,.314],m.aluminum,'anodized')
    b.box([0,.802,.319],[2*half,.034,.017],m.silver,'metal')
    for(const side of signs){
      b.box([side*(half-.01),.783,.168],[.022,.064,.311],steel,'anodized')
      b.box([side*(half-.042),.794,.305],[.064,.025,.04],m.silver,'metal')
    }
    if(i%2===0)for(const s of signs){
      // Dark annular impressions are visible through the net in the
      // crew-access configuration (ISS067-E-123266).
      b.at([s*.117,.579,.0188],()=>{
        // These are flat traces on the plate. A tiny rolled lip gets
        // simplified into the plate on the coarser distance meshes.
        b.strip(outline(.087,.087,0,1,32),outline(.056,.056,0,1,32),0x343537,'rubber')
        for(let j=0;j<4;j++)rivet(b,.098*Math.cos(j*quarter),.098*Math.sin(j*quarter),0,.0054)
      })
    }
    b.fitting('Shear panel',[0,0,0],.67,.36,()=>b.detail(()=>{
      for(const s of signs){
        for(let j=0;j<7;j++)b.rod([s*.317,.752,.045+.04*j],[s*.317,.747,.045+.04*j],.0056,m.nickel,'metal',8)
        for(const y of [.745,.77])rivet(b,s*.321,y,.323,.0064)
      }
      for(const x of [-.24,-.16,0,.16,.24])rivet(b,x,.801,.327,.0046)
    }))
  },[0,0,tilt+i*TAU/8-quarter])
  for(const [i,name] of ['OVHD','PORT','DECK','STBD'].entries()){
    b.at([0,0,0],()=>b.decal([0,.344,.0187],.173,.055,label(name,'#314355','#fffff7',140,44)),[0,0,-i*quarter])
  }
  for(const [x,y,tag] of [[-.159,-.448,'CW 4'],[-.445,.118,'DW 2']] as const){
    b.decal([x,y,.0187],.097,.037,label(tag,'#eca920','#282134',100,38))
  }
}

const steel=0x999a95

export function instrumentLeads(b:Build){
  // Wired impact detection still serves the stowage module. The three
  // deployment-dynamics recorders no longer occupy the centre of the end.
  b.fitting('Impact monitor',[.258,-.24,.018],.21,.12,()=>{
    cover(b,[0,0,.034],.183,.098,.035,0xc9c8bd,'anodized',.006)
    for(const s of signs)b.box([s*.096,0,.005],[.021,.077,.011],steel,'metal')
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.038
      port(b,[x,.009,.034],.01,'plug',j%2?1:-1)
      b.detail(()=>legend(b,[x,.035,.0347],.022,.008,'J'+(j+1),'foil'))
    }
    b.detail(()=>{
      legend(b,[0,-.028,.0347],.126,.015,'IMPACT  DETECTOR','foil')
      for(const s of signs)for(const t of signs)rivet(b,s*.096,t*.027,.011,.004)
    })
  })
  b.fitting('Bulkhead wiring',[0,0,.018],1.38,1.38,()=>{
    const targets:XYZ[][]=[
      [[.114,-.194,.024],[.039,-.168,.011],[-.017,-.096,.007],[-.052,.153,.006],[-.149,.224,.006],[-.287,.243,.006],[-.36,.306,.01]],
      [[.213,-.115,.021],[.18,-.038,.006],[.118,.059,.007],[.125,.204,.007],[.226,.289,.007],[.293,.371,.012]],
      [[.39,-.232,.036],[.438,-.169,.007],[.447,-.057,.007],[.453,.061,.007],[.499,.134,.008],[.536,.195,.019]],
      [[.34,-.317,.028],[.26,-.372,.006],[.173,-.381,.008],[.046,-.397,.007],[-.02,-.47,.007],[-.134,-.528,.018]],
    ]
    for(const [j,path] of targets.entries()){
      const x=.258+(j-1.5)*.038,[u,v]=path[path.length-1]
      b.cable([[x,-.231,.076],[x,-.218,.101],...path],.0039,j%2?0x80362a:m.gun,'rubber',29,6)
      b.disc([u,v,.006],.023,.014,m.nickel,'metal',14)
      b.disc([u,v,.016],.013,.011,m.gun,'rubber',12)
      b.detail(()=>{
        for(let i=1;i<path.length-1;i++){
          const [x,y,z]=path[i],start=path[i-1],end=path[i+1]
          b.at([x,y,0],()=>{
            const rows=[[-.024,.0006],[-.012,.0008],[-.005,z+.0038],[0,z+.0043],[.005,z+.0038],[.012,.001],[.024,.0006]]
            for(let k=1;k<rows.length;k++){
              const [a,h]=rows[k-1],[c,d]=rows[k]
              b.quad([-.009,a,h],[.009,a,h],[.009,c,d],[-.009,c,d],0xd39932,'polymer')
            }
          },[0,0,Math.atan2(end[1]-start[1],end[0]-start[0])])
        }
        dot(b,u,v,.0219,.006,m.silver,10)
      })
    }
  })
}

// The mesh and its binding share a slight crown under tension. The
// solid webbing sits on the aisle side, one layer above the other.
export function restraintNet(b:Build){
  const radius=.687,threads=0x17191b,n=80
  const height=(r:number)=>.337+.017*(1-(r/radius)**2)
  const ring=(r:number,z:number)=>Array.from({length:n},(_,i)=>point(TAU*i/n,r,z))
  const rows=Array.from({length:9},(_,j)=>{
    const r=radius*(1-j/8.5)
    return ring(r,height(r))
  })
  b.loft(rows,threads,'netting',rows.flatMap(row=>row.flatMap(([x,y])=>[.5+x/1.5,.5+y/1.5])),threads)
  b.lining([ring(.704,.337),ring(.701,.339),ring(.67,.341),ring(.667,.34),ring(.666,.336)],web,'soft',{cuts:[0,n/2],vertexLit:true,stitched:true})
  b.hoop([0,0,.337],.702,.0039,0xc6c5b8,'soft',n)
  for(const i of [0,1]){
    const a=tilt+i*quarter
    b.at([0,0,0],()=>{
      for(const k of [-1,0,1]){
        const y=.081*k,len=Math.sqrt(radius**2-y*y)
        const path=Array.from({length:17},(_,j):XYZ=>{
          const x=len*(j/8-1)
          return [x,y,j===0||j===16?.338:height(Math.hypot(x,y))+.0043+.003*i]
        })
        strap(b,path,.026,web)
      }
    },[0,0,a])
  }
  // Tie the binding back to each of the eight shear panels.
  for(let i=0;i<8;i++)b.at([0,0,0],()=>{
    for(const sign of signs){
      const x=sign*.235
      const path=Array.from({length:11},(_,j):XYZ=>{
        const u=j/10,xx=x*(1-u)
        const y=.626+.077*u
        return [xx,y,j===0?.338:height(Math.hypot(xx,y))+.006]
      })
      strap(b,path,.023,web)
    }
    b.at([0,.684,.345],()=>{
      strap(b,[[0,-.016,-.008],[0,.033,.001],[0,.066,.005],[0,.117,-.019]],.036,0xd5d3c4)
      b.disc([0,.117,-.014],.013,.013,m.aluminum,'metal',12)
      b.fitting('Net adjuster',[0,.066,.006],.057,.052,()=>{
        for(const sign of signs){
          b.box([.022*sign,0,0],[.006,.043,.01],m.gun,'anodized',.002)
          b.box([0,.019*sign,0],[.042,.006,.01],m.gun,'anodized')
        }
        b.rod([-.021,0,.002],[.021,0,.002],.0044,m.silver,'metal',10)
        b.detail(()=>rivet(b,0,.051,-.008,.0055))
      })
    })
  },[0,0,tilt+i*TAU/8-quarter])
}
