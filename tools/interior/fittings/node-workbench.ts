import {Build,Random,TAU,type XYZ} from '../mesh'
import {cover,led,metal as m,screw} from './mechanical'
import {annulus,turned} from './rings'
import {hole,polygon,stamp} from './punch'
import {pad,webbing} from './restraints'
import {line,loops} from './lines'
import {port,toggle} from './ports'
import {driver,pliers,spanner} from './hand-tools'
import {pen} from './stationery'
import {scissors} from './tool-board'
import {packet} from './packet'
import {rail,printed} from './node-panel'
import {tapeNote} from './node-stowage'
import {write} from './thread'

const pair=[-1,1],anodize=0x1f5f93,navy=0x21456f

/** Pens, markers and small bins on two strips of hook tape. */
export function penBoard(b:Build,p:XYZ){
  b.at(p,()=>{
    for(const y of [.052,-.052]){
      cover(b,[0,y,.005],.63,.052,.005,navy,'soft',.004)
      b.detail(()=>{for(const s of pair)for(const t of pair)screw(b,s*.306,y+t*.016,.0045,.003)})
    }
    const r=new Random(9041),inks=[0xb7332a,0x1c5d97,0x18191c,0x2c7a45,0xcf7a22,0x1c5d97,0x18191c,0xb7332a]
    for(let i=0;i<8;i++){
      const x=-.29+.0345*i,y=.002+r.range(-.008,.008)
      pen(b,[x,y,.0175],inks[i],-Math.PI/2+r.range(-.05,.05),i%3===1)
      for(const s of pair)b.box([x,y+s*.043,.0105],[.013,.017,.011],0xcfc9b8,'soft',.002)
    }
    scissors(b,[.012,-.022,.012],.06)
    // Folded fabric bins with their contents standing proud of the lip.
    for(const [i,name] of ['HOOK','LOOP','WIPES'].entries()){
      b.at([.098+i*.088,0,.006],()=>{
        const w=.078,h=.09,lip=.052
        cover(b,[0,0,.006],w,h,.006,0x3d6f9f,'soft',.006)
        b.loft([[[-w/2,-h/2,.004],[w/2,-h/2,.004],[w/2,-h/2,.03],[-w/2,-h/2,.03]],
          [[-w/2,-.01,.004],[w/2,-.01,.004],[w/2-.002,-.01,lip],[-w/2+.002,-.01,lip]],
          [[-w/2,.016,.004],[w/2,.016,.004],[w/2-.004,.016,lip+.004],[-w/2+.004,.016,lip+.004]]].map(ring=>ring.toReversed()) as XYZ[][],0x3d6f9f,'soft')
        b.box([0,-.024,.045],[.052,.024,.002],0xe8e5da,'soft',.0008)
        b.detail(()=>write(b,[0,-.024,.0467],.0115,name,printed,{lift:.0002,slant:.5}))
        for(let k=0;k<(i===2?1:4);k++){
          if(i===2)b.box([0,.026,.024],[.062,.05,.03],0xd8dcd9,'soft',.009)
          else b.at([(k-1.5)*.0165,.027+.003*Math.sin(k*3),.022+.004*(k%2)],()=>b.box([0,0,0],[.0125,.045,.026],i?0xc9c2ac:k%2?0x202327:0xd9d3c1,'soft',.003),[0,0,.05*Math.sin(k*5)])
        }
      })
    }
  })
}

/** Clear bags of small parts, clipped side by side under a rail. */
export function partsBags(b:Build,p:XYZ,width:number){
  b.at(p,()=>{
    rail(b,[0,.075,0],width,false)
    const r=new Random(377)
    const kinds=[(d:Build)=>{for(let i=0;i<9;i++)d.at([r.range(-.034,.034),r.range(-.05,.015),r.range(-.003,.004)],()=>{d.disc([0,0,0],.0065,.007,m.nickel,'metal',6);d.disc([0,0,.006],.0034,.012,m.silver,'metal',10)},[r.range(-1,1),r.range(-1,1),0])},
      (d:Build)=>{for(let i=0;i<5;i++)d.cable([[-.036,-.045+i*.016,.002],[-.01,-.038+i*.016,.006*(i%2)],[.036,-.047+i*.017,.001]],.0034,[0x20242a,0xd6d1c2,0x8e3126,0x255f8d,0x20242a][i],'rubber',8,6)},
      (d:Build)=>{for(let i=0;i<4;i++)d.at([(i-1.5)*.019,-.018,0],()=>{d.disc([0,0,0],.0085,.016,[0xb58a35,0x31353a,0xb58a35,0x8e9496][i],'metal',14)},[Math.PI/2,0,0])},
      (d:Build)=>{d.box([0,-.02,0],[.062,.07,.014],0x23272c,'polymer',.004);d.box([0,-.005,.008],[.044,.022,.002],0x7d8d86,'polymer')}]
    for(let i=0;i<4;i++){
      const x=(i-1.5)*width*.225
      b.at([x,-.022,.036],()=>{
        packet(b,.112,.152,['FASTENERS','LEADS','FITTINGS','METER'][i],kinds[i],i*2.1)
        for(const s of pair)b.cable([[s*.03,.066,.001],[s*.03,.088,.006],[s*.03,.107,.018],[s*.03,.098,.034],[s*.03,.07,.008]],.0016,0xe6e2d4,'soft',12,5)
      },[-.09-.03*(i%2),.06*Math.sin(i*2),.035*Math.sin(i*4)])
    }
  })
}

function vise(b:Build,p:XYZ){
  b.at(p,()=>{
    b.disc([0,0,.006],.034,.012,m.gun,'metal',26)
    b.sphere([0,0,.024],[.019,.019,.018],m.nickel,'metal')
    b.box([0,-.021,.047],[.062,.014,.036],0x2b5d84,'metal',.004)
    b.box([0,.017,.047],[.062,.014,.036],0x2b5d84,'metal',.004)
    for(const s of pair){
      b.rod([s*.019,-.028,.043],[s*.019,.038,.043],.0036,m.silver,'metal',12)
      b.box([0,s*.0085-.002,.054],[.06,.0024,.02],0xb7bab7,'machined')
    }
    b.rod([0,.022,.043],[0,.056,.043],.0056,m.silver,'metal',14)
    b.rod([-.025,.054,.043],[.025,.054,.043],.0028,m.nickel,'metal',10)
    for(const s of pair)b.sphere([s*.026,.054,.043],[.0045,.0045,.0045],m.nickel,'metal')
  })
}

/** The folding aluminium work table, drawn with its top facing local +z. */
export function workTable(b:Build,p:XYZ,w:number,d:number){
  b.at(p,()=>{
    const top=polygon([[w/2-.02,d/2],[-w/2+.02,d/2],[-w/2,d/2-.02],[-w/2,-d/2+.02],[-w/2+.02,-d/2],[w/2-.02,-d/2],[w/2,-d/2+.02],[w/2,d/2-.02]])
    for(let i=0;i<4;i++)for(const s of pair)hole(top,(i-1.5)*w*.235,s*d*.4,.006)
    stamp(b,top,0,.011,anodize,'anodized',14)
    cover(b,[0,0,-.011],w-.05,d-.05,.014,0x9ba1a3,'metal')
    // Two T-slots take the clamps for whatever is being repaired.
    for(const s of pair){
      b.box([0,s*d*.27,.0012],[w-.03,.0245,.003],0xb0b4b4,'metal')
      b.box([0,s*d*.27,.003],[w-.034,.0085,.0008],0x15181b,'metal')
      b.box([s*(w/2-.006),0,-.004],[.012,d-.05,.02],0x174a75,'metal',.003)
    }
    b.detail(()=>{
      for(const s of pair)for(let i=0;i<5;i++)screw(b,(i-2)*w*.22,s*(d/2-.012),0,.0042)
      write(b,[w*.31,-d*.44,.0003],.0105,'MAINTENANCE WORK AREA',0xe2e5e2,{lift:.0002})
    })
    // A block of sockets, a meter and hand tools, each tied to its place.
    b.at([-w*.27,.018,.0032],()=>{
      b.box([0,0,.016],[.17,.036,.03],0xb43027,'polymer',.005)
      for(let i=0;i<6;i++){
        const rad=.0075+.0011*i
        turned(b,[-.07+i*.027+.0009*i*i,0,.031],[[rad,-.01],[rad,.017],[rad-.0012,.019],[rad*.62,.019],[rad*.6,.004],[0,.004],[0,-.01]],0xc3c5c2,'machined',18)
      }
      b.detail(()=>write(b,[0,-.0187,.016],.001,'8',printed))
      webbing(b,[0,.03,.004],.18,.014,0,0xc9c2ae,.003)
    })
    vise(b,[w*.31,.035,.003])
    b.at([.02,.05,.0035],()=>{
      driver(b,[0,0,.009],.09,0xa33629);pliers(b,[.01,-.062,.004],Math.PI+.12,0x2b557d);spanner(b,[-.02,-.098,.004],.15,.06)
      for(const y of [0,-.06,-.098])webbing(b,[0,y,.017],.052,.014,Math.PI/2,0xd8d2bf,.001)
    })
    b.at([w*.12,.082,.0035],()=>{
      cover(b,[0,0,.028],.075,.112,.026,0xc48a27,'rubber',.01)
      cover(b,[0,0,.0305],.064,.098,.018,0x2a2e31,'polymer',.007)
      cover(b,[0,.026,.0315],.05,.03,.002,0x9caa98,'polymer',.002)
      b.detail(()=>{write(b,[0,.026,.0318],.0165,'27.94',0x1f2623,{lift:.0001,weight:.13});for(let i=0;i<4;i++)b.disc([(i-1.5)*.014,.003,.032],.004,.003,0xb9bcb8,'polymer',10)})
      annulus(b,[0,-.021,.034],.0155,.0105,.005,0x44494c,'polymer',22)
      b.disc([0,-.021,.036],.0105,.011,0xc48a27,'polymer',18)
      for(const s of pair){
        const c=s>0?0xa62d23:0x17191c
        b.disc([s*.017,-.046,.037],.0052,.012,c,'rubber',12)
        line(b,[[s*.017,-.046,.043],[s*.02,-.07,.05],[s*.045,-.1,.03],[.11,-.075+s*.012,.012],[.15,-.02+s*.016,.008]],.0021,{color:c})
        b.rod([.15,-.02+s*.016,.008],[.205,-.012+s*.016,.008],.0046,c,'rubber',10)
        b.rod([.205,-.012+s*.016,.008],[.232,-.008+s*.016,.008],.0011,m.silver,'metal',8)
      }
    })
  },[-Math.PI/2+.04,0,0])
  // Struts fold flat against the rack when the table is raised.
  for(const s of pair){
    const a:XYZ=[p[0]+s*(w/2-.045),p[1]-.018,p[2]+d*.3],c:XYZ=[a[0],p[1]-.25,p[2]-d/2+.012]
    b.rod(a,c,.0078,0xaeb2b1,'metal',14)
    b.rod([a[0],a[1]*.4+c[1]*.6,a[2]*.4+c[2]*.6],c,.0112,0x3a4045,'metal',16)
    cover(b,[c[0],c[1],c[2]+.006],.04,.06,.02,m.aluminum,'metal',.006)
    b.rod([a[0]-.014,a[1],a[2]],[a[0]+.014,a[1],a[2]],.0105,m.nickel,'metal',14)
    b.detail(()=>{for(const t of pair)screw(b,c[0],c[1]+t*.021,c[2]+.006,.0045)})
  }
}

/** Outlet strip with a covered switch, indicator and three flat leads. */
export function powerStrip(b:Build,p:XYZ,name:string){
  b.at(p,()=>{
    cover(b,[0,0,.034],.33,.092,.034,0x2e3439,'anodized',.01)
    cover(b,[0,.004,.036],.31,.07,.004,0xd8d7cd,'paint',.006)
    for(let i=0;i<4;i++)port(b,[-.125+i*.047,-.006,.036],.0125,i===1||i===3?'plug':'power',i%2?1:-1)
    toggle(b,[.083,-.006,.036],.0072,true);led(b,.115,-.006,.036,true)
    b.detail(()=>{
      write(b,[-.055,.029,.0363],.0082,name,printed,{lift:.0002})
      for(let i=0;i<4;i++)write(b,[-.125+i*.047,-.026,.0363],.0062,'J'+(i+1),printed,{lift:.0002})
      write(b,[.083,.018,.0363],.0062,'ON',printed,{lift:.0002});write(b,[.115,.006,.0363],.0055,'28 V',printed,{lift:.0002})
      for(const s of pair)for(const t of pair)screw(b,s*.147,t*.03+.004,.036,.0036)
    })
    for(const [i,x] of [-.078,.016].entries())
      line(b,[[x,-.006,.071],[x,-.03,.1],[x+.02,-.08,.085],[x+.05-.12*i,-.14,.03],[x+.07-.2*i,-.19,.018]],.0048,
        {jacket:i?'tracer':'insulation',color:i?0x24272b:0xddd8c9,ties:[.3,.8],tags:[[.56,i?'MWA LT':'PWR 4']]})
  })
}

/** Neat figure-eight of spare cable under two hook-and-loop ties. */
export function cableHank(b:Build,p:XYZ,rx:number,ry:number,color:number,tag:string,turn=0){
  b.at(p,()=>{
    line(b,loops([0,0,.02],rx,ry,4,.0062,.6),.0044,{color,tags:[[.82,tag]]})
    for(const s of pair)b.at([s*rx,0,.026],()=>{
      b.box([0,0,.014],[.03,.019,.003],0x1c2024,'soft');b.box([0,0,-.016],[.03,.019,.003],0x1c2024,'soft')
      for(const t of pair)b.box([t*.0155,0,-.001],[.003,.019,.032],0x1c2024,'soft')
    })
    const tail:XYZ[]=[[rx*.8,-ry*.6,.045],[rx*1.1,-ry*1.05,.04],[rx*1.35,-ry*1.2,.016]]
    line(b,tail,.0044,{color})
    b.at(tail[2],()=>{b.disc([0,0,.004],.0098,.022,m.aluminum,'metal',16);annulus(b,[0,0,.016],.0098,.006,.004,m.nickel,'metal',16)},[0,.9,-.4])
  },[0,0,turn])
}
export {pad,tapeNote,TAU}
