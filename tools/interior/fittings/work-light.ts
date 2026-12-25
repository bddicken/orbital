import {CubicBezierCurve3,Vector3} from 'three'
import {feed} from '../../../src/station/lab-feed'
import {Build,X,Y,Z,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'
import {turned} from './rings'

const blue=0x1b6094,dark=0x19456a,graphite=0x282b2c
const sides=[-1,1]
const tint:XYZ=[1,.878,.699]

type LightMount={
  anchor:XYZ
  head:XYZ
  target:XYZ
  roll?:number
  bow?:XYZ
  power?:number
  white?:XYZ
}

// Portable battery fixture on a socket chain. Based on JSC-35301
// figure 9-2. The lens is fitted at runtime, with its own power control.
export function workLight(b:Build,mount:LightMount){
  const {anchor,head,target,roll=0,bow=[0,0,0],power=1,white=tint}=mount
  const center=new Vector3(...head)
  const z=new Vector3(...target).sub(center).normalize()
  const x=new Vector3().crossVectors(Math.abs(z.y)>.985?Z:Y,z).normalize().applyAxisAngle(z,roll)
  const y=z.clone().cross(x)
  const root=new Vector3(...anchor)
  const side=root.clone().sub(center).dot(x)>0?1:-1
  // The metal swivel is screwed to the narrow side of the light.
  const swivel=center.clone().addScaledVector(x,.113*side).addScaledVector(z,-.019)
  shoe(b,anchor)
  const start=root.clone().addScaledVector(Z,.048)
  const span=start.distanceTo(swivel)
  const p1=start.clone().addScaledVector(Z,span*.45).add(new Vector3(...bow))
  const p2=swivel.clone().addScaledVector(x,side*span*.36)
  chain(b,new CubicBezierCurve3(start,p1,p2,swivel))
  b.face(head,z,y,()=>{
    housing(b)
    b.at([side*.085,0,-.019],()=>{
      turned(b,[0,0,0],[[.012,0],[.012,.004],[.009,.005],[.009,.009],
        [.012,.009],[.012,.013],[.006,.015],[.006,.022],[0,.022],[0,0]],m.tungsten,'metal',14)
      b.disc([0,0,.008],.0093,.0027,m.straw,'metal',16)
      b.sphere([0,0,.027],[.011,.011,.011],dark,'polymer')
    },[0,side*Math.PI/2,0])
    b.work.push({at:b.point([0,0,0]).toArray(),normal:Z.clone().transformDirection(b.matrix).toArray(),
      up:Y.clone().transformDirection(b.matrix).toArray(),channel:feed.work,width:.145,height:.085,work:{power,white}})
  })
}

function shoe(b:Build,at:XYZ){
  b.at(at,()=>{
    cover(b,[0,0,.003],.045,.074,.0042,m.seal,'rubber',.006)
    cover(b,[0,0,.011],.042,.071,.009,m.nickel,'metal',.005)
    for(const s of sides){
      b.disc([0,s*.026,.011],.0065,.001,m.tungsten,'metal',12)
      screw(b,0,s*.026,.012,.0046)
    }
    b.disc([0,0,.016],.0165,.01,m.iron,'metal',16)
    b.disc([0,0,.024],.0145,.009,m.black,'polymer',14)
    b.disc([0,0,.032],.012,.009,0xca6521,'polymer',14)
    b.disc([0,0,.0375],.0108,.003,m.tungsten,'metal',8)
    b.sphere([0,0,.048],[.0108,.0108,.0108],blue,'polymer')
    b.detail(()=>{
      for(let i=0;i<16;i++)b.at([0,0,.024],()=>{
        b.box([.0145,0,0],[.0016,.0016,.0063],0x353535,'polymer')
      },[0,0,Math.PI*i/8])
    })
  })
}

function chain(b:Build,curve:CubicBezierCurve3){
  const count=Math.max(4,Math.round(curve.getLength()/.0221))
  const points=curve.getSpacedPoints(count)
  for(let i=0;i<count;i++){
    const start=points[i]
    const d=points[i+1].clone().sub(start)
    const h=d.length()
    d.normalize()
    b.face(start.toArray(),d,Math.abs(d.y)>.94?X:Y,()=>{
      // Flared socket, pinched waist and the rounded male end of each
      // link. Leave a narrow overlap so there is no gap on a bend.
      turned(b,[0,0,0],[[.0093,-.0069],[.0119,-.0067],[.0124,-.0058],
        [.0126,-.0023],[.0122,.0025],[.0106,.0066],[.0083,.0092],
        [.0076,h-.0091],[.0098,h-.0061],[.0108,h-.0031],[.0107,h+.0021],
        [.0082,h+.0073],[0,h+.0073],[0,-.0041],[.0089,-.0041]],
        i%4===0?0x1f6599:blue,'polymer',12)
      b.detail(()=>{
        turned(b,[0,0,0],[[.0123,-.0046],[.0129,-.0044],[.0129,-.0034],[.0123,-.0032]],dark,'polymer',16)
      })
    })
  }
}

function housing(b:Build){
  const width=.17,height=.11
  cover(b,[0,0,-.012],width,height,.024,graphite,'polymer',.009)
  cover(b,[0,0,-.0105],width-.004,height-.004,.0025,m.iron,'rubber',.008)
  cover(b,[0,0,-.004],width,height,.006,m.black,'polymer',.009)
  cover(b,[0,0,-.0038],.151,.091,.0015,0x585956,'metal',.004)
  for(const s of sides){
    for(const t of sides)screw(b,s*.078,t*.047,-.0041,.0028,true)
    for(let i=-6;i<=6;i++){
      b.box([i*.009,s*.0548,-.0235],[.0033,.0028,.018],0x444646,'metal')
    }
    b.box([.071*s,0,-.036],[.012,.066,.006],m.black,'rubber',.002)
  }
  b.at([0,0,-.036],()=>{
    cover(b,[0,0,.002],.148,.092,.0032,0x353839,'metal',.006)
    for(const s of sides){
      for(const v of sides)screw(b,.067*s,.04*v,.002,.0024,true)
      cover(b,[-.012,.028*s,.007],.091,.005,.006,m.black,'rubber',.002)
    }
    // Battery pack with two slide rails, retainer and a strain tab.
    cover(b,[-.013,0,.007],.098,.054,.006,0x1c1c1b,'polymer',.006)
    cover(b,[-.013,0,.011],.093,.05,.0045,0x454545,'metal',.004)
    cover(b,[-.014,0,.031],.088,.047,.021,0x202121,'polymer',.005)
    cover(b,[-.014,0,.032],.074,.036,.0013,0x333635,'rubber',.002)
    legend(b,[-.022,.005,.0322],.052,.008,'Li-ion   7.2 V','dark')
    stock(b,[-.021,-.0065,.0322],.049,7)
    b.box([.032,0,.015],[.009,.026,.009],m.iron,'polymer',.002)
    for(let i=-2;i<=2;i++)b.box([.032,.004*i,.0195],[.006,.0012,.0012],0x939697,'polymer')
    b.disc([.056,.013,.004],.011,.005,m.black,'rubber',18)
    b.disc([.056,.013,.0067],.0096,.0015,0xa86c26,'polymer',16)
    legend(b,[.056,-.005,.0023],.026,.008,'PWR','dark')
    cover(b,[.056,-.025,.003],.018,.009,.002,0x141416,'rubber',.0014)
    cover(b,[.056,-.025,.0037],.013,.004,.001,m.tungsten,'metal',.001)
    b.detail(()=>{
      for(let k=0;k<4;k++)b.disc([.045+.0075*k,.034,.0027],.002,.0017,0x869681,'polymer',8)
      for(let i=-3;i<=3;i++){
        const u=.036+i*.0067
        b.box([u,-.038,.0025],[.003,.006,.0011],m.black,'rubber')
      }
    })
  },[0,Math.PI,0])
}
