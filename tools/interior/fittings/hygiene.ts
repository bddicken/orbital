import {Build,Random,TAU,V,X,Y,Z,palette as p,type XYZ} from '../mesh'
import {label,listCard} from '../atlas'
import {duct} from '../textiles'
import {clipboard} from './crew-notes'
import {legend,stock} from './markings'
import {cover,grab,latch,metal as m,screw,studs} from './mechanical'
import {annulus,turned} from './rings'

const blue=0x105782,sides=[-1,1]

// Local Z points up from the floor pan. The clamping ring is separate
// from the rolled shoulder and the removable cover (ISS041-E-080672).
function canister(b:Build){
  b.face([.047,-.822,.407],Y,Z.clone().negate(),()=>{
    cover(b,[0,0,.023],.658,.562,.026,m.iron,'metal',.031)
    cover(b,[0,0,.034],.646,.55,.016,m.nickel,'metal',.029)
    studs(b,[0,0,.034],.589,.513,true,.008)
    b.disc([0,0,.047],.234,.03,m.gun,'metal',40)
    // The drum is drawn metal. Share normals up the rounded shoulder
    // as well as around each ring. Retain sharp edges on the bands.
    const profile=[
      [.211,.055],[.217,.06],[.217,.092],[.208,.105],[.205,.124],
      [.205,.15],[.205,.23],[.205,.31],[.205,.376],[.205,.391],
      [.204,.412],[.199,.431],[.189,.449],[.177,.462],[.166,.471],
      [.152,.479],[.146,.487],[.144,.494],[.144,.517],
    ]
    b.loft(profile.map(([r,z])=>Array.from({length:48},(_,i):XYZ=>
      [r*Math.cos(i*TAU/48),r*Math.sin(i*TAU/48),z])),0xc4c5c1,'metal')
    for(const [r,h] of [[.229,.071],[.226,.106],[.211,.134],[.211,.392],[.156,.51]]){
      annulus(b,[0,0,h],r,r-.025,.012,m.silver,'machined',48)
    }
    b.hoop([0,0,.492],.152,.008,m.seal,'rubber',40)
    for(let i=0;i<8;i++){
      b.at([0,0,0],()=>{
        cover(b,[0,-.238,.058],.061,.063,.028,m.tungsten,'metal')
        b.disc([0,-.249,.063],.017,.014,m.aluminum,'metal',12)
        b.disc([0,-.249,.077],.0105,.015,m.bone,'metal',6)
        b.box([0,-.229,.086],[.029,.019,.049],m.nickel,'metal')
        b.rod([-.023,-.234,.096],[.023,-.234,.096],.008,m.gun,'metal')
        b.detail(()=>{
          for(const s of sides)b.rod([s*.018,-.225,.061],[s*.018,-.234,.098],.004,m.silver,'metal',6)
          screw(b,0,-.249,.084,.004)
        })
      },[0,0,(i+.5)*TAU/8])
    }

    // Moulded lid with the latch recessed between two raised cheeks.
    b.box([0,.009,.526],[.337,.399,.038],0xd9d2bb,'polymer',.011)
    b.box([0,.009,.547],[.331,.398,.018],p.white,'polymer',.007)
    b.box([0,.023,.578],[.278,.325,.056],0xeeeae0,'polymer',.021)
    for(const s of sides){
      b.box([s*.104,-.15,.567],[.071,.058,.035],p.white,'polymer',.012)
      b.box([s*.106,.179,.569],[.055,.052,.037],m.bone,'polymer',.006)
      b.rod([s*.077,.184,.589],[s*.141,.184,.589],.011,p.white,'polymer',12)
      b.rod([s*.14,.184,.589],[s*.146,.184,.589],.005,m.silver,'metal',8)
    }
    b.box([0,-.155,.558],[.119,.042,.009],m.tungsten,'rubber')
    grab(b,[0,-.155,.562],.092,.022,.007,m.silver)
    b.box([0,-.189,.538],[.079,.012,.038],m.aluminum,'metal')
    b.detail(()=>{
      for(const s of sides)screw(b,s*.028,-.186,.557,.0045)
      // The inventory number follows the curved wall like the marker
      // strokes on the drum, without a second cylindrical surface.
      const stroke=(path:number[][])=>b.cable(path.map(([x,z])=>{
        const a=x/.205
        return [.2055*Math.sin(a),-.2055*Math.cos(a),z]
      }),.00136,0x525654,'paint',path.length*2,5)
      stroke([[-.094,.302],[-.074,.315],[-.059,.308],[-.068,.289],[-.089,.266],[-.053,.262]])
      stroke([[-.019,.291],[-.036,.31],[-.024,.322],[-.008,.315],[-.019,.29],
        [-.033,.273],[-.02,.262],[-.003,.271],[-.019,.291]])
    })
  })
}

function restraints(b:Build){
  for(const s of sides){
    const floor:XYZ=[.047+s*.288,-.786,.567]
    const pin:XYZ=[s*.491,-.142,.504]
    b.face([s*.535,-.142,.504],X.clone().multiplyScalar(-s),Y,()=>{
      cover(b,[0,0,.007],.075,.084,.011,m.nickel,'metal')
      studs(b,[0,0,.007],.053,.059,true,.005)
      b.rod([0,0,.006],[0,0,.043],.012,m.tungsten)
      b.hoop([0,-.012,.043],.015,.0045,m.aluminum,'metal',14)
    })
    b.face(floor,Y,Z,()=>{
      b.disc([0,0,.004],.027,.015,m.tungsten,'metal',14)
      b.disc([0,0,.016],.016,.014,m.aluminum,'machined',10)
      b.at([0,0,.031],()=>b.hoop([0,0,0],.018,.0047,m.silver,'metal',14),[Math.PI/2,0,0])
    })
    const a=V(floor).addScaledVector(Y,.045),d=V(pin).addScaledVector(Y,-.024)
    const at=(t:number):XYZ=>a.clone().lerp(d,t).toArray()
    b.rod(at(0),at(1),.0046,0x282425,'grip',7)
    for(const t of [.043,.917]){
      b.rod(at(t-.043),at(t+.041),.0075,m.seal,'rubber',8)
      b.rod(at(t-.026),at(t+.007),.0086,m.nickel,'metal',9)
    }
    b.detail(()=>{
      b.rod(at(.72),at(.815),.0094,m.aluminum,'metal',8)
      for(const t of [.72,.801])b.rod(at(t),at(t+.014),.0115,m.gun,'metal',6)
      b.cable([at(.91),at(.957),V(pin).addScaledVector(Y,-.014).toArray(),
        [pin[0]+s*.012,pin[1]-.021,pin[2]],[pin[0]+s*.006,pin[1]-.05,pin[2]],at(.937)],
        .0034,m.silver,'metal',13,6)
    })
  }
}

// A docked hose end. The return lip, the rolled joint in the throat
// and the spring clip on the wall all remain visible from above.
function receiver(b:Build,x:number,y:number,c:number){
  b.at([x,y,.258],()=>{
    b.box([0,0,-.091],[.067,.079,.125],m.bone,'polymer',.008)
    b.box([0,0,0],[.081,.062,.088],m.ceramic,'polymer',.006)
    b.rod([0,-.165,0],[0,.086,0],.0305,m.iron,'rubber',18)
    b.rod([0,-.106,0],[0,.074,0],.033,m.aluminum,'machined',18)
    for(const off of [-.122,.065])b.rod([0,off,0],[0,off+.01,0],.0346,m.tungsten,'metal',18)
    b.face([0,.074,0],Y,Z,()=>{
      turned(b,[0,0,0],[
        [.032,-.004],[.036,.018],[.068,.086],[.073,.089],[.073,.096],
        [.065,.097],[.061,.089],[.026,.021],[.026,-.004],
      ],c,'polymer',24)
      b.disc([0,0,.013],.032,.013,m.gun,'rubber')
    })
    b.detail(()=>{
      for(const s of sides)screw(b,s*.032,0,.044,.004)
      stock(b,[0,0,.045],.046,x>0?172:173)
    })
  })
}

function services(b:Build){
  // The two retaining studs and the split hose collar are on a
  // removable panel behind the pan, separate from the pressure wall.
  cover(b,[0,-.029,.105],1.048,1.253,.011,0xd7d6ca,'paint',.022)
  for(const s of sides){
    for(const j of [-1,1])latch(b,s*.469,j*.552-.028,.105,j*1.54,.013)
    b.box([s*.509,-.029,.108],[.011,1.166,.009],m.nickel,'metal')
    for(let j=-2;j<=2;j++)b.detail(()=>screw(b,s*.509,.236*j-.029,.112,.005))
  }
  clipboard(b,[-.019,.236,.105],.24,.321,listCard('supplies'),.021)
  b.box([-.014,.498,.134],[.304,.126,.069],0xaa874c,'polymer',.009)
  cover(b,[-.014,.498,.177],.293,.118,.013,0xd3ae64,'polymer')
  latch(b,-.014,.454,.177,0,.012)
  b.detail(()=>legend(b,[-.014,.517,.178],.103,.026,'WHC   KIT','foil'))

  // Flanged outlet and corrugated return on the left side of the drum.
  b.rod([-.104,-.417,.386],[-.211,-.417,.386],.055,m.nickel,'metal',20)
  b.rod([-.163,-.417,.386],[-.187,-.417,.386],.065,m.aluminum,'machined',22)
  b.disc([-.362,.043,.135],.07,.064,m.bone,'polymer')
  b.disc([-.362,.043,.173],.056,.025,m.nickel,'machined')
  duct(b,[[-.207,-.417,.386],[-.318,-.418,.381],[-.41,-.338,.357],
    [-.414,-.076,.322],[-.369,.035,.273],[-.362,.043,.183]],.044,0xad8c61,.018)

  // Keyed holders and flexible hoses visible in ISS057-E-088317.
  for(const s of sides){
    const x=.358*s,y=s>0?.199:.413
    receiver(b,x,y,s>0?0x237caa:0xe2ab28)
    const loop:XYZ[]=[[x,y-.152,.258],[x,y-.235,.258],[s*.402,y-.274,.233],
      [s*.465,y-.268,.207],[s*.51,y-.269,.207]]
    b.cable(loop,.024,0x66675e,'grip',19,10)
    b.rod([s*.491,y-.269,.207],[s*.537,y-.269,.207],.031,m.nickel,'metal',16)
    b.rod([s*.514,y-.269,.207],[s*.539,y-.269,.207],.045,p.white,'polymer',16)
    b.rod([x,y-.168,.258],[x,y-.139,.258],.032,m.seal,'rubber',12)
  }
  duct(b,[[.414,-.81,.264],[.431,-.616,.269],[.426,-.27,.283],[.452,-.145,.269],[.528,-.109,.274]],
    .022,0x999b95,.019)
  b.rod([.414,-.825,.264],[.414,-.785,.264],.036,m.tungsten,'metal',15)
  for(const y of [-.291,-.61]){
    b.box([.492,y,.271],[.094,.028,.051],m.aluminum,'metal')
    b.rod([.43,y-.017,.277],[.43,y+.017,.277],.031,m.gun,'rubber',14)
  }

  // A hanging roll, folded spare and the vertical handhold on the
  // inner door return. The roll has an open core and a loose end.
  b.face([.535,.435,.464],X.clone().negate(),Y,()=>{
    cover(b,[0,0,.018],.121,.151,.02,m.aluminum,'metal')
    studs(b,[0,0,.018],.09,.116)
    annulus(b,[0,0,.049],.054,.037,.033,m.tungsten,'metal',20)
    annulus(b,[0,0,.092],.047,.038,.051,m.bone,'paint',28)
    annulus(b,[0,0,.089],.098,.046,.068,m.nickel,'polymer',32)
    b.box([-.095,-.049,.056],[.006,.124,.062],m.nickel,'polymer')
    b.box([-.059,-.269,.026],[.203,.154,.055],m.ceramic,'soft',.019)
    for(const s of sides)b.box([-.059+s*.058,-.269,.053],[.023,.158,.007],0x4e7590,'soft')
    grab(b,[.16,-.209,0],.436,.061,.012,blue,true)
  })
  b.face([-.535,.362,.381],X,Y,()=>{
    cover(b,[0,0,.014],.231,.376,.017,m.bone)
    b.box([0,.064,.034],[.187,.192,.049],m.tape,'soft',.012)
    b.box([0,-.081,.038],[.184,.079,.056],m.ceramic,'soft',.011)
    for(const off of [.021,-.071])b.box([0,off,.064],[.219,.026,.015],blue,'soft')
    for(const s of sides)b.box([s*.102,-.025,.034],[.016,.143,.059],m.nickel,'metal')
  })

  // Tie the reflector into the ceiling with a pair of angle brackets.
  for(const s of sides){
    b.box([s*.231,.802,.271],[.05,.048,.107],m.aluminum,'metal',.005)
    b.rod([s*.231,.764,.277],[s*.231,.797,.277],.012,m.gun)
  }
  b.face([0,.778,.269],Y.clone().negate(),Z,()=>{
    cover(b,[0,0,.048],.575,.167,.052,p.white,'paint',.023)
    b.box([0,0,.051],[.516,.122,.013],m.tungsten,'metal')
    b.box([0,0,.061],[.503,.112,.011],0xfcf0d6,'lamp')
    b.diffuser([0,0,.068],.49,.099,.452,[.995,.951,.854])
    studs(b,[0,0,.048],.546,.112,true,.005)
  })
}

// The stowed privacy screen is still one quilted sheet, pinched at
// the seams and suspended on sliders. Its blue leading edge carries
// the hand strap, with no gap when seen from inside the compartment.
function screen(b:Build,r:Random){
  const tan=0xb19471,low=-.791,high=.729,n=24
  const point=(u:number,v:number,side=1):XYZ=>{
    const y=low+(high-low)*v
    const ripple=.004*Math.sin(13*u+17*v)*Math.sin(Math.PI*v)
    const puff=.004+.011*Math.abs(Math.sin(Math.PI*u)*Math.sin(4*Math.PI*v))
    return [-.541+.122*u,y,.747-.043*Math.cos(Math.PI*u)+ripple+side*puff]
  }
  const rows:XYZ[][]=[]
  for(let j=0;j<=32;j++){
    const front=Array.from({length:n+1},(_,i)=>point(i/8,j/32))
    const back=Array.from({length:n+1},(_,i)=>point((n-i)/8,j/32,-1))
    rows.push([...front,...back])
  }
  b.loft(rows,(i,j)=>j===n||j===n+1||j===n-1?blue:i===0||i===31?0x997858:tan)
  for(const j of [0,1,2,3,4]){
    const path=Array.from({length:n+1},(_,i)=>point(i/8,j/4))
    b.cable(path,j%4===0?.006:.0038,j%4===0?blue:0x947455,'soft',n,5)
  }
  for(let i=0;i<3;i++){
    const edge=Array.from({length:12},(_,j)=>point(i,j/11))
    b.cable(edge,.0057,i===0?blue:0x8a7056,'soft',14,6)
    for(let j=0;j<4;j++){
      const u=i+r.range(.387,.614),v=(j+r.range(.28,.72))/4
      const a=point(u,v)
      const slope=Math.atan2(.043*Math.PI*Math.sin(u*Math.PI),.122)
      b.at(a,()=>b.box([0,0,.001],[.043,.038,.008],0xd2c6af,'soft'),[0,-slope,.024])
    }
    for(const j of [0,1]){
      const [x,y,z]=point(i+.5,j)
      b.box([x,y,z],[.037,.029,.017],blue,'soft')
      b.rod([x,y,z],[x,y+(j?.02:-.02),.75],.006,m.silver,'metal',8)
    }
  }
  for(const y of [low-.02,high+.02]){
    b.rod([-.567,y,.75],[.567,y,.75],.011,blue,'anodized',12)
    for(const s of sides)b.box([s*.552,y,.731],[.039,.043,.065],m.aluminum,'metal',.006)
    for(let i=0;i<3;i++){
      const x=point(i+.5,0)[0]
      b.rod([x-.024,y,.75],[x+.024,y,.75],.016,m.nickel,'metal',12)
    }
  }
  const [x,,z]=point(3,.5)
  b.box([x,-.031,z],[.026,1.527,.017],blue,'soft')
  for(const j of sides){
    b.box([x,-.031+j*.148,z+.009],[.038,.064,.01],p.navy,'soft')
    b.hoop([x,-.031+j*.148,z+.017],.015,.0036,m.aluminum,'metal',12)
    b.detail(()=>screw(b,x,-.031+j*.169,z+.014,.004))
  }
  b.cable([[x,-.179,z+.016],[x+.014,-.123,z+.043],[x+.021,-.023,z+.048],
    [x+.016,.066,z+.044],[x,.117,z+.016]],.01,blue,'grip',14,8)
  for(let i=1;i<3;i++){
    const [u,v,d]=point(i,.584)
    b.box([u,v,d],[.038,.069,.011],0x885f43,'soft')
    b.disc([u,v,d+.009],.013,.012,m.nickel,'metal',10)
    b.hoop([u,v-.016,d+.017],.018,.0031,m.silver,'metal',14)
  }
}

export function hygiene(b:Build,r:Random,w:number,h:number){
  b.fitting('Waste and hygiene compartment',[0,0,0],w,h,()=>{
    b.box([0,0,.076],[1.176,h-.199,.043],0xcac6ba,'paint',.012)
    for(const s of sides){
      b.box([s*.558,0,.395],[.046,1.741,.638],p.white,'paint',.017)
      b.box([0,s*.849,.412],[1.123,.055,.672],s>0?p.cream:0x6c6b63,'metal')
      b.box([s*.56,.082,.719],[.052,1.574,.022],blue,'metal')
      grab(b,[s*.559,.361,.728],.497,.055,.014,blue,true)
      for(let i=-3;i<=3;i++)screw(b,s*.56,.216*i,.73,.006)
    }
    canister(b)
    restraints(b)
    services(b)
    screen(b,r)
    cover(b,[.029,.797,.766],.491,.073,.056,p.white)
    for(const s of sides)screw(b,.029+s*.22,.797,.766,.006)
    b.decal([.029,.797,.767],.323,.054,label('WHC   /   HYGIENE','#e8e3ce','#212a33',220,37))
  })
}
