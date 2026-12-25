import {Build,TAU,type XYZ,type Paint} from '../mesh'
import {cover,latch,metal as m,screw,studs} from './mechanical'
import {legend,stock,warning} from './markings'
import {line,patch,plumbing} from './lines'
import {port,dataSocket,toggle} from './ports'
import {scienceBay,junction,endplate} from './shell'

const pair=[-1,1]
const center=-.033,blue=0x1c3548,charcoal=0x202125,brass=0xb58b57
const red=0xb94624,dark=0x1e2123
const circumference=(r:number,z:number,n=56)=>Array.from({length:n},(_,k):XYZ=>[r*Math.cos(k*TAU/n),r*Math.sin(k*TAU/n),z])

function arc(b:Build,p:XYZ,r:number,a:number,d:number,h:number,tint:Paint){
  const count=Math.max(7,Math.ceil(Math.abs(d-a)*11))
  const points=Array.from({length:count+1},(_,i):XYZ=>{
    const t=a+(d-a)*i/count
    return [p[0]+r*Math.cos(t),p[1]+r*Math.sin(t),p[2]]
  })
  b.cable(points,h,tint,'metal',count,10)
}

// Door and lock on the port side of the experiment face, closed
// configuration from ISS042-E-017804. Hinge and lever translate as a unit.
function door(b:Build){
  const pivot:XYZ=[-.282,0,.252]
  for(const s of pair){
    b.box([-.283,s*.091,.186],[.065,.057,.097],m.iron,'metal',.009)
    b.rod([-.282,s*.123,.252],[-.282,s*.062,.252],.023,0x343638,'metal',14)
    b.rod([-.282,s*.117,.252],[-.282,s*.139,.252],.012,m.aluminum,'metal',10)
    b.disc([-.282,s*.092,.273],.008,.009,m.nickel,'metal',8)
  }
  b.part({name:'CIR chamber',pivot,axis:[0,1,0],angle:-1.849,
    shift:[0,0,0],seconds:1.67,labels:['Open chamber','Close chamber']},d=>{
    d.rod([-.282,-.059,.252],[-.282,.059,.252],.024,0x23272a,'metal',20)
    for(const s of pair)d.rod([-.282,s*.058,.252],[-.282,s*.0618,.252],.008,m.nickel,'metal',12)
    d.disc([0,0,.229],.231,.031,charcoal,'metal',64)
    d.disc([0,0,.214],.213,.008,m.tungsten,'metal',56)
    d.disc([0,0,.209],.195,.006,0x17171a,'rubber',56)
    d.hoop([0,0,.213],.203,.005,0x171411,'rubber',56)
    // Low convex boss of the pressure shell with an independent handle.
    const shell=[[.197,.241],[.192,.243],[.179,.256],[.16,.273],[.131,.289],[.099,.3],[.064,.307],[.004,.31]]
    d.loft(shell.map(([r,z])=>circumference(r,z)),0x252528,'metal')
    d.disc([0,0,.31],.008,.001,m.seal,'rubber',12)
    d.hoop([0,0,.236],.224,.007,m.gun,'metal',52)
    for(let j=0;j<8;j++)d.at([0,0,.244],()=>{
      d.box([.212,0,.004],[.021,.07,.018],m.black,'metal',.004)
      if(j%2===0)screw(d,.217,.025,.013,.0034,true)
    },[0,0,.392699+j*TAU/8])
    d.box([-.265,0,.282],[.061,.118,.082],0x18191c,'metal',.01)
    cover(d,[-.12,0,.332],.313,.124,.036,charcoal,'metal',.021)
    d.disc([.017,0,.313],.064,.039,charcoal,'metal',28)
    d.disc([.017,0,.334],.039,.009,m.gun,'metal',24)
    d.box([.02,0,.34],[.077,.067,.007],0xc39960,'metal',.004)
    for(let j=0;j<8;j++){
      const a=j*TAU/8+Math.PI/8
      screw(d,.017+.052*Math.cos(a),.053*Math.sin(a),.335,.0041)
    }
    for(const s of pair)for(const i of pair)
      d.box([.02+s*.033,.03*i,.344],[.009,.009,.002],0xdedcd0,'soft')
    warning(d,[-.137,-.013,.33246],.076,'lift')
    stock(d,[-.252,.006,.324],.029,18)
    arc(d,[0,0,.286],.179,-.388,.388,.0127,blue)
    for(const s of pair){
      const x=.179*Math.cos(.388),y=s*.179*Math.sin(.388)
      d.disc([x,y,.27],.015,.049,blue,'metal',12)
      screw(d,x,y,.296,.0036)
    }
    legend(d,[.182,0,.299],.039,.01,'OPEN')
  })
}

// The 400 mm opening stays clear down to the insert, with a dark
// pressure seal and copper-coloured concentric seats in front of it.
function collar(b:Build){
  const steps:[number,number,Paint][]=[
    [.279,.04,m.tungsten],[.279,.167,m.aluminum],[.275,.188,m.nickel],[.263,.198,m.silver],
    [.25,.198,m.tungsten],[.25,.202,0x907c6f],[.243,.204,m.iron],[.237,.204,m.tungsten],
    [.227,.206,m.silver],[.218,.206,0x8c5b42],[.214,.206,m.silver],[.21,.206,0x6c4635],
    [.205,.206,m.aluminum],[.20,.204,0x4c4c48],[.20,.033,m.iron],
  ]
  for(let j=1;j<steps.length;j++){
    const [r0,z0,c]=steps[j-1],[r1,z1]=steps[j]
    b.strip(circumference(r0,z0,64),circumference(r1,z1,64),c,'metal')
  }
  b.disc([0,0,.026],.237,.019,m.black,'metal',56)
  b.hoop([0,0,.2],.235,.0053,m.black,'rubber',56)
  for(let i=0;i<32;i++){
    const a=TAU*i/32+.037
    const x=Math.cos(a),y=Math.sin(a)
    if(i%4===2){
      b.at([.262*x,.262*y,.201],()=>{
        b.box([0,0,0],[.034,.085,.014],m.aluminum,'metal',.004)
        for(const s of pair)screw(b,-.004,s*.029,.007,.0046,true)
      },[0,0,a])
    }else{
      b.disc([.252*x,.252*y,.199],.007,.005,m.iron,'metal',9)
      b.detail(()=>screw(b,.252*x,.252*y,.202,.0049))
    }
  }
  const bar=.282
  arc(b,[0,0,.204],bar,-2.573,2.602,.0126,blue)
  for(let k=-3;k<=3;k++)b.at([0,0,0],()=>{
    b.box([bar-.004,0,.195],[.043,.017,.042],blue,'metal',.005)
    screw(b,bar,0,.217,.0049)
    b.detail(()=>b.disc([bar-.008,0,.201],.011,.027,0x2d4153,'metal',12))
  },[0,0,k*Math.PI/4])
  for(const s of pair){
    b.disc([-.24,s*.148,.205],.016,.028,m.iron,'metal',9)
    b.disc([-.24,s*.148,.22],.009,.006,m.silver,'metal',8)
  }
  door(b)
}

function insert(b:Build){
  // Cold, unpowered ACME insert in the open service view. Sensor
  // positions and removable patch lines follow ISS056-E-130654.
  b.disc([0,0,.056],.187,.052,0x292d2e,'metal',44)
  b.disc([0,0,.082],.171,.007,0x474848,'metal',44)
  cover(b,[-.07,0,.094],.131,.19,.029,0xa09b94,'metal')
  for(let j=0;j<10;j++){
    const a=j*TAU/10+.132
    b.at([.17*Math.cos(a),.17*Math.sin(a),.086],()=>{
      b.box([0,0,0],[.038,.024,.041],m.iron,'metal')
      screw(b,.002,0,.02,.00457)
    },[0,0,a])
  }
  for(const j of [-1,0,1]){
    const y=j*.055
    cover(b,[-.061,y,.13],.106,.054,.034,0x9d7343,'metal')
    cover(b,[-.061,y,.135],.103,.05,.008,0xd7aa6b,'metal',.005)
    studs(b,[-.061,y,.135],.093,.041,false,.00265)
    stock(b,[-.058,y-.001,.13547],.05,j+9)
    legend(b,[-.058,y+.014,.13546],.084,.007,['FUEL CONTROLLER  3','STATIC MIXER  2','BYPASS CONTROL  4'][j+1])
    b.rod([-.011,y,.116],[.056,y,.116],.0118,m.aluminum,'metal',10)
    b.rod([.02,y,.116],[.048,y,.116],.013,m.black,'rubber',9)
    b.rod([.002,y,.116],[.011,y,.116],.0145,j?0x344e68:brass,'metal',6)
    b.detail(()=>{
      b.rod([-.131,y,.114],[-.112,y,.114],.0075,m.aluminum)
      b.disc([-.132,y,.125],.0105,.023,m.nickel,'metal',8)
      for(const x of [.014,.019])b.rod([x,y,.116],[x+.003,y,.116],.0124,m.nickel,'metal',10)
    })
  }
  for(const s of pair){
    b.at([s*.1,s*.104,.115],()=>{
      b.rod([-.061,0,0],[.061,0,0],.011,0xd8b779,'metal',12)
      for(const j of pair)b.rod([j*.049,0,0],[j*.061,0,0],.013,0x93764e,'metal',8)
      b.disc([0,-.018,-.015],.014,.026,m.tungsten,'metal',8)
    },[0,0,-.72])
  }
  const hot=(p:XYZ[],id:number)=>{
    line(b,p,.0068,{color:red,tags:[[.363,'AC  '+id]],ties:[.166,.656],tie:0xe8e3d8})
    for(const pos of [p[0],p[p.length-1]])port(b,[pos[0],pos[1],pos[2]-.029],.0119,'plug')
  }
  hot([[-.131,.004,.137],[-.129,.051,.166],[-.064,.124,.176],[.015,.152,.151],[.039,.154,.116]],2)
  hot([[-.132,-.051,.136],[-.132,.007,.176],[-.061,.123,.154],[.024,.082,.154],[.123,-.012,.146]],6)
  hot([[.006,-.151,.114],[-.022,-.124,.157],[-.137,-.078,.158],[-.125,-.102,.134]],7)
  for(const s of pair)patch(b,[.082+s*.017,.082,.097],[.089+s*.028,-.111+s*.018,.086],
    [[.079+s*.019,.057,.164],[.089+s*.033,.012,.166],[.094+s*.037,-.058,.163],[.09+s*.027,-.079,.148]],.0064,
    {jacket:'braid',tags:[[.54+s*.148,'serial']],color:0x424347,index:8+s},true)
}

function bottle(b:Build,p:XYZ,w:number,r:number,label:string){
  b.at(p,()=>{
    const half=.5*w-.84*r
    b.rod([-half,0,0],[half,0,0],r,0xa5a5a1,'metal',28)
    for(const s of pair){
      endplate(b,[half*s,0,0],r,0xa8a59e,-s*Math.PI/2,3.31)
      const end=w/2
      b.rod([s*(end-.017),0,0],[s*(end+.041),0,0],.0098,m.nickel,'metal',10)
      b.rod([s*(end+.007),0,0],[s*(end+.024),0,0],.014,m.aluminum,'metal',6)
      b.rod([s*half,0,0],[s*(half-.003),0,0],r*1.008,m.nickel,'metal',24)
    }
    const x=-.214*w
    stock(b,[x,0,r+.00036],.074,21)
    legend(b,[x,.017,r+.0003],.086,.011,label)
    b.at([x,.026,r*.906],()=>warning(b,[0,0,.0002],.049,'power'),[-.564,0,0])
    for(const u of (w>.32?[-.291,-.122,.337]:[-.245,.284])){
      const dx=w*u
      b.rod([dx-.005,0,0],[dx+.005,0,0],r+.003,m.seal,'rubber',22)
      for(const s of pair){
        b.box([dx,s*(r+.008),-.028],[.011,.02,.078],m.black,'metal')
        b.detail(()=>screw(b,dx,s*(r+.007),.012,.0036))
      }
      b.detail(()=>{
        b.box([dx,0,r+.003],[.013,.025,.007],m.iron,'metal')
        screw(b,dx,0,r+.006,.0029)
        for(const s of pair)b.cable([[dx,s*.006,r+.005],[dx+.016,s*.021,r+.012],
          [dx+.026,s*.021,r+.008],[dx+.017,s*.005,r+.009],[dx,s*.004,r+.004]],.0016,m.aluminum,'metal',9,5)
      })
    }
  })
}

function manifold(b:Build){
  cover(b,[0,.516,.047],.81,.511,.046,0x837a6d,'metal')
  b.box([0,.754,.098],[.834,.061,.131],0x978878,'metal')
  b.box([0,.796,.143],[.813,.045,.181],0xbcb5aa,'soft',.017)
  for(const j of pair){
    b.box([.33*j,.743,.067],[.126,.086,.137],m.shell,'soft',.029)
    b.rod([.369*j,.391,.073],[.369*j,.699,.073],.009,m.nickel)
  }
  bottle(b,[.019,.541,.142],.616,.054,'CIR MANIFOLD  2')
  bottle(b,[.206,.678,.127],.209,.05,'CIR MANIFOLD  4')
  for(let j=0;j<3;j++){
    const x=-.298+j*.104
    b.box([x,.42,.075],[.069,.085,.061],0x242327,'metal',.003)
    b.box([x,.66,.071],[.063,.129,.049],m.black,'metal')
    b.rod([x,.365,.143],[x,.469,.143],.008,m.seal,'rubber',7)
    b.rod([x,.604,.143],[x,.72,.143],.0077,m.seal,'rubber',7)
    for(const s of pair){
      const y=.545+s*.121
      b.disc([x,y,.123],.015,.057,m.iron,'metal',10)
      b.detail(()=>{
        screw(b,x,y,.153,.0054)
        b.box([x-.018,y,.076],[.012,.132,.038],m.nickel,'metal')
      })
    }
  }
  for(const y of [.381,.443,.618,.692]){
    b.rod([-.352,y,.139],[.009,y,.139],.006,m.aluminum,'metal',9)
    for(const x of [-.323,-.257,-.137,-.042]){
      b.rod([x,y,.141],[x+.018,y,.141],.0092,m.iron,'metal',6)
      b.rod([x,y,.101],[x,y,.143],.0068,m.tungsten,'metal',7)
    }
  }
  for(let i=0;i<4;i++){
    const x=.087+i*.063
    cover(b,[x,.423,.099],.058,.107,.064,0x98958f,'metal')
    b.rod([x,.457,.135],[x,.372,.135],.014,m.aluminum,'metal',14)
    b.rod([x,.426,.135],[x,.394,.135],.021,0x99938b,'metal',12)
    b.rod([x,.39,.135],[x,.385,.135],.0178,m.gun,'rubber',9)
    plumbing(b,[[x,.378,.135],[x,.362,.135],[x+.017,.362,.135],[x+.017,.41,.135],[x+.018,.417,.072]],.0031)
    if(i===1)stock(b,[x,.459,.09937],.052,8)
    b.detail(()=>{
      for(const s of pair)screw(b,x+s*.019,.469,.099)
      for(let j=-3;j<=3;j++)b.box([x+.0061*j,.453,.101],[.003,.026,.002],m.aluminum,'metal')
    })
  }
  // Horizontal flow cartridge directly over the lock ring.
  const y=.317,z=.163
  b.rod([-.276,y,z],[.297,y,z],.012,m.aluminum)
  b.rod([-.204,y,z],[.211,y,z],.04,m.aluminum,'metal',26)
  for(const s of pair){
    b.rod([s*.162,y,z],[s*.191,y,z],.041,0x92918e,'metal',24)
    b.rod([s*.189,y,z],[s*.195,y,z],.043,m.gun,'metal',22)
    b.box([s*.21,y,.119],[.012,.099,.109],m.iron,'metal')
    for(const i of pair)screw(b,s*.21,y+i*.034,.173,.004)
  }
  legend(b,[0,y-.008,z+.0405],.062,.02,'FLOW')
  legend(b,[0,y+.011,z+.0405],.064,.017,'←')
  stock(b,[-.107,y,z+.04057],.082,9)
  for(const s of pair){
    const x=s*.346
    port(b,[x,.576,.042],.0181,'return',s)
    plumbing(b,[[x,.411,.042],[x,.421,.133],[x,.451,.133],[s*.39,.451,.133],
      [s*.39,.542,.132],[s*.34,.542,.132],[s*.34,.542,.143]],.0081)
    plumbing(b,[[s*.239,.317,.163],[s*.301,.317,.163],[s*.324,.291,.163],[s*.334,.235,.143],[x,.235,.049]],.0083)
  }
}

function sides(b:Build){
  for(const s of pair){
    const x=.367*s
    cover(b,[x,-.121,.068],.145,.754,.044,s<0?m.tungsten:0x716c61,'metal')
    for(let j=0;j<7;j++){
      const y=.466-.131*j
      b.rod([x+.022*s,y,.056],[x-.012*s,y,.094],.016,m.nickel,'metal',10)
      b.disc([x,y,.103],.017,.035,m.aluminum,'metal',8)
      b.disc([x,y,.124],.011,.008,j%2?m.tungsten:m.gun,'metal',9)
      if(j%2===0){
        const r=Math.abs(y-center)
        if(r<.25)b.disc([x-.097*s,y-.035,.098],.0181,.053,m.tungsten,'metal',9)
        else b.disc([x-.103*s,y-.035,.074],.014,.087,m.tungsten,'metal',9)
        plumbing(b,[[x,y,.129],[x,y,.148],[x-.024*s,y-.021,.153],
          [x-.044*s,y-.035,.127],[x-.11*s,y-.035,.099]],.0061)
      }
      if(s<0||j===0)b.detail(()=>{
        cover(b,[x+.035*s,y-.018,.111],.032,.112,.025,alloy,'metal')
        for(const i of pair)screw(b,x+.035*s,y+i*.03-.018,.111,.0034)
      })
    }
  }
  cover(b,[.37,-.315,.136],.154,.369,.076,0x756c5e,'metal',.023)
  studs(b,[.37,-.315,.136],.126,.335,false,.0056)
  warning(b,[.376,-.205,.13643],.085,'hot')
  stock(b,[.377,-.165,.13641],.061,7)
  for(const s of pair){
    const x=.363+s*.035
    cover(b,[x,.237,.15],.069,.084,.079,m.aluminum,'metal')
    toggle(b,[x,.238,.15],.0068,s>0)
    legend(b,[x,.269,.15044],.056,.013,s<0?'OXYGEN':'AIR','foil')
  }
  for(let j=0;j<4;j++){
    const t=j*.016
    b.rod([-.393+t,-.391,.129],[-.393+t,-.207,.129],.0042,m.silver)
    b.rod([-.39+t,-.27,.129],[-.39+t,-.245,.129],.007,m.nickel,'metal',6)
  }
  b.box([-.369,-.316,.131],[.088,.026,.021],m.nickel,'metal')
  b.box([-.369,-.393,.131],[.09,.023,.028],m.iron,'metal')
  const green=0x335042
  const pipe=(x:number,offset:number,z:number)=>{
    patch(b,[.346,.461-offset,.08],[x,-.426,.119],[
      [.35,.415-offset,.2],[.326,.304,.22],[.325,.146,z],[.35,.02,z+.012],
      [.33,-.136,z],[.286,-.288,.203],[.233,-.392,.207],[x,-.411,.198]],
    .0124,{jacket:'loom',color:green,leads:[0x23272a,0x415242,green,0x1a2821,green],
      tie:m.tape,ties:[.125,.22,.323,.488,.753,.815],tags:[[.404,'serial'],[.618,'CHAM  2']],index:7},true)
  }
  pipe(.199,0,.179)
  b.detail(()=>{
    for(let i=0;i<3;i++){
      const x=.383-.009*i
      line(b,[[x,.452,.13],[x+.021,.299,.172],[x,.132,.156],[x-.033,.042,.141],
        [x-.031,-.072,.154],[x-.027,-.11,.059]],.0026,{color:i===1?0x3f5e63:m.gun})
    }
  })
}
const alloy=0xa19683

function lower(b:Build){
  const darkRun=[0x252629,0x1c1b1e,0x2b2c2e,m.black,0x39393c]
  const grayRun=[0x908e89,0x898a8a,m.deck,m.shell,0xadada3]
  const weave={jacket:'loom' as const,color:dark,leads:darkRun}
  junction(b,[0,1,2,3,4,5,7,8,9,11,12,13],.089)
  // Drive bay and quick release pulls for image processing hardware.
  cover(b,[.114,-.682,.117],.164,.164,.047,0x252627,'metal')
  for(const s of pair){
    const y=-.68+s*.034
    cover(b,[.116,y,.124],.15,.059,.027,m.aluminum,'metal')
    dataSocket(b,[.142,y,.124],.059)
    b.box([.054,y,.125],[.013,.046,.004],0xd89028)
    legend(b,[.083,y-.012,.12444],.033,.011,'SSD','foil')
    latch(b,.083,y+.011,.124,Math.PI,.0084)
  }
  cover(b,[0,-.473,.08],.659,.214,.079,0x505151,'metal')
  for(let i=0;i<7;i++)port(b,[(i-3)*.079,-.465,.079],.0181,i%3===1?'blank':'signal')
  for(let j=0;j<3;j++){
    const p=.019*j,y=-.37-.028*j
    const start:XYZ=[-.237-p,y,.116],end:XYZ=[.224+p,y,.117]
    patch(b,start,end,[
      [-.227-p,y-.031,.218],[-.201-p,y-.048,.224],[-.084,y-.084,.244],
      [.019,y-.069,.228],[.135,y-.077,.237],[.186+p,y-.061,.222],[.236+p,y-.032,.203]],
    j===1?.014:.0115,{...weave,leads:j===2?grayRun:darkRun,color:j===2?m.deck:dark,
      tie:j===2?m.tungsten:0x612318,ties:[.12,.299,.387,.633,.87],
      tags:[[.216+j*.044,'serial'],[.718+j*.025,'CIR  0'+(9-j)]],index:7+j})
  }
  for(let i=0;i<6;i++){
    const x=-.379+i*.064,dx=i<3?1:-1
    const end:XYZ=[-.309+.096*i,-.566,.082]
    patch(b,[x,-.653,.089],end,[
      [x,-.677,.171],[x+.043*dx,-.715,.187],[x+.108*dx,-.731,.192+.011*i],
      [end[0]+.019*dx,-.652,.209+.009*i],[end[0],-.579,.174]],
    .0076,{...weave,leads:i<2?darkRun:grayRun,color:i<2?dark:m.deck,
      tie:m.seal,ties:[.371,.632],tags:[[.184,'serial']],index:i+2})
  }
  for(let i=0;i<2;i++){
    patch(b,[.382,-.655-.07*i,.089],[-.315+.064*i,-.722,.089],[
      [.373,-.624-.079*i,.184],[.319,-.718,.203],[.144,-.759,.211],[.065,-.741,.214],
      [-.04,-.719+.016*i,.236],[-.21,-.75+.016*i,.212],[-.29+.064*i,-.741,.178]],
    .0076,{...weave,leads:i?[m.black,m.seal,0xd38436,0x234475,0xcdc3a6]:darkRun,ties:[.221,.491,.736],
      tie:m.tape,tags:[[.37,'serial']],index:11+i})
  }
  patch(b,[-.059,-.722,.089],[.198,-.513,.069],[
    [-.044,-.712,.22],[.038,-.641,.236],[.063,-.495,.257],[.118,-.482,.226],[.181,-.498,.19]],
  .012,{...weave,tie:m.tape,ties:[.226,.407,.732],tags:[[.517,'J14    P1']]})
  patch(b,[-.187,-.722,.089],[.345,-.564,.094],[
    [-.139,-.706,.198],[.101,-.683,.186],[.185,-.574,.186],[.297,-.574,.173]],
  .0099,{...weave,tie:m.tape,ties:[.401,.717],tags:[[.841,'serial']]})
}

export function combustion(b:Build,w:number,h:number){
  scienceBay(b,'Combustion Integrated Rack',w,h,()=>{
    manifold(b)
    sides(b)
    b.at([0,center,0],()=>{
      insert(b)
      collar(b)
    })
    lower(b)
  })
}
