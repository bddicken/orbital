import {Build,Random,TAU,type Rect,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m} from './mechanical'
import {sheet,type Point} from './flexible'

export function labelPatch(b:Build,surface:Point,x:number,y:number,w:number,h:number,graphic:Rect,offset=.00086){
  const sub=(lift:number):Point=>(u,v)=>{
    const p=surface(x+w*u,y+h*v)
    p[2]+=lift
    return p
  }
  sheet(b,10,10,sub(offset),0xffffff,'print',graphic)
}

export function pouch(w:number,h:number,d:number,phase:number,side:number):Point{
  return (u,v)=>{
    const x=u*2-1,y=v*2-1
    const edge=Math.max(0,1-(Math.abs(x)/.91)**7)*Math.max(0,1-(Math.abs(y)/.92)**8)
    const tension=Math.pow(Math.max(0,edge),.64)
    const swell=.746+.21*Math.cos(1.6*y+.56+phase*.13)+.059*Math.sin(x*7+y*3+phase)
    // The unfilled sealed flange wrinkles more than the central pocket.
    const a=Math.sin(14*x-7*y+phase),ripple=Math.sin(21*y+4*x+phase)
    const ripple2=Math.cos(24*x+y*9+phase+Math.sin(3*x+phase))
    const fold=d*(.064*a+.068*ripple+.041*ripple2+.07*Math.cos(x*9+y*4))*(1-tension*.645)
    return [w*(x*.5+.021*y*Math.sin(phase)+.0081*Math.sin(9*y+phase)*x**4),
      h*(y*.5+.0101*Math.sin(7*x+phase)*y**4),
      d*.5+fold+d*.097*x*y*Math.sin(phase+2)+side*(.00032+tension*swell*d*.48)]
  }
}

export function straw(b:Build,at:XYZ,tint:number,phase:number){
  b.at(at,()=>{
    const ivory=0xeae6da
    // A septum held between two cheeks, heat sealed into the pouch.
    b.box([0,0,0],[.026,.017,.015],m.tape,'polymer',.003)
    for(let i=0;i<3;i++)b.rod([0,.005+i*.005,0],[0,.008+i*.005,0],.01,ivory,'polymer',15)
    b.rod([0,.002,0],[0,.021,0],.0084,m.shell,'polymer',16)
    b.rod([0,.02,0],[0,.023,0],.005,m.bone,'rubber')
    const x=Math.sin(phase)*.037
    const path:XYZ[]=[[0,.022,0],[.001,.059,.006],[.003,.073,.013],[x,.108,.034],[x+.011,.123,.048]]
    b.cable(path,.0036,tint,'polymer',21,10)
    b.rod([x+.011,.123,.048],[x+.012,.1245,.0494],.00254,0x45291d,'rubber')
    b.at([.001,.051,.005],()=>{
      for(const s of [-1,1]){
        b.box([s*.006,0,0],[.003,.024,.013],ivory,'polymer',.0014)
        b.box([s*.003,.006,.001],[.004,.003,.011],m.tape,'polymer')
      }
      b.box([-.001,-.011,.001],[.017,.004,.013],ivory,'polymer',.0014)
      b.box([.001,.012,-.001],[.021,.003,.011],0x4594bd,'polymer',.001)
    },[.231,.053,-.08])
  })
}

type Flavor='olive'|'tomato'|'slices'|'cheese'|'basil'
const recipes={
  olive:['#121216','#26409c','#edefe6','OLIVES','black  •  pitted','MARINATED','30 g'],
  tomato:['#a42b1c','#3c7028','#ecd59d','TOMATO','pizza sauce','GARDEN','185 g'],
  slices:['#b02319','#296232','#fff4c3','PEPPERONI','thin slices','ORIGINAL','72 g'],
  cheese:['#f0e5cd','#19643b','#972819','MOZZARELLA','sliced cheese','CLASSIC','100 g'],
  basil:['#17522e','#e7ddbb','#ebdc71','BASIL','extra virgin oil','FRESH','86 g'],
} as const

// Original artwork printed onto glossy laminate. All highlights are
// from the surrounding room and the actual folds in the wrapper.
export function packetPrint(type:Flavor){
  return tile('Galley pack '+type,244,319,g=>{
    const [bg,band,ink,name,sub,line,mass]=recipes[type]
    const dark=type==='cheese'||type==='basil'
    g.fillStyle=bg;g.fillRect(0,0,244,319)
    g.fillStyle=band;g.beginPath()
    g.moveTo(0,25);g.quadraticCurveTo(136,51,244,7)
    g.lineTo(244,103);g.quadraticCurveTo(89,78,0,132);g.fill()
    const seed=new Random(815+type.length)
    for(let i=0;i<63;i++){
      g.fillStyle=i%2?'#fffffb14':'#19181727'
      g.fillRect(seed.range(4,238),seed.range(22,303),1.45,seed.range(10,45))
    }
    g.textAlign='center'
    g.font='bold 21px Helvetica';g.fillStyle=dark?'#b2351b':'#f3e5b2'
    if(type==='cheese')g.fillStyle='#f5edc4'
    g.fillText(line,122,78,211)
    g.fillStyle=ink;g.font='bold 40px Georgia'
    g.fillText(name,122,151,223)
    g.font='italic 24px Georgia';g.fillText(sub,121,178,213)
    g.strokeStyle=ink;g.lineWidth=1.9
    g.beginPath();g.moveTo(31,188);g.lineTo(213,188);g.stroke()
    if(type==='olive'||type==='slices'){
      for(const s of [-1,0,1]){
        g.save();g.translate(117+s*46,226+10*s*s);g.rotate(-.47+.4*s)
        g.beginPath();g.ellipse(0,0,type==='olive'?19:25,25,0,0,TAU)
        g.fillStyle=type==='olive'?'#252934':'#e07142';g.fill()
        g.lineWidth=2;g.strokeStyle=type==='olive'?'#908a75':'#d58c4c';g.stroke()
        if(type==='olive'){
          g.fillStyle='#68655b';g.beginPath();g.ellipse(-9,-7,4,10,0,0,TAU);g.fill()
        }else for(let i=0;i<26;i++){
          g.fillStyle=i%3?'#bf3f29':'#f9c490'
          g.fillRect(seed.range(-17,14),seed.range(-15,17),3.5,2.6)
        }
        g.restore()
      }
    }else{
      g.save();g.translate(117,229)
      for(let i=0;i<4;i++){
        g.fillStyle=i%2?'#65802a':'#9b952e'
        g.beginPath();g.ellipse(25,6,31,9,0,0,TAU);g.fill();g.rotate(1.62)
      }
      g.fillStyle=type==='tomato'?'#ce3214':'#efd090'
      g.beginPath();g.ellipse(0,0,23,20,0,0,TAU);g.fill()
      g.restore()
    }
    g.fillStyle=ink;g.font='bold 15px Helvetica';g.fillText('NET WT   '+mass,122,287)
    g.fillStyle='#160f1239'
    for(let i=2;i<11;i+=3)for(const y of [i,317-i])g.fillRect(1,y,242,1.7)
  })
}

function packetBack(flavor:Flavor){
  return tile('Galley reverse '+flavor,146,206,g=>{
    const color=recipes[flavor][0]
    g.fillStyle=color;g.fillRect(0,0,146,206)
    g.fillStyle='#e8e3d5';g.fillRect(14,16,67,137)
    g.fillStyle='#28241e'
    g.font='bold 14px Helvetica';g.fillText('Nutrition',17,31,61)
    const r=new Random(71+flavor.length)
    for(let i=0;i<12;i++){
      g.fillRect(19,35+i*9,57,i%6===0?2.66:.8)
      g.fillRect(20,39+i*9,r.range(21,36),1.87)
      g.fillRect(67,39+i*9,7,1.87)
    }
    g.fillStyle=flavor==='cheese'?'#181818':'#efeadb'
    for(let j=0;j<22;j++)g.fillRect(89,19+5*j,r.range(31,49),1.83)
    g.fillStyle='#f0ede3';g.fillRect(78,145,56,34)
    g.fillStyle='#272625'
    for(let i=0;i<45;i+=r.pick([2,3,4]))g.fillRect(i+83,149,r.pick([1,1.5,2]),22)
  })
}
export function packet(b:Build,at:XYZ,angle:XYZ,size:XYZ,flavor:Flavor,phase:number){
  b.at(at,()=>{
    const [w,h,d]=size
    const front=pouch(w,h,d,phase,1),back=pouch(w,h,d,phase,-1)
    sheet(b,16,18,front,0xffffff,'laminate',packetPrint(flavor))
    sheet(b,16,18,(u,v)=>back(1-u,v),0xffffff,'laminate',packetBack(flavor))
    b.detail(()=>{
      for(const v of [0,1]){
        for(let j=0;j<16;j++){
          const u=j/16,t=(j+1)/16
          b.quad(front(u,v),front(t,v),back(t,v),back(u,v),recipes[flavor][0],'polymer')
        }
        b.cable(Array.from({length:12},(_,i)=>front(.012+.976*i/11,v)),
          .00078,recipes[flavor][0],'polymer',14,5)
      }
    })
  },angle)
}
