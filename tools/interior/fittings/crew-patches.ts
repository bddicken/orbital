import {CircleGeometry,Matrix4} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'

// Illustrative embroidery, with separate thread colours and silhouettes
// for each expedition. The art stays inside the sewn return of the patch.
function embroidery(n:number){
  return tile('Expedition '+n,120,120,g=>{
    const rand=new Random(n*17407)
    const trim=rand.pick(['#d69f42','#a9c0d5','#be4843','#e2d7a8','#8fbb95'])
    g.fillStyle=rand.pick(['#12223c','#172f44','#282339','#174040','#29252d'])
    g.fillRect(0,0,120,120)
    for(let i=0;i<47;i++){
      g.fillStyle=i%3===0?trim:'#f4f4dc'
      g.fillRect(rand.range(4,116),rand.range(18,97),i%5?1:2,1.5)
    }
    g.save()
    g.translate(60,60);g.rotate(rand.range(-.78,.78))
    const planet=n%2===0
    g.beginPath();g.arc(0,planet?99:13,planet?94:32,0,TAU)
    g.fillStyle=rand.pick(['#155687','#21759a','#3b6084','#266570'])
    g.fill();g.lineWidth=2;g.strokeStyle='#9fd1db';g.stroke()
    g.beginPath();g.ellipse(0,4,51,16,-.62,0,TAU)
    g.lineWidth=1.5;g.strokeStyle=trim;g.stroke()
    if(n%3!==1){
      g.fillStyle='#d1d4cf';g.fillRect(-38,-2,76,3);g.fillRect(-3,-12,6,24)
      for(const s of [-1,1])for(const j of [19,33]){
        g.fillStyle=trim;g.fillRect(s*j-5,-15,10,29)
        g.fillStyle='#292739'
        for(let i=-2;i<=2;i++)g.fillRect(s*j-5,5*i-1,10,1.6)
      }
    }
    g.restore()
    g.textAlign='center'
    g.font='bold 11px Helvetica';g.fillStyle='#f6f3db'
    g.strokeStyle='#161f29';g.lineWidth=2.8
    g.strokeText('EXPEDITION',60,32,70)
    g.fillText('EXPEDITION',60,32,70)
    g.font='bold 39px Helvetica';g.lineWidth=4;g.strokeStyle='#131c29'
    g.strokeText(String(n),60,89);g.fillText(String(n),60,89)
    g.beginPath();g.arc(60,60,55,0,TAU)
    g.lineWidth=4;g.strokeStyle=trim;g.stroke()
    g.lineWidth=1.7;g.setLineDash([1.5,2.4]);g.strokeStyle='#fff8dd';g.stroke()
  })
}

export function crewPatch(b:Build,at:XYZ,r:number,n:number,angle=0){
  b.at(at,()=>{
    const sides=28
    const shape=new CircleGeometry(1,sides)
    const outline=(i:number,scale:number,z:number):XYZ=>{
      const a=i*TAU/sides
      const d=n%3===0?1-.102*Math.sin(3*a):n%3===1?1-.086*Math.cos(4*a):1
      return [scale*r*d*Math.cos(a),scale*r*d*Math.sin(a),z]
    }
    const pos=shape.getAttribute('position')
    for(let i=0;i<=sides;i++)pos.setXYZ(i+1,...outline(i,.951,0))
    // The cloth under the print casts its own shadow. A shared profile
    // around the perimeter keeps the stitching against the hardware.
    b.piece(shape,new Matrix4().makeTranslation(0,0,.0045),0x30333c,'soft')
    b.piece(shape,new Matrix4().makeTranslation(0,0,.0053),0xffffff,'print',embroidery(n))
    const rows=[[1.005,-.001],[1.005,.004],[.976,.0067],[.928,.0059],[.916,.004]]
    b.loft(rows.map(([scale,z])=>Array.from({length:sides},(_,i)=>outline(i,scale,z))),
      0x2a303c,'soft')
    shape.dispose()
  },[0,0,angle])
}
