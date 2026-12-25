import {Build,TAU,type XYZ} from '../mesh'
import {cover,metal as m,screw,studs} from './mechanical'
import {legend,stock} from './markings'
import {annulus,turned} from './rings'

const charcoal=0x202126,ink=0x15171b
const sides=[-1,1]

// Superelliptic sections form the palm swell and the round-cornered
// puck. Keep a continuous normal across the molded, softly beveled ends.
function section(z:number,x:number,y:number,rx:number,ry:number,power:number){
  const exp=(a:number)=>Math.sign(a)*Math.pow(Math.abs(a),power)
  return Array.from({length:40},(_,i):XYZ=>{
    const t=TAU*i/40
    return [x+rx*exp(Math.cos(t)),y+ry*exp(Math.sin(t)),z]
  })
}
function folds(b:Build,small:boolean){
  const r=small?.021:.046
  const start=small?.011:.009
  const end=small?.052:.048
  const rows:XYZ[][]=[]
  // Alternating re-entrant folds, with a little compression on one side.
  const n=small?3:4
  for(let j=0;j<n;j++){
    for(const [height,width] of [[0,.85],[.19,.984],[.39,1.],[.58,.988],[.85,.813]]){
      const s=(j+height)/n
      const z=start+s*(end-start)
      const radius=r*(1-(small?.319:.258)*s)*width
      rows.push(section(z,0,-.003*s,radius,radius,small?1:.84).map(([x,y,d])=>
        [x,y,d+s*(.053*y-.033*x)+Math.sin(109*x+60*y+j)*.00052]))
    }
  }
  b.loft(rows,small?0x788694:0x9b9ea7,'rubber')
  turned(b,[0,0,start],[[r*.96,-.003],[r*1.01,-.001],[r,0],[.006,.002],[.006,-.003]],alloy,'metal',32)
}
const alloy=0x8d9298

function translation(b:Build){
  cover(b,[0,0,.007],.164,.105,.009,0x828c94,'paint',.008)
  studs(b,[0,0,.007],.15,.08,false,.0036)
  b.at([.013,0,.007],()=>{
    cover(b,[0,0,.005],.048,.045,.006,m.tungsten,'metal',.004)
    studs(b,[0,0,.005],.039,.037,false,.0022)
    folds(b,true)
    b.disc([0,0,.049],.014,.017,ink,'anodized',18)
    const sizes=[
      [.05,.013],[.0505,.016],[.052,.0178],[.055,.0197],[.059,.0206],
      [.074,.0215],[.084,.0213],[.088,.0209],[.091,.0198],[.093,.0176],
      [.0941,.014],[.0945,.007],[.0945,0],
    ]
    b.loft(sizes.map(([z,r])=>section(z,0,0,r,r,.436)),charcoal,'grip')
    b.disc([0,0,.0945],.005,.00043,ink,'rubber',20)
    b.detail(()=>{
      annulus(b,[0,0,.0947],.005,.00468,.00024,m.gun,'rubber',22)
      b.disc([0,0,.0949],.0009,.00047,m.gun,'paint',8)
    })
    // Polished guard on two foot plates. The guard clears the puck
    // with room for full travel of the small translation mechanism.
    const path:XYZ[]=[]
    for(const side of sides){
      const x=side*.047
      cover(b,[x,0,.006],.013,.073,.0065,m.nickel,'metal',.005)
      for(const sy of sides){
        const p:XYZ=[x,sy*.026,.006]
        b.disc(p,.0057,.008,alloy,'machined',14)
        b.rod(p,[x,sy*.025,.061],.00282,m.silver,'metal',12)
      }
      screw(b,x,0,.006,.0038)
    }
    for(let i=0;i<4;i++){
      const x=i===0||i===3?.03:-.03,y=i<2?.026:-.026
      for(let j=0;j<=9;j++){
        const a=TAU*(i+j/9)/4
        path.push([x+.017*Math.cos(a),y+.017*Math.sin(a),.061])
      }
    }
    path.push(path[0])
    b.cable(path,.0027,m.silver,'metal',72,12)
  })
  legend(b,[.006,.044,.0074],.071,.009,'THC ORU ASSEMBLY','black')
  stock(b,[.011,-.038,.0074],.035,22)
  b.at([-.059,.002,.00745],()=>legend(b,[0,0,0],.04,.01,'PUSH','light'),[0,0,1.57])
  b.box([.05,.044,.009],[.022,.012,.003],0xe0ded4,'soft',.0011)
}

function rotation(b:Build){
  cover(b,[0,0,.007],.118,.105,.01,0x51545b,'polymer',.0045)
  studs(b,[0,0,.007],.095,.086,false,.0036)
  folds(b,false)
  const shape=[
    [.038,0,-.003,.027,.026,.94],[.043,0,-.003,.034,.033,.94],
    [.047,0,-.003,.034,.033,.94],[.051,0,-.003,.031,.03,.925],
    [.059,0,-.001,.028,.026,.87],[.078,0,.006,.022,.021,.86],
    [.104,0,.013,.02,.02,.83],[.122,-.001,.018,.02,.022,.84],
    [.128,-.001,.02,.021,.023,.86],[.132,-.003,.019,.023,.029,.81],
    [.136,-.006,.016,.027,.036,.78],[.142,-.009,.011,.031,.042,.68],
    [.149,-.009,.012,.031,.041,.64],[.156,-.008,.018,.029,.034,.61],
    [.16,-.006,.022,.027,.029,.64],[.166,-.003,.031,.022,.021,.69],
    [.171,-.002,.035,.017,.017,.73],[.174,-.002,.035,.014,.014,.76],
    [.175,-.002,.036,.006,.006,.83],[.175,-.002,.036,0,0,.85],
  ]
  b.loft(shape.map(([z,x,y,a,c,t])=>section(z,x,y,a,c,t)),(j)=>j<3?ink:charcoal,'grip')
  // Thumb rest and rocker on the sloping left shoulder of the handle.
  b.at([-.018,-.009,.152],()=>{
    cover(b,[0,0,.001],.029,.033,.005,0x37393d,'polymer',.005)
    cover(b,[0,0,.002],.022,.029,.002,0x0c0e12,'rubber',.004)
    b.at([0,0,.004],()=>{
      b.box([0,0,0],[.016,.024,.006],0x282a2f,'polymer',.0019)
      b.detail(()=>{
        for(let i=-2;i<=2;i++)b.rod([-.006,.003*i,.003],[.006,.003*i,.003],.00054,ink,'rubber',8)
      })
    },[.144,0,0])
  },[-.342,0,.15])
  turned(b,[-.002,.036,.174],[[.012,-.004],[.012,.001],[.01,.002],[.007,.002],[.007,-.004]],ink,'polymer',22)
  b.disc([-.002,.036,.178],.0076,.008,0x272a2d,'grip',20)
  legend(b,[0,-.048,.0075],.044,.006,'RHC  ORU','black')
}

export function controller(b:Build,side:number){
  cover(b,[0,0,0],side<0?.177:.134,.118,.075,ink,'anodized')
  if(side<0)translation(b)
  else rotation(b)
}
