import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {type Build,TAU,palette as p,type XYZ} from '../interior/mesh'
import {Fairing,Opening} from './fairing'
import {trunkCells,polar,radial,shell} from './shell'

// ISS066-E-125273 and ISS067-E-284423 show the two banks of solar
// tiles facing the hinge. The other half has slender white radiators.
// KSC-20200501-PH-SPX01_0001 shows the join to the capsule.
const waist=1.814,front=3.916,end=7.003
const white=0xe6e6e2

function casing(b:Build){
  const center=(front+end)/2,skin=new Fairing(b,144,[front,5.19,center,5.73,end],()=>waist)
  const cells=trunkCells()
  for(let i=0;i<72;i+=4){
    skin.tile(i,i+4,front,center,.011,.004,0xe5e5de,cells)
    skin.tile(i,i+4,center,end,.011,.004,0xe5e5de,cells)
  }
  for(let i=-72;i<0;i+=2){
    const plate=(u:number,v:number)=>skin.tile(i,i+2,u,v,.01,.0027,i%4?0xe3e3df:0xe1e2df)
    if(i===-46||i===-44){
      plate(front,5.19)
      plate(5.73,end)
    }else plate(front,end)
  }
  const port=new Opening(skin,skin.cut(-46,-42,5.19,5.73),-44*skin.step,center,5)
  port.rim(.137,.223,.018,white,'paint',true)
  port.rim(.115,.193,.018,white)
  port.rim(.104,.182,.007,0x797a74,'metal')
  port.rim(.097,.174,-.028,0x48494a,'rubber')
  port.rim(.087,.162,-.036,0x9d9688,'metal')
  port.close(-.036,0x887958,'metal',true)
  shell(b,[[3.663,1.817],[3.687,1.839],[3.72,1.85],[3.794,1.85],
    [3.833,1.834],[3.849,1.814]],0xb2b4b0,'metal',144)
  shell(b,[[3.849,1.814],[3.858,1.829],[3.889,1.829],[3.897,waist]],0x9e4928,'rubber',144)
  shell(b,[[3.897,waist],[front,waist]],p.silver,'metal',144)
  shell(b,[[end,waist],[7.019,1.831],[7.064,1.831],[7.077,1.806],
    [7.077,1.726],[7.061,1.699],[7.022,1.699],[6.994,1.727]],0x787d80,'metal',144)
}

// The capped umbilical crosses the joint just to one side of the hatch.
// The smaller fitting below is bedded in a recess between two radiators.
function fittings(b:Build){
  const a=-110*TAU/360
  radial(b,1.812,a,3.718,()=>{
    for(const s of [-1,1]){
      const y=s*.279
      b.box([0,y,.018],[.389,.274,.053],0x5e5f5d,'metal',.023)
      b.box([0,y,.046],[.327,.26,.049],0xaaa89f,'metal',.019)
      for(const x of [-.143,.143])for(const side of [-1,1]){
        b.disc([x,y+side*.083,.068],.018,.013,p.gray,'metal',10)
        b.disc([x,y+side*.083,.078],.011,.014,0xccb78b,'metal',6)
      }
    }
    b.box([0,0,.073],[.221,.684,.083],p.dark,'rubber',.029)
    b.box([0,.009,.136],[.267,.751,.174],white,'paint',.072)
    b.box([0,-.281,.222],[.135,.039,.011],0xc7c8c4,'metal',.004)
  })
  radial(b,waist,a,(front+end)/2,()=>{
    b.at([0,.071,0],()=>{
      shell(b,[[-.047,.066],[-.014,.066],[-.008,.059],[-.008,.049],[-.023,.045]],0xb6ae94,'metal',24)
      b.disc([0,0,-.026],.048,.013,0x2e435a,'visor',24)
    })
    for(const y of [-.041,-.113]){
      b.disc([0,y,-.035],.02,.021,0xcac1a7,'metal',12)
      b.disc([0,y,-.022],.013,.011,y<-.1?0x702817:p.dark,'rubber',10)
    }
    for(const s of [-1,1])for(const h of [-1,0,1])
      b.disc([s*.12,h*.137,.015],.008,.014,p.bolt,'metal',6)
  })
  for(const theta of [TAU/8,3*TAU/8]){
    for(const z of [4.046,6.886])radial(b,waist,theta,z,()=>{
      b.box([0,0,.012],[.282,.213,.033],0x8e9291,'metal',.014)
      b.box([0,0,.032],[.133,.145,.024],p.dark,'rubber',.009)
      b.box([0,0,.047],[.108,.129,.015],z<5?white:p.bolt,'paint',.005)
      for(const s of [-1,1])for(const side of [-1,1])
        b.disc([s*.108,side*.076,.031],.01,.012,p.silver,'metal',6)
    })
  }
}

function fin(b:Build,k:number){
  radial(b,1.808,k*TAU/4,5.47,()=>{
    // Local Y points toward the capsule. The blade broadens toward
    // the open end. Only the sunlit face of each lateral fin has cells.
    const edge=[[-1.485,.493],[-1.433,.536],[-.61,.536],[1.14,.125],[1.246,.066],[1.29,.004]]
    function point(s:number,i:number,base=false):XYZ{
      const [y,h]=edge[i],z=base?-.012:h
      return [s*(.022-.016*z),y,z]
    }
    for(const s of [-1,1]){
      const blue=k===0&&s===-1||k===2&&s===1
      // Project the cells across the whole face. Wrapping each tapered
      // quad separately stretched a complete grid onto the tip.
      const vertices=edge.flatMap((_,i)=>[point(s,i,true),point(s,i)])
      const g=new BufferGeometry(),index:number[]=[]
      for(let i=2;i<vertices.length;i+=2)index.push(i-2,i,i+1,i-2,i+1,i-1)
      g.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3))
      if(blue){
        const uv=vertices.flatMap(([,y,z])=>[(z+.012)/.548,(y+1.485)/2.775])
        g.setAttribute('uv',new Float32BufferAttribute(uv,2))
      }
      g.setIndex(s<0?index.reverse():index)
      g.computeVertexNormals()
      b.piece(g,new Matrix4(),blue?0xcfdbdb:white,blue?'hardware':'paint',blue?trunkCells(true):undefined)
    }
    for(let i=1;i<edge.length;i++){
      b.quad(point(-1,i-1),point(1,i-1),point(1,i),point(-1,i),p.silver,'metal')
    }
    b.quad(point(-1,0,true),point(1,0,true),point(1,0),point(-1,0),p.alum,'metal')
    b.box([0,-.123,.018],[.089,2.704,.068],white,'paint',.026)
  })
}

// Shallow, crowned tiles meeting in recessed joints. The spacing is
// representative. Use common stations around every circular joint so
// neither neighbouring tiles nor the retention ring can open a gap.
function heatShield(b:Build){
  const step=TAU/144,radius=1.575
  const z=(r:number)=>4.163-.245*(r/radius)**2
  const rings=[.252,.567,.881,1.227,radius]
  const pos:number[]=[],normal:number[]=[],color:number[]=[],index:number[]=[]
  function vertex(r:number,a:number,bevel:number,tint:number){
    const i=pos.length/3
    pos.push(...polar(r,a,z(r)+bevel))
    normal.push(...polar(.49*r/(radius*radius),a,1))
    color.push(tint,tint,tint)
    return i
  }
  function bridge(a:number,b:number,c:number,d:number){
    index.push(a,b,d,b,c,d)
  }
  const center=vertex(0,0,.002,1)
  for(let i=0;i<=144;i++){
    const a=i*step,inner=vertex(rings[0]-.003,a,.002,1),lip=vertex(rings[0],a,0,.39)
    if(i){
      index.push(center,inner-2,inner)
      bridge(inner-2,lip-2,lip,inner)
    }
  }
  for(let row=1;row<rings.length;row++){
    const lo=rings[row-1],hi=rings[row],span=144/(row*6)
    for(let start=0;start<144;start+=span){
      const tint=1-.033*((start/span+row)%3)
      // Curved surface, then a short return to the edge on all four sides.
      const point=(x:number,y:number,edge=false)=>{
        const gap=edge?0:.003
        const r=y===0?lo+gap:y===2?hi-gap:(lo+hi)*.5
        const a=(start+x)*step+(x===0?gap:x===span?-gap:0)/r
        return vertex(r,a,edge?0:.002,edge?.56:tint)
      }
      const first=pos.length/3,n=span+1
      for(let j=0;j<=2;j++)for(let i=0;i<n;i++){
        const k=point(i,j)
        if(i&&j)bridge(k-n-1,k-1,k,k-n)
      }
      const rim:number[]=[]
      for(let i=0;i<=span;i++)rim.push(first+i)
      rim.push(first+n+span)
      for(let i=span;i>=0;i--)rim.push(first+2*n+i)
      rim.push(first+n)
      const edge=rim.map(k=>point((k-first)%n,Math.floor((k-first)/n),true))
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length
        bridge(rim[i],rim[j],edge[j],edge[i])
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('color',new Float32BufferAttribute(color,3))
  g.setIndex(index)
  b.piece(g,new Matrix4(),0x594d43,'paint')
}

// Empty unpressurized bay. The insulation is split at the mid ring,
// with four interruptions for the longerons and attachment fittings.
function bay(b:Build){
  const liner=new Fairing(b,144,[3.997,5.492,6.963],()=>1.727,{inside:true})
  for(let k=0;k<16;k++)for(const [from,to] of [[3.997,5.492],[5.492,6.963]])
    liner.tile(k*9,(k+1)*9,from,to,-.016,.011,0xc7c8c3)
  shell(b,[[6.994,1.727],[6.963,1.727]],0x504f4d,'metal',144)
  shell(b,[[3.997,1.727],[3.926,1.727],[3.904,1.703],[3.904,1.589],[3.918,1.575]],0x767575,'metal',144)
  heatShield(b)

  for(let k=0;k<4;k++){
    const a=k*TAU/4
    radial(b,1.713,a,5.47,()=>{
      b.box([0,0,-.005],[.145,3.113,.027],0x343638,'metal')
      for(const side of [-1,1]){
        b.box([side*.062,0,-.022],[.016,3.091,.029],0x797777,'metal')
        b.rod([side*.027,-1.524,-.031],[side*.027,1.51,-.031],.012,side>0?0x989994:0x4c4f51,'rubber',8)
      }
      for(let i=-3;i<=3;i++){
        const y=i*.437
        b.box([0,y,-.042],[.141,.03,.017],0x888581,'metal')
        for(const s of [-1,1])b.disc([s*.058,y,-.052],.01,.01,p.silver,'metal',6)
      }
    })
    b.at(polar(1.649,a,3.918),()=>{
      b.box([0,0,0],[.198,.166,.061],0x696b68,'metal',.013)
      b.disc([-.021,0,.036],.066,.027,0x323435,'rubber',24)
      b.disc([-.021,0,.054],.043,.022,0xa48b63,'metal',16)
      b.disc([-.021,0,.065],.024,.01,0x3e403e,'metal',8)
      for(const s of [-1,1])b.disc([.061,s*.051,.031],.013,.012,p.silver,'metal',6)
    },[0,0,a])
  }
  for(let i=0;i<24;i++){
    const a=(i+.5)*TAU/24
    b.disc(polar(1.767,a,7.078),.016,.009,0x404142,'metal',10)
    b.disc(polar(1.767,a,7.084),.011,.008,0xc4b795,'metal',6)
  }
}

export function trunk(b:Build){
  casing(b)
  fittings(b)
  for(let k=0;k<4;k++)fin(b,k)
  bay(b)
}
