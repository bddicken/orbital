import {Build,type XYZ,type Paint} from '../mesh'
import {tile} from '../atlas'
import {cabins,modules,type RoomId} from '../../../src/station/layout'
import {cover,metal as m,screw} from './mechanical'
import {legend} from './markings'
import {webbing} from './restraints'
import {annulus} from './rings'
import {page} from './pages'

const pair=[-1,1]

// The same diagram can be clipped to a board or pinned inside a hatch.
// Derive all the connections from the traversable station.
export function orientation(room:RoomId){
  const site:Record<RoomId,[number,number]>={
    logistics:[121,107],kibo:[121,179],harmony:[309,179],columbus:[481,179],
    destiny:[309,263],unity:[309,351],quest:[429,351],crewlock:[542,351],
    tranquility:[148,351],leonardo:[136,266],bishop:[55,403],beam:[147,438],cupola:[227,399],
    zarya:[309,465],rassvet:[467,465],zvezda:[309,568],poisk:[122,568],nauka:[465,568],prichal:[465,648],
  }
  return tile('Cabin schematic '+room,452,566,c=>{
    c.scale(.75,.75)
    const ink='#262e35',blue='#175681',scarlet='#9a2920',green='#396455'
    c.fillStyle='#eeeae0';c.fillRect(0,0,602,754)
    c.fillStyle=ink;c.fillRect(17,18,568,39)
    c.font='bold 20px Helvetica';c.fillStyle='#f5f4ec';c.fillText('ISS    /    CREW  ORIENTATION',29,45)
    c.font='bold 15px Helvetica';c.fillText('1    /    1',520,44)
    c.textAlign='center'
    c.strokeStyle=ink;c.lineWidth=3
    for(const r of cabins){
      const [x,y]=site[r.id]
      for(const {destination} of r.openings){
        if(r.id>destination.id)continue
        const [u,v]=site[destination.id]
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
      }
    }
    for(const r of cabins){
      const [x,y]=site[r.id]
      const title=r.id==='crewlock'?'Crew lock':r.id==='logistics'?'Logistics':r.name
      const fg=r.id===room?scarlet:r.mark==='RU'?green:blue
      const w=Math.max(72,Math.min(129,title.length*10+12))
      c.fillStyle='#f4f3ed'
      c.strokeStyle=fg;c.lineWidth=2.15
      c.beginPath();c.roundRect(x-w/2,y-22,w,44,4);c.fill();c.stroke()
      c.fillStyle=fg
      c.font='bold 17px Helvetica';c.fillText(title,x,y-3,w-6)
      c.font='bold 13px Helvetica';c.fillText(r.code,x,y+15,w-6)
      if(r.id===room){
        c.beginPath();c.ellipse(x,y,w*.68,31,-.141,0,Math.PI*2);c.stroke()
      }
    }
    c.textAlign='left'
    c.font='15px Helvetica';c.fillStyle=ink
    c.fillText('HATCH CONNECTIONS',243,97)
    c.fillText('NOT TO SCALE',243,121)
    c.fillStyle=scarlet;c.font='bold 18px Helvetica'
    c.fillText('Location',41,658)
    c.fillText(modules[room].name,126,658)
    c.fillStyle=ink;c.fillRect(18,701,568,2)
    c.font='bold 15px Helvetica';c.fillText('INTERNAL PASSAGES',24,726)
    c.fillText('PORT     /     STARBOARD',389,726)
  })
}

export function pen(b:Build,p:XYZ,tint:Paint=m.black,angle=0,marker=false){
  b.at(p,()=>{
    const r=marker?.0078:.0049
    const part=(a:number,d:number,rad:number,t:Paint,metal=false)=>
      b.rod([a,0,0],[d,0,0],rad,t,metal?'metal':'paint',12)
    part(-.068,.071,r,marker?m.ceramic:0x3d3f43)
    part(-.067,-.019,r*1.17,tint)
    part(-.073,-.061,r*.944,tint)
    part(.064,.071,r*1.032,tint)
    part(-.024,-.019,r*1.187,marker?tint:m.silver,!marker)
    if(marker){
      part(.011,.026,r*1.018,tint)
      part(.029,.031,r*1.021,tint)
      b.box([-.043,.0005,r*1.318],[.037,.0044,.003],tint,'paint')
    }else{
      part(.029,.061,r*1.034,tint)
      b.rod([-.06,0,r],[-.057,0,r+.003],.0013,m.aluminum)
      b.rod([-.057,0,r+.003],[-.014,0,r+.003],.0013,m.aluminum)
    }
  },[0,0,angle])
}

export function notebook(b:Build,p:XYZ,room:RoomId){
  b.at(p,()=>{
    cover(b,[0,0,.004],.238,.292,.008,0x47637a,'rubber',.014)
    for(let i=0;i<5;i++){
      const cy=-i*.0011
      b.at([Math.sin(1.43*i)*.002,cy,.005+.001*i],()=>{
        b.box([0,0,0],[.217,.265,.0013],i%3===1?0xbbbdb3:m.tape,'soft')
        if(i===4)b.decal([0,0,.00114],.212,.261,orientation(room))
      },[0,0,Math.sin(4*i)*.019])
    }
    for(const k of [-1,0,1]){
      const x=k*.074
      b.box([x,.135,.012],[.026,.019,.017],m.iron,'metal',.003)
      b.disc([x,.122,.011],.0044,.003,m.seal,'rubber',10)
      b.cable([[x,.12,.011],[x,.12,.018],[x,.131,.023],[x,.146,.019],
        [x,.148,.004],[x,.136,.002]],.0022,m.silver,'metal',12)
    }
    for(const i of [-1,0,1]){
      const y=.074*i
      b.box([.11,y,.008],[.018,.037,.002],i===0?0xc66e3c:i===1?0x538b6b:0xd2bb56)
      b.at([.11,y,.00941],()=>legend(b,[0,0,0],.025,.01,['OPS','MAP','EVA'][i+1]),[0,0,Math.PI/2])
    }
  },[0,0,.018])
}

function tape(b:Build,p:XYZ,r:number,tint:Paint){
  b.at(p,()=>{
    annulus(b,[0,0,.026],r*.627,r*.547,.026,0xcca778,'soft',20)
    annulus(b,[0,0,.025],r,r*.627,.025,tint,'rubber',23)
    b.box([r*.9,.014,.012],[.029,.0041,.024],tint,'rubber')
  })
}

function tools(b:Build){
  const z=.011
  b.at([-.119,.007,z],()=>notebook(b,[0,0,0],'destiny'))
  cover(b,[.172,.076,z],.254,.125,.007,0x616252,'soft')
  for(let i=0;i<3;i++){
    const y=.078+(i-1)*.029
    pen(b,[.16,y,z+.009],i===0?0xa72d21:i===1?0x1a558b:m.black,0,i!==1)
    b.box([.113,y,z+.019],[.008,.031,.004],m.tape,'soft')
    b.box([.192,y,z+.0145],[.016,.032,.012],0xc4beb0,'soft')
  }
  webbing(b,[.192,.078,z+.021],.12,.017,Math.PI/2,m.ceramic,.001)
  tape(b,[.114,-.082,.006],.057,0xc6c6b7)
  tape(b,[.233,-.078,.006],.046,0x21252a)
  for(const x of [.114,.233]){
    b.disc([x,-.08,.018],.019,.026,m.iron,'rubber',9)
    b.box([x,-.08,.032],[.075,.016,.009],m.aluminum,'metal',.004)
    screw(b,x,-.08,.0365,.004)
  }
}

export function workShelf(b:Build,p:XYZ){
  b.at(p,()=>{
    const w=.686,h=.366
    for(const s of pair){
      b.box([.38*s,-.179,-.048],[.041,.052,.135],m.aluminum,'metal')
      b.rod([.351*s,-.188,.002],[.389*s,-.188,.002],.018,m.iron,'metal',11)
      b.rod([.351*s,-.188,.002],[.389*s,-.188,.002],.011,m.aluminum,'metal',12)
      for(const t of pair)screw(b,.379*s,-.179+t*.019,.02,.004)
    }
    b.part({name:'Work surface',pivot:[0,-.188,.002],axis:[1,0,0],angle:1.351,shift:[0,0,0],
      seconds:.83,labels:['Lower desk','Stow desk']},d=>{
      cover(d,[0,0,.004],w,h,.01,0x979999,'metal',.019)
      cover(d,[0,0,.009],w-.024,h-.022,.006,0xd1d3d0,'paint')
      for(const s of pair){
        d.rod([.293*s,-.188,.002],[.349*s,-.188,.002],.012,m.nickel,'metal',14)
        d.rod([.294*s,-.188,.002],[.314*s,-.188,.002],.016,m.aluminum,'metal',16)
        d.box([s*.241,.072,.012],[.061,.057,.006],m.deck,'soft')
        for(const t of pair)screw(d,s*.322,t*.163,.009,.0041)
      }
      d.box([0,.121,.015],[.11,.035,.011],m.nickel,'metal')
      webbing(d,[0,.121,.021],.093,.025,0,0x334658,.029)
      legend(d,[0,.078,.0094],.09,.021,'PULL')
      // Elastic bands across the leaf hold the day's plan and a pen.
      page(d,[-.155,.018,.0094],'timeline',{w:.168,angle:.012,hold:'none',curl:.006,spare:3})
      for(const y of [.085,-.055])d.box([-.155,y,.0152],[.214,.0075,.0024],0x2b2f34,'rubber')
      for(const y of [.085,-.055])for(const s of pair)d.box([-.155+s*.107,y,.0125],[.009,.0135,.0085],m.nickel,'metal')
      pen(d,[-.13,-.055,.0225],0x1b4a8c,0)
      for(const s of pair){
        d.box([.235,.03*s-.01,.0105],[.104,.0165,.003],0xb9b9b2,'soft')
        d.box([.02,.045*s,.0105],[.0165,.052,.003],0xb9b9b2,'soft')
      }
      legend(d,[-.227,-.152,.00948],.145,.0165,'WORK SURFACE')
      warningSticker(d)
      d.at([0,0,-.006],()=>{
        d.box([0,0,0],[w-.031,h-.021,.01],0xae8c57,'soft')
        tools(d)
      },[Math.PI,0,0])
    })
  })
}
function warningSticker(b:Build){
  b.box([.225,-.114,.01],[.132,.053,.002],0xd5c45b,'soft')
  legend(b,[.225,-.114,.0114],.121,.041,'NO STEP','yellow')
}
