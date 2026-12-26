import {Build,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m} from './mechanical'
import {sheet} from './flexible'

type Row=[string,string?]|'rule'|'gap'
interface Copy{title:string;code:string;tint:string;rows:Row[];hand?:boolean}

// Working copies of the kind of sheet that hangs beside a rack. A row
// is a step and an optional right-hand column. Headings start with '*'.
const copies={
  timeline:{title:'DAILY PLAN',code:'GMT 193',tint:'#23527c',rows:[
    ['*MORNING'],['06:00  Wake up, inspect module','ALL'],['06:15  Morning hygiene, breakfast','ALL'],
    ['07:35  Daily planning conference','ALL'],['08:00  Plant habitat water refill','FE-5'],
    ['08:40  Air sampling, Lab and Node 2','FE-6'],['09:15  Resistive exercise','FE-5'],'rule',
    ['*MIDDAY'],['10:30  Rack 4 cable inspection','FE-7'],['11:20  Glovebox set-up, run 3','FE-6'],
    ['12:50  Lunch','ALL'],['13:50  Sample insertion, freezer 2','FE-7'],'rule',
    ['*AFTERNOON'],['14:10  Ergometer','FE-6'],['15:30  Glovebox run 3, video on','FE-6'],
    ['16:45  Stowage audit, deck racks','FE-5'],['18:05  Prepare for tomorrow','ALL'],
    ['19:05  Evening conference','ALL'],['19:30  Dinner, free time','ALL'],['21:30  Sleep','ALL']]},
  activation:{title:'RACK ACTIVATION',code:'PL 2.103',tint:'#7a2c22',rows:[
    ['*1.  VERIFY CONFIGURATION'],['Smoke detector cable mated'],['Fire port cover removed'],
    ['Utility drawer closed, latched'],'rule',['*2.  POWER'],['Main switch','OFF'],
    ['Circuit breakers 1 to 12','OPEN'],['Main switch','ON'],['Check POWER light','GREEN'],
    ['Circuit breakers 1 to 4','CLOSE'],'rule',['*3.  COOLING'],['Supply quick disconnect','MATE'],
    ['Return quick disconnect','MATE'],['Check flow','> 60 kg/h'],'rule',
    ['*4.  DATA'],['Laptop','ON'],['Select rack page, wait 2 min'],['Check status','NOMINAL'],
    ['Report rack active to ground']]},
  stowage:{title:'DECK STOWAGE',code:'LAB 4.018',tint:'#38684a',rows:[
    ['*LOCATION','*QTY'],['D1  A1   Cable, network, 3 m','4'],['D1  A2   Cable, USB, 2 m','6'],
    ['D1  B1   Filters, return air','8'],['D1  B2   Wipes, dry','3'],'rule',
    ['D2  A1   Seat track studs','24'],['D2  A2   Straps, 1 inch','12'],['D2  B1   Bags, zip, large','40'],
    ['D2  B2   Tape, grey','2'],'rule',['D4  A1   Lamp assembly','1'],['D4  A2   Battery, lamp','4'],
    ['D4  B1   Gloves, nitrile, M','2'],['D4  B2   Gloves, nitrile, L','2'],'rule',
    ['D5  A1   Camera bracket','3'],['D5  A2   Clamp, multi-use','5'],['D5  B1   Swabs, sterile','1'],
    ['D5  B2   Sample bags','10'],'gap',['Update the inventory after each removal.']]},
  robotics:{title:'ARM WARM-UP',code:'ROBO 3.21',tint:'#4a3f7a',rows:[
    ['*1.  CONSOLE'],['Hand controllers','NEUTRAL'],['Brakes','ON'],['Video monitors 1, 2, 3','ON'],
    ['Camera, elbow','MON 1'],['Camera, tip','MON 2'],'rule',['*2.  RELEASE'],
    ['Announce: "Arm in motion"'],['Brakes','OFF'],['Rate','VERNIER'],['Joint 1','+10°  /  0°'],
    ['Joint 2','+5°  /  0°'],['Joint 5','+15°  /  0°'],'rule',['*3.  STOP'],['Brakes','ON'],
    ['Check 6 brake lights','ON'],'gap',['Keep 1.5 m from structure at all'],['times. If in doubt: BRAKES ON.']]},
  hatch:{title:'INNER HATCH OPERATION',code:'JEM A/L',tint:'#2a2d31',rows:[
    ['*TO OPEN'],['1. Check differential pressure is zero'],['2. Open the equalization valve'],
    ['3. Pull the lock release lever'],['4. Turn the latch handle to OPEN'],
    ['5. Swing the hatch until it catches'],'rule',['*TO CLOSE'],['1. Wipe and inspect the seal'],
    ['2. Swing the hatch closed'],['3. Turn the latch handle to CLOSE'],['4. Check that all latches are seated'],
    ['5. Close the equalization valve']]},
  notes:{title:'Notes for next crew',code:'',tint:'#23527c',hand:true,rows:[
    ['Lamp 3 flickers. Tap the MIN key.'],['Pens live in the blue holder!'],'gap',
    ['Handrail by the window is loose,'],['new bolt is in bag D4 A1.'],'gap',
    ['Lettuce needs water every'],['second day. Not every day.'],'gap',
    ['Black cable goes to J5, not J4.'],'gap',['Best view: port window, just'],['after sunrise. Set an alarm.'],'gap',
    ['Leave the module as you'],['would like to find it.']]},
} satisfies Record<string,Copy>
export type Page=keyof typeof copies

function print(kind:Page){
  const {title,code,tint,rows,hand}=copies[kind] as Copy
  // Drawn at 420 by 560 and stored at the size the sheet needs.
  const scale=kind==='hatch'?.55:.72
  return tile('Working page '+kind,Math.round(420*scale),Math.round(560*scale),g=>{
    g.scale(scale,scale)
    const ink=hand?'#24407c':'#212529'
    const face=hand?'"Bradley Hand","Noteworthy","Comic Sans MS",cursive':'Helvetica, sans-serif'
    g.fillStyle=hand?'#f6f1d8':'#f7f6f1';g.fillRect(0,0,420,560)
    if(hand){
      g.fillStyle='#a9bdcb'
      for(let y=84;y<545;y+=29)g.fillRect(0,y,420,1.2)
      g.fillStyle='#cf8f88';g.fillRect(38,0,1.4,560)
    }else{
      g.fillStyle=tint;g.fillRect(16,16,388,40)
      g.fillStyle='#ffffff'
    }
    g.textBaseline='alphabetic'
    g.font='bold '+(hand?27:21)+'px '+face
    if(hand)g.fillStyle=ink
    g.fillText(title,hand?52:28,hand?52:43,hand?350:262)
    g.textAlign='right';g.font='bold 16px '+face
    g.fillText(code,394,42);g.textAlign='left'
    const first=hand?79:84,step=hand?29:Math.min(23,(530-first)/rows.length)
    let y=first
    for(const row of rows){
      if(row==='rule'){
        g.fillStyle='#8d9296';g.fillRect(20,y-step*.62,380,1);y+=step*.45
      }else if(row==='gap')y+=hand?step*.0:step*.6
      else{
        const strong=row[0].startsWith('*')
        g.fillStyle=strong?tint:ink
        g.font=(strong?'bold ':'')+(hand?23:17)+'px '+face
        g.fillText(strong?row[0].slice(1):row[0],hand?50:strong?24:34,y,hand?355:row[1]?282:362)
        if(row[1]){
          g.textAlign='right';g.font='bold '+(strong?17:16)+'px '+face
          g.fillText(row[1].replace('*',''),398,y,112);g.textAlign='left'
        }
        y+=step
      }
    }
    g.fillStyle='#6a6e70';g.font='12px Helvetica, sans-serif'
    if(!hand)g.fillText('ONBOARD COPY.  RETURN TO CLIP AFTER USE.',24,548)
  })
}

// A loose sheet and the one behind it. The free corner lifts away from
// the wall and the held edge stays flat under its clip, tape or sleeve.
export function page(b:Build,p:XYZ,kind:Page,{w=.21,angle=0,curl=.014,hold='clip',spare=1}:{
  w?:number;angle?:number;curl?:number;hold?:'clip'|'tape'|'sleeve'|'none';spare?:number}={}){
  const h=w*560/420
  // Every sheet uses the same grid, so none cuts through its neighbour.
  b.at([p[0],p[1],p[2]+.0011*Math.max(0,spare-1)],()=>{
    const face=(lift:number,dx:number,turn:number)=>(u:number,v:number):XYZ=>{
      const x=(u-.5)*w,y=(v-.5)*h,down=1-v
      const corner=Math.max(0,u*1.1-.35+down*.7-.35)
      const z=hold==='sleeve'?.0022:.0012+curl*(.3*down*down+.75*corner*corner)+.0011*Math.sin(5*u+3.4*v+dx*300)*down
      return [x*Math.cos(turn)-y*Math.sin(turn)+dx,x*Math.sin(turn)+y*Math.cos(turn),z+lift]
    }
    for(let i=0;i<spare;i++)sheet(b,8,10,face(-.0011*(i+1),.0031*(i%2?-1:1),(i%2?-.012:.017)),i%2?0xdcd9cc:0xe9e7de,'soft')
    sheet(b,8,10,face(.0005,0,0),0xffffff,'print',print(kind))
    if(hold==='clip'){
      const y=h*.5-.006
      b.box([0,y+.004,.005],[.054,.016,.011],m.gun,'metal',.003)
      b.rod([-.027,y-.004,.0105],[.027,y-.004,.0105],.0021,m.gun,'metal',8)
      b.detail(()=>{
        for(const s of [-1,1])b.cable([[s*.021,y,.0105],[s*.02,y+.013,.0128],[s*.011,y+.03,.0128],[0,y+.033,.0128]],
          .0011,m.silver,'metal',8,5)
      })
    }else if(hold==='tape'){
      for(const s of [-1,1])b.at([s*w*.41,h*.5-.003,.0024],()=>b.box([0,0,0],[.047,.019,.0008],0xc9b37a,'soft'),[0,0,s*.09-.03])
      b.at([-w*.45,-h*.5+.006,.0034],()=>b.box([0,0,0],[.036,.019,.0008],0xc9b37a,'soft'),[0,0,-.62])
    }else if(hold==='sleeve'){
      // A clear pocket is bound by a sewn hem on three sides.
      const edge:Paint=0xcfd6da
      for(const s of [-1,1])b.box([s*(w*.5+.004),0,.0022],[.011,h+.014,.0042],edge,'soft')
      b.box([0,-h*.5-.004,.0022],[w+.012,.011,.0042],edge,'soft')
      b.box([0,h*.5+.013,.0016],[w+.012,.02,.0032],0x5f7f9b,'soft')
      b.box([0,0,.0052],[w,h,.0004],0xdfe8ee,'film')
    }
  },[0,0,angle])
}
