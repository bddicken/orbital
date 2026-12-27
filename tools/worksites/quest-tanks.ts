// High-pressure gas tank blankets. The centre of the label plate in the
// source assembly is a much better datum than the perimeter of the old
// faceted covers. In this frame all the handholds and their feet coincide.
import {Blanket,cloth,tapeFinish} from './blanket'
import {Fixture,Worksite,tau,aluminum,silver,steel,brass,type XYZ} from './machine'
import {tanks,pads} from '../exterior/quest-mounts'

// The end cover gathers over a much smaller fitting. The folds run from
// the four corners to the crown, pulled in along two sides and puckered
// where the cloth changes direction. The skirt rolls over a sewn hem.
function boot(b:Fixture,seed:number){
  const section=[
    [.343,-.053,0],[.343,.008,0],[.34,.017,.04],[.326,.018,.08],
    [.321,.025,.19],[.309,.066,.6],[.279,.106,.85],[.256,.169,1],
    [.214,.202,1],[.189,.228,1],[.159,.243,1],[.117,.257,.97],
    [.087,.264,.94],[.055,.268,.91],[.019,.271,.9],
  ]
  const phase=seed*2.33
  const rows=section.map(([radius,z,tension])=>Array.from({length:44},(_,j):XYZ=>{
    // Crumple the skirt in oblique, irregular folds. The crown lies
    // across the end of the fitting and has no drawstring at its centre.
    const a=tau*j/44
    const u=Math.cos(a),v=Math.sin(a)
    const k=(u**8+v**8)**(-1/8)
    const x=u*k*radius,y=v*k*radius
    const dent=(q:number)=>Math.exp(-q*q)
    const flank=dent((z-.145)/.123)*tension*Math.min(1,radius/.136)
    const pleat=dent((x+.32*y+.051*Math.sin(phase)-.071)/.042)+
      dent((y-.58*x+.095*Math.cos(phase)+.053)/.036)
    const crush=.03*Math.sin(5*a+phase+z*11)+.019*Math.sin(9*a+z*19-phase)
    const dr=flank*(crush-.045*pleat)
    const shift=.046*Math.sin(phase)*z/.3
    const sag=.026*Math.sin(17*x-5*y+phase)+.014*Math.sin(23*y+11*x-phase)
    return [x+dr*u+shift,y+dr*v+.609-.093*z,z+tension*(sag-.041*pleat)]
  }))
  b.loft(rows,row=>row<3?0xd3d0c8:row===3?0xc4c0b3:cloth,'soft',undefined,cloth)
  b.detail(()=>{
    b.box([0,.27,.017],[.039,.023,.006],0x95704c,'soft')
    for(const s of [-1,1]){
      b.box([s*.285,.282,.012],[.048,.019,.016],0xc5bead,'soft')
      b.stud([s*.285,.282,.02],.006,.003,brass)
    }
  })
}

function face(b:Fixture,label:string){
  b.panel([0,0,-.011],[.705,.424,.041],0xd4d1c7,.016,.004,'soft')
  const width=label.length>7?.54:.347
  b.panel([0,-.012,.01],[width+.026,.103,.008],0xe0dbcc,.007,.001,'soft')
  b.tag([0,-.012,.0145],width,.093,label,'tank')
  b.detail(()=>{
    // Lifting tabs and the stiffened flap beneath the glove pull.
    for(const s of [-1,1]){
      b.at([s*.246,.174,.011],()=>{
        b.box([0,0,0],[.104,.035,.007],0xb5ad95,'soft')
        b.tube([[-.038,0,.002],[-.038,0,.035],[.025,0,.035],[.038,0,.001]],
          .0055,0xddd9d0,.011,'braid',7)
      })
      b.panel([s*.329,-.159,.009],[.041,.061,.011],0xb4a896,.004,.001,'anodized')
      for(const y of [-.176,-.143])b.stud([s*.329,y,.0145],.006,.006,steel)
      b.box([s*.326,-.158,.019],[.009,.025,.011],aluminum,'metal')
      for(const y of [-.048,.024])b.stud([s*(width*.5+.006),y,.014],.004,.003,brass)
    }
  })
}

function cover(b:Fixture,seed:number){
  const center=.323,mid=-.827
  const wrap=new Blanket({
    size:[1.264,1.246,1.63],round:.037,puff:.009,crease:.016,seed,step:.072,
    seams:[[-.246,.246],[-.35,.237],[-.63,.161,.691]],
    warp:p=>{
      // Relieve the two upper corners at 45 degrees. Keep X + Y
      // constant across both halves of each slope, including the seam.
      const pull=Math.max(0,Math.abs(p.x)-.246)*Math.max(0,p.y-.237)/(.386*2)
      p.x-=Math.sign(p.x)*pull
      p.y-=pull
      // Fold the lower hem back, clear of the short circumferential rails.
      if(p.y<-.49)p.z-=Math.max(0,p.z-.652)*(-.49-p.y)*3.7
    },
  })
  b.at([0,center,mid],()=>{
    wrap.draw(b)
    b.detail(()=>{
      for(const side of [-1,1]){
        for(const seam of [-.63,.161,.691])wrap.tape(b,0,side,'u',seam,-.57,.57,.019,0xd1cec5)
        for(const y of [-.35,.237])wrap.tape(b,0,side,'v',y,-.766,.768,.022)
        for(const y of [-.277,-.063,.105,.402])for(const z of [-.517,-.284,-.062,.234,.507]){
          wrap.on(b,0,side,y,z,()=>button(b))
        }
        for(const x of [-.246,.246])wrap.tape(b,2,side,'v',x,-.5,.544,.021)
        for(const z of [-.53,-.139,.218,.496])wrap.on(b,1,1,z,side*.177,()=>button(b))
        wrap.seat(b,0,side,-.258,.512,()=>{
          b.box([0,0,-.006],[.194,.065,.015],0xb49a68,'soft')
          b.box([0,0,.0016],[.18,.006,.002],0x957747,'soft')
        })
      }
      for(const z of [-.63,.161,.691])wrap.tape(b,1,1,'v',z,-.567,.567,.019,0xd1cec5)
      for(const x of [-.246,.246])wrap.tape(b,1,1,'u',x,-.761,.767,.021)
      reinforcements(b,wrap)
    })
  })
  // Rigid bearing patches let a pedestal bridge the folds in the insulation.
  for(const pad of pads)b.local(pad,()=>b.panel([0,0,-.0135],[.079,.078,.027],0xcecabd,.011,.003,'soft'))
  for(const side of [-1,1])for(const z of [-.43,-1.42]){
    // Launch and on-orbit restraint shoes between blanket and barrel.
    b.at([side*.463,-.296,z],()=>{
      b.panel([0,0,0],[.26,.14,.166],0xb4b2a8,.023,.006,'metal')
      b.rod([-.116,0,0],[.116,0,0],.056,steel,'metal',12)
      b.detail(()=>b.rod([-.151,0,0],[.151,0,0],.026,silver,'machined',8))
    })
  }
}

function reinforcements(b:Fixture,wrap:Blanket){
  for(const z of [-.482,.436]){
    wrap.seat(b,1,1,z,0,()=>{
      b.box([0,0,-.005],[.142,.146,.015],0xd4d0c7,'soft')
      b.box([0,0,.003],[.124,.128,.003],0xdedbd2,'soft')
      b.stud([0,.053,.0045],.007,.003,steel)
    })
  }
}

function button(b:Fixture){
  b.turn([0,0,0],[[.011,-.007],[.011,.002],[.009,.003],[.005,.003],[0,.001]],0x928d82,8,tapeFinish)
}

export function gasTanks(){
  const site=new Worksite('Quest gas tanks')
  for(const [i,{frame,label}] of tanks.entries()){
    site.add(1,b=>b.local(frame,()=>{
      cover(b,23+i)
      face(b,label)
      boot(b,5+i)
    }))
  }
  return site
}
