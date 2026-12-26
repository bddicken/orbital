import {Build,type XYZ} from '../mesh'
import {listCard} from '../atlas'
import {cover,grab,latch,led,metal as m,screw,studs,vent} from './mechanical'
import {inscription,legend,stock} from './markings'
import {port,selector,toggle} from './ports'
import {controller} from './hand-controls'
import {elbowArm,mountedLaptop} from './notebook'
import {line} from './lines'
import {pad} from './restraints'
import {headset} from './headset'

const sides=[-1,1],shell=0xd6d5cc,metal=0xaaa9a3,blue=0x206595,ink=0x222328
const cap=0x333439,black=0x15161a

// The two Kibo panels share their voice terminal and warning lamps.
// Sixteen individual keys and a cluster of recessed function keys sit
// below the perforated speaker. The microphone has its own plug.
function audio(b:Build,at:XYZ){
  b.fitting('Voice terminal',at,.218,.317,()=>{
    cover(b,[0,0,.015],.234,.322,.025,m.tungsten,'metal',.014)
    cover(b,[0,0,.021],.219,.306,.012,metal,'metal',.012)
    cover(b,[0,0,.029],.198,.29,.012,ink,'polymer',.01)
    studs(b,[0,0,.021],.21,.294,false,.0038)
    cover(b,[-.031,.081,.034],.12,.109,.011,metal,'paint')
    b.detail(()=>{
      for(let i=-8;i<=8;i++)for(let j=-6;j<=6;j++){
        if(i*i+j*j>69)continue
        b.disc([-.031+i*.006,.081+j*.006,.03413],.00144,.00073,m.iron,'rubber',6)
      }
    })
    for(const sign of sides){
      selector(b,[.049,.084+.032*sign,.029],.017,sign*.82,m.shell)
      legend(b,[.077,.084+.032*sign,.0296],.029,.01,sign===1?'SPKR':'MIC','black')
    }
    port(b,[.077,.144,.018],.015,'signal')
    for(const i of [-1,0,1]){
      led(b,-.065+.022*i,.011,.029,i!==-1,i?0x84cb6b:0xf1c648,.0047)
    }
    const captions=[
      ['A','B','C','D','P1','P2'],['1','2','3','4','5','6'],['7','8','9','0','*','#'],
      ['INT','ALL','PRI','T1','T2','T3'],['NET','VOL','PTT','CALL','SIL','RST'],
    ]
    for(const [j,names] of captions.entries())for(const [i,label] of names.entries()){
      const x=(i-2.5)*.029,y=-.011-.028*j
      b.box([x,y,.031],[.026,.025,.005],black,'rubber')
      cover(b,[x,y,.037],.022,.021,.006,i<4?0x63646a:metal,'polymer',.003)
      legend(b,[x,y,.0377],.016,.011,label,i<4?'dark':'foil')
    }
    inscription(b,[0,-.173,.0007],.164,.016,['*AUDIO TERMINAL'],shell)
  })
}

function television(b:Build,p:XYZ,mon:number,tilt=0){
  const w=.278,h=.204
  b.fitting('TV monitor',p,.346,.255,()=>{
    b.at([0,0,0],()=>{
      cover(b,[0,0,0],w+.053,h+.053,.054,m.tungsten,'metal')
      cover(b,[0,0,.004],w+.043,h+.042,.021,metal,'metal')
      cover(b,[0,.006,.008],w+.01,h+.009,.008,black,'rubber',.007)
      b.display([0,.006,.009],w,h,2,mon)
      for(const i of sides){
        const x=.156*i
        latch(b,x,.031,.004,i*1.57,.008)
        for(const j of sides)screw(b,x,.109*j,.004,.0037)
      }
      for(let j=0;j<8;j++){
        const x=.031*j-.115
        b.disc([x,-.109,.008],.00636,.0086,ink,'rubber',12)
        b.detail(()=>b.disc([x,-.109,.0128],.0031,.0016,metal,'metal',12))
      }
      led(b,.128,-.109,.004,true,0x74d647)
      b.detail(()=>stock(b,[.002,.116,.00484],.037,17+mon))
    },[tilt,0,0])
  })
}

function controls(b:Build,x:number,y:number,w:number,h:number,rows:number,captions:string[],start:number,record=false){
  b.at([x,y,0],()=>{
    cover(b,[0,0,.003],w,h,.014,metal,'paint',.009)
    cover(b,[0,0,.006],w-.009,h-.009,.006,shell,'paint')
    const pad=.009,dx=(w-.028)/captions.length,dy=(h-.02)/rows
    studs(b,[0,0,.006],w-.022,h-.022,true,.0029)
    for(const [i,label] of captions.entries())for(let j=0;j<rows;j++){
      const x=dx*(i-(captions.length-1)*.5),y=dy*((rows-1)*.5-j)
      const id=start+i+7*j,on=(id+1)%3!==0
      inscription(b,[x,y+.295*dy,.0066],.92*dx,Math.min(.012,dy*.182),[label],shell)
      if(id%4===0){
        b.box([x,y-.106*dy,.01],[.034,.028,.009],ink,'rubber')
        if(record)b.mark(label,[x,y-.106*dy,.023])
        const live=id%12===4
        cover(b,[x,y-.106*dy,.018],.024,.021,.01,live?0x6acd6c:0x9d9784,live?'lamp':'polymer',.002)
      }else{
        toggle(b,[x,y-.112*dy,.006],.0052,on,false)
        for(const sign of sides){
          const u=x+sign*.29*dx
          b.box([u,y-.113*dy,.013],[.0026,dy*.471,.014],m.nickel,'metal')
          b.detail(()=>b.rod([u,y-.318*dy,.02],[u,y+dy*.081,.02],.0018,m.aluminum,'metal',8))
        }
      }
      b.detail(()=>led(b,x+.26*dx,y-.366*dy,.006,on&&id%4===1,0x73d179,pad*.24))
    }
  })
}

function indicators(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.005],.392,.128,.014,metal,'metal')
    cover(b,[0,0,.007],.385,.121,.005,shell,'paint')
    for(const [i,key] of ['FIRE','DEPRESS','CAUTION','ACK','TEST'].entries()){
      const x=(i-2)*.066
      cover(b,[x,.007,.014],.051,.041,.009,m.tungsten,'metal',.004)
      cover(b,[x,.007,.019],.044,.035,.007,i<2?0x8d615b:i===2?0xbca66d:0x9ba19c,'polymer',.003)
      inscription(b,[x,-.027,.00769],.062,.012,[key],shell)
    }
    studs(b,[0,0,.007],.358,.098)
    inscription(b,[0,.044,.0077],.186,.013,['*CAUTION & WARNING'],shell)
  })
}

function coverSheet(b:Build,p:XYZ,w:number,h:number){
  cover(b,p,w,h,.027,m.nickel,'metal',.011)
  cover(b,[p[0],p[1],p[2]+.006],w-.006,h-.006,.011,shell,'paint',.009)
  studs(b,[p[0],p[1],p[2]+.006],w-.023,h-.025,false)
}

function cabinet(b:Build,w:number,h:number,robot:boolean){
  cover(b,[0,0,.075],w-.004,h-.008,.032,0x949490,'metal')
  for(const sign of sides){
    const x=sign*w*.25
    coverSheet(b,[x,.571,.097],w*.495,.619)
    coverSheet(b,[x,.025,.097],w*.495,.468)
    coverSheet(b,[x,-.461,.097],w*.495,.494)
    coverSheet(b,[x,-.799,.097],w*.495,.176)
    if(!robot)stock(b,[x,-.867,.10362],.058,sign+14)
    if(robot){
      cover(b,[x,-.456,.109],.431,.439,.012,0x989998,'metal')
      for(let i=0;i<4;i++){
        const y=-.293-i*.108
        cover(b,[x,y,.12],.428,.104,.017,i===1?0xbcbfbd:0xb6b6b5,'metal')
        for(const t of sides)latch(b,x+t*.185,y,.12,.728*t,.011)
        stock(b,[x-.057,y+.014,.12078],.091,i+9)
        grab(b,[x+.089,y,.12],.081,.033,.0051,m.silver)
        b.detail(()=>studs(b,[x,y,.12],.409,.084))
      }
    }else{
      cover(b,[x,-.454,.116],.408,.444,.018,m.shell,'paint')
      studs(b,[x,-.454,.116],.378,.42)
      grab(b,[x,-.641,.117],.189,.039,.007,metal)
      for(const s of sides)latch(b,x+.15*s,-.299,.117,1.57*s,.012)
    }
    vent(b,[x,-.803,.105],.344,.094,true)
  }
}

function sideBox(b:Build,p:XYZ){
  b.at(p,()=>{
    cover(b,[0,0,.193],.172,.242,.194,m.shell,'paint',.014)
    studs(b,[0,0,.193],.149,.213,false)
    inscription(b,[0,.085,.19378],.104,.024,['*POWER','CONNECTOR'],m.shell)
    for(let i=-1;i<=1;i++)for(const s of sides){
      const x=i*.047
      toggle(b,[x,.041*s,.194],.0071,i!==s)
      inscription(b,[x,.041*s-.024,.19372],.035,.0087,['J'+(i+3+(s+1)*2)],m.shell)
    }
    for(const i of sides)for(const j of sides)
      screw(b,.075*i,.101*j,.194)
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.041
      b.rod([x,-.116,.115],[x,-.156,.115],.0168,m.nickel,'metal',16)
      b.rod([x,-.125,.115],[x,-.144,.115],.0181,m.aluminum,'metal',8)
      const y=-.397-j*.017
      line(b,[[x,-.148,.115],[x,-.248,.115],[x-.055,-.321,.123],
        [x-.083,y,.116],[x-.075,-.601,.084],[x-.006,-.653,.015]],.0078,{
        color:j===0||j===3?m.seal:m.tape,jacket:j===3?'tracer':'fabric',ties:[.39,.851],tags:[[.172,'J '+(1+j)]]})
    }
    legend(b,[0,-.09,.1938],.093,.018,'HREL-02')
  })
}

function kneeBoard(b:Build,x:number,y:number,z:number){
  b.at([x,y,z],()=>{
    b.box([0,0,0],[.173,.233,.006],m.tape,'soft')
    b.decal([0,0,.00376],.166,.227,listCard('video'))
    pad(b,[0,.108,.004],.061,.013,m.tape)
    pad(b,[-.071,-.074,.004],.018,.029,m.tape)
  },[-.071,-.023,-.102])
}

export function jemRobot(b:Build,w:number,h:number){
  b.fitting('JEMRMS',[0,0,0],w,h,()=>{
    cabinet(b,w,h,true)
    b.at([0,0,.103],()=>{
      indicators(b,[.01,.643,0])
      audio(b,[.335,.673,0])
      controls(b,-.119,.486,.293,.163,2,['MDP','ARM','HOLD','CAM','LIGHT'],1)
      controls(b,-.226,.278,.171,.203,2,['PWR','CTRL','STOP'],2)
      controls(b,.312,.367,.249,.195,2,['MA','SFA','REL','TEST'],3)
      sideBox(b,[-.363,.619,0])
      for(const i of sides)pad(b,[i*.083,.781,.003],.092,.03)
      inscription(b,[0,.836,.00079],.263,.029,['*JEMRMS CONSOLE'],shell)
      for(const i of sides){
        cover(b,[i*.287,.058,.008],.294,.368,.023,0xbcbeb9,'paint')
        studs(b,[i*.287,.058,.008],.264,.34)
      }
      kneeBoard(b,.349,-.524,.096)
    })
    television(b,[.016,.25,.158],2)
    television(b,[.28,-.008,.222],0,-.391)
    b.at([-.296,.017,.294],()=>controller(b,-1),[0,.087,0])
    cover(b,[-.296,.017,.217],.174,.144,.122,m.shell,'paint')
    cover(b,[0,-.198,.35],.396,.077,.238,m.tungsten,'metal')
    cover(b,[0,-.203,.613],.403,.042,.281,m.shell,'metal')
    const cords=mountedLaptop(b,[-.022,-.024,.394],[.118,-.035,0],3,'JEMRMS',.984,-1.438,-1)
    elbowArm(b,[0,-.29,.119],[.077,-.238,.265],[-.017,-.09,.317])
    for(const [i,c] of cords.entries()){
      const y=-.27-i*.061
      port(b,[-.303,y,.12],.013,'plug')
      line(b,[c,[c[0]-.046,c[1],c[2]],[-.33,-.175,.383],
        [-.33,y-.01,.218],[-.303,y,.157]],.0044,{color:i?blue:m.black,tags:[[.45,'HREL '+(i+1)]]})
    }
    // The right controller is on the raised shelf, rotated up towards
    // the hand. Its companion on the left points straight into the aisle.
    b.box([.254,-.229,.449],[.152,.05,.36],m.shell,'metal',.012)
    b.box([.32,-.21,.258],[.069,.086,.26],metal,'metal',.009)
    b.at([.274,-.14,.552],()=>controller(b,1),[-1.324,0,0])
    line(b,[[.325,-.219,.571],[.368,-.239,.583],[.423,-.316,.472],[.444,-.37,.233],
      [.405,-.18,.167],[.348,-.123,.163]],.0068,{color:ink,ties:[.18,.617]})
  })
}

export function jemWorkstation(b:Build,w:number,h:number){
  b.fitting('JPM workstation',[0,0,0],w,h,()=>{
    b.station('mina')
    cabinet(b,w,h,false)
    b.at([0,0,.103],()=>{
      audio(b,[-.235,.594,0])
      indicators(b,[-.234,-.108,0])
      controls(b,.222,-.124,.351,.141,2,['CAM','TV','INT','PWR','DATA','HOLD'],1,true)
      cover(b,[.231,.579,.002],.391,.427,.009,m.tungsten,'metal')
      cover(b,[.231,.579,.01],.386,.422,.011,shell,'paint')
      latch(b,.23,.401,.01,-1.57,.012)
      for(const sign of sides){
        pad(b,[.233+.117*sign,.742,.01],.069,.033)
        screw(b,.231+.176*sign,.383,.011)
        b.rod([.421,.57+sign*.139,.016],[.421,.634+sign*.139,.016],.006,metal,'metal',12)
        b.rod([.41,.6+sign*.139,.008],[.439,.6+sign*.139,.008],.009,metal,'metal',7)
      }
      inscription(b,[.223,.838,.0008],.233,.025,['*WS RACK'],shell)
      inscription(b,[.23,.325,.00083],.144,.013,['VIDEO MONITOR  1'],shell)
      pad(b,[-.099,.194,.002],.061,.052)
      b.rod([-.281,.169,0],[-.281,.169,.096],.009,metal,'metal')
      b.rod([-.281,.169,.095],[-.281,.194,.095],.008,m.tungsten)
      headset(b,[-.274,.033,.077],[.069,.185,.036],0x333435,false)
      line(b,[[-.191,.018,.066],[-.143,.013,.137],[-.067,.099,.176],
        [-.092,.244,.095],[-.069,.452,.053],[-.123,.648,.057],[-.156,.738,.053]],.0045,
        {color:ink,tags:[[.172,'JPM A/V']],ties:[.461,.824]})
      b.mark('rail',[-.265,-.286,.097])
      b.rod([-.456,-.286,.097],[.456,-.286,.097],.014,blue,'metal',14)
      for(const t of sides){
        b.box([.421*t,-.286,.049],[.031,.048,.097],metal,'metal',.004)
        b.disc([.421*t,-.286,.103],.018,.024,metal,'metal',8)
        b.disc([.421*t,-.286,.117],.005,.006,m.seal,'metal',6)
        for(let i=0;i<3;i++){
          const x=(.049+.049*i)*t
          b.rod([x,-.295,.086],[x,-.271,.088],.012,0xd2ab47,'polymer',12)
          b.rod([x,-.31,.081],[x,-.299,.108],.007,0x85522e,'rubber')
        }
      }
      kneeBoard(b,.067,-.437,.058)
      for(const t of sides)grab(b,[.431*t,.537,.001],.38,.05,.009,metal,true)
    })
    b.mark('video',[.228,.144,.166])
    television(b,[.228,.138,.157],1)
    // A service cable is coiled against the bottom hatch. The tie
    // passes around the bundle and back into the seat track.
    for(let j=0;j<5;j++){
      const pts:XYZ[]=[]
      for(let k=0;k<=20;k++){
        const a=k*Math.PI*.1
        pts.push([-.277+(.091+j*.0016)*Math.cos(a),-.469+(.116-j*.0048)*Math.sin(a),
          .15+j*.008+.006*Math.sin(2*a+j)])
      }
      b.cable(pts,.00468,cap,'rubber',29,7)
    }
    b.box([-.277,-.366,.154],[.02,.038,.075],m.tape,'soft',.004)
    line(b,[[-.365,-.465,.159],[-.388,-.534,.185],[-.408,-.456,.224],[-.434,-.388,.165],
      [-.43,-.273,.193],[-.38,-.281,.208]],.0049,{color:cap,ties:[.47]})
  })
}
