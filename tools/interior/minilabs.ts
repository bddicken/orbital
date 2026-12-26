import {Vector3} from 'three'
import {Build,type XYZ,Random,palette as p,TAU,X,Y,Z,outline} from './mesh'
import {bag,bolts,fan,vent,handle} from './equipment'
import {russianPort} from './docking'
import {label,listCard} from './atlas'
import {russianControls as controls} from './fittings/controls'
import {loom,coiled,terminal,serviceLoop} from './harness'
import {ratchet} from './textiles'
import {orlan} from './orlan'
import {poiskHatchZ,type Room} from '../../src/station/layout'

const steel=0xadaca4,lining=0xd5ceaf,green=0x7c8e83
const cone=(z:number)=>1.123-.278*Math.max(0,(Math.abs(z)-.812)/.853)**2
const circle=(r:number,z:number)=>outline(r,r,z,1,64)

// Poisk has two inward-opening, metre-wide EVA hatches. The central
// observation panes look out along the actual normals of the MRM-2 model.
function evaPanel(b:Build,r:Random,side:number){
  const ring=circle
  const bands:[number,number,number][]=[
    [.612,-.011,0x666c6a],[.586,.023,steel],[.557,.027,0x303430],[.529,.023,0x6d4937],[.508,.039,0x929182],
    [.493,.064,0x617d87],[.386,.064,0x67838b],[.312,.078,0x617f8b],[.241,.081,0x928c7c],[.231,.101,p.alum],
    [.216,.116,0x2d3a3a],[.189,.108,p.alum],[.179,.096,0x332821],[.163,.061,0x343233],[.153,-.106,0x5e5a48],
  ]
  for(let i=0;i<bands.length-1;i++){
    const [u,z,c]=bands[i],[v,k]=bands[i+1]
    b.strip(ring(u,z),ring(v,k),c,i>=5&&i<8?'paint':'metal')
  }
  b.disc([0,0,-.109],.153,.006,0xabc5d7,'window',48)
  b.hoop([0,0,.096],.229,.009,0x64625e)
  for(let j=0;j<18;j++)b.at([0,0,0],()=>{
    b.disc([0,.203,.113],.007,.009,0x55534d,'metal',6)
    b.disc([0,.565,.029],.01,.009,p.bolt,'metal',6)
    if(j%3===0){
      b.box([0,.505,.078],[.125,.118,.031],0x68665c,'metal',.007)
      b.box([0,.531,.119],[.09,.062,.057],p.alum,'metal',.012)
      b.rod([-.068,.536,.145],[.068,.536,.145],.014,0x393930)
      b.box([0,.466,.116],[.034,.098,.023],steel,'metal')
    }
  },[0,0,j*TAU/18])
  for(const k of [-1,1]){
    const x=k*.356
    b.box([x,0,.093],[.094,.279,.062],0x526467,'paint',.013)
    handle(b,x,-.006,.135,.245,k===1?0x4f3429:0x292e2e,true,.018)
    b.box([k*.112,-.296,.086],[.158,.078,.017],0x6e826d)
    b.decal([k*.112,-.296,.097],.15,.064,label(k===1?'ЗАКРЫТО':'ЛЮК  '+(side===1?1:2),'#eeeadd','#252526',122,48))
  }
  b.box([0,.364,.091],[.331,.032,.034],0xa2946d,'metal',.006)
  b.box([0,.297,.087],[.341,.08,.016],0x4e6161,'paint',.009)
  b.decal([0,.294,.099],.332,.064,label('ВЫХОД  /  EVA','#e2dfcb','#4a3025',221,41))
  b.box([.45,-.213,.076],[.187,.147,.097],steel,'metal',.011)
  controls(b,[.45,-.213,.126],.16,.112,4)
  terminal(b,[-.386,.188,.08],.024)
  b.box([-.688,-.096,.004],[.089,.119,.178],0x8a8676,'metal',.009)
  b.disc([-.688,-.096,.099],.031,.024,p.bolt,'metal',8)
  loom(b,r,[[-.386,.188,.139],[-.459,.204,.179],[-.507,.156,.166],[-.554,.071,.137],[-.631,0,.134],[-.688,-.096,.098]],.022,3,p.black)
}

function shell(b:Build,r:Random,room:Room,side:number,wall:boolean){
  const half=room.length*.5
  const inward=(wall?X:Y).clone().multiplyScalar(-side)
  b.face([0,0,0],inward,wall?Y:X,()=>{
    const x0=wall?side*poiskHatchZ:0
    const steps=96
    const profile=(u:number):XYZ[]=>Array.from({length:steps},(_,i)=>{
      const a=TAU*i/steps,c=Math.cos(a),s=Math.sin(a)
      const edge=1/Math.max(Math.abs(c),Math.abs(s))
      const xi=wall?x0+.572*c:.004*c
      const arc=wall?Math.asin(s*.572/cone(xi)):s*.003
      const x=xi+(half*c*edge-xi)*u
      const y=arc+(s*Math.PI*.25*edge-arc)*u
      const radius=cone(x)
      return [x,radius*Math.sin(y),-radius*Math.cos(y)]
    })
    // Seams follow the corners, where the four quilted panels meet.
    b.lining(Array.from({length:19},(_,i)=>profile(1-i/18)),wall?lining:side===1?0xc4b792:0xe0d8bd,'soft',
      {cuts:[12,36,60,84]})
    if(wall){
      b.strip(profile(0),outline(.607,.607,-1.116,1,steps,x0,0),0x8f8e80,'metal')
      b.at([x0,0,-1.119],()=>evaPanel(b,r,side))
    }else b.disc([0,0,-1.12],.016,.008,lining,'soft',10)
  })
}

function closure(b:Build,r:Random,room:Room,side:number){
  const poisk=room.id==='poisk',start=side<0
  const end=room.length*.5*side
  const name=start?(poisk?'ЗВЕЗДА':'ЗАРЯ'):(poisk?'ПРОГРЕСС 96':'ПРОГРЕСС 97')
  b.face([0,0,end],Z.clone().multiplyScalar(-side),Y,()=>{
    const rim=poisk?.867:.904
    b.strip(circle(rim,-.011),circle(.608,0),poisk?0xbdaf88:0x9ea6a2)
    b.hoop([0,0,.029],rim-.049,.018,steel,'metal',44)
    b.hoop([0,0,.036],.693,.041,start?0xc27a29:0x434949,'soft',54)
    russianPort(b,r,start,name,0,!start&&!poisk,start)
    for(const t of [-1,1]){
      b.box([t*.407,.609,.084],[.223,.116,.125],0xb9b7a6,'metal',.015)
      b.box([t*.407,.609,.149],[.187,.091,.017],0xfff8ed,'lamp',.005)
      b.diffuser([t*.407,.609,.159],.18,.086,poisk?.739:.415,poisk?[1,.953,.846]:[.968,.99,1])
      handle(b,t*.749,-.007,.07,.327,p.bolt,true)
    }
  })
}

export function poisk(b:Build,room:Room,r:Random){
  for(const s of [-1,1]){
    shell(b,r,room,s,true)
    shell(b,r,room,s,false)
    closure(b,r,room,s)
    const x=s*.569,y=.824
    const n=new Vector3(-x,-y,-.126).normalize()
    for(const y of [-1,1]){
      const path:XYZ[]=[]
      for(let k=0;k<=18;k++){
        const a=(k/18-.5)*1.32
        path.push([s*1.04*Math.cos(a),1.04*Math.sin(a),poiskHatchZ+y*(.699+.034*Math.cos(a*3))])
      }
      b.cable(path,.023,y>0?0xa2884e:p.silver,'metal',30,9)
      loom(b,r,path.map(([x,y,z])=>[x*.978,y*.978,z+.052]),.035,4,p.padded)
    }
    // Each empty suit is tied to a pair of temporary support rods.
    b.face([x,y,.274],n,Z,()=>{
      for(const u of [-1,1]){
        b.rod([u*.189,-.779,-.023],[u*.189,.743,-.023],.017,steel)
        for(const v of [-1,1])b.rod([u*.189,v*.624,-.112],[u*.189,v*.624,.076],.016,p.bolt)
      }
      b.at([0,0,.13],()=>orlan(b,r,s),[.021,s*.069,s*.053])
      b.cable([[-.18,.71,-.024],[0,.627,.068],[.224,.59,.157],[.26,.322,.141],[.189,.076,.098]],.024,0xa6a298,'soft',19)
    })
    b.face([s*.6,-.829,.269],new Vector3(-s*.6,.829,0).normalize(),Z,()=>{
      b.box([0,.241,-.029],[.531,1.65,.14],0xb9ae8b,'paint',.041)
      b.box([0,.351,.039],[.506,.69,.113],0x9b9a85,'metal',.012)
      controls(b,[0,.353,.099],.48,.591,s===1?5:3)
      serviceLoop(b,r,-.177,.257,.104,.241,1,2)
      coiled(b,r,[.108,-.211,.096],.126,p.padded,6)
      b.box([0,-.63,.047],[.467,.098,.127],p.alum,'metal',.012)
      b.box([0,-.63,.118],[.414,.074,.018],0xfff4e8,'lamp',.005)
      b.diffuser([0,-.63,.129],.403,.067,.934,[1,.942,.843])
      b.rod([s*.273,-1.257,.092],[s*.273,.889,.092],.016,0xc89034)
    })
    const points:XYZ[]=[]
    for(let k=0;k<10;k++){
      const z=k/9*2.93-1.466
      points.push([s*.681*cone(z),-.66*cone(z)+r.range(-.029,.029),z])
    }
    loom(b,r,points,.042,4,0x92805c)
    b.face([s*.947,0,.897],X.clone().multiplyScalar(-s),Y,()=>{
      bag(b,r,[0,.011,0],.693,.542,.285,.067*s)
      ratchet(b,[[-.347,.056,-.057],[-.27,.053,.279],[.069,.012,.305],[.281,.024,.281],[.351,.019,-.061]],.038,0x6e6c60,true,.723)
      handle(b,0,-.338,.069,.573,p.gray)
    })
  }
  b.face([0,-1.02,.193],Y,Z,()=>{
    b.box([0,0,-.037],[.893,2.321,.145],0xc3b89e,'soft',.042)
    b.box([0,-.175,.072],[.613,.557,.137],0xc5bfaf,'paint',.011)
    controls(b,[0,-.113,.144],.574,.371,4)
    b.decal([0,-.361,.144],.387,.067,label('ПОИСК  /  MRM2','#283e46','#f0ecdb'))
    for(const s of [-1,1])fan(b,.172*s,.537,.046,.109)
    b.rod([0,-1.248,.081],[0,-.51,.081],.026,p.alum)
  })
  b.face([0,1.067,.083],Y.clone().negate(),Z,()=>{
    for(const x of [-.131,.131]){
      b.rod([x,-1.233,.12],[x,1.31,.12],.016,p.alum)
      for(let k=-2;k<=2;k++)b.box([x,k*.48,.074],[.041,.043,.183],0x8e866b,'metal')
    }
    b.box([0,.742,.069],[.331,.29,.166],0x968c76,'metal',.017)
    fan(b,0,.74,.159,.092)
    b.box([0,.417,.12],[.294,.123,.141],steel,'metal',.009)
    b.box([0,.417,.195],[.244,.079,.021],0xfff7df,'lamp',.005)
    b.diffuser([0,.417,.207],.231,.069,.894,[1,.925,.812])
    coiled(b,r,[0,-.299,.128],.124,p.padded,5)
    loom(b,r,[[-.093,-.867,.087],[-.142,-.483,.198],[-.124,.114,.157],[-.185,.46,.126],[-.143,1.032,.161]],.031,3,p.black)
  })
}

function stowBlanket(b:Build,r:Random,w:number,h:number,depth:number){
  const seed=r.range(0,TAU)
  const rows:XYZ[][]=[]
  for(let j=0;j<=39;j++){
    const v=Math.PI*(j+.002)/39.01
    const next:XYZ[]=[]
    for(let i=0;i<60;i++){
      const a=i*TAU/60
      const fold=(.025*Math.cos(5*a+Math.cos(v*6)+seed)+.018*Math.sin(v*14+a*3+2)+
        .014*Math.cos(11*a+Math.sin(3*v))+r.range(-.004,.004))*Math.sin(v)
      const d=Math.sin(v)**.72
      const x=(d*w*.49+fold)*Math.cos(a)
      const z=(d*depth*.51+fold)*Math.sin(a)
      next.push([x,Math.cos(v)*h*.5+.5*fold,z+depth*.267])
    }
    rows.push(next)
  }
  b.loft(rows,0xeee9d8)
  for(const s of [-1,1])b.cable([[s*w*.321,h*.342,.011],[s*.126,h*.228,.098],[s*.113,.012,.164],[s*.132,-.119,.151],[s*.156,-.158,.003]],.011,p.padded,'soft',13)
}
function locker(b:Build,w:number,h:number,num:number,shade:number){
  b.box([0,0,-.018],[w+.003,h,.041],0x776f51,'metal')
  b.box([0,0,.021],[w-.008,h-.009,.043],shade,'paint',.008)
  const x=w*.5,y=h*.5
  for(const s of [-1,1]){
    const u=(x-.038)*s
    b.box([u,.111*h,.046],[.043,.079,.009],0x9e9986,'metal',.003)
    for(const t of [-1,1]){
      b.disc([u,.111*h+t*.024,.055],.006,.007,p.bolt,'metal',6)
      b.disc([u,t*(y-.036),.044],.007,.007,0x4e4938,'metal',8)
    }
    b.box([u,.111*h,.055],[.019,.023,.013],0x625d4c,'metal')
    b.box([w*.044*s,-.093,.047],[.018,.021,.007],0x4a4636)
  }
  const tall=h>.629
  const ny=tall?h*.36:h*.241
  b.box([0,ny,.046],[.105,.064,.009],0xb0a580,'metal')
  b.decal([0,ny,.053],.089,.045,label(''+num,'#d3c292','#332e22',93,46))
  if(tall)for(const s of [-1,1]){
    b.rod([s*w*.231,-h*.404,.054],[s*w*.231,h*.395,.054],.0075,0xf3ecd6,'soft',7)
    for(const t of [-1,1])b.box([s*w*.231,t*.389*h,.052],[.023,.036,.018],0x89795b,'metal')
  }
}

export function rassvet(b:Build,room:Room,r:Random){
  const half=room.length/2,start=-half+.293,end=half-.283
  const mid=(start+end)*.5,len=end-start
  const width=.766,bottom=.927,top=.941
  // Panel boundaries trace a clipped cylinder, with chamfered upper
  // faces carrying paired rectangular area lamps.
  const boundary=(z:number):XYZ[]=>[[.427,top,z],[-.427,top,z],[-width,.562,z],[-width,-.685,z],[-.525,-bottom,z],[.525,-bottom,z],[width,-.685,z],[width,.562,z]]
  b.strip(boundary(end),boundary(start),0xb5ab85)
  for(const s of [-1,1]){
    const z=s>0?end:start
    const edge=boundary(z)
    const next:XYZ[]=[]
    for(let j=0;j<8;j++){
      const v=new Vector3(...edge[j])
      v.z=0
      v.setLength(.862)
      v.z=s*half
      next.push(v.toArray())
    }
    b.strip(edge,next,0xcac1a0,'paint')
    closure(b,r,room,s)
    b.face([s*width,0,mid],X.clone().multiplyScalar(-s),Y,()=>{
      const count=7,dx=len/count
      for(let i=0;i<count;i++){
        const x=s*((i+.5)*dx-len/2)
        for(let row=0;row<2;row++){
          const shade=r.pick([0xd6c7a2,0xd6c697,0xd8ccaa,0xd8c394,0xcbb88d])
          b.at([x,row===1?.355:-.268,0],()=>locker(b,dx,row===1?.415:.831,(s>0?401:261)+row*10+i,shade))
        }
        if(i%4===2)handle(b,x,-.118,.064,.405,0x514f43,true)
        if(i===0||i===4){
          b.at([x,.285,.061],()=>{
            if(s<0){
              const color=i===4?0x468677:0x48424a
              b.box([0,0,.069],[.444,.35,.173],color,'soft',.058)
              b.box([0,0,.146],[.399,.327,.057],color,'soft',.026)
              for(const t of [-1,1])b.box([t*.131,0,.168],[.019,.324,.024],p.black,'rubber')
              b.cable([[-.22,.047,.088],[-.153,.071,.12],[0,.093,.096],[.133,.076,.11],[.23,.026,.068]],.009,p.black,'rubber',12,5)
            }else{
              stowBlanket(b,r,.431,.467,.243)
              b.rod([0,.041,-.02],[0,.016,.081],.026,p.white)
            }
          },[.069,.091,s*.113])
        }
      }
      if(s<0){
        b.box([-.34,-.47,.082],[.216,.279,.058],0x777665,'soft',.013)
        b.at([-.34,-.473,.115],()=>{
          b.decal([0,0,.002],.206,.268,listCard('station'))
          b.box([0,.112,.01],[.083,.046,.016],p.bolt,'metal')
        },[0,.026,-.104])
        coiled(b,r,[.771,.235,.092],.122,p.black,5)
      }
    })
    // One shared diagonal supports both the covers and the luminaires.
    b.face([s*.597,.752,mid],new Vector3(-s*.379,-.339,0).normalize(),Z,()=>{
      for(let i=0;i<6;i++){
        const y=(i-2.5)*len/6
        b.box([0,y,.02],[.489,len/6-.012,.044],0xc8ba97,'paint',.007)
        b.at([0,y,.043],()=>bolts(b,.203,len/12-.053,0))
        if(i%2===0){
          b.box([0,y,.056],[.304,.461,.058],0xa39d82,'metal',.009)
          b.box([0,y,.097],[.271,.409,.046],0xece2bd,'paint',.009)
          b.box([0,y,.124],[.209,.347,.039],0xfff3d2,'lamp',.012)
          b.diffuser([0,y,.145],.198,.332,1.006,[1,.953,.814])
        }else if(i===3){
          loom(b,r,[[-.06,-.319,.052],[-.091,-.207,.103],[-.156,-.023,.139],[-.158,.71,.112],[-.19,1.224,.031]],.022,2,p.black)
        }
      }
      b.rod([-.192,-len/2,.08],[-.192,len/2,.08],.013,0x9c977e)
    })
  }
  for(const s of [-1,1]){
    b.face([0,s>0?top:-bottom,mid],Y.clone().multiplyScalar(-s),Z,()=>{
      for(let i=0;i<7;i++){
        const y=(i-3)*len/7,w=s>0?.848:1.035
        b.box([0,y,.027],[w,len/7-.012,.056],s>0?0xc5b992:0xa29e8d,'paint',.007)
        b.box([0,y,.064],[w-.067,len/7-.053,.021],s>0?0xd1c5a4:0xbab098,'paint')
        b.at([0,y,.076],()=>bolts(b,w*.398,.218,0))
        if(i%3===0&&s>0)vent(b,0,y,.079,.373,.211,12)
      }
    })
  }
  b.face([0,-bottom,.024],Y,Z,()=>{
    b.box([0,0,.184],[1.037,3.688,.24],0x8e856e,'metal',.022)
    for(let i=0;i<4;i++){
      const y=(i-1.5)*.911
      b.box([0,y,.311],[.986,.892,.049],0xdfd8bf,'paint',.014)
      b.at([0,y,.337],()=>bolts(b,.421,.385,0))
      if(i===1){
        b.box([0,y,.393],[.814,.576,.127],0xa7ab9d,'metal',.011)
        controls(b,[-.099,y,.458],.513,.378,2)
        serviceLoop(b,r,.229,y-.097,.465,.131,1,2)
        b.decal([-.146,y-.241,.462],.469,.059,label('МАЛЫЙ МОДУЛЬ   •   МИМ-1','#e1ddc7','#262720',312,39))
      }else if(i===2){
        bag(b,r,[-.171,y,.344],.55,.613,.211,-.132)
      }
    }
    for(let k=0;k<3;k++){
      const y=.061*k
      const x=.032*k
      const path:XYZ[]=[[.305+x,-.584+y,.462],[.364,-.196,.551],[.26+x,.177,.647],[.344,.494,.492],[.474,.514+x,.591],[.632,.481,.735+y]]
      b.cable(path,k===0?.008:.005,k===1?p.gray:p.white,'rubber',39)
      terminal(b,[.304+x,-.581+y,.459],.017)
      b.box([.646,.481,.8],[.048,.11,.268],green,'metal',.008)
    }
    for(const s of [-1,1])b.rod([s*.466,-1.77,.355],[s*.466,1.776,.355],.016,0x8d805e)
  })
}
