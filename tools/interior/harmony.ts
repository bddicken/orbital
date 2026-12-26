import {clippedNotes} from './fittings/crew-notes'
import {quarterCloseouts} from './fittings/quarter-closeouts'
import {modules,type Opening,type Room} from '../../src/station/layout'
import {Build,Random,type XYZ} from './mesh'
import {bag} from './equipment'
import {rim} from './vestibule'
import {hatchLeaf} from './fittings/berthing-hatch'
import {audioTerminal} from './fittings/cupola-utility'
import {headset} from './fittings/headset'
import {line} from './fittings/lines'
import {cover,led,metal as m,screw,vent} from './fittings/mechanical'
import {quarterWidth,quarterZ} from '../../src/station/berths'
import {compass,firePort,hooks,plug,rail,seatTrack,sheetPanel,stowTag,stud,valvePort,wayTo} from './fittings/node-panel'
import {bagTag,converter,crown,drawer,extinguisher,fabricDoor,lash,net,tapeNote} from './fittings/node-stowage'
import {cableHank,penBoard,powerStrip,workTable} from './fittings/node-workbench'
import {elbowArm,mountedLaptop,tetherLaptop} from './fittings/notebook'
import {crewPatch} from './fittings/patches'
import {port} from './fittings/ports'
import {polygon,stamp} from './fittings/punch'
import {annulus,turned} from './fittings/rings'
import {webbing} from './fittings/restraints'
import {quilt} from './fittings/quarters-kit'
import {script,write} from './fittings/thread'

// Harmony is lined with bare white closeouts between the two rows of
// hatches. What the crew keeps on each wall follows ISS073-E-0982921 (the
// work bench beside the quarters), ISS018-E-044614 and ISS016-E-007932.
const pair=[-1,1],front=.072
const pads:[number,number][]=[[-.24,.36],[-.2,.36],[.21,.31],[.25,-.05],[-.27,-.12],[.1,-.36],[.13,-.36]]

function frame(b:Build,name:string,w:number,h:number,draw:()=>void,rails=true){
  b.box([0,0,.008],[w-.006,h,.026],0x3a4044,'metal')
  b.fitting(name,[0,0,0],w,h,()=>{
    for(const s of pair){
      const x=s*(w/2-.021)
      b.box([x,0,.04],[.036,h-.006,.048],0x8d9294,'metal')
      seatTrack(b,[x,0,.064],h-.012)
      if(rails)rail(b,[x,s*.06,.078],.93)
    }
    draw()
  })
}

function bench(b:Build,w:number,h:number){
  frame(b,'Maintenance work area',w,h,()=>{
    const W=w-.086
    sheetPanel(b,[0,.8,front],W,.27,{pitch:.13})
    sheetPanel(b,[0,.345,front],W,.625)
    sheetPanel(b,[0,-.3,front],W,.65)
    b.at([0,0,front],()=>{
      firePort(b,[-.24,.742,0],'NOD2P5-F1');stowTag(b,-.06,.742,0,'0201');wayTo(b,[.2,.765,0],.028,'KIBO',0)
      write(b,[.17,.725,.0003],.0095,'MAINTENANCE WORK AREA',0x20262b,{lift:.0001,weight:.18})
      hooks(b,[[.05,.745],[-.33,.48],[.33,.44]],0,.03)
      penBoard(b,[0,.585,0])
      tapeNote(b,[.23,.475,.0004],'RETURN TOOLS TO BENCH',.0095,.02)
      powerStrip(b,[-.16,-.42,0],'UTILITY OUTLET PANEL')
      cableHank(b,[.2,-.45,0],.09,.066,0xd9d4c5,'ETHERNET 3M',.12)
    })
    workTable(b,[0,-.165,front+.2],.72,.37)
    for(let i=0;i<2;i++)drawer(b,[0,-.7-.155*i,front],W,.148,['IFM TOOLS','CLEANING KITS'][i],3+i*2)
    // The computer hangs from one arm, clear of the pens and the table.
    const cords=mountedLaptop(b,[.0696,.302,.288],[.05,.033,.017],1,'SSC 6',1.04,-1.3,1)
    elbowArm(b,[.29,.395,front],[.27,.24,.17],[.0696,.27,.232])
    tetherLaptop(b,cords,[.335,.12,front],1)
  },false)
}

function power(b:Build,w:number,h:number){
  frame(b,'Power conversion',w,h,()=>{
    const W=w-.086
    sheetPanel(b,[0,.76,front],W,.35,{bores:[[.21,-.05,.058]]})
    b.at([0,.76,front],()=>{
      valvePort(b,[.21,-.05,0],.058,'PORT FWD IMV VALVE')
      firePort(b,[-.22,-.005,0],'NOD2P4-D1');stowTag(b,-.03,-.005,0,'0202')
      hooks(b,[[-.29,-.1],[-.25,-.1],[.07,-.11],[.03,-.11]],0,.034)
    })
    // Two converters share a deep bay. Their cold plate lines and heavy
    // power leads stay exposed, since both are changed from inside.
    b.box([0,.17,.0195],[W,.78,.006],0x6b7376,'metal')
    for(const s of pair)cover(b,[0,.17+s*.383,front-.004],W,.02,.05,m.aluminum,'metal')
    for(const i of [0,1]){
      const y=.355-.385*i
      converter(b,[-.075,y,front+.052],.53,.34,'DDCU N2P4'+'AB'[i],i+2)
      const inlet:XYZ=[.265,y+.07,.02]
      for(const s of pair)port(b,[.235+.06*(s+1)/2,y+s*.1,.016],.0175,s>0?'supply':'return',s)
      port(b,[inlet[0]+.045,y-.03,.016],.021,'plug');port(b,[-.225,y-.11,front+.052],.0165,'plug',-1)
      line(b,[[.31,y-.03,.07],[.312,y-.035,.12],[.27,y-.12,.165],[.05,y-.175,.18],[-.15,y-.165,.19],[-.222,y-.14,.19],[-.225,y-.11,.17]],.0105,
        {jacket:i?'loom':'braid',ties:[.24,.7],tags:[[.47,'W12'+(4+i)]]})
      for(const s of pair)line(b,[[.235+.06*(s+1)/2,y+s*.1,.054],[.24+.05*(s+1)/2,y+s*.12,.09],[.215,y+s*.135,.09],[.195,y+s*.125,.06]],.0085,
        {jacket:'ribbed',color:s>0?0x3f6d8f:0x5f666a})
    }
    // Remote power controllers slide into one row of guides below.
    sheetPanel(b,[0,-.59,front],W,.69,{pitch:.2})
    b.at([0,-.42,front],()=>{
      cover(b,[0,0,.012],.68,.22,.018,0x30363a,'metal')
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.109
        cover(b,[x,.004,.02+.004*(i===3?1:0)],.098,.186,.028,i%2?0xc9cac3:0xbfc3c1,'metal',.006)
        b.box([x,.062,.026],[.058,.011,.014],i===3?0xd3a32f:0x2f363b,'polymer',.003)
        led(b,x-.031,.028,.0204,i!==3,i===3?0xd9902e:0x55c06a)
        b.detail(()=>{
          write(b,[x+.006,.028,.0243],.009,'RPC '+(i+1),0x20262b,{lift:.0001})
          for(const s of pair)screw(b,x,s*.078+.004,.0202,.004)
          for(let k=0;k<5;k++)b.box([x,-.012-.013*k,.0207],[.056,.0045,.0012],0x33393d,'rubber')
        })
      }
    })
    b.at([0,-.77,front],()=>{
      firePort(b,[.2,.06,0],'NOD2P4-F2',-1);hooks(b,pads.map(([x,y])=>[x,y*.35]),0,.032)
      plug(b,[-.02,.02,0],.034);stowTag(b,-.2,.05,0,'0203')
      compass(b,[-.06,-.115,0],'PORT')
    })
  },false)
}

// A soft rack beside the starboard quarters, with one door of ten undone.
function clothing(b:Build,w:number,h:number){
  frame(b,'Soft stowage rack',w,h,()=>{
    const names=['CLOTHING 1','CLOTHING 2','TOWELS','HYGIENE','OFFICE','CAMERA','BATTERIES','FILTERS','GLOVES','WIPES']
    const W=w-.09,H=(h-.05)/5
    cover(b,[0,0,.05],W,h-.02,.03,0x7f8583,'soft')
    for(let i=0;i<10;i++)fabricDoor(b,[(i%2-.5)*W/2,(2-(i>>1))*H,front],W/2-.008,H-.012,i,names[i],i===4||i===7?0x9fb0bc:0xc3c5c0)
    for(let i=0;i<4;i++){
      cover(b,[0,(1.5-i)*H,front+.006],W,.02,.03,0xa9adac,'metal',.004)
      b.detail(()=>{for(const s of pair)screw(b,s*W*.47,(1.5-i)*H,front+.006,.0045)})
    }
    webbing(b,[0,H*.02,front+.052],h-.12,.034,Math.PI/2,0x49657e,.006,.6)
    b.box([0,H*.55,front+.066],[.056,.05,.017],m.nickel,'metal',.005)
    b.box([0,H*.55,front+.0765],[.034,.024,.004],0x1d2125,'polymer',.0015)
    tapeNote(b,[.17,-.81,front+.05],'EMPTY',.02,.06)
  })
}

// Handheld video camera on its clamp, with the lens along local +z.
function camcorder(b:Build){
  const shell=0x25282c
  b.box([0,0,0],[.078,.088,.17],shell,'polymer',.012)
  b.box([.0405,.004,-.01],[.006,.064,.09],0x33373c,'polymer',.0025);b.box([.044,.004,-.01],[.002,.05,.072],0x12161b,'polymer')
  turned(b,[0,.004,.085],[[.031,-.01],[.031,.028],[.0335,.03],[.0335,.05],[.037,.054],[.04,.082],[.037,.082],[.031,.052],[.0285,.044],[0,.044],[0,-.01]],0x1c1f22,'polymer',36)
  b.disc([0,.004,.128],.0275,.003,0x1b2b3d,'instrumentGlass',28)
  b.rod([-.012,.074,-.05],[-.012,.074,.06],.0095,0x1c1f22,'grip',18)
  for(const z of [-.052,.062])b.rod([-.012,.04,z],[-.012,.076,z],.0085,shell,'polymer',14)
  b.rod([.02,.062,.02],[.02,.062,.11],.0105,0x3a3f44,'soft',18);b.box([.02,.05,.045],[.012,.018,.02],shell,'polymer',.003)
  b.box([-.004,.03,-.105],[.034,.036,.045],shell,'polymer',.007);b.disc([-.004,.03,-.13],.0155,.006,0x141619,'rubber',22)
  b.box([0,-.022,-.097],[.056,.036,.026],0x3b4045,'polymer',.004)
  webbing(b,[-.044,-.002,-.005],.12,.034,0,0x1a1d20,.006)
  b.detail(()=>{
    for(const [i,q] of [.034,.0365].entries())b.hoop([0,.004,.115+i*.017],q,.0009,i?0x9aa0a3:0xa83a2c,'metal',30)
    for(let i=0;i<4;i++)b.disc([.0395,-.032+.0001*i,-.06+i*.018],.0042,.004,0x4a5056,'polymer',12)
    b.at([.0395,.026,.055],()=>write(b,[0,0,.0006],.009,'HD',0xd7dad8,{lift:.0002}),[0,Math.PI/2,0])
    led(b,.026,.036,.0855,true,0xd44a38,.0024)
  })
}

function comms(b:Build,w:number,h:number){
  frame(b,'Crew communications',w,h,()=>{
    const W=w-.086
    sheetPanel(b,[0,.62,front],W,.63)
    sheetPanel(b,[0,-.02,front],W,.63)
    sheetPanel(b,[0,-.645,front],W,.6,{bores:[[-.2,.18,.045]]})
    b.at([0,.62,front],()=>{
      firePort(b,[-.23,-.265,0],'NOD2S4-F1');stowTag(b,-.03,-.262,0,'0208');wayTo(b,[.2,-.262,0],.026,'COLUMBUS',Math.PI)
      rail(b,[-.16,.13,-.012],.3,false,undefined,.111)
      b.at([-.09,.13,0],()=>audioTerminal(b,'NODE 2'))
      // The camcorder on a short clamp arm looks down the aisle.
      cover(b,[.22,.12,.01],.09,.07,.02,m.gun,'anodized')
      b.rod([.22,.12,.01],[.22,.105,.085],.011,m.nickel,'metal',16)
      b.sphere([.22,.103,.09],[.018,.018,.018],0x24282c,'polymer')
      b.at([.2,.0,.17],()=>camcorder(b),[.18,-.5,.05])
      b.rod([.219,.1,.092],[.205,.045,.15],.0095,m.gun,'anodized',16)
      hooks(b,[[.33,-.05],[.33,-.01],[-.33,-.17]],0,.032)
    })
    b.at([0,-.02,front],()=>{
      headset(b,[-.24,-.16,.04],[.2,.1,.25])
      cover(b,[-.24,-.075,.022],.05,.035,.022,m.gun,'metal')
      hooks(b,[[-.31,.24],[-.27,.24],[.3,.26],[.07,-.25]],0)
      plug(b,[.28,-.24,0],.026)
    })
    const cords=mountedLaptop(b,[-.0755,.15,.29],[.05,.033,.051],3,'SSC 9',1.04,-1.3,1)
    elbowArm(b,[.2,.23,front],[.17,.06,.175],[-.07,.12,.235])
    tetherLaptop(b,cords,[.29,.04,front],1)
    b.at([0,-.645,front],()=>{
      extinguisher(b,[.21,.035,0])
      annulus(b,[-.2,.18,.006],.055,.044,.008,m.aluminum,'metal',30)
      b.disc([-.2,.18,-.012],.046,.004,0x2b3034,'rubber',26);vent(b,[-.2,.18,-.012],.06,.06)
      // Two emergency breathing masks in a bright case below the vent.
      cover(b,[-.17,-.06,.062],.27,.2,.062,0xd6d4ca,'polymer',.02)
      b.box([-.17,.043,.066],[.11,.02,.02],0x2b3136,'polymer',.006)
      for(const s of pair)b.box([-.17+s*.08,-.155,.064],[.034,.016,.014],m.nickel,'metal',.003)
      webbing(b,[-.17,-.06,.066],.3,.03,0,0x36506a,.003)
      b.detail(()=>{
        b.box([-.17,.005,.0632],[.19,.036,.001],0xc8452f)
        write(b,[-.17,.005,.0639],.0135,'BREATHING MASKS',0xf1efe6,{lift:.0002,weight:.18})
        write(b,[-.17,-.105,.0626],.0105,'PBA  QTY 2  EXP 2028',0x20262b,{lift:.0002})
      })
      firePort(b,[.03,.15,0],'NOD2S4-F2');compass(b,[.21,-.24,0],'STBD')
    })
  },false)
}

function pantry(b:Build,w:number,h:number){
  frame(b,'Forward lockers',w,h,()=>{
    const W=w-.086
    sheetPanel(b,[0,.79,front],W,.29)
    b.at([0,.79,front],()=>{
      firePort(b,[-.31,-.045,0],'NOD2P1-F1');stowTag(b,-.13,-.045,0,'0211');wayTo(b,[.2,.01,0],.03,'KIBO',Math.PI)
      hooks(b,[[.38,-.05],[.38,-.01]],0,.034);write(b,[.12,-.07,.0003],.018,'CREW PREFERENCE FOOD',0x20262b,{lift:.0001})
    })
    const names=['TORTILLAS','COFFEE  TEA','SPICES','DESSERTS','DRINKS','SOUPS']
    for(let i=0;i<6;i++)drawer(b,[(i%2-.5)*W/2,.52-.235*(i>>1),front],W/2-.006,.228,names[i],11+i,i%4===1?0xb9c0c4:0xb0b4b1)
    const cords=mountedLaptop(b,[.0802,.379,.29],[.05,.033,.025],3,'SSC 11',1.04,-1.3,-1)
    elbowArm(b,[-.02,.62,front+.012],[-.13,.45,.19],[.075,.35,.235])
    tetherLaptop(b,cords,[-.37,.2,front+.012],-1)
    sheetPanel(b,[0,-.137,front],W,.13,{pitch:.21})
    b.at([0,-.137,front],()=>{stowTag(b,-.3,0,0,'0215');hooks(b,[[.3,0],[.26,0],[-.1,.02]],0,.034);plug(b,[.12,0,0],.028)})
    // Loose food packs fill a net above the deck.
    const r=new Random(6127)
    b.at([0,-.55,front-.02],()=>{
      cover(b,[0,0,0],W,.68,.03,0x9da2a0,'metal')
      for(let i=0;i<4;i++)bag(b,r,[(i%2-.5)*W*.48,(.5-(i>>1))*.325,.004],W*.49,.335,.13+.02*(i%3),.04*Math.sin(i*3))
      net(b,W-.05,.64,7,6,(x,y)=>.184*Math.max(.15,1-(2*x/(W-.02))**8)*Math.max(.15,1-(2*y/.67)**8)+.016)
    })
  },false)
}

function cargo(b:Build,w:number,h:number){
  frame(b,'Return stowage',w,h,()=>{
    const W=w-.086,r=new Random(7207)
    sheetPanel(b,[0,.8,front],W,.27)
    b.at([0,.8,front],()=>{
      firePort(b,[.27,-.06,0],'NOD2S1-F1',-1);stowTag(b,.08,-.06,0,'0212');wayTo(b,[-.18,-.05,0],.028,'COLUMBUS',0)
      hooks(b,[[-.38,.02],[-.34,.02]],0,.034)
    })
    cover(b,[0,-.13,front-.02],W,1.56,.03,0x8e9391,'metal')
    const heights=[.5,.36,.62],names=['0.5-5180','M02-4071','1.0-5016']
    let y=.64
    for(let i=0;i<3;i++){
      const H=heights[i]
      y-=H/2+.008
      bag(b,r,[.012*Math.sin(i*4),y,front-.016],W*.95,H,[.2,.175,.23][i],.02*Math.sin(i*5))
      bagTag(b,[-W*.03,y+H*[.29,.31,.27][i],front-.019+crown([.2,.175,.23][i])],names[i])
      y-=H/2+.008
    }
    for(const [i,q] of [.34,-.11,-.62].entries())lash(b,q,front-.016,W/2-.01,[[0,W*.95,[.2,.175,.23][i]]])
  })
}

export function harmonyRack(b:Build,w:number,h:number,section:number,side:number){
  const wall=side>0?[bench,power,pantry]:[clothing,comms,cargo]
  wall[Math.min(2,section-1)](b,w,h)
}

// Deck and overhead closeouts. Local +x runs across the cabin.
export function harmonySlab(b:Build,w:number,h:number,section:number,up:boolean){
  const n=Math.min(2,section-1)
  b.box([0,0,.006],[w-.006,h-.006,.03],0x41474a,'metal')
  b.fitting(up?'Overhead closeout':'Deck closeout',[0,0,0],w,h,()=>{
    const z=.05,W=(w-.1)/2
    for(const s of pair){
      const x=s*(W/2+.004)
      const bore:[number,number,number][]=n===1&&s>0?[[.16,0,.058]]:[]
      sheetPanel(b,[x,0,z],W-.004,h-.016,{bores:bore})
      seatTrack(b,[s*(w/2-.026),0,z-.008],h-.01)
      b.at([x,0,z],()=>{
        const serial='NOD2'+(up?'O':'D')+[4,3,1][n]
        firePort(b,[s*.24,h*.33,0],serial+'-F'+(s>0?1:2),-s)
        stowTag(b,-s*.18,h*.33,0,'02'+(21+n*2+(s>0?1:0)+(up?6:0)))
        hooks(b,pads.map(([x,y],i)=>[(x*.7+(i%3-1)*.05)+.02*Math.sin(i+n*3+s),(y>.2?y*.55:y)*h*.9-.03] as [number,number])
          .filter(([u,v])=>n===2&&s<0?Math.abs(v+.05)>.05||Math.abs(u)>.26:!bore.length||Math.hypot(u-.16,v-.03)>.13),0)
        if(bore.length)valvePort(b,[.16,0,0],.058,(up?'OVHD':'DECK')+' AFT IMV VALVE')
      })
      if(n!==1)rail(b,[s*(w/2-.026),0,z],h*.62)
    }
    if(n===0){
      if(up){
        // Cabin air enters through long slots in the overhead.
        cover(b,[-.42,-.08,z+.012],.66,.13,.012,m.aluminum,'metal');vent(b,[-.42,-.08,z+.012],.63,.1,true)
        compass(b,[-.42,.09,z],'OVHD')
        rail(b,[.44,-.12,z],.62,false)
        cableHank(b,[.62,.14,z],.075,.055,0xe0dccd,'HDMI 5M',.3)
      }else{
        cover(b,[.42,-.08,z+.012],.5,.2,.012,m.aluminum,'metal');vent(b,[.42,-.08,z+.012],.47,.17,true)
        compass(b,[-.4,.08,z],'DECK')
        footLoops(b,[-.42,-.13,z])
      }
    }else if(n===1){
      if(up){
        const r=new Random(311)
        bag(b,r,[-.42,-.02,z],.62,.42,.15,.02);bagTag(b,[-.44,.1,z+crown(.15)-.003],'M01-3344')
        for(const s of pair)b.at([-.42,0,0],()=>lash(b,s*.09-.02,z,.37,[[0,.62,.15]]))
      }else{rail(b,[-.42,-.2,z],.66,false);footLoops(b,[-.42,.05,z]);wayTo(b,[.3,-.27,z],.026,'LAB',-Math.PI/2)}
    }else{
      wayTo(b,[-.42,-.05,z],.034,up?'PMA-3':'NADIR PORT',-Math.PI/2)
      if(!up)footLoops(b,[.42,-.1,z])
      else{
        cover(b,[.42,-.06,z+.02],.3,.2,.02,m.aluminum,'metal')
        for(let i=0;i<3;i++)annulus(b,[.33+i*.09,-.06,z+.026],.036,.028,.01,0x8c9091,'metal',26)
        for(let i=0;i<3;i++)b.disc([.33+i*.09,-.06,z+.021],.029,.004,0x20262a,'rubber',24)
        b.detail(()=>write(b,[.42,.02,z+.0204],.012,'SMOKE DETECTOR 2',0x20262b,{lift:.0002}))
      }
    }
  })
}

/** Two adjustable loops to hook a foot under, on a common blue base. */
export function footLoops(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.012],.4,.115,.012,0x9da3a3,'metal')
    for(const s of pair){
      const arc=Array.from({length:11},(_,i):XYZ=>{const a=Math.PI*i/10;return [s*.1-.072*Math.cos(a),0,.014+.066*Math.sin(a)]})
      b.loft(arc.map(([x,,z]):XYZ[]=>[[x,-.021,z],[x,.021,z],[x*1.0+(x-s*.1)*.05,.021,z+.004],[x+(x-s*.1)*.05,-.021,z+.004]]),0x2a5b8c,'soft')
      b.box([s*.1+.062,0,.05],[.013,.05,.032],m.nickel,'metal',.003)
      b.detail(()=>{for(const t of pair)for(const u of pair)screw(b,s*.1+u*.077,t*.043,.012,.0045)})
    }
    b.detail(()=>write(b,[0,-.045,.0123],.009,'FOOT RESTRAINT',0x20262b,{lift:.0001}))
  })
}

const berth=(name:string,face:string,radius=.655)=>({destination:{id:'port',name,mark:'US'},connection:{radius,round:false},face}) as unknown as Opening
/** A shut hatch in the deck or overhead ring, opposite Kibo and Columbus. */
export function shutPort(b:Build,room:Room,w:number,h:number,name:string,leaf:string,shaded=false){
  const door=berth(name,'floor')
  rim(b,room,w,h,0,door)
  hatchLeaf(b,[0,0,-.03],door.connection.radius-.023,{name:leaf,shaded})
}

export function forwardEnd(b:Build,room:Room){
  const r=room.radius,door=berth('PMA-2','end')
  rim(b,room,r,r,.26,door)
  hatchLeaf(b,[0,0,-.03],door.connection.radius-.023,{name:'FORWARD HATCH',shaded:true})
  b.fitting('Forward bulkhead',[0,0,0],2*r,2*r,()=>{
    for(const s of pair){
      compass(b,[s*(r-.075),.02,.03],s<0?'PORT':'STBD',s*-Math.PI/2)
      crewPatch(b,[s*.99,.62,.001],.12,s<0?16:21,s*.05)
      crewPatch(b,[s*1.12,.52,.001],.115,s<0?18:10,-s*.06)
    }
    compass(b,[-.47,r-.12,.002],'OVHD');compass(b,[.47,-r+.1,.002],'DECK')
    wayTo(b,[-.3,-r+.1,.002],.036,'PMA-2',Math.PI/2)
    hooks(b,[[-.86,-.92],[-.82,-.92],[.88,-.86],[.7,1.05]],.001)
  })
}

// The ring of sleeping cabins ends in open corners between its padded
// returns and the raceways. A gusset closes each one off.
export function quarterCorners(b:Build){
  const half5=quarterWidth/2-quarterZ
  const z=quarterZ+quarterWidth/2+.026
  for(const sx of pair)for(const sy of pair)b.at([0,0,z],()=>{
    const at=(x:number,y:number):[number,number]=>[sx*x,sy*y]
    const edge=[at(.8,.766),at(.97,.79),at(1.3,.87),at(1.33,1.05),at(1.05,1.33),at(.87,1.3),at(.79,.97),at(.766,.8)]
    stamp(b,polygon(edge),0,.02,0xc9cac4,'paint')
    const inner=edge.map(([x,y])=>[x*.955+sx*.048,y*.955+sy*.048])
    stamp(b,polygon(inner),.0035,.004,0xb2b6b4,'metal')
    for(const [x,y] of inner)stud(b,x*.96+sx*.043,y*.96+sy*.043,.0035,.0065,x*7)
    for(const t of [-.09,.09])b.box([sx*(1.0+t),sy*(1.0-t),.006],[.05,.05,.005],0x8f9593,'soft')
  })
  // Quilts lie over the bare ends of the cabins, beside the racks.
  for(const [i,name] of ['PORT','OVERHEAD','STARBOARD','DECK'].entries())b.at([0,0,half5*-1+quarterWidth+.0005],()=>{
    b.fitting('Cabin end quilt',[.945,0,0],.32,1.4,()=>{
      quilt(b,[0,0,0],.3,1.34,2,8,.012,0xd6d4ca)
      for(const s of pair){
        b.box([s*.149,0,.006],[.012,1.352,.009],0x8f9695,'soft');b.box([0,s*.67,.006],[.3,.012,.009],0x8f9695,'soft')
        for(const t of [-.4,0,.4])b.box([s*.149,t,.012],[.022,.05,.006],0xb9b4a5,'soft')
      }
      const turn=[0,-Math.PI/2,Math.PI,Math.PI/2][i]
      b.at([0,i===3?-.42:.42,.0135],()=>{
        b.box([0,0,0],[.17,.062,.003],0xf0eee4,'polymer',.001)
        b.detail(()=>{write(b,[0,.011,.0016],Math.min(.0165,.15/script(name).width),name,0x1f4f7d,{lift:.0002,weight:.19});write(b,[0,-.014,.0016],.0085,'CREW QUARTERS  NOD2',0x20262b,{lift:.0002})})
      },[0,0,turn])
      if(i%2){
        // The daily plan and stowage checklist clip to rigid pads across
        // the quilt. Turn the lettering upright from the main aisle.
        b.at([0,i===1?-.113:.14,.0135],()=>{
          b.box([0,0,-.005],[.177,.229,.015],i===1?0x617998:0x86887a,'soft',.005)
          clippedNotes(b,[0,0,.002],.147,.194,i===3)
        },[0,0,turn])
      }else{
        // A slip pocket for papers and a lamp, sewn on at waist height.
        const y=i?-.16:.05
        b.at([0,y,.012],()=>{
          cover(b,[0,0,.012],.2,.2,.013,i?0x5d7688:0x7c8576,'soft',.012);b.box([0,.098,.015],[.2,.014,.013],0x3b4348,'soft',.004)
          b.at([-.03,.1,.004],()=>b.box([0,0,0],[.1,.1,.006],0xeceae0,'soft',.001),[0,0,.06]);b.at([.055,.1,.006],()=>b.box([0,0,0],[.036,.11,.012],0x23282c,'polymer',.004),[0,0,-.05])
          webbing(b,[0,-.03,.0135],.2,.022,0,0x36424a,.002)
        },[0,0,turn])
      }
    })
  },[0,0,i*Math.PI/2])
  // The raceways stop short of these cabins. Plain panels carry on in the
  // corners behind them, as far as the hatch into Destiny.
  const end=modules.harmony.length/2,depth=end-(half5+.004),at=modules.harmony.radius*.87
  for(const sx of pair)for(const sy of pair)b.at([sx*at,sy*at,-(end+half5)/2],()=>{
    b.at([0,0,0],()=>{
      b.box([0,0,-.041],[.476,depth,.082],0x677179,'metal')
      // The square bulkhead stops short of the diagonal at its corners.
      // Turn the raceway cap inward to meet it at the Destiny end.
      b.box([0,depth/2-.012,.032],[.526,.028,.141],0xb2b6b4,'metal')
      b.fitting('Corner closeout',[0,0,.002],.47,depth,()=>{
        sheetPanel(b,[0,0,.012],.44,depth-.012,{pitch:.11,color:0xcfcfc8})
        cover(b,[-.09,0,.02],.12,.1,.008,m.aluminum,'metal',.006);vent(b,[-.09,0,.02],.1,.08,true)
        stowTag(b,.09,.02*sy,.012,'0'+(231+(sx>0?1:0)+(sy>0?2:0)))
        hooks(b,[[.15,-.06]],.0125)
        line(b,[[.2,depth/2,.03],[.195,.02,.036],[.202,-depth/2,.03]],.009,{jacket:'loom',ties:[.3,.7]})
      })
    },[-Math.PI/2,0,0])
  },[0,0,Math.atan2(-sy,-sx)-Math.PI/2])
  quarterCloseouts(b)
}

/** Narrow closeout left over between the last rack and a bulkhead. */
export function endStrip(b:Build,w:number,h:number,vertical:boolean,code:string,seed:number){
  b.box([0,0,.012],[w-.006,h-.006,.04],0x4a5154,'metal')
  b.fitting('End closeout',[0,0,.05],w,h,()=>{
    const z=.052,W=vertical?w:h,L=vertical?h:w
    // On deck and overhead the long side runs across the cabin.
    b.at([0,0,z],()=>{
      sheetPanel(b,[0,0,0],W-.014,L-.02,{pitch:.21})
      if(W<.2)return
      const k=Math.min(W*.62,.2)
      vent(b,[0,L*.2,.001],k,.17,true)
      if(W>.24)firePort(b,[-.02,-L*.02,0],code+'-F1',seed%2?1:-1)
      stowTag(b,.02,-L*.12,0,'03'+(20+seed));hooks(b,[[-W*.24,-L*.17],[W*.2,L*.36],[W*.24,-L*.31]],0,.034)
      if(vertical)cableHank(b,[0,-L*.25,0],Math.min(.075,W*.24),.05,seed%2?0x24282c:0xdcd6c6,seed%2?'SPARE USB':'SPARE CAT6',.2)
      plug(b,[-W*.12,L*.37,0],.026)
    },vertical?[0,0,0]:[0,0,Math.PI/2])
  })
}

/** Signs, hook tape and a fire port on the bare metal round an end hatch. */
export function bulkheadTrim(b:Build,room:Room,to:string){
  const r=room.radius,code={unity:'NOD1',harmony:'NOD2',tranquility:'NOD3'}[room.id as 'unity']
  b.fitting('Bulkhead signs',[0,0,0],2*r,2*r,()=>{
    wayTo(b,[.52,-r+.33,.001],.04,to==='bishop'?'BISHOP':to==='unity'?'NODE 1':'LAB',Math.PI/2)
    firePort(b,[-.55,-r+.33,.001],code+(to==='bishop'?'B':'A')+'-F1');stowTag(b,-.72,-r+.33,.001,'0'+(101+to.length*7))
    hooks(b,[[-1.0,-.72],[-.96,-.72],[1.02,-.76],[.72,-.98],[-.86,-.9],[.95,.86],[-.42,r-.1],[1.05,.62]],.0008)
    plug(b,[1.06,-.88,.001],.028)
    for(const s of pair)b.at([s*.96,-.8,.001],()=>{
      // Bonding strap between the bulkhead and the rack behind it.
      cover(b,[0,0,.009],.05,.03,.009,m.aluminum,'metal');b.detail(()=>screw(b,.012,0,.009,.0045))
      cover(b,[s*.03,-.13,.009],.03,.03,.009,m.aluminum,'metal');b.detail(()=>screw(b,s*.03,-.136,.009,.0045))
      line(b,[[-.01,0,.012],[-s*.03,-.04,.03],[-s*.01,-.09,.03],[s*.03,-.122,.012]],.0044,{jacket:'braid'})
    })
  })
}
