import {luminaire} from './luminaire'
import {deckWindows,labPitch as pitch,type Room} from '../../src/station/layout'
import {Build,Random,V,X,Y,Z,palette as p,type XYZ} from './mesh'
import {controls} from './fittings/controls'
import {vent} from './equipment'
import {frame,labRack} from './labs'
import {freezer} from './fittings/freezer'
import {plate} from './instruments'
import {hatch,ends} from './bulkheads'
import {viewingPort,telephoto} from './observatory'
import {terminal,serviceLoop,loom,coiled} from './harness'
import {jemOutboard} from './lab-ends'
import {deckRack} from './fittings/deck-racks'
import {overheadRack} from './fittings/overhead'
import {standoffSlab,standoffWall} from './fittings/standoff'
import {utilityCover} from './fittings/kibo-tray'
import {handrail} from './fittings/handrail'
import {fasteners,seatTrack,stowageCard} from './fittings/closeout'
import {cover,grab,screw} from './fittings/mechanical'

const names={
  destiny:['DDCU 2','RSR','EXPRESS 6','MSRR 1','EXPRESS 1','EXPRESS 2'],
  columbus:['FSL','EXPRESS 10B','ZSR 3','CASA'],
  kibo:['DMS 2','JRSR 2','JRSR 1','ICS / PROX','DMS 1']
}

// The floor and ceiling are rack faces too. Seat tracks carry handrails,
// boot restraints, work surfaces and tie-downs at a 1.10 m pitch.
function deck(b:Build,r:Random,room:Room,w:number,n:number){
  const jp=room.id==='kibo',us=room.id==='destiny',h=pitch
  if(deckWindows[room.id]?.section===n)return viewingPort(b,room,w,h)
  // JEM deck facility, rotated with the rack height along the room's
  // transverse axis. Its lids swing into the aisle from the floor.
  if(jp&&n===3)return b.at([0,0,0],()=>{
    b.box([0,0,-.65],[pitch,w,.052],p.dark,'metal')
    frame(b,pitch,w,'MELFI','JPM1D4',.624)
    freezer(b,pitch-.149,w-.191,1)
  },[0,0,Math.PI*.5])
  deckRack(b,room,w,h,n)
  if(us&&n===1)b.at([.581,.089,.056],()=>b.fitting('Foot platform',[0,0,0],.44,.71,()=>{
    // Avionics case used as a step at the payload station. Its lid is held
    // by draw latches, and the front lip is taped for grip.
    b.box([0,0,.107],[.431,.704,.211],0x5c6563,'metal',.023)
    b.box([0,0,.212],[.407,.666,.043],p.white,'paint',.021)
    controls(b,[0,.092,.234],.375,.419,7)
    grab(b,[0,-.203,.2335],.26,.05,.011,p.silver)
    fasteners(b,.4,.655,.2336,.1,.014,.0045)
    for(const s of [-1,1]){
      b.box([s*.13,-.29,.2345],[.115,.035,.003],0x2b2f33,'rubber')
      stowageCard(b,[s*.155,-.225,.2336],s>0?14:27,s*.03,.07)
      b.at([s*.2155,0,.1],()=>{
        for(const y of [-.24,0,.24])b.at([0,y,.045],()=>{
          cover(b,[0,0,.006],.05,.062,.008,p.gray,'metal',.006)
          b.box([0,.004,.0105],[.032,.04,.009],p.silver,'metal',.003)
          b.rod([-.02,.027,.009],[.02,.027,.009],.0052,p.alum,'metal',12)
          b.detail(()=>{for(const t of [-1,1])screw(b,t*.018,-.023,.006,.0032)})
        })
        for(const y of [-.12,.12])vent(b,0,y,.004,.1,.12,6)
        seatTrack(b,[0,0,-.052],.6,true,.024)
      },[0,s*Math.PI/2,0])
    }
    coiled(b,r,[.176,.093,.293],.087,p.black,4,true)
  }),[0,-.089,.036])
}
function ceiling(b:Build,room:Room,w:number,n:number){
  overheadRack(b,room,w,pitch,n,names[room.id as keyof typeof names][n])
}

function conduits(b:Build,r:Random,room:Room){
  const L=room.length/2,rad=room.radius
  const jp=room.id==='kibo',eu=room.id==='columbus'
  const railCount=Math.ceil(room.length/.947)
  const half=.26*rad/Math.SQRT2
  for(const u of [-1,1])for(const v of [-1,1]){
    const crown=v===1
    const face=V([-u,-v,0]).normalize()
    b.face([.87*u*rad,.87*v*rad,0],face,Z,()=>{
      b.box([0,0,-.012],[half*2+.006,room.length,.038],p.dark,'metal')
      const len=room.length/railCount
      for(let i=0;i<railCount;i++){
        b.at([0,-L+(i+.5)*len,0],()=>{
          b.box([0,0,.021],[2*half-.009,len-.009,.047],crown?0xb3b4b0:jp?0x266696:0x67777d,'metal')
          b.box([0,.327*len,.047],[1.44*half,.05,.014],p.silver,'metal')
          for(const k of [-1,1])b.disc([k*.52*half,.327*len,.059],.01,.014,p.bolt,'metal',6)
          if(crown){
            // SSLA bays alternate with ventilation and distribution.
            // Two banks of 6 in Destiny, 4 in Columbus and 8 in Kibo.
            // Leave the outboard end in Columbus free above the
            // stowage and camera mounts on the end cone.
            if(jp?i%4===1:eu?i===1||i===3||i===6:i%3===1){
              vent(b,.01,.029,.043,half*1.01,.373,17)
              plate(b,'power',[0,-.303*len,.063],.189,.12)
              if(eu||!jp)coiled(b,r,[-.089,.157,.091],.084,p.padded,3,true)
            }else{
              const tint:XYZ=jp?[.936,.974,1]:[1,.974,.926]
              luminaire(b,[0,0,.132],u*Math.PI/2,jp?1.725:eu?2.044:1.968,tint,i+11*(u+1))
            }
          }else if(jp){
            utilityCover(b,half*1.464,len*.893,i+(u>0?0:2),u>0?1:0)
          }else{
            if(i%3===0)vent(b,0,.015,.061,half*.91,len*.734,18)
            else plate(b,i%2?'power':'air',[0,.003,.059],half*1.208,len*.854)
            if(i%2)serviceLoop(b,r,-.065,.204,.082,.206,1,2)
          }
        })
      }
      for(const side of [-1,1]){
        const x=side*.848*half
        b.box([x,0,.083],[.025,room.length,.071],0x8b9193,'metal')
        for(let i=0;i<railCount;i++){
          const y=-L+(i+.5)*len
          b.box([x,y,.136],[.054,.064,.059],p.silver,'metal',.004)
          b.disc([x,y,.167],.008,.009,p.bolt,'metal',6)
        }
        if(!jp&&crown||side===u){
          const route:XYZ[]=[]
          for(let k=0;k<=railCount;k++)route.push([x*.88+r.range(-.016,.02),-L+len*k,r.range(.147,.181)])
          loom(b,r,route,crown?.041:.029,3,r.chance(.47)?0xd7d8ca:0x85847e)
        }
      }
    })
  }
}

function endPanels(b:Build,r:Random,w:number,h:number,side:number,top:boolean,front:boolean,room:Room){
  if(h<.001)return
  if(room.id==='kibo'&&front)return jemOutboard(b,r,w,h,side,top)
  if(!side)return standoffSlab(b,room,w,h,top,front)
  const camera=side<0===front,amt=Math.min(.413,h*.716)
  standoffWall(b,room,side,front,h,w,camera)
  for(const s of [-1,1]){
    const x=s*h*.402
    b.box([x,0,.084],[.038,w-.025,.05],p.alum,'metal')
    b.fitting('End wall track',[x,0,0],.04,w,()=>{
      seatTrack(b,[0,0,.113],w-.05,true,.03)
      if(s===1)handrail(b,[0,.018,.117],.614,true)
    })
    if(s===1)continue
    loom(b,r,[[x,-w*.459,.061],[x+.011,-.32,.176],[x-.033,.101,.163],[x,.484,.17],[x+.022,w*.467,.092]],.049,3,p.cream)
  }
  if(!camera)return
  // The bay camera watches the length of the module from its corner.
  plate(b,'control',[0,.202,.082],amt-.012,.706)
  vent(b,0,-.419,.074,amt*.936,.283,12)
  terminal(b,[.02,.591,.07],.029)
  const x=side*-.016
  b.rod([x,.579,.062],[x,.642,.335],.019,p.gray)
  // Ball head and shoe plate on top of the camera.
  b.sphere([x,.642,.334],[.027,.027,.027],p.rubber,'rubber')
  b.rod([x,.64,.334],[x,.53,.334],.0155,p.gray,'metal',22)
  b.rod([x,.545,.334],[x,.517,.334],.025,p.rubber,'rubber',28)
  b.box([x,.5125,.332],[.052,.012,.058],p.bolt,'metal',.003)
  telephoto(b,[x,.426,.329],[.154,front?-.918*side:side*.874,-.069],.223)
  coiled(b,r,[-.062,-.639,.131],.125,p.black,5,true)
}
export function laboratory(b:Build,room:Room,r:Random){
  const L=room.length*.5,rad=room.radius,flat=rad*.74,width=2*flat
  const jem=room.id==='kibo',n=room.id==='columbus'?4:6
  const radial=room.openings.find(o=>o.face==='ceiling')
  ends(b,room,r)
  for(const vertical of [true,false])for(const side of [-1,1]){
    const inward=(vertical?X:Y).clone().multiplyScalar(-side)
    const origin:XYZ=vertical?[side*rad,0,0]:[0,side*rad,0]
    const top=!vertical&&side>0
    // Index the entire deck to the observation bore, leaving full-width
    // ISPRs on both sides. The end closeouts absorb the asymmetric gap.
    const port=!vertical&&!top&&deckWindows[room.id]
    const begin=jem?radial!.offset-.914-5*pitch:port?port.offset-(port.section+.5)*pitch:-n*pitch/2
    const finish=begin+n*pitch
    const end=top&&radial?radial.offset+.914:finish
    const place=(along:number,fn:()=>void)=>b.at(vertical?[side*along,0,0]:[0,along,0],fn)
    b.face(origin,inward,vertical?Y:Z,()=>{
      place((-L+begin)*.5,()=>endPanels(b,r,width,L+begin,vertical?side:0,top,false,room))
      for(let i=0;i<n;i++){
        if(top&&radial&&i===n-1){
          place(radial.offset,()=>hatch(b,room,flat,.914,0,radial))
          break
        }
        place(begin+pitch*(i+.5),()=>{
          if(vertical){
            // A new piece of equipment must not reshuffle the rest of
            // the room, including its deck clutter, cameras and wiring.
            const rackSeed=room.id.charCodeAt(0)*713329+353521*(i+1)+183971*(side+2)
            if(!labRack(b,new Random(rackSeed),pitch,width,i,side,room))throw Error('Missing lab rack '+room.id+' '+i)
          }else if(top)ceiling(b,room,width,i)
          else deck(b,r,room,width,i)
        })
      }
      place((end+L)*.5,()=>endPanels(b,r,width,L-end,vertical?side:0,top,true,room))
    })
  }
  conduits(b,r,room)
}
