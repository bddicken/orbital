import {clipboard} from './fittings/crew-notes'
import {nameplate} from './fittings/nameplate'
import {Build,Random,TAU,outline,palette as p} from './mesh'
import {handle,fan,laptop,vent} from './equipment'
import {coiled,terminal,loom,serviceLoop} from './harness'
import {label,listCard} from './atlas'
import {controls} from './fittings/controls'
import {plate} from './instruments'
import {bag} from './textiles'
import {telephoto} from './observatory'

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
    bag(b,r,[x,y,.16],w,h,d,angle)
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
  b.rod([-.702,.392,.186],[-.638,.391,.416],.022,p.silver)
  b.rod([-.632,.422,.414],[-.552,.377,.441],.024,p.gray)
  // Blue experiment pennant, communications lead and the red emergency kit.
  b.at([.353,.303,.472],()=>{
    b.box([0,0,0],[.469,.251,.023],0x1e436d,'soft',.014)
    b.decal([0,.037,.013],.391,.091,label('COLUMBUS','#1e436d','#f0f2ed',215,48))
    b.decal([.001,-.061,.013],.409,.04,label('EUROPEAN   SPACE   AGENCY','#1e436d','#d6e4ef',250,25))
  },[.013,.034,-.081])
  b.box([.448,-.572,.292],[.401,.28,.316],0xb33225,'soft',.065)
  b.box([.448,-.519,.447],[.407,.036,.014],0x8f2a24,'soft')
  b.decal([.448,-.586,.452],.219,.044,label('EMERGENCY','#f4e7d7','#942919',157,32))
  handle(b,.448,-.441,.428,.193,p.rubber,false,.016)
  b.box([.422,-.224,.28],[.45,.249,.168],0x2a5073,'soft',.021)
  b.decal([.422,-.226,.369],.236,.052,label('ESA   /   COL','#203e62','#f9f5ea',172,37))
  loom(b,r,[[.014,.775,.156],[.061,.632,.481],[.124,.454,.496],[.099,.098,.49],[.214,-.099,.464],[.41,-.281,.401]],.023,3,p.black)
  for(const s of [-1,1]){
    const x=s<0?.008:.089
    b.cable([[s*.039,-.691,.414],[s*.044,-.212,.414],[x,.11,.422],[x,.399,.431],
      [s*.076,.691,.421]],.0048,p.black,'rubber',18,6)
    serviceLoop(b,r,s*.814,-.396,.254,.288,-s,3)
    coiled(b,r,[s*.676,.66,.341],.113,s>0?p.cream:p.black,5)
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
    b.rod([x,-.552,.172],[x,-.317,.669],.021,p.silver)
    b.rod([x,-.316,.139],[x,-.316,.804],.019,p.alum)
    b.box([x,-.341,.58],[.073,.074,.111],p.dark,'metal',.011)
    b.rod([x,-.318,.746],[x,-.232,.746],.016,0xc3c8bb)
  }
  b.box([.284,-.226,.638],[.169,.033,.084],p.rubber,'rubber',.007)
  for(let i=0;i<6;i++){
    const x=.22+.026*i,y=r.range(-.118,-.071)
    b.rod([x,-.211,.641],[x+.009,y,.634],.008,[0x2b66be,p.red,p.gold,p.white,0x115681,p.black][i])
    b.rod([x+.008,y-.015,.635],[x+.009,y,.634],.008,p.silver)
  }
  b.at([-.134,-.232,.548],()=>{
    b.box([0,0,0],[.268,.331,.012],p.white,'soft')
    b.decal([0,0,.007],.253,.314,listCard('lab'))
    b.box([0,.151,.014],[.121,.026,.013],p.bolt,'metal')
  },[-Math.PI/2,.059,.134])
  b.box([-.366,-.205,.341],[.136,.071,.204],p.silver,'metal',.012)
  b.box([-.366,-.167,.341],[.09,.024,.181],p.blue,'metal')
  b.rod([-.371,-.139,.343],[-.371,.015,.343],.017,p.gray)
  b.rod([-.371,.006,.347],[-.291,.04,.39],.018,p.black,'rubber')
  b.box([-.254,.037,.417],[.099,.069,.053],p.dark,'metal')
}

export function jemOutboard(b:Build,r:Random,w:number,h:number,side:number,top:boolean){
  if(!side){
    b.box([0,0,.021],[w,h,.048],0xbebfbb)
    const m=Math.ceil(h/.749)
    for(let i=0;i<m;i++){
      const y=(i+.5-m*.5)*h/m
      b.box([0,y,.042],[w-.035,h/m-.018,.026],0xdedcd6,'paint',.009)
      if(top||i<2)handle(b,0,y-.238,.068,.719,p.blue)
      for(const s of [-1,1])b.box([s*.898,y,.057],[.045,h/m-.047,.023],p.silver,'metal')
      if(top)controls(b,[0,y+.091,.057],.782,.281,i+9)
    }
    return
  }
  b.box([0,0,.02],[h,w,.047],0xd4d4ce,'paint')
  for(let i=-1;i<=1;i++){
    b.at([i*h*.331,0,0],()=>{
      b.box([0,0,.067],[h*.327,w-.018,.055],0xd8d8d2,'paint',.017)
      for(const s of [-1,1])b.box([s*h*.154,0,.121],[.023,w-.038,.072],0xb2b5af,'metal')
      plate(b,i===1?'interfaces':'power',[0,-.727,.1],h*.302,.262)
      if(i===0)controls(b,[0,.407,.096],h*.298,.528,side>0?2:3)
      else if(i===side){
        plate(b,'control',[0,.441,.099],h*.294,.794)
        terminal(b,[.261,.494,.103],.033)
        terminal(b,[.166,.494,.103],.033)
        b.cable([[.261,.494,.157],[.292,.506,.24],[.307,.757,.242],[.039,.877,.246],[-.265,.89,.187],[-.367,.828,.117]],.009,0xe2e0d6)
      }else{
        b.box([0,.457,.117],[.797,.739,.047],p.cream,'paint',.015)
        clipboard(b,[-.207,.594,.1405],.283,.381,listCard('lab'),-.036)
        controls(b,[.148,.622,.142],.343,.301,4)
        handle(b,.052,.235,.147,.493,0x999994)
      }
      terminal(b,[-.187,.022,.101],.031)
      serviceLoop(b,r,.287,.077,.097,.239,-1,2)
    })
  }
  if(side===-1){
    b.at([.603,0,0],()=>workbench(b,r))
    for(const k of [-1,1]){
      const x=.27+k*.303,y=.379+k*.121
      b.rod([x,.106,.111],[x,.106,.374],.021,p.alum)
      b.rod([x,.106,.373],[x,y,.377],.017,p.bolt)
      laptop(b,[x,y,.407],[.112,-.213*k,.014*k],k===1?1:2,1.004)
    }
    bag(b,r,[-.938,.048,.11],.449,.579,.256,.049)
    b.rod([-.928,.436,.135],[-.935,.436,.308],.022,p.gray)
    coiled(b,r,[-.947,.427,.311],.146,p.black,4)
    handle(b,1.146,-.008,.134,.946,p.blue,true)
  }else{
    b.box([-.58,-.162,.307],[.718,.093,.421],0x1f2529,'metal',.012)
    b.box([-.574,-.098,.316],[.625,.045,.397],0x272b31,'rubber',.008)
    for(const s of [-1,1]){
      const x=-.583+s*.221
      b.rod([x,-.083,.437],[x+.042*s,.041,.476],.025,p.gray)
      b.rod([x+.042*s,.041,.476],[x+.049*s,.095,.457],.035,p.black,'rubber')
      b.box([x+.049*s,.108,.453],[.044,.021,.053],p.rubber,'rubber',.008)
      b.box([x+.048*s,.122,.471],[.018,.009,.017],p.red)
      b.rod([x,.151,.123],[x,.307,.279],.021,p.gray)
    }
    laptop(b,[-.589,.369,.301],[.15,.188,.034],2,1.18)
    bag(b,r,[.684,.047,.126],.595,.784,.268,.061)
    b.rod([.831,.509,.122],[.809,.672,.36],.017,p.bolt)
    telephoto(b,[.826,.633,.378],[.062,-.819,.137],.267)
    handle(b,.001,.021,.146,.773,p.blue,true)
  }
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
    nameplate(b,[x,seat-.409,.009],.254,.045,.011,label(sign===1?'JEM  /  FWD':'JEM  /  AFT','#f1eee6','#273641',168,31))
    b.box([sign*1.084,.011,.082],[.319,1.064,.174],0xd4d4ce,'soft',.036)
    handle(b,sign*.904,-.011,.098,.861,p.gray,true)
    bag(b,r,[sign*.974,-.669,.164],.376,.519,.27,.156*sign)
  }
  b.box([0,(-rad+rad*.226)*.5,-.052],[rad*2,rad*1.226,.109],0xcecfc6)
  b.box([0,.624,.043],[.224,.329,.101],p.alum,'metal',.014)
  b.box([0,.647,.104],[.183,.072,.024],0x33383e,'metal')
  b.disc([0,.643,.13],.031,.046,p.black,'metal')
  b.decal([0,.536,.099],.187,.058,label('JEM   A/L','#2b4d6c','#e9eeec',166,50))
  // The experiment lock projects into the work bay. Its inner hatch
  // has a small inspection port, a pressure dial and an offset locking lever.
  b.at([0,-.387,.016],()=>{
    b.disc([0,0,.641],.684,1.281,0xe1e0d9,'paint',64)
    b.box([0,-.653,.591],[1.311,.413,1.179],0xe3e0da,'paint',.032)
    for(const z of [.104,.396,.946,1.179]){
      b.hoop([0,0,z],.68,.016,p.alum,'metal',64)
      b.hoop([0,0,z+.023],.68,.006,p.gray,'metal',64)
    }
    b.disc([0,0,1.251],.716,.103,0xc4c4bb,'metal',72)
    b.disc([0,0,1.308],.678,.029,p.white,'paint',72)
    b.hoop([0,0,1.31],.611,.032,p.silver,'metal',72)
    b.hoop([0,0,1.321],.585,.014,p.rubber,'rubber',72)
    b.disc([0,0,1.332],.574,.035,0xe4e4dc,'paint',72)
    for(let i=0;i<32;i++){
      const a=i*TAU/32,c=Math.cos(a),s=Math.sin(a)
      b.disc([c*.623,s*.623,1.344],.008,.011,p.gray,'metal',6)
      if(i%4===2)b.at([.645*c,.645*s,1.34],()=>{
        b.box([0,0,0],[.073,.126,.036],0xc3c5c5,'metal',.006)
        b.box([0,0,.019],[.027,.101,.008],i%8===2?0xe2bb51:0x958f7f)
      },[0,0,a])
    }
    b.disc([0,.326,1.352],.145,.029,p.alum,'metal',32)
    b.disc([0,.326,1.37],.111,.019,0x1f3051,'visor',32)
    b.disc([-.218,.42,1.366],.048,.031,p.bolt)
    b.disc([-.218,.42,1.381],.038,.004,p.white)
    b.rod([-.218,.42,1.387],[-.201,.441,1.387],.002,p.black)
    for(let i=0;i<12;i++)b.disc([.128*Math.cos(i*TAU/12),.326+.128*Math.sin(i*TAU/12),1.371],.006,.009,p.bolt,'metal',6)
    b.disc([0,0,1.362],.059,.027,p.alum)
    for(const k of [-1,1]){
      b.rod([k*.214,.135,1.346],[k*.312,.236,1.349],.016,0xd9dad7,'paint')
      b.rod([k*.238,-.138,1.346],[k*.351,-.223,1.349],.015,0xdbdcd7,'paint')
      b.disc([k*.144,-.256,1.351],.023,.006,p.alum)
    }
    b.decal([.314,-.179,1.355],.119,.035,label('CAUTION','#dfc34b','#342c23',86,24))
    b.rod([0,0,1.388],[-.392,.242,1.393],.015,p.silver)
    b.rod([-.26,.161,1.392],[-.412,.257,1.396],.022,0xb6b4a7)
    b.disc([0,0,1.399],.031,.034,p.gray)
    b.rod([0,0,1.38],[.218,.072,1.382],.009,p.bolt)
    for(const t of [-1,1]){
      b.box([.56,t*.223,1.356],[.127,.062,.078],p.alum,'metal',.007)
      b.rod([.592,t*.223-.05,1.39],[.592,t*.223+.05,1.39],.017,p.gray)
    }
    b.decal([-.337,-.075,1.352],.164,.212,listCard('lab'))
    b.decal([.238,.001,1.351],.206,.033,label('EXPERIMENT   LOCK','#efeee9','#373c3e',165,27))
    b.decal([0,-.341,1.355],.117,.04,label('JEM','#dbddda','#393d3e',70,22))
    b.cable([[.551,-.131,1.371],[.508,-.204,1.399],[.379,-.19,1.428],[.247,-.116,1.411],[.094,-.089,1.427],[.013,-.172,1.441],[-.152,-.226,1.391],[-.201,-.187,1.354]],.004,0x252729,'rubber',29)
    b.at([-.644,.316,1.274],()=>handle(b,0,0,0,.194,p.blue,true),[0,0,-.393])
    b.rod([-.245,.682,1.031],[.066,.704,1.181],.024,p.gray)
    b.box([.053,.717,1.184],[.142,.106,.111],p.black,'rubber',.012)
    b.disc([.043,.722,1.264],.032,.069,p.dark)
    b.cable([[.084,.71,1.133],[.106,.692,.901],[.187,.681,.468],[.095,.754,.141],[0,.813,.029]],.009,p.black)
  })
}
