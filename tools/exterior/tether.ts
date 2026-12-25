import {ExtrudeGeometry,Matrix4,Shape} from 'three'
import {Build} from '../interior/mesh'
import {reelLabel} from './graphics'

const brushed=0x999891,light=0xc3bfb2,hinge=0x6f706e,lever=0x969081
const gunmetal=0x515257,ink=0x202127,seal=0x252528,brass=0x9c8354
const pin=(b:Build,x:number,y:number,z:number,r:number)=>{
  b.disc([x,y,z],r,.0027,light,'metal',12)
  b.disc([x,y,z+.0016],r*.55,.001,gunmetal,'metal',6)
}

// Both hooks have their openings at the origin. Local Y points along
// the tether, Z runs along a station handrail through the gate.
function stationHook(b:Build){
  b.cable([[-.014,.094,0],[-.027,.045,0],[-.031,.018,0],[-.031,-.007,0],
    [-.018,-.027,0],[.006,-.033,0],[.027,-.019,0],[.032,.006,0],[.024,.027,0]],
    .0076,light,'metal',36,10)
  b.rod([.021,.022,0],[.011,.068,0],.0048,hinge,'metal')
  b.rod([.024,.022,0],[.018,.044,0],.0062,brushed,'metal')
  b.box([-.004,.092,0],[.035,.066,.017],brushed,'metal',.006)
  for(const side of [-1,1]){
    b.at([0,0,side*.009],()=>{
      b.box([-.009,.092,0],[.021,.066,.004],light,'metal',.001)
      b.box([-.009,.09,.0011],[.014,.044,.0028],brushed,'metal',.001)
      pin(b,.006,.071,.003,.004)
      pin(b,-.009,.117,.003,.003)
    },[0,side<0?Math.PI:0,0])
  }
  b.cable([[.008,.069,0],[.021,.09,0],[.019,.109,0],[.025,.127,0]],
    .0052,lever,'metal',14,8)
  b.rod([.007,.123,0],[.024,.126,0],.0033,hinge,'metal')
  b.rod([-.014,.07,0],[-.021,.119,0],.0045,hinge,'metal')
  barrel(b,[
    [.127,.014,.014,light],[.136,.009,.006,seal],[.144,.013,.014,brushed],
    [.149,.015,.003,light],[.154,.009,.008,hinge],
  ])
  b.hoop([0,.162,0],.011,.0045,light)
}

function barrel(b:Build,layers:number[][]){
  for(const [y,r,h,c] of layers)b.rod([0,y-h/2,0],[0,y+h/2,0],r,c,'metal',20)
}

function suitHook(b:Build){
  b.cable([[-.008,.054,0],[-.014,.018,0],[-.015,-.002,0],[-.008,-.015,0],
    [.009,-.014,0],[.016,-.003,0],[.014,.012,0]],.0049,light,'metal',22,8)
  b.rod([.015,.009,0],[.006,.039,0],.0034,hinge,'metal')
  b.box([-.002,.053,0],[.022,.049,.014],brushed,'metal',.003)
  b.box([-.004,.056,.006],[.014,.037,.005],light,'metal',.001)
  b.cable([[.006,.038,0],[.015,.05,0],[.015,.069,0],[.009,.073,0]],.0034,lever,'metal',12)
  pin(b,.004,.038,.007,.0034)
  b.box([-.001,.035,0],[.033,.006,.019],seal,'metal',.002)
  barrel(b,[[.079,.009,.009,hinge],[.086,.012,.007,light],[.092,.009,.008,brass],[.097,.011,.004,brushed]])
}

// The reel turns independently of the hook around a short swivel.
// A second, smaller end fitting connects the insulated section at the waist.
function reel(b:Build){
  b.at([0,.005,0],()=>b.hoop([0,.006,0],.011,.0047,brushed),[0,Math.PI/2,0])
  b.box([0,.024,0],[.039,.016,.035],hinge,'metal',.005)
  const shape=new Shape()
  shape.moveTo(-.038,.024)
  shape.lineTo(.038,.024)
  shape.quadraticCurveTo(.061,.024,.061,.049)
  shape.bezierCurveTo(.06,.091,.046,.109,.037,.137)
  shape.lineTo(-.037,.137)
  shape.bezierCurveTo(-.046,.109,-.06,.091,-.061,.049)
  shape.quadraticCurveTo(-.061,.024,-.038,.024)
  const caseLayer=(z:number,depth:number,r:number,c:number)=>{
    const part=new ExtrudeGeometry(shape,{depth,bevelThickness:r,bevelSize:r,bevelSegments:2,curveSegments:10})
    b.piece(part,new Matrix4().makeTranslation(0,0,z),c,'metal')
  }
  caseLayer(-.025,.05,.002,gunmetal)
  b.disc([0,.143,0],.038,.049,hinge,'metal',44)
  for(const s of [-1,1]){
    caseLayer(s*.029-.002,.004,.0014,hinge)
    b.at([0,0,.033*s],()=>{
      b.disc([0,.139,-.004],.036,.007,gunmetal,'metal',36)
      b.disc([0,.139,.0008],.027,.005,ink,'metal',32)
      b.disc([0,.139,.004],.022,.004,hinge,'metal',32)
      b.disc([0,.139,.006],.0055,.004,brass,'metal',8)
      b.at([0,.139,.006],()=>{
        b.box([0,.012,0],[.006,.025,.006],brass,'metal',.002)
        b.box([0,.021,0],[.011,.006,.009],seal,'metal',.002)
      },[0,0,-.463*s])
      b.decal([0,.071,.0007],.082,.076,reelLabel())
      for(const [x,y] of [[.049,.038],[-.049,.038],[.044,.089],[-.044,.089],[.031,.132],[-.031,.132]])pin(b,x,y,0,.0029)
    },[0,s<0?Math.PI:0,0])
  }
  for(const s of [-1,1]){
    for(let j=0;j<5;j++)b.box([s*.062,.052+j*.007,0],[.004,.003,.042],gunmetal,'metal',.001)
    b.box([s*.051,.096,0],[.004,.027,.046],ink,'metal',.001)
  }
  barrel(b,[[.178,.015,.011,seal],[.185,.012,.01,light],[.191,.007,.006,hinge]])
}

// A generic stand-off replaces site-specific tie-downs when a user
// chooses a solid component on which the mesh has no modeled bar.
function tieDown(b:Build){
  b.box([0,.004,0],[.079,.012,.109],brushed,'metal',.005)
  b.box([0,.01,0],[.069,.006,.082],hinge,'metal',.003)
  b.cable([[0,.01,-.031],[0,.042,-.031],[0,.049,-.018],[0,.049,.018],
    [0,.042,.031],[0,.01,.031]],.0073,light,'metal',25,9)
  for(const side of [-1,1])for(const end of [-1,1])
    b.rod([side*.026,.009,end*.039],[side*.026,.016,end*.039],.005,light,'metal',6)
}

export function tetherParts(){
  const parts=new Map<string,Build>()
  for(const [key,make] of [['Station hook',stationHook],['Waist hook',suitHook],
    ['Reel',reel],['Ring',tieDown]] as const){
    const b=new Build()
    make(b)
    parts.set(key,b)
  }
  return parts
}
