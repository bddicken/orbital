import {LatheGeometry,Matrix4,Vector2,Vector3} from 'three'
import {type Build,palette as p,square,TAU,V,type XYZ} from '../interior/mesh'
import type {Fairing} from './fairing'
import {polar,radial,shell,tile} from './shell'

// ISS075-E-0280136 looks along the docking probe. ISS072-E-838106
// shows the same reflector from above, including its narrow bridge,
// pierced bowl, backing drum and the foil-wrapped dogleg behind it.
const sectors=16,rim=.248,depth=.116,sector=TAU/sectors,drum=.197
const sag=(r:number)=>depth*(1-(r/rim)**2)
export function reflectorSheet(){
  // Fit a sector between the existing insignia in the shared sheet.
  // Vary the number of holes with circumference so the pitch stays
  // nearly constant. The holes fade into the finish in the mip chain.
  return tile('reflector',116,280,c=>{
    c.fillStyle='#e7e6df'
    c.fillRect(0,0,116,280)
    c.translate(58,280)
    c.scale(1100,-1100)
    for(let i=0;i<21;i++){
      const r=.093+.0074*i,count=Math.round(sector*r/.0076)
      for(let j=0;j<count;j++){
        const a=sector*((j+(i%2?.71:.29))/count-.5)
        c.fillStyle='#817d77'
        c.beginPath()
        c.arc(r*Math.sin(a),r*Math.cos(a),.0022,0,TAU)
        c.fill()
      }
    }
  })
}
function reflector(b:Build){
  const map=reflectorSheet()
  const rings=[.012,.047,.087,.126,.163,drum,.226,rim]
  const shape=new LatheGeometry(rings.map(r=>new Vector2(r,sag(r))),3,-sector/2,sector)
  shape.rotateX(Math.PI/2)
  const {position,normal,uv}=shape.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i)
    const d=-2*depth/(rim*rim),n=new Vector3(x*d,y*d,-1).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
    uv.setXY(i,.5+x*1100/116,-y*1100/280)
  }
  for(let i=0;i<sectors;i++)
    b.piece(shape,new Matrix4().makeRotationZ(i*sector),0xffffff,'print',map)
  shape.dispose()

  // Register the lip of the drum with a whole row of the parabola.
  // A straight cylinder that passes into the bowl leaves a visible ring.
  b.at([0,0,0],()=>{
    shell(b,[[0,rim],[-.005,.249],[-.004,.252],[.003,.252],[.005,.245]],0xd5d4cf,'metal',sectors*3)
    shell(b,[[sag(rings[0]),rings[0]],[.128,.014]],p.bolt,'metal',sectors*3)
    shell(b,[[sag(drum),drum],[.055,.2],[.062,drum],[.132,drum],[.14,.191],
      [.147,.167],[.149,.044]],0xbcbebc,'metal',sectors*3)
  },[0,0,-sector/2])
  b.disc([0,0,.149],.055,.043,p.alum,'metal',16)
  b.disc([0,0,.127],.018,.012,p.gray,'metal',12)
  // The thin standing web runs from rim to rim and the feed sits
  // just in front of the focus. Keep the aperture clear either side.
  for(const s of [-1,1]){
    const y=s*.249
    b.quad([0,0,-.004],[0,y,-.004],[0,y,-.013],[0,0,-.046],0xd2d0c7,'metal')
    b.rod([0,y,-.006],[0,0,-.006],.004,p.silver,'metal',5)
    b.box([0,s*.244,-.002],[.018,.017,.021],p.silver,'metal')
  }
  b.box([0,0,-.033],[.062,.074,.027],0xd4d1c6)
  b.box([0,.084,-.024],[.018,.067,.018],p.alum,'metal')
  b.box([0,0,-.047],[.016,.002,.002],p.bolt,'metal')
  for(const s of [-1,1])b.box([0,s*.004,-.047],[.002,.008,.002],p.bolt,'metal')
}

function bracket(b:Build){
  // Two folded cheeks flank the hinge. The recess between them is
  // open on the adapter side, with a loop of cable around the bearing.
  for(const s of [-1,1]){
    const edge:XYZ[]=[
      [.784,s*.421,.592],[.802,s*.466,.609],[.89,s*.439,.625],
      [1.214,0,.473],[.986,0,.477],[.945,s*.23,.548],[.871,s*.234,.555],[.828,s*.263,.561],
    ]
    const back=edge.map(([x,y,z]):XYZ=>[x,y,z+.009])
    for(let i=0;i<edge.length;i++){
      if(i===3)continue // the two halves share the fold
      const j=(i+1)%edge.length
      b.quad(edge[i],edge[j],back[j],back[i],0x929492,'metal')
    }
    for(const [v,shade] of [[edge,0xd2d1c8],[back,0xb1afaa]] as const){
      b.quad(v[0],v[1],v[2],v[7],shade,'metal')
      b.quad(v[2],v[5],v[4],v[3],shade,'metal')
      b.quad(v[2],v[7],v[6],v[5],shade,'metal')
    }
    const seat=V(edge[0]).add(V(edge[2])).add(V(edge[7])).multiplyScalar(1/3)
    const across=V(edge[2]).sub(V(edge[0]))
    const n=across.clone().cross(V(edge[7]).sub(V(edge[0]))).normalize().multiplyScalar(s)
    b.face(seat.toArray(),n,across,()=>{
      b.box([0,0,-.006],[.047,.106,.016],p.alum,'metal')
      for(const y of [-.031,.031])b.disc([0,y,.006],.009,.014,p.bolt,'metal',6)
    })
    b.rod([.724,s*.332,.665],seat.addScaledVector(n,-.02).toArray(),.026,p.bolt,'metal',8)
    b.rod([.853,s*.291,.598],[1.015,s*.058,.704],.021,p.gray,'metal',7)
    b.rod([.951,s*.036,.496],[.951,s*.092,.496],.027,0xa48762,'metal',8)
    b.cable([[.951,s*.086,.496],[.965,s*.146,.506],[.958,s*.167,.523],
      [.939,s*.135,.561],[.867,s*.108,.611]],.012,0xac946d,'metal',8,6)
  }
  b.box([.914,0,.619],[.158,.162,.104],0x44464a,'soft',.022)
  b.box([.96,0,.553],[.066,.116,.112],p.bolt,'metal')
  b.rod([.951,-.056,.496],[.951,.056,.496],.042,p.alum,'metal',10)
  b.rod([.956,0,.622],[.999,0,.76],.056,p.alum,'metal',9)
}

export function antenna(b:Build,bottom:boolean){
  // The booms slope aft on the docked spacecraft (ISS075-E-0279527,
  // ISS075-E-0279362). The two dishes still face the docking end.
  const x=bottom?1.57:1.729,z=bottom?1.06:1.158
  b.at([0,0,0],()=>{
    bracket(b)
    const start:XYZ=[.993,0,.74],end:XYZ=[x-.184,0,z+.215]
    b.rod([.993,-.077,.74],[.993,.077,.74],.046,p.bolt,'metal',10)
    for(const s of [-1,1]){
      b.rod([.943,s*.058,.634],[.993,s*.058,.74],.024,p.alum,'metal',7)
      b.rod([.993,s*.066,.74],[.993,s*.084,.74],.023,p.silver,'metal',6)
    }
    const along=(t:number,y=0):XYZ=>[start[0]+(end[0]-start[0])*t,y,start[2]+(end[2]-start[2])*t]
    b.rod(start,end,.033,0xc3c1b9,'soft',9)
    b.rod(along(.058),along(.189),.039,p.bolt,'metal',9)
    b.rod(along(.358),along(.395),.036,0xa28e69,'metal',8)
    b.cable([[.907,.039,.682],[.968,.08,.68],[1.06,.087,.751],
      along(.17,.04),along(.51,.033),along(.96,.032),[x,.018,z+.153]],.007,0x40413f,'rubber',12,5)
    b.rod(end,[x+.012,0,z+.179],.038,p.alum,'metal',8)
    b.at([x,0,z],()=>reflector(b))
  },[0,0,bottom?-Math.PI/2:0])
}

// The cloth boots flare into a rounded rectangular footprint where
// they meet the blanket. Hold the last ring tight to the turned rim.
function boot(b:Build,r:number){
  const rings=[[-.17,r+.014,.71],[.038,r+.036,.67],[.089,r+.026,.74],
    [.128,r+.016,.88],[.143,r+.003,1]]
  b.loft(rings.map(([z,w,e],i)=>Array.from({length:24},(_,j):XYZ=>{
    const a=j*TAU/24,t=w*(1+(i===4?0:.027*Math.sin(7*a+5*i)))
    const side=(s:number)=>t*Math.sign(s)*Math.abs(s)**e
    return [side(Math.cos(a)),side(Math.sin(a)),z]
  })),0x434145,'soft')
  shell(b,[[.118,r],[.138,r+.008],[.153,r+.008],[.158,r+.003],[.158,r-.008],[.149,r-.008]],0x575450,'metal',32)
}

function squareLamp(b:Build){
  b.box([0,0,.012],[.256,.249,.271],0x373537,'soft',.051)
  b.box([0,0,.139],[.211,.204,.051],0x2b292a,'soft',.019)
  const outer=square(.098,.095,.152,.015)
  const face=square(.097,.094,.179,.015)
  const lip=square(.084,.081,.179,.01)
  b.strip(outer,face,p.bolt,'metal')
  b.strip(face,lip,0xb39c74,'metal')
  b.strip(lip,square(.081,.078,.163,.009),p.alum,'metal')
  b.box([0,0,.158],[.172,.168,.012],0x363a3c,'metal')
  for(const x of [-3,-1,1,3])for(const y of [-3,-1,1,3]){
    // Each reflector has a recessed well and a small centre lens.
    const cup=(r:number,z:number)=>Array.from({length:8},(_,i)=>polar(r,TAU*(i+.5)/8,z))
    b.at([x*.019,y*.019,0],()=>{
      b.loft([cup(.019,.163),cup(.019,.174),cup(.016,.175),cup(.01,.166)],0xc7c8c5,'metal')
      b.loft([cup(.01,.166),cup(.006,.171)],0xc0b893,'paint',undefined,0xeee9d6)
    })
  }
  for(const x of [-.089,.089])for(const y of [-.065,.065])
    b.disc([x,y,.18],.004,.005,p.dark,'metal',6)
}

export function tracking(b:Build,body:Fairing,cargo:boolean){
  function socket(angle:number,z:number,lean:number,fn:()=>void){
    radial(b,body.radius(angle,z),angle,z,fn,lean)
  }
  // Both flights have a fastened gold face and a cluster of white
  // caps on the opposite side of the collar (ISS074-E-0814100).
  socket(1.211,.733,1.029,()=>{
    boot(b,.14)
    b.disc([0,0,.147],.135,.019,0x7c694b,'metal',32)
    b.disc([0,0,.156],.13,.008,0xd5ae61,'metal',32)
    for(let i=0;i<16;i++)b.disc(polar(.121,TAU*(i+.5)/16,.16),.0043,.004,p.dark,'metal',6)
  })
  socket(2.45,.713,1.134,()=>{
    boot(b,.139)
    b.disc([0,0,.148],.137,.021,0xbdbfbe,'metal',32)
    for(let i=0;i<=8;i++){
      const center=i===8,r=center?.043:.031
      b.at(polar(center?0:.094,(i+.5)*TAU/8,.154),()=>{
        const ring=(w:number,z:number)=>Array.from({length:12},(_,j)=>polar(w,j*TAU/12,z))
        b.loft([ring(r+.003,0),ring(r+.003,.017),ring(r-.002,.023)],0xd2d2d0,'paint',undefined,0xe2e1d9)
      })
    }
  })
  socket(.753,.684,1.19,()=>squareLamp(b))
  socket(1.57,.705,.934,()=>{
    b.box([0,0,.024],[.126,.127,.189],0x353638,'soft',.026)
    b.box([0,0,.107],[.077,.076,.054],p.dark,'metal')
    b.box([0,0,.131],[.053,.052,.021],0x24211e,'rubber')
    b.box([0,0,.141],[.039,.038,.005],0x9faeb7,'metal')
  })
  socket(1.927,.702,.782,()=>{
    shell(b,[[-.092,.166],[.088,.149],[.14,.101],[.163,.062]],0x333335,'soft',16,.069,4)
    b.box([0,.009,.146],[.157,.129,.091],0x353536,'soft',.022)
    b.box([0,.014,.187],[.12,.078,.032],p.dark,'metal')
    b.box([0,.014,.202],[.105,.061,.007],0x141617,'rubber')
    b.box([0,.062,.207],[.157,.014,.086],0x343338,'soft')
    b.box([0,-.024,.205],[.118,.007,.009],0xb79a68,'metal')
  })
  if(!cargo)socket(Math.PI,.864,.813,()=>{
    shell(b,[[-.113,.191],[.03,.201],[.163,.181],[.17,.155]],0x363636,'soft',24,.029,12)
    shell(b,[[.17,.155],[.189,.137],[.189,.108],[.155,.093]],0x888984,'metal',24)
    shell(b,[[.159,.095],[.146,.079],[.14,.077],[.14,.068]],0x353336,'metal',24)
    b.disc([0,0,.136],.083,.012,0x181d25,'visor',24)
  })
}
