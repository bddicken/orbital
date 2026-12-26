import {Build,type Paint,type XYZ} from '../mesh'
import {cover,enclosure,led,metal as m,screw,studs,vent} from './mechanical'
import {dataSocket,port,selector,toggle} from './ports'
import {patch} from './lines'
import {legend,placard,stock,warning} from './markings'

const sides=[-1,1]
const usa=['UTILITY POWER','AIR RETURN','PAYLOAD DATA','PROTECTION','AVIONICS','ACCESS']
const ru=['УПРАВЛЕНИЕ','ВЕНТИЛЯЦИЯ','СВЯЗЬ','ПИТАНИЕ','КОНТРОЛЬ','ПРИБОРЫ']
const words=['НАГРЕВ','ПУСК','СБРОС','КЛАПАН','КАНАЛ','КОМАНДА','ТОК','ОТКЛ','СИГНАЛ','СЕТЬ','ЗАПАС','ВЫХОД']

// Keep each switch physically separate from the recess. The paddle
// tips in its well and the indicator occupies the upper lip of the key.
export function rocker(b:Build,at:XYZ,w:number,h:number,on:boolean,tint:Paint=m.ceramic,cyrillic=false){
  b.at(at,()=>{
    const depth=Math.min(.012,.242*h)
    b.box([0,0,.21*depth],[w,h,.442*depth],m.iron,'metal')
    b.box([0,0,.54*depth],[w*.842,h*.842,.313*depth],m.black,'rubber')
    b.at([0,0,.814*depth],()=>{
      b.box([0,0,.059*depth],[w*.688,h*.701,.683*depth],tint)
      b.detail(()=>{
        b.box([0,h*.212,.415*depth],[.427*w,.067*h,.063*depth],on?m.green:m.red)
        if(cyrillic)legend(b,[0,-h*.051,.433*depth],w*.51,h*.184,on?'ВКЛ':'ОТКЛ','foil')
        else b.box([0,-.154*h,.463*depth],[.326*w,.043*h,.119*depth],m.nickel,'rubber')
      })
    },[(on?-.129:.124)*Math.min(1,depth*5.4/h),0,0])
  })
}

// A bank of independently mounted, guarded circuit breakers. Inner
// plates and the lipped outer case always remain on lower settings.
export function breakers(b:Build,w:number,h:number,serial:number,russian=false){
  const nx=Math.max(2,Math.min(9,Math.round(w/(russian?.069:.059))))
  const ny=Math.max(1,Math.min(4,Math.round(h/.071)))
  const pitch=w/nx,step=h/ny,sw=Math.min(.038,.611*pitch,.597*step)
  const mode=serial%4
  const face=russian?0xa2afb5:mode===1?0x444f58:mode===2?0x969a95:0xbfbbb0
  b.box([0,0,.001],[w,h,.0027],m.iron,'metal')
  for(let j=0;j<ny;j++){
    const y=((ny-1)/2-j)*step
    b.box([0,y,.0025],[w-.002,step-.002,.0028],face)
    for(let i=0;i<nx;i++){
      const x=(i-(nx-1)*.5)*pitch
      const id=i+j*nx
      const tripped=(serial+id*7)%23===0
      const on=!tripped&&(id+serial)%7!==3
      const color=tripped?0xb25938:russian?(id+serial)%4===1?0xb5aa85:m.ceramic:
        mode===3?m.iron:mode===0?0xe6dfcb:m.shell
      rocker(b,[x,y-step*.081,.004],sw,sw*1.067,on,color,russian)
      b.detail(()=>{
        const title=russian?words[(serial+id)%words.length]:'CB '+(1+id%32)
        legend(b,[x,y+step*.321,.00454],pitch*.648,Math.min(.0114,step*.191),title,
          !russian&&mode===1?'dark':'foil')
        if(i<nx-1)b.box([x+.5*pitch,y,.005],[.00192,step*.877,.003],m.nickel,'metal')
      })
    }
  }
  if(w>.222&&h>.081&&serial%3===1)for(let k=0;k<=nx;k+=3){
    const x=(k-nx*.5)*pitch
    b.box([x,0,.014],[.004,h*.861,.021],m.nickel,'metal')
    b.detail(()=>b.rod([x,-h*.433,.023],[x,h*.433,.023],.00239,m.aluminum,'metal',7))
  }
}

function outlets(b:Build,w:number,h:number,serial:number,data:boolean,russian:boolean){
  const nx=Math.max(1,Math.min(6,Math.floor(w/(data?.091:.08))))
  const ny=Math.max(1,Math.min(3,Math.floor(h/.088)))
  const dx=w/nx,dy=h/ny
  const r=Math.min(dx*.183,dy*.184,.0177)
  const shield=russian?0x859999:serial%3===2?0xbcb6a7:0xc6c9c6
  for(let j=0;j<ny;j++){
    const y=((ny-1)/2-j)*dy
    b.box([0,y,.0018],[w,dy-.004,.0033],shield)
    b.detail(()=>b.box([0,y-.47*dy,.003],[w,.0016,.002],m.nickel,'metal'))
    for(let i=0;i<nx;i++){
      const x=(i+.5-nx/2)*dx
      const n=j*nx+i
      const type=(n+serial)%5
      const down=y-dy*.063
      const key=russian?'Ш'+(n+1):'J'+(n+1)
      if(data&&type<2&&!russian)dataSocket(b,[x,down,.0034],Math.min(.056,dx*.71),type===0?9:15)
      else if(!data&&type===2)toggle(b,[x,down,.0034],r*.481,serial%2===0)
      else port(b,[x,down,.0034],r,data?type===3?'blank':'signal':type===4?'power':'blank',i%2?1:-1)
      b.detail(()=>{
        legend(b,[x,y+dy*.327,.004],Math.min(.045,.518*dx),Math.min(dy*.148,.012),key,'foil')
        if(dx>.094&&ny>1&&i%3===0)led(b,x+.342*dx,down,.004,j%3===1,0x67a926,.0039)
      })
    }
  }
}
// An intake bezel with louvres sloped into a dark plenum. Guard rails
// and adjustable vanes use actual depth even when viewed edge-on.
function returnAir(b:Build,w:number,h:number,serial:number,russian:boolean){
  const monitor=!russian&&h>.131
  const H=monitor?.606*h:h*.961,y=monitor?.182*h:0
  cover(b,[0,y,.0037],w,H,.004,m.iron,'metal')
  vent(b,[0,y,.0042],w-.014,H-.012,true)
  const n=Math.max(1,Math.round(w/.148))
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    b.box([x,y,.014],[.012,H-.004,.007],russian?m.bone:m.aluminum,'metal')
    b.detail(()=>{for(const s of sides)screw(b,x,y+s*(H/2-.012),.017,.0031)})
  }
  if(monitor){
    const gap=Math.min(.052,h*.26)
    const count=Math.max(1,Math.min(4,Math.round(w/.122)))
    for(let j=0;j<count;j++){
      const x=w*((j+.5)/count-.5)
      b.box([x,-.318*h,.0016],[w/count-.005,gap,.0034],serial%3===1?m.deck:m.shell)
      led(b,x+.295*w/count,-.315*h,.0034,(j+serial)%4===1,0x629436,.00385)
      legend(b,[x-.094*w/count,-.321*h,.0037],.5*w/count,
        Math.min(.014,gap*.459),['RUN','RESET','ALERT','BYPASS'][j])
      b.detail(()=>{for(const s of sides)b.box([x,-.318*h+s*gap*.399,.004],[.871*w/count,.0013,.0012],m.nickel)})
    }
  }
}
function access(b:Build,w:number,h:number,index:number,cooling:boolean){
  const dw=Math.min(.055,w*.127)
  const front=.009
  b.box([0,0,.0017],[w,h,.0036],m.iron,'metal')
  cover(b,[0,0,front],w-.005,h-.005,.006,index%3===1?m.deck:m.shell)
  if(cooling){
    for(const s of sides){
      const x=.383*w*s
      vent(b,[x,0,front],dw,h*.709,true)
      b.detail(()=>{
        for(const k of sides)b.disc([x,k*h*.416,.01],.0036,.003,m.tungsten,'metal',7)
      })
    }
    const wide=Math.min(.124,.342*w,.799*h)
    warning(b,[0,0,front+.00056],wide,'vent')
  }else{
    if(h>.129)for(const s of sides){
      const x=s*(w*.485-.018)
      b.box([x,0,front+.002],[.017,.423*h,.004],m.nickel,'metal')
      b.rod([x,-.184*h,.018],[x,.184*h,.018],.006,m.tungsten,'metal',8)
      for(const k of sides)b.box([x,k*h*.158,.015],[.017,.01,.014],m.aluminum,'metal')
    }
    const width=Math.min(.221,w*.488,h*.907)
    if(width>.081)placard(b,[0,0,front+.00077],width,width*.71,index%5)
    else stock(b,[0,0,front+.00086],Math.min(.083,.55*w),index)
  }
  studs(b,[0,0,front],w-.028,h-.018,false,.0031)
}

// The Russian segment uses pale blue and green banks, protective
// rails and small pushbuttons alongside guarded selectors. Labels sit
// on the metal surface of each assembly rather than across the frame.
function pushbuttons(b:Build,w:number,h:number,serial:number){
  const nx=Math.max(1,Math.min(7,Math.round(w/.091)))
  const ny=Math.max(1,Math.min(4,Math.round(h/.086)))
  const dx=w/nx,dy=h/ny
  const u=Math.min(.043,dx*.613,dy*.569)
  for(let j=0;j<ny;j++){
    const y=dy*((ny-1)*.5-j)
    for(let i=0;i<nx;i++){
      const n=i+nx*j
      const x=(i+.5-.5*nx)*dx
      const key=(n+serial)%words.length
      const yy=y-.089*dy
      b.box([x,y,.0012],[dx-.003,dy-.003,.0029],j%2?0x8a9e9f:0xa5b3b7)
      if(key===3||key===6)selector(b,[x,yy,.003],.337*u,.43*(i-1),key===3?m.iron:m.deck)
      else if(key===5||key===9)rocker(b,[x,yy,.003],.73*u,u,true,m.ceramic,true)
      else{
        const lit=key===1||key===11
        if(key===1||key===0||key===11){
          const r=Math.min(.0037,dx*.041,dy*.059)
          led(b,x+.381*dx,yy,.0028,lit,0x87b450,r)
        }
        b.box([x,yy,.005],[u,.82*u,.007],m.iron,'rubber')
        b.box([x,yy,.009],[.816*u,.69*u,.008],lit?0x70836a:key===0?0xb49a6a:m.bone)
        b.detail(()=>{
          legend(b,[x,yy,.01336],u*.603,u*.223,lit?'ВКЛ':'СБР',lit?'dark':'foil')
          for(const s of sides)b.box([x,yy+s*u*.353,.009],[.834*u,.0015,.0027],m.aluminum,'metal')
        })
      }
      legend(b,[x,y+.315*dy,.0031],dx*.782,Math.min(.012,dy*.186),words[key],'foil')
    }
  }
}

// A short data jumper terminates in a pair of sockets separate from
// the buttons and grille. Its strain relief faces directly into the run.
function jumper(b:Build,w:number,h:number,id:number,russian:boolean){
  const r=Math.min(h*.129,w*.028,.009)
  const s=id%2?1:-1
  const a=-w*.39*s,d=a+s*Math.min(.276,w*.526)
  const z=.004
  b.box([0,0,.0018],[w-.001,h-.003,.0037],russian?0xa0aba0:m.aluminum,'metal')
  patch(b,[a,0,z],[d,0,z],[
    [a,-.009,.075],[a-s*.019,-.058,.102],
    [(a+d)*.5,-.113-.028*Math.sin(id),.111],
    [d+s*.012,-.051,.092],[d,0,.075],
  ],r,{jacket:'loom',leads:id%3?[m.ceramic,m.bone,m.shell,0xd4d4d0]:
    [m.gun,m.seal,m.iron,0x49332d],ties:[.231,.812],tags:[[.463,'serial']],index:id})
  const n=Math.max(1,Math.min(5,Math.floor((w-Math.abs(d-a))/.102)))
  for(let i=0;i<n;i++){
    const x=w*s*.441-(i+.5)*(w*.441-Math.abs(d))*s/n
    port(b,[x,0,z],r*1.596,i%2?'blank':'signal')
  }
  b.detail(()=>{
    for(let i=0;i<2;i++){
      const x=i===0?a:d
      const width=Math.min(.041,w*.123)
      legend(b,[x,(h*.387),z+.0008],width,h*.12,russian?'Ш'+(1+i):'P'+(11+i),'foil')
    }
  })
}

function install(b:Build,at:XYZ,w:number,h:number,number:number,russian:boolean,wired:boolean|'top'){
  const mode=Math.abs(number)%6
  const {x,y,z}=b.point(at)
  const serial=Math.abs(Math.round(421*x+259*z+37*y)+number*41)
  const name=(russian?ru:usa)[mode]
  const tint=russian?[0xacb9bb,0x92a3a6,0xb4af96,0x9ea9a4,0xa6b6c2]:
    [0xbdbdb6,0xd7d6ca,0xd9d8ce,0xc5c9c6,0xafa99a]
  b.fitting(name,at,w,h,()=>{
    enclosure(b,w,h,tint[serial%5])
    const header=Math.min(.041,h*.178)
    const W=w-Math.min(.041,.147*w)
    const bank=wired&&h>.18&&w>.203?Math.min(.087,h*.293):0
    const H=h-header-Math.min(.025,.16*h)-bank
    if(russian)b.box([0,(h-header)*.5-.004,.0061],[w-.015,header,.0025],0x353b39,'metal')
    const titleWidth=Math.min(w*.456,header*5.77)
    const titleY=.5*(h-header)-.004
    legend(b,[-w*.141,titleY,russian?.0078:.0058],titleWidth,header*.662,name,russian?'dark':'light')
    if(w>.178)b.detail(()=>{
      if(russian)legend(b,[w*.313,titleY,.00794],w*.171,header*.57,'ПУ-'+(13+serial%12),'dark')
      else stock(b,[.303*w,titleY,.0058],Math.min(w*.203,header*2.166),serial)
    })
    const edge=wired==='top'?1:-1
    if(bank)b.at([0,(edge*H-header)*.5,.005],()=>jumper(b,W,bank,serial,russian))
    b.at([0,(-edge*bank-header)*.5,.005],()=>{
      if(mode===3)breakers(b,W,H,serial,russian)
      else if(mode===1)returnAir(b,W,H,serial,russian)
      else if(russian&&mode!==2)pushbuttons(b,W,H,serial)
      else if(mode===2||mode===0)outlets(b,W,H,serial,mode===2,russian)
      else access(b,W,H,serial,mode===4)
    })
  })
}
export function controls(b:Build,at:XYZ,w:number,h:number,number:number,wired:boolean|'top'=false){
  install(b,at,w,h,number,false,wired)
}
export function russianControls(b:Build,at:XYZ,w:number,h:number,number:number,wired:boolean|'top'=false){
  install(b,at,w,h,number,true,wired)
}
