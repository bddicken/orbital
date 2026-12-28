import {CatmullRomCurve3,Vector3} from 'three'
import {feed} from '../../../src/station/lab-feed'
import {Build,Random,TAU,palette as p,V,Z,type XYZ} from '../mesh'
import {label} from '../atlas'
import {frame} from '../labs'
import {controls} from './controls'
import {line} from './lines'
import {cover,metal as m,screw,studs} from './mechanical'
import {crewPatch} from './patches'
import {annulus,turned} from './rings'
import {belt} from './run-belt'
import {write} from './thread'

const sides=[-1,1],deck=.272,blue=0x237bb5,post=.384,front=-.548
// The extended rail leaves the WRS 1 cover visible from the aisle.
const rail=deck+.799

// The whole treadmill floats on isolators in the rack. The outer seat
// tracks, cable loom and rack labels stay on the stationary structure.
function deckPlates(b:Build){
  cover(b,[0,0,.19],1.074,1.716,.118,0x4f5252,'metal',.014)
  for(const s of sides){
    const x=.391*s
    b.box([x,0,.222],[.301,1.706,.071],m.gun,'metal')
    cover(b,[x,0,deck-.001],.299,1.704,.019,0xbcbcb5,'metal',.005)
    cover(b,[x-.089*s,0,deck],.121,1.316,.017,0xc9cac4,'metal',.003)
    b.box([s*.241,0,.253],[.005,1.312,.033],m.nickel,'metal')
    b.box([s*.362,0,deck],[.0015,1.313,.0008],m.tungsten,'metal')
    b.box([s*.533,0,.269],[.013,1.69,.009],p.alum,'metal')
    for(let i=-5;i<=5;i++){
      const y=.119*i
      if(i!==-5)b.box([s*.432,y,deck+.0007],[.054,.028,.0037],i%3?p.cream:0xc8c5b7,'soft')
      b.detail(()=>{
        screw(b,s*.518,y,deck-.001,.0042)
        if(i!==0&&i%2===0)screw(b,s*.254,y,deck,.0031)
      })
    }
    for(const j of sides){
      const y=j*.751
      // The stationary lip bridges the slats with a narrow black reveal.
      b.box([0,y,.22],[.482,.209,.043],m.iron,'metal')
      b.box([0,j*.815,.248],[.484,.078,.038],p.dark,'metal')
      cover(b,[0,y,deck+.001],.481,.206,.009,m.aluminum,'metal',.004)
      b.box([0,j*.658,.273],[.465,.008,.002],m.silver,'metal')
      for(const k of sides){
        const x=k*.22
        b.detail(()=>screw(b,x,y+j*.068,deck+.001,.0051))
        b.box([x,j*.687,deck+.002],[.031,.024,.003],m.tape,'soft')
      }
      // Bump stop and keeper in the gap between the two frames.
      b.disc([s*.577,j*.685,.106],.026,.09,m.iron,'rubber',12)
      b.disc([s*.577,j*.685,.154],.027,.016,m.aluminum,'metal',12)
      b.disc([s*.577,j*.685,.165],.016,.009,m.tungsten,'metal',10)
      b.box([s*.56,j*.685,.142],[.072,.038,.012],m.nickel,'metal')
      cover(b,[s*.491,j*.736,deck+.002],.073,.145,.006,m.aluminum,'metal',.004)
      studs(b,[s*.491,j*.736,deck+.002],.048,.118,true,.0047)
    }
    // Blue handholds down each side of the deck (ISS074-E-0792349).
    const grip=s*.496
    b.rod([grip,-.303,.319],[grip,.303,.319],.0148,blue,'anodized',14)
    for(const end of sides){
      const y=.306*end
      cover(b,[grip,y,.277],.039,.046,.008,m.nickel,'metal',.004)
      cover(b,[grip,y,.321],.025,.016,.046,m.aluminum,'metal',.003)
      b.rod([grip,y-.011,.319],[grip,y+.011,.319],.0176,m.silver,'machined',12)
      b.rod([grip,y+end*.01,.319],[grip,y+end*.012,.319],.008,m.iron,'metal',7)
      studs(b,[grip,y,.277],.024,.031,true,.0031)
    }
  }
  crewPatch(b,[.363,.76,.272],.098,9,.05)
  cover(b,[.063,.761,.277],.294,.057,.0055,p.white)
  b.decal([.063,.761,.2776],.282,.049,label('T2   •   TREADMILL','#e6e5df','#192a35',224,40))
}

// Gathered fabric around the slack restraint. Each pleat turns a little
// around the cord before the sleeve narrows into the bound end.
function sleeve(b:Build,path:XYZ[],side:number){
  const curve=new CatmullRomCurve3(path.map(V))
  const pleats=Math.round(curve.getLength()/.0197),n=pleats*4
  const axis=curve.computeFrenetFrames(n,false)
  const rows:XYZ[][]=[]
  for(let i=0;i<=n;i++){
    const t=i/n,point=curve.getPointAt(t)
    const f=Math.min(1,Math.min(t,1-t)*12)
    const a=axis.normals[i],d=axis.binormals[i]
    const row:XYZ[]=[]
    for(let j=0;j<11;j++){
      const theta=j*TAU/11
      const wrinkle=.7*Math.sin(3*theta-26*t)+1.36*Math.sin(theta+side*19*t)+.67*Math.cos(34*t)
      const fold=Math.cos(t*TAU*pleats+wrinkle+1.07*Math.sin(i*.284))
      const radius=.013+f*(.022+.0062*fold+.0041*Math.sin(4*theta+t*22))
      row.push(point.clone().addScaledVector(a,radius*Math.cos(theta)).addScaledVector(d,radius*.78*Math.sin(theta)).toArray())
    }
    rows.push(row)
  }
  b.detail(()=>{
    // Piped lengthwise seam and the two webbing hems.
    b.cable(rows.map(row=>row[5]),.00165,0xcec8b7,'soft',n,4)
    for(const i of [3,n-3])b.cable([...rows[i],rows[i][0]],.002,0xd5ceba,'soft',15,5)
  })
  b.lining(rows,0xebe5d8,'soft',{cuts:[0,5],stitched:true})
  for(const t of [0,1]){
    const at=curve.getPointAt(t),v=curve.getTangentAt(t).multiplyScalar(t?1:-1)
    const along=(z:number):XYZ=>at.clone().addScaledVector(v,z).toArray()
    b.rod(along(-.013),along(.005),.018,m.tape,'soft',11)
    b.rod(along(.005),along(.022),.008,p.dark,'rubber',9)
    b.rod(along(.009),along(.023),.0097,m.nickel,'metal',8)
  }
}

// The lower swivel and the spring hook stowed on the blue handhold.
function restraint(b:Build,s:number){
  const x=s*.324,y=s<0?.091:-.034,dir=s<0?-1:1,end=s<0?-.271:.249
  cover(b,[x,y,.278],.053,.084,.008,m.nickel,'metal',.005)
  b.disc([x,y,.282],.021,.009,m.iron,'metal',12)
  b.disc([x,y,.289],.016,.009,m.silver,'metal',12)
  for(const j of sides)b.detail(()=>screw(b,x,y+.032*j,.278))
  b.at([x,y,.306],()=>b.hoop([0,0,0],.016,.0045,p.silver,'machined',14),[Math.PI/2,0,0])
  // Keep the jaws, captive pin and barrel of each link exposed above
  // the fabric. The parked hook hangs over the rail without entering it.
  const tip:XYZ=[x,y+dir*.052,.372]
  b.cable([[x,y-dir*.008,.32],[x,y,.304],[x,y+dir*.017,.315],[x,y+dir*.043,.35],
    tip,[x,y+dir*.017,.358],[x,y-dir*.008,.32]],.0039,m.silver,'metal',14)
  b.rod([x,y+dir*.011,.348],tip,.0065,0xa4894e,'metal',9)
  const hook=s*.496
  b.cable([[hook-s*.022,end,.322],[hook-s*.014,end,.297],[hook+s*.018,end,.301],[hook+s*.025,end,.34],
    [hook+s*.005,end-dir*.033,.373],[hook-s*.016,end-dir*.038,.369],[hook-s*.023,end,.322]],.0045,m.silver,'metal',18)
  b.rod([hook-s*.022,end,.323],[hook-s*.016,end-dir*.032,.361],.0069,0xaf9863,'metal',9)
  b.rod([hook,end-dir*.032,.37],[hook-s*.021,end-dir*.053,.388],.008,m.iron,'metal',9)
  const start:XYZ=[x+s*.007,y+dir*.07,.389]
  sleeve(b,[start,[x+s*.024,y+dir*.103,.418],[s*.406,(y+end)*.45,.451+.011*s],
    [s*.439,end-dir*.098,.419],[s*.464,end-dir*.066,.399]],s)
}

// Telescoping support, draw latch, locking screw and crossbar socket.
function handrail(b:Build){
  for(const s of sides){
    const x=s*post
    cover(b,[x,front,.284],.092,.11,.014,m.nickel,'metal',.009)
    studs(b,[x,front,.284],.068,.086,true,.005)
    b.disc([x,front,.321],.034,.079,m.aluminum,'machined',16)
    annulus(b,[x,front,.367],.035,.02,.012,m.silver,'machined',16)
    b.disc([x,front,.631],.02,.551,0xd4d3ce,'metal',20)
    b.disc([x,front,.902],.026,.093,0xc4c3bc,'metal',14)
    b.disc([x,front,.857],.027,.01,m.silver,'machined',14)
    b.rod([x,front,.93],[x,front,rail-.023],.021,m.nickel,'metal',14)
    cover(b,[x,front,rail+.029],.067,.061,.073,p.silver,'metal',.007)
    b.rod([x-.033,front,rail],[x+.033,front,rail],.031,0xb5babc,'machined',14)
    b.rod([x+s*.033,front,rail],[x+s*.035,front,rail],.024,m.nickel,'metal')
    b.rod([x,front+.024,.937],[x,front+.056,.937],.009,m.iron,'metal')
    b.rod([x,front+.042,.937],[x,front+.059,.937],.017,0x194970,'polymer',9)
    b.detail(()=>{
      // The toggle pulls the tube into its socket at the deck.
      b.box([x,front+.033,.328],[.027,.008,.069],m.nickel,'metal')
      b.rod([x-.017,front+.04,.34],[x+.017,front+.04,.34],.0061,m.silver)
      b.box([x,front+.044,.321],[.016,.007,.04],m.iron,'metal')
      for(const end of sides){
        b.box([x+end*.01,front+.042,.31],[.003,.004,.038],m.aluminum,'metal')
        b.rod([x+end*.014,front+.028,rail],[x+end*.014,front+.033,rail],.0046,m.iron,'metal',7)
      }
      b.rod([x-.012,front+.041,.292],[x+.012,front+.041,.292],.0026,m.silver)
      for(let j=0;j<3;j++)b.rod([x,front+.019,.964+j*.027],[x,front+.0215,.964+j*.027],.0032,m.iron,'metal',6)
    })
  }
  b.rod([-.36,front,rail],[.36,front,rail],.021,m.nickel,'machined',18)
  b.rod([-.267,front,rail],[.176,front,rail],.022,0xd2d1cc,'metal',18)
  for(const x of [-.262,-.225,.17,.34]){
    b.rod([x-.008,front,rail],[x+.008,front,rail],.0245,m.silver,'machined',14)
    b.rod([x-.006,front,rail],[x-.004,front,rail],.0249,m.iron,'metal',14)
  }
}

function consoleUnit(b:Build){
  // The display folds away on a separate pedestal at the head of the
  // belt. Its face points up towards the runner, clearing the crossbar.
  const y=-.8
  cover(b,[0,y,.286],.088,.085,.015,m.iron,'metal',.007)
  studs(b,[0,y,.286],.063,.062,true)
  b.disc([0,y,.591],.023,.616,m.aluminum,'machined',16)
  b.disc([0,y,1.04],.019,.36,m.nickel,'metal',14)
  for(const z of [.316,.868])b.disc([0,y,z],.032,.06,p.silver,'machined',14)
  b.rod([-.064,y,1.214],[.064,y,1.214],.031,m.tungsten,'metal',14)
  for(const s of sides){
    b.rod([s*.054,y,1.214],[s*.071,y,1.214],.033,m.aluminum,'machined',14)
    b.rod([s*.071,y,1.214],[s*.078,y,1.214],.016,m.iron,'metal',6)
  }
  line(b,[[.187,-.784,.286],[.181,-.793,.336],[.073,-.823,.419],[.043,-.828,.47],[.035,-.822,.564],[.034,-.822,.758],[.038,-.828,.88],
    [.037,-.827,.962],[.08,-.836,1.092],[.119,-.803,1.134],[.132,-.78,1.161]],
    .0067,{jacket:'braid',color:0x303436,ties:[.336,.624,.771],sleeves:[[.136,.033,p.white]]})
  for(const z of [.553,.742,.924]){
    b.disc([0,y,z],z<.9?.025:.021,.009,p.dark,'rubber',12)
    b.rod([.009,y-.006,z],[.041,y-.026,z],.006,p.dark,'rubber',8)
  }
  const normal=new Vector3(0,.97,.248).normalize()
  b.face([0,-.737,1.23],normal,Z,()=>{
    cover(b,[0,0,-.028],.213,.146,.037,m.iron,'metal',.012)
    cover(b,[0,0,-.007],.396,.274,.034,0x4d5152,'polymer',.018)
    cover(b,[0,0,.001],.401,.281,.024,0x252b2f,'rubber',.017)
    cover(b,[0,0,.002],.383,.263,.01,0xd2cfc1,'paint',.012)
    const x=.019
    cover(b,[x,0,.0035],.329,.249,.005,0x111719,'rubber',.005)
    b.display([x,0,.005],.316,.237,feed.treadmill)
    // Removable magnet and its stowed tether to the left of the display.
    b.box([-.168,.065,.008],[.053,.046,.014],m.iron,'rubber')
    cover(b,[-.168,.065,.022],.048,.035,.013,0xd25331,'polymer',.004)
    b.disc([-.168,.065,.024],.005,.004,m.silver,'metal',8)
    b.cable([[-.168,.065,.027],[-.191,.044,.041],[-.213,-.007,.052],[-.216,-.118,.037],
      [-.196,-.151,.035],[-.167,-.148,.014],[-.163,-.106,.009]],.0028,0xb05b38,'soft',21)
    b.box([-.163,-.099,.007],[.036,.018,.01],m.nickel,'metal')
    for(const dy of [-.018,-.061]){
      b.disc([-.166,dy,.005],.012,.006,m.tungsten,'metal',12)
      b.disc([-.166,dy,.01],.009,.006,p.rubber,'rubber',10)
    }
    b.detail(()=>{
      write(b,[-.167,.106,.0025],.012,'T2',p.dark,{lift:.00016})
      write(b,[-.167,.032,.0025],.0066,'STOP',0x87341f,{lift:.00016})
      for(const s of sides){
        screw(b,.187,s*.123,.002,.0036)
        screw(b,-.184,s*.12,.002,.0036)
        b.rod([-.081,-.127*s,-.048],[.081,-.127*s,-.048],.005,m.nickel,'metal')
        for(let i=-6;i<=6;i++)b.box([i*.019,s*.103,-.041],[.009,.027,.002],m.gun,'rubber')
      }
    })
  })
}

export function treadmill(b:Build,r:Random,w:number,h:number){
  frame(b,w,h,'T2   /   COLBERT','NOD3 F5')
  b.fitting('T2 treadmill',[0,0,0],w,h,()=>{
    deckPlates(b)
    belt(b)
    for(const s of sides)restraint(b,s)
    handrail(b)
    consoleUnit(b)
    cover(b,[-.324,-.758,.295],.184,.121,.026,p.cream)
    controls(b,[-.324,-.758,.295],.17,.11,5)
    cover(b,[.186,-.786,.285],.074,.068,.013,p.gray,'metal')
    turned(b,[.187,-.784,.285],[[.021,0],[.021,.014],[.012,.018],[.008,.018],[.008,0]],m.nickel,'metal',12)
    b.disc([.187,-.784,.309],.01,.016,m.iron,'rubber',10)
  })
  b.fitting('T2 utilities',[0,0,0],w,h,()=>services(b,r))
}

// Two jumper lines run down the stationary side channel. Its clips leave
// a gap next to the bump stops on the isolated frame.
function services(b:Build,r:Random){
  for(const s of sides){
    const x=-.581+s*.016
    const guide:XYZ[]=[[x,-.907,.151]]
    const lateral=r.range(-.006,.006)
    for(let i=0;i<6;i++)guide.push([x+r.range(-.004,.004)+lateral*Math.cos(i),
      (i-2.5)*.277,.222+r.range(-.019,.012)])
    guide.push([x,.907,.151])
    const jacket=s<0?'braid':'insulation'
    line(b,guide,.011,{jacket,color:s<0?0xc1c2ba:0x3c4144,
      sleeves:[[.117,.065,m.ceramic],[.851,.063,m.ceramic]],ties:[.241,.64]})
  }
  for(const s of sides){
    cover(b,[-.581,s*.909,.155],.072,.055,.034,m.tungsten,'metal',.004)
    for(const x of [-.597,-.565])b.disc([x,s*.907,.159],.014,.013,m.nickel,'metal',8)
  }
  for(let i=-1;i<=1;i++){
    const y=i*.49
    b.box([-.581,y,.174],[.078,.019,.019],m.iron,'metal')
    for(const x of [-.617,-.545])b.box([x,y,.216],[.006,.018,.077],m.nickel,'metal')
    b.box([-.581,y,.256],[.077,.018,.008],m.bone,'soft')
    b.detail(()=>screw(b,-.615,y,.26))
  }
  // Fluid connections and insulated return in the open seat-track gap.
  for(const s of sides){
    const x=.584,y=s*.764
    cover(b,[x,y,.228],.06,.084,.151,m.nickel,'metal')
    b.rod([x,y,.234],[x,y-s*.064,.234],.021,m.silver,'machined',12)
    for(const d of [0,.053])b.rod([x,y-s*d,.234],[x,y-s*(d+.014),.234],.025,m.nickel,'metal',6)
    b.rod([x,y-s*.068,.234],[x,y-s*.091,.234],.0175,s>0?0xce6534:blue,'metal',11)
    b.detail(()=>screw(b,x,y+s*.029,.228))
  }
  line(b,[[.584,-.68,.234],[.581,-.558,.208],[.568,-.421,.16],[.558,-.35,.15],[.558,-.231,.161],[.568,-.167,.171],
    [.582,.089,.197],[.601,.393,.218],[.584,.68,.234]],.013,{jacket:'braid',
    color:m.tungsten,ties:[.125,.336,.651,.87],sleeves:[[.15,.054,p.white],[.798,.048,p.cream]]})
  // The coiled lead stays clear of the blue grip. Tie the turns to the
  // fixed rail at both ends, returning the outer turn to the socket.
  const coil:XYZ[]=[[.604,-.281,.239],[.581,-.33,.316],[.521,-.372,.329]]
  for(let j=0;j<6;j++){
    const d=r.range(.044,.053)
    for(let i=0;i<14;i++){
      const angle=i*TAU/14
      coil.push([.519-d*Math.sin(angle),-.446+.072*Math.cos(angle),.32+.006*(j+i/14)])
    }
  }
  coil.push([.516,-.374,.357],[.545,-.378,.357],[.596,-.352,.317],[.607,-.309,.242])
  b.cable(coil,.0032,p.rubber,'rubber',98,5)
  for(const y of [-.374,-.518]){
    cover(b,[.518,y,.357],.017,.025,.043,m.gun,'rubber',.003)
    b.box([.518,y,.294],[.023,.017,.049],m.nickel,'metal')
  }
  b.box([.596,-.295,.148],[.042,.063,.075],m.iron,'metal')
  cover(b,[.597,-.295,.248],.042,.067,.066,m.tungsten,'metal')
  for(const y of [-.281,-.309])b.disc([.605,y,.253],.01,.016,m.nickel,'metal',9)
}
