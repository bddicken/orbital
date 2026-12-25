import {Vector3} from 'three'
import {Build,TAU,X,Y,Z,type XYZ,type Rect} from '../interior/mesh'
import {patch,idTag} from './insignia'
import {
  O,white,thread,foam,nylon,ivory,red,alu,dark,steel,black,oring,teflon,
  cover,panel,projector,edge,rivet,gauss,smoothstep,
} from './textile'

const {cos,sin,abs}=Math

// +Z faces aft. Back cover dimensions follow the ISS EMU elevation in
// figure 1.11 of the EMU Hardware Data Book. Compare ISS075-E-0068475.
function blanket(b:Build){
  cover(b,[0,1.15,.252],[.514,.262,.281],.043,3,.54,foam)
  const cloth=cover(b,[0,1.423,.254],[.532,.626,.264],.052,13,1.01,white,(q,n)=>{
    const top=smoothstep(q.y,.151,.322)
    q.x*=1-.145*top-.019*gauss((q.y+.272)/.062)
    q.z+=.0055*n.z*cos(68*q.x+3.72*q.y)-.004*top+.005*sin(37*q.x)
    if(n.z>.5)q.z-=.014*(1-smoothstep(abs(q.x),.11,.145))
    q.y-=.053*top*(Math.abs(q.x)/.246)**3
  },.014)
  const project=projector(cloth)
  // The front face of the outer blanket opens to access the battery
  // and carbon dioxide cartridge. A raised panel overlaps each end.
  const point=(x:number,y:number,h=0):XYZ=>{
    const v=(y-1.17)/.548,k=abs(x)/.129
    const c=1-smoothstep(k,.62,1)
    const z=.3969+.00406*c+.0028*sin(47*x-8*y)+.00125*sin(79*y+2.38*sin(23*x+19*y))
      -.0029*gauss((y-1.211-.026*x)/.008)-.0046*gauss((y-1.683-.125*x)/.018)
      -.0022*smoothstep(v,.91,1)
      +.00062*sin(132*y+1.78*sin(x*34+y*7))+.00124*sin(59*y+79*x)*k
      -.0038*gauss((y-1.22-.079*gauss(x*13))/.019)*k
    return [x+.00198*sin(11*y)+.00071*cos(53*y),y+.0013*sin(45*x-7*y),z+h]
  }
  const area=(x:number,y:number,w:number,h:number,depth=0,tex?:Rect,tint=white,rows=10)=>{
    panel(b,12,rows,(u,v)=>point(x+(u-.5)*w,y+(v-.5)*h,depth),
      tex?0xffffff:tint,tex?'print':'soft',tex)
  }
  cover(b,[0,1.444,.376],[.263,.545,.027],.013,26,.26,thread)
  area(0,1.444,.256,.544,.001,undefined,white,66)
  for(const s of [-1,1]){
    // Turning the cloth under the hem closes the visible thickness at
    // grazing angles, without a dark slit behind the inspection panel.
    panel(b,4,52,(u,v)=>{
      const x=.129*s,y=1.172+.544*v
      return point(x,y,-u*.027)
    },thread)
    panel(b,20,4,(u,v)=>point((u-.5)*.257,1.444+.272*s,-v*.027),thread)
  }
  for(const sign of [-1,1]){
    edge(b,t=>point(sign*.129,1.173+.541*t,.0015),34,.00276,foam)
    edge(b,t=>point(sign*.1235,1.173+.541*t,.0017),36,.000925,nylon)
    edge(b,t=>point((t-.5)*.265,1.444+sign*.272,.0025),19,.00378)
    edge(b,t=>point((t-.5)*.249,1.444+sign*.265,.003),16,.00115)
    area(.123*sign,1.559,.013,.035,.0037,undefined,foam,4)
    area(.123*sign,1.543,.009,.007,.005,undefined,ivory,3)
  }
  area(0,1.632,.15,.09,.0042,patch('flag'))
  area(0,1.314,.112,.112,.0043,patch('mission'))
  area(0,1.205,.143,.042,.0036,undefined,foam,5)
  for(const sign of [-1,1]){
    edge(b,t=>point((t-.5)*.142,1.205+sign*.021,.004),15,.00135)
  }
  b.at(point(.099,1.593,.004),()=>{
    b.hoop(O,.0118,.0021,thread,'soft')
    b.disc([0,0,.0015],.0113,.0036,nylon,'soft')
    b.disc([0,0,.0047],.0084,.005,teflon,'soft')
    rivet(b,[0,.001,.006],.004)
  })
  // Zipper flap across the lower oxygen pack.
  cover(b,[0,1.161,.387],[.344,.029,.026],.011,11,.28,foam)
  edge(b,t=>[(t-.5)*.338,1.166+.00113*sin(11*t),.401+.00132*sin(13*t)],17,.0016)
  edge(b,t=>[-.002+.0024*sin(t*4),1.033+t*.116,.396+.0027*cos(7*t)],13,.003,thread)
  for(const s of [-1,1]){
    b.box([s*.16,1.157,.4],[.014,.01,.005],alu,'metal',.002)
    b.box([s*.167,1.16,.404],[.01,.023,.0035],nylon,'soft')
    for(const y of [1.17,1.483]){
      b.at([s*.241,y,.377],()=>{
        b.box(O,[.039,.06,.013],0x242326,'rubber',.005)
        b.box([0,.021,.008],[.041,.016,.004],0x565148,'metal')
        b.box([.009,.009,.009],[.023,.007,.002],0x18181a,'rubber')
        edge(b,t=>[(t-.5)*.045,.03,.0074],5,.0021)
      },[0,s*.463,s*.04])
    }
    edge(b,t=>[s*(.191+.021*sin(t*1.64)),1.038+.096*t,.389+.0036*sin(7*t)],8,.0018)
    b.at([s*.252,1.635,.247],()=>{
      b.face(O,X.clone().multiplyScalar(s),Y,()=>{
        // A black circular opening is recessed into the square cutout.
        b.disc([0,0,-.0075],.046,.034,white,'soft')
        b.disc(O,.045,.013,thread,'soft')
        b.disc([0,0,.01],.039,.006,oring,'metal',32)
        b.disc([0,0,.013],.037,.004,black,'rubber',32)
        b.hoop([0,0,.014],.0375,.0014,alu,'metal')
        b.disc([-.003,.005,.016],.016,.003,0x333234,'metal')
        b.rod([-.033,.014,.017],[.021,-.024,.017],.0019,steel,'metal',7)
      })
    },[0,0,s*.237])
  }
  // Red EV1 strip wraps over both upper corners, leaving the centre of
  // the battery cover unmarked. It is visible even when the legs overlap.
  for(const s of [-1,1]){
    const normal=new Vector3(-s,0,0)
    const stripe=(u:number,v:number,h=.0016)=>project([s*.41,
      1.68+.021*v+.0017*cos(u*7),.253+(.5-u)*s*.18],normal,h)
    panel(b,29,7,stripe,red)
    for(const side of [0,1])edge(b,t=>stripe(t,side,.0019),22,.00105,0x983a42)
  }
  cover(b,[0,1.712,.267],[.289,.059,.199],.021,9,.28,thread)
  b.face([0,1.74,.266],Y,Z.clone().negate(),()=>{
    b.box(O,[.26,.173,.012],foam,'soft',.005)
    // Sublimator vent slots above the METOX flap.
    for(let j=-2;j<=2;j++){
      const x=j*.048
      b.box([x,0,.009],[.036,.149,.01],0x28272b,'rubber',.004)
      for(let k=-5;k<=5;k++)b.box([x,k*.012,.014],[.032,.00146,.003],0x6b6961,'metal')
    }
    for(const s of [-1,1]){
      b.box([0,s*.085,.007],[.27,.01,.019],white,'soft',.003)
      b.box([s*.127,0,.007],[.01,.166,.018],white,'soft',.003)
    }
  })
  cover(b,[-.189,1.144,.391],[.032,.121,.044],.013,15,.5,ivory)
  b.at([-.188,1.201,.396],()=>{
    b.hoop(O,.019,.0038,thread,'soft')
    b.disc([0,0,-.003],.018,.007,foam,'soft')
  })
}

function arms(b:Build,s:number){
  // Side towers are part of SAFER. Their upper thrusters extend forward
  // past the life support pack and carry the identification number.
  const n=new Vector3(s,0,0)
  cover(b,[s*.276,1.289,.286],[.054,.496,.089],.013,5+s,.337,ivory)
  cover(b,[s*.278,1.505,.221],[.055,.071,.213],.014,9-s,.313,ivory)
  b.face([s*.303,1.284,.286],n,Y,()=>{
    const fore=.133*s
    b.box([fore,.216,0],[.067,.065,.008],ivory,'soft',.008)
    rivet(b,[.119*s,.216,.004],.009)
    rivet(b,[.149*s,.216,.004],.009)
    rivet(b,[0,.168,.004],.011)
    b.disc([0,.033,.007],.034,.012,steel,'metal')
    b.disc([0,.033,.014],.03,.008,ivory,'paint')
    b.disc([0,.033,.022],.014,.015,0x685e45,'metal')
    b.hoop([0,.033,.033],.0314,.0036,steel,'metal')
    b.rod([-.007,.033,.033],[.037,.033,.033],.0036,alu,'metal')
    b.decal([0,-.056,.004],.067,.083,idTag('13','#dfddce','#211f20',1.07))
    for(const y of [-.012,-.099])b.box([0,y,.004],[.064,.002,.003],thread,'soft')
    rivet(b,[0,-.157,.0036],.011)
    rivet(b,[0,-.216,.0036],.008)
    b.box([0,-.186,.005],[.062,.014,.007],thread,'soft')
    edge(b,t=>[.038*s,(t-.5)*.464,.001],17,.0024)
  })
  b.face([s*.276,1.508,.127],Z.clone().negate(),Y,()=>{
    b.box(O,[.043,.058,.026],alu,'metal',.004)
    b.disc([0,0,.017],.0113,.012,dark,'metal')
    b.disc([0,0,.022],.0064,.004,black,'rubber')
  })
  rivet(b,[s*.276,1.518,.332],.008)
  rivet(b,[s*.276,1.058,.332],.008)
  b.box([s*.277,1.065,.286],[.046,.024,.081],alu,'metal')
  cover(b,[s*.276,1.043,.285],[.053,.043,.091],.011,8,.2,thread)
}

// The lower pack follows the curved waist. Hardware at the corners
// and two fabric pulls bookend the embroidered SAFER panel.
function base(b:Build){
  cover(b,[0,.777,.277],[.512,.114,.264],.026,19,.465,ivory)
  cover(b,[0,.762,.39],[.479,.069,.048],.022,22,.5,foam,(q)=>{
    q.y+=.0069*cos(q.x*21-1)
  })
  edge(b,t=>[(t-.5)*.486,.735+.0051*sin(17*t),.41+.002*cos(18*t)],19,.0037,foam)
  const back=projector(cover(b,[0,.924,.334],[.604,.228,.167],.019,1,.331,ivory))
  for(const s of [-1,1]){
    cover(b,[s*.252,.923,.239],[.113,.214,.212],.018,4,.265,ivory)
    b.face([s*.307,.923,.248],new Vector3(s,0,0),Y,()=>{
      b.box(O,[.099,.163,.007],thread,'soft',.005)
      b.box([0,0,.005],[.092,.156,.006],ivory,'soft',.004)
      for(let i=0;i<5;i++)for(const dx of [-1,1]){
        const y=i*.0265-.053,x=.0137*dx-.0073*i*s
        b.disc([x,y,.009],.0037,.0034,dark,'metal',8)
      }
      for(const y of [-.094,.094]){
        for(const x of [-.075,.073])rivet(b,[x,y,.004],.006)
        b.box([0,y,.001],[.164,.007,.003],thread,'soft')
      }
    })
    b.at([s*.207,.936,.421],()=>{
      cover(b,O,[.058,.152,.018],.007,2,.189,foam)
      b.box([0,-.005,.009],[.052,.127,.007],0xdedbd1,'soft',.003)
      b.decal([0,0,.0126],.039,.0097,idTag('HANDLE','#d7d5cb','#5f5146'))
      for(const d of [-1,1])edge(b,t=>[d*(.026+.0054*cos(t*4.3)),(t-.5)*.144,.01-.0036*sin(5*t)],10,.00195)
    },[0,.035*s,-.124*s])
    b.at([s*.296,.925,.393],()=>{
      b.box(O,[.022,.197,.031],teflon,'soft',.006)
      for(const y of [-.092,.092]){
        b.box([0,y,.006],[.031,.03,.034],ivory,'soft',.004)
        rivet(b,[0,y,.023],.008)
      }
    })
    edge(b,t=>[(t-.5)*.574,.926+.109*s+.00156*sin(22*t+s),.411+.00324*sin(11*t)],23,.0039,foam)
    b.box([s*.24,.747,.407],[.028,.037,.022],ivory,'soft',.006)
    rivet(b,[s*.24,.742,.418],.0087)
    b.face([s*.248,.923,.138],Z.clone().negate(),Y,()=>{
      b.box(O,[.091,.176,.01],thread,'paint',.005)
      for(const y of [-.066,.066])for(const x of [-.024,.024]){
        b.disc([x,y,.007],.013,.007,graphiteMetal,'metal')
        b.disc([x,y,.009],.009,.005,black,'metal')
        b.hoop([x,y,.012],.0085,.0013,alu,'metal',15)
      }
    })
  }
  panel(b,9,13,(u,v)=>back([.11*(u-.5),.925+.163*(v-.5),.5],new Vector3(0,0,-1),.00129),
    0xffffff,'print',patch('rescue'))
  // Narrow latch trim lies between the two removable covers.
  b.box([0,1.036,.377],[.467,.004,.039],oring,'rubber')
  edge(b,t=>[(t-.5)*.465,1.042+.0013*cos(t*11),.397+.0016*sin(t*12)],21,.0048,thread)
}

const graphiteMetal=0x757471
export function lifeSupport(b:Build){
  blanket(b)
  arms(b,-1)
  arms(b,1)
  base(b)
}

