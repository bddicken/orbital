import {BufferGeometry,Float32BufferAttribute,Matrix4,Vector3} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build, type XYZ, Random, palette as p, TAU, X, Y, Z, outline} from './mesh'
import {handle,bolts} from './equipment'
import {loom} from './harness'
import {duct} from './textiles'
import {label} from './atlas'
import type {Room} from '../../src/station/layout'

const seal=0x803b28
const brass=0xd0ab53
const emerald=0x227048
const dull=0x798387
const light=0xdad9cc
const circle=(r:number,z:number)=>outline(r,r,z,1,64)

// An insulated pressure hatch. The blanket has a drawstring at the stem,
// a central release fitting and a visibly gathered perimeter.
function blanket(b:Build,r:Random,orange:boolean){
  const seed=r.f()*TAU
  const cloth=orange?0xe77a2b:0xe3dfd5
  const cover=new ParametricGeometry((u,v,out)=>{
    const a=u*TAU,d=.071+.355*(1-v)
    const ripple=.005*Math.sin(19*a+seed+v*6)+.003*Math.cos(35*a+Math.sin(13*v))+.004*Math.cos(54*a+seed+v*9)
    const z=.129+.07*Math.sin(Math.PI*Math.pow(v,.8))+.056*v+ripple*(1+.48*Math.cos(a*6))
    out.set(d*Math.cos(a),d*Math.sin(a),z)
  },112,15)
  b.piece(cover,new Matrix4(),cloth,'soft')
  b.hoop([0,0,.147],.417,.011,orange?0x9c4b1b:0xbdbbab,'soft',54)
  for(const radius of [.116,.358]){
    b.hoop([0,0,radius<.16?.212:.184],radius,.0032,orange?0xaf5920:0xd0caba,'soft',52)
  }
  b.disc([0,0,.181],.104,.082,p.alum,'metal',40)
  b.hoop([0,0,.223],.096,.012,p.bolt)
  b.disc([0,0,.23],.082,.024,p.dark,'rubber',36)
  b.disc([0,0,.246],.052,.019,p.gray,'metal',10)
  for(let j=0;j<6;j++){
    const a=j*TAU/6
    b.disc([.098*Math.sin(a),.098*Math.cos(a),.227],.011,.018,p.alum,'metal',6)
  }
  if(orange){
    // Tapered docking probe fairing and the open ribbed guide.
    const taper=[[.164,.198],[.161,.242],[.094,.308],[.093,.352],[.082,.381]]
    for(let i=0;i<taper.length-1;i++)b.strip(circle(taper[i][0],taper[i][1]),circle(taper[i+1][0],taper[i+1][1]),0xb6b4a8,'metal')
    for(let j=0;j<10;j++)b.at([0,0,0],()=>{
      b.box([0,.193,.243],[.039,.127,.058],0xbbbebd,'metal',.009)
      b.box([0,.216,.274],[.021,.083,.008],light,'paint')
      b.rod([0,.189,.211],[0,.189,.173],.023,0x676354,'metal',6)
    },[0,0,j*TAU/10])
    b.disc([0,0,.397],.08,.061,0x272627,'rubber',26)
    b.sphere([0,0,.436],[.068,.068,.032],0x252228,'rubber')
    b.hoop([0,0,.421],.079,.006,p.dark)
    b.disc([-.337,.09,.196],.052,.017,p.padded,'soft',12)
    b.disc([-.337,.09,.21],.016,.021,0x5a3c2f,'metal',6)
  }else{
    b.rod([0,0,.247],[.127,-.017,.294],.019,dull)
    b.rod([.127,-.017,.294],[.201,.002,.295],.023,p.black,'rubber')
    b.disc([0,0,.265],.042,.022,0x1d2024,'metal',12)
  }
}
export function russianPort(b:Build,r:Random,open:boolean,name:string,index=0,orange=false,gold=false){
  const flange=gold?brass:0xbabcb9
  const profile:[number,number,number][]=[
    [.652,.172,0x8f999a],[.63,.127,p.black],[.617,.11,flange],[.607,.093,flange],
    [.591,.093,p.gray],[.557,.102,flange],[.552,.12,p.dark],[.537,.122,seal],
    [.499,.113,seal],[.48,.078,p.alum],[.48,-.016,p.bolt],
  ]
  for(let i=0;i<profile.length-1;i++){
    const [a,z,color]=profile[i],[c,h]=profile[i+1]
    b.strip(circle(a,z),circle(c,h),color,color===p.black||color===seal?'rubber':'metal')
  }
  b.strip(circle(.637,-.015),circle(.638,.143),0x565b5c,'metal')
  b.hoop([0,0,.113],.516,.008,0x914939,'rubber',48)
  if(!open){
    b.disc([0,0,.05],.49,.085,0xc0c3bf,'paint',56)
    b.hoop([0,0,.118],.459,.036,light,'paint',56)
    b.hoop([0,0,.139],.451,.018,0xbec2c2,'metal',56)
    blanket(b,r,orange)
  }
  for(let i=0;i<12;i++)b.at([0,0,0],()=>{
    b.disc([.581,0,.103],.014,.014,p.bolt,'metal',8)
    b.disc([.58,0,.114],.009,.008,p.alum,'metal',6)
    b.disc([.571,.087,.102],.009,.007,0x50534c,'metal',6)
    if(i%3!==0){
      b.box([.598,0,.154],[.078,.115,.064],p.gray,'metal',.006)
      b.box([.576,0,.179],[.054,.096,.036],0x3e4347,'rubber')
      b.rod([.586,-.052,.198],[.586,.052,.198],.016,p.silver,'metal',10)
      b.disc([.614,.036,.189],.008,.007,light,'metal',6)
    }
    if(gold&&i%3===0){
      b.box([.578,0,.132],[.073,.122,.02],brass,'metal',.005)
      b.at([.578,0,.144],()=>b.decal([0,0,0],.086,.054,label('N'+(1+i),'#ceaf59','#372a1a',84,52)),[0,0,Math.PI*.5])
    }
  },[0,0,i*TAU/12])
  // Hinged latches and redundant latch wiring.
  for(const s of [-1,1]){
    handle(b,s*.545,.008,.146,.238,0x323638,true,.013)
    b.box([s*.623,0,.172],[.114,.139,.084],dull,'metal',.008)
    b.box([s*.646,0,.217],[.074,.105,.025],0x202628,'rubber')
    b.rod([s*.621,-.093,.226],[s*.621,.093,.226],.023,p.alum)
    b.rod([s*.624,.093,.225],[s*.613,.213,.213],.013,0x222828)
    b.cable([[s*.584,.004,.194],[s*.651,.133,.263],[s*.656,.221,.253],[s*.571,.288,.226],[s*.538,.405,.222]],.008,0xccc8b5,'soft',20)
    b.cable([[s*.594,-.05,.194],[s*.654,-.134,.25],[s*.597,-.311,.226],[s*.537,-.359,.203]],.006,p.black,'rubber',16)
  }
  b.box([0,.588,.162],[.325,.068,.043],p.dark,'metal',.006)
  b.decal([0,.588,.186],.303,.054,label(name,'#e6e2cf','#282b24',268,46))
  b.box([0,-.582,.146],[.104,.068,.052],dull,'metal')
  b.decal([0,-.581,.176],.084,.051,label(''+(401+index),'#efeeea','#202520',92,54))
}

// One sixth of a sphere from the circular flange to the four edges of a
// cube map face. Edge vertices coincide exactly with neighbouring panels.
export function sphericalFace(b:Build,r:Random,R:number,id:number,axis:Vector3){
  b.shell??={center:b.point([0,0,0]).toArray(),radius:R}
  const cols=64
  const start=Math.asin(.627/R)
  const ring=(v:number,depth=0,count=cols):XYZ[]=>Array.from({length:count},(_,i)=>{
    const a=i*TAU/count,c=Math.cos(a),s=Math.sin(a)
    const extent=Math.atan(1/Math.max(Math.abs(c),Math.abs(s)))
    const theta=start+(extent-start)*v
    const d=Math.sin(theta)*(R-depth)
    return [d*c,d*s,-Math.cos(theta)*(R-depth)]
  })
  // Separate finishes also keep the six light-map islands independent
  // when the exporter welds otherwise coincident edge vertices.
  const paint=[0xd1d1cd,0xcaccca,0xc2c6ca,0xd7d6d1,0xd2d1cd,0xcbccca][id]
  // The shell is curved in both directions. Flat, independently lit
  // quads let one triangle of a twisted quad pass the planar light-map
  // test while the other sampled the vertex field. Use one periodic
  // surface per finish and the inward radius as the exact shading normal.
  const skin=(first:number,last:number,metal:boolean)=>{
    const n=cols*2,positions:number[]=[],indices:number[]=[]
    for(let j=last;j>=first;j--){
      const row=positions.length/3
      for(const point of ring(j/18,0,n))positions.push(...point)
      if(j===first)break
      for(let i=0;i<n;i++){
        const a=row+i,c=row+(i+1)%n
        indices.push(a,c,c+n,a,c+n,a+n)
      }
    }
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(positions,3))
    g.setAttribute('normal',new Float32BufferAttribute(positions.map(v=>-v/R),3))
    g.setIndex(indices)
    b.piece(g,new Matrix4(),metal?0x737b7f:paint,metal?'metal':'paint')
  }
  skin(0,2,true)
  skin(2,18,false)
  for(const v of [1/9,5/9,1]){
    const outer=ring(v)
    for(let j=0;j<cols;j+=8)b.disc(outer[j+1],.011,.018,0x707375,'metal',6)
  }
  for(let j=0;j<cols;j+=8){
    const wire:XYZ[]=[]
    for(let k=0;k<6;k++)wire.push(ring(k/5,.006)[j])
    b.cable(wire,.003,0x737575,'rubber',6,4)
    const at=ring(.5,.008)[j+3]
    if(j%16===0){
      const n=new Vector3(...at).normalize().negate()
      b.face(at,n,Y,()=>{
        b.disc([0,0,.008],.059,.029,0x8b9490,'metal',16)
        b.disc([0,0,.029],.049,.023,0xb8bcb9,'paint',16)
        b.decal([0,0,.043],.04,.016,label(r.pick(['311','32','41','СБ']),'#fff9e3','#24201b',62,25))
      })
    }
  }
  // Each seam belongs to one panel. The two axial panels cover eight
  // edges and the two lateral panels finish the four top/bottom edges.
  const edge=ring(1,.012)
  for(const side of [0,1,2,3]){
    if(!axis.z&&!(axis.x&&side%2))continue
    const start=(side*2+7)*cols/8
    const run=Array.from({length:cols/4+1},(_,i)=>edge[(start+i)%cols])
    b.cable(run,.009,p.gray,'metal',20,6)
  }
}

function corner(b:Build,r:Random,origin:XYZ,normal:Vector3,number:number){
  const low=normal.y>0
  b.face(origin,normal,Z,()=>{
    b.box([0,0,.025],[.465,.413,.069],0x353e41,'metal',.027)
    b.box([0,0,.065],[.433,.38,.038],low?emerald:0xd3cfc1,'paint',.014)
    b.at([0,0,.085],()=>bolts(b,.194,.163,0))
    b.decal([.127,.038,.088],.084,.042,label(''+(110+number),'#f6f5eb','#1e211c',93,46))
    if(low){
      for(const y of [-.092,.092]){
        b.box([0,y,.092],[.07,.068,.019],0x30353a,'metal',.005)
        b.disc([0,y,.104],.021,.014,p.alum,'metal',10)
        b.rod([-.016,y,.118],[.016,y,.118],.007,p.dark)
      }
      b.box([0,.173,.123],[.32,.072,.075],light,'paint',.013)
      b.box([0,.176,.165],[.288,.064,.024],0xf1f5ff,'lamp',.009)
      b.diffuser([0,.176,.179],.28,.061,.416,[.898,.975,1])
    }else{
      for(const s of [-1,1]){
        b.box([s*.105,.065,.088],[.127,.114,.022],dull,'metal')
        b.disc([s*.105,.065,.107],.037,.024,0x252831,'rubber',10)
        b.disc([s*.105,.065,.121],.029,.015,0x737979,'metal',12)
        loom(b,r,[[s*.105,.065,.125],[s*.118,.046,.175],[s*.149,-.128,.18],[s*.246,-.142,.133],[s*.321,-.163,.067]],.024,3,light,false)
      }
      b.box([0,-.114,.105],[.186,.071,.031],p.gray,'metal',.007)
      b.box([0,-.114,.125],[.14,.048,.012],0xf7efe4,'lamp',.006)
      b.diffuser([0,-.114,.133],.133,.046,.316,[1,.943,.818])
    }
  })
}
export function prichal(b:Build,room:Room,r:Random){
  const R=1.284
  const span=room.length/2
  const names=['НАУКА','СОЮЗ МС-29','ПРИЧАЛ   I','ПРИЧАЛ   III','ПРИЧАЛ   II','ПРИЧАЛ   IV']
  for(const [id,axis] of [Z,Z.clone().negate(),X,X.clone().negate(),Y,Y.clone().negate()].entries()){
    b.face([0,0,0],axis,Math.abs(axis.y)>.99?Z:Y,()=>{
      sphericalFace(b,r,R,id,axis)
      b.at([0,0,-span],()=>russianPort(b,r,id===0,names[id],id,id===2,id===0||id===1))
    })
  }
  // Ventilation and instrumentation plugged in alongside the open
  // transfer hatch. Sleeves stay clear of the crew translation path.
  duct(b,[[.31,.199,-1.296],[.347,.287,-.916],[.591,.485,-.632],[.662,.66,-.333],[.502,.891,-.124],[.315,1.039,.06]],.072)
  duct(b,[[.316,1.024,.061],[.337,.939,.271],[.426,.856,.462],[.444,.556,.782],[.597,.38,.841]],.065,0xc8c9ca)
  b.sphere([.309,1.036,.069],[.115,.087,.132],p.dark,'metal')
  for(const s of [-1,1]){
    loom(b,r,[[s*.456,.36,-1.047],[s*.583,.365,-.932],[s*.704,.541,-.627],[s*.847,.534,-.211],[s*.938,.546,.049],[s*.809,.629,.296],[s*.673,.581,.672],[s*.579,.337,.957]],.035,4,p.padded)
    loom(b,r,[[s*.405,.526,-1.03],[s*.528,.657,-.836],[s*.641,.686,-.467],[s*.772,.673,-.254],[s*.752,.647,.018],[s*.859,.593,.166]],.027,2,p.gray)
    b.cable([[s*.48,-.384,-1.051],[s*.655,-.495,-.73],[s*.783,-.632,-.35],[s*.738,-.743,.328],[s*.645,-.546,.716],[s*.368,-.453,1.09]],.012,0xb3ae9a,'soft',30)
    b.rod([s*.635,-.608,.736],[s*.599,-.676,.302],.017,0x413e36)
    b.rod([s*.635,-.608,.737],[s*.716,-.699,.74],.015,dull)
    b.rod([s*.599,-.676,.302],[s*.679,-.858,.327],.015,dull)
  }
  let index=0
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
    const normal=new Vector3(-x,-y,-z).normalize()
    corner(b,r,normal.clone().multiplyScalar(-1.249).toArray(),normal,index++)
  }
}
