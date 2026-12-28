import {Build,TAU,V,Z,square,type Paint,type XYZ} from '../mesh'
import {cover,led,metal as m,vent} from './mechanical'
import {dot,rivet as screw} from './fasteners'
import {line} from './lines'
import {ringLeads,serviceLoops} from './bishop-dome'
import {legend,stock,warning} from './markings'
import {port,toggle,dataSocket,type Socket} from './ports'
import {polygon,sheet as blank,stamp} from './punch'
import {annulus} from './rings'
import {sheet} from './flexible'

// Photographs of the airlock in use show warm grey spun metal, white
// harnesses laced with green cord around the dome joint, and boxes on
// seat tracks with their connectors turned towards the hatch.
const pair=[-1,1],lace=0x2f6e68,wrap=0xe4e2d8,unit=0x8b8a83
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
  cover(b,[0,0,d],w,l,d-.018,unit,'anodized',.016)
  if(o.silver)cover(b,[0,l*.2,d+.034],w*.84,l*.42,.036,0xc3c2ba,'anodized',.022)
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
      cover(b,[0,0,.0022],w-.02,l-.02,.003,0xb6b4ad,'anodized',.012)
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
    const ring=(k:number,z:number)=>square(w/2*k,h/2*k,z,.005*k)
    const step:[number,number,Paint][]=[[.8,-d,paint],[.86,-d*.4,paint],[1,-.012,paint],[1,-.002,paint],
      [.96,0,paint],[.88,0,paint],[.84,-.004,paint],[.8,-.016,paint],[.72,-deep,inner]]
    for(let i=1;i<step.length;i++)b.strip(ring(step[i-1][0],step[i-1][1]),ring(step[i][0],step[i][1]),step[i][2],'anodized')
    stamp(b,blank(.72*w,.72*h,.0036),-deep,.002,inner,'anodized')
    stamp(b,blank(.8*w,.8*h,.004),-d+.002,.002,paint,'anodized')
  })
  for(const s of pair)mouth(s*.105,.078,.142,.12,0x1f6ea6,0x15181c,.09)
  mouth(0,.102,.116,.13,0xc58b28,0xdca33d,.05)
  b.fitting('Berthing couplings',[0,0,0],.3,.16,()=>b.detail(()=>{
    for(const s of pair)for(const t of pair){
      screw(b,s*.105+t*.031,.064*t,.0002,.0034)
      b.rod([s*.058,t*.05,-.09],[s*.058,t*.05,.004],.0085,0xb98633,'anodized',8)
      screw(b,s*.043,t*.05,.0002,.0032)
    }
    for(const s of pair){
      // The blue housings guide the mating element into the recessed
      // contacts. The center key stays open and has a deeper gold lip.
      b.box([s*.105,0,-.066],[.004,.1,.05],m.iron,'polymer',.001)
      for(let i=0;i<5;i++)for(const t of pair){
        const x=s*.105+t*.011,y=(i-2)*.02
        b.disc([x,y,-.081],.006,.02,m.gun,'polymer',10)
        b.disc([x,y,-.068],.0034,.015,0xc9a24c,'metal',8)
      }
      b.box([s*.058,0,-.085],[.032,.121,.022],0x765221,'anodized',.005)
      for(const t of pair)annulus(b,[s*.058,t*.05,.006],.01,.004,.007,0xc79039,'anodized',12)
    }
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
        b.disc([s*.15,t,.015],.0095,.031,m.silver,'metal',12)
        b.disc([s*.15,t,.032],.015,.008,m.nickel,'metal',14)
      }
      for(const t of [.07,.12,.2])annulus(b,[s*.075,t,.003],.0105,.005,.003,0xa39678,'metal',14)
      for(let i=0;i<3;i++)b.disc([s*(w/2+.018),(i-1)*.18,-z+.021],.008,.008,m.nickel,'metal',8)
    }
    cover(b,[-.152,.067,.002],.1,.05,.0026,0xb8b4a8,'metal',.004)
    legend(b,[-.152,.076,.0024],.088,.014,'BERTHING PLATE','foil')
    stock(b,[-.152,.058,.0024],.05,15)
    legend(b,[.152,.067,.0006],.085,.0125,'SEAT TRACK  E','light')
  }))
  // Laced leads rise from the couplings and disappear over the far edge.
  b.fitting('Coupling leads',[0,0,z],.4,.4,()=>{
    for(const s of pair)for(const k of [0,1]){
      const x=s*(.085+.03*k)
      harness(b,[[x,-.12,.05],[x*.92,-.05,.075+.012*k],[s*(.04+.024*k),.06,.05],[s*(.03+.024*k),.17,.028],[s*(.05+.026*k),.25,.02],[s*(.09+.03*k),.33,-.05]],.0105,wrap,.06)
    }
  })
}

// All of the laced wiring at the dome joint, in room coordinates.
export function wiring(b:Build,boxes:{a:number;y:number;x:number}[]){
  const arc=(from:number,to:number,r:number,h:number,phase:number,n=18):XYZ[]=>Array.from({length:n+1},(_,i)=>{
    const a=from+(to-from)*i/n
    return radial(a,r+.007*Math.sin(3.1*i+phase),h+.012*Math.sin(1.7*i+phase))
  })
  // Locate the sleeves on the actual cable runs. The bends vary in
  // height and stand-off, so a fixed labelling radius leaves gaps.
  const tags:{at:XYZ;axis:XYZ;r:number}[]=[]
  function tag(path:XYZ[],r:number,stops:number[]){
    for(const i of stops)tags.push({at:path[i],axis:V(path[i+1]).sub(V(path[i-1])).normalize().toArray(),r})
    return path
  }
  b.fitting('Dome harness',[0,0,0],1.8,1.8,()=>{
    // The heavy bundle passes behind the four boxes on the forward side.
    for(const [i,[r,h]] of [[.893,.232],[.886,.196],[.868,.215],[.9,.168]].entries()){
      const arcPath=arc(1.83+.03*i,4.33-.05*i,r,h,i*1.9),radius=i===2?.0145:.0125
      if(i===2)tag(arcPath,radius,[1,5,9,12,16])
      harness(b,[...arcPath,radial(4.47-.02*i,r+.003,h*.6+.092),radial(4.577+.033*(i%2),.892,.235)],radius,wrap,.075)
    }
    // They leave a junction box and arrive at the couplings on the deck.
    b.face(radial(1.845,.936,.2),V(radial(1.845,-1,0)),Z,()=>{
      cover(b,[0,0,.1],.15,.115,.1,unit,'anodized',.012)
      b.detail(()=>{
        for(const s of pair)for(const t of pair)screw(b,s*.06,t*.044,.1,.004)
        legend(b,[0,.012,.1006],.1,.017,'J-BOX  2','foil')
        stock(b,[0,-.018,.1006],.06,7)
      })
    })
    // A lighter run, and the camera lead over the crown.
    harness(b,[radial(-1.47,.892,.235),radial(-1.4,.894,.232),...arc(-1.32,.86,.892,.226,.7)],.0085,wrap,.11)
    harness(b,[radial(-1.437,.892,.235),radial(-1.2,.9,.19),radial(-.8,.895,.185),...tag(arc(-.52,1.76,.88,.19,2.2),.0075,[3,9,13])],.0075,0xd6d6cf,.12)
    harness(b,arc(.92,1.9,.885,.238,1.1,10),.0095,wrap,.08)
    // Each box end feeds the bundle through a bent backshell.
    for(const [i,{a,y,x}] of boxes.entries())for(const k of i%2?[-1,0,1]:[-1,1]){
      const t=a+(x+k*.085)/.86,p=radial(t,.852,y),q=radial(t,.866,y+.075),e=radial(t+.05*k,.885,.205)
      shellPlug(b,p,[0,0,1],.0125,k<0)
      b.detail(()=>harness(b,[radial(t,.852,y+.045),q,radial(t+.02*k,.884,y+.13),e,radial(t+.14*(k||1),.888,.214)],.0092,wrap,.045))
    }
    serviceLoops(b)
    ringLeads(b)
    // Limit switches bolted across the ring, each with a tagged pigtail.
    for(const a of [.02,2.83]){
      const inward=V(radial(a,-1,0)).setZ(-.35).normalize()
      b.face(radial(a,.895,.29),inward,Z.clone().addScaledVector(inward,-inward.z).normalize(),()=>{
        cover(b,[0,0,.007],.066,.03,.007,0x9d917a,'metal',.004)
        for(const s of pair)screw(b,s*.024,0,.007,.0055)
        cover(b,[0,0,.03],.024,.028,.023,0x2e2b2a,'polymer',.004)
        b.disc([0,.004,.032],.007,.006,m.silver,'metal',10)
      })
      b.detail(()=>harness(b,[radial(a,.868,.27),radial(a-.05,.85,.24),radial(a-.12,.872,.18),radial(a-.05,.9,.13),radial(a+.06,.904,.16),radial(a+.1,.893,.22)],.0055,0xcfd2cf,.06))
    }
  })
  b.fitting('Harness tags',[0,0,0],1.8,1.8,()=>b.detail(()=>{
    for(const [i,{at,axis,r}] of tags.entries()){
      const x=V(axis),up=Z.clone().addScaledVector(x,-x.z).normalize()
      const inward=x.clone().cross(up).negate()
      b.face(at,inward,up,()=>{
        const tint=i%3===1?0xd98f2b:0xeae7dc
        b.rod([-.022,0,0],[.022,0,0],r+.0013,tint,'polymer',10)
        b.box([0,0,r+.0014],[.046,.018,.002],tint,'polymer')
        if(i%3!==1)legend(b,[0,0,r+.0029],.043,.0165,'P'+(105+i*3)+'  J'+(i+1))
      })
    }
  }))
}

// White cloth covers the corners of the open berthing ring.
export function cornerLiner(b:Build,at:(a:number,size:number,z:number)=>XYZ,start:number,index:number){
  const mid=(index+.5)*TAU/4,wide=.36
  const steps=[[.669,.029],[.662,.043],[.668,.075],[.665,.105],[.672,.135],[.682,.158],[.7,.17],[.712,.164]]
  const cloth=(u:number,v:number)=>{
    const t=v*(steps.length-1),i=Math.min(steps.length-2,Math.floor(t)),f=t-i
    const size=steps[i][0]+(steps[i+1][0]-steps[i][0])*f,z=steps[i][1]+(steps[i+1][1]-steps[i][1])*f
    const fold=.005*Math.sin(17*u+5*v+index)+.0035*Math.sin(29*u-9*v)
    return at(mid+(u-.5)*2*wide,size-Math.abs(fold)*(v>.1?1:0),start+z+fold*.7)
  }
  sheet(b,26,14,cloth,0xe9e7df,'canvas',undefined,true)
  // Bound edges folded back over the cast rim. The through-clips below
  // also retain the hem in the shallow corner of the berthing ring.
  for(const v of [.124,.865])b.cable(Array.from({length:21},(_,i)=>cloth(i/20,v)),.0026,0xd3cfc4,'soft',26,5)
  for(const u of [0,1])b.cable(Array.from({length:8},(_,j)=>cloth(u,j/7)),.0031,0xd3cfc4,'soft',13,5)
  b.fitting('Ring liner',[0,0,0],.5,.2,()=>b.detail(()=>{
    for(const u of [-.8,-.3,.3,.8]){
      const p=cloth(.5+u*.5,.21),a=mid+wide*u
      const tip=at(a,.657,start+.059)
      b.rod(at(a,.671,start+.025),tip,.0062,m.nickel,'metal',8)
      b.rod(p,tip,.0086,m.silver,'metal',12)
      const axis=V(tip).sub(V(p)).normalize()
      b.rod(tip,V(tip).addScaledVector(axis,.0023).toArray(),.0056,m.tungsten,'metal',10)
      b.rod(tip,V(tip).addScaledVector(axis,.0028).toArray(),.0027,m.iron,'metal',6)
    }
  }))
}

/** Work light clamped to the hatch rim: the source of the cabin's light. */
export function rimLight(b:Build){
  // The yoke straddles the liner. Its two returns meet the casting
  // behind the cloth and the short power lead runs over the rim.
  for(const s of pair){
    b.rod([s*.05,0,.007],[s*.05,.059,-.109],.0065,m.nickel,'metal',8)
    b.rod([s*.05,.032,-.053],[s*.05,.045,-.074],.0115,0x272c31,'polymer',10)
  }
  b.box([0,0,-.003],[.118,.021,.009],m.tungsten,'metal',.002)
  b.cable([[-.048,-.012,.006],[-.067,-.019,-.023],[-.084,.016,-.061],
    [-.072,.047,-.087],[-.061,.066,-.115]],.0042,m.gun,'rubber',16)
  b.box([0,0,.012],[.15,.05,.024],0x2f3336,'polymer',.005)
  b.box([0,0,.026],[.132,.036,.006],0xf3f6ff,'lamp',.002)
  b.diffuser([0,0,.031],.13,.034,1.38,[.972,.957,.983])
  b.fitting('Rim light',[0,0,.02],.17,.07,()=>b.detail(()=>{
    for(const s of pair){
      b.box([s*.071,0,.002],[.012,.046,.016],m.aluminum,'metal',.002)
      screw(b,s*.071,0,.01,.0034)
    }
    b.box([0,-.031,.006],[.024,.012,.012],m.black,'rubber')
    for(let i=-4;i<=4;i++)b.box([i*.015,.0255,.008],[.004,.005,.018],0x24282b,'polymer')
  }))
}
