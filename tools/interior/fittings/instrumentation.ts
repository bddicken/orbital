import {Build,type XYZ} from '../mesh'
import {cover,enclosure,gauge,grab,latch,led,locker,metal as m,screw,studs,vent} from './mechanical'
import {legend,placard,stock,warning} from './markings'
import {dataSocket,port,selector,status,toggle} from './ports'
import {rocker,breakers} from './controls'
import {digits} from './digits'
import {patch} from './lines'

const pair=[-1,1]
type Panel='gauges'|'comms'|'control'|'drawer'|'payload'|'locker'

// The V-shaped guard, the captive door catch and the round bezel
// project in front of the plate. Needle, pivot and scale are separate.
export function manifold(b:Build,w:number,h:number,serial:number){
  const n=Math.max(2,Math.min(6,Math.round(w/.121)))
  enclosure(b,w,h,m.shell)
  const width=w-.051,cell=width/n
  const r=Math.min(.0365,cell*.293,h*.176)
  const mid=h*.108
  cover(b,[0,mid,.0079],width+.008,2*r+.045,.004,0xa5a39a,'metal')
  for(let i=0;i<n;i++){
    const x=cell*(i+.5-n/2),t=(serial+i*7)%12
    gauge(b,[x,mid,.008],r,.173+t*.047,t<3?100:400)
    legend(b,[x,mid-r-.009,.00861],Math.min(.068,cell*.72),.0119,'P  '+(1+i),'foil')
    b.detail(()=>{
      screw(b,x-.433*cell,mid+r+.009,.008,.0033)
      screw(b,x+.433*cell,mid-r-.009,.008,.0033)
      if(i>0)b.box([x-.5*cell,mid,.012],[.00197,r*2+.041,.011],m.nickel,'metal')
    })
    const low=-h*.294
    if(i%3===0)port(b,[x,low,.005],Math.min(.019,cell*.168,h*.087),i===0?'supply':'return')
    else if(i%3===1)selector(b,[x,low,.005],Math.min(.017,h*.088),t*.402-.64,m.gun)
    else toggle(b,[x,low,.005],.00787,t<5)
    if(h>.248)b.detail(()=>legend(b,[x,low-.04,.00556],Math.min(.056,cell*.788),.013,
      ['SUPPLY','REG','ISOLATE','RETURN','REG','BYPASS'][i]))
  }
  legend(b,[0,.407*h,.00548],Math.min(.267,w*.413),Math.min(.021,h*.077),'PRESSURE MANIFOLD')
  for(const s of pair){
    const x=(w*.5-.021)*s
    b.box([x,0,.009],[.009,h-.054,.011],m.aluminum,'metal')
    if(h>.185)grab(b,[x,.061*h,.013],h*.416,.03,.0047,m.silver,true)
    for(const t of pair)latch(b,x,t*(h*.5-.02),.005,Math.atan2(-t,-s),Math.min(.011,h*.056))
  }
}

function headsets(b:Build,w:number,h:number,serial:number){
  enclosure(b,w,h,serial%2===0?0xc7c7be:m.shell)
  const strip=Math.min(.036,h*.152)
  legend(b,[-.173*w,(h-strip)*.5-.002,.0056],.51*w,strip*.587,'AUDIO   TERMINAL')
  stock(b,[.314*w,(h-strip)*.5-.003,.00548],Math.min(.135*w,strip*1.94),serial)
  const s=(w-.031)/3
  for(let j=0;j<3;j++){
    const x=s*(j-1),y=-(strip*.5)
    const H=h-strip-.021
    cover(b,[x,y,.009],s-.004,H,.005,j===1?m.deck:m.aluminum)
    const r=Math.min(.0151,.163*s,H*.125),dy=H*.24
    if(j===0){
      port(b,[x,y-dy,.009],r,'signal',-1)
      selector(b,[x,y+dy*.58,.009],r,.64)
    }else if(j===1){
      dataSocket(b,[x,y+dy*.639,.009],Math.min(.081,s*.609),15)
      toggle(b,[x-.178*s,y-dy,.009],.0061,true)
      led(b,x+.22*s,y-dy,.009,true)
    }else{
      port(b,[x,y-dy,.009],r,'blank')
      selector(b,[x,y+dy*.58,.009],r,1.031)
    }
    b.detail(()=>{
      legend(b,[x,y+H*.383,.00957],s*.617,Math.min(.012,h*.065),['VOL   A','INPUT','VOL   B'][j],'foil')
      legend(b,[x,y-H*.421,.00954],s*.523,.0099,['J1','POWER','J2'][j],'foil')
      studs(b,[x,y,.009],s-.018,H-.014,false,.00272)
    })
  }
}

// Tethered caps and a separate lead to a metal test box, matching
// the sort of front-panel layouts on the EPM and EXPRESS installations.
export function signalBox(b:Build,w:number,h:number,serial:number,lead=true){
  const large=w>.624
  enclosure(b,w,h,m.ceramic)
  const portWidth=large?w*.588:w*.864
  const x0=large?w*-.149:0,lower=h>.285?-.143*h:-h*.178,upper=h*.151
  const n=Math.max(3,Math.min(6,Math.floor(portWidth/.082))),dx=portWidth/n
  const cell=Math.min(dx*.918,.119)
  const r=Math.min(h*.089,dx*.179,.0174)
  const row=Math.min(h*.25,.125)
  const free=lead&&large&&h>.216
  for(let i=0;i<n;i++){
    const x=x0+(i+.5-.5*n)*dx
    const k=(serial+i)%6
    cover(b,[x,.5*(upper+lower),.009],cell,upper-lower+row,.008,k%2===0?m.shell:0xb4b5ae)
    port(b,[x,upper,.009],r,k%3===0?'signal':'blank',k===1?-1:1)
    if(free&&i===n-1)continue
    if(k%3===0){
      toggle(b,[x-.187*cell,lower,.009],r*.423)
      led(b,x+.204*cell,lower,.009,true)
    }else if(k%3===1)dataSocket(b,[x,lower,.009],cell*.648,k===4?15:9)
    else port(b,[x,lower,.009],r,k===2?'blank':'power')
    legend(b,[x,upper+row*.33,.00958],Math.min(.071,cell*.782),.0091,'INPUT '+(i+1),'foil')
    b.detail(()=>{
      legend(b,[x,lower-row*.385,.0095],cell*.56,.01,'J'+(i+11),'foil')
      if(i%2===1)for(const s of pair)screw(b,x+s*(cell/2-.006),upper-.041,.009,.00341)
    })
  }
  if(large){
    const x=w*.296
    cover(b,[x,0,.016],w*.278,h*.678,.018,0xbdbebc,'metal')
    const H=Math.min(.112,h*.314)
    cover(b,[x,h*.144,.043],w*.232,H,.033,m.tungsten,'metal')
    for(const s of pair){
      const x1=x+s*.115*w
      b.box([x1,h*.144,.036],[.011,H+.02,.021],m.aluminum,'metal')
      b.detail(()=>screw(b,x1,h*.148,.047,.0035,true))
    }
    legend(b,[x,h*.144,.04351],w*.183,H*.342,'INTERFACE','foil')
    if(free)patch(b,[x0+dx*.5*(n-1),lower,.009],[x-w*.055,lower,.017],[
      [x0+.5*dx*(n-1),lower-.026,.069],[x-w*.105,lower-.034,.087],
      [x-.043,lower-.027,.064],
    ],.0069,{jacket:'fabric',tags:[[.444,'J7']]})
    else port(b,[x-w*.055,lower,.016],r,'power')
    port(b,[x+w*.055,lower,.016],r,'signal')
  }
  for(const s of pair){
    const x=s*(w*.5-.019)
    for(let i=-2;i<=2;i++)screw(b,x,h*.191*i,.005,.0053,true)
    if(w>.55)grab(b,[x,0,.009],h*.45,.023,.0043,m.aluminum,true)
  }
  const heading=serial%2===0?'SIGNAL CONDITIONING':'EXPERIMENT INTERFACE'
  legend(b,[x0,.384*h,.00548],Math.min(.352,portWidth*.7),Math.min(.023,h*.084),heading)
  if(h>.289)b.detail(()=>{
    stock(b,[-w*.309,-.386*h,.0057],.096,serial)
    warning(b,[-w*.066,-.386*h,.0057],.077,'data')
  })
}

function sampler(b:Build,w:number,h:number,id:number){
  const edge=Math.min(w*.106,.062)
  enclosure(b,w,h,id%2===1?m.aluminum:m.shell)
  const face=w-2*edge
  const full=face>.417
  for(const s of pair){
    const x=(w-edge)*.5*s
    cover(b,[x,0,.011],edge*.743,h-.028,.008,m.tungsten,'metal')
    const handle=.587*h
    for(const t of pair){
      const y=t*handle*.5
      b.box([x,y,.015],[edge*.62,.024,.014],m.nickel,'metal')
      b.rod([x,y,.018],[x-s*.019,y,.038],.0071,m.aluminum,'metal',8)
      b.detail(()=>screw(b,x+s*.005,y,.026,.0036,true))
    }
    b.rod([x-s*.019,-.5*handle,.038],[x-s*.019,.5*handle,.038],.0071,m.silver,'metal',9)
  }
  const y=full?0:-.037*h,x=full?-.19*face:0
  const width=face*(full?.527:.727)
  const H=Math.min(.154,h*.552)
  cover(b,[x,y,.011],width,H,.008,0xa9a99e,'metal')
  const n=width>.235?4:3
  for(let i=0;i<n;i++){
    const cx=x+((i+.5)/n-.5)*width*.87
    const r=Math.min(.0172,width/n*.187,H*.156)
    port(b,[cx,y-.003,.011],r,['blank','supply','return','signal'][(i+id)%4] as 'blank'|'supply'|'return'|'signal',i===0?-1:1)
    b.detail(()=>legend(b,[cx,y+.31*H,.01151],Math.min(.04,.713*width/n),.01,'J'+(i+1),'foil'))
  }
  if(full){
    const g=.252*face
    const W=face*.249
    cover(b,[g,.032*h,.009],W,H,.007,m.shell)
    toggle(b,[g-.19*W,.043*h,.009],.0076,false)
    toggle(b,[g+.19*W,.043*h,.009],.0076,true)
    for(const side of pair)led(b,g+side*.21*W,H*.358,.009,side===1)
    legend(b,[g,-.255*H,.00947],.651*W,.0112,'PWR    DATA','foil')
  }
  const title=id%2?'PAYLOAD DRAWER':'ACCESS PANEL'
  legend(b,[x,.388*h,.00548],Math.min(.259,width*.761),Math.min(h*.115,.019),title)
  stock(b,[0,-.388*h,.00555],Math.min(.085,.222*h),id)
  if(full)warning(b,[face*.318,-.334*h,.00541],Math.min(.078,h*.284),'power')
}

export function controlBay(b:Build,w:number,h:number,seed:number){
  enclosure(b,w,h,0xc2c1bb)
  const wide=w>.627,x=wide?-.201*w:0
  const width=wide?w*.448:w*.856
  const y=h*.169
  const H=h*.445
  cover(b,[x,y,.01],width,H,.008,0xc9c8bf)
  const screen=Math.min(H*.418,.138)
  const u=width*.21
  digits(b,[x-u,y+.038*H,.01],width*.389,screen*.62,
    ['28.3','24.8','118.5','29.6'][seed%4],seed%2?0xe79b36:0x99c05a)
  status(b,[x+u,y,.01],width*.294,H*.579,['POWER','ACTIVE','STBY','ALARM'],3,true)
  legend(b,[x-u,y+.302*H,.01057],width*.34,.012,'DC VOLTAGE')
  legend(b,[x,-.137*h,.00547],width*.388,.018,'POWER CONTROL')
  for(let i=0;i<3;i++){
    const cx=x+(i-1)*width*.251
    rocker(b,[cx,-h*.235,.005],.044,.051,(seed+i)%4!==2,seed%3?m.iron:m.shell)
    b.detail(()=>legend(b,[cx,-h*.331,.00552],.059,.011,'CH '+(i+1)))
  }
  for(const s of pair)for(const t of pair)latch(b,s*(w/2-.023),t*(h/2-.029),.005,Math.atan2(-t,-s),.0128)
  if(wide){
    const W=w*.36
    b.at([w*.236,.179*h,.005],()=>breakers(b,W,h*.367,seed+2))
    vent(b,[w*.237,-.203*h,.005],W,.214*h,true)
    warning(b,[w*.236,-.371*h,.0057],.09,'vent')
    for(const t of pair)grab(b,[t*w*.442,0,.005],h*.556,.029,.0059,m.aluminum,true)
  }else if(h>.535){
    vent(b,[0,-.409*h,.005],width*.857,h*.077,true)
    legend(b,[0,.438*h,.00545],width*.513,.016,'SYSTEM MONITOR')
  }
  b.detail(()=>{
    for(const s of pair)for(const t of pair)screw(b,x+s*.46*width,y+t*.43*H,.01,.0041)
    for(const s of pair)for(let j=-2;j<=2;j++)screw(b,s*(w*.5-.018),h*.138*j,.005,.0037)
  })
}

export function instrument(b:Build,key:Panel,at:XYZ,w:number,h:number){
  const pos=b.point(at)
  const id=Math.abs(Math.floor(169*pos.x+239*pos.y+971*pos.z))
  b.fitting(key,at,w,h,()=>{
    if(key==='gauges')return manifold(b,w,h,id)
    if(key==='control')return controlBay(b,w,h,id)
    if(key==='comms')return w<.532&&h<.269?headsets(b,w,h,id):signalBox(b,w,h,id)
    if(key==='locker'){
      const n=Math.max(1,Math.round(w/.49)),count=Math.max(1,Math.round(h/.353))
      for(let i=0;i<n;i++)for(let j=0;j<count;j++){
        const p:XYZ=[w*((i+.5)/n-.5),h*((j+.5)/count-.5),.001]
        locker(b,p,w/n,h/count,id+i+3*j)
        if(i===0&&j===0&&h/count>.298)
          placard(b,[p[0],p[1]-.054,.0134],.082,.051,0)
      }
      return
    }
    const rows=h>.533?2:1
    for(let i=0;i<rows;i++){
      const y=h*((i+.5)/rows-.5)
      const span=h/rows-.004
      if(w>.697&&key==='drawer'&&span>.304){
        for(const side of pair)b.at([.25*side*w,y,0],()=>{
          if(side<0)sampler(b,w*.5-.005,span,id+2)
          else headsets(b,w*.5-.005,span,id+3)
        })
      }else b.at([0,y,0],()=>sampler(b,w,span,id+i))
    }
  })
}
