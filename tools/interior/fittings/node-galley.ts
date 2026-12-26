import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {cover,latch,metal as m,screw,vent} from './mechanical'
import {polygon,stamp} from './punch'
import {Path} from 'three'
import {annulus,turned} from './rings'
import {pad,webbing} from './restraints'
import {printed,stud} from './node-panel'
import {tapeNote} from './node-stowage'
import {document} from './papers'
import {write} from './thread'

const pair=[-1,1],kapton=0xd08a24

// Food trays under the deck near Zarya, as in ISS072-E-099560: white lids
// with three windows, a contents sheet framed in amber tape, and rivets.
const menus:[string,string[]][]=[
  ['BREAKFAST',['OATS  RAISIN      X12','SCRAMBLED EGGS   X10','SAUSAGE PATTY    X14','GRANOLA          X8']],
  ['ENTREES 1',['BEEF STEW        X12','CHICKEN CURRY    X12','PASTA  PESTO     X9','TOFU  HOT SAUCE  X6']],
  ['SIDES',['GREEN BEANS      X16','MASHED POTATO    X12','RICE PILAF       X14','CORN             X9']],
  ['DRINKS',['COFFEE  BLACK    X30','TEA  LEMON       X22','ORANGE  MANGO    X18','COCOA            X12']],
  ['SNACKS',['ALMONDS          X20','CRACKERS         X24','DRIED PEACHES    X12','BROWNIES         X10']],
  ['ENTREES 2',['LAMB  VEGETABLE  X8','SHRIMP COCKTAIL  X14','BEAN CHILI       X11','SALMON           X9']],
  ['SOUPS',['TOMATO BASIL     X9','MUSHROOM         X9','BORSCHT          X10','MISO             X12']],
  ['CONDIMENTS',['HOT SAUCE        X6','MUSTARD          X4','SALT  LIQUID     X8','PEPPER  OIL      X8']],
]
export function foodTray(b:Build,p:XYZ,w:number,h:number,i:number){
  b.at(p,()=>{
    const r=new Random(7411+i*331),x=w/2,y=h/2,k=.012
    const lid=polygon([[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k],[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k]])
    const top=h*.27,half=h*.13,wide=w*.118
    for(const c of [-1,0,1]){
      const at=c*w*.29,path=new Path()
      path.moveTo(at-wide,top-half);path.lineTo(at-wide,top+half);path.lineTo(at+wide,top+half);path.lineTo(at+wide,top-half);path.closePath()
      lid.holes.push(path)
    }
    stamp(b,lid,0,.012,0xe2e1da,'paint')
    b.box([0,top,-.062],[w*.86,half*2.5,.008],0x4c5458,'metal')
    for(const s of pair)b.box([0,top+s*half*1.18,-.034],[w*.86,.006,.05],0x7b8386,'metal')
    // Packs lie as they were pushed in, seen through the clear windows.
    const packs=[0xc9cdcf,0xd9d5c8,0xb9452f,0x3e6f94,0xd6a94a,0xcfd3d5,0x6d8a5a,0xc4c8ca]
    for(let n=0;n<8;n++){
      const c=n%4,px=(c-1.5)*w*.205+r.range(-.012,.012),py=top+(n<4?-1:1)*half*.42+r.range(-.01,.01)
      b.at([px,py,-.043+(n>3?.014:0)+r.range(-.003,.004)],()=>{
        b.box([0,0,0],[w*.19,half*.95,.02],packs[(n*3+i)%8],'polymer',.007)
        b.detail(()=>b.box([.01,0,.0101],[.035,half*.42,.0012],0xefece2))
      },[r.range(-.16,.16),r.range(-.12,.12),r.range(-.3,.3)])
    }
    for(const c of [-1,0,1]){
      b.box([c*w*.29,top,-.013],[wide*2.1,half*2.1,.0012],0xdce4e4,'film')
      b.detail(()=>{for(const s of pair){b.box([c*w*.29+s*(wide+.004),top,.0012],[.008,half*2+.014,.0024],0xc8c9c3,'metal');b.box([c*w*.29,top+s*(half+.004),.0012],[wide*2,.008,.0024],0xc8c9c3,'metal')}})
    }
    const cy=-h*.19,[name,rows]=menus[i%8]
    document(b,[r.range(-.02,.02)+.012*Math.sin(i),cy,.0008],w*.4,h*.36,name,['NOD1D'+(1+i%4)+'-'+'ABCD'[i%4]+(1+(i>>2)),...rows,'USE BY  0'+(1+i)+' 2028'],{turn:r.range(-.05,.05),hold:'none',accent:printed})
    // Four strips of polyimide tape overlap at the corners of the sheet.
    for(const s of pair){
      b.at([.004*s,cy+s*h*.205,.0054],()=>b.box([0,0,0],[w*.53+r.range(-.01,.03),.032,.0009],kapton,'polymer'),[0,0,r.range(-.03,.03)])
      b.at([s*w*.236,cy,.0064],()=>b.box([0,0,0],[.03,h*.47+r.range(-.01,.03),.0009],0xd79431,'polymer'),[0,0,r.range(-.03,.03)])
    }
    b.detail(()=>{
      const n=6
      for(let j=0;j<=n;j++)for(const s of pair)stud(b,(j/n-.5)*(w-.03),s*(h/2-.013),0,.0042,j)
      for(let j=1;j<5;j++)for(const s of pair)stud(b,s*(w/2-.013),(j/5-.5)*(h-.03),0,.0042,j)
      for(const c of [-.5,.5])for(const s of pair)stud(b,c*w*.29,top+s*half*1.5,0,.0042,s)
    })
    for(const s of pair)latch(b,s*w*.4,-h*.44,.0005,s>0?Math.PI*.8:.2,.0105)
  })
}

/** Rail padded with foam and wound with silver tape, coming loose. */
export function wrappedRail(b:Build,p:XYZ,length:number,vertical=false){
  b.at(p,()=>{
    const r=new Random(Math.round(length*1e4)),n=Math.ceil(length/.012)
    const rows=Array.from({length:n+1},(_,i):XYZ[]=>{
      const t=i/n,x=(t-.5)*length,phase=x/.052
      const taped=t<.16||t>.84||t>.44&&t<.58
      const lap=taped?.0012*(phase-Math.floor(phase)):.0022*Math.sin(x*210)*Math.cos(x*97)
      const q=(taped?.024:.0285)+lap+(i===0||i===n?-.007:0)
      return Array.from({length:14},(_,j)=>{const a=Math.PI*2*j/14;return [x,q*Math.cos(a)+(taped?0:r.range(-.0011,.0011)),.044+q*.92*Math.sin(a)]})
    })
    b.loft(rows,i=>{const t=(i+.5)/n;return t<.16||t>.84||t>.44&&t<.58?0xa5aaad:0xc5c5bd},(c:Paint)=>c===0xa5aaad?'metal':'soft')
    for(const s of pair){
      b.rod([s*(length/2-.02),0,.044],[s*(length/2+.05),0,.044],.0125,0x1c67a8,'metal',18)
      cover(b,[s*(length/2+.036),0,.012],.055,.05,.012,m.aluminum,'metal',.006)
      b.box([s*(length/2+.036),0,.03],[.032,.032,.04],0xb4b7b5,'metal',.005)
      b.detail(()=>{for(const t of pair)screw(b,s*(length/2+.036)+t*.02,.017*t,.0115,.004)})
    }
  },[0,0,vertical?Math.PI/2:0])
}

// Overhead lockers. All share one door size but not one history: some are
// vented, some carry hook tape and notes, and one has lost its latch.
const stores=['TRASH BAGS','WET WIPES','TOWELS','UTENSILS','TORTILLAS','GLOVES','CAN CRUSHER','SPARE BULBS',
  'TAPE  TIES','DISH SOAP','CUPS  STRAWS','PAPER','FILTERS','HOLIDAY BOX','BATTERIES','GAMES']
export function overheadLocker(b:Build,p:XYZ,w:number,h:number,i:number){
  b.at(p,()=>{
    cover(b,[0,0,-.004],w,h,.05,0x70777a,'metal')
    cover(b,[0,0,.014],w-.012,h-.012,.017,[0xdedbd0,0xd9d8d0,0xe0ddd2,0xd6d5cc][i%4],'paint',.013)
    // Knuckled hinge on one side, two draw latches on the other.
    const hinge=h/2-.011
    b.detail(()=>{
      for(let j=0;j<7;j++)b.rod([(j-3.5)*w/7.6+.0015,hinge,.0165],[(j-2.5)*w/7.6-.0015,hinge,.0165],.0046,j%2?m.aluminum:m.nickel,'metal',8)
      for(const s of pair)for(const t of [-.5,0,.5])stud(b,s*(w/2-.017),t*(h-.09),.014,.0045,t*9)
    })
    for(const s of pair){
      b.at([s*w*.3,-h/2+.03,.014],()=>{
        cover(b,[0,.006,.006],.034,.038,.006,m.nickel,'metal',.004)
        b.box([0,.002,.0115],[.02,.043,.007],m.aluminum,'metal',.002)
        b.rod([-.0125,.021,.0105],[.0125,.021,.0105],.0034,m.silver,'metal',10)
        cover(b,[0,-.0185,.004],.03,.008,.012,m.nickel,'metal',.002)
        b.detail(()=>{for(const t of pair)screw(b,t*.012,.0165,.006,.0026)})
      })
    }
    b.at([0,h*.17,.0142],()=>{
      // Card in a clear sleeve with a folded lower lip.
      b.box([0,0,.0006],[.17,.056,.0012],0xefede3,'soft')
      b.box([0,-.0275,.0022],[.178,.006,.0036],0xb9bcba,'metal');for(const s of pair)b.box([s*.0875,0,.0022],[.005,.06,.0036],0xb9bcba,'metal')
      b.detail(()=>{
        write(b,[0,.011,.0013],.0155,stores[i%16],printed,{weight:.18,lift:.0002})
        write(b,[0,-.012,.0013],.0085,'NOD1 O'+(2+(i>>3))+' - '+'ABCD'[i%4]+(1+(i>>2)%2),0x1f4f7d,{lift:.0002})
      })
    })
    const mode=[0,1,2,3,0,2,4,1,3,0,1,4,2,3,0,1][i%16]
    if(mode===1)vent(b,[0,-h*.1,.014],w*.5,.07,true)
    if(mode===2){pad(b,[-w*.2,-h*.09,.0142],.05,.05,0xc9c3b2);pad(b,[w*.2,-h*.09,.0142],.05,.05,0xc9c3b2);tapeNote(b,[0,-h*.13,.0146],['HALF FULL','','CREW ONLY','','','EMPTY 12/20'][i%6]||'OPEN SLOWLY',.0125,.04-.02*(i%4))}
    if(mode===3){
      for(const s of pair)webbing(b,[s*w*.17,-h*.06,.017],h*.52,.024,Math.PI/2,0x8a99a4,.003,i)
      for(const s of pair)b.box([s*w*.17,-h*.02,.023],[.034,.024,.008],m.nickel,'metal',.002)
    }
    if(mode===4){
      // Recessed cup handle in place of the pull that came off.
      turned(b,[0,-h*.08,.014],[[.044,0],[.044,.003],[.038,.004],[.035,-.0005],[0,-.0005]],m.aluminum,'metal',30)
      b.box([0,-h*.08,.018],[.066,.013,.006],m.nickel,'metal',.002);pad(b,[-w*.3,-h*.05,.0142],.034,.034)
      b.detail(()=>{annulus(b,[w*.3,-h*.05,.0165],.013,.0072,.003,m.nickel,'metal',18)})
    }
  })
}

/** Collapsible grey crate with its hinged lid, runners and side latches. */
export function crate(b:Build,p:XYZ,w:number,h:number,d:number,name:string,i:number,tint:Paint=0x8f999e){
  b.at(p,()=>{
    cover(b,[0,0,d-.012],w-.006,h-.012,d,tint,'polymer',.012)
    cover(b,[0,0,d],w,h,.03,i%2?0x98a2a6:0x8b959a,'polymer',.016)
    // Shallow moulded panel, ribs and a cut-out hand grip.
    cover(b,[0,-.012,d+.0025],w-.09,h-.1,.004,0xa1abae,'polymer',.01)
    for(let j=0;j<5;j++)b.box([(j-2)*(w-.13)/5,h/2-.026,d+.003],[(w-.13)/6.2,.016,.007],0x7d878c,'polymer',.002)
    b.box([0,-h/2+.027,d+.001],[.12,.024,.003],0x32393d,'rubber')
    b.box([0,-h/2+.0375,d+.005],[.126,.007,.011],0x7d878c,'polymer',.003)
    for(const s of pair){
      b.box([s*(w/2-.026),-h*.12,d+.007],[.03,.058,.014],0x3c464b,'polymer',.004)
      b.box([s*(w/2-.026),-h*.12+.014,d+.0155],[.022,.018,.006],0x566167,'polymer',.002)
      b.detail(()=>b.rod([s*(w/2-.026)-.013,-h*.12-.022,d+.013],[s*(w/2-.026)+.013,-h*.12-.022,d+.013],.0028,m.nickel,'metal',8))
    }
    b.at([-w*.1+.03*(i%3),.008,d+.003],()=>{
      b.box([0,0,.0005],[.2,.062,.001],0xf0ede3,'soft')
      b.detail(()=>{
        write(b,[0,.013,.0011],.0155,name,printed,{weight:.18,lift:.0002})
        write(b,[0,-.012,.0011],.0078,'NOD1 S1-'+(i+1)+'   BAR 5'+(20611+i*877),printed,{lift:.0002})
      })
    },[0,0,.02*Math.sin(i*3)])
    pad(b,[w*.3,.02,d+.0026],.034,.034)
  })
}

/** Loudspeaker that travels with the dinner table, strapped to the wall. */
export function speaker(b:Build,p:XYZ){
  b.at(p,()=>{
    const w=.33,h=.4,d=.17
    b.box([0,0,d/2],[w,h,d],0x1b1d20,'rubber',.02)
    cover(b,[0,0,d+.004],w-.026,h-.026,.01,0x24272a,'polymer',.014)
    // Perforated steel grille, shown as a fine diagonal weave.
    b.detail(()=>{
      const X=w*.44,Y=h*.44
      for(let k=-19;k<=19;k++)for(const s of pair){
        const c=k*.017,x0=Math.max(-X,-Y-s*0+c-0),x1=Math.min(X,Y+c)
        if(x1<=x0)continue
        b.quad([x0-.0011,s*(x0-c),d+.0052+.0006*s],[x0+.0011,s*(x0-c),d+.0052+.0006*s],[x1+.0011,s*(x1-c),d+.0052+.0006*s],[x1-.0011,s*(x1-c),d+.0052+.0006*s],0x4b5054,'metal')
      }
    })
    for(const [y,q] of [[-.065,.1],[.115,.036]]){
      annulus(b,[0,y,d+.0055],q,q*.86,.004,0x3a3f43,'polymer',40);b.disc([0,y,d+.0036],q*.86,.002,0x121315,'rubber',34);b.sphere([0,y,d+.002],[q*.34,q*.34,.012],0x2a2d30,'polymer')
    }
    for(const s of pair)for(const t of pair)cover(b,[s*(w/2-.02),t*(h/2-.02),d+.006],.034,.034,.012,0x33373b,'polymer',.012)
    b.box([0,h/2-.016,d+.0065],[.05,.012,.002],0xc7cacb,'metal',.0008)
    for(const y of [-.13,.05])webbing(b,[0,y,d+.012],w+.12,.03,.01,0x2d5684,.004,y*9)
    for(const s of pair)for(const y of [-.13,.05]){
      b.box([s*(w/2+.046),y,.09],[.004,.03,.16],0x2d5684,'soft');b.box([s*(w/2+.044),y,.012],[.03,.044,.02],m.aluminum,'metal',.004)
    }
  })
}

/** Drawstring bag, stuffed until the cloth pulls into folds. */
export function duffel(b:Build,p:XYZ,length:number,radius:number,tint:Paint,name:string,angle:XYZ=[0,0,0]){
  b.at(p,()=>{
    const n=34,k=30,straps=[-.27,.27]
    const at=(t:number,a:number,lift=0):XYZ=>{
      const x=(t-.5)*length,end=Math.min(1,(.5-Math.abs(t-.5))*7.5)
      const gather=Math.pow(end,.42),pull=straps.reduce((n,s)=>n+Math.exp(-(((t-.5-s)/.035)**2)),0)
      const fold=.02*Math.sin(5*a+9*t)*(1-.5*end)+.013*Math.sin(3*a-13*t+1)+.008*Math.sin(11*a+21*t)+(1-end)*.07*Math.sin(9*a)
      const q=radius*gather*(1+fold-.07*pull-.05*Math.max(0,-Math.sin(a))**3)+lift
      return [x+.012*Math.sin(2*a)*(1-end),q*Math.cos(a),q*Math.sin(a)]
    }
    const rows=Array.from({length:n+1},(_,i)=>Array.from({length:k},(_,j)=>at(i/n,-TAU*j/k)))
    b.loft(rows,tint,'soft')
    // Cord through the neck, with a toggle and two loose ends.
    for(const s of straps){
      const band=Array.from({length:37},(_,j)=>at(.5+s,TAU*j/36,.0035))
      b.loft([-.015,-.013,.013,.015].map((d,i)=>band.slice(0,36).map(([x,y,z]):XYZ=>[x+d,y*(i%3?1.012:.99),z*(i%3?1.012:.99)])).reverse(),0x23271f,'soft')
      b.box([s*length,radius*.2,radius*.965],[.044,.034,.012],m.gun,'polymer',.004)
    }
    b.rod([length/2-.022,0,0],[length/2+.004,0,0],.0135,0x1d211b,'polymer',18)
    for(const s of pair)b.cable([[length/2-.02,s*.014,.01],[length/2+.02,s*.03,.02],[length/2+.03,s*.055,-.01],[length/2+.012,s*.085,-.03]],.003,0xd6d0bd,'soft',14,7)
    const [,,z]=at(.5,Math.PI/2)
    b.box([0,0,z+.001],[.17,.062,.004],0xe3e0c8,'soft',.0015)
    b.detail(()=>{write(b,[0,.011,z+.0033],.0145,name,printed,{lift:.0002,weight:.18});write(b,[0,-.014,z+.0033],.0085,'RETURN  CYGNUS',0x5a5f45,{lift:.0002})})
  },angle)
}
