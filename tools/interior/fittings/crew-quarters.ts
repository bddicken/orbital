import {Build,type XYZ} from '../mesh'
import {luminaire} from '../luminaire'
import {cover,led,metal as m,screw,studs,vent} from './mechanical'
import {legend} from './markings'
import {port,selector,toggle} from './ports'
import {elbowArm,mountedLaptop} from './notebook'
import {line} from './lines'
import {write} from './thread'

const sides=[-1,1]
const blue=0x355676,web=0xb6b7ae

// The sewn tab wraps around the straight leg. Both ends of the D return
// into it, leaving the centre open for a bungee or an elastic strap.
export function tieRing(b:Build,p:XYZ,angle=0){
  b.at(p,()=>{
    b.box([0,.012,.001],[.033,.032,.004],web,'soft')
    b.box([0,.006,.005],[.018,.019,.006],0xd7d4c5,'soft')
    b.rod([-.014,0,.006],[.014,0,.006],.0021,m.nickel,'metal',7)
    b.cable([[-.013,0,.006],[-.015,-.005,.008],[-.011,-.016,.011],[0,-.019,.012],
      [.011,-.016,.011],[.015,-.005,.008],[.013,0,.006]],.0021,m.silver,'metal',10,6)
  },[0,0,angle])
}

// A shallow loudspeaker with a conical diaphragm below a crossed guard.
function audio(b:Build){
  cover(b,[-.123,-.427,.071],.151,.134,.011,m.nickel,'metal')
  cover(b,[-.123,-.427,.074],.144,.128,.005,m.deck)
  b.at([-.123,-.418,.074],()=>{
    b.disc([0,0,.001],.052,.004,m.black,'rubber',24)
    b.hoop([0,0,.004],.046,.004,m.gun,'rubber',24)
    b.disc([0,0,.004],.041,.004,m.iron,'rubber',22)
    b.disc([0,0,.007],.014,.004,m.seal,'rubber',14)
    for(let i=-7;i<=7;i++){
      const x=i*.006,w=2*Math.sqrt(.048**2-x**2)
      b.box([0,x,.011],[w,.0025,.0036],m.tungsten,'metal')
      if(i%3===0)b.box([x,0,.013],[.0029,w,.0034],m.aluminum,'metal')
    }
    b.hoop([0,0,.011],.051,.0039,m.silver,'metal',24)
  })
  b.detail(()=>legend(b,[-.123,-.48,.0746],.072,.012,'AUDIO'))
  studs(b,[-.123,-.427,.074],.127,.109)
}

function testBank(b:Build){
  cover(b,[.078,-.427,.071],.225,.134,.012,m.nickel,'metal')
  cover(b,[.078,-.427,.074],.218,.127,.006,m.ceramic)
  studs(b,[.078,-.427,.074],.2,.108)
  selector(b,[.012,-.424,.074],.018,-.62)
  legend(b,[.012,-.383,.0747],.064,.013,'VOLUME')
  b.detail(()=>{
    for(let i=-3;i<=3;i++){
      b.at([.012,-.424,.074],()=>b.box([0,.026,.0008],[.0018,.006,.0014],m.iron),[0,0,i*.45])
    }
  })
  for(const [i,x] of [.076,.141].entries()){
    toggle(b,[x,-.424,.074],.008,i===0)
    legend(b,[x,-.383,.0747],.055,.012,i===0?'AUDIO':'TEST')
  }
  b.box([.052,-.466,.075],[.152,.0016,.0015],m.iron)
  legend(b,[.082,-.477,.0748],.129,.013,'ANNUNCIATOR','foil')
}

// Two 120 V outlets, one data lead and the annunciator are carried by
// one chassis. Coordinates of both plugs follow the tilted keyboard.
function utilityPanel(b:Build,cords:XYZ[]){
  cover(b,[0,-.374,.055],.463,.312,.055,0xb4a58b,'paint',.017)
  cover(b,[0,-.374,.063],.446,.298,.012,0xd1c6ac,'paint',.013)
  studs(b,[0,-.374,.063],.419,.269,false)
  b.box([0,-.35,.064],[.409,.0018,.0025],m.tungsten,'metal')
  legend(b,[-.095,-.245,.0638],.189,.022,'PERSONAL POWER','blue')
  for(const [i,x] of [-.066,.024].entries()){
    port(b,[x,-.293,.063],.018,i?'plug':'power')
    legend(b,[x,-.331,.0639],.057,.014,i?'120 V  B':'120 V  A')
    led(b,x+.026,-.265,.063,true,0x65d682,.0034)
  }
  toggle(b,[-.161,-.291,.063],.0086,true)
  legend(b,[-.161,-.331,.064],.051,.013,'BUS')
  // The cable ends sit inside their strain reliefs. Bring the loom up
  // outside the keyboard, then tie it to the right-hand mounting track.
  port(b,[.148,-.29,.063],.015,'plug',-1)
  legend(b,[.148,-.331,.064],.09,.014,'ETHERNET')
  for(const [i,a] of cords.entries()){
    const [x,y,r]=i?[.148,-.29,.015]:[.024,-.293,.018]
    const run=.234+i*.014
    const loop:XYZ[]=i?[[.257,-.226,.106],[.223,-.275,.137],[.173,-.29,.141]]:
      [[.207,-.191,.11],[.092,-.178,.158],[.034,-.237,.164]]
    line(b,[a,[a[0]+.027,a[1],a[2]],[run,a[1]-.023,a[2]-.017],[run,-.036,.079],
      [run,-.145,.059],...loop,[x,y,.133-i*.014],[x,y,.063+r*2.7]],
      i?.0038:.0046,{color:i?0x366486:m.black,ties:[.25,.65],sleeves:[[.16,.021,m.bone],[.89,.018,m.bone]]})
  }
  for(const y of [-.036,-.145]){
    const height=y<-.1?.06:.08
    b.box([.242,y,.027],[.041,.016,.005],m.tungsten,'metal')
    for(const s of sides)b.box([.242+s*.017,y,(height+.029)/2],[.004,.013,height-.021],m.nickel,'metal')
    b.box([.242,y,height+.007],[.039,.014,.007],m.bone,'soft')
    b.detail(()=>screw(b,.259,y,height+.01,.0032))
  }
  audio(b)
  testBank(b)
}

// NASA 20080013462, fig. 9. The two seat tracks carry the work light
// and articulated desk. Fasteners stay on the track under the clamps.
export function utilityWall(b:Build,n:number){
  b.fitting('Crew quarters utility wall',[0,0,0],.739,1.526,()=>{
    b.box([0,0,-.021],[.739,1.526,.051],blue,'soft',.023)
    for(const s of sides){
      const x=s*.244
      b.box([x,.146,.013],[.025,1.125,.025],m.aluminum,'metal')
      for(const side of sides)b.box([x+side*.011,.146,.026],[.003,1.121,.004],m.silver,'metal')
      for(let j=-4;j<=8;j++)b.disc([x,j*.063+.116,.026],.0065,.003,m.gun,'rubber',9)
      for(const y of [-.572,-.016,.428])tieRing(b,[.31*s,y,.004],s*.14)
      b.box([x,.61,.04],[.043,.092,.035],m.tungsten,'metal')
      b.box([x,.61,.057],[.061,.061,.016],m.aluminum,'metal')
    }
    luminaire(b,[0,.609,.073],0,.423,[1,.962,.914],n+11)
    elbowArm(b,[-.244,.144,.025],[-.144,.076,.065],[0,.154,.072])
    const cords=mountedLaptop(b,[0,.214,.142],[-.033,.134,.027],n,'SSC  '+(1+n),.83,-.469,1)
    utilityPanel(b,cords)
  })
}

// The head-end supply is a pair of diffusers. At the foot, a raised
// net keeps loose articles off the return. See NASA 20100017014 figs. 2–5.
export function ventilationPanel(b:Build,head:boolean,index:number){
  b.fitting(head?'Berth diffuser':'Berth return',[0,0,-.067],.56,.24,()=>{
    b.at([0,0,0],()=>{
      cover(b,[0,0,.012],.549,.221,.016,0xcecec4,'paint',.012)
      cover(b,[0,0,.014],.52,.199,.005,m.ceramic)
      studs(b,[0,0,.012],.53,.204,false)
      if(head){
        for(const s of sides){
          const x=.121*s
          vent(b,[x,.032,.015],.214,.104,true)
          for(let i=-3;i<=3;i++)b.box([x+i*.027,.032,.024],[.0028,.106,.012],m.aluminum,'metal')
        }
        const pivot:XYZ=[.004,-.062,.01445],step=1.17
        b.part({name:'Ventilation '+(index+1),fan:index,pivot,axis:[0,0,1],angle:-2*step,
          shift:[0,0,0],seconds:.29,labels:['Set fan high','Set fan low']},
          dial=>selector(dial,pivot,.016,step))
        legend(b,[-.084,-.062,.0147],.072,.014,'FAN SPEED')
        b.at(pivot,()=>{
          for(const [i,label] of ['LOW','MED','HIGH'].entries()){
            const a=(1-i)*step
            const u=-Math.sin(a),v=Math.cos(a)
            b.at([.023*u,.023*v,-.00019],()=>b.box([0,0,0],[.0023,.006,.00035],m.iron),[0,0,a])
            // Keep the switch legend readable with close-up detail off.
            write(b,[.044*u,.033*v,0],.0076,label,m.iron,{lift:.00018,weight:.164})
          }
        })
        for(const s of sides){
          b.box([s*.184,-.055,.017],[.084,.023,.007],web,'soft')
          b.box([s*.184,-.055,.02],[.046,.015,.004],m.deck,'soft')
        }
      }else{
        cover(b,[0,0,.019],.475,.148,.006,m.gun,'metal')
        for(let i=-5;i<=5;i++)b.box([0,i*.012,.023],[.459,.0045,.009],m.tungsten,'metal')
        for(let i=-9;i<=9;i++)b.rod([i*.024,-.077,.037],[i*.024,.077,.037],.0016,web,'soft',5)
        for(let i=-2;i<=2;i++)b.rod([-.241,i*.027,.038],[.241,i*.027,.038],.0015,web,'soft',5)
        for(const s of sides){
          b.box([0,s*.077,.031],[.491,.011,.023],m.nickel,'metal')
          b.box([s*.24,0,.031],[.012,.145,.024],m.aluminum,'metal')
          for(const j of sides)screw(b,j*.211,s*.077,.042,.0033)
        }
      }
    },[0,Math.PI,0])
  })
}

// The latch is recessed between two raised cheeks. Its short transverse
// pivot and thumb paddle travel with the leaf on both sides of the door.
export function paddle(b:Build,p:XYZ,side:number,hand:number){
  b.at(p,()=>{
    cover(b,[0,0,.004],.067,.122,.006,m.nickel,'metal',.006)
    cover(b,[0,0,.006],.055,.107,.003,m.seal,'rubber',.004)
    for(const s of sides){
      b.box([s*.028,0,.008],[.005,.108,.009],m.aluminum,'metal')
      b.box([0,s*.051,.008],[.053,.005,.009],m.tungsten,'metal')
    }
    b.rod([-.022,-.045,.011],[-.022,.045,.011],.0042,m.silver,'metal',9)
    b.at([.011,0,.013],()=>{
      cover(b,[0,0,.004],.024,.091,.01,m.straw,'metal',.004)
      for(const y of [-.03,-.023,-.016,.016,.023,.03])b.box([.002,y,.0042],[.013,.0018,.0015],0x916323,'rubber')
      b.rod([-.011,-.044,.001],[-.011,.044,.001],.0029,m.nickel,'metal',8)
    },[0,.21,0])
    for(const s of sides)screw(b,0,s*.056,.004,.0026,true)
  },[0,side<0?Math.PI:0,hand*side<0?Math.PI:0])
}
