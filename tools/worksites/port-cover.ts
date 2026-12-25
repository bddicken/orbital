// Common berthing mechanism covers on Harmony and Tranquility.
// Radii and flange depths come from the two IGOAL shells. The shape of
// the four hinged shields and blanket closures follows KSC-07pd2526.
import {Fixture,Worksite,V,tau,silver,steel,aluminum,seal,champagne,type XYZ} from './machine'

const cloth=0xdcdad2,tape=0xd1cec1,hem=0xbdbbb1,skin=0xd2d1ca
const polar=(r:number,a:number,z:number):XYZ=>[r*Math.cos(a),r*Math.sin(a),z]

function blanket(b:Fixture,powered:boolean){
  // Tension is strongest under the centre pad and around the rim. Let
  // shallow folds fan out from the tapes between the shields.
  const inner=powered?.362:.216
  const rows:XYZ[][]=[]
  for(let i=0;i<=19;i++){
    const t=i/19,r=1.014-t*(1.014-inner)
    rows.push(Array.from({length:112},(_,j)=>{
      const a=tau*j/112
      const s=powered?.88:-.51
      const folds=.0068*Math.sin(a*16+3*t+s)+.0045*Math.sin(26*a+10*t)+.003*Math.sin(37*a-6*t+s)
      const pleat=.004*Math.cos(4*a-2*t)*Math.sin(22*t+s)
      // Radial bindings press the blanket flat at the four axes.
      const free=Math.min(1,Math.max(0,Math.abs(Math.sin(2*a))*r*7-.58))
      return polar(r,a,.003+Math.sin(Math.PI*t)*(.13+.87*free)*(folds+pleat))
    }))
  }
  b.loft(rows,cloth)
  b.turn([0,0,0],[[1.142,-.138],[1.053,-.042],[1.012,-.008],[.996,.002]],silver,112)
  b.turn([0,0,0],[[1.034,-.023],[1.034,-.009],[1.021,.005],[1.005,.005],[.998,-.002]],seal,112,'rubber')
  b.turn([0,0,0],[[1.022,-.003],[1.022,.007],[1.017,.012],[.98,.012],[.976,.007],[.976,-.004]],aluminum,112)
  b.turn([0,0,0],[[inner+.013,-.006],[inner+.013,.004],[inner+.007,.009],[inner-.014,.009],
    [inner-.019,.012],[powered?0:inner-.035,.012]],tape,64,'soft')
  if(powered){
    b.turn([0,0,0],[[.357,.008],[.357,.013],[.35,.018],[.332,.018],[.32,.013]],silver,72)
  }else{
    const patch:XYZ[][]=[]
    for(let i=0;i<16;i++){
      const t=i/16
      patch.push(Array.from({length:56},(_,j)=>{
        const a=tau*j/56
        const [x,y]=polar(.185*(1-t),a,0)
        const pleat=.0036*Math.sin(44*x+29*y+Math.sin(33*y))+.0018*Math.sin(81*y-19*x+2)
        const edge=Math.sin(Math.PI*t)
        return [x,y,.012+.003*edge+edge*(pleat+.002*(1-t)*Math.sin(13*a-4*t))] as XYZ
      }))
    }
    b.loft(patch,cloth)
    b.turn([0,0,0],[[.014,.01],[.011,.012],[0,.012]],cloth,32,'soft')
    b.hoop([0,0,.012],inner-.025,.0032,hem,'soft',64)
    b.panel([0,-.118,.014],[.142,.057,.013],0xc3beac,.003,.001,'soft')
    b.tag([0,-.118,.0211],.108,.029,'CBM','letter')
  }
  b.detail(()=>{
    const count=powered?32:24
    for(let i=0;i<count;i++){
      const a=(i+.5)*tau/count
      b.at(polar(inner-.003,a,.009),()=>{
        b.turn([0,0,0],[[.0067,-.001],[.0067,.0012],[.0057,.002],[.0034,.002],[.0028,0]],champagne,12,'anodized')
        b.disc([0,0,.0005],.003,.001,seal,'rubber',10)
      })
    }
  })
}

// A crescent in plan, with the inner lip turned back underneath.
// Sample the width as well as the arc so light falls off over the face
// near the pivot instead of darkening the entire petal.
function shield(b:Fixture){
  const rows:XYZ[][]=[]
  const count=36
  for(let i=0;i<=count;i++){
    const t=i*2/count-1,a=.594*t
    const r=.558+.197*t*t+.09*t**8,end=.973-.048*t**6
    const top=.052-.016*t*t
    const row:XYZ[]=[]
    for(let j=0;j<=8;j++){
      const u=j/8
      row.push(polar(r+(end-r)*u,a,top-.016*u*u+.004*Math.sin(Math.PI*u)))
    }
    row.push(polar(end+.007,a,top-.024),polar(end+.005,a,.009),
      polar(r+.003,a,.009),polar(r-.006,a,.017),polar(r-.006,a,top-.007))
    rows.push(row)
  }
  b.loft(rows,(_i,j)=>j<8?skin:j===10?hem:0xb9b8b0,'paint')
  for(const i of [0,count]){
    const edge=rows[i]
    for(let j=0;j<edge.length;j+=2){
      const p=edge[j],q=edge[j+1],r=edge[(j+2)%edge.length]
      const center=polar(.889,i?.594:-.594,.021)
      b.quad(center,i?p:r,q,i?r:p,hem)
    }
  }
  b.detail(()=>{
    for(const j of [0,8])b.cable(rows.map(row=>row[j]),.0023,hem,'soft',count,6)
    // The curved line of flush attachments follows the free edge.
    for(let n=2;n<=count-2;n++){
      const t=n*2/count-1,a=.594*t
      const p=rows[n][0]
      const r=Math.hypot(p[0],p[1])+.021
      const next=rows[n][1]
      const z=p[2]+(next[2]-p[2])*.021/Math.hypot(p[0]-next[0],p[1]-next[1])
      b.disc(polar(r,a,z-.0004),.00255,.0023,steel,'anodized',8)
    }
    // Pocket folded over the inboard hinge attachments, with a raised
    // lip binding the opening and a sewn pull loop.
    const pocket:XYZ[][]=[]
    for(let k=0;k<=14;k++){
      const t=k/7-1,y=.144*t
      const start=.664+.015*t**6
      const z=.069+.004*Math.sin(13*t)+.002*Math.sin(4*t+1)
      pocket.push([[start,y,z],[start+.006,y,z+.003],[start+.012,y,z],
        [.707,y,.074+.002*Math.sin(15*t)],[.746,y,.069+.002*Math.sin(8*t)],
        [.775-.015*t**6,y,.059],[.78-.015*t**6,y,.048],[start,y,.045]])
    }
    b.loft(pocket,(_i,j)=>j<2?hem:j===4?tape:cloth)
    for(const i of [0,14]){
      const edge=pocket[i]
      if(i===0)edge.reverse()
      for(let j=0;j<8;j+=2)b.quad([.72,edge[0][1],.055],edge[j],edge[j+1],edge[(j+2)%8],tape,'soft')
    }
    b.cable([[.723,-.113,.069],[.71,-.083,.086],[.697,.006,.098],
      [.713,.084,.084],[.723,.113,.069]],.0048,hem,'braid',22,8)
  })
  b.panel([.883,0,.04],[.221,.103,.042],steel,.012,.003,'anodized')
  for(const side of [-1,1]){
    const y=side*.037
    b.panel([.893,y,.073],[.128,.022,.029],0x636868,.005,.002,'metal')
    b.bolt(.856,y,.0875,.006)
    b.bolt(.918,y,.0875,.006)
    b.panel([.991,y,.044],[.084,.026,.068],silver,.005,.002,'metal')
    b.bolt(1.014,y,.078,.006)
  }
  b.axis([.965,-.064,.078],[.965,.064,.078],len=>{
    b.turn([0,0,0],[[0,0],[.013,0],[.018,.004],[.018,len-.004],[.013,len],[0,len]],steel,20)
    b.turn([0,0,0],[[.017,.038],[.022,.042],[.022,.086],[.017,.09]],aluminum,20)
    for(const z of [.007,len-.012])b.disc([0,0,z+.0025],.02,.005,champagne,'anodized',16)
  })
}

function closure(b:Fixture,powered:boolean,i:number){
  // The strips lie flat against the radially sampled blanket. Keep the
  // pull handles and small centre labels out of the silhouette mesh.
  const start=powered?.374:.235
  const binding:XYZ[][]=[]
  for(let k=0;k<=14;k++){
    const x=start+(.85-start)*k/14,z=.009+.0009*Math.sin(k*1.95)
    binding.push([[x,.0165,-.001],[x,.0165,z-.001],[x,.014,z+.001],[x,.011,z],
      [x,-.011,z],[x,-.014,z+.001],[x,-.0165,z-.001],[x,-.0165,-.001]])
  }
  b.loft(binding,(_i,j)=>j===3?tape:hem)
  for(const k of [0,14]){
    const ends=binding[k]
    if(k===0)ends.reverse()
    for(let j=0;j<8;j+=2)b.quad([ends[0][0],0,.004],ends[j],ends[j+1],ends[(j+2)%8],tape,'soft')
  }
  b.panel([.893,0,.013],[.177,.019,.021],steel,.004,.001,'anodized')
  b.panel([.834,0,.014],[.034,.344,.018],hem,.004,.001,'soft')
  b.detail(()=>{
    b.panel([.528,.081,.006],[.064,.106,.017],tape,.006,.001,'soft')
    b.tag([.528,.081,.0152],.039,.032,String(i+1),'letter',-i*tau/4)
    b.tube([[start+.095,0,.007],[start+.075,0,.027],[start+.022,0,.027],[start+.006,0,.007]],.004,
      cloth,.011,'braid',8)
  })
  for(const side of [-1,1]){
    b.at([0,0,0],()=>{
      b.panel([.978,0,.02],[.091,.051,.028],silver,.008,.002,'metal')
      b.panel([.985,0,.036],[.037,.035,.012],steel,.005,.001,'anodized')
      b.bolt(.983,0,.042,.0075)
    },[0,0,side*.161])
    for(const a of [.036,.297,.49])b.bolt(...polar(.998,a*side,.012),.0058)
  }
}

export function covers(){
  return [false,true].map(powered=>{
    const site=new Worksite((powered?'Tranquility':'Harmony')+' berthing cover')
    const center:XYZ=powered?[-4.444,-2.823141,-6.64573]:[10.961288,-6.881394,-.004307]
    site.add(powered?318:311,b=>b.face(center,V([0,powered?1:-1,0]),V([0,0,-1]),()=>{
      blanket(b,powered)
      for(let i=0;i<4;i++){
        b.at([0,0,0],()=>closure(b,powered,i),[0,0,i*tau/4])
        b.at([0,0,0],()=>shield(b),[0,0,(i+.5)*tau/4])
      }
    }))
    return site
  })
}
