import {Build,TAU,V,Z,type Paint,type XYZ} from '../mesh'
import {cover,led,metal as m,vent} from './mechanical'
import {dot,rivet as screw} from './fasteners'
import {line,loops} from './lines'
import {legend,stock,warning} from './markings'
import {port,toggle,dataSocket,type Socket} from './ports'
import {polygon,stamp} from './punch'
import {annulus} from './rings'
import {sheet} from './flexible'

// Photographs of the airlock in use show warm grey spun metal, white
// harnesses laced with green cord around the dome joint, and boxes on
// seat tracks with their connectors turned towards the hatch.
const pair=[-1,1],lace=0x2f6e68,wrap=0xe4e2d8,unit=0x8b8a83,champagne=0xc7c0a6
const radial=(a:number,r:number,z:number):XYZ=>[Math.cos(a)*r,Math.sin(a)*r,z]

export function seatTrack(b:Build,length:number,name:string){
  b.box([0,0,.006],[.033,length,.012],0x8f897c,'metal')
  for(const s of pair)b.box([s*.0115,0,.014],[.008,length,.008],0xa39d8f,'metal')
  b.fitting('Seat track',[0,0,.018],.05,length,()=>b.detail(()=>{
    // The slot opens into a round recess at every inch pitch.
    for(let y=-length/2+.02;y<length/2-.01;y+=.0254)dot(b,0,y,-.0035,.0088,0x2c2a28)
    cover(b,[.029,length*.34,-.0125],.038,.065,.0044,0x9f9786,'metal',.004)
    for(const s of pair)screw(b,.021,length*.34+s*.02,-.0125,.0032)
    b.at([.036,length*.34,-.0118],()=>legend(b,[0,0,0],.052,.0125,name),[0,0,Math.PI/2])
  }))
}

const tieStops=(length:number,step=.085)=>{
  const n=Math.max(1,Math.round(length/step))
  return Array.from({length:n},(_,i)=>(i+.5)/n)
}
const span=(path:XYZ[])=>path.slice(1).reduce((d,p,i)=>d+V(p).distanceTo(V(path[i])),0)
function harness(b:Build,path:XYZ[],r:number,color:Paint=wrap,step=.085){
  line(b,path,r,{jacket:'fabric',color,tie:lace,ties:tieStops(span(path),step)})
}
function shellPlug(b:Build,p:XYZ,d:XYZ,r:number,blue=false){
  const l=Math.hypot(...d),at=(t:number):XYZ=>[p[0]+d[0]/l*t,p[1]+d[1]/l*t,p[2]+d[2]/l*t]
  b.rod(at(0),at(r*2.6),r,m.nickel,'metal',12)
  b.rod(at(r*.5),at(r*1.3),r*1.16,blue?0x2b6aa3:m.tungsten,'metal',12)
  b.rod(at(r*2.4),at(r*4),r*.74,0x8b8578,'metal',10)
}

export interface Unit {w:number;l:number;d:number;name:string;serial:number;face:Socket[];switches?:boolean;silver?:boolean}
export function avionics(b:Build,o:Unit){
  const {w,l,d}=o,end=-l/2,slope=.085
  for(const s of pair)b.box([s*w*.33,0,.008],[.05,l+.1,.024],0x77746c,'metal',.003)
  cover(b,[0,0,d],w,l,d-.018,unit,'metal',.016)
  if(o.silver)cover(b,[0,l*.2,d+.034],w*.84,l*.42,.036,0xc3c2ba,'metal',.022)
  // Sloped connector panel at the end nearest the hatch.
  const top:XYZ[]=[[-w/2+.004,end,d-.006],[w/2-.004,end,d-.006]],low:XYZ[]=[[-w/2+.004,end-slope,.034],[w/2-.004,end-slope,.034]]
  b.quad(low[0],low[1],top[1],top[0],0xb8b5aa,'metal')
  for(const s of [0,1]){
    const foot:XYZ=[top[s][0],end,.034]
    if(s)b.quad(low[s],foot,top[s],top[s],0x9c998f,'metal')
    else b.quad(foot,low[s],top[s],top[s],0x9c998f,'metal')
  }
  b.fitting(o.name,[0,0,d],w,l,()=>{
    b.detail(()=>{
      const n=Math.round(l/.075),k=Math.round(w/.075)
      cover(b,[0,0,.0022],w-.02,l-.02,.003,0x94938b,'metal',.012)
      for(const s of pair){
        for(let i=0;i<=n;i++)screw(b,s*(w/2-.018),(i/n-.5)*(l-.036),.0022,.0042)
        for(let i=1;i<k;i++)screw(b,(i/k-.5)*(w-.036),s*(l/2-.018),.0022,.0042)
      }
      legend(b,[-w*.1,-l*(o.silver?.26:.05),.0028],Math.min(.2,w*.6),.026,o.name.toUpperCase(),'foil')
      if(o.serial%2)legend(b,[-w*.24,l*.12,.0028],.09,.018,'NANORACKS','light')
      stock(b,[w*.2,-l*(o.silver?.4:.22),.0028],Math.min(.1,w*.3),o.serial)
      legend(b,[-w*.2,-l*(o.silver?.4:.22),.0028],.085,.015,'S/N  '+(1001+o.serial),'foil')
      if(o.silver){
        legend(b,[0,l*.2,.0346],.13,.026,'28 VDC  OUTPUT','foil')
        for(const s of pair)for(const t of pair)screw(b,s*w*.38,l*(.2+t*.17),.034,.005)
      }else if(o.serial%2)warning(b,[w*.17,l*.3,.0028],.09,'power')
      else vent(b,[0,l*.31,.0022],w*.6,l*.16,true)
    })
  })
  // The local up axis runs from the low lip to the top edge. Use
  // the slope of this case, including the shallower data units.
  const dy=top[0][1]-low[0][1],dz=top[0][2]-low[0][2],L=Math.hypot(dy,dz),tilt=Math.atan2(dz,dy)
  b.at([0,end-dy/2,.034+dz/2],()=>{
    b.fitting('Connector panel',[0,0,0],w,L,()=>{
      const n=o.face.length,row=L>.12?L*.19:0
      for(const [i,type] of o.face.entries()){
        const x=((i+.5)/n-.5)*(w-.04)
        port(b,[x,row,0],Math.min(.0155,w/n*.24),type,i%2?1:-1)
        b.detail(()=>legend(b,[x,row+(row?.032:.03),.0007],Math.min(.04,w/n*.7),.0085,'J'+(o.serial*10+i+1),'foil'))
      }
      if(row){
        const y=-L*.24
        b.detail(()=>{
          for(let i=0;i<4;i++)led(b,-w*.1+i*.017,y+.006,0,true,i===2?0x9fd16a:0x63c96f,.0029)
          legend(b,[-w*.075,y-.01,.0007],.07,.009,'STATUS','foil')
        })
        if(o.switches)for(const x of [.12,.24,.36])toggle(b,[x*w,y,0],.0052,x<.3)
        else dataSocket(b,[w*.24,y,0],.05,15,o.serial%2===0)
      }
      b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,s*(w/2-.014),t*(L/2-.011),0,.0034)})
    })
  },[tilt,0,0])
}

// Two blue power couplings beside the gold data coupling. Their open
// mouths face the hatch, where the arm's mating half arrives.
export function couplings(b:Build){
  const mouth=(x:number,w:number,h:number,d:number,paint:Paint,inner:Paint,deep:number)=>b.at([x,0,0],()=>{
    const ring=(k:number,z:number):XYZ[]=>[[w/2*k,h/2*k,z],[-w/2*k,h/2*k,z],[-w/2*k,-h/2*k,z],[w/2*k,-h/2*k,z]]
    const step:[number,number,Paint][]=[[.8,-d,paint],[.86,-d*.4,paint],[1,-.012,paint],[1,0,paint],[.86,0,paint],[.8,-.016,paint],[.72,-deep,inner]]
    for(let i=1;i<step.length;i++)b.strip(ring(step[i-1][0],step[i-1][1]),ring(step[i][0],step[i][1]),step[i][2],'anodized')
    const r=ring(.72,-deep);b.quad(r[0],r[1],r[2],r[3],inner,'anodized')
    b.quad(...ring(.8,-d).toReversed() as [XYZ,XYZ,XYZ,XYZ],paint,'anodized')
  })
  for(const s of pair)mouth(s*.105,.078,.142,.12,0x1f6ea6,0x15181c,.09)
  mouth(0,.102,.116,.13,0xc58b28,0xdca33d,.05)
  b.fitting('Berthing couplings',[0,0,0],.3,.16,()=>b.detail(()=>{
    for(const s of pair)for(const t of pair){
      screw(b,s*.105+t*.031,.064*t,.0002,.0034)
      b.rod([s*.058,t*.05,-.09],[s*.058,t*.05,.004],.0065,0xb98633,'anodized',8)
      screw(b,s*.043,t*.05,.0002,.0032)
    }
    for(const s of pair)for(let i=0;i<5;i++)for(let j=0;j<2;j++)
      b.disc([s*.105+(j-.5)*.022,(i-2)*.02,-.088],.004,.006,0xc9a24c,'metal',8)
    for(const s of pair)legend(b,[s*.105,.066,.0007],.017,.0074,s<0?'A':'B','light')
    legend(b,[0,-.054,.0007],.066,.0068,'PASSIVE SIDE','yellow')
  }))
}

export function basePlate(b:Build){
  const w=.56,l=.5,z=.092
  cover(b,[0,.03,z],w,l,.012,0x8d8a82,'metal',.02)
  for(const s of pair){
    // Side webs are pierced to save weight.
    b.at([s*(w/2-.006),.03,z/2],()=>{
      const web=polygon([[-l/2,-z/2],[l/2,-z/2],[l/2,z/2-.01],[-l/2,z/2-.01]])
      stamp(b,web,.004,.006,0x7d7a73)
    },[Math.PI/2,s*Math.PI/2,0])
    b.box([s*(w/2+.018),.03,.012],[.05,l*.94,.012],0x7d7a73,'metal')
  }
  b.box([0,-.2,z+.012],[.36,.12,.024],0x67655f,'metal',.004)
  b.at([0,-.232,z+.088],()=>couplings(b),[1.18,0,0])
  b.fitting('Berthing plate',[0,.03,z],w,l,()=>b.detail(()=>{
    for(const s of pair){
      for(let i=0;i<19;i++)for(const k of [0,.018])screw(b,s*(w/2-.022-k),(i/18-.5)*(l-.05),0,.0031)
      for(const t of [-.05,.17]){
        annulus(b,[s*.15,t,.006],.019,.009,.006,0xa9a498,'metal',18)
        b.disc([s*.15,t,.018],.008,.024,m.silver,'metal',12)
        b.disc([s*.15,t,.032],.015,.008,m.nickel,'metal',14)
      }
      for(const t of [.07,.12,.2])annulus(b,[s*.075,t,.003],.0105,.005,.003,0xa39678,'metal',14)
      for(let i=0;i<3;i++)b.disc([s*(w/2+.018),(i-1)*.18,-z+.021],.008,.008,m.nickel,'metal',8)
    }
    cover(b,[-.09,.13,.002],.1,.05,.002,0xb8b4a8,'metal',.004)
    legend(b,[-.09,.139,.0024],.088,.014,'BERTHING PLATE','foil')
    stock(b,[-.09,.121,.0024],.05,15)
    legend(b,[.09,.115,.0006],.085,.0125,'SEAT TRACK  E','light')
  }))
  // Laced leads rise from the couplings and disappear over the far edge.
  b.fitting('Coupling leads',[0,0,z],.4,.4,()=>{
    for(const s of pair)for(const k of [0,1]){
      const x=s*(.085+.03*k)
      harness(b,[[x,-.12,.05],[x*.92,-.05,.075+.012*k],[s*(.04+.024*k),.06,.05],[s*(.03+.024*k),.17,.028],[s*(.05+.026*k),.25,.02],[s*(.09+.03*k),.33,-.05]],.0105,wrap,.06)
    }
  })
}

// The star plate at the pole of the dome carries payload fixtures. Its
// eight feet are bolted between short lengths of seat track.
export function star(b:Build){
  b.disc([0,0,.002],.334,.016,0x86827a,'metal',72)
  annulus(b,[0,0,.017],.33,.3,.012,0xaaa69b,'metal',72)
  b.disc([0,0,.008],.299,.006,0x5b5753,'metal',64)
  const pts:number[][]=[]
  for(let i=0;i<128;i++){
    const a=i*TAU/128,k=Math.abs(Math.cos(4*(a+Math.PI/8)))
    const r=.196+.094*k**5
    pts.push([r*Math.cos(a),r*Math.sin(a)])
  }
  // Short spacers carry the eight feet across the recess.
  for(let i=0;i<8;i++)b.disc(radial((i+.5)*TAU/8,.252,.0125),.016,.006,m.nickel,'metal',8)
  stamp(b,polygon(pts),.026,.012,champagne)
  b.fitting('Payload star plate',[0,0,.026],.66,.66,()=>{
    for(const x of pair)for(const y of pair)port(b,[x*.052,y*.052,0],.021,'blank',x)
    cover(b,[0,0,.003],.05,.05,.004,0x8f8973,'metal',.004)
    b.disc([0,0,.004],.017,.006,0x3a3733,'metal',18)
    b.disc([0,0,.008],.009,.006,m.silver,'metal',12)
    b.detail(()=>{
      for(let i=0;i<8;i++){
        const a=(i+.5)*TAU/8
        b.at([0,0,0],()=>{
          cover(b,[.256,0,.0045],.066,.027,.005,0xbab292,'metal',.008)
          for(const x of [.236,.274]){b.disc([x,0,.0075],.0085,.007,m.silver,'metal',10);b.disc([x,0,.0113],.004,.001,m.iron,'metal',6)}
        },[0,0,a])
        // Track segments and their stop numbers lie between the feet.
        const c=i*TAU/8
        b.at([.314*Math.cos(c),.314*Math.sin(c),-.007],()=>{
          b.box([0,0,.003],[.084,.022,.012],0x9f9786,'metal',.002)
          for(const x of [-.026,0,.026]){dot(b,x,0,.0098,.0075,0x33302d);screw(b,x+.013,0,.009,.0025)}
        },[0,0,c+Math.PI/2])
        b.at([.262*Math.cos(c),.262*Math.sin(c),-.0145],()=>legend(b,[0,0,0],.07,.0125,'1    2    3','light'),[0,0,c+Math.PI/2+(Math.sin(c)>.1?Math.PI:0)])
        b.at([.349*Math.cos(c),.349*Math.sin(c),-.0155],()=>{
          cover(b,[0,0,0],.075,.023,.017,0xa79e91,'metal',.004)
          legend(b,[0,0,.0007],.062,.0125,'TRACK  '+'QRSTUVWP'[i],'light')
        },[0,0,c+Math.PI/2+(Math.sin(c)>.1?Math.PI:0)])
      }
      for(const [x,y,u,v] of [[-.06,.135,.056,.018],[.06,.135,.056,.018],[-.06,-.135,.056,.018],[.06,-.135,.056,.018],[.128,.055,.018,.056],[.128,-.055,.018,.056],[-.128,.055,.018,.056],[-.128,-.055,.018,.056]])
        b.box([x,y,.002],[u,v,.004],0xe9e8e0,'soft',.001)
      cover(b,[0,-.178,.0018],.1,.028,.0018,0xe7e6de,'polymer',.002)
      legend(b,[0,-.178,.0022],.092,.022,'NANORACKS','light')
      stock(b,[0,.177,.0006],.058,4)
    })
  })
}

// All of the laced wiring at the dome joint, in room coordinates.
export function wiring(b:Build,boxes:{a:number;y:number;x:number}[]){
  const arc=(from:number,to:number,r:number,h:number,phase:number,n=18):XYZ[]=>Array.from({length:n+1},(_,i)=>{
    const a=from+(to-from)*i/n
    return radial(a,r+.007*Math.sin(3.1*i+phase),h+.012*Math.sin(1.7*i+phase))
  })
  b.fitting('Dome harness',[0,0,0],1.8,1.8,()=>{
    // The heavy bundle passes behind the four boxes on the forward side.
    for(const [i,[r,h]] of [[.893,.232],[.886,.196],[.868,.215],[.9,.168]].entries())
      harness(b,[...arc(1.83+.03*i,4.33-.05*i,r,h,i*1.9),radial(4.47-.02*i,r+.003,h*.6+.092),radial(4.577+.033*(i%2),.892,.235)],i===2?.0145:.0125,wrap,.075)
    // They leave a junction box and arrive at the couplings on the deck.
    b.face(radial(1.845,.936,.2),V(radial(1.845,-1,0)),Z,()=>{
      cover(b,[0,0,.1],.15,.115,.1,unit,'metal',.012)
      b.detail(()=>{
        for(const s of pair)for(const t of pair)screw(b,s*.06,t*.044,.1,.004)
        legend(b,[0,.012,.1006],.1,.017,'J-BOX  2','foil')
        stock(b,[0,-.018,.1006],.06,7)
      })
    })
    // A lighter run, and the camera lead over the crown.
    harness(b,[radial(-1.47,.892,.235),radial(-1.4,.894,.232),...arc(-1.32,.86,.892,.226,.7)],.0085,wrap,.11)
    harness(b,[radial(-1.437,.892,.235),radial(-1.2,.9,.19),radial(-.8,.895,.185),...arc(-.52,1.76,.88,.19,2.2)],.0075,0xd6d6cf,.12)
    harness(b,arc(.92,1.9,.885,.238,1.1,10),.0095,wrap,.08)
    // Each box end feeds the bundle through a bent backshell.
    for(const [i,{a,y,x}] of boxes.entries())for(const k of i%2?[-1,0,1]:[-1,1]){
      const t=a+(x+k*.085)/.86,p=radial(t,.852,y),q=radial(t,.866,y+.075),e=radial(t+.05*k,.885,.205)
      shellPlug(b,p,[0,0,1],.0125,k<0)
      b.detail(()=>harness(b,[radial(t,.852,y+.045),q,radial(t+.02*k,.884,y+.13),e,radial(t+.14*(k||1),.888,.214)],.0092,wrap,.045))
    }
    // Slack is dressed in two flat coils tied to the joint ring.
    const P:XYZ=[.5,.5,.262],Q:XYZ=[.33,.61,.272]
    for(const [c,r,turns] of [[P,.118,4],[Q,.105,3]] as [XYZ,number,number][]){
      const coil=loops(c,r,r*1.06,turns,.0085,.8)
      b.cable(coil,.0052,0xc4c7c6,'soft',turns*38,7)
      b.detail(()=>{for(const a of [.8,2.8,4.8])b.at([c[0]+r*Math.cos(a),c[1]+r*1.06*Math.sin(a),c[2]+turns*.0042],()=>b.box([0,0,0],[.022,.01,turns*.0085+.014],lace,'soft'),[0,0,a])})
    }
    line(b,[[.5+.12*Math.cos(1.1),.5+.127*Math.sin(1.1),.264],[.5+.118*Math.cos(.8),.5+.125*Math.sin(.8),.262],[.62,.66,.24],radial(.86,.885,.226)],.0052,{jacket:'fabric',color:0xc4c7c6})
    harness(b,[[.33,.5,.286],[.4,.36,.31],[.52,.1,.33],[.46,-.18,.35],[.5,-.38,.31],[.62,-.52,.27],radial(-.78,.89,.228)],.0056,0xcfd2cf,.17)
    // Limit switches bolted across the ring, each with a tagged pigtail.
    for(const [i,a] of [-.42,-1.57,.02,2.83].entries()){
      const inward=V(radial(a,-1,0)).setZ(-.35).normalize()
      b.face(radial(a,.895,.29),inward,Z.clone().addScaledVector(inward,-inward.z).normalize(),()=>{
        cover(b,[0,0,.007],.066,.03,.007,0x9d917a,'metal',.004)
        for(const s of pair)screw(b,s*.024,0,.007,.0055)
        cover(b,[0,0,.03],.024,.028,.023,0x2e2b2a,'polymer',.004)
        b.disc([0,.004,.032],.007,.006,m.silver,'metal',10)
      })
      if(i!==1)b.detail(()=>harness(b,[radial(a,.868,.27),radial(a-.05,.85,.24),radial(a-.12,.872,.18),radial(a-.05,.9,.13),radial(a+.06,.904,.16),radial(a+.1,.893,.22)],.0055,0xcfd2cf,.06))
    }
  })
  b.fitting('Harness tags',[0,0,0],1.8,1.8,()=>b.detail(()=>{
    for(const [i,a] of [2.02,2.5,3.05,3.5,3.95,-.1,-.8,.6].entries()){
      const inward=V(radial(a,-1,0))
      b.face(radial(a,.868,i<5?.247:.24),inward,Z,()=>{
        b.box([0,0,0],[.045,.018,.002],i%3===1?0xd98f2b:0xeae7dc,'polymer')
        if(i%3!==1)legend(b,[0,0,.0014],.043,.0165,'P'+(105+i*3)+'  J'+(i+1))
      })
    }
  }))
}

// White cloth covers the corners of the open berthing ring.
export function cornerLiner(b:Build,at:(a:number,size:number,z:number)=>XYZ,start:number,index:number){
  const mid=(index+.5)*TAU/4,wide=.36
  const steps=[[.662,.045],[.668,.075],[.665,.105],[.672,.135],[.682,.158],[.7,.17]]
  sheet(b,18,10,(u,v)=>{
    const t=v*(steps.length-1),i=Math.min(steps.length-2,Math.floor(t)),f=t-i
    const size=steps[i][0]+(steps[i+1][0]-steps[i][0])*f,z=steps[i][1]+(steps[i+1][1]-steps[i][1])*f
    const fold=.005*Math.sin(17*u+5*v+index)+.0035*Math.sin(29*u-9*v)
    return at(mid+(u-.5)*2*wide,size-Math.abs(fold)*(v>.1?1:0),start+z+fold*.7)
  },0xe9e7df,'canvas',undefined,true)
  b.fitting('Ring liner',[0,0,0],.5,.2,()=>b.detail(()=>{
    for(const u of [-.8,-.3,.3,.8]){
      const p=at(mid+u*wide,.66,start+.055)
      b.box(p,[.016,.016,.01],m.nickel,'metal',.003)
    }
  }))
}

/** Work light clamped to the hatch rim: the source of the cabin's light. */
export function rimLight(b:Build){
  b.box([0,0,.012],[.15,.05,.024],0x2f3336,'polymer',.005)
  b.box([0,0,.026],[.132,.036,.006],0xf3f6ff,'lamp',.002)
  b.fitting('Rim light',[0,0,.02],.17,.07,()=>b.detail(()=>{
    for(const s of pair){
      b.box([s*.071,0,.002],[.012,.046,.016],m.aluminum,'metal',.002)
      screw(b,s*.071,0,.01,.0034)
    }
    b.box([0,-.031,.006],[.024,.012,.012],m.black,'rubber')
    for(let i=-4;i<=4;i++)b.box([i*.015,.0255,.008],[.004,.005,.018],0x24282b,'polymer')
  }))
}
