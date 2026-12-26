import type {Room} from '../../../src/station/layout'
import {Build,Random,palette as p,type Paint,type XYZ} from '../mesh'
import {cover,led,metal as m,screw,vent} from './mechanical'
import {closeout,dots,fasteners,perforated,seatTrack,stowageCard,firePort} from './closeout'
import {footPlate,handrail} from './handrail'
import {cargoBag,foamBlock,marker as markerTile} from './cargo-bag'
import {legend,stock,warning} from './markings'
import {webbing} from './restraints'
import {annulus} from './rings'
import {rim} from './shell'
import {sheet} from './flexible'
import {line} from './lines'
import {port} from './ports'
import {page} from './pages'

const pair=[-1,1],face=.053
const cream=0xd2cec0,cool=0xcdd0cf

// Longitudinal structure and the paired tracks along both sides of a rack.
function tray(b:Build,w:number,h:number,open=false){
  if(!open)b.box([0,0,.018],[w-.004,h-.004,.044],0x6d7373,'metal')
  for(const s of pair){
    b.box([0,s*h*.482,.045],[w-.012,.039,.054],p.alum,'metal')
    seatTrack(b,[0,s*h*.482,.0755],w-.02,false,.036)
    b.box([s*(w*.5-.018),0,.045],[.031,h*.925,.03],p.alum,'metal')
    b.detail(()=>{for(let j=-4;j<=4;j++)screw(b,s*(w*.5-.018),j*.112,.06,.0044)})
  }
}

function lockers(b:Build,w:number,h:number,seed:number){
  // Ten hinged lids with cut windows over soft bins.
  const cols=5,rows=2,W=w-.075,H=h*.915,dx=W/cols,dy=H/rows
  b.box([0,0,face-.026],[W,H,.012],0x5d605e,'metal')
  const r=new Random(seed)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i-(cols-1)*.5)*dx,y=((rows-1)*.5-j)*dy,k=i+j*cols
    b.at([x,y,face],()=>{
      const lw=dx-.011,lh=dy-.012,open=lh*.3,oy=lh*.27
      // The lid is a frame around its window. Four bars leave it open.
      cover(b,[0,oy+open*.5+(lh*.5-oy-open*.5)*.5,0],lw,lh*.5-oy-open*.5,.011,cream,'paint',.004)
      cover(b,[0,(oy-open*.5-lh*.5)*.5,0],lw,oy-open*.5+lh*.5,.011,cream,'paint',.004)
      for(const s of pair)cover(b,[s*(lw*.5-.017),oy,0],.034,open,.011,cream,'paint',.002)
      cover(b,[0,oy,0],.018,open,.011,cream,'paint',.002)
      const cloth=r.pick([0xe5e1d3,0xdcd7c6,0xc9d2d4,0xe8e4d8]),phase=r.range(0,6)
      for(const s of pair){
        const cx=s*(lw*.25-.009),cw=lw*.5-.043
        sheet(b,6,5,(u,v)=>[cx+(u-.5)*(cw+.001),oy+(v-.5)*(open+.001),-.0062+.0075*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)*(1+.35*Math.sin(5*u+4*v+phase+s))+
          .0014*Math.sin(9*u+7*v+phase+s)],s*k%3===1?0x9db2bd:cloth,'canvas')
        b.detail(()=>rim(b,[cx,oy,.0006],cw+.006,open+.006,.006,.004,.006,m.nickel,'metal',2))
      }
      b.box([0,-lh*.5+.021,.004],[.062,.025,.008],m.aluminum,'metal',.002)
      b.rod([-.024,-lh*.5+.021,.0095],[.024,-lh*.5+.021,.0095],.0045,m.nickel,'metal',9)
      for(const s of pair)b.rod([s*lw*.3-.026,lh*.5-.004,.002],[s*lw*.3+.026,lh*.5-.004,.002],.0048,m.nickel,'metal',8)
      stowageCard(b,[r.range(-.03,.03),-lh*.19,0],seed+k*7,r.range(-.03,.03),.09)
      b.detail(()=>{for(const s of pair)for(const t of [-.46,0])screw(b,s*(lw*.5-.012),t*lh,0,.0038)})
    })
  }
}

// Adapter plate for soft cargo. Loose straps are coiled in its windows.
function strapFrame(b:Build,x:number,seed:number){
  const w=.67,h=.815,z=.105,r=new Random(seed)
  b.at([x,0,0],()=>{
    for(let i=0;i<4;i++)cover(b,[(i-1.5)*.206,0,z],.052,h,.017,m.silver,'metal',.004)
    for(let j=0;j<5;j++)cover(b,[0,(j-2)*.191,z-.0008],w,.045,.0155,m.silver,'metal',.004)
    for(const s of pair)b.box([s*w*.5,0,z-.026],[.008,h,.05],m.aluminum,'metal')
    for(const s of pair)b.box([0,s*h*.5,z-.026],[w,.008,.05],m.aluminum,'metal')
    b.box([0,0,face+.0015],[w-.01,h-.01,.004],0x474c4e,'metal')
    b.detail(()=>{
      for(let i=0;i<4;i++)for(let j=0;j<5;j++)screw(b,(i-1.5)*.206,(j-2)*.191,z,.0062)
      for(const j of [-1,1])b.box([0,j*.191,z+.0012],[.55,.021,.0024],0xf0efe8,'soft')
    })
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const cx=(i-1)*.206,cy=(j-1.5)*.191,tint=r.pick([0xdedace,0xd8d2c0,0xb9b8b0,0xe8e4d9]),kind=r.f()
      if(kind<.44){
        const R=r.range(.036,.051)
        for(let k=0;k<3;k++)annulus(b,[cx+r.range(-.003,.003),cy,face+.034-k*.0006],R-k*.012,R-k*.012-.0088,.028,k%2?0xc6c0ae:tint,'soft',22)
        b.box([cx+R*.7,cy-.03,face+.02],[.044,.027,.0044],tint,'soft')
        b.box([cx+R*.7+.024,cy-.03,face+.022],[.021,.034,.007],m.nickel,'metal',.002)
      }else if(kind<.8){
        // Folded webbing held by a rubber band.
        for(let k=0;k<5;k++)b.box([cx+r.range(-.007,.007),cy+(k-2)*.0125,face+.018],[.118-r.range(0,.016),.009,.029],k%2?tint:0xc6c0ae,'soft',.0035)
        b.box([cx+.018,cy,face+.019],[.011,.069,.034],0x2a2c2f,'rubber',.003)
      }else{
        b.box([cx,cy,face+.008],[.093,.055,.012],0x3c5a78,'soft',.004)
        dots(b,Array.from({length:6},(_,k)=>[cx+(k-2.5)*.0155,cy] as [number,number]),face+.0145,.0028,m.silver,'metal')
      }
    }
    legend(b,[w*.5-.09,h*.5-.022,z+.0004],.1,.014,'NO STEP','red')
  })
}

// Open hold lined with navy cloth. Straps clip to the seat tracks.
function hold(b:Build,w:number,h:number,seed:number){
  const W=w-.09,H=h*.9,d=.2,navy=0x1d3558
  b.box([0,0,-d-.012],[W+.05,H+.05,.024],0x35383b,'metal')
  sheet(b,16,10,(u,v)=>[(u-.5)*W,(v-.5)*H,-d+.006+.006*Math.sin(9*u+2)*Math.cos(7*v)],navy,'canvas')
  for(const s of pair){
    b.box([s*(W*.5+.004),0,-d*.5+.02],[.012,H,d+.05],navy,'soft')
    b.box([0,s*(H*.5+.004),-d*.5+.02],[W,.012,d+.05],navy,'soft')
    cover(b,[s*(W*.5+.012),0,.056],.029,H,.02,m.aluminum,'metal',.004)
    cover(b,[0,s*(H*.5+.008),.055],W+.05,.024,.02,m.aluminum,'metal',.004)
  }
  cargoBag(b,[-W*.355,.012,-d+.01],W*.25,H*.86,.215,{seed,marks:['J003'],quilt:.07,bands:[{x:-.07,tint:0x2c5b97,reach:H*.49,foot:.225},{x:.075,tint:0x2c5b97,reach:H*.49,foot:.225}]})
  foamBlock(b,[.045,-.03,-d+.01],W*.36,H*.79,.228,0xe3cfc8,['Return foam','do not discard'],.012)
  cargoBag(b,[W*.365,.02,-d+.01],W*.235,H*.8,.196,{seed:seed+3,marks:['Lamps','1184'],quilt:.07,bands:[{x:.02,tint:0x2c5b97,reach:H*.47,foot:.225}]})
  for(const x of [-W*.06,W*.13]){
    webbing(b,[x,-.01,.047],H*.985,.03,Math.PI/2,0x2c5b97,.012,x)
    for(const s of pair){
      b.box([x,s*H*.485,.041],[.04,.034,.012],m.nickel,'metal',.003)
      b.detail(()=>b.box([x,s*H*.455,.05],[.037,.026,.013],m.gun,'rubber',.003))
    }
  }
}

function airUnit(b:Build,w:number,h:number,code:string){
  // Atmosphere revitalization: intake along the aisle, valves outboard.
  const H=h*.915,side=w*.235
  for(const s of pair)closeout(b,[s*(w*.5-.035-side*.5),0,face],side-.004,H,
    {code:code+(s<0?'_A':'_C'),seed:s<0?611:617,cards:2,pads:3,port:s<0?undefined:[0,-.2],track:s<0?[0,-.19,.14]:undefined,tint:cool})
  const mid=w-.07-2*side
  closeout(b,[0,-.215,face],mid-.004,H-.43,{code:code+'_B',seed:613,cards:2,pads:4,tint:cool,hinge:1,flags:false})
  b.at([0,H*.5-.215,face],()=>{
    cover(b,[0,0,-.002],mid-.004,.424,.012,cool,'paint',.006)
    fasteners(b,mid-.004,.424,-.002,.12)
    for(const s of pair){
      rim(b,[s*mid*.235,.05,.007],mid*.43,.245,.012,.011,.014,m.aluminum,'metal',3)
      vent(b,[s*mid*.235,.05,-.003],mid*.43-.024,.222,true)
    }
    legend(b,[0,.189,-.0014],.215,.02,'CABIN AIR RETURN','foil')
    warning(b,[mid*.36,-.148,-.0014],.092,'vent')
    // Area smoke detector: two sensing heads and a latching test key.
    cover(b,[-mid*.3,-.138,.024],.146,.082,.026,0xd3d1c8,'paint',.008)
    b.disc([-mid*.3-.036,-.138,.032],.0235,.016,m.gun,'rubber',22)
    annulus(b,[-mid*.3-.036,-.138,.043],.0265,.0195,.012,m.aluminum,'metal',24)
    b.disc([-mid*.3+.018,-.138,.0275],.0115,.008,0xb23628,'paint',18)
    led(b,-mid*.3+.052,-.123,.024,true)
    legend(b,[-mid*.3+.022,-.163,.0246],.043,.0095,'SMOKE','light')
    for(const x of [0,.075])port(b,[x,-.14,-.002],.0165,x?'power':'plug')
    line(b,[[0,-.14,.04],[.006,-.158,.062],[-.05,-.176,.048],[-mid*.3+.075,-.165,.034],[-mid*.3+.065,-.148,.022]],.0052,{color:0x2a2c2e,tags:[[.45,'SD 2']]})
  })
}

function rails(b:Build,w:number,h:number,n:number){
  const y=-h*.482,z=.079
  if(n%2)handrail(b,[-w*.215,y,z],.54),handrail(b,[w*.235,y,z],.62)
  else handrail(b,[w*.02,y,z],.86)
  // Only one bay has toe loops. Elsewhere they would catch the feet of a
  // crew member turning into a hatch.
  if(n===2)footPlate(b,[-w*.14,y,z+.057+.004],0)
}

// Rack fronts under the crew's feet. They carry the same standard panel
// features, but no two bays hold the same equipment.
export function deckRack(b:Build,room:Room,w:number,h:number,n:number){
  const us=room.id==='destiny',eu=room.id==='columbus'
  const code=room.code+'1D'+(us?6-n:n+1),H=h*.915,half=(w-.072)*.5
  const kind=(us?['air','work','lockers','window','frame','halves']:eu?['thirds','halves','halves','thirds']:
    ['frame','five','hold','freezer','cloth','halves'])[n]
  b.fitting('Deck '+code,[0,0,0],w,h,()=>{
    tray(b,w,h,kind==='hold')
    const panel=(x:number,pw:number,k:number,extra={})=>closeout(b,[x,0,face],pw-.004,H,
      {code:code+'_'+'ABCD'[k],seed:n*41+k*13+room.id.charCodeAt(0),tint:(n+k)%2?cream:cool,...extra})
    if(kind==='halves'||kind==='work'||kind==='frame'){
      panel(-half*.5,half,0,{cards:kind==='frame'?2:5,pads:4,port:[-half*.24,-H*.37],track:[-.02,.12,-.13]})
      panel(half*.5,half,1,{cards:3,pads:5,hinge:n%2?1:undefined})
      if(kind==='frame')strapFrame(b,us?-.339:.073,n*17+5)
    }else if(kind==='thirds'){
      const t=half*2/3
      panel(-t,t,0,{cards:4,pads:3})
      panel(0,t,1,{cards:2,pads:4,port:[0,-H*.38],track:[0,.17,.24]})
      panel(t,t,2,{cards:3,pads:3})
      perforated(b,[0,H*.33,face+.0008],t*.66,.105,0xb9bbb6)
    }else if(kind==='five'){
      // Two long rows of small doors on a common piano hinge.
      const c=half*2/5
      for(let i=0;i<5;i++)for(const s of pair)closeout(b,[(i-2)*c,s*H*.25,face],c-.004,H*.5-.007,
        {code:code+'_'+'ABCDE'[i]+(s>0?1:2),seed:i*7+s*3+90,tint:(i+n)%2?cream:0xd8d5c8,cards:(i*3+s)%4===0?2:1,pads:2,flags:i%2===0,
          hinge:s>0?-1:undefined,port:i===3&&s>0?[0,.05]:undefined})
      seatTrack(b,[0,0,face+.004],half*2-.02,false,.02)
    }else if(kind==='lockers')lockers(b,w,h,n*31)
    else if(kind==='hold')hold(b,w,h,n*3+2)
    else if(kind==='air')airUnit(b,w,h,code)
    else if(kind==='cloth'){
      // Nomex dust covers are snapped over two of the three doors.
      const t=half*2/3
      panel(t,t,2,{cards:3,pads:3})
      b.box([-t*.5,0,face-.012],[t*2-.004,H,.014],0xb7b5ab,'metal')
      for(const i of [-1,0])for(const s of pair)cloth(b,[i*t,s*H*.25,face-.004],t-.006,H*.5-.006,i*5+s*2+n,i===0&&s<0)
    }
    if(us&&n===5)page(b,[half*.62,.2,face+.001],'stowage',{w:.19,angle:.05,hold:'sleeve'})
    if(eu&&n===3)page(b,[-half*.69,-.17,face+.001],'stowage',{w:.18,angle:-.04,hold:'sleeve'})
    rails(b,w,h,n)
    if(eu){
      const bags:[number,number,number,number,number,number,string[]][]=[
        [0,0,0,0,0,0,[]],
        [-.545,.03,.6,.8,.36,-.05,['S/N 1223','ZERO G ONLY']],[.545,.1,.52,.44,.24,-.03,['1159']],
        [.515,.015,.55,.56,.36,.03,['S/N 1030']],
        [.5,0,.6,.78,.34,.06,['1086','AIR HOSES']]]
      for(const [i,[x,y,bw,bh,bd,angle,marks]] of bags.entries()){
        if(!bd||[0,1,1,2,3][i]!==n)continue
        cargoBag(b,[x,y,face],bw,bh,bd,{seed:i*5+n,angle,marks,tie:bw+.07,quilt:i===2?.115:.088})
      }
    }
  })
}

function cloth(b:Build,at:XYZ,w:number,h:number,seed:number,port:boolean){
  const tint:Paint=0xdad7cc
  b.at(at,()=>{
    const z=(u:number,v:number)=>{
      const x=2*u-1,y=2*v-1,s=Math.max(0,(1-x**6)*(1-y**6))
      const quilt=Math.min(1,Math.abs(Math.sin(1.5*Math.PI*u))*3)*Math.min(1,Math.abs(Math.sin(1.5*Math.PI*v))*3)
      // The cloth rests on the door where it is quilted, never inside it.
      return Math.max(.0034+.001*s,.005+.009*s*quilt+.0042*s*Math.sin(7*x+4*y+seed)+.0026*Math.sin(15*y-6*x+seed*2)*(.35+.65*(1-s))+.0024*s*Math.cos(19*x+5*y))
    }
    sheet(b,18,18,(u,v)=>[(u-.5)*w,(v-.5)*h,z(u,v)],tint,'canvas')
    // Two pull tabs, a card and a line of marker on every cover.
    const r=new Random(seed*131+7)
    for(const s of pair){
      const x=s*w*.33,y=-h*.5+.05
      b.at([x,y,.013],()=>b.loft([[-.03,.002],[-.018,.014],[0,.019],[.018,.014],[.03,.002]].map(([a,q]):XYZ[]=>
        [[a,-.011,q],[a,.011,q],[a,.011,q+.002],[a,-.011,q+.002]]),0xc9ab6d,'soft'),[0,0,r.range(-.1,.1)])
    }
    b.box([-w*.17,h*.19,.0172],[.104,.075,.0014],0xd9d5bd,'soft')
    stowageCard(b,[-w*.17,h*.19,.0182],seed+5,r.range(-.03,.03),.086)
    if(!port){
      b.box([w*.17,-h*.13,.0182],[.13,.034,.0014],0xe9e6da,'soft')
      b.decal([w*.17,-h*.13,.0195],.122,.034,markerTile(['HEPA filters','Lamp covers','Air ducts','Spare tape'][Math.abs(seed)%4]),0xe9e6da)
    }
    for(const s of pair){
      b.box([s*(w*.5-.008),0,.0032],[.016,h,.0042],0xcfccc0,'soft')
      b.box([0,s*(h*.5-.008),.0032],[w,.016,.0042],0xcfccc0,'soft')
    }
    for(const i of [-1,0,1])for(const s of pair){
      b.disc([i*(w*.5-.02),s*(h*.5-.009),.006],.0062,.003,m.nickel,'metal',12)
      if(!i)continue
      b.disc([i*(w*.5-.009),0,.006],.0062,.003,m.nickel,'metal',12)
    }
    if(port)firePort(b,[.09,-.09,.0195])
    else b.at([w*.24,h*.27,.0185],()=>stock(b,[0,0,0],.056,seed+9))
  })
}
