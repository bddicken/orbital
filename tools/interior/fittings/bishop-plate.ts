import {ExtrudeGeometry,Matrix4,Path} from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {Build,TAU,X,Z,type XYZ} from '../mesh'
import {label,tile} from '../atlas'
import {metal as m} from './mechanical'
import {legend} from './markings'
import {dot} from './fasteners'
import {annulus,turned} from './rings'
import {hole,polygon,sheet,stamp} from './punch'

const signs=[-1,1],step=TAU/8,alloy=0xbeb79d,edge=0xbeb399,steel=0xb6b2a8

// Eight circular scallops with a flat under each clamp. The width of the
// feet follows from the radius and tangency of the two adjacent cutouts.
function mountingPlate(){
  const center=.326,r=.101,half=step/2,w=center*Math.sin(half)-r,k=.013
  const points:number[][]=[]
  for(let i=0;i<8;i++){
    const a=i*step,u=a+half
    const point=(t:number,x:number,y:number)=>points.push([x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)])
    for(let j=-12;j<=12;j++){
      const t=(Math.PI/2-half)*j/12
      point(a,center-r*Math.cos(t),r*Math.sin(t))
    }
    for(const s of signs)for(let j=0;j<=5;j++){
      const t=TAU*(s>0?j:j-5)/20
      point(u,.316+k*Math.cos(t),s*(w-k)+k*Math.sin(t))
    }
  }
  const shape=polygon(points)
  function socket(x:number,y:number,w:number,h:number){
    const p=sheet(w,h,.003).getPoints()
    for(const v of p)v.set(v.x+x,v.y+y)
    shape.holes.push(new Path(p))
  }
  socket(0,0,.06,.06)
  for(const x of signs)for(const y of signs){
    socket(x*.06,y*.14,.073,.03)
    socket(x*.14,y*.06,.03,.073)
  }
  return shape
}

// Local X runs along the cross pin. The spring bail spans both ends, with
// a finer safety tether from the head to the ball stud on the plate.
function clevis(b:Build,index:number){
  const axis=.019
  stamp(b,sheet(.036,.035),.003,.003,steel,'anodized')
  const lug=polygon([[-.016,.002],[-.013,axis],
    ...Array.from({length:12},(_,i)=>[-.013*Math.cos(Math.PI*(i+1)/12),axis+.013*Math.sin(Math.PI*(i+1)/12)]),
    [.016,.002]])
  hole(lug,0,axis,.0059)
  // Smooth around the arch and bore, keeping the bevels on each face.
  const ear=toCreasedNormals(new ExtrudeGeometry(lug,{depth:.008,bevelSize:.0005,
    bevelThickness:.0005,bevelSegments:1,curveSegments:8}),.46)
  for(const s of signs)b.face([s*.0145,0,0],X.clone().multiplyScalar(s),Z,()=>{
    b.piece(ear,new Matrix4().makeTranslation(0,0,-.008),steel,'anodized')
  })
  ear.dispose()
  b.rod([-.025,0,axis],[.025,0,axis],.0049,m.silver,'metal',14)
  b.rod([.015,0,axis],[.022,0,axis],.0085,m.nickel,'metal',16)
  b.detail(()=>{
    for(const s of signs)b.face([s*.022,0,axis],X.clone().multiplyScalar(s),Z,()=>{
      turned(b,[0,0,0],[[.0076,-.002],[.0076,.0015],[.0066,.003],[.0041,.003],[.0041,-.002]],m.silver,'machined',14)
    })
    // One witness stripe lines up across the two ears of the lower pin.
    if(index===3)for(const s of signs){
      const stripe=(t:number,x:number):XYZ=>[s*x,.0133*Math.sin(t*s),axis+.0133*Math.cos(t)]
      for(const t of [-.26,0])b.quad(stripe(t,.0064),stripe(t,.0146),stripe(t+.26,.0146),stripe(t+.26,.0064),0x176daa)
    }
    b.cable([[-.019,-.016,.011],[-.021,-.005,.016],[-.021,.017,.024],[-.015,.027,.025],
      [.012,.028,.026],[.021,.02,.025],[.021,0,.019],[.021,-.016,.012]],.00135,m.nickel,'metal',34)
    b.cable([[-.022,.008,.021],[-.02,.022,.022],[-.013,.026,.021],[.013,.026,.022],
      [.021,.021,.022],[.022,.008,.021]],.0011,m.silver,'metal',19)
    const bend=[.052,.048,.057,.047][index]
    const start:XYZ=[.025,.006,.018],end:XYZ=[0,.085,.003]
    const path:XYZ[]=[start,[.034,.009,.016],[.044,.011,.014],[bend,.056,.009],[.016,.078,.005],end]
    b.cable(path,.00068,0xb3b0a6,'metal',30,5)
    b.rod(start,path[1],.0023,m.black,'rubber',8)
    b.rod(end,path[4],.002,m.black,'rubber',8)
    b.sphere(end,[.0045,.0045,.0043],m.silver,'metal')
  })
}

const ink='#1e2021',paper='#ecece7'
function identification(b:Build){
  b.decal([0,-.186,.0006],.132,.054,tile('Nanoracks wordmark',256,102,g=>{
    g.fillStyle=paper;g.fillRect(0,0,256,102)
    g.fillStyle=ink;g.font='29px Helvetica, sans-serif';g.fillText('Nanoracks',98,62,151)
    for(const [x,y,n] of [[9,56,23],[9,34,43],[9,13,63],[34,13,43],[59,13,23]]){
      g.beginPath();g.moveTo(x,y);g.lineTo(x+13,y);g.lineTo(x+13+n,y+n);g.lineTo(x+n,y+n);g.fill()
    }
  },true))
  b.decal([0,.199,.0006],.053,.026,tile('Waste disposal base plate',250,112,g=>{
    g.fillStyle=paper;g.fillRect(0,0,250,112)
    g.fillStyle=ink;g.font='bold 20px Helvetica, sans-serif'
    g.fillText('Nanoracks Waste Disposal Base Plate',6,31,238)
    g.fillRect(0,46,250,2)
    // Indicate the fine print without assigning a fictitious serial.
    for(let i=0;i<19;i++)g.fillRect(7+i*5,79,1+i*7%4,7+i*5%6)
    for(let i=0;i<29;i++)g.fillRect(119+i*4,58,1+(i*i%7)%3,28)
  },true))
}

function crossHead(b:Build,x:number,y:number,z:number,a:number){
  b.at([x,y,z],()=>{
    dot(b,0,0,0,.0066,m.tungsten,14)
    dot(b,0,0,.00038,.0058,steel,14)
    const p:number[][]=[]
    for(let i=0;i<4;i++){
      const c=Math.cos(i*TAU/4),s=Math.sin(i*TAU/4)
      for(const [u,v] of [[.004,-.0009],[.004,.0009],[.0014,.0014]])p.push([c*u-s*v,c*v+s*u])
    }
    stamp(b,polygon(p),.00072,0,m.gun)
  },[0,0,a])
}

// Each length of track has three sockets on inch centers. Their narrow
// throat is bridged by the flush, countersunk cross heads.
function track(b:Build,i:number){
  const throat:number[][]=[]
  for(const x of [-.0254,0,.0254]){
    for(let j=-4;j<=4;j++){
      const t=j*.24
      throat.push([x+.0095*Math.sin(t),.0095*Math.cos(t)])
    }
  }
  const rim=throat.toReversed().map(([x,y])=>[x,-y])
  b.box([0,.314,.0124],[.097,.025,.002],m.iron,'metal')
  b.box([0,.314,.014],[.094,.022,.002],edge,'anodized')
  b.at([0,.314,0],()=>{
    stamp(b,polygon([[-.046,.011],[-.041,.0055],...throat,[.041,.0055],[.046,.011],
      [.046,-.011],[.041,-.0055],...rim,[-.041,-.0055],[-.046,-.011]]),.016,.001,m.silver,'anodized')
    for(const j of [-1,0,1])crossHead(b,j*.0254,0,.0162,Math.cos(7*i+j))
  })
  legend(b,[0,.274,.0036],.075,.013,'1    2    3')
  const name='Seat Track '+'SRQPWVUT'[i]
  b.at([0,.346,-.0013],()=>b.decal([0,0,0],.057,.012,label(name,paper,ink,120,28)),[.108,0,0])
  for(const s of signs)b.at([0,0,0],()=>{
    annulus(b,[0,.314,.0127],.0105,.0068,.0017,0xc3b698,'metal',14)
    dot(b,0,.314,.012,.0067,m.gun)
    dot(b,0,.314,.01235,.0045,m.tungsten,8)
    dot(b,0,.314,.01275,.0026,m.black,6)
    const n=((10-i)%8*3+(s>0?1:0))||24
    const id='RD-'+String(n).padStart(2,'0')
    b.decal([0,.2725,.0036],.026,.012,tile(id,52,24,g=>{
      g.fillStyle=paper;g.fillRect(0,0,52,24)
      g.fillStyle=ink;g.font='bold 17px Helvetica, sans-serif'
      g.fillText(id,2,18,48)
    },true))
  },[0,0,-s*TAU/24])
}

function foot(b:Build){
  b.disc([.314,0,.015],.014,.008,m.nickel,'metal',12)
  b.detail(()=>{
    b.box([.291,0,.032],[.063,.018,.006],edge,'anodized',.0028)
    for(const x of [.268,.291]){
      dot(b,x,0,.0354,.0035,m.tungsten,10)
      dot(b,x,0,.0358,.0024,m.silver,8)
    }
    annulus(b,[.314,0,.041],.012,.0047,.012,steel,'machined',18)
    dot(b,.314,0,.0355,.0046,m.gun,12)
    dot(b,.314,0,.036,.0031,m.nickel,6)
  })
}

// Waste-disposal base plate on the pole of the Bishop dome. Sizes and
// track lettering follow the perspective of ISS071-E-403704.
export function star(b:Build){
  b.disc([0,0,-.004],.3365,.014,0x998f89,'anodized',96)
  annulus(b,[0,0,.0116],.336,.293,.009,0xb1aaa1,'anodized',96)
  stamp(b,mountingPlate(),.029,.011,alloy,'anodized')
  b.fitting('Payload star plate',[0,0,0],.71,.71,()=>{
    // A captive fitting set into the well, visible through the square.
    turned(b,[0,0,.003],[[.018,0],[.018,.003],[.015,.007],[.011,.008],[.008,.008],[.006,.004],[.006,0]],steel,'machined',24)
    b.disc([0,0,.005],.006,.004,m.gun,'metal',16)
    annulus(b,[0,0,.0084],.0059,.0032,.002,0x554e44,'machined',16)
    b.sphere([0,0,.0062],[.0025,.0025,.0028],m.straw,'metal')
    for(let i=0;i<8;i++){
      b.at([0,0,0],()=>foot(b),[0,0,(i+.5)*step])
      b.at([0,0,0],()=>b.detail(()=>track(b,i)),[0,0,i*step-Math.PI/2])
    }
    for(let i=0;i<4;i++)b.at([0,0,.029],()=>{
      for(const s of signs){
        b.box([s*.06,.14,-.002],[.071,.029,.006],0xe1e0d8,'soft',.0025)
        b.detail(()=>crossHead(b,s*.025,.071,.0002,i+s*.52))
      }
      b.at([.049,.049,0],()=>clevis(b,i),[0,0,-step])
    },[0,0,i*TAU/4])
    b.detail(()=>b.at([0,0,.029],()=>identification(b)))
  })
}
