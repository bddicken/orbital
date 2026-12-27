import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {type Build,type Rect,type XYZ,palette as p,TAU} from '../interior/mesh'
import {type Fixture} from '../worksites/machine'
import {polar,radial,tile} from './shell'

// The four bays of the XL carrier have six shields around the barrel.
// See ISS073-E-0816140 for their spacing and ISS075-E-0281294 for the
// exposed blanket next to the markings on NG-25. The separate facets
// of the shoulder run up to the passive berthing ring.
const front=.51,pitch=1.41,span=1.346,lip=1.472,base=1.49
const width=base*TAU/6,steps=20,folds=7
export const aft=front+4*pitch
const alloy=0xc2c1b2,bright=0xe5e4dc

function decal(maker:boolean){
  return tile(maker?'Northrop':'Cygnus',336,124,c=>{
    c.fillStyle='#eeeee9'
    c.fillRect(0,0,336,124)
    const type=(word:string,x:number,y:number,w:number,h:number)=>{
      c.font=maker?'bold 100px Arial, sans-serif':'italic bold 100px Arial, sans-serif'
      const m=c.measureText(word)
      c.save()
      c.translate(x,y)
      c.scale(w/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft),h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
      c.fillText(word,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
      c.restore()
    }
    if(maker){
      c.fillStyle='#21508f'
      type('NORTHROP',15,14,235,42)
      type('GRUMMAN',15,70,271,42)
      c.fillRect(257,14,64,10)
      c.fillRect(311,14,10,96)
    }else{
      c.fillStyle='#a7372e'
      type('Cygnus',30,67,260,49)
      c.fillStyle='#252931'
      c.beginPath()
      c.moveTo(292,85)
      c.bezierCurveTo(302,55,267,31,282,14)
      c.bezierCurveTo(294,1,315,11,316,29)
      c.bezierCurveTo(288,8,306,49,302,66)
      c.closePath()
      c.fill()
      for(let i=0;i<7;i++){
        c.beginPath()
        c.moveTo(268+i*3,15+i*7)
        c.lineTo(278+i*2,21+i*7)
        c.lineTo(54-i*5,58)
        c.fill()
      }
    }
  })
}

// Local x is distance around the unrolled cylinder. Local y runs
// along a generator of the cylinder or cone. h is lift above the
// sheet, measured normal to it, including on the tapered shoulder.
type Patch={x:number;lo:number;hi:number;h:number}
function pressing(b:Build,a:number,start:number,half:number,white:boolean,ink?:Rect,blanketSide=0){
  const shoulder=half===0
  const run=shoulder?.31:span,rise=shoulder?lip-1.132:0
  const length=Math.hypot(run,rise),s=rise/length,c=run/length
  const w=shoulder?width/2:width,n=shoulder?steps/2:steps
  const lo=half>0?length/2:0,hi=half<0?length/2:length
  const tag=shoulder?2:white?4:0
  function surface(from:Patch,to?:Patch,mark?:Rect){
    const g=new BufferGeometry()
    const xyz:number[]=[],normals:number[]=[],uv:number[]=[],index:number[]=[]
    function point(x:number,y:number,h:number,nx=0,ny=0){
      const theta=a+x/base,cos=Math.cos(theta),sin=Math.sin(theta)
      const r=(shoulder?1.132:lip)+s*y+c*h
      xyz.push(cos*r,sin*r,start+y*c-h*s)
      nx*=base/r
      const f=(c+s*ny),inv=1/Math.hypot(nx,ny,1)
      normals.push((cos*f-sin*nx)*inv,(sin*f+cos*nx)*inv,(c*ny-s)*inv)
      if(mark)uv.push(.5-x/(2*from.x),(from.hi-y)/(from.hi-from.lo))
      else uv.push(.5+x/w,(tag+y/length)/5)
    }
    if(to){
      // Duplicate the normals on each side of a break in the press,
      // but use the very same edge coordinates for both adjoining faces.
      const delta=to.h-from.h
      for(const sign of [-1,1]){
        const top=sign===1,edge=(p:Patch)=>top?p.hi:p.lo
        const dy=edge(to)-edge(from)
        if(dy!==0){
          const offset=xyz.length/3
          for(let i=0;i<=n;i++){
            const t=sign*(1-2*i/n),k=offset+2*i
            for(const p of [from,to])point(p.x*t,edge(p),p.h,0,-delta/dy)
            if(i)index.push(k-2,k,k-1,k-1,k,k+1)
          }
        }
        const dx=from.x-to.x
        const k=xyz.length/3
        // Match the more finely divided edge of the exposed blanket.
        // Both sides of this join can simplify independently at runtime.
        const count=from.h===0&&sign===blanketSide?folds:1
        const along=(p:Patch,t:number)=>point(p.x*sign,edge(p)-sign*t*(p.hi-p.lo),p.h,sign*delta/dx)
        along(to,1)
        along(to,0)
        for(let j=0;j<=count;j++){
          along(from,1-j/count)
          if(j)index.push(k+j+1,k+j+2,k)
        }
        index.push(k,k+count+2,k+1)
      }
    }else{
      for(let i=0;i<=n;i++){
        const x=from.x*(2*i/n-1),k=2*i
        point(x,from.lo,from.h)
        point(x,from.hi,from.h)
        if(i)index.push(k-2,k,k-1,k-1,k,k+1)
      }
    }
    g.setAttribute('position',new Float32BufferAttribute(xyz,3))
    g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(index)
    b.piece(g,new Matrix4(),mark?0xffffff:white?bright:alloy,mark?'print':'shield',mark)
  }
  const raw={x:w/2,lo,hi,h:0}
  const rim={x:w/2-.009,lo:lo+(half>0?0:.009),hi:hi-(half<0?0:.009),h:base-lip}
  const edge={x:w/2-(shoulder?.045:.086),lo:lo+(shoulder?.044:.068),hi:hi-(shoulder?.044:.068),h:rim.h}
  const bevel=shoulder?.036:.056
  const pad={x:edge.x-bevel,lo:edge.lo+bevel,hi:edge.hi-bevel,h:rim.h+(shoulder?.022:.044)}
  // On the centreline two half-panels meet without a groove. Start
  // both side chamfers level with one another at that shared edge.
  surface(raw,rim)
  if(white){surface(rim);return}
  surface(rim,edge)
  surface(edge,pad)
  if(ink){
    const center=(pad.lo+pad.hi)*.5
    const patch={x:.48,lo:center-.177,hi:center+.177,h:pad.h}
    surface(pad,patch)
    surface(patch,undefined,ink)
  }else surface(pad)
}

// A foil expansion band joins each pair of rings. Keep the last and
// first courses on the same meridians as their respective shields.
function band(b:Build,z:number){
  const count=steps*6
  b.loft([0,.009,.03,.055,.064].map((y,j)=>Array.from({length:count},(_,k)=>{
    const a=k*TAU/count
    const ripple=.003*Math.sin(29*a+j)+.004*Math.cos(41*a-j)
    return polar(j===0||j===4?lip:lip-.009+ripple,a,z+y)
  })),0xd7d6cf,'film')
}

function exposed(b:Build,a:number,z:number){
  const rows:XYZ[][]=[]
  for(let j=0;j<=2*folds;j++){
    const y=j/(2*folds)
    rows.push(Array.from({length:steps+1},(_,i)=>{
      const x=i/steps
      const d=Math.min(x,1-x,y,1-y)
      const wave=Math.sin(i*2.7+j*.48)+Math.cos(i*.7+j*2.5)
      const lift=Math.min(1,d*12)*(.021+.009*wave)
      return polar(lip+lift,a+(x-.5)*TAU/6,z+y*span)
    }))
  }
  // Leave a straight edge to meet the waist of the next pressing.
  b.lining(rows,0x908c85,'film',{open:true})
  for(const s of [-1,1]){
    const theta=a+s*.341
    radial(b,1.485,theta,z+span/2,()=>{
      b.box([0,0,.021],[.132,1.245,.048],p.dark,'metal')
      b.box([0,0,.053],[.088,1.185,.03],0xb4b1a1,'film')
      for(const t of [-1,1]){
        b.box([0,t*.526,.072],[.169,.153,.067],0x898c8c,'metal')
        for(const x of [-.045,.045]){
          b.rod([x,t*.41,.095],[x,t*.603,.095],.021,0xddd8c1,'metal',10)
          b.disc([x,t*.5,.116],.013,.012,p.bolt,'metal',7)
        }
      }
    })
  }
  for(const x of [-.182,.05,.282]){
    const theta=a+x
    radial(b,1.485,theta,z+span/2,()=>{
      b.rod([0,-.626,.04],[0,.626,.04],.005,p.silver)
      for(const y of [-.621,0,.621])b.disc([0,y,.016],.016,.075,p.bolt)
    })
  }
}

function lamp(b:Fixture,a:number,z:number,color:number){
  radial(b,1.531,a,z,()=>{
    b.turn([0,0,0],[[0,-.009],[.078,-.009],[.078,.001],[.072,.004],[.028,.004],
      [.028,.012],[.024,.018],[0,.018]],p.white,28,'paint')
    b.turn([0,0,0],[[0,.014],[.021,.014],[.021,.046],[.018,.054],[.012,.06],[0,.063]],color,16,'paint')
  })
}

// Small straps at the end of the two panels beside the uncovered bay.
function straps(b:Fixture,a:number,z:number){
  for(const s of [-1,1])radial(b,1.528,a+s*.321,z,()=>{
    b.box([0,0,0],[.017,.17,.018],p.dark,'metal')
    b.box([0,-.07,.01],[.034,.063,.007],p.bolt,'metal')
    b.disc([0,-.084,.016],.006,.008,p.silver,'metal',8)
  })
}

function collar(b:Fixture){
  b.disc([0,0,.054],1.028,.132,p.gray,'metal',72)
  b.turn([0,0,0],[[1.008,.013],[1.047,.013],[1.059,.021],[1.059,.042],[1.044,.053],
    [1.04,.162],[1.116,.162],[1.132,.176],[1.132,.20]],0xc3bfb4,120)
  b.disc([0,0,.076],1.061,.014,0xa5957c,'metal',80)
  for(let i=0;i<12;i++)pressing(b,(i+.5)*TAU/12,.20,0,false)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    radial(b,1.036,a,.124,()=>{
      b.box([0,0,0],[.078,.073,.036],p.bolt,'metal')
      b.disc([0,0,.024],.018,.016,p.alum,'metal',8)
    })
  }
  for(let i=0;i<3;i++){
    const a=(i+.5)*TAU/3
    radial(b,1.484,a+.481,front+.123,()=>{
      b.box([0,0,.048],[.194,.231,.12],p.gray,'metal')
      b.box([0,0,.114],[.167,.203,.024],p.silver,'metal')
      for(const x of [-.052,0,.052]){
        b.disc([x,.018,.132],.019,.018,p.dark)
        b.disc([x,.018,.143],.012,.016,0xb89d6a,'metal',8)
      }
    })
  }
}

export function carrier(b:Fixture){
  collar(b)
  for(let k=0;k<4;k++){
    const z=front+k*pitch
    for(let i=0;i<6;i++){
      const a=(i+.5)*TAU/6
      if(k===1&&i===0){
        exposed(b,a,z)
        continue
      }
      const blanketSide=k!==1?0:i===5?1:i===1?-1:0
      const signed=k===1&&i%3===1
      const white=k<3&&i%3===2
      if(k===2&&i%3===0)straps(b,a,z+.224)
      for(const side of [-1,1]){
        pressing(b,a,z,side,white,signed?decal(side===1):undefined,blanketSide)
        if(k===3&&side===(i%3===1?-1:1))
          lamp(b,a,z+span*(side>0?.75:.25),i===3?0xc23821:0xe5be64)
        for(const end of [-1,1]){
          radial(b,base,a+side*(TAU/12-.024),z+span/2+end*(span/2-.037),()=>{
            b.disc([0,0,.0004],.019,.006,0xb2aa93,'metal',12)
            b.disc([0,0,.004],.01,.006,p.bolt,'metal',6)
          })
        }
      }
    }
    band(b,z+span)
  }
}
