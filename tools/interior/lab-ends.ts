import {Build,Random,TAU,outline,palette as p,type XYZ} from './mesh'
import {handle,fan,laptop,vent} from './equipment'
import {coiled,terminal,loom,serviceLoop} from './harness'
import {label,tile} from './atlas'
import {controller} from './fittings/hand-controls'
import {hook,taskLamp} from './fittings/arms'
import {elbowArm} from './fittings/notebook'
import {pumpPanel} from './fittings/pump-panel'
import {controls} from './fittings/controls'
import {cover,grab,screw} from './fittings/mechanical'
import {legend,warning} from './fittings/markings'
import {closeout,perforated,seatTrack} from './fittings/closeout'
import {handrail} from './fittings/handrail'
import {cargoBag} from './fittings/cargo-bag'
import {page} from './fittings/pages'
import {pen} from './fittings/stationery'
import {scissors,handTorch} from './fittings/tool-board'
import {line} from './fittings/lines'
import {port} from './fittings/ports'
import {pad} from './fittings/restraints'
import {sheet} from './fittings/flexible'
import {flagLine,jemAirlock} from './fittings/jem-airlock'
import {plate} from './instruments'
import {bag} from './textiles'
import {telephoto} from './observatory'

// Lead the free end of a laptop's cable to an outlet on the wall behind.
function outlet(b:Build,at:XYZ,angle:XYZ,scale:number,plug:XYZ){
  let end:XYZ=[0,0,0]
  b.at(at,()=>{end=b.point([-.2576*scale,-.2684*scale,-.149]).toArray()},angle)
  const [x,y,z]=b.point([0,0,0]).fromArray(end).applyMatrix4(b.matrix.clone().invert()).toArray()
  b.fitting('Laptop outlet',plug,.05,.05,()=>port(b,[0,0,0],.0125,'plug'))
  const top=plug[2]+.034
  b.cable([[x,y+.004,z],[x+(plug[0]-x)*.12,y-.035,z-.035],[x+(plug[0]-x)*.75,Math.min(y,plug[1])-.05,top+.05],[plug[0],plug[1]-.012,top+.03],[plug[0],plug[1],top]],.005,p.black,'rubber',26,8)
}

// The starboard end of Columbus contains crew-accessible controls and
// stowage. No berthing or transfer hatch passes through this end cone.
export function columbusEnd(b:Build,r:Random,radius:number){
  b.box([0,0,-.038],[radius*2,radius*2,.077],0x9ea5a0)
  for(const side of [-1,1]){
    b.box([0,side*.949,.083],[1.71,.213,.169],p.padded,'soft',.027)
    b.box([side*.964,0,.087],[.224,1.774,.177],0xbac1c1,'metal',.021)
    for(let j=-1;j<=1;j++)b.box([j*.416,side*.946,.179],[.063,.205,.033],p.cream,'soft')
    b.box([side*.774,0,.118],[.088,1.678,.209],0x5a7483,'metal')
    b.box([side*.773,0,.228],[.056,1.625,.031],p.silver,'metal')
    handle(b,side*.779,.118,.259,.637,p.blue,true)
    b.box([0,side*.828,.174],[1.48,.054,.119],0x226598,'metal')
    b.at([side*.962,.383,.188],()=>fan(b,0,0,0,.093))
    plate(b,'interfaces',[side*.946,-.361,.192],.179,.412)
    b.box([side*.364,0,.066],[.711,1.581,.134],0x344d62,'metal')
    for(let j=0;j<4;j++){
      b.box([side*(j===1?.356:.37),-.721+j*.48,.137],[.736,.032,.087],p.silver,'metal')
    }
  }
  for(const [x,y,w,h,d,angle] of [[-.49,-.508,.445,.319,.232,-.061],[-.468,-.131,.48,.381,.248,.014],
    [-.231,.56,.396,.351,.268,-.11],[.468,.604,.465,.382,.248,-.099],[.421,.014,.445,.238,.263,.034]]){
    const k=Math.round(97*(x+1.3*y+3))
    b.fitting('Forward stowage',[x,y,.133],w,h,()=>{
      cargoBag(b,[0,0,0],w*.95,h*.95,d*.97,{seed:k,angle,quilt:.09,marks:x>0&&y<.3?['0263']:x>0?['Towels']:y>.3?['Exercise']:y<-.3?['1042']:['Incubator','S/N 7'],
        bands:[-.24,.24].map(t=>({x:t*w,tint:0x31537f,reach:h*.53,foot:.02}))})
    })
  }
  // Rack-integrated video and audio equipment.
  b.box([-.059,.234,.194],[.443,.412,.147],0x8c9395,'metal')
  plate(b,'control',[-.061,.23,.276],.419,.378)
  b.at([-.184,.27,.373],()=>{
    b.box([0,0,0],[.308,.257,.067],p.rubber,'rubber',.009)
    b.display([0,.017,.034],.272,.193,2)
    for(let i=-3;i<=3;i++)b.disc([i*.023,-.101,.035],.006,.004,i===3?0x7df5b0:p.gray,i===3?'lamp':'metal',10)
  },[0,.115,0])
  b.box([.022,-.244,.246],[.29,.487,.214],0xb9b8ae,'paint',.011)
  controls(b,[.022,-.213,.356],.246,.288,4)
  vent(b,.022,-.423,.359,.173,.085,5)
  b.at([-.567,.41,.484],()=>laptop(b,[0,0,0],[.046,.315,-.015],1,1.03))
  outlet(b,[-.567,.41,.484],[.046,.315,-.015],1.03,[-.93,.065,.1755])
  b.rod([-.702,.392,.186],[-.638,.391,.416],.022,p.silver)
  b.rod([-.632,.422,.414],[-.552,.377,.441],.024,p.gray)
  // A cloth banner hangs from three grommets over the forward stowage.
  b.at([.353,.303,.466],()=>banner(b),[.013,.034,-.081])
  // Medical bag in red cloth, and a soft case for the ground-link radio.
  b.fitting('Emergency equipment',[.448,-.572,.134],.42,.3,()=>{
    cargoBag(b,[0,0,0],.4,.275,.3,{seed:19,tint:0xb52f22,quilt:.4,fill:1.4,bands:[-.142,.142].map(x=>({x,tint:0xe9e5d8,reach:.15,foot:.04})),tags:[
      {x:.043,y:-.02,w:.15,h:.044,tint:0xf1ebdd,art:label('MEDICAL','#f1ebdd','#a5281a',157,38)},
      {x:-.082,y:-.02,w:.066,h:.021,tint:0xf1ebdd},{x:-.082,y:-.02,w:.021,h:.066,tint:0xf1ebdd}]})
    grab(b,[0,.139,.21],.16,.044,.0085,0x24262a)
    b.box([0,.137,.19],[.19,.02,.06],0x8c2219,'soft',.006)
  })
  b.fitting('Radio case',[.422,-.224,.196],.45,.25,()=>{
    cargoBag(b,[0,0,0],.44,.24,.165,{seed:23,tint:0x274a72,quilt:.12,bands:[-.135,.135].map(x=>({x,tint:0x8b98a6,reach:.128,foot:.02})),
      tags:[{x:0,y:0,w:.17,h:.046,tint:0xe9e6db,art:label('HAM RADIO','#e9e6db','#23416a',172,41)}]})
  })
  loom(b,r,[[.014,.775,.156],[.061,.632,.451],[.114,.454,.503],[.097,.158,.5],[.121,.028,.462],[.119,-.033,.408]],.023,3,p.black)
  terminal(b,[.119,-.033,.355],.021)
  b.fitting('Elastic ties',[0,0,0],.3,1.7,()=>{for(const s of [-1,1]){
    const x=s<0?.008:.089
    // Elastic ties cross the stowage and hook over the two blue rails.
    line(b,[[s*.039,-.829,.248],[s*.041,-.78,.33],[s*.044,-.512,.392],[s*.044,-.212,.414],[x,.11,.422],[x,.399,.431],[s*.076,.691,.4],[s*.077,.829,.248]],
      .0044,{jacket:'braid',color:0x33363a,ties:[.07,.93]})
    for(const t of [-1,1])b.box([s*(t<0?.039:.077),t*.829,.242],[.026,.018,.018],p.silver,'metal',.004)
  }})
  for(const s of [-1,1]){
    // Jumpers bridge the utility panel on the side column, clear of the bags.
    terminal(b,[s*.93,-.105,.178],.02)
    terminal(b,[s*.93,-.632,.178],.02,p.gray)
    loom(b,r,[[s*.93,-.105,.222],[s*.93,-.122,.272],[s*.915,-.22,.312],[s*.893,-.37,.318],[s*.906,-.52,.308],[s*.93,-.614,.27],[s*.93,-.632,.222]],
      .022,3,s>0?p.black:0x3f6f52,true,true)
    coiled(b,r,[s*.826,.655,.292],.083,s>0?p.cream:p.black,5,true)
  }
}

function workbench(b:Build,r:Random){
  b.box([0,-.272,.469],[.989,.047,.682],0x174c81,'paint',.01)
  b.box([0,-.3,.791],[.977,.036,.055],0x244a6d,'metal',.008)
  for(let i=-1;i<=1;i++){
    b.box([i*.319,-.247,.47],[.309,.009,.641],0x285877,'metal')
    for(const s of [-1,1]){
      b.box([i*.319+s*.147,-.241,.465],[.013,.008,.644],0x96774f,'metal')
      for(let j=0;j<14;j++)b.rod([i*.319+s*.147,-.241,j*.044+.193],[i*.319+s*.147,-.235,j*.044+.193],.003,p.silver,'metal',6)
    }
  }
  for(const s of [-1,1]){
    const x=s*.386
    // Folding brace: a clevis on the wall, a tube, and a clevis on the table.
    cover(b,[x,-.553,.108],.066,.082,.012,p.alum,'metal',.008)
    for(const t of [-1,1]){
      b.box([x+t*.0245,-.553,.128],[.006,.05,.052],p.silver,'metal',.002)
      b.box([x+t*.0245,-.327,.672],[.006,.05,.046],p.silver,'metal',.002)
    }
    b.rod([x-.033,-.553,.137],[x+.033,-.553,.137],.0075,p.bolt,'metal',16)
    b.rod([x-.033,-.337,.672],[x+.033,-.337,.672],.0075,p.bolt,'metal',16)
    b.rod([x,-.553,.137],[x,-.337,.672],.0185,p.silver,'metal',24)
    b.detail(()=>{for(const [i,k] of [[1,1],[-1,1],[1,-1],[-1,-1]])screw(b,x+i*.022,-.553+k*.032,.108,.0042)})
    b.rod([x,-.316,.139],[x,-.316,.804],.019,p.alum)
    b.box([x,-.341,.58],[.073,.074,.111],p.dark,'metal',.011)
    b.rod([x,-.318,.746],[x,-.232,.746],.016,0xc3c8bb)
  }
  b.box([.284,-.226,.638],[.169,.033,.084],p.rubber,'rubber',.007)
  for(let i=0;i<6;i++){
    const x=.22+.026*i,y=r.range(-.118,-.071)
    b.rod([x,-.211,.641],[x+.009,y,.634],.008,[0x2b66be,p.red,p.gold,p.white,0x115681,p.black][i],'paint',20)
    // A snug cap with its pocket clip.
    b.rod([x+.0068,y-.031,.6353],[x+.0092,y+.003,.6339],.0091,[0x2b66be,p.red,p.gold,0x3b4046,0x115681,p.black][i],'polymer',20)
    b.sphere([x+.0092,y+.003,.6339],[.0091,.0032,.0091],[0x2b66be,p.red,p.gold,0x3b4046,0x115681,p.black][i],'polymer')
    b.box([x+.008,y-.012,.6451],[.0034,.026,.0016],p.silver,'metal',.0006)
  }
  // Notes held flat by two elastic bands, with a pen tucked under one.
  b.at([-.134,-.2405,.548],()=>{
    cover(b,[0,0,.004],.262,.325,.005,0x35506d,'rubber',.01)
    page(b,[0,-.004,.0045],'notes',{w:.224,hold:'none',curl:.012,spare:3})
    for(const y of [.128,-.137])b.box([0,y,.0105],[.27,.0065,.0022],0x24282d,'rubber')
    pen(b,[.052,.128,.0175],0x1f4e8c,.03)
  },[-Math.PI/2,.0,.134])
  b.at([-.366,-.2435,.341],()=>taskLamp(b),[-Math.PI/2,0,0])
}

export function jemOutboard(b:Build,r:Random,w:number,h:number,side:number,top:boolean){
  if(!side)return jemSlab(b,w,h,top)
  const rack=['JPM1F7','JPM1F8','JPM1F9'],pitch=h*.331,cw=h*.302
  b.box([0,0,.02],[h,w,.047],0x787d7c,'metal')
  b.fitting('Outboard wall',[0,0,0],h,w,()=>{
    for(let i=-1;i<=1;i++)b.at([i*pitch,0,0],()=>{
      const code=(side>0?rack[i+1].replace('F','A'):rack[1-i]),near=i===-side
      const tint=near?0xd2cec1:0xcdcfcc,z=.097
      const plain=(y:number,ph:number,k:number,extra={})=>closeout(b,[0,y,z],cw,ph-.005,{code:code+'_'+'ABCD'[k],seed:(i+2)*17+k*5+side,tint,cards:2,pads:4,...extra})
      if(i===0){
        plain(.84,.33,0,{hinge:-1,cards:2});plain(-.06,.36,1,{track:[-.18,.02,-.22],cards:2});plain(-.415,.34,2,{port:[.26,0],hinge:1,cards:3})
      }else if(!near){
        plain(.925,.16,0,{cards:1,pads:2,flags:false});plain(-.13,.32,1,{track:[-.3,0,.18]});plain(-.44,.29,2,{port:[.26,0]})
      }else{
        plain(.735,.54,0,{cards:1,pads:3,hinge:1});plain(.2,.52,1,{track:[-.25,-.02,-.26],cards:side<0?1:3,pads:side<0?2:4});plain(-.33,.53,2,{port:[.27,.04],cards:3,pads:5,hinge:1})
      }
    })
  })
  for(let i=-1;i<=1;i++)b.fitting('Outboard equipment',[i*pitch,0,0],pitch,w,()=>{
    for(const s of [-1,1]){
      b.box([s*h*.154,0,.107],[.023,w-.038,.044],0xb2b5af,'metal')
      seatTrack(b,[s*h*.154,0,.134],w-.05,true,.022)
    }
    plate(b,i===1?'interfaces':'power',[0,-.727,.1],h*.302,.262)
    if(i===0)controls(b,[0,.407,.101],h*.298,.5,side>0?2:3)
    else if(i===side){
      plate(b,'control',[0,.441,.104],h*.294,.794)
      terminal(b,[.261,.494,.103],.033)
      terminal(b,[.166,.494,.103],.033)
      b.cable([[.261,.494,.157],[.292,.506,.24],[.307,.757,.242],[.039,.877,.246],[-.265,.89,.187],[-.367,.828,.117]],.009,0xe2e0d6)
    }else{
      controls(b,[.148,.69,.098],.343,.255,4)
      const x=side<0?-.23:-.26
      page(b,[x,.7,.098],side<0?'timeline':'robotics',{w:.225,angle:side*.03,hold:side<0?'clip':'tape',curl:.026,spare:2})
      handrail(b,[-.03,.433,.099],.4)
      if(side<0){
        // Small tools stay on hook tape beside the bench.
        b.box([.13,.235,.0995],[.17,.2,.005],0x2d3b47,'soft')
        scissors(b,[.086,.242,.1065],.12)
        handTorch(b,[.14,.24,.119],.04,true)
        pen(b,[.192,.242,.11],0xa62a20,1.53,true)
      }else page(b,[.27,.205,.098],'stowage',{w:.18,angle:-.05,hold:'sleeve'})
    }
    // The bags beside the end cone cover the middle of their panels.
    const bagged=i===side
    if(!bagged)terminal(b,[-.187,.022,.101],.031)
    serviceLoop(b,r,bagged?.35:.287,.077,.101,bagged?.14:.239,-1,2)
  })
  if(side===-1){
    b.fitting('Maintenance bench',[.603,0,0],1,.8,()=>workbench(b,r))
    for(const k of [-1,1]){
      const x=.27+k*.303,y=.379+k*.121
      b.fitting('Laptop arm',[x,.106,.099],.1,.3,()=>elbowArm(b,[0,0,0],[k*.035,(y-.211)*.45,.125],[-.056,y-.211,.205]))
      laptop(b,[x,y,.407],[.112,-.213*k,.014*k],k===1?1:2,1.004)
      outlet(b,[x,y,.407],[.112,-.213*k,.014*k],1.004,k>0?[.17,.083,.098]:[-.34,-.1,.098])
    }
    b.fitting('Lens bag',[-.938,.048,.1],.43,.55,()=>cargoBag(b,[0,0,0],.43,.55,.24,{seed:61,angle:.049,marks:['Spare lens','J1177'],bands:[-.12,.12].map(x=>({x,tint:0x2b5488,reach:.31,foot:.03}))}))
    b.fitting('Cable hook',[-.93,.436,.1],.1,.1,()=>hook(b,.2))
    coiled(b,r,[-.93,.4,.272],.13,p.black,4,true)
    b.fitting('Outboard handrail',[1.222,-.008,0],.1,1,()=>handrail(b,[0,0,.138],.946,true))
  }else{
    b.fitting('Arm control desk',[0,0,0],.8,.5,()=>{
    // Folding control desk on two brackets, lipped so nothing drifts off.
    b.box([-.58,-.135,.307],[.7,.03,.405],0x4c5359,'metal',.006)
    b.at([-.58,-.1185,.307],()=>{
      cover(b,[0,0,.012],.694,.4,.014,0x2a3036,'rubber',.016)
      for(const t of [-1,1]){
        b.rod([-.33,t*.192,.021],[.33,t*.192,.021],.0075,p.silver,'metal',12)
        b.rod([t*.338,-.184,.021],[t*.338,.184,.021],.0075,p.silver,'metal',12)
        for(const u of [-1,1])b.sphere([u*.334,t*.188,.021],[.0105,.0105,.0105],p.silver,'metal')
        cover(b,[t*.221,-.006,.02],.13,.16,.009,0x6d7579,'metal',.01)
        for(const u of [-1,1])for(const q of [-1,1])screw(b,t*.221+u*.053,-.006+q*.067,.02,.0042)
      }
      pad(b,[0,.03,.012],.16,.115,0x56616b)
      b.box([0,-.145,.016],[.12,.034,.008],0x1c2024,'rubber',.003)
      for(let k=0;k<4;k++)b.box([-.041+k*.0275,-.145,.021],[.018,.018,.004],[0xb23a2c,0xd8d5ca,0xd8d5ca,0x3f7d54][k],'paint',.0015)
      legend(b,[0,-.112,.0125],.12,.0145,'ARM CONTROL')
    },[-Math.PI/2,0,0])
    for(const t of [-1,1]){
      const x=-.58+t*.24
      b.box([x,-.2,.118],[.045,.17,.02],p.silver,'metal',.004)
      b.rod([x,-.262,.125],[x,-.155,.42],.0125,p.alum,'metal',14)
      b.rod([x-.02,-.155,.42],[x+.02,-.155,.42],.011,p.bolt,'metal',12)
    }
    // Translation is on the left and rotation on the right, as at every
    // arm station.
    for(const s of [-1,1]){
      const x=-.58+s*.268
      b.at([x,-.0445,.352],()=>controller(b,s),[-1.18,0,s*-.16])
      b.box([x,-.092,.33],[.1,.045,.075],0x33393e,'metal',.008)
    }
    elbowArm(b,[-.6,.135,.099],[-.56,.225,.2],[-.65,.262,.213])
    })
    laptop(b,[-.589,.369,.301],[.15,.188,.034],2,1.18)
    outlet(b,[-.589,.369,.301],[.15,.188,.034],1.18,[-.93,.0,.098])
    b.fitting('Satellite case',[.684,.047,.1],.57,.74,()=>cargoBag(b,[0,0,0],.57,.74,.26,{seed:67,angle:.061,marks:['Satellite case','ZERO G ONLY'],bands:[-.17,.17].map(x=>({x,tint:0xcbb27c,reach:.41,foot:.03}))}))
    b.rod([.831,.509,.122],[.809,.672,.36],.017,p.bolt)
    telephoto(b,[.826,.633,.378],[.062,-.819,.137],.267)
    b.fitting('Outboard handrail',[.001,-.1,0],.1,.7,()=>handrail(b,[0,0,.1],.7,true))
  }
}


// Deck and overhead between the last rack and the end cone. The airlock
// covers the far half of the deck, so the crew floats over these plates.
function jemSlab(b:Build,w:number,h:number,top:boolean){
  b.box([0,0,.02],[w,h,.047],0x787d7c,'metal')
  b.fitting('Outboard closeouts',[0,0,0],w,h,()=>{
    const m=Math.ceil(h/.749),row=h/m,z=.055
    for(const s of [-1,1]){
      b.box([s*.965,0,.048],[.032,h-.02,.036],p.silver,'metal')
    }
    for(let i=0;i<m;i++){
      const y=(i+.5-m*.5)*row,cuts=[[.5,.5],[.3,.4,.3],[.62,.38],[.34,.33,.33]][(i+(top?1:0))%4]
      let x=-.944
      for(const [k,share] of cuts.entries()){
        const pw=share*1.888,cx=x+pw*.5;x+=pw
        if(top&&i<2&&k===(cuts.length>2?1:0)){
          closeout(b,[cx,y+.09-row*.02,z],pw-.005,.3,{code:'JPM1O'+(7+i),seed:i*3+k,cards:0,pads:0,flags:false})
          controls(b,[cx,y+.09-row*.02,z+.002],Math.min(.7,pw-.07),.25,i+9)
          closeout(b,[cx,y-row*.29,z],pw-.005,row*.38,{code:'JPM1O'+(7+i)+'_B',seed:i*3+k+40,cards:2,pads:3,hinge:1})
          closeout(b,[cx,y+row*.415,z],pw-.005,row*.13,{code:'JPM1O'+(7+i)+'_C',seed:i*3+k+60,cards:0,pads:1,flags:false})
        }else closeout(b,[cx,y,z],pw-.005,row-.036,{code:'JPM1'+(top?'O':'D')+(7+i)+'_'+'ABC'[k],seed:i*7+k*3+(top?50:0),tint:(i+k)%2?0xd2cec1:0xcdcfcc,
          cards:3,pads:4,port:k===cuts.length-1&&i%2===0?[0,-row*.3]:undefined,hinge:k===0&&i%2?1:undefined,track:k===0&&i%2===0?[0,.1,.2]:undefined})
      }
      if(i)seatTrack(b,[0,y-row*.5,z+.006],1.88,false,.03)
      // No rail beside the rack bay: feet swing through here on the way
      // down from the logistics module.
      if(top||i===1||i===2)handrail(b,[(i%2?.22:-.18),y-row*.5+(i?0:.1),z+.01],.72)
    }
    if(!top)perforated(b,[.52,-h*.5+row*.72,z+.0006],.42,.13,0xb4b7b3)
  })
}

export function kiboEnd(b:Build,r:Random,rad:number){
  const seat=.756
  for(const sign of [-1,1]){
    const x=sign*rad/2
    const wall=outline(rad*.5,rad*.387,0,0,64,x,rad*.613)
    const port=(d:number,z:number)=>outline(d,d,z,1,64,x,seat)
    b.strip(wall,port(.37,0),0xd8d7cd)
    b.strip(port(.37,0),port(.336,.016),0xb7b4a5,'metal')
    b.strip(port(.336,.016),port(.312,.023),0x985e4e,'rubber')
    b.strip(port(.312,.023),port(.274,.03),p.alum,'metal')
    b.strip(port(.274,.03),port(.248,.041),0x4a4c48,'rubber')
    b.strip(port(.248,.041),port(.236,.018),p.silver,'metal')
    b.strip(port(.236,.018),port(.236,-.18),p.dark,'rubber')
    b.disc([x,.756,-.18],.236,.005,0xb2cae4,'window',48)
    for(let i=0;i<32;i++){
      const a=i*TAU/32
      b.disc([x+Math.cos(a)*.294,seat+.294*Math.sin(a),.033],.008,.011,p.bolt,'metal',6)
    }
    b.decal([x,seat-.409,.009],.254,.045,label(sign===1?'JEM  /  FWD':'JEM  /  AFT','#f1eee6','#273641',168,31))
    b.box([sign*1.084,.011,.082],[.319,1.064,.174],0xd4d4ce,'soft',.036)
    handle(b,sign*.904,-.011,.098,.861,p.gray,true)
    bag(b,r,[sign*.974,-.669,.164],.376,.519,.27,.156*sign)
  }
  b.box([0,(-rad+rad*.226)*.5,-.052],[rad*2,rad*1.226,.109],0xcecfc6)
  b.fitting('Airlock pump panel',[0,.624,0],.23,.34,()=>pumpPanel(b))
  // The experiment lock projects into the work bay. Its inner hatch
  // has a small inspection port, a pressure dial and an offset crank.
  b.at([0,-.387,.016],()=>{
    jemAirlock(b)
    // Mesh-sided soft case strapped on top, between the two windows.
    b.at([.012,.775,.98],()=>{
      b.box([0,0,0],[.3,.17,.24],0xddd8c8,'soft',.014)
      for(const s of [-1,1])b.box([s*.074,0,.119],[.118,.118,.006],0x9b7c55,'soft',.002)
      for(const x of [-.142,0,.142])b.box([x,0,.1205],[.019,.168,.006],0xe9e5d8,'soft')
      for(const y of [-.073,.073])b.box([0,y,.1205],[.298,.02,.006],0xe9e5d8,'soft')
      b.box([0,.088,0],[.31,.006,.05],0x31537f,'soft')
      b.decal([.03,.073,.1238],.07,.015,label('A/L TABLE KIT','#f0efe5','#171b20',185,28))
    },[-.05,0,0])
    b.cable([[.186,.74,1.04],[.212,.735,1.03],[.222,.712,.93],[.19,.7,.5],[.12,.754,.141],[.02,.79,.05],[0,.813,.029]],.0085,p.black,'rubber',40,10)
    b.rod([.155,.74,1.04],[.192,.74,1.04],.0135,p.gray,'metal',18)
  })
  flagLine(b,[0,1.19,.01],1.72)
  for(const sign of [-1,1]){
    // Shutter knobs, and the brackets that hold the window covers.
    const x=sign*rad/2
    b.fitting('Shutter knob',[x+sign*.3,seat-.31,.004],.07,.07,()=>{
      b.disc([0,0,.012],.014,.024,p.alum,'metal',20)
      turnedKnob(b)
    })
    b.fitting('Window bracket',[x-sign*.17,seat-.375,.02],.12,.08,()=>b.at([0,0,0],()=>{
      cover(b,[0,0,.012],.12,.075,.02,0xb9b6ac,'metal',.01)
      warning(b,[0,.004,.0126],.075,'impact')
      for(const s of [-1,1])for(const t of [-1,1])screw(b,s*.048,t*.026,.012,.0048)
    },[0,0,sign*.12]))
  }
}
function turnedKnob(b:Build){
  b.disc([0,0,.032],.031,.02,0xa8747a,'paint',28)
  b.disc([0,0,.043],.024,.004,0xb98389,'paint',28)
  b.detail(()=>{for(let i=0;i<14;i++)b.disc([.031*Math.cos(TAU*i/14),.031*Math.sin(TAU*i/14),.032],.0045,.0195,0x98656b,'paint',8)})
  screw(b,0,0,.045,.0062)
}

// Printed cloth sewn round the edge, bellied out by the air behind it.
function banner(b:Build){
  const w=.469,h=.251
  const at=(u:number,v:number):XYZ=>{
    const x=2*u-1,y=2*v-1,s=(1-x*x)*(1-y*y*.6)
    return [(u-.5)*w,(v-.5)*h-.004*(1-Math.cos(6.28*u))*v,.004+.019*s+.004*Math.sin(5*x+3*y)*(1-v)+.0025*Math.sin(11*x-4*y)]
  }
  const print=tile('Columbus banner',470,250,g=>{
    g.fillStyle='#1d3f70';g.fillRect(0,0,470,250)
    g.strokeStyle='#6d86a8';g.lineWidth=2;g.setLineDash([7,4]);g.strokeRect(9,9,452,232);g.setLineDash([])
    g.fillStyle='#f0f2ed';g.textAlign='center'
    g.font='bold 62px Helvetica, sans-serif';g.fillText('COLUMBUS',235,112,420)
    g.fillStyle='#d9b84c';g.fillRect(60,136,350,3)
    g.fillStyle='#d6e4ef';g.font='26px Helvetica, sans-serif';g.fillText('European Laboratory',235,180,400)
    g.font='20px Helvetica, sans-serif';g.fillText('Europe\u2019s home in orbit since 2008',235,214,400)
  })
  sheet(b,18,10,at,0xffffff,'print',print)
  sheet(b,18,10,(u,v)=>{const q=at(u,v);return [q[0],q[1],q[2]-.0024]},0x17335c,'soft',undefined,true)
  for(const u of [.04,.5,.96]){
    const q=at(u,.95)
    b.hoop([q[0],q[1],q[2]+.001],.0062,.0018,p.gold,'metal',18)
    b.cable([[q[0],q[1],q[2]],[q[0]+.003,q[1]+.025,q[2]-.012],[q[0],q[1]+.05,-.06]],.0016,0xe4e0d4,'soft',8,5)
  }
}
