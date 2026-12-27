// Inboard side of the MRM-2 hatch as seen from the cabin. The window,
// catches and the shade all lie in the frame of the pressure leaf.
import {Group,Matrix4,Quaternion,RingGeometry,Shape,ShapeGeometry,Vector2,Vector3,Vector4} from 'three'
import {poiskHatchNumber,poiskHatchZ} from '../../../src/station/layout'
import {PoiskDoor,poiskLatch,poiskPull,type PoiskPart} from '../../../src/station/poisk-door'
import {poiskGlass,poiskShade} from '../../../src/station/poisk'
import {Build,TAU,type XYZ,X,Y} from '../mesh'
import {label,tile} from '../atlas'
import {procedure} from './airlock'
import {plaque,spot} from './lettering'
import {cover,metal as m,screw} from './mechanical'
import {annulus,turned} from './rings'

const blue=0x749fc1,frame=0x83adca,green=0x626747,plated=0xbdb9ab
const both=[-1,1]
const face=.052
function radial(b:Build,n:number,pos:(i:number)=>void,offset=0){
  for(let i=0;i<n;i++)b.at([0,0,0],()=>pos(i),[0,0,TAU*(i+offset)/n])
}

// The prominent black lettering in ISS072-E-350812 is painted straight
// onto the leaf. Give the strokes actual outlines so the blue between
// them retains its finish and the type stays sharp up close.
const letters:Record<string,number[][]>={
  В:[[0,0,12,0,16,1,19,4,20,8,19,12,16,15,19,17,21,21,21,25,19,29,16,31,12,32,0,32],
     [6,5,12,5,14,6,15,9,14,12,12,13,6,13],[6,18,12,18,15,20,15,25,12,27,6,27]],
  Л:[[0,32,7,0,16,0,23,32,17,32,11.5,6,6,32]],
  М:[[0,0,8,0,13,21,18,0,26,0,26,32,20,32,20,12,15.5,32,10.5,32,6,12,6,32,0,32]],
  И:[[0,0,6,0,6,20,17,0,23,0,23,32,17,32,17,12,6,32,0,32]],
  '-':[[0,18,11,18,11,23,0,23]],
  1:[[1,6,8,0,14,0,14,32,8,32,8,7,1,12]],
  2:[[0,10,1,5,5,1,10,0,15,1,19,4,20,8,19,13,15,18,7,26,20,26,20,32,0,32,
    0,28,2,24,11,15,14,11,14,7,12,5,8,5,6,7,6,10]],
}
function stamp(b:Build,text:string,y:number){
  // The outlines provide all the detail. Sample solid ink at a single
  // texel so that, like a label, a stroke receives light without casting
  // shadows across the much larger triangles of the pressure panel.
  const [u,v,w,h]=spot()
  let x=-.078
  for(const c of text){
    if(c===' '){x+=.014;continue}
    const [form,...holes]=letters[c].map(points=>Array.from({length:points.length/2},
      (_,i)=>new Vector2(points[2*i],-points[2*i+1])))
    const shape=new Shape(form)
    for(const hole of holes)shape.holes.push(new Shape(hole))
    const geometry=new ShapeGeometry(shape)
    b.piece(geometry,new Matrix4().makeScale(.00142,.00142,1).setPosition(x,y,face+.00048),
      0x111217,'print',[u+w/2,v+h/2,0,0])
    geometry.dispose()
    x+=.00142*(4+Math.max(...form.map(v=>v.x)))
  }
}

// The raised return of the frame carries patches of hook tape and a
// padded stop. Its back extends under the gathered fabric of the wall.
export function evaRim(b:Build){
  turned(b,[0,0,0],[[.59,.002],[.565,.111],[.549,.122],[.518,.122],[.508,.116],
    [.502,.1],[.502,.028],[.522,.012],[.548,-.012]],frame,'paint',112)
  annulus(b,[0,0,.049],.511,.501,.075,0x282822,'rubber',112)
  radial(b,20,()=>b.detail(()=>{
    b.at([0,.502,.076],()=>screw(b,0,0,0,.0042),[Math.PI/2,0,0])
  }),.5)
  for(const a of [-2.83,-1.43,-.29,.51,1.7,2.57]){
    b.at([0,0,0],()=>{
      const band=[[.502,.049],[.501,.055],[.501,.097],
        [.506,.116],[.517,.1235],[.55,.1235],[.562,.112]]
      for(let i=1;i<band.length;i++){
        const [u,z]=band[i-1],[v,t]=band[i],w=.029
        b.quad([-w,u,z],[w,u,z],[w,v,t],[-w,v,t],green,'soft')
      }
    },[0,0,a])
  }
  // A folded green pad caps the return above the leaf. Leave the
  // opening clear when the nearly metre-wide plug withdraws.
  b.at([0,0,0],()=>{
    b.box([0,.524,.118],[.133,.04,.05],green,'soft',.015)
    b.box([.006,.518,.136],[.104,.031,.029],0x555936,'soft',.012)
    for(const s of both){
      b.at([s*.021,.518,.15],()=>{
        b.box([0,0,0],[.042,.028,.012],green,'soft',.006)
      },[0,s*.12,.17])
    }
  },[0,0,.034])
  b.at([0,0,0],()=>{
    cover(b,[0,.528,.135],.108,.03,.014,0xe3e0d2,'soft')
    b.decal([0,.528,.1354],.106,.021,label('ВЫХОД  /  EVA','#e2dfcb','#4a3025',221,41))
    for(const s of both)screw(b,s*.047,.528,.1354,.003)
  },[0,0,-.273])
  b.at([0,0,0],()=>{
    plaque(b,[0,.527,.1225],.085,.016,'ОТКР ↔ ЗАКР',0x9fbfcd)
  },[0,0,.685])
  b.at([0,0,0],()=>{
    const r=poiskLatch.seat
    cover(b,[0,r,.134],.083,.048,.017,0xdd862e,'anodized')
    b.disc([0,r,.144],.022,.022,plated,'machined',24)
    b.disc([0,r,.158],.013,.015,m.nickel,'metal',20)
    b.disc([0,r,.162],.018,.006,m.gun,'metal',24)
    for(const s of both){
      screw(b,s*.032,r,.134,.0045)
      // The two folded ends of the white fabric retainer.
      b.box([s*.027,r+.018,.14],[.018,.032,.012],0xe4ded0,'soft',.005)
    }
  },[0,0,poiskLatch.phase])
  // Short strip of amber tape curved along the lip, including the
  // lifted corners and the doubled-back tab at the top.
  const tape=(i:number,r:number):XYZ=>{
    const a=.432+i*.028
    return [r*Math.sin(a),r*Math.cos(a),.1231+.0004*Math.sin(i*2)+(i===0?.004:0)]
  }
  for(let i=0;i<13;i++)b.quad(tape(i,.532),tape(i+1,.532),tape(i+1,.546),tape(i,.546),
    i<2?0xe09a4f:0xc5722a,'soft')
}

// The clear bore extends from the outer glass to the inner shoulder.
// The larger retaining ring steps out of the light path. The two bolt
// circles, the split at nine o'clock and the felt pads are visible even
// through a telephoto view in ISS072-E-350829.
function porthole(b:Build){
  const {radius:r,seat,front,depth}=poiskGlass
  const back=seat-front,end=back+depth
  b.disc([0,0,back],r+.0005,.006,0xabc5d7,'window',96)
  turned(b,[0,0,0],[[.149,back],[.149,.062],[r+.003,.062],[r,end],[r,back]],0x414042,'anodized',96)
  for(const z of [back+.013,back+.069,end-.059,end-.025]){
    annulus(b,[0,0,z],r+.008,r-.0001,.007,m.seal,'rubber',96)
  }
  annulus(b,[0,0,end+.005],.133,r,.006,0x232320,'rubber',96)
  turned(b,[0,0,0],[[.193,.043],[.193,.062],[.189,.067],[.156,.067],[.149,.073],
    [.149,.099],[.145,.103],[.138,.103],[.138,.062],[.124,.062],[.124,.043]],plated,'machined',96)
  turned(b,[0,0,0],[[.139,.061],[.139,.108],[.136,.111],[.123,.111],[.12,.108],
    [r+.001,.064],[r+.001,end],[.124,end]],m.silver,'machined',96)
  b.hoop([0,0,.11],.121,.002,0x665447,'rubber',96)
  radial(b,12,i=>{
    const x=.18
    b.disc([x,0,.0669],.0108,.002,m.tungsten,'metal',12)
    b.disc([x,0,.071],.0091,.0083,i%4?m.aluminum:plated,'machined',6)
    b.detail(()=>{
      b.disc([x,0,.0753],.0057,.0007,m.nickel,'metal',12)
      b.disc([.166,.035,.067],.0038,.001,m.iron,'metal',10)
    })
  })
  radial(b,16,i=>{
    b.disc([.142,0,.103],.0059,.002,m.tungsten,'metal',12)
    b.disc([.142,0,.106],.0049,.005,m.gun,'metal',6)
    if([0,2,3,4,5,6,8,11,12,13].includes(i)){
      b.at([0,0,0],()=>b.box([.128,0,.112],[.021,.03,.0027],i%2?0xe5e3db:0xd5d2cb,'soft'),[0,0,.156])
    }
  })
  b.detail(()=>{
    b.box([-.171,0,.067],[.043,.0012,.0006],m.iron,'rubber')
    for(const a of [-.22,.31,.74,1.11,1.42,1.8,2.24,2.69]){
      b.at([0,0,0],()=>b.box([0,.22,face+.00072],[.048,.013,.0016],0xd0d1c9,'soft'),[0,0,a])
    }
  })
}

function grip(b:Build,s:number){
  const x=s*poiskPull.x
  for(const k of both){
    const y=k*.085
    b.disc([x+s*.036,y,.061],.026,.021,blue,'paint',20)
    b.disc([x+s*.036,y,.074],.019,.007,plated,'machined',20)
    cover(b,[x+s*.036,y,.132],.037,.011,.056,0x918b73,'anodized',.002)
    b.box([x+s*.015,y,.127],[.052,.012,.018],plated,'anodized',.004)
    b.disc([x+s*.036,y,.133],.0045,.006,m.tungsten,'metal',6)
    b.rod([x,y-k*.007,.125],[x,y+k*.006,.125],.016,0xaaa184,'anodized',16)
    b.detail(()=>{
      for(const u of both)screw(b,x+s*.037,y+u*.012,.077,.0039)
    })
  }
  // Axial flutes catch alternating lines of chrome on the handhold.
  b.at([x,0,.125],()=>{
    const rib=(z:number,r:number)=>Array.from({length:48},(_,i):XYZ=>{
      const a=i*TAU/48,q=r+(i%3===1?.0014:0)
      return [q*Math.cos(a),q*Math.sin(a),z]
    })
    b.loft([rib(-.081,.014),rib(-.078,.017),rib(.078,.017),rib(.081,.014)],0xd9dad9,'metal')
  },[Math.PI/2,0,0])
  b.detail(()=>screw(b,x,0,.143,.0027))
}

function marker(b:Build,x:number,y:number,z:number,tint:number,a:number){
  b.at([x,y,z],()=>{
    b.box([0,0,.0006],[.032,.021,.0014],0xadbdc3,'soft')
    b.box([.01,0,.0013],[.013,.021,.0011],tint,'soft')
  },[0,0,a])
}

function lever(b:Build,number:number){
  const {radius,pivotX:px,pivotY:py,angle}=poiskShade
  // Fixed triangular bracket and pivot pin. The arm leaves a gap behind
  // the disc for the felt on the rim, including midway through the swing.
  const plate=([x,y]:[number,number],z:number):XYZ=>[x,y,z]
  const outline:[number,number][]=[[-.162,-.191],[-.098,-.184],[-.078,-.155],[-.15,-.093],[-.165,-.104]]
  const bracket=new ShapeGeometry(new Shape(outline.map(([x,y])=>new Vector2(x,y))))
  b.piece(bracket,new Matrix4().makeTranslation(0,0,.081),blue,'paint')
  bracket.dispose()
  for(let i=0;i<outline.length;i++){
    const a=outline[i],c=outline[(i+1)%outline.length]
    b.quad(plate(a,face),plate(c,face),plate(c,.081),plate(a,.081),blue)
  }
  for(const [x,y] of [[-.149,-.116],[-.103,-.16]]){
    b.disc([x,y,.084],.009,.007,m.nickel,'machined',6)
  }
  b.disc([px,py,.102],.018,.045,blue,'paint',24)
  b.disc([px,py,.125],.015,.006,plated,'metal',20)
  b.disc([px,py,.144],.007,.046,m.nickel,'machined',16)
  b.disc([px,py,.166],.009,.006,m.tungsten,'metal',6)

  b.part({name:'Poisk shade '+number,shade:number-1,pivot:[px,py,.148],axis:[0,0,1],angle,
    labels:['Close shade '+number,'Open shade '+number],shift:[0,0,0],seconds:.86},d=>{
    d.at([px,py,0],()=>{
      d.at([-px,-py,0],()=>{
        d.disc([0,0,.1235],radius,.006,blue,'paint',72)
        d.disc([0,0,.1265],radius*.5,.003,blue,'paint',48)
        d.disc([0,0,.131],.035,.007,blue,'paint',36)
        d.disc([0,0,.138],.026,.0095,blue,'paint',32)
        d.disc([0,0,.146],.008,.013,m.nickel,'machined',16)
        d.disc([0,0,.155],.009,.007,m.tungsten,'metal',6)
        d.disc([0,0,.159],.005,.003,m.silver,'metal',10)
        marker(d,-.091,.017,.127,0x338860,1.6)
      })
      const span=Math.hypot(px,py)
      d.at([0,0,0],()=>{
        d.disc([0,0,.146],.012,.032,plated,'metal',16)
        for(const k of both){
          cover(d,[.015,0,.15+k*.012],.052,.025,.005,m.aluminum,'metal',.005)
        }
        d.rod([.031,-.014,.148],[.031,.014,.148],.006,m.tungsten,'metal',12)
        d.rod([.027,0,.148],[.063,0,.148],.0085,m.nickel,'machined',10)
        d.rod([.062,0,.148],[span,0,.148],.0058,blue,'paint',12)
        for(const x of [.067,.082,span-.019])d.rod([x,0,.148],[x+.004,0,.148],.0059,m.tungsten,'metal',10)
        cover(d,[span-.008,0,.151],.024,.011,.006,blue,'paint',.002)
      },[0,0,Math.atan2(-py,-px)])
    },[0,0,-angle])
  })
}

// The key stays in its socket on the rim. It turns clear of the plug
// before either the window or its insulated outer cap starts moving.
export function releaseKey(side:number){
  const b=new Build(true)
  const {seat,phase,height:h,radius:r,arm}=poiskLatch
  b.face([side*poiskGlass.seat,0,poiskHatchZ],X.clone().multiplyScalar(-side),Y,()=>{
    b.at([0,0,0],()=>b.at([0,seat,.15],()=>{
      b.disc([0,0,.022],.021,.018,m.nickel,'metal',24)
      b.disc([0,0,.034],.014,.006,plated,'metal',20)
      b.disc([0,0,.039],.009,.006,m.iron,'metal',6)
      b.rod([0,-.009,.022],[0,-arm,.002],.011,m.silver,'metal',16)
      b.rod([0,-.027,.02],[0,-.044,.018],.014,plated,'metal',20)
      b.disc([0,-arm,.001],.016,.017,m.nickel,'metal',20)
      b.disc([0,-arm,h-.15],r,.15,0x727778,'grip',24)
      for(const z of [-.076,.076]){
        b.disc([0,-arm,h-.15+z],.0187,.007,m.nickel,'metal',24)
        b.disc([0,-arm,h-.15+z],.019,.0022,m.iron,'metal',24)
      }
      b.disc([0,-arm,h-.066],.011,.011,m.gun,'metal',6)
      // Bright index aligns with the stencilled directions on the rim.
      b.box([0,-.027,.033],[.005,.022,.002],0xdf8729,'metal')
    }),[0,0,phase])
  })
  return b
}

export function poiskMotion(side:number,part:PoiskPart){
  const door=new PoiskDoor(side),node=new Group()
  door.mount(node,part)
  // Sample the leaf when it clears the jamb and catches both lamps.
  // Fully parked, the two alternative exits share the same stowage bay.
  door.set(1,.59)
  const q=node.getWorldQuaternion(new Quaternion())
  const {x,y,z,w}=new Vector4().setAxisAngleFromQuaternion(q)
  const pivot:XYZ=[0,0,0],axis:XYZ=[x,y,z],shift=node.getWorldPosition(new Vector3()).toArray()
  return {name:'Poisk '+part,pivot,axis,angle:w,shift}
}

// Both hatches have the same module name but different exit numbers.
// The small adhesive tab on the silver ring repeats the exit number.
export function poiskLeaf(side:number){
  const b=new Build(true)
  b.face([side*poiskGlass.seat,0,poiskHatchZ],X.clone().multiplyScalar(-side),Y,()=>panel(b,side))
  return b
}

function panel(b:Build,side:number){
  const number=poiskHatchNumber(side)
  const sections=[[.489,-.038],[.496,-.029],[.496,.031],[.496,.04],[.492,.046],[.475,.05],[.454,face]]
  b.loft(sections.map(([r,z])=>Array.from({length:120},(_,i):XYZ=>[r*Math.cos(i*TAU/120),r*Math.sin(i*TAU/120),z])),
    blue,'paint')
  // Keep the flat part on one chart. The fine radial steps also give
  // the vertex-lit fallback samples under the shade and the handles.
  const panel=new RingGeometry(.18,.454,120,10)
  b.piece(panel,new Matrix4().makeTranslation(0,0,face),blue,'paint')
  panel.dispose()
  porthole(b)
  stamp(b,'ВЛ -'+number,.382)
  stamp(b,'МИМ-2',.327)
  marker(b,-.018,.259,face,0xb0323e,.76)
  for(const s of both)grip(b,s)
  // Keep the short procedure cards on the less used port-side hatch.
  if(number===1){
    for(const s of both)procedure(b,[s*.343,-.144,face+.0005],-.033*s,s<0)
  }
  b.detail(()=>{
    b.at([-.131,.106,.096],()=>{
      b.box([0,0,-.001],[.056,.036,.002],0xece3b1,'soft')
      b.decal([0,-.005,.0005],.052,.015,tile('Poisk pane '+number,91,26,g=>{
        g.fillStyle='#eee5b1';g.fillRect(0,0,91,26)
        g.font='italic bold 19px Helvetica, sans-serif';g.fillStyle='#42312e'
        g.fillText('ВЛ-'+number,6,19,63)
        g.fillRect(38,21,42,2);g.fillRect(55,24,35,1.5)
      }))
    },[-.56,-.57,-.14])
  })
  lever(b,number)
}
