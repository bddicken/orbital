import {modules,type RoomId} from '../../src/station/layout'
import {TAU,type Build,type XYZ} from '../interior/mesh'
import {tile} from './insignia'
import {alu,graphite,nylon,panel,rivet,steel,teflon} from './textile'

const {sin,cos,PI}=Math
const width=.1143,height=.0984,thickness=.0127

// A local orientation card for this simulation, using the locations of
// the installed pressure modules. Look down from zenith with +X up.
function overview(){
  return tile('USOS chart',458,394,g=>{
    const ink='#19232e',red='#aa272d',paper='#f4f1df'
    g.fillStyle=paper
    g.fillRect(0,0,458,394)
    const line=(x:number,y:number,a:number,b:number,weight=2,color=ink)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=color;g.lineWidth=weight;g.stroke()
    }
    const text=(s:string,x:number,y:number,size:number,color=ink,w=440)=>{
      g.font='bold '+size+'px Helvetica'
      g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,w)
    }
    g.fillStyle=ink;g.fillRect(32,12,329,43)
    text('ISS     •     USOS   OVERVIEW',196,35,23,paper,314)
    g.fillStyle=red;g.fillRect(358,12,86,43)
    text('EV 1',401,35,26,paper)
    line(33,348,444,348)
    text('ZENITH   VIEW',103,369,17)
    text('EMU   13',292,369,17)
    text('1  /  25',408,369,17)
    text('FWD',52,85,15)
    for(const sign of [1,-1])line(51,100,51+sign*8,113,3)
    line(51,100,51,139,4)
    text('PORT',52,172,13)
    text('STBD',426,177,13)
    // A light cross-hatched truss separates the forward and aft nodes.
    const ox=237,oy=220,k=11.2
    for(let j=0;j<15;j++){
      const x=72+j*22
      line(x,165,x+22,191,1.6,'#82827b');line(x,191,x+22,165,1.6,'#82827b')
    }
    for(const y of [165,191])line(72,y,402,y,2,'#686f75')
    const draw=(room:RoomId,label:string,d:number,lit=false)=>{
      const {center,axis,length}=modules[room]
      const x=ox+center.z*k,y=oy-center.x*k
      const w=Math.abs(axis.z)>.5?length*k:d,h=Math.abs(axis.x)>.5?length*k:d
      g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,Math.min(w,h)*.26)
      g.fillStyle=lit?red:paper;g.fill();g.lineWidth=2.6;g.strokeStyle=lit?red:ink;g.stroke()
      if(label)text(label,x,y+1,lit?16:15,lit?paper:ink,w-5)
    }
    line(ox,78,ox,308,13)
    line(ox-125,oy-123,ox+88,oy-123,14)
    line(ox-108,oy+50,ox+75,oy+50,12)
    line(ox-74,oy+16,ox-74,oy+87,12)
    draw('beam','',26)
    line(123,322,150,316)
    text('BEAM',96,323,15)
    draw('bishop','',21)
    draw('leonardo','PMM',36)
    draw('kibo','',39)
    draw('logistics','ELM',35)
    text('JEM',174,98,15)
    draw('columbus','COL',39)
    draw('harmony','N2',46)
    draw('destiny','LAB',45)
    draw('tranquility','N3',44)
    draw('unity','N1',46)
    draw('quest','A/L',30,true)
    draw('crewlock','',23,true)
    line(315,270,343,249,3,red)
    text('QUEST',386,234,20,red)
    text('AIRLOCK',386,254,15,red)
    text('FGB',ox,325,15)
  })
}

function index(label:string,tint:string){
  return tile('index '+label,49,73,g=>{
    g.fillStyle=tint;g.fillRect(0,0,49,73)
    g.translate(24.5,36.5);g.rotate(PI/2)
    g.fillStyle='#242321';g.font='bold 23px Helvetica'
    g.textAlign='center';g.textBaseline='middle'
    g.fillText(label,0,-1,65)
  })
}

// The expansion band gathers its cloth sleeve under the aluminium plate.
// Vary both the height and phase of each pleat around the wrist.
function band(b:Build){
  const profile=[[.072,-.014],[.09,-.014],[.094,-.012],[.094,-.01],[.095,0],[.094,.01],[.094,.012],[.09,.014],[.072,.014]]
  const rows=profile.map(([r,z])=>Array.from({length:120},(_,j):XYZ=>{
    const a=j*TAU/120
    const crease=cos(33*a+z*31+1.32*sin(5*a))
    const radius=r+.002*cos(a*5)+(.003+.001*sin(7*a))*crease
    return [radius*cos(a),radius*sin(a),.145+z+.0014*sin(5*a)]
  }))
  b.loft(rows,i=>i===2||i===5?nylon:teflon)
}

const tabs=[
  ['EMU','#d9cd9e'],['COMM','#bdc7c3'],['PWR','#e4d6b6'],
  ['TOOLS','#c6d1da'],['SAFER','#e4af96'],
] as const

function leaves(b:Build){
  const base=.0125,pitch=thickness/25
  const h=height/2,w=width/2
  // A slight fan exposes the edges of individual cards when the hand
  // turns. Each fifth leaf carries a stepped tab in the thumb margin.
  for(let i=0;i<24;i++){
    const z=base+(i+.5)*pitch
    const shade=[0xe1ddcd,0xf4efda,0xdcdacc,0xeeeada][i%4]
    b.box([.00039*sin(2*i),.00062*cos(i*7),z],[width,height,pitch],shade,'soft')
    if(i%5!==0)continue
    const k=4-i/5,[label,tint]=tabs[k],y=(2-k)*.0195
    const corners:XYZ[]=[
      [w-.001,y-.00932,z+pitch],[w+.0127,y-.00932,z+pitch],
      [w+.0127,y+.00932,z+pitch],[w-.001,y+.00932,z+pitch],
    ]
    const back=corners.map(([x,y]):XYZ=>[x,y,z-pitch*.7])
    b.quad(corners[0],corners[1],corners[2],corners[3],0xffffff,'print',index(label,tint))
    b.quad(back[3],back[2],back[1],back[0],shade,'soft')
    for(let j=0;j<4;j++){
      const next=(j+1)%4
      b.quad(back[j],back[next],corners[next],corners[j],shade,'soft')
    }
  }
  // Curl the free corners gently away from the leaf below. Continue
  // the printed surface over the edge so it is solid even in profile.
  const n=12
  const sheet=(u:number,v:number):XYZ=>[(u-.5)*width,(v-.5)*height,
    base+thickness+u*u*(.00044+.00146*(2*v-1)**4)]
  panel(b,n,n,sheet,0xffffff,'print',overview())
  const rim=(u:number,v:number,du:number,dv:number)=>{
    for(let j=0;j<n;j++){
      const p=sheet(u+du*j/n,v+dv*j/n),q=sheet(u+du*(j+1)/n,v+dv*(j+1)/n)
      const z=base+thickness-pitch*1.3
      b.quad([p[0],p[1],z],[q[0],q[1],z],q,p,teflon,'soft')
    }
  }
  rim(0,0,1,0);rim(1,0,0,1);rim(1,1,-1,0);rim(0,1,0,-1)

  const turns=15,steps=turns*12
  const spring=Array.from({length:steps+1},(_,i):XYZ=>{
    const a=i/steps*turns*TAU
    return [-w+.00067+.00885*cos(a),(h-.0035)*(2*i/steps-1),base+.00635+.00885*sin(a)]
  })
  b.cable(spring,.00071,steel,'metal',steps,5)
}

// JSC-20466, C-41/42. The binding runs up the left edge and the page
// tops point toward the glove. Cant the bracket toward the helmet.
export function checklist(b:Build){
  band(b)
  b.at([.011,.093,.145],()=>b.at([0,0,0],()=>{
    b.box([0,0,.001],[.085,.061,.014],graphite,'rubber',.004)
    b.box([0,0,.0085],[.111,.071,.004],steel,'metal',.002)
    b.box([0,0,.011],[.116,.099,.003],alu,'metal',.001)
    for(const side of [-1,1]){
      b.box([-.058,.031*side,.008],[.016,.014,.0037],alu,'metal',.001)
      rivet(b,[-.063,.031*side,.01],.00245)
    }
    leaves(b)
  },[-PI/2,0,0]),[.13,0,-.124])
}
