// Viewed down through the WORF rack. +Y is forward and +Z cabinward.
// The face of the replaceable scratch pane is the local depth datum.
import {warning} from './markings'
import {dots,type Spot} from './closeout'
import {Build,TAU,outline,type XYZ} from '../mesh'
import {annulus,turned} from './rings'
import {cover,metal as m,screw,studs} from './mechanical'

const both=[-1,1]

// The two 1.25-inch pressure panes and their intervening seals are seen
// edge-on through the scratch pane. One transparent surface accounts for
// the stack's combined tint, so there is no alpha sorting between panes.
function bore(b:Build,r:number){
  b.disc([0,0,-.004],r+.001,.008,0xbfd1de,'window',96)
  const pane=.03175
  for(const z of [-.015,-.015-pane-.03175]){
    turned(b,[0,0,z],[[r+.009,-pane],[r+.009,0],[r+.0009,0],[r,-.001],
      [r,-pane+.001],[r+.001,-pane]],0x414848,'metal',96)
  }
  for(const [z,t] of [[0,.015],[-.015-pane,.03175],[-.015-2*pane-.03175,.032]]){
    turned(b,[0,0,z],[[r+.009,-t],[r+.009,0],[r+.002,0],[r+.002,-t]],0x1b1a19,'rubber',96)
  }
  // Two stepped retainers with a visible reddish-brown pressure seal.
  turned(b,[0,0,0],[[.351,-.018],[.351,.008],[.347,.013],[.313,.013],[.313,-.018]],0x683932,'paint',96)
  annulus(b,[0,0,.019],.323,.279,.024,m.gun,'metal',96)
  annulus(b,[0,0,.0215],.319,.29,.005,m.silver,'machined',96)
  turned(b,[0,0,0],[[.281,-.016],[.281,.017],[.273,.017],[.27,.014],[.27,.002],
    [r+.003,.002],[r,.001],[r,-.014]],0x242021,'rubber',96)
  annulus(b,[0,0,.011],.271,r+.005,.009,0xac4b24,'paint',96)
  annulus(b,[0,0,.012],r+.008,r+.006,.004,0xdc9c62,'metal',96)
  for(let i=0;i<36;i++){
    const a=(i+.5)*TAU/36,x=.306*Math.cos(a),y=.306*Math.sin(a)
    b.disc([x,y,.022],.0074,.0023,m.tungsten,'metal',12)
    b.disc([x,y,.024],.0056,.0037,i%6===2?m.straw:m.nickel,'metal',6)
    b.detail(()=>{
      b.disc([x,y,.0259],.0029,.0008,m.black,'rubber',6)
      screw(b,.337*Math.cos(a),.337*Math.sin(a),.013,.0046)
    })
  }
  for(const a of [.78,2.62,4.92])b.at([0,0,0],()=>{
    cover(b,[0,.29,.023],.035,.009,.002,m.straw,'soft',.001)
  },[0,0,a])
}

// The protective box keeps fingers and camera clamps off the vacuum
// hose. Leave the hose and its unions visible between the standoffs.
function guard(b:Build){
  const y=.044
  b.cable([[.315,-.084,.015],[.352,-.072,.042],[.37,-.056,.054],
    [.378,-.02,.044],[.376,.075,.042],[.392,.122,.071],[.405,.172,.128]],.0084,m.nickel,'braid',22,10)
  for(const s of both){
    b.at([.358,y+s*.063,0],()=>{
      cover(b,[0,0,.024],.086,.027,.024,m.aluminum,'metal',.003)
      b.box([.027,0,.068],[.018,.026,.094],m.aluminum,'metal',.002)
      cover(b,[.004,0,.118],.092,.022,.009,m.silver,'metal',.002)
      b.detail(()=>{for(const x of [-.032,.028])screw(b,x,0,.118,.0034)})
    })
  }
  cover(b,[.338,y,.111],.064,.138,.066,m.ceramic,'paint',.006)
  cover(b,[.337,y,.118],.058,.087,.009,m.black,'rubber',.003)
  cover(b,[.337,y,.119],.037,.074,.002,m.silver,'metal',.002)
  studs(b,[.338,y,.111],.048,.11,true,.0037)
  b.at([.337,y,.12],()=>warning(b,[0,0,0],.074,'lift'),[0,0,Math.PI/2])
}

function handwheel(b:Build){
  const x=-.238,y=-.285
  b.at([x,y,0],()=>{
    cover(b,[0,0,.018],.079,.078,.035,m.aluminum,'metal')
    studs(b,[0,0,.018],.06,.058,true,.0041)
    b.disc([0,0,.028],.024,.027,m.iron,'metal',24)
    b.disc([0,0,.054],.012,.04,m.silver,'machined',20)
    annulus(b,[0,0,.056],.016,.011,.006,m.straw,'metal',20)
    b.part({name:'WORF handwheel',shade:0,pivot:[0,0,.071],axis:[0,0,1],
      angle:-2.25*TAU,shift:[0,0,0],seconds:3.2,labels:['Close lab shutter','Open lab shutter']},d=>{
      turned(d,[0,0,.071],[[.011,-.011],[.02,-.007],[.037,.001],[.041,.008],
        [.041,.023],[.037,.03],[.024,.033],[.002,.034],[.002,-.01]],0x343435,'rubber',40)
      for(let i=0;i<12;i++)d.at([0,0,0],()=>{
        d.disc([.038,0,.086],.0045,.013,m.black,'rubber',8)
      },[0,0,TAU*i/12])
      annulus(d,[0,0,.103],.036,.034,.003,m.nickel,'machined',40)
      d.disc([0,0,.105],.011,.003,m.iron,'metal',16)
      screw(d,0,0,.1065,.0065)
      d.box([0,.024,.104],[.004,.018,.002],m.ceramic,'paint')
    })
  })
}

// Sample by angle so the radiused door, flat rack and circular flange
// meet along continuous rings. The straight runs accept payload tracks.
function surround(size:number,z:number,r=.144){
  return Array.from({length:96},(_,i):XYZ=>{
    const a=TAU*i/96,x=Math.cos(a),y=Math.sin(a)
    const u=Math.abs(x),v=Math.abs(y),c=size-r
    const t=Math.min(u,v)*size<=c*Math.max(u,v)?size/Math.max(u,v):
      c*(u+v)+Math.sqrt(Math.max(0,r*r-c*c*(u-v)**2))
    return [t*x,t*y,z]
  })
}

function bench(b:Build){
  const rail=0x393d41,lining=0x222428
  for(const s of both){
    // Black anodized slides along the sides of the optical bench.
    b.at([s*.418,0,-.313],()=>{
      for(const y of [-.235,-.079,.079,.235]){
        cover(b,[0,y,.008],.666,.034,.016,rail,'metal',.004)
        for(const j of both)b.box([0,y+.015*j,.01],[.659,.006,.009],m.iron,'metal')
        b.detail(()=>{
          dots(b,Array.from({length:17},(_,i)=>[(i-8)*.037,y]),.0084,.0056,m.black)
          for(const x of [-.32,.32])screw(b,x,y,.008,.0038)
        })
      }
      b.box([0,0,.006],[.719,.024,.012],0x353638,'metal')
    },[0,-s*Math.PI/2,0])
    b.at([0,s*.419,-.316],()=>{
      if(s===1){
        cover(b,[0,0,.002],.541,.783,.009,0x3a3c3d,'metal')
        b.detail(()=>{
          const at:Spot[]=[]
          for(let i=-4;i<=4;i++)for(let j=-6;j<=6;j++)at.push([i*.058,j*.058])
          dots(b,at,.0026,.0037,m.nickel,'metal')
          dots(b,at,.003,.0024,m.black)
        })
      }else{
        // Open cells in the lower shelf, two front couplings and a loop
        // of jumper cable. The wells recede below the leading edges.
        b.box([0,0,0],[.55,.767,.008],0x131415,'rubber')
        for(let i=-5;i<=5;i++)b.box([i*.051,0,.016],[.004,.725,.026],rail,'metal')
        for(let i=-7;i<=7;i++)b.box([0,i*.051,.016],[.512,.004,.027],rail,'metal')
        cover(b,[.051,.101,.033],.145,.094,.024,lining,'metal')
        for(const x of [.021,.081]){
          b.disc([x,.101,.043],.018,.026,m.nickel,'metal',6)
          b.disc([x,.101,.062],.015,.017,m.gun,'metal',18)
          annulus(b,[x,.101,.073],.016,.01,.007,m.silver,'machined',18)
        }
        b.cable([[.021,.101,.075],[.03,.111,.123],[.07,.102,.119],[.081,.101,.075]],.005,m.aluminum,'braid',16,8)
      }
      b.box([0,.339*s,.029],[.543,.028,.061],lining,'metal')
      for(const x of [-.249,.249])b.disc([x,.339*s,.06],.008,.003,m.nickel,'machined',6)
    },[s*Math.PI/2,0,0])
  }
  // A slack thermal lead and its taped splice pass behind the slides
  // on the side opposite the hose guard.
  b.cable([[-.387,.164,-.858],[-.374,.187,-.811],[-.376,.199,-.755],[-.398,.213,-.707],
    [-.411,.219,-.647]],.022,0xbc4c28,'braid',21,12)
  b.rod([-.375,.193,-.793],[-.374,.197,-.774],.024,rail,'rubber',20)
  for(const s of both){
    b.box([-.399,.197,-.733+s*.085],[.04,.081,.028],0x575756,'metal',.004)
    b.disc([-.393,.184,-.717+s*.085],.005,.006,m.nickel,'metal',6)
  }
}

export function labOpening(b:Build,w:number,h:number,depth:number,radius:number){
  const outside=surround(.48,0,.188)
  b.strip(outline(.5*w,.5*h,0,0,96),outside,0xd1d3ce)
  b.strip(outside,surround(.48,.141,.188),0x202226,'soft')
  b.strip(surround(.48,.141,.188),surround(.471,.151,.18),0x18191b,'soft')
  b.strip(surround(.471,.151,.18),surround(.467,.154,.177),m.aluminum,'metal')
  b.strip(surround(.467,.154,.177),surround(.425,.154,.144),m.ceramic)
  b.loft([surround(.425,.154),surround(.422,.155),surround(.414,.158,.136),
    surround(.408,.154,.13),surround(.405,.147,.127),surround(.405,.14,.127)],m.seal,'rubber')
  b.strip(surround(.405,.14,.127),surround(.423,.121),m.black,'rubber')
  b.strip(surround(.423,.121),surround(.416,-depth+.174),0x26282a,'rubber')
  b.strip(surround(.416,-depth+.174),surround(.415,-depth),0x5b5a44,'metal')
  b.strip(surround(.415,-depth),outline(.341,.341,-depth,1,96),0x636249,'metal')
  b.fitting('WORF optical bench',[0,0,0],.96,.96,()=>{
    for(let i=0;i<4;i++)b.at([0,0,0],()=>{
      for(const x of [-.219,.219]){
        annulus(b,[x,.446,.157],.014,.008,.004,m.nickel,'machined',18)
        b.disc([x,.446,.156],.008,.003,m.black,'metal',8)
        for(const s of both)b.disc([x+.017*s,.446,.155],.0023,.0027,m.gun,'metal',7)
      }
      for(const x of [-.077,.077])screw(b,x,.446,.154,.0054)
    },[0,0,i*Math.PI/2])
    bench(b)
  })
  b.fitting('Lab window mount',[0,0,-depth],.824,.824,()=>{
    bore(b,radius)
    guard(b)
    handwheel(b)
  })
}
