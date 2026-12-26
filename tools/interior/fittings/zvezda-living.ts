import {Build,type Paint,type XYZ} from '../mesh'
import {closedCabin,openCabin} from './zvezda-cabin'
import {galley} from './zvezda-galley'
import {metal as m} from './mechanical'
import {inscription} from './markings'
import {turned} from './rings'
import {line} from './lines'
import {indicator} from '../indicators'
import {cameraStore,elektron,medical,regeneration,vozdukh} from './zvezda-systems'
import {caption,extrusion,footbar,page,plate,pull,screw,sm,strap} from './zvezda-parts'
import {picture} from './zvezda-cabin'

const sides=[-1,1]

/** Bays whose furniture reaches behind the wall line towards the hull. */
export function recessed(design:string,side:number,i:number){
  return design==='hab'&&(side>0&&i===2||side<0&&i===3)||design==='shaft'&&side>0&&i===0
}

// Living compartment, numbered from the console aft. The galley and one
// cabin are to starboard, the other cabin and the photo store to port.
export function livingBay(b:Build,w:number,h:number,side:number,i:number){
  if(side>0){
    if(i===0)elektron(b,w,h)
    else if(i===1)regeneration(b,w,h)
    else if(i===2)galley(b,w,h)
    else closedCabin(b,w,h,side)
  }else if(i===0)cameraStore(b,w,h)
  else if(i===1)vozdukh(b,w,h)
  else if(i===2)medical(b,w,h,side)
  else openCabin(b,w,h,side)
}

const top=.058
function floorboard(b:Build,x:number,y:number,w:number,h:number,color:Paint,n?:number){
  b.box([x,y,top-.02],[w-.006,h-.006,.04],color,'soft',.004)
  b.box([x,y,.012],[w,h,.02],0x3f4038,'metal')
  for(const s of sides)for(const t of sides)if(w>.3||s>0)pull(b,x+s*(w/2-.04),y+t*(h/2-.05),top-.001,w<h?0:Math.PI/2,.86)
  if(n)plate(b,x+(w>.5?.12:0),y+h/2-.075,top-.001,n,false,.058)
}

// Running track sunk flush with the deck inside a slack cloth boot that
// lets the whole machine float on its isolators.
function treadmill(b:Build,x:number,y:number,w:number,L:number){
  b.at([x,y,0],()=>{
    const ring=(k:number,z:number,wave=0)=>{
      const p:XYZ[]=[],n=9,nl=26,W=w/2-k,H=L/2-k
      const f=(i:number)=>wave*(Math.sin(i*1.9)+.6*Math.sin(i*3.7+k*40))
      for(let i=0;i<n;i++)p.push([-W+2*W*i/n,-H,z+f(i)])
      for(let i=0;i<nl;i++)p.push([W,-H+2*H*i/nl,z+f(i+n)])
      for(let i=0;i<n;i++)p.push([W-2*W*i/n,H,z+f(i+n+nl)])
      for(let i=0;i<nl;i++)p.push([-W,H-2*H*i/nl,z+f(i+2*n+nl)])
      return p
    }
    b.loft([ring(0,top+.004),ring(.012,top+.009,.0015),ring(.03,top-.006,.003),ring(.046,.012,.005),ring(.06,-.012,.003)],0x24272b,'soft')
    b.box([0,0,-.045],[w-.02,L-.02,.05],0x16181a,'metal')
    const W=w-.125,H=L-.125
    b.box([0,0,-.004],[W,H,.04],0x1d1f22,'anodized',.004)
    // The belt between its two rollers, worn paler down the middle.
    const belt=W*.66
    for(const [u,q,c] of [[-belt*.375,belt*.25,0x4d283a],[0,belt*.5,0x53293e],[belt*.375,belt*.25,0x4d283a]] as const)b.box([u,0,.019],[q,H-.13,.012],c,'rubber')
    b.detail(()=>{for(let i=-22;i<=22;i++)b.box([0,i*(H-.15)/45,.0252],[belt,.0016,.0008],0x3a1b2b,'rubber')})
    for(const s of sides){
      b.rod([-belt/2,s*(H/2-.055),.008],[belt/2,s*(H/2-.055),.008],.021,0x77797a,'metal',18)
      b.box([0,s*(H/2-.026),.02],[W-.02,.05,.012],0x26292c,'anodized',.003)
      const u=s*(belt/2+.026)
      b.box([u,0,.021],[.012,H-.12,.014],m.aluminum,'anodized')
      b.box([s*(W/2-.03),0,.019],[.052,H-.12,.01],0x202326,'grip')
      // Harness anchors: eye, snap hook and loading strap.
      for(const v of [-.12,.34]){
        const a=s*(W/2-.03)
        b.box([a,v,.026],[.034,.07,.008],m.nickel,'metal',.003)
        b.cable([[a-.009,v+.014,.028],[a-.009,v+.014,.045],[a,v+.014,.053],[a+.009,v+.014,.045],[a+.009,v+.014,.028]],.0028,m.silver,'metal',10,7)
        b.cable([[a,v+.012,.05],[a+.005,v-.004,.054],[a+.003,v-.03,.052],[a-.004,v-.042,.05],[a-.006,v-.028,.051],[a-.003,v,.053],[a,v+.012,.05]],.0026,m.silver,'metal',16,7)
        b.detail(()=>{for(const t of sides)screw(b,a,v+t*.029,.03,.004)})
      }
      strap(b,[s*(W/2-.03),-.17,.046],[s*(W/2-.05),-.62,.028],.026,0xc2571c,.006,.42)
    }
    b.detail(()=>{
      for(const s of sides)for(let i=-8;i<=8;i++)screw(b,s*(belt/2+.026),i*(H-.17)/16.5,.028,.0034)
      for(const s of sides)for(let i=-2;i<=2;i++)screw(b,i*W*.21,s*(H/2-.026),.026,.004)
    })
    // Emergency stop, display and data plug at the forward end.
    b.box([-W/2+.085,-H/2+.024,.031],[.12,.036,.012],0x111315,'polymer',.003)
    b.box([-W/2+.075,-H/2+.024,.0374],[.075,.022,.0012],0x18382c,'optical')
    b.detail(()=>{inscription(b,[-W/2+.075,-H/2+.024,.0382],.07,.018,['0.0 км/ч  ГОТОВ'],0x7fc98d);indicator(b,[-W/2+.13,-H/2+.024,.0372],.0036,0x5ed07a)
      caption(b,[W/2-.12,-H/2+.024,.026],.13,.022,'ДОРОЖКА  БД-2','dark')})
    b.disc([W/2-.03,-H/2+.024,.03],.016,.016,0xb93325,'polymer',18)
  })
}

// Local X points to port and local Y aft. The dining table stands over
// the starboard half of the two aft bays.
export function livingDeck(b:Build,w:number,h:number,i:number,shaft=false){
  const cloth:Paint=shaft?0x6d8270:sm.deck
  b.fitting(shaft?'Passage deck':'Living deck',[0,0,0],w,h,()=>{
    b.box([0,0,-.03],[w,h,.05],0x33352f,'metal')
    if(shaft){
      const s=i?1:-1
      floorboard(b,0,0,w*.62,h,cloth,s>0?121:120)
      for(const t of sides)floorboard(b,t*w*.405,0,w*.19,h,cloth)
      footbar(b,[0,-s*.3,top+.055],.44,0,3+i)
      strap(b,[-.27,s*.24,top],[.27,s*.24,top],.028,0xb69f82,.005,.62)
      line(b,[[w*.36,-h/2,top+.012],[w*.35,-.2,top+.014],[w*.37,.2,top+.013],[w*.36,h/2,top+.012]],.011,{jacket:'fabric',color:0x53585a})
      return
    }
    if(i===0){
      floorboard(b,0,-h*.22,.84,h*.56,cloth,117)
      floorboard(b,0,h*.28,.84,h*.44,cloth)
      for(const s of sides)floorboard(b,s*.77,0,w/2-.42,h,cloth,s>0?116:118)
      footbar(b,[0,.36,top+.055],.62,0,2)
      footbar(b,[-.62,-.05,top+.055],.52,Math.PI/2,5)
      for(const s of sides){
        strap(b,[.3*s-.02,-.52,top],[.3*s-.02,-.04,top],.028,0x51603f,.006,.7)
        b.box([.56*1,s*.3,top+.004],[.05,.05,.01],0x8b8f6c,'metal',.002)
      }
      // Capped sockets for the seat rails and one plugged cable run.
      for(const [x,y] of [[-.98,.4],[.95,-.36],[.95,.4],[-.98,-.42]])turnedCap(b,x,y)
      line(b,[[1.07,-h/2,top+.01],[1.05,-.2,top+.012],[1.06,.2,top+.012],[1.07,h/2,top+.01]],.0095,{jacket:'braid',color:0xb9b4a4})
      return
    }
    // The machine is drawn once, in the forward of its two bays.
    const x=.12,W=.66,L=2.08,y0=-h/2+.08
    if(i===2)treadmill(b,x,y0+L/2,W,L)
    const c=i===2?h/2:-h/2+(L-h+.08)
    const left=x+W/2,right=x-W/2
    if(i===2)floorboard(b,x,-h/2+.04,W,.08,cloth)
    else floorboard(b,x,(c+h/2)/2,W,h/2-c,cloth)
    floorboard(b,(left+w/2)/2,0,w/2-left,h,cloth,i===2?114:112)
    floorboard(b,(right-w/2)/2,0,w/2+right,h,cloth,i===2?115:113)
    if(i===2){
      footbar(b,[left+.32,.02,top+.055],.5,Math.PI/2,7)
      strap(b,[left+.1,-.4,top],[left+.1,.42,top],.026,0xb69f82,.006,.35)
    }else{
      footbar(b,[left+.3,-.12,top+.055],.42,0,9)
      for(const s of sides)strap(b,[left+.3+s*.17,.02,top],[left+.3+s*.17,.44,top],.026,0xb69f82,.006,.6)
      page(b,[left+.42,.33,top+.001],.115,.08,.4,picture(2),.004,1)
    }
  })
}
function turnedCap(b:Build,x:number,y:number){
  b.at([x,y,top],()=>{
    turned(b,[0,0,0],[[.036,0],[.034,.005],[.027,.006],[.026,.011],[.012,.012],[0,.012],[0,0]],0x9a9d92,'metal',24)
    b.box([0,0,.0125],[.034,.005,.003],m.iron,'metal')
    b.detail(()=>{for(let i=0;i<3;i++){const a=i*2.094;screw(b,.0305*Math.cos(a),.0305*Math.sin(a),.0055,.0034)}})
  })
}

// Rails run fore and aft under the ceiling with whatever has been
// parked behind them. The lamps stay clear.
export function livingCeiling(b:Build,w:number,h:number,i:number,shaft=false){
  b.fitting('Ceiling rails',[0,0,0],w,h,()=>{
    if(shaft){
      for(const s of sides){
        // Close the gaps fore and aft of the lamp and dress the covers.
        b.box([0,s*h*.36,.034],[w*.35,h*.265,.03],0xb9b49c,'paint',.006)
        for(const t of sides)pull(b,t*w*.145,s*h*.36,.05,0,.9)
        for(const t of sides)for(const q of sides)pull(b,s*(w*.345+q*.13),t*h*.42,.053,0,.85)
        extrusion(b,[s*w*.2,0,.098],h-.12,true,.045)
        caption(b,[s*w*.345,h*.2,.053],.1,.022,s>0?'ВОДА':'КАБЕЛИ','light')
      }
      plate(b,-w*.345,-h*.24,.053,150+i)
      strap(b,[-w*.14,-h*.36+(i?0:h*.72),.05],[w*.14,-h*.36+(i?0:h*.72),.05],.026,0xb69f82,.006,.6)
      footbar(b,[0,h*(i?.36:-.36),.105],.3,0,8+i)
      line(b,[[w*.27,-h/2+.03,.066],[w*.262,-.2,.07],[w*.275,.15,.068],[w*.27,h/2-.03,.066]],.0095,{jacket:'braid',color:0xb9b4a4,ties:[.3,.7]})
      return
    }
    for(const s of sides){
      extrusion(b,[s*.47,0,.098],h-.09,true,.045)
      for(const t of sides)pull(b,s*(w/2-.07),t*(h/2-.09),.053,0,.95)
    }
    plate(b,.7,.4,.053,310+i,true)
    if(i===1){
      // Rolled mat in its cover, pushed between the rails.
      b.at([-.76,.0,.12],()=>{
        const rows=Array.from({length:19},(_,j)=>{
          const t=j/18,e=Math.min(1,Math.sin(Math.PI*t)*4),r=.066*(.72+.28*e)*(1+.03*Math.sin(j*2.2))-(j===5||j===13?.007:0)
          return Array.from({length:22},(_,k):XYZ=>{const a=k/22*Math.PI*2,q=r*(1+.045*Math.sin(a*3+j));return [q*Math.cos(a),-.4+.8*t,-q*Math.sin(a)]})
        })
        b.loft(rows,(j)=>j===4||j===5||j===12||j===13?0x20242a:0x25457a,'soft')
        for(const y of [-.18,.18])b.box([0,y,.066],[.05,.034,.014],m.nickel,'metal',.003)
        b.detail(()=>caption(b,[0,0,.0665],.1,.024,'КОВРИК','light'))
      })
      for(const y of [-.18,.18])b.cable([[-.86,y,.05],[-.835,y,.13],[-.76,y,.192],[-.685,y,.13],[-.66,y,.05]],.009,0x20242a,'soft',16,6)
    }else if(i===3){
      for(let k=0;k<3;k++)page(b,[.2+k*.012,-.22-k*.02,.088+k*.004],.17,.22,.12-k*.09,picture(k),.045,k)
      strap(b,[.09,-.13,.093],[.33,-.13,.093],.016,0x24272a,.012,0)
    }else{
      line(b,[[-.47,-h/2+.05,.125],[-.45,-.2,.13],[-.49,.12,.128],[-.47,h/2-.05,.125]],.0085,{jacket:'braid',color:0xd9d5c6,ties:[.2,.5,.8]})
      line(b,[[-.49,-h/2+.05,.122],[-.5,-.1,.126],[-.46,.2,.124],[-.49,h/2-.05,.122]],.0065,{jacket:'insulation',color:0x33373a})
    }
  })
}
