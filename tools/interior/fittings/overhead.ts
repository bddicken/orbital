import type {Room} from '../../../src/station/layout'
import {Build,Random,palette as p,type Paint,type XYZ} from '../mesh'
import {cover,grab,led,metal as m,screw,studs,vent} from './mechanical'
import {closeout,fasteners,perforated,seatTrack,stowageCard,stowageTile} from './closeout'
import {handrail} from './handrail'
import {cargoBag,crowd,spread} from './cargo-bag'
import {legend,stock,warning} from './markings'
import {pad,webbing} from './restraints'
import {facets,sheet} from './flexible'
import {line} from './lines'
import {port,toggle} from './ports'
import {rim} from './shell'
import {page} from './pages'
import {alternateQuarters} from './columbus-casa'
import {columbusPlates} from './columbus-plates'
import {basicExpress} from './basic-express'
import {fluidScience} from './fluid-science'
import {overheadPayload} from './overhead-payloads'

const pair=[-1,1]

function beams(b:Build,w:number,h:number,z:number){
  for(const s of pair){
    b.box([0,s*(h*.5-.017),z-.012],[w,.033,.05],0xa6a8a5,'metal')
    seatTrack(b,[0,s*(h*.5-.017),z+.0165],w-.09,false,.03)
    b.box([s*.468*w,0,z-.012],[.042,h-.066,.05],p.alum,'metal')
    b.detail(()=>{for(let i=-5;i<=5;i++)screw(b,s*.468*w,i*.088,z+.013,.0046)})
  }
}

// Zero-g stowage rack: a grid of cloth-fronted pockets sewn to a common
// web, with a snap at every crossing and a blue loop to pull each one open.
export function pockets(b:Build,w:number,h:number,z:number,seed:number,calm?:[number,number,number,number],cols=5,rows=4){
  const W=w-.13,H=h-.075,dx=W/cols,dy=H/rows,r=new Random(seed*97+11)
  b.box([0,0,z-.02],[W+.01,H+.01,.016],0xcfc9ba,'soft')
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i-(cols-1)*.5)*dx,y=((rows-1)*.5-j)*dy,k=i+j*cols
    const quiet=calm&&Math.abs(x-calm[0])<calm[2]+dx*.5&&Math.abs(y-calm[1])<calm[3]+dy*.5
    const puff=quiet?.003:r.range(.009,.027),a=r.range(0,6.28),c=r.range(0,6.28)
    const tint=r.pick([0xefebdf,0xf2eee3,0xebe6d8,0xf3f0e8])
    const skin=(u:number,v:number,lift=0):XYZ=>{
      const s=2*u-1,t=2*v-1,slack=Math.max(0,(1-s**4)*(1-t**4))
      return [x+s*dx*.494,y+t*dy*.494,z-.002+slack*(puff+(quiet?0:.0042*Math.sin(6*s+4*t+a)+.003*Math.sin(11*t-5*s+c)))+
        (quiet?0:.0024*(1-slack)*Math.sin(13*s+9*t+c))+lift]
    }
    const lay=facets((s,t)=>skin(crowd(s),crowd(t)),9,8)
    // Rows crowd at the seams, so the shade in the valley stays a thin line.
    sheet(b,9,8,(u,v)=>skin(crowd(u),crowd(v)),tint,'canvas')
    b.detail(()=>{
      const edge:XYZ[]=[]
      for(let q=0;q<=8;q++)edge.push(skin(crowd(q/8),0,.0008))
      b.cable(edge,.0017,0xb7ad95,'soft',8,4)
      b.cable(Array.from({length:9},(_,q)=>skin(0,crowd(q/8),.0008)),.0017,0xb7ad95,'soft',8,4)
      b.disc([x-dx*.5,y-dy*.5,z-.001],.0066,.006,m.nickel,'metal',12)
    })
    if(!quiet&&r.chance(.75)){
      // Pocket and card bend with the cloth they are sewn to.
      const u=r.range(.32,.56),over=(du:number,dv:number,lift:number)=>(s:number,t:number):XYZ=>{
        const q=lay(spread(u+(s-.5)*du/dx),spread(.66+(t-.5)*dv/dy));return [q[0],q[1],q[2]+lift]}
      // A stitched border around the card. Keep the opening clear
      // instead of triangulating a second, differently bowed face
      // right below the print.
      const card=over(.092,.0586,.0034)
      const rim=(p:typeof card):XYZ[]=>[
        ...Array.from({length:9},(_,i)=>p(i/9,0)),
        ...Array.from({length:6},(_,i)=>p(1,i/6)),
        ...Array.from({length:9},(_,i)=>p(1-i/9,1)),
        ...Array.from({length:6},(_,i)=>p(0,1-i/6)),
      ]
      b.loft([rim(over(.118,.086,-.001)),rim(over(.118,.086,.0022)),rim(card)],0xd9d5bd)
      sheet(b,9,6,card,0xffffff,'print',stowageTile(Math.floor(r.range(0,400))))
    }
    if(!quiet&&k%3!==1){
      const at=skin(.5,.2,.003),bow=r.range(.018,.032),lean=r.range(-.02,.02),loop:XYZ[][]=[]
      for(let q=0;q<=8;q++){
        const t=q/8-.5,lz=bow*(1-4*t*t)
        loop.push([[at[0]+t*.082,at[1]-.009+lean*(1-4*t*t),at[2]+lz],[at[0]+t*.082,at[1]+.009+lean*(1-4*t*t),at[2]+lz],
          [at[0]+t*.082,at[1]+.009+lean*(1-4*t*t),at[2]+lz+.0022],[at[0]+t*.082,at[1]-.009+lean*(1-4*t*t),at[2]+lz+.0022]])
      }
      b.loft(loop,0x5d7a96,'soft')
    }
  }
}

// Resupply rack in the logistics position: soft bags on a shelf frame,
// strapped one by one because there is no "down" to hold them.
function strapped(b:Build,w:number,h:number,z:number,seed:number){
  const W=w-.13,H=h-.09,navy=0x2b5488,wide=[.35,.33,.32]
  b.box([0,0,z-.052],[W,H,.014],0xc9c7be,'metal')
  for(const s of [-.16,.17])b.box([s*W,0,z-.022],[.034,H,.05],m.aluminum,'metal')
  let x=-W*.5
  for(const [i,share] of wide.entries()){
    const bw=W*share-.016,cx=x+W*share*.5
    x+=W*share
    if(seed%2===0&&i===2){
      // A blanking plate stands in the third position, held by hook tape.
      cover(b,[cx,0,z-.01],bw,H*.94,.012,0x4a76ad,'paint',.016)
      studs(b,[cx,0,z-.01],bw-.04,H*.87,true,.006)
      for(const s of pair)for(const t of pair)pad(b,[cx+s*bw*.38,t*H*.33,z-.01],.05,.028,0x1b1e22)
      page(b,[cx-.02,.04,z-.009],'stowage',{w:.19,angle:.06,hold:'tape',curl:.022})
      grab(b,[cx,-H*.36,z-.01],.18,.04,.0075,m.aluminum)
      continue
    }
    cargoBag(b,[cx,(i-1)*.006,z-.047],bw,H*(.95-.04*i),.118+.012*i,
      {seed:seed*7+i,quilt:.082,angle:(i-1)*.012,marks:[['0817','J0031'],['Clothing'],['0935','Towels']][(i+seed)%3],
        bands:pair.map(s=>({x:s*bw*.3,tint:s<0?0xcbb27c:navy,reach:H*.475,foot:.07}))})
  }
}

// Fixed avionics behind removable covers. Power converters shed heat
// through a cold plate, so each unit sits on a finned base.
function avionics(b:Build,w:number,h:number,z:number,code:string,seed:number,kind:number){
  const W=w-.128,H=h-.075,t=W/3,cool:Paint=0xcfd1cf
  for(const s of pair)closeout(b,[s*t,0,z],t-.004,H,
    {code:code+(s<0?'_A':'_C'),seed,cards:2,pads:3,tint:cool,port:s===(seed%2?1:-1)?[0,-.31]:undefined,hinge:s<0?1:undefined})
  b.box([0,0,z-.022],[t-.004,H,.012],0x5b5f60,'metal')
  if(kind===0){
    // Two converter units with their output breakers and heavy leads.
    for(const [i,y] of [.255,-.21].entries())b.at([0,y,z],()=>{
      const uh=i?.44:.36
      cover(b,[0,0,.034],t-.05,uh,.052,0xcfd0cc,'paint',.012)
      studs(b,[0,0,.034],t-.085,uh-.036,true,.0056)
      for(let k=0;k<11;k++)b.box([(k-5)*.026,uh*.5-.055,.037],[.006,.07,.012],m.aluminum,'metal')
      legend(b,[-.055,i?-uh*.4:uh*.09,.0346],.17,.021,i?'DC CONVERTER  B':'DC CONVERTER  A')
      stock(b,[.13,uh*.09,.0346],.08,seed+i*5)
      for(const s of pair)grab(b,[s*(t*.5-.048),0,.034],uh*.5,.033,.0066,m.aluminum,true)
      for(let k=0;k<4;k++){
        port(b,[(k-1.5)*.071,-uh*.18,.034],.0185,k===1||k===2?'plug':'power',k%2?1:-1)
        b.detail(()=>legend(b,[(k-1.5)*.071,-uh*.18+.033,.0346],.036,.0098,'J'+(k+1+i*4),'foil'))
      }
      led(b,-.13,uh*.02,.034,true)
      warning(b,[.105,-uh*.38,.0346],.072,'power')
    })
    for(const s of pair)line(b,[[s*.0355,.19,.085],[s*.052,.145,.11],[s*.082,.02,.098],[s*.06,-.12,.105],[s*.0355,-.289,.085]].map(([x,y,zz]):XYZ=>[x,y,z+zz-.004]),
      .0098,{jacket:'loom',ties:[.22,.5,.78],leads:s<0?[m.ceramic,0xd6d2c3,0xb23a2c]:[m.gun,0x3c4044,m.ceramic],tags:[[.36,s<0?'W201':'W202']]})
  }else if(kind===1){
    // Communications: slide-in boxes with paired handles.
    for(let i=0;i<4;i++)b.at([0,H*(.375-.25*i),z],()=>{
      const uh=H*.25-.008,tint=[0xd4d3ca,0xc6cbcc,0xd4d3ca,0x3b4146][i]
      cover(b,[0,0,.02],t-.01,uh,.038,tint,'paint',.008)
      for(const s of pair)grab(b,[s*(t*.5-.034),0,.02],uh*.6,.036,.0064,m.aluminum,true)
      const title=['PROXIMITY LINK','S-BAND ROUTER','VIDEO SWITCH','AUDIO BUS'][i]
      legend(b,[-.03,uh*.33,.0206],.17,.0175,title,i===3?'black':'light')
      if(i===0)for(let k=0;k<5;k++)led(b,-.15+.035*k,-.02,.02,k%3!==2,k===4?0xe8a02d:0x4ec571,.0042)
      if(i===0)for(let k=0;k<3;k++)toggle(b,[.075+.045*k,-.018,.02],.0062,k!==1)
      if(i===1)for(let k=0;k<6;k++)port(b,[-.15+.06*k,-.03,.02],.0135,k%2?'signal':'plug',k%2?1:-1)
      if(i===2){vent(b,[-.09,-.025,.0205],.16,.1);for(let k=0;k<3;k++)port(b,[.04+.048*k,-.028,.02],.0128,'signal')}
      if(i===3){vent(b,[.085,-.02,.0205],.15,.1,true);for(let k=0;k<2;k++)port(b,[-.13+.07*k,-.025,.02],.0165,'plug')}
      stock(b,[.13,uh*.33,.0206],.062,seed+i*3)
    })
    for(const [i,x] of [-.12,0,.12].entries())line(b,[[x-.03,H*.125-.03,.055],[x-.05,H*.1-.06,.08+.008*i],[-.17-.016*i,.01,.074+.006*i],[-.205-.016*i,-.09,.07],[-.19-.012*i,-H*.27,.078],[-.13+.07*(i%2),-H*.375-.025,.06]]
      .map(([a,c,d]):XYZ=>[a,c,z+d]),.0052,{color:[0x2d3134,0xd9d6ca,0x335f8f][i],ties:[.3,.6],tags:i===0?[[.42,'1553 B']]:[]})
  }else{
    // Data management: a card cage behind a perforated door.
    const flip=seed>10?-1:1
    b.at([0,flip>0?.2:-.2,z],()=>{
      cover(b,[0,0,.004],t-.012,H*.55,.018,0xd2d1c8,'paint',.009)
      fasteners(b,t-.012,H*.55,.004,.1)
      perforated(b,[0,.02,.005],t-.1,H*.33,0xa9adad)
      rim(b,[0,.02,.013],t-.085,H*.33+.015,.01,.008,.01,m.nickel,'metal',3)
      legend(b,[-.05,H*.225,.0046],.2,.021,seed>10?'DATA MANAGEMENT  1':'DATA MANAGEMENT  2')
      stock(b,[t*.31,H*.225,.0046],.075,seed)
      for(let k=0;k<4;k++)led(b,-.09+.03*k,-H*.215,.004,k<3,0x4ec571,.0042)
      legend(b,[.09,-H*.215,.0046],.1,.014,'MASTER / STANDBY','foil')
    })
    b.at([0,-flip*.31,z],()=>{
      cover(b,[0,0,.004],t-.012,H*.38,.018,0xd9d6cb,'paint',.009)
      fasteners(b,t-.012,H*.38,.004,.1)
      for(let k=0;k<8;k++){
        const x=(k%4-1.5)*.088,y=k<4?.075:-.035
        port(b,[x,y,.004],.0185,[0,2,5].includes(k)?'plug':k%3?'signal':'blank',k%2?1:-1)
        b.detail(()=>legend(b,[x,y+.036,.0046],.04,.0105,'P'+(11+k),'foil'))
      }
      line(b,[[-.132,.075,.052],[-.14,.02,.086],[-.09,-.075,.092],[0,-.06,.09],[-.044,-.035,.054]],.0072,{jacket:'tracer',ties:[.35,.7],tags:[[.52,'serial']]})
      line(b,[[.044,.075,.052],[.055,.03,.09],[.12,-.03,.1],[.14,-.13,.07],[.135,-.155,.01]],.0072,{color:m.ceramic,ties:[.4],tags:[[.6,'W 33']]})
      b.box([.135,-.158,.012],[.034,.02,.016],m.iron,'metal',.003)
    })
  }
}

// Metal-fronted resupply lockers with paired pull latches.
export function doors(b:Build,w:number,h:number,z:number,cols=4,rows=3){
  const W=w-.128,H=h-.075,dx=W/cols,dy=H/rows
  b.box([0,0,z-.022],[W,H,.012],0x5b5f60,'metal')
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    // A double-width door breaks the grid in the middle row.
    if(cols>2&&j===1&&i===2)continue
    const wide=cols>2&&j===1&&i===1,k=i+j*cols,x=(i-(cols-1)*.5)*dx+(wide?dx*.5:0),y=((rows-1)*.5-j)*dy
    const dw=(wide?2:1)*dx-.007,dh=dy-.007
    b.at([x,y,z],()=>{
      const tint=k%5===2?0xd1d6d8:k%3===1?0xe2dfd4:0xdad7cb
      cover(b,[0,0,0],dw,dh,.018,tint,'paint',.012)
      // Stiffening beads pressed into the skin.
      for(const s of pair)b.box([0,s*dh*.31,.0012],[dw*.66,.009,.0036],tint,'paint',.0016)
      for(const s of wide?[-.24,.24]:[0]){
        const lx=s*dw
        cover(b,[lx,-dh*.09,.0035],.082,.054,.005,m.iron,'metal',.006)
        b.box([lx,-dh*.09-.008,.0085],[.066,.03,.0075],m.aluminum,'metal',.003)
        b.rod([lx-.034,-dh*.09+.013,.0075],[lx+.034,-dh*.09+.013,.0075],.0045,m.silver,'metal',10)
        b.detail(()=>{for(const t of pair)screw(b,lx+t*.0355,-dh*.09-.021,.0035,.0032)})
      }
      for(const s of pair){
        b.rod([-dw*.5+.001,s*dh*.3-.022,.002],[-dw*.5+.001,s*dh*.3+.022,.002],.0046,m.nickel,'metal',8)
      }
      stowageCard(b,[wide?0:dw*.12,dh*.13,0],k*29+3,k%2?.012:-.018,.086)
      if(k%4===0)pad(b,[-dw*.3,dh*.12,0],.044,.044)
      b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,s*(dw*.5-.014),t*(dh*.5-.014),0,.0042)})
    })
  }
}

export function overheadRack(b:Build,room:Room,w:number,h:number,n:number,title:string){
  const code=room.code+'1O'+(room.id==='destiny'?6-n:n+1),z=.094
  b.fitting('Overhead '+code,[0,0,0],w,h,()=>{
    if(title==='FSL')b.box([0,0,-.367],[w,h,.036],p.dark,'metal')
    else if(title!=='CASA')b.box([0,0,.026],[w,h,.064],0xa3a6a4,'metal')
    beams(b,w,h,z+.016)
    if(room.id==='columbus'&&title!=='ZSR 3'){
      const plates=columbusPlates()
      b.at([0,0,.119],()=>{
        if(title==='FSL')fluidScience(b,plates)
        else if(title==='EXPRESS 10B')basicExpress(b,plates)
        else if(title==='CASA')alternateQuarters(b,plates,room.radius-.119)
        else throw Error('Unknown Columbus rack '+title)
      },[0,0,-Math.PI/2])
      handrail(b,[0,-.517,.136],1.355)
      return
    }
    if(title.startsWith('EXPRESS')||title.startsWith('MSRR'))overheadPayload(b,title)
    else if(room.id==='columbus'){
      // Crews keep a chessboard on the third rack, so its pocket is flat.
      pockets(b,w,h,z+.006,n+1,[-.2,-.1,.1,.1])
      for(const s of pair)webbing(b,[s*w*.3,0,z+.05],h-.09,.024,Math.PI/2,0xcdc6b2,-.004,s+n)
    }else if(title.startsWith('JRSR'))strapped(b,w,h,z,n)
    else if(title==='RSR')doors(b,w,h,z)
    else avionics(b,w,h,z,code,n*5+(room.id==='kibo'?3:8),title.startsWith('DDCU')?0:title.startsWith('ICS')?1:2)
    legend(b,[-w*.5+.13,h*.5-.017,z+.0349],.16,.022,title)
    if(title.startsWith('EXPRESS')||title.startsWith('MSRR'))return
    const y=-h*.5+.017,top=z+.036
    if(n%2)handrail(b,[-w*.24,y,top],.52),handrail(b,[w*.19,y,top],.66)
    else handrail(b,[w*.04,y,top],1.04)
  })
}
