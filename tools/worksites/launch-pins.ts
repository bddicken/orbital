import {V,X,steel,silver,aluminum,champagne,charcoal,tau,type Fixture,type Worksite,type XYZ} from './machine'

// The four large pins project from the zenith and nadir faces of S0.
// A flat on the aft edge of the blanket leaves the truss web exposed.
function surround(b:Fixture){
  const ring=(r:number,z:number):XYZ[]=>{
    const end=Math.asin(.102/r)
    return Array.from({length:57},(_,j)=>{
      const a=-end+(Math.PI+2*end)*j/56
      return [r*Math.cos(a),r*Math.sin(a),z]
    })
  }
  const layers=[
    [.303,-.108],[.315,-.096],[.314,-.091],[.247,-.022],[.239,-.018],[.21,-.011],[.144,-.001],[.13,0],
  ].map(([r,z])=>ring(r,z))
  b.loft(layers.slice(0,4),0xaca698,'soft')
  b.loft(layers.slice(3),0xc9c2ad,'soft')
  const c=layers.at(-1)!,last=c.length-1
  // Close the truncated circular face, keeping the centre below the
  // machined flange and the rim clear of the row of bolt heads.
  for(let j=0;j<last;j+=2)b.quad([0,0,0],c[j],c[j+1],c[j+2],0xb9b19f,'anodized')
  b.quad([0,0,0],c[last],[-.001,-.102,0],c[0],0xb9b19f,'anodized')
  b.detail(()=>{
    b.strip(ring(.24,-.0179),ring(.234,-.0162),0x999382,'braid')
    for(let j=0;j<12;j++){
      const a=(j/11-.5)*3.72
      b.bolt(.115*Math.sin(a),.115*Math.cos(a),0,.0048)
    }
  })
}

function pin(b:Fixture){
  b.turn([0,0,0],[[.04,-.005],[.091,-.005],[.092,.004],[.089,.007],
    [.057,.007],[.052,.011],[.043,.011],[.043,.009],[.039,.009]],steel,40)
  for(let j=0;j<8;j++){
    const angle=j*tau/8
    b.bolt(.073*Math.cos(angle),.073*Math.sin(angle),.007,.0124)
  }
  // The tip in STS110-335-018 has a bright radiused edge and a deep bore.
  b.turn([0,0,0],[[0,-.11],[.041,-.11],[.041,.013],[.042,.017],
    [.042,.022],[.041,.025],[.041,.2045],[.0403,.207],[.0385,.209],
    [.032,.209],[.0305,.207],[.0305,.19]],silver,40,'machined')
  b.turn([0,0,0],[[.0305,.19],[.0305,.061],[0,.061]],charcoal,32,'anodized')
  b.detail(()=>{
    b.disc([0,0,.016],.043,.0025,champagne,'metal',36)
    b.disc([0,0,.03],.0413,.002,aluminum,'machined',36)
    b.disc([0,0,.194],.04125,.0016,0x91918b,'machined',36)
  })
}

export function launchPins(area:Worksite,side:number){
  for(const s of [-1,1]){
    const at:XYZ=[0,s*2.27165,side*4.09582]
    area.add(514,b=>b.face(at,V([0,s,0]),X,()=>surround(b)))
    area.add(512,b=>b.face(at,V([0,s,0]),X,()=>pin(b)))
  }
}
