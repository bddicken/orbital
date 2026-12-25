import type {Stroke} from '../../../src/station/mechanisms'
import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {hole,stamp,sheet} from './punch'
import {annulus} from './rings'
import {legend,stock} from './markings'
import {line} from './lines'

// SCAM magazine, horizontal pick-off, vertical lift and cartridge
// clamp, in the local frame of the left half of JPM1F3.
export const entryX=-.026,entryZ=-.163
const pocket=.086,top=.774,stroke=pocket-entryX,drop=.59
const name='Kobairo exchange'
const pair=[-1,1],dark=0x2e3336,alloy=0xb5b7b5,black=0x1b1d1d
const speed=6.6

// The 93 mm connector boss and 505 mm body follow figure 3.4-3 of
// the Kibo handbook. The pins and the polished twin guide pegs follow
// ISS040-E-054521. The cartridges toward the rear retain the same
// outline on Fast, with fewer small surface fittings.
function cartridge(b:Build,id:number,active=false){
  const n=active?32:16
  const barrel=(a:number,end:number,r:number,color:number,metal=true)=>
    b.rod([0,-a,0],[0,-end,0],r,color,metal?'machined':'rubber',n)
  barrel(0,.006,.0297,alloy)
  barrel(.006,.028,.0215,0x808987)
  barrel(.028,.037,.0314,alloy)
  barrel(.036,.064,.0301,0x9c9f9e)
  barrel(.064,.068,.0312,black,false)
  barrel(.068,.072,.0297,m.silver)
  barrel(.072,.087,.0216,m.tungsten)
  barrel(.087,.093,.0267,alloy)
  barrel(.093,.123,.0142,0x8d8d88)
  barrel(.123,.131,.0162,alloy)
  barrel(.131,.163,.0113,m.nickel)
  barrel(.163,.576,.0179,id%2?0xb5b6b1:0x9ba1a2)
  barrel(.576,.581,.0176,m.tungsten)
  barrel(.581,.593,.0179,alloy)
  barrel(.593,.597,.0153,0x7d8388)
  barrel(.597,.598,.0124,m.tungsten)
  for(const s of pair){
    b.rod([s*.028,-.04,0],[s*.037,-.04,0],.0035,m.nickel,'machined',8)
    b.rod([s*.034,-.04,0],[s*.037,-.04,0],.0051,alloy,'machined',8)
  }
  cover(b,[0,-.037,.0314],.05,.017,.016,alloy,'metal',.0023)
  b.box([0,-.037,.0319],[.04,.011,.0016],0xd8d7c5,'paint')
  if(active||id<5)b.detail(()=>{
    b.box([0,-.037,.0329],[.034,.008,.0012],m.gun,'rubber')
    for(let k=0;k<25;k++){
      const x=(k%13-(k<13?6:5.5))*.00259,y=k<13?-.03553:-.03847
      b.disc([x,y,.0338],.00081,.002,0xd4af62,'metal',5)
    }
    for(const s of pair)screw(b,s*.022,-.037,.0314,.002)
    legend(b,[0,-.052,.03039],.024,.007,'HICARI '+id,'dark')
    barrel(.002,.004,.0302,m.silver)
    barrel(.059,.061,.0304,m.nickel)
    barrel(.164,.166,.0181,m.silver)
    barrel(.201,.2025,.0181,m.nickel)
    barrel(.121,.123,.0157,black,false)
    for(let i=0;i<5;i++){
      const a=i*TAU/5,x=.02*Math.cos(a),z=.02*Math.sin(a)
      b.rod([x,-.001,z],[x,.001,z],.0027,m.tungsten,'metal',6)
    }
    b.at([0,0,0],()=>{
      b.disc([0,0,0],.016,.001,m.gun,'rubber',15)
      b.disc([0,0,.001],.012,.001,0x838588,'metal',14)
    },[-Math.PI/2,0,0])
  })
}

function hanger(b:Build,id:number,side:number,loaded:boolean){
  // Fork is open toward the pick-off arm. Its two tongues pass down
  // the sides of the neck between the shoulders of the boss.
  b.box([side*.044,-.057,0],[.013,.091,.034],m.aluminum,'metal')
  b.box([side*.039,-.079,0],[.018,.011,.037],m.nickel,'metal')
  b.box([side*.046,-.009,0],[.028,.016,.032],m.tungsten,'metal')
  for(const s of pair){
    b.box([side*.014,-.079,s*.026],[.05,.009,.006],m.nickel,'metal')
    b.box([side*.033,-.08,s*.028],[.013,.014,.009],dark,'metal')
    b.detail(()=>{
      b.rod([side*.029,-.081,s*.025],[side*.029,-.074,s*.025],.003,m.tungsten,'metal',6)
      b.rod([side*.046,-.016,s*.012],[side*.046,.006,s*.012],.0038,m.nickel,'metal',8)
    })
  }
  b.at([side*.038,-.056,0],()=>{
    legend(b,[0,0,.0011],.029,.012,'M '+id,'foil')
  },[0,-side*Math.PI/2,0])
  if(loaded)cartridge(b,id)
}

function magazine(b:Build){
  // Eight carriers facing the lift and seven on the return. The
  // open positions expose the actual hanging forks between samples.
  b.box([.136,.826,-.444],[.148,.035,.695],m.nickel,'metal')
  b.box([.136,.805,-.444],[.129,.014,.692],m.gun,'rubber')
  for(const s of pair){
    b.box([.136+s*.05,.792,-.444],[.011,.029,.672],alloy,'metal')
    b.rod([.136+s*.037,.795,-.107],[.136+s*.037,.795,-.771],.0054,m.silver,'metal',10)
    b.rod([.136,.79,-.442+s*.29],[.136,.822,-.442+s*.29],.046,dark,'metal',20)
    b.rod([.136,.788,-.442+s*.29],[.136,.79,-.442+s*.29],.018,m.silver,'metal',12)
  }
  for(let j=0;j<15;j++){
    const outer=j>=8
    const dz=(outer?14.5-j:j)*.08
    b.at([outer?.178:pocket,top,entryZ-dz],()=>hanger(b,j+1,outer?-1:1,[1,4,7,9,13].includes(j)))
  }
  cover(b,[.137,.826,-.084],.148,.05,.017,m.aluminum,'metal')
  for(const s of pair)screw(b,.137+.061*s,.827,-.083,.004)
  legend(b,[.137,.825,-.0835],.089,.018,'MAGAZINE','foil')
}

function chamberEntry(b:Build){
  // Both halves of the rack share this through-bore. A smaller
  // receiver below it fits over the 36 mm straight section.
  b.at([0,.075,-.412],()=>{
    const plate=sheet(.421,.784,.012)
    hole(plate,entryX,-entryZ-.412,.045)
    stamp(b,plate,0,.026,alu,'metal',18)
    annulus(b,[entryX,-entryZ-.412,.008],.061,.035,.022,m.nickel,'machined',32)
    annulus(b,[entryX,-entryZ-.412,.014],.037,.025,.018,m.gun,'metal',28)
    for(const s of pair)for(let j=0;j<5;j++){
      screw(b,.19*s,.354-.167*j,0,.004)
    }
    for(let j=0;j<8;j++){
      const a=(j+.5)*TAU/8
      screw(b,entryX+.052*Math.cos(a),-entryZ-.412+.052*Math.sin(a),.008,.004)
    }
  },[-Math.PI/2,0,0])
  for(const s of pair){
    b.box([entryX+s*.065,.087,entryZ],[.033,.025,.104],m.nickel,'metal')
    b.box([entryX+s*.067,.103,entryZ],[.016,.011,.076],m.tungsten,'metal')
    b.rod([entryX+s*.072,.097,entryZ+.04],[entryX+s*.072,.097,entryZ+.062],.008,m.silver,'metal',10)
  }
}
const alu=0xafafa5

const reach:Stroke={start:.016,end:.188,delta:[stroke,0,0]}
const retrieve:Stroke={start:.276,end:.452,delta:[-stroke,0,0]}
const lower:Stroke={start:.48,end:.932,delta:[0,-drop,0]}

function unit(b:Build,id:string,travel:Stroke[],draw:(d:Build)=>void){
  b.part({name:id,drive:id===name?undefined:name,pivot:[entryX,top,entryZ],
    labels:['Load furnace','Unload furnace'],seconds:speed,
    axis:[0,1,0],angle:0,shift:[0,0,0],travel},draw)
}

function vertical(b:Build){
  const z=entryZ
  b.box([-.199,.475,z],[.033,.704,.16],0x646966,'metal')
  for(const s of pair){
    const side=z+s*.055
    b.box([-.181,.468,side],[.019,.684,.023],m.nickel,'metal')
    b.rod([-.173,.125,side],[-.173,.823,side],.0068,m.silver,'machined',14)
    for(let j=0;j<10;j++)b.detail(()=>{
      b.rod([-.183,.152+.066*j,z+.033*s],[-.176,.152+.066*j,z+.033*s],.0044,m.tungsten,'metal',8)
    })
  }
  b.rod([-.179,.105,z],[-.179,.826,z],.0091,m.iron,'machined',13)
  b.detail(()=>{
    const path:XYZ[]=[]
    for(let i=0;i<=800;i++){
      const theta=i*TAU/11
      path.push([-.179+.0088*Math.cos(theta),.116+i*.00088,z+.0088*Math.sin(theta)])
    }
    b.cable(path,.00152,m.nickel,'metal',800,5)
  })
  for(const y of [.105,.841]){
    b.box([-.175,y,z],[.069,.036,.169],m.aluminum,'metal')
    for(const s of pair)b.rod([-.168,y-.018,z+s*.063],[-.168,y+.018,z+s*.063],.007,m.nickel,'metal')
    cover(b,[-.173,y,z+.088],.062,.035,.009,alloy,'metal',.003)
    for(const s of pair)screw(b,-.174+s*.017,y,z+.088,.003)
  }
  b.box([-.17,.465,-.51],[.068,.608,.121],m.iron,'metal')
  b.box([-.171,.142,-.419],[.07,.072,.216],m.nickel,'metal')
  b.rod([-.172,.135,-.383],[-.172,.801,-.383],.017,m.tungsten,'machined',18)
  b.box([-.17,.844,-.307],[.046,.034,.248],m.nickel,'metal')
  line(b,[[-.166,.148,-.311],[-.166,.173,-.287],[-.166,.429,-.294],[-.163,.683,-.309],
    [-.146,.744,-.391],[-.156,.768,-.449]],.0063,
    {jacket:'loom',leads:[m.ceramic,m.tape,m.gun,m.bone],ties:[.125,.523,.794],tags:[[.282,'V-ARM']]})
  unit(b,'Kobairo lift',[lower],d=>{
    d.box([-.155,top-.012,z],[.019,.079,.137],m.nickel,'metal')
    for(const s of pair){
      d.box([-.143,top-.019,z+s*.058],[.02,.047,.022],m.aluminum,'metal')
      d.box([-.15,top+.017,z+s*.044],[.023,.031,.023],m.tungsten,'metal')
      d.box([-.105,top+.021,z+s*.041],[.088,.013,.015],alloy,'metal')
    }
    cover(d,[-.154,top-.009,z+.077],.026,.062,.014,alu,'metal',.003)
    for(const s of pair)screw(d,-.154,top-.009+s*.022,z+.077,.004)
  })
}

function hand(b:Build){
  // Telescoping stages share horizontal travel. The intermediate
  // race moves by half of the actuator travel so the hand stays
  // supported while it crosses the vertical chamber axis.
  unit(b,'Kobairo slide',[{...reach,delta:[stroke/2,0,0]},
    {...retrieve,delta:[-stroke/2,0,0]},lower],d=>{
    d.box([-.1,top+.019,entryZ],[.086,.013,.064],m.gun,'metal')
    for(const s of pair){
      d.rod([-.142,top+.024,entryZ+s*.026],[-.057,top+.024,entryZ+s*.026],.005,m.silver,'machined',10)
      d.box([-.099,top+.014,entryZ+s*.028],[.083,.008,.005],alloy,'metal')
    }
  })
  unit(b,'Kobairo wrist',[reach,retrieve,lower],d=>{
    d.at([entryX,top,entryZ],()=>{
      d.box([-.077,.003,0],[.081,.013,.061],m.aluminum,'metal')
      d.box([-.061,-.014,0],[.019,.031,.099],m.nickel,'metal')
      d.box([-.079,-.019,0],[.018,.043,.083],dark,'metal')
      d.rod([-.084,-.022,.038],[-.084,-.022,.061],.013,alloy,'machined',12)
      d.disc([-.084,-.022,.062],.008,.006,m.gun,'metal',6)
      cover(d,[-.061,-.016,.054],.018,.041,.007,m.aluminum,'metal',.003)
      for(const s of pair)screw(d,-.061,-.016+.014*s,.054,.00289)
      d.box([-.063,-.032,.012],[.026,.004,.049],m.tungsten,'metal')
      stock(d,[-.061,-.017,.0547],.016,1)
    })
  })
  for(const s of pair){
    const shut:Stroke={start:.192,end:.25,delta:[0,0,-s*.0131]}
    unit(b,'Kobairo grip '+s,[reach,shut,retrieve,lower],d=>{
      d.at([entryX,top-.0175,entryZ+s*.04],()=>{
        d.box([-.021,.0015,0],[.058,.009,.0084],m.nickel,'metal')
        d.box([-.043,0,0],[.014,.017,.014],m.gun,'metal')
        d.box([.002,-.0005,0],[.024,.011,.008],alloy,'metal')
        d.disc([-.043,0,.007],.0039,.004,m.aluminum,'metal',8)
        d.box([.009,0,-s*.002],[.005,.011,.005],m.tungsten,'rubber')
      })
    })
    unit(b,'Kobairo lock '+s,[{start:.945,end:1,delta:[-s*.0167,0,0]}],d=>{
      d.box([entryX+s*.048,.1055,entryZ],[.016,.009,.032],alloy,'metal')
      d.box([entryX+s*.052,.111,entryZ],[.008,.004,.025],m.tungsten,'metal')
    })
  }
}

export function exchange(b:Build){
  magazine(b)
  chamberEntry(b)
  unit(b,name,[retrieve,lower],d=>d.at([pocket,top,entryZ],()=>cartridge(d,1,true)))
  vertical(b)
  hand(b)
}
