import {CircleGeometry,Matrix4} from 'three'
import {Build,Random,Y,Z,type Paint,type XYZ} from '../mesh'
import {patch,tile} from '../atlas'
import {marker} from '../cargo-bag'
import {cover,grab,latch,led,metal as m,vent} from './mechanical'
import {dot,rivet as screw} from './fasteners'
import {digits} from './digits'
import {scissors,handTorch} from './tool-board'
import {driver,pliers,spanner} from './hand-tools'
import {legend,stock,warning} from './markings'
import {line} from './lines'
import {pad} from './restraints'
import {port,toggle} from './ports'
import {annulus} from './rings'
import {pen} from './stationery'
import {sheet} from './flexible'
import {seatTrack} from './bishop-bay'
import {storeDoor} from './stowed-cargo'
import {hanging,hook,pistolGrip,ratchetWrench,reel,strap,toolCaddy} from './eva-tools'

// The equipment lock is a workshop: batteries charge on one side, tools
// and paperwork for the next spacewalk are laid out on the other.
const pair=[-1,1],tan=0xb9a67d,round=new CircleGeometry(1,26)

const cue=(id:number)=>tile('EVA cue card '+id,212,272,c=>{
  c.fillStyle='#f7f6f0';c.fillRect(0,0,212,272)
  const [title,...rows]=[
    ['EVA  PREP','1  UIA BIOCIDE FILTERS  -  INSTALL','2  SCU 1, 2  -  CONNECT','3  EMU O2 ACT  -  IV','4  FAN  -  ON','5  DISPLAY  -  PWR UP','6  SAFER  -  TEST','7  METOX 1, 2  -  INSTALL','8  HELMET LIGHTS  -  CHECK','9  WRIST MIRRORS  (4)','10  SWAB VISOR, DRY','11  COMM CONFIG  -  UHF'],
    ['TOOL  CONFIG','CREW LOCK BAG 1','  PGT 8  +  6 IN EXT','  RATCHET 3/8  (2)','  WIRE TIES  (8)','ORU BAG','  RET  SM - SM  (4)','  ADJ TETHER  (2)','WORKSTATION','  PGT 6  +  SWING ARM','  TRASH BAG','SAFETY TETHER 85 FT  (2)'],
    ['DEPRESS / REPRESS','DEPRESS PUMP PWR  -  ON','AT 10.2 PSI  -  HOLD','  LEAK CHECK, 60 SEC','  SUIT P  4.2 - 4.4','AT 5.0 PSI  -  HOLD','EMERG MPEV  -  OPEN','AT 0.5 PSI','  HATCH dP  -  VERIFY','  EGRESS HATCH  -  UNLATCH','SCU  -  DISCONNECT','PET  START  ____ : ____'],
  ][id]
  c.fillStyle=['#1f4f8b','#8b2f25','#2d6a4b'][id];c.fillRect(0,0,212,29)
  c.fillStyle='#ffffff';c.font='bold 17px Helvetica, sans-serif';c.textAlign='center';c.fillText(title,106,21,136);c.textAlign='left'
  c.fillStyle='#1d2126'
  for(const [i,row] of rows.entries()){
    c.font=(row.startsWith('  ')?'':'bold ')+'11.5px Helvetica, sans-serif'
    c.fillText(row.trimStart(),row.startsWith('  ')?30:11,49+i*19,172)
    c.strokeStyle='#6b7075';c.lineWidth=1.2;c.strokeRect(191,40+i*19,9,9)
  }
  // Steps already done are ticked by hand.
  c.strokeStyle='#23408f';c.lineWidth=2
  for(let i=0;i<4+id*2;i++){c.beginPath();c.moveTo(190,44+i*19);c.lineTo(195,49+i*19);c.lineTo(203,37+i*19);c.stroke()}
  c.fillStyle='#555';c.font='9px Helvetica, sans-serif';c.fillText('EVA SYSTEMS / ISS / ALL     PAGE '+(id+3),10,264)
})
/** One printed page with a curled corner, held by tape or a clip. */
export function cueCard(b:Build,p:XYZ,id:number,angle:number,clip=false){
  b.at(p,()=>{
    const w=.158,h=.203
    const at=(u:number,v:number):XYZ=>[(u-.5)*w,(v-.5)*h,.0015+.011*Math.max(0,(1-v)-.55)**2*(1+u)*4+.0018*Math.sin(5*u+3*v+id)]
    sheet(b,8,10,at,0xffffff,'print',cue(id))
    b.at([0,0,-.0012],()=>sheet(b,6,6,(u,v)=>{const q=at(u,v);return [q[0]*.996+.002,q[1]-.002,q[2]*.8]},0xdad9d2,'soft'))
    b.detail(()=>{
      if(clip){
        b.box([0,h/2+.002,.006],[.05,.016,.012],0x1d1f21,'metal',.003)
        for(const s of pair)b.cable([[s*.012,h/2+.006,.012],[s*.011,h/2+.026,.012],[0,h/2+.032,.011]],.0012,m.silver,'metal',6,5)
      }else for(const s of pair)b.at([s*w*.48,h*.49,.0035],()=>b.box([0,0,0],[.036,.016,.0007],0xcfc49a,'polymer'),[0,0,-s*.7])
    })
  },[0,0,angle])
}
/** Ring-bound checklist lying shut, with its tabs along the edge. */
export function checklist(b:Build,p:XYZ,angle:number,title:string,tint:string){
  b.at(p,()=>{
    const w=.165,h=.215
    for(let i=0;i<5;i++)b.box([(i%2)*.0008,0,.004+i*.0032],[w-.006,h-.006,.0028],i%2?0xe7e5dc:0xf2f0e9,'soft')
    b.box([0,0,.0008],[w,h,.0018],0x2a2e35,'polymer')
    b.box([0,0,.0215],[w,h,.0014],0xf4f2ea,'polymer')
    b.decal([.004,0,.0226],w-.02,h-.012,tile('Checklist '+title,166,214,c=>{
      c.fillStyle=tint;c.fillRect(0,0,166,214)
      c.fillStyle='#f6f5ee';c.fillRect(12,36,142,96)
      c.fillStyle='#191c21';c.textAlign='center'
      for(const [i,t] of title.split('|').entries()){c.font='bold '+(i?17:27)+'px Helvetica, sans-serif';c.fillText(t,83,70+i*25,134)}
      c.fillStyle='#ffffff';c.font='bold 13px Helvetica, sans-serif'
      c.fillText('INTERNATIONAL',83,158,140);c.fillText('SPACE STATION',83,175,140)
      c.font='10px Helvetica, sans-serif';c.fillText('MISSION OPERATIONS     REV F',83,200,150)
    }))
    b.detail(()=>{
      for(let i=0;i<11;i++){
        const y=(i-5)*.0188
        b.at([-w/2+.006,y,.011],()=>b.hoop([0,0,0],.0135,.0012,m.silver,'metal',14),[Math.PI/2,0,0])
      }
      for(let i=0;i<5;i++)b.box([w/2+.003,.076-i*.036,.006+i*.003],[.014,.028,.001],[0xd4574a,0xe2b84a,0x6fa56a,0x5b8fc0,0xa983b8][i],'polymer')
    })
  },[0,0,angle])
}
function battery(b:Build,p:XYZ,w:number,h:number,d:number,serial:number){
  b.fitting('Suit battery',p,w,h,()=>{
    cover(b,[0,0,d],w,h,d,0xdad9cf,'paint',.012)
    b.box([0,0,d*.5],[w+.004,h*.12,d*.7],0x8d9090,'metal')
    grab(b,[0,h*.2,d],w*.56,.028,.0065,m.aluminum)
    b.detail(()=>{
      legend(b,[0,-h*.12,d+.0006],w*.74,.017,'EMU  LLB  '+serial,'foil')
      stock(b,[0,-h*.29,d+.0006],w*.5,serial%24)
      led(b,w*.38,h*.38,d,true,serial%3?0x63c96f:0xe0a63c,.0034)
      for(const s of pair)for(const t of pair)screw(b,s*(w/2-.012),t*(h/2-.012),d,.0034)
      b.box([-w*.3,h*.39,d+.004],[.034,.014,.01],0x9f2f24,'polymer',.002)
    })
  })
}
function charger(b:Build,p:XYZ,w:number,h:number,serial:number){
  b.at(p,()=>{
    cover(b,[0,0,.1],w,h,.1,0xc9cac3,'paint',.012)
    b.fitting('Battery charger',[0,0,.1],w,h,()=>{
      cover(b,[0,.012,.004],w-.04,h-.07,.004,0x3a3f42,'metal',.006)
      const n=4,pitch=(w-.06)/n
      for(let i=0;i<n;i++){
        const x=(i-1.5)*pitch
        digits(b,[x,h*.24,.004],pitch*.72,.034,['16.4','20.5','19.8',' 0.0'][(i+serial)%4],0xe35b38)
        toggle(b,[x-pitch*.18,-.004,.004],.0058,(i+serial)%4!==3)
        port(b,[x+pitch*.2,-.004,.004],.0135,i%2?'signal':'plug',i%2?1:-1)
        b.detail(()=>{
          for(let k=0;k<4;k++)led(b,x-pitch*.27+k*pitch*.18,-h*.25,.004,true,k<=(i+serial)%4?0x63c96f:0xd9a02f,.0032)
          legend(b,[x,-h*.32,.0044],pitch*.62,.0095,'CHANNEL  '+(serial*4+i+1),'dark')
          if(i)b.box([x-pitch/2,.012,.005],[.0022,h-.08,.003],m.nickel,'metal')
        })
      }
      b.detail(()=>{
        legend(b,[-w*.16,h/2-.013,.0006],w*.5,.015,'BATTERY  CHARGER  ASSEMBLY  '+serial)
        stock(b,[w*.33,h/2-.013,.0006],.055,serial+2)
        warning(b,[w*.38,-h/2+.019,.0006],.05,'power')
        for(const s of pair)for(const t of pair)screw(b,s*(w/2-.014),t*(h/2-.014),0,.0042)
      })
      vent(b,[-w*.1,-h/2+.018,0],w*.5,.02,true)
      for(const s of pair)grab(b,[s*(w/2-.011),0,0],h*.7,.032,.006,m.aluminum,true)
    })
  })
}

/** Battery charging and stowage, beside the airlock laptop. */
export function batteryRack(b:Build,w:number,h:number){
  const W=w-.12,z=.05
  b.box([0,0,.022],[W,h-.06,.05],0xa9aba5,'metal')
  charger(b,[-W*.24,h*.36,z],W*.46,.24,1)
  charger(b,[W*.24,h*.36,z],W*.46,.24,2)
  // Four large batteries on their charging shelf, each on its own lead.
  b.box([0,.03,z+.006],[W,.32,.02],0xd9d8ce,'paint',.004)
  b.box([0,-.142,z+.055],[W,.02,.12],m.aluminum,'metal',.004)
  for(let i=0;i<4;i++)battery(b,[(i-1.5)*W*.245,.02,z+.014],.19,.235,.085,2061+i*7)
  b.fitting('Battery leads',[0,.2,z],W,.4,()=>{
    // Velcro panel behind the leads, with a comb that keeps them apart.
    b.box([0,.135,.004],[W,.29,.016],0x3f6ea6,'paint',.006)
    b.box([0,.2,.018],[W*.94,.012,.02],m.aluminum,'metal',.002)
    cueCard(b,[-W*.415,.077,.0135],2,-.03)
    b.detail(()=>{
      for(const [x,y] of [[-.33,.22],[-.2,.06],[.33,.06],[.45,.18],[.5,.06],[.38,.24]])pad(b,[x*W/1.2,y,.012],.036,.034,0xeceadf)
      for(let i=-10;i<=10;i++)b.box([i*W*.0445,.2,.031],[.004,.01,.012],m.nickel,'metal')
      legend(b,[W*.38,.105,.0128],.16,.018,'EMU  BATTERY  CHARGE','light')
    })
    for(const i of [0,1,3]){
      const x=(i-1.5)*W*.245,pitch=(W*.46-.06)/4
      const plug=(i<2?-1:1)*W*.24+((i%2)*2-1.5)*pitch+pitch*.2
      line(b,[[x+.07,-.075,.095],[x+.082,-.02,.125],[x+.06,.05,.1],[x*.5+plug*.5+.03,.14,.05],[plug+.004,.21,.042],[plug,.31,.12],[plug,.4,.185],[plug,.43,.17],[plug,.43,.136]],.0062,{jacket:'fabric',color:i%2?0x35393d:0xdedbd0,ties:[.3,.75],tags:[[.5,'LLB '+(i+1)]]})
    }
  })
  // Foam tray of pistol grip tool and camera batteries.
  b.at([-W*.24,-.3,z],()=>{
    b.box([0,0,.03],[W*.49,.27,.06],0x303437,'polymer',.008)
    b.fitting('Small batteries',[0,0,.06],W*.48,.27,()=>{
      for(let j=0;j<2;j++)for(let i=0;i<5;i++){
        const x=(i-2)*W*.09,y=.045-j*.115,empty=i===3&&j===1
        b.box([x,y,.0005],[.078,.088,.001],0x15181a,'rubber')
        if(empty)continue
        cover(b,[x,y,.036],.068,.076,.036,j?0x4a4d4c:0xa9aca6,'metal',.006)
        b.detail(()=>{
          legend(b,[x,y+.012,.0364],.05,.0095,j?'REBA':'PGT','foil')
          stock(b,[x,y-.012,.0364],.044,i+j*5)
          for(const s of pair)b.box([x+s*.018,y+.034,.037],[.012,.007,.002],0xd1a344,'metal')
          strap(b,[[x-.004,y-.03,.037],[x,y-.05,.046],[x+.004,y-.052,.03]],.02,j?0xa04030:tan)
        })
      }
      b.detail(()=>legend(b,[0,.117,.0004],.2,.016,'EVA  BATTERIES  -  CHARGED','blue'))
    })
  })
  storeDoor(b,[W*.255,-.3,z+.05],W*.47,.27,3,0xd9dad3,'AL1-A1')
  storeDoor(b,[-W*.13,-h*.38,z+.05],W*.72,.3,1,0xd3d5cf,'AL1-A2')
  b.at([W*.37,-h*.38,z],()=>{
    b.box([0,0,.045],[W*.25,.3,.09],0xcfd0c9,'paint',.01)
    b.fitting('Tape and torch',[0,0,.09],W*.25,.3,()=>{
      handTorch(b,[-.09,.0,.02],.05,true);handTorch(b,[-.045,.004,.02],-.04,false)
      for(const [y,t] of [[.07,0xbfc1bd],[-.06,0xc08a2e]] as [number,Paint][]){
        annulus(b,[.055,y,.03],.052,.033,.03,t,'soft',26);annulus(b,[.055,y,.0306],.034,.031,.03,0xb99a66,'soft',24)
      }
      strap(b,[[-.13,.045,.001],[-.12,.045,.04],[-.07,.045,.046],[-.02,.045,.04],[-.01,.045,.001]],.024,tan)
      b.detail(()=>legend(b,[-.06,-.125,.0004],.12,.014,'LIGHTS  /  TAPE'))
    })
  })
}

// Shallow tool box with a clear lid. The contents sit in cut foam.
function clearBox(b:Build,p:XYZ,w:number,h:number,kind:number){
  b.at(p,()=>{
    const d=.095,frame=0xd8d1ba
    b.box([0,0,.006],[w-.01,h-.01,.012],0x5d5f58,'soft')
    for(const s of pair){
      b.box([s*(w/2-.011),0,d/2],[.022,h,d],frame,'polymer',.003)
      b.box([0,s*(h/2-.011),d/2],[w-.04,.022,d],frame,'polymer',.003)
    }
    b.fitting('Clear tool box',[0,0,.013],w,h,()=>{
      b.detail(()=>{
        const L=w/2-.06,r=new Random(kind*77+5)
        if(kind===0){
          ratchetWrench(b,[-.05,h*.27,.02],.03,.26);ratchetWrench(b,[-.03,h*.1,.02],-.05,.22)
          for(let i=0;i<5;i++){
            const x=-L+.02+i*.052
            b.rod([x,-h*.2,.012],[x,-h*.2,.05-.004*(i%3)],.0125-.0008*i,m.silver,'metal',14)
            b.disc([x,-h*.2,.052-.004*(i%3)],.0065,.002,m.black,'metal',6)
          }
          for(let i=0;i<2;i++)hook(b,[L-.09-i*.055,-h*.2,.016],.2-i*.3,.95)
          reel(b,[L-.01,h*.1,.02],0,11)
        }else if(kind===1){
          for(const [i,t] of [0x31343a,0xa33a2b,0x2f5f8f].entries())driver(b,[-L+.09,h*.3-i*.05,.014],0,t)
          pliers(b,[L-.07,h*.2,.014],.1);pliers(b,[L-.1,-h*.06,.014],2.9,0x31557b)
          spanner(b,[-L+.12,-h*.1,.006],.17,.05);spanner(b,[-L+.11,-h*.2,.006],.15,-.02);spanner(b,[-L+.1,-h*.3,.006],.13,.03)
          scissors(b,[.0,h*.05,.01],.4)
        }else for(let i=0;i<5;i++){
          const x=(i-2)*w*.17
          for(const y of [-.17,.2]){
            const t=r.range(-.2,.2)
            hook(b,[x-.018,y*h+.02,.016],t,1);hook(b,[x+.022,y*h+.018,.018],-t,1)
            hanging(b,[[x-.018,y*h-.026,.018],[x-.014,y*h-.055,.026],[x-.004,y*h-.078,.03],[x+.01,y*h-.077,.022],[x+.019,y*h-.055,.016],[x+.022,y*h-.028,.018]],.021,i%2?tan:0xd7d3c4)
          }
        }
        for(const s of pair)for(let i=-1;i<=1;i++)screw(b,s*(w/2-.011),i*h*.36,d-.0125,.0036)
        legend(b,[-w*.2,-h/2+.012,d-.0124],.13,.013,['RATCHETS  /  SOCKETS','HAND  TOOLS','EQUIP  TETHERS'][kind],'light')
        stock(b,[w*.3,-h/2+.012,d-.0124],.045,kind+9)
      })
      // Acrylic lid on two hinges, with bent carrying handles.
      b.quad([-w/2+.016,-h/2+.016,d-.02],[w/2-.016,-h/2+.016,d-.02],[w/2-.016,h/2-.016,d-.02],[-w/2+.016,h/2-.016,d-.02],0xdfe6e4,'instrumentGlass')
      for(const s of pair){
        b.cable([[s*w*.13,h*.16,d-.016],[s*w*.16,h*.13,d+.012],[s*w*.17,0,d+.022],[s*w*.16,-h*.13,d+.012],[s*w*.13,-h*.16,d-.016]],.0065,0xe7e3d3,'polymer',14,8)
        latch(b,s*w*.36,-h/2+.02,d-.012,-Math.PI/2,.013)
        b.box([s*w*.3,h/2-.008,d-.008],[.05,.022,.014],m.nickel,'metal',.002)
        b.detail(()=>{for(const t of pair)b.disc([s*w*.13,t*h*.16,d-.014],.0095,.006,m.silver,'metal',10)})
      }
    })
  })
}
/** Tools, tethers and checklists laid out for the next spacewalk. */
export function toolRack(b:Build,w:number,h:number){
  const W=w-.12,z=.05
  b.box([0,0,.022],[W,h-.06,.05],0xaaaca6,'metal')
  clearBox(b,[-W*.25,h*.355,z],W*.48,.4,0)
  clearBox(b,[W*.25,h*.355,z],W*.48,.4,1)
  b.box([0,.155,z+.004],[W,.5,.018],0x3f6ea6,'paint',.006)
  // Blue panel with everything the pair wants within reach.
  b.at([-W*.265,.155,z+.014],()=>toolCaddy(b,W*.44,.44,6))
  b.fitting('Working papers',[W*.24,.155,z+.013],W*.5,.5,()=>{
    cueCard(b,[-.17,.09,.002],0,.04);cueCard(b,[.012,.1,.002],1,-.05,true)
    checklist(b,[.19,.095,0],-.03,'EVA|SYSTEMS|CHECKLIST','#1c4b86')
    b.detail(()=>{
      handTorch(b,[-.2,-.125,.02],1.52,true)
      scissors(b,[.2,-.11,.01],1.2);annulus(b,[.1,-.15,.024],.05,.032,.024,0xc9cbc7,'soft',26)
      pen(b,[-.02,-.115,.012],0x1b4a90,.06);pen(b,[.045,-.128,.012],0x26282b,-.04,true)
      for(const x of [-.05,.012,.075])pad(b,[x,-.122,0],.02,.05,0xe9e6da)
      for(const [x,y] of [[-.27,.21],[-.265,-.2],[.275,.2],[-.13,-.2],[.275,-.2],[.19,-.2],[-.05,-.2]])pad(b,[x,y,0],.036,.034,0xeceadf)
      marker(b,(u,v)=>[-.2+u,-.128+v,.0008],'20',.026,0xf0efe8,.003)
    })
  })
  clearBox(b,[W*.25,-.3,z],W*.48,.36,2)
  storeDoor(b,[-W*.255,-.3,z+.05],W*.47,.34,2,0xd9dad3,'AL1-P1')
  storeDoor(b,[0,-h*.405,z+.05],W*.97,.24,5,0xd3d5cf,'AL1-P2')
}

/** Lift-out floor panels of the equipment lock with their track. */
export function deckPanel(b:Build,w:number,h:number,section:number){
  b.box([0,0,.008],[w-.012,h-.01,.03],0x757b7c,'metal')
  for(const s of pair){
    b.at([s*w*.17,0,.03],()=>seatTrack(b,h-.06,'AL  D'+section+(s>0?'B':'A')),[0,0,0])
    b.at([s*(w*.335+.012),0,.03],()=>plank(w*.3,h-.03,s))
  }
  b.at([0,0,.03],()=>plank(w*.3,h-.03,0))
  function plank(u:number,v:number,side:number){
    const split=side?[[.25,.5],[-.25,.5]]:[[.31,.38],[-.19,.62]]
    for(const [i,[c,k]] of split.entries())b.at([0,c*v,0],()=>{
      const H=v*k-.008
      cover(b,[0,0,.012],u-.008,H,.014,side?0xd4d6d1:0xcbcdc9,'paint',.012)
      b.fitting('Floor panel',[0,0,.012],u,H,()=>{
        b.detail(()=>{
          for(const s of pair)for(const t of pair){dot(b,s*(u/2-.028),t*(H/2-.028),.0007,.013,m.nickel,16);screw(b,s*(u/2-.028),t*(H/2-.028),.0004,.0075,true)}
          for(let j=1;j<Math.round(H/.11);j++)for(const s of pair)screw(b,s*(u/2-.014),-H/2+j*H/Math.round(H/.11),0,.0032)
          // Finger hole with a sprung cover.
          annulus(b,[0,H*.33,.003],.024,.016,.003,m.aluminum,'metal',22);b.disc([0,H*.33,-.0005],.016,.001,0x2b2e30,'rubber',18)
          legend(b,[0,-H*.36,.0006],Math.min(.12,u*.4),.016,'AL1D'+section+'  '+'ABC'[side+1]+(i+1))
          for(const s of pair)pad(b,[s*u*.22,-H*.08,0],.05,.05,0xb9bcb7)
        })
        if(!side&&i===1&&section===0)vent(b,[0,-H*.05,0],u*.6,H*.36,true)
        if(side===1&&i===0)warning(b,[0,H*.02,.0007],.1,'vent')
        if(side===-1&&i===1)stock(b,[0,H*.05,.0006],.09,section*3+4)
      })
    })
  }
  if(section===1){
    // Tethers hung on the deck rail between spacewalks.
    b.at([0,h*.36,.05],()=>{
      for(const s of pair){b.box([s*.27,0,.0],[.05,.05,.03],m.silver,'metal',.004);b.rod([s*.27,0,.01],[s*.27,0,.062],.011,m.aluminum,'metal',12)}
      b.rod([-.29,0,.062],[.29,0,.062],.0135,0x1f76b4,'metal',16)
      b.fitting('Stowed tethers',[0,-.06,.07],.6,.2,()=>b.detail(()=>{
        for(let i=0;i<9;i++){
          const x=-.22+i*.055,q=i%3
          hook(b,[x,-.004,.008+.006*q],.08*(q-1),1)
          // Doubled webbing hangs from the eye and is folded under at its end.
          const z=.009+.006*q,l=.155+.011*((i*5)%4),lean=.004*(q-1),tint=i%2?tan:0xd9d5c6
          hanging(b,[[x,-.05,z+.003],[x+lean,-.09,z+.007],[x+lean*2,-l+.012,z+.008],[x+lean*2,-l,z+.001],[x+lean*2,-l+.012,z-.006],[x+lean,-.09,z-.005],[x,-.05,z-.003]],.022,tint)
          b.box([x+lean,-.086,z+.001],[.028,.009,.016],m.tungsten,'metal',.002)
          b.box([x+lean*1.7,-l+.035,z+.001],[.024,.02,.0165],i%2?0x9d8a5e:0xb9b4a2,'soft',.001)
        }
      }))
    })
  }
}

/** Expedition patches, cards and small tools stuck around the crew lock. */
export function bulkheadItems(b:Build,L:number){
  b.face([0,0,L],Z.clone().negate(),Y,()=>b.fitting('Crew lock bulkhead',[0,0,0],2.3,2.3,()=>{
    const r=new Random(8821)
    for(const [i,[x,y]] of [[-.985,.32],[-.9,.44],[-1.0,.55],[-.99,-.02],[.985,.36],[.9,.47],[1.0,.6],[.98,-.05],[.99,-.4],[-.985,-.36]].entries())
      b.at([x,y,.001],()=>{
        b.disc([0,0,.0008],.052,.0016,0x1d2430,'soft',26)
        b.piece(round,new Matrix4().makeScale(.0505,.0505,1).setPosition(0,0,.0022),0xffffff,'print',patch((i*3+4)%17))
        b.detail(()=>b.hoop([0,0,.0018],.0515,.0016,r.pick([0xc79a35,0xb9462f,0xd9d7cc,0x5a86ad]),'soft',26))
      },[0,0,r.range(-.16,.16)])
    cueCard(b,[-.94,.79,.003],2,.05)
    b.detail(()=>{
      for(const [x,y] of [[.93,.78],[.98,.72],[.93,.72],[-.93,-.2],[.93,-.23]])pad(b,[x,y,0],.036,.036,0xefece1)
      reel(b,[.985,-.62,.016],.1,21)
    })
  }))
}

/** Workstation and tools clipped in front of a suit's display module. */
export function workstation(b:Build,number:number){
  b.fitting('Mini workstation',[0,-.155,.545],.5,.4,()=>{
    b.box([0,0,0],[.34,.036,.016],m.aluminum,'metal',.004)
    b.box([0,-.045,-.004],[.07,.08,.014],0xb0b2ad,'metal',.006)
    for(const s of pair){b.box([s*.155,-.03,.004],[.03,.07,.02],0x9c9e99,'metal',.004);b.rod([s*.155,-.05,.012],[s*.155,-.05,.036],.009,m.silver,'metal',12)}
    b.detail(()=>{
      for(let i=-3;i<=3;i++)b.disc([i*.038,.0,.0085],.0075,.002,0x2f3234,'metal',12)
      pistolGrip(b,[-.17,-.1,.05],-1.42,number)
      reel(b,[.19,-.09,.03],.06,number+30)
      hook(b,[.105,-.062,.014],.12);hook(b,[.066,-.066,.016],-.1)
      hanging(b,[[.105,-.107,.014],[.103,-.145,.026],[.09,-.172,.026],[.076,-.168,.014],[.068,-.14,.01],[.066,-.111,.015]],.02,tan)
      legend(b,[0,-.048,.0036],.05,.011,'MWS  '+number,'foil')
    })
  })
}
/** Small things parked on the blue doors either side of a suit. */
export function doorItems(b:Build,x:number,side:number,number:number){
  // The rail stands at the outer edge of the door.
  b.fitting('Door items',[x-side*.021,0,.1225],.16,1.5,()=>b.detail(()=>{
    if(number===1){
      handTorch(b,[0,.52,.022],.03,true)
      scissors(b,[0,.03,.008],.2)
      reel(b,[.01,-.3,.014],-.06,41)
      for(const y of [.62,.41,.17,-.1,-.5,-.6])pad(b,[side*.035,y,0],.034,.032,0xf0eee4)
    }else{
      annulus(b,[0,.5,.024],.052,.034,.024,0xc9cbc7,'soft',26);b.box([0,.5,.012],[.02,.09,.02],0x24272a,'rubber',.003)
      checkTimer(b,[0,.3,.012])
      pliers(b,[0,-.2,.014],1.5,0x31557b)
      for(const y of [.62,.42,.23,-.05,-.4,-.55])pad(b,[-side*.034,y,0],.034,.032,0xf0eee4)
    }
  }))
}
function checkTimer(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.006],.062,.074,.016,0xe7e6de,'polymer',.007)
    digits(b,[0,.018,.006],.05,.022,'02.30',0x9fc06b)
    for(let i=0;i<3;i++)b.box([(i-1)*.017,-.014,.008],[.012,.012,.004],i?0x2e3338:0xa33a2b,'rubber',.0015)
    legend(b,[0,-.029,.0064],.04,.008,'TIMER','foil')
  })
}

/** Overhead of the equipment lock: closeouts, a smoke detector, an audio
 * unit and flat kits held under cord. Everything stays close to the panel. */
export function overhead(b:Build,w:number,h:number,section:number){
  cover(b,[0,0,.012],w,h,.016,0xd3d4ce,'paint',.018)
  b.fitting('Overhead closeout',[0,0,.012],w,h,()=>b.detail(()=>{
    const n=Math.round(h/.12),k=Math.round(w/.12)
    for(const s of pair){
      for(let i=0;i<=n;i++)screw(b,s*(w/2-.018),(i/n-.5)*(h-.036),0,.0042)
      for(let i=1;i<k;i++)screw(b,(i/k-.5)*(w-.036),s*(h/2-.018),0,.0042)
    }
    legend(b,[0,h/2-.045,.0006],.2,.02,'AL1  O'+(section+1)+'     CLOSEOUT')
    stock(b,[w*.36,-h/2+.045,.0006],.075,section+18)
    for(const x of pair)for(const y of [-.36,.36])pad(b,[x*w*.4,y*h,0],.048,.044,0xe9e6da)
  }))
  b.fitting('Overhead equipment',[0,h*.24,.012],w*.8,h*.35,()=>{
    if(section%2){
      // Audio terminal with its handset cradle and a coiled lead.
      cover(b,[-w*.18,0,.05],.25,.2,.05,0xb9bcb6,'paint',.012)
      digits(b,[-w*.18-.05,.058,.05],.09,.026,'02',0x9fc06b)
      for(let i=0;i<6;i++)b.box([-w*.18-.078+(i%3)*.03,.012-Math.floor(i/3)*.026,.053],[.021,.016,.007],i===5?m.red:0xe3e1d7,'polymer',.002)
      vent(b,[-w*.18+.068,.02,.05],.08,.11,true)
      for(let i=0;i<3;i++)port(b,[-w*.18-.075+i*.046,-.07,.05],.0115,i===1?'plug':'signal')
      b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,-w*.18+s*.112,t*.088,.05,.004);legend(b,[-w*.18+.06,.082,.0506],.09,.013,'AUDIO  1','foil')})
      line(b,[[-w*.18-.029,-.07,.085],[-w*.18-.02,-.11,.075],[0,-.14,.02],[w*.16,-.1,.016],[w*.3,-.02,.016],[w*.33,.07,.02]],.0055,{color:0x33363a,ties:[.4,.7]})
      cover(b,[w*.33,.09,.03],.07,.05,.03,0x44494c,'polymer',.006)
    }else{
      // Smoke detector in its perforated can.
      annulus(b,[-w*.2,0,.03],.085,.062,.03,0xd9d8d0,'paint',32)
      b.disc([-w*.2,0,.016],.062,.012,0x2e3234,'metal',28)
      b.detail(()=>{
        for(let i=0;i<20;i++)b.box([-w*.2+.074*Math.cos(i*Math.PI/10),.074*Math.sin(i*Math.PI/10),.0305],[.006,.006,.002],0x26292b,'rubber')
        b.hoop([-w*.2,0,.024],.03,.002,m.silver,'metal',20)
        led(b,-w*.2,0,.023,true,0x63c96f,.004)
        legend(b,[-w*.2,-.105,.0006],.13,.017,'SMOKE  DETECTOR  2')
      })
      grab(b,[w*.2,0,0],.34,.05,.0125,0x1f6ea6)
    }
  })
  b.fitting('Overhead kits',[0,-h*.17,.012],w*.86,h*.4,()=>{
    for(const [i,[x,u,v,t]] of ([[-.24,.3,.27,0xe5e1d5],[.21,.34,.23,section%2?0x35548a:0xc6b38f]] as [number,number,number,number][]).entries()){
      const X=x*w
      b.box([X,0,.034],[u,v,.066],t,'soft',.02)
      b.detail(()=>{
        b.cable([[X-u*.44,-v*.3,.055],[X-u*.44,v*.44,.055],[X,v*.45,.066],[X+u*.44,v*.44,.055],[X+u*.44,-v*.3,.055]],.0034,0x5b5e60,'rubber',24,5)
        b.box([X+u*.44,-v*.31,.057],[.012,.02,.008],m.nickel,'metal',.002)
        legend(b,[X,v*.12,.0676],Math.min(.17,u*.56),.022,[['PREBREATHE  MASKS','HELMET  LIGHTS'],['GLOVE  BAG','WIPES  /  TOWELS']][section%2][i])
        stock(b,[X-u*.12,-v*.16,.0676],.07,i+section*4)
        for(const s of pair)strap(b,[[X+s*u*.34,-v*.5-.035,.001],[X+s*u*.34,-v*.49,.05],[X+s*u*.34,-v*.36,.0715],[X+s*u*.34,v*.36,.0715],[X+s*u*.34,v*.49,.05],[X+s*u*.34,v*.5+.035,.001]],.022,0xb9b29c)
      })
    }
  })
}
