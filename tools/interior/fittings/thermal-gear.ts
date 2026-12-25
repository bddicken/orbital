import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {metal as m} from './mechanical'
import {stock} from './markings'

const sides=[-1,1]
const power=(v:number,exponent:number)=>Math.sign(v)*Math.abs(v)**exponent

// Collapsed work gloves suspended by the cuff. The finger shells are
// flattened and unequally curled with the thumb folded over the palm.
export function coldGlove(b:Build,at:XYZ,side:number,shade:Paint,angle:number,seed:number){
  const r=new Random(53789+seed)
  b.at(at,()=>{
    const hand=(x:number,y:number,w:number,h:number,depth:number,twist:number)=>{
      const rows:XYZ[][]=[]
      const corner=r.range(.001,.0038)
      for(let k=0;k<=12;k++){
        const t=[0,.009,.033,.071,.131,.2,.33,.45,.585,.71,.827,.91,1][k]
        const scale=[.019,.39,.772,.942,.998,.992,.94,.985,.951,1,.976,1,1][k]
        const bow=Math.sin(t*Math.PI)
        const u=1-t
        const axis=x+twist*u*u+w*.13*Math.cos(t*3.1)
        const height=y+t*h
        const center=.0033*bow+.0072*u*u*side
        rows.push(Array.from({length:10},(_,j):XYZ=>{
          const a=TAU*j/10
          const fold=(.00077*Math.cos(k*2.9+.49*j)+corner*.258*Math.sin(5*t+.42*j))*scale
          return [axis+(w*scale+fold)*Math.cos(a),height+.0013*bow*Math.cos(a),
            center-(depth*scale+fold)*Math.sin(a)]
        }))
      }
      b.loft(rows,shade,'soft')
      const stitch=rows.map(r=>r[9])
      b.detail(()=>b.cable(stitch,.00091,shade,'soft',9,4))
    }
    const heights=[.071,.079,.074,.057]
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.0215*side,h=heights[j]
      hand(x,-h-.103,.0115-j*.00048,h+.027,.0094-j*.0003,(j-1.42)*.0034*side+r.range(-.003,.003))
    }
    const palm:XYZ[][]=[]
    const bands=[
      [-.112,.032,.007],[-.107,.043,.011],[-.096,.046,.013],[-.07,.048,.014],
      [-.054,.049,.017],[-.036,.046,.014],[-.018,.044,.011],[-.011,.043,.009],
      [-.006,.044,.012],[-.002,.043,.01],[.002,.041,.011],[.009,.042,.013],
      [.014,.043,.012],[.026,.046,.013],[.046,.052,.012],[.059,.054,.011],
      [.066,.055,.012],[.068,.055,.009],[.066,.053,.007],[.052,.052,.004],
    ]
    for(const [i,[y,w,d]] of bands.entries())palm.push(Array.from({length:24},(_,j):XYZ=>{
      const a=TAU*j/24,warp=Math.sin(7*a+.472*i)
      const crease=.0013*Math.sin(6*a+.37*i)+.0015*Math.sin(1.6*i+.82*j)
      return [w*power(Math.cos(a),.695)+.00199*warp-.0021*side*Math.cos(i*.38),
        y+warp*.0012+.0032*Math.cos(a-.04*i),-d*power(Math.sin(a),.727)+crease-.0045*y/.14]
    }))
    b.loft(palm,(i)=>i>17?0x3f3c37:shade,'soft')
    b.at([-.036*side,-.049,.003],()=>hand(0,-.075,.016,.091,.013,-side*.0058),[.243,0,-.477*side])
    for(const k of [2,8,11,16]){
      const points=palm[k]
      b.detail(()=>b.cable([...points,points[0]],.00108,shade,'soft',24,5))
    }
    b.box([0,.047,.011],[.023,.019,.004],m.deck,'soft')
    stock(b,[0,.047,.0135],.022,seed)
  },[0,0,angle])
}

// The quilt bridges the top of the freezer bay and is pinned back
// along its upper edge. The lower edge is free to scallop and wrinkle.
export function quilt(b:Build,at:XYZ,w:number,h:number,seed:number){
  const hue=seed%2?0xcfc9bb:0xd2d0c4
  const panels=3,rows:XYZ[][]=[]
  b.at(at,()=>{
    for(let k=0;k<=16;k++){
      const t=k/16,y=(t-.5)*h
      const edge=k<2||k>14,depth=edge?.011:.019
      const scale=k===0||k===16?.975:1
      const loop:XYZ[]=[]
      const point=(u:number,front:boolean):XYZ=>{
        const x=w*.5*(u*2-1)*scale
        const fold=Math.sin(43*u+2.6*t+seed)+.551*Math.cos(96*u-7*t)
        const wide=Math.sin(2*panels*Math.PI*u+.251*t)
        const pin=Math.pow(.5+.5*Math.cos(panels*TAU*u-.049*Math.sin(t*5)),9)
        const corner=.009*wide*(1-t)+.0064*fold*(.84-t)
        return [x+.0042*Math.sin(9*t+seed)*Math.abs(2*u-1)**4,
          y+corner+(front?.001:0),front?depth+.0068*fold+.004*wide-.012*pin:-depth]
      }
      for(let i=0;i<=60;i++)loop.push(point(i/60,true))
      for(let i=60;i>=0;i-=4)loop.push(point(i/60,false))
      rows.push(loop)
    }
    b.loft(rows,hue)
    for(const row of [rows[0],rows.at(-1)!]){
      for(let i=0;i<15;i++){
        const a=row[76-i],d=row[76-i-1]
        const at=(n:number):XYZ=>[a[0]+n*(d[0]-a[0]),a[1]+n*(d[1]-a[1]),a[2]+n*(d[2]-a[2])]
        for(let j=0;j<4;j++)b.quad(row[i*4+j],row[i*4+j+1],at((j+1)/4),at(j/4),hue,'soft')
      }
      b.cable(row.slice(0,61),.0039,0xbebcb0,'soft',60,6)
    }
    b.detail(()=>{
      for(let i=0;i<=panels;i++)b.cable(rows.map(row=>row[i*20]),.0024,m.bone,'soft',18,5)
      for(const s of sides){
        const x=s*(w*.5-.021)
        b.box([x,.012,.019],[.021,.79*h,.007],m.bone,'soft')
        for(const k of sides)b.disc([x,k*h*.318,.024],.0046,.004,m.tungsten,'metal',8)
      }
    })
  })
}
