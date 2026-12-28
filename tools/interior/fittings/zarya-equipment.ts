import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {sheet} from './flexible'
import {line} from './lines'
import {legend,stock} from './markings'
import {cover,led,metal as m,screw,studs} from './mechanical'
import {toggle} from './ports'
import {hole,polygon,sheet as plate,stamp} from './punch'
import {annulus,turned} from './rings'
import {rim} from './shell'
import {band,beige,buckle,front,pin,stencil,web} from './zarya-panel'

const railClamp=0x9aa9b2,sides=[-1,1],skyBlue=0x7fa9c2,enamel=0xdfe3df

// Box that takes in the harness coming round the hatch ring, with a rigid
// conduit on to the cable run in the lower corner. `reach` is the way along
// the wall to the socket box on the bulkhead that feeds it.
export function terminalBox(b:Build,x:number,y:number,name:string,reach:number){
  b.at([x,y,front],()=>{
    b.box([0,0,.052],[.078,.12,.104],0x8c999a,'paint',.007)
    cover(b,[0,-.004,.109],.066,.098,.006,0x97a5a6,'paint',.007)
    legend(b,[0,.02,.1096],.05,.0135,name,'blue')
    b.rod([0,.058,.052],[0,.082,.05],.0215,m.nickel,'metal',14)
    b.rod([0,.08,.05],[0,.096,.048],.0185,m.gun,'rubber',14)
    b.cable([[0,.09,.048],[0,.108,.049],[reach*.45,.125,.075],[reach,.138,.108],[reach,.155,.11]],.0125,m.black,'rubber',14,10)
    b.cable([[0,-.055,.03],[0,-.09,.03],[0,-.13,.024],[0,-.977-y,.022]],.0095,m.aluminum,'metal',10,9)
    b.box([0,-.115,.014],[.046,.016,.028],m.nickel,'metal')
    b.detail(()=>{
      for(const s of sides)for(const k of sides)pin(b,s*.026,-.004+k*.041,.109,.0036)
      led(b,0,-.03,.1095,true,0x61bd63,.0025)
    })
  })
}

// Special foam extinguisher ОСП-4: the domed agent tank with its clamp
// ring and winged nuts, worn on the back. It hangs in a cradle, hose down.
export function extinguisher(b:Build,at:XYZ,turn=0){
  b.at(at,()=>{
    const r=.112
    b.at([-.02,0,r+.022],()=>{
      const n=30,rows:XYZ[][]=[]
      const dome=(a:number,t:number,lift=0):XYZ=>{const k=(r*.985+lift)*Math.max(.015,Math.sin(a));return [-(r+lift)*Math.cos(a)*1.04,k*Math.cos(t),k*Math.sin(t)]}
      for(let i=0;i<=12;i++){
        const a=i/12*Math.PI/2
        rows.push(Array.from({length:n},(_,k)=>dome(a,TAU*k/n)))
      }
      b.loft(rows,enamel,'polymer')
      b.at([0,0,0],()=>{
        turned(b,[0,0,0],[[r*1.015,-.007],[r*1.015,.012],[r*1.05,.016],[r*1.05,.028],[r*.985,.032],[r*.985,.094],[r*1.06,.1],[r*1.06,.118],[r*.98,.124],[r*.8,.146],[r*.3,.156],[0,.156],[0,-.007]],0xc6c7c2,'metal',34)
        for(let i=0;i<3;i++)b.at([0,0,.108],()=>{
          b.at([r*1.06,0,0],()=>{
            b.box([.014,0,0],[.04,.02,.016],m.nickel,'metal')
            const wing=plate(.052,.032,.014)
            for(const s of sides)b.at([.032,s*.025,.004],()=>stamp(b,wing,.004,.008,enamel,'polymer'),[0,0,s*.35])
            b.disc([.03,0,.004],.013,.022,m.nickel,'metal',12)
          })
        },[0,0,TAU*(i/3)+.6])
      },[0,Math.PI/2,0])
      sheet(b,8,4,(u,v)=>dome(.62+.36*v,Math.PI/2+(u-.5)*.62,.0008),0xffffff,'print',tile('FGB extinguisher number',110,72,g=>{
        g.fillStyle='#dfe3df';g.fillRect(0,0,110,72);g.fillStyle='#30343a';g.textAlign='center'
        g.font='bold 17px Helvetica';g.fillText('11Ф77-7892-0',55,28,104);g.fillText('105004-2',55,54)
      }))
      // Valve head and corrugated hose.
      b.rod([-.03,r*.96,.018],[-.03,r*1.3,.02],.017,enamel,'polymer',14)
      b.rod([-.03,r*1.2,.02],[.03,r*1.25,.02],.013,enamel,'polymer',12)
      b.disc([-.03,r*1.13,.02],.02,.018,m.nickel,'metal',12)
      b.rod([.03,r*1.25,.02],[.052,r*1.26,.02],.015,m.nickel,'metal',12)
      b.box([-.03,r*1.36,.02],[.03,.017,.03],m.red,'polymer',.004)
      line(b,[[.052,r*1.26,.02],[.09,r*1.2,.03],[.08,r*1.06,.075],[-.03,r*.93,.1],[-.118,r*.5,.09],[-.143,-r*.2,.075],[-.115,-r*.95,.07],[-.03,-r*1.36,.055],[.06,-r*1.3,.035],[.105,-r*1.08,.012]],.0118,{jacket:'fabric',color:0x2f3032})
      b.rod([.105,-r*1.08,.012],[.13,-r*.8,-.008],.0135,m.gun,'metal',12)
      b.rod([.13,-r*.8,-.008],[.142,-r*.64,-.02],.018,m.black,'rubber',12)
    })
    // Welded cradle, with the web that keeps the tank from drifting off.
    for(const y of [-.075,.075]){
      b.box([.0,y,.006],[.27,.026,.016],0xc3cac8,'paint')
      for(const s of sides)b.box([-.014+s*.12,y,.03],[.008,.026,.05],0xc3cac8,'paint')
      b.detail(()=>{for(const s of sides)screw(b,s*.11,y,.014,.004)})
    }
    band(b,[[.03,.135,.012],[.034,.128,.09],[.036,.09,.215],[.036,0,.253],[.036,-.09,.215],[.034,-.128,.09],[.03,-.135,.012]],.026,beige,[1,0,0],20)
    for(const s of sides){
      b.box([.03,s*.14,.0025],[.042,.028,.009],0xc3cac8,'paint')
      buckle(b,[.03,s*.14,.006],.026,s*Math.PI/2)
    }
  },[0,0,turn])
}

// Circular connector, mated with a backshell or showing its contacts.
function jack(b:Build,p:XYZ,r:number,mated:boolean){
  b.at(p,()=>{
    b.disc([0,0,r*.2],r*1.2,r*.4,m.nickel,'metal',6)
    if(mated){
      b.disc([0,0,r*.95],r*1.03,r*1.1,m.aluminum,'metal',14)
      b.disc([0,0,r*1.75],r*.82,r*.6,0x8f8b80,'metal',12)
      b.disc([0,0,r*2.3],r*.6,r*.6,m.gun,'rubber',10)
      b.detail(()=>{for(const k of [.62,.95,1.28])b.disc([0,0,r*k],r*1.09,r*.13,m.tungsten,'metal',14)})
    }else{
      b.disc([0,0,r*.6],r,r*.5,m.aluminum,'metal',14)
      b.disc([0,0,r*.84],r*.8,r*.1,m.black,'rubber',12)
      b.detail(()=>{for(let i=0;i<6;i++)b.disc([Math.cos(i*TAU/5)*r*(i?.5:0),Math.sin(i*TAU/5)*r*(i?.5:0),r*.92],r*.09,r*.12,0xdbc086,'metal',4)})
    }
  })
}
// A lead between two of them. The run starts and ends inside the backshells.
function lead(b:Build,a:XYZ,c:XYZ,via:XYZ[],r:number,color:Paint){
  const k=r*1.9,out=(p:XYZ):XYZ=>[p[0],p[1],p[2]+k*2.4]
  jack(b,a,k,true);jack(b,c,k,true)
  b.cable([out(a),...via,out(c)],r,color,'rubber',22,8)
}

// Screened connector outlet. The wire guard keeps passing knees off the plug.
export function outlet(b:Build,x:number,y:number,name:string,mated=true){
  b.at([x,y,front],()=>{
    cover(b,[0,0,.004],.12,.135,.004,skyBlue,'paint',.012)
    studs(b,[0,0,.004],.1,.115,true,.004)
    legend(b,[0,.057,.0045],.074,.0125,name,'blue')
    for(const s of sides){
      jack(b,[s*.028,.012,.004],.0165,mated&&s<0)
      b.cable([[s*.028-.022,-.055,.004],[s*.028-.022,-.05,.045],[s*.028-.022,.03,.055],[s*.028+.018,.03,.055],[s*.028+.018,-.05,.045],[s*.028+.018,-.055,.004]],.0022,skyBlue,'paint',20,6)
      b.detail(()=>legend(b,[s*.028,-.038,.0046],.03,.0095,s<0?'Ш1  28 В':'Ш2','foil'))
    }
  })
}
export function switches(b:Build,x:number,y:number,rows=4){
  const h=.036+rows*.043
  b.at([x,y,front],()=>{
    cover(b,[0,0,.004],.112,h,.004,skyBlue,'paint',.01)
    studs(b,[0,0,.004],.096,h-.016,true,.0036)
    legend(b,[0,h/2-.014,.0046],.086,.0115,'ОСВЕЩЕНИЕ','blue')
    for(let i=0;i<rows;i++)for(const s of sides){
      const v=h/2-.047-i*.043
      toggle(b,[s*.026,v,.0036],.0062,(i*3+(s+1))%5!==0,false)
      b.detail(()=>legend(b,[s*.026,v-.0205,.0046],.036,.0082,'СВ-'+(2*i+(s<0?1:2)),'foil'))
    }
  })
}

// ИДЭ-2 smoke detector: gauze drum on a round base.
export function detector(b:Build,x:number,y:number,no:number){
  b.at([x,y,front],()=>{
    turned(b,[0,0,0],[[.047,0],[.047,.01],[.041,.014],[.041,.018],[.036,.02],[.036,.056],[.039,.058],[.039,.068],[.034,.074],[.012,.076],[0,.076],[0,0]],0xc9ccc4,'paint',26)
    annulus(b,[0,0,.052],.0374,.033,.028,0x4b5153,'metal',26)
    b.detail(()=>{
      for(let i=0;i<20;i++){const a=TAU*i/20;b.box([.0376*Math.cos(a),.0376*Math.sin(a),.038],[.0016,.0016,.028],m.nickel,'metal')}
      for(let i=0;i<3;i++)screw(b,.0435*Math.cos(TAU*i/3+.4),.0435*Math.sin(TAU*i/3+.4),.0105,.0029)
    })
    legend(b,[0,.004,.0765],.034,.0115,'ИДЭ-2','foil')
    led(b,0,-.014,.0755,true,0x61bd63,.0024)
    legend(b,[0,-.061,.0007],.044,.013,'ДД '+no,'light')
  })
}

const alarmKeys:[string,number,number,string[]][]=[
  ['EMERGENCY',-.024,.079,['FIRE','ΔP','ATM']],
]
// Caution and warning panel of the U.S. pattern, as mounted beside the aft hatch.
export function warningPanel(b:Build,x:number,y:number){
  b.at([x,y,front],()=>{
    const w=.33,h=.268
    cover(b,[0,0,.012],w,h,.013,0xaab6bd,'paint',.012)
    studs(b,[0,0,.012],w-.022,h-.022,false,.0052)
    const key=(u:number,v:number,text:string,tint:Paint=0xcdbf97,lit=false,kw=.0225,kh=.021)=>{
      b.box([u,v,.0135],[kw+.0035,kh+.0035,.004],m.gun,'rubber')
      b.box([u,v,.0175],[kw,kh,.007],tint,'polymer',.0017)
      b.detail(()=>legend(b,[u,v,.02125],kw*.86,kh*.42,text,lit?'yellow':'light'))
    }
    const group=(title:string,u:number,v:number,gw:number)=>b.detail(()=>{
      legend(b,[u,v,.0125],.0052*title.length+.004,.0095,title,'light')
      for(const s of sides)b.box([u+s*gw/2,v-.005,.0122],[.0011,.011,.0005],0x3a4247)
    })
    for(const [title,u,v,names] of alarmKeys){group(title,u,v+.022,.1);names.forEach((t,i)=>key(u+(i-1)*.027,v,t))}
    group('WARNING',-.114,.053,.076)
    ;['ECLSS','EPS','C&DH','TCS','GNC','COMM'].forEach((t,i)=>key(-.127+(i%2)*.027,.032-Math.floor(i/2)*.0265,t))
    group('LOCATION',-.012,.053,.1)
    ;['FGB','SM','NODE 1','LAB','N2','COL','JEM','A/L','MRM1'].forEach((t,i)=>key(-.039+(i%3)*.027,.032-Math.floor(i/3)*.0265,t,0xcdbf97,!i))
    group('CAUTION',.108,.053,.076)
    ;['ECLSS','EPS','C&DH','TCS','GNC','MISC'].forEach((t,i)=>key(.095+(i%2)*.027,.032-Math.floor(i/2)*.0265,t))
    group('MANUAL ALARM',.092,-.053,.12)
    ;['FIRE','ΔP','ATM'].forEach((t,i)=>{
      const u=.058+i*.034
      key(u,-.081,t,0xe7e4da,false,.0235,.032)
      rim(b,[u,-.081,.0235],.031,.0405,.003,.0024,.012,m.red,'paint',1)
    })
    group('MODULE IDENT',-.05,-.053,.12)
    ;['TEST','ACK','MUTE'].forEach((t,i)=>key(-.078+i*.03,-.081,t,0xe7e4da))
    toggle(b,[-.129,-.082,.012],.0066,true,true)
    // Fuse, indicator and power jack.
    group('POWER',.118,.106,.06)
    b.disc([.096,.084,.017],.0065,.012,0xb7552b,'polymer',14)
    b.disc([.116,.084,.017],.0065,.012,m.gun,'polymer',14)
    led(b,.137,.084,.0119,true,0x6bd06f,.0032)
    key(-.128,.092,'A92',0xe0b33a,false,.026,.021)
    stock(b,[-.114,-.117,.0128],.052,17)
  })
}

const arrows=()=>tile('FGB route sign',67,175,g=>{
  g.scale(.7,.7)
  g.fillStyle='#efebe0';g.fillRect(0,0,96,250)
  g.fillStyle='#bd2f24'
  for(let i=-1;i<13;i++)for(const x of [0,87]){g.beginPath();g.moveTo(x,i*21+9);g.lineTo(x+9,i*21);g.lineTo(x+9,i*21+10);g.lineTo(x,i*21+19);g.fill()}
  for(let i=-1;i<5;i++)for(const y of [0,241]){g.beginPath();g.moveTo(i*21+9,y);g.lineTo(i*21+20,y);g.lineTo(i*21+11,y+9);g.lineTo(i*21,y+9);g.fill()}
  for(let j=0;j<5;j++){
    const y=14+j*45
    g.fillStyle='#15171a';g.fillRect(13,y,33,41);g.fillRect(50,y,33,41)
    g.fillStyle='#f3f1e8'
    // A module outline on the left and the way out on the right.
    g.fillRect(19,y+(j%2?11:16),21,j%2?19:9);g.fillRect(24,y+6,11,6);if(j%3)g.fillRect(24,y+29,11,6)
    const up=j<3
    g.beginPath();g.moveTo(66,y+(up?6:35));g.lineTo(78,y+(up?19:22));g.lineTo(70,y+(up?19:22));g.lineTo(70,y+(up?35:6));g.lineTo(62,y+(up?35:6));g.lineTo(62,y+(up?19:22));g.lineTo(54,y+(up?19:22));g.fill()
  }
})
export function routeSign(b:Build,x:number,y:number,w=.076){
  b.at([x,y,front],()=>{
    b.box([0,0,.0009],[w+.002,w*2.604+.002,.0018],m.ceramic,'polymer')
    b.decal([0,0,.00205],w,w*2.604,arrows())
  })
}
export function noStowage(b:Build,x:number,y:number,n:number,turn=0){
  b.at([x,y,front],()=>{
    b.box([0,0,.0005],[.104,.132,.001],0xe9e6db,'polymer')
    b.decal([0,0,.0017],.103,.131,tile('FGB keep clear '+n,113,143,g=>{
      g.scale(.75,.75)
      g.fillStyle='#eeebe1';g.fillRect(0,0,151,191)
      g.fillStyle='#1b1d1f';g.textAlign='center';g.font='bold 18px Helvetica'
      g.fillText('STOWAGE',75,72);g.fillText('BEHIND',75,93)
      g.strokeStyle='#c32a22';g.lineWidth=8;g.beginPath();g.arc(75,74,62,0,TAU);g.stroke()
      g.lineWidth=6;g.beginPath();g.moveTo(31,30);g.lineTo(119,118);g.stroke()
      g.font='bold 24px Helvetica';g.fillText('FGB',47,172);g.fillText(String(n),105,172,49)
    }))
  },[0,0,turn])
}

// Air cleaner in a white sheet case with a sloping underside and square mesh.
export function airCleaner(b:Build,at:XYZ,w=.43,h=.35,d=.27){
  const white=0xdfe0da
  b.at(at,()=>{
    const X=w/2,Y=h/2,k=.1
    const profile:[number,number][]=[[Y,0],[Y,d-.012],[Y-.012,d],[-Y+k+.02,d],[-Y+k*.45,d-.035],[-Y,d-.11],[-Y,0]]
    for(let i=0;i<profile.length-1;i++){
      if(i===2)continue
      const [y,z]=profile[i],[v,t]=profile[i+1]
      b.quad([-X,v,t],[X,v,t],[X,y,z],[-X,y,z],white)
    }
    for(const s of sides)b.at([s*X,0,0],()=>{
      stamp(b,polygon(profile.map(([y,z])=>[-s*z,y])),0,0,white,'paint')
    },[0,s*Math.PI/2,0])
    // The intake is open. Seat the filter behind both layers of the
    // grille and turn the rim back into the housing.
    const top=profile[2][0],bottom=profile[3][0]
    const gw=w*.66,gh=top-bottom-.031,gx=-w*.08,gy=(top+bottom)/2
    const face=polygon([[-X,bottom],[X,bottom],[X,top],[-X,top]])
    const x=gw/2+.004,y=gh/2+.004
    face.holes.push(polygon([[gx-x,gy-y],[gx-x,gy+y],[gx+x,gy+y],[gx+x,gy-y]]))
    stamp(b,face,d,0,white,'paint')
    rim(b,[gx,gy,d+.007],gw+.02,gh+.02,.009,.011,.034,white,'paint',2)
    b.box([gx,gy,d-.027],[gw+.009,gh+.009,.004],0x24282a,'rubber')
    const nx=15,ny=11
    for(let i=1;i<nx;i++)b.box([gx+(i/nx-.5)*gw,gy,d+.001],[.0052,gh,.008],white)
    for(let i=1;i<ny;i++)b.box([gx,gy+(i/ny-.5)*gh,d-.002],[gw,.0052,.009],white)
    b.detail(()=>{
      for(let i=0;i<ny*2;i++)b.at([gx,gy+((i+.5)/(ny*2)-.5)*gh,d-.019],()=>{
        b.box([0,0,0],[gw,.0024,.014],0x656966,'metal')
      },[-.58,0,0])
    })
    // Keep the whole control strip on the flat part of the shell.
    b.box([w*.37,gy,d+.001],[.052,gh+.012,.004],0xc6cbc8)
    for(const [i,v] of [gy+.057,gy+.01].entries()){
      b.box([w*.37,v,d+.006],[.032,.03,.01],m.gun,'polymer',.003)
      b.box([w*.37,v,d+.0115],[.022,.021,.005],i?m.red:0x3e8f52,'polymer',.002)
      legend(b,[w*.37,v+.022,d+.0037],.036,.0095,i?'ОТКЛ':'ВКЛ','light')
    }
    for(let i=0;i<4;i++)led(b,w*.37,gy-.024-i*.019,d+.003,i<2,i<2?0x63c56a:0xd8a32c,.003)
    const [bend,depth]=profile[4]
    b.at([gx,(bottom+bend)/2,(d+depth)/2],()=>{
      cover(b,[0,0,.0025],.204,.029,.003,white,'paint',.004)
      stencil(b,[0,0,.0032],.17,.018,['*ОЧИСТИТЕЛЬ ВОЗДУХА'],'#2a2f33','#dfe0da')
      b.detail(()=>{for(const s of sides)screw(b,s*.093,0,.0025,.0034)})
    },[Math.atan2(d-depth,bottom-bend),0,0])
    for(const s of sides){
      b.box([s*(X+.012),Y-.04,.012],[.03,.05,.02],m.nickel,'metal')
      b.detail(()=>{
        screw(b,s*(X+.016),Y-.04,.022,.005)
        for(const v of [top-.011,bottom+.011])screw(b,s*(X-.014),v,d,.0038)
      })
    }
    b.rod([-X*.5,-Y-.012,.07],[-X*.5,-Y+.01,.07],.0095,m.gun,'rubber',12)
  })
}

// Storage battery section 800А in its ventilated transport case.
export function battery(b:Build,at:XYZ,w:number,h:number,d:number,turn=0){
  const white=0xd9dcd8
  b.at(at,()=>{
    b.box([0,0,d/2-.006],[w-.012,h-.012,d-.014],0x55605c,'metal')
    const s=plate(w,h,.018)
    for(let i=0;i<4;i++)for(let j=0;j<5;j++){
      const cx=(i-1.5)*w*.2,cy=(j-2.35)*h*.135
      for(const k of sides)hole(s,cx+k*.0105,cy,.0085)
    }
    stamp(b,s,d,.004,white,'paint',8)
    b.box([0,0,.004],[w,h,.008],white)
    for(const k of sides){
      b.box([k*(w/2-.004),0,d*.5],[.008,h-.04,d-.012],white)
      b.box([0,k*(h/2-.004),d*.5],[w-.04,.008,d-.012],white)
      for(const v of sides)b.box([k*(w/2-.018),v*(h/2-.018),d/2+.002],[.042,.042,d+.005],0xc9cdca,'paint',.009)
    }
    stencil(b,[-w*.02,h*.335,d+.0006],.17,.042,['*БЛОК 800А'],'#2a2d30','#d9dcd8')
    stencil(b,[-w*.02,h*.415,d+.0006],.12,.018,['НЕ БРОСАТЬ!'],'#2a2d30','#d9dcd8')
    for(let i=0;i<4;i++){
      const x=(i-1.5)*w*.2
      b.disc([x,-h*.41,d+.008],.0185,.02,i===1?m.gun:0xa4694a,'polymer',18)
      b.disc([x,-h*.41,d+.02],.0145,.008,i===1?m.black:0x8e5739,'polymer',18)
      b.detail(()=>{for(let k=0;k<12;k++){const a=TAU*k/12;b.box([x+.0185*Math.cos(a),-h*.41+.0185*Math.sin(a),d+.008],[.003,.003,.018],i===1?m.black:0x8e5739,'polymer')}})
    }
    b.detail(()=>{
      for(const k of sides)for(let j=-2;j<=2;j++)pin(b,k*(w/2-.012),j*h*.17,d,.004)
      stock(b,[w*.27,-h*.3,d+.0008],.07,9)
    })
  },[0,0,turn])
}

// Battery current converter ПТАБ-1М: finned casting, three circular plugs.
export function converter(b:Build,at:XYZ,w:number,h:number,no:string){
  const grey=0x8d9b9d,d=.1
  b.at(at,()=>{
    b.box([0,0,d*.42],[w,h,d*.84],grey,'paint',.012)
    cover(b,[0,0,d*.9],w-.03,h-.03,.014,0x97a5a6,'paint',.012)
    for(let i=0;i<11;i++)b.box([(i-5)*w*.071,h*.16,d+.004],[.0055,h*.5,.032],0x97a5a6,'paint')
    for(const s of sides){
      b.box([s*(w/2+.016),0,.007],[.036,h*.8,.012],grey,'paint')
      for(const k of sides)b.disc([s*(w/2+.02),k*h*.29,.017],.0095,.012,m.nickel,'metal',6)
    }
    stencil(b,[0,-h*.17,d*.9+.0006],.13,.024,['*'+no],'#20272a','#97a5a6')
    for(let i=0;i<3;i++)jack(b,[(i-1)*w*.27,-h*.33,d*.9],.0175,i<2)
    b.detail(()=>{
      studs(b,[0,0,d*.9],w-.05,h-.05,false,.004)
      for(let i=0;i<3;i++)legend(b,[(i-1)*w*.27,-h*.235,d*.9+.0007],.026,.01,'Х'+(i+1),'foil')
    })
  })
}

// Amateur radio with its hand microphone clipped alongside.
export function radio(b:Build,at:XYZ){
  b.at(at,()=>{
    b.box([0,0,.01],[.25,.09,.022],m.nickel,'metal')
    b.box([0,0,.052],[.2,.072,.075],0x2a2d2f,'metal',.006)
    for(let i=0;i<9;i++)b.box([(i-4)*.02,.0385,.05],[.004,.006,.062],0x33373a,'metal')
    cover(b,[0,0,.094],.196,.069,.01,0x17191b,'polymer',.006)
    b.decal([-.012,.006,.0948],.094,.034,tile('FGB radio face',130,48,g=>{
      g.fillStyle='#c98f35';g.fillRect(0,0,130,48)
      g.fillStyle='#231a0c';g.font='bold 25px Courier';g.fillText('145.800',6,29)
      g.font='bold 10px Courier';g.fillText('RS0ISS   TX',6,43);g.fillText('FM',112,14)
    }))
    b.disc([.071,.007,.1],.0155,.016,0x25282a,'grip',24)
    b.disc([.071,.007,.1095],.011,.004,0x33373a,'metal',20)
    b.disc([-.083,.012,.098],.0085,.012,0x25282a,'grip',18)
    for(let i=0;i<6;i++)b.box([-.055+i*.0185,-.024,.0955],[.0145,.0068,.004],0x3b4043,'polymer')
    b.detail(()=>{for(let i=0;i<6;i++)legend(b,[-.055+i*.0185,-.024,.0977],.0115,.0042,['TONE','REV','MHZ','LOW','VFO','CALL'][i],'dark')})
    for(const s of sides){b.box([s*.113,0,.035],[.006,.05,.05],m.nickel,'metal');b.disc([s*.118,0,.052],.009,.006,m.black,'polymer',12)}
    // Microphone on its clip and the coiled lead back to the front jack.
    b.at([.185,-.028,.022],()=>{
      b.box([0,0,0],[.05,.092,.026],0x202325,'polymer',.008)
      b.box([0,-.064,-.002],[.028,.05,.02],0x202325,'polymer',.006)
      for(let i=0;i<5;i++)b.box([0,.026-i*.0075,.0135],[.026,.0028,.002],0x3e4447,'polymer')
      b.box([-.027,.012,.002],[.006,.03,.014],0x4a5053,'polymer',.002)
      b.box([0,.012,-.017],[.018,.02,.012],m.nickel,'metal')
    },[0,0,-.12])
    const spring:XYZ[]=[[.19,-.114,.02]]
    for(let i=0;i<=56;i++){const t=i/56,a=t*TAU*9;spring.push([.182-t*.2,-.145-.028*Math.sin(t*Math.PI)+.009*Math.cos(a),.026+t*.03+.009*Math.sin(a)])}
    spring.push([-.05,-.1,.075],[-.083,-.045,.096],[-.083,-.024,.098])
    b.cable(spring,.0021,0x1c1e20,'rubber',150,4)
  })
}

// Loose crew procedures on two rings. Written for this station model.
export function document(b:Build,at:XYZ,turn=0,inventory=false){
  const rows=inventory?['Панель     Содержимое     Кол.','401   ПС2, решетка                 1','404   Рационы питания         12','413   ЭДВ                                  2','413   КТО                                  3','416   Насос СПН                     1','422   ИПК-1М                           2','425   Полотенца влажные      8','428   Лампы                            7','430   Блок 800А                      1','Принял  ________','Сдал  ________']:
    ['1.  ЧИСТКА РЕШЕТОК','Панели 201, 301, 401','□ Снять решетку','□ Очистить пылесосом','□ Установить решетку','2.  ПЫЛЕСБОРНИКИ','ПС1 — панель 203','ПС2 — панель 403','□ Вынуть фильтр','□ Очистить сетку','□ Проверить фиксацию','3.  ДОКЛАД В ЦУП','Время ________','Подпись ________']
  const page=tile('FGB crew procedure'+(inventory?' 2':''),168,235,g=>{
    g.scale(.84,.84)
    g.fillStyle='#f3f1e7';g.fillRect(0,0,200,280)
    g.fillStyle='#1c1e20';g.font='bold 13px Helvetica';g.textAlign='center'
    g.fillText(inventory?'ФГБ.  ОПИСЬ УКЛАДОК':'ФГБ.  ТЕХНИЧЕСКОЕ',100,25);g.fillText(inventory?'ПРАВЫЙ БОРТ':'ОБСЛУЖИВАНИЕ',100,41)
    g.fillRect(14,49,172,1.5);g.textAlign='left'
    rows.forEach((t,i)=>{
      const y=67+i*(inventory?16.8:14.6),bold=inventory?!i:/^\d/.test(t)
      g.font=(bold?'bold ':'')+'11.5px Helvetica'
      const cells=inventory?t.split(/ {3,}/):[t]
      if(cells.length===1)return g.fillText(t,bold?16:28,y,166)
      cells.forEach((c,k)=>g.fillText(c,[16,58,164][k],y,[40,100,26][k]))
      g.fillRect(14,y+4,172,.6)
    })
    g.font='9px Helvetica';g.fillText('МКС   РС',16,272);g.fillText(inventory?'12-7':'12-4',166,272)
  })
  b.at(at,()=>{
    const r=new Random(871)
    for(let i=0;i<7;i++)b.at([r.range(-.003,.003),r.range(-.003,.002),.003+i*.0026],()=>b.box([0,0,0],[.198,.276,.0022],i%3?0xeae7db:0xdedbd0,'soft'),[0,0,r.range(-.02,.02)])
    sheet(b,8,12,(u,v)=>[(u-.5)*.198,(v-.5)*.276,.0228+.028*Math.max(0,.42-v)**2*(1+u)+.0016*Math.sin(u*7)],0xffffff,'print',page)
    for(const s of sides){
      b.at([s*.05,.13,.012],()=>b.hoop([0,0,0],.0155,.0014,m.silver,'metal',16),[0,Math.PI/2,0])
      b.disc([s*.05,.119,.0235],.0032,.0006,m.gun,'paint',10)
    }
  },[0,0,turn])
}

// Spare fluorescent tubes in padded sleeves, held in two clamps.
export function tubes(b:Build,at:XYZ,n:number,h:number){
  b.at(at,()=>{
    const pitch=.037
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*pitch,dy=i%3===1?-.02:i%3*.008
      b.cable([[x,-h/2+dy,.024],[x+.002*Math.sin(i*2),0,.026],[x,h/2+dy,.024]],.0162,i%2?0xdad8cd:0xe2e0d6,'soft',5,10)
      for(const s of sides){
        const end=s*h/2+dy
        b.rod([x,end-s*.005,.024],[x,end+s*.003,.024],.0166,railClamp,'metal',10)
        b.rod([x,end,.024],[x,end+s*.012,.024],.0115,0xb8b6ab,'metal',10)
      }
    }
    for(const s of sides){
      b.box([0,s*h*.29,.004],[n*pitch+.05,.03,.011],railClamp,'paint')
      b.box([0,s*h*.29,.043],[n*pitch+.012,.024,.006],railClamp,'paint')
      for(let i=0;i<=n;i++)b.box([(i-n/2)*pitch,s*h*.29,.024],[.0035,.022,.04],railClamp,'paint')
      b.detail(()=>{for(let i=0;i<n;i++)pin(b,(i-(n-1)/2)*pitch,s*h*.29,.046,.005)})
    }
  })
}

// Opened service recess. Everything sits behind the line of the panels.
export function recess(b:Build,w:number,h:number,d:number){
  const green=0x9da576,z=front-.02
  const face=(s:number,k:number)=>s*k
  // Box, then lightened partitions that show the dark side of the hull lining.
  b.box([0,0,-d-.004],[w,h,.012],0x2d322c,'metal')
  for(const s of sides){
    b.box([face(s,w/2-.004),0,(z-d)/2],[.008,h,d+z],0x858d62,'metal')
    b.box([0,face(s,h/2-.004),(z-d)/2],[w,.008,d+z],0x858d62,'metal')
  }
  const bay=w*.6/2
  for(const [i,x] of [-w/2+.018+bay/2,-w/2+.026+bay*1.5].entries())for(let j=0;j<2;j++)
    web(b,[x,(j-.5)*h*.49,-d+.045],bay-.006,h*.475,4,5,[0,0,i*Math.PI],i+j===1?0xa6ad80:green)
  web(b,[w*.135,0,-d*.42],d+.03,h*.97,3,9,[0,-Math.PI/2,0],0xa6ad80)
  // Channels pick up the top and bottom flanges of the perforated
  // sheets. Their returns bridge the stand-off from the hull lining.
  for(const s of sides){
    b.box([-.18*w,s*.48*h,-d+.022],[w*.64,.018,.05],green,'metal')
    b.box([w*.135,s*.485*h,-d*.42],[.023,.024,d+.036],green,'metal')
  }
  // A riveted bridge spans the gap between the two perforated sheets.
  cover(b,[-w*.24,0,-d+.061],.19,.041,.01,green,'metal',.004)
  b.detail(()=>{for(const s of sides)for(const t of sides)screw(b,-w*.24+s*.086,t*.013,-d+.061,.0032)})
  stencil(b,[-w*.24,0,-d+.0617],.15,.016,['*77КМ-3573-1500   ЗОНА 2'],'#22261c','#a6ad80')
  // Bundled main cable in orange glass tape, tied at every clamp.
  const r=new Random(5531)
  for(const [i,[x,zz,rad]] of ([[w*.235,-.055,.034],[w*.34,-.085,.026],[w*.42,-.05,.03]] as [number,number,number][]).entries()){
    const path=Array.from({length:7},(_,k):XYZ=>[x+r.range(-.007,.007),(k/6-.5)*(h-.012),zz+r.range(-.008,.008)])
    b.cable(path,rad,i===1?0xbeb8a4:0xb9591f,'soft',26,12)
    for(let k=0;k<7;k++){
      const y=(k-3)*h*.138+r.range(-.012,.012)
      b.rod([x,y-.008,zz],[x,y+.008,zz],rad+.0055,k%3===1?0xe3dfd0:k%3?0x7e3516:m.black,'soft',12)
    }
  }
  for(const y of [-h*.3,h*.02,h*.33]){
    b.box([w*.314,y,-.012],[w*.36,.021,.005],m.nickel,'metal')
    b.detail(()=>{for(const s of sides)screw(b,w*.314+s*w*.165,y,-.0095,.0045)})
  }
  // A telemetry block on the near partition, with leads into the bundle.
  b.at([-w*.27,-h*.2,-d+.05],()=>{
    for(const s of sides)b.box([s*.096,0,-.004],[.023,.182,.014],m.iron,'metal')
    b.box([0,0,.05],[.25,.19,.1],0x7f939c,'paint',.008)
    cover(b,[0,0,.104],.236,.176,.006,0x8ba0a9,'paint',.01)
    legend(b,[-.03,.066,.1046],.13,.016,'БЛОК ТЕЛЕМЕТРИИ','blue')
    studs(b,[0,0,.104],.215,.155,true,.0042)
    for(let i=0;i<4;i++)lead(b,[-.075+i*.05,-.012,.104],[.272+i*.012,.09-i*.052,.07],[[-.075+i*.05,-.02,.16],[.04+i*.045,.02-i*.02,.165-.01*i],[.21,.08-i*.045,.14]],.0052,[0xb9591f,0xd9d5c6,0x40464a,0xb9591f][i])
  })
  // Catch lugs on the exposed frame.
  for(const s of sides)for(const k of [-.36,0,.36]){
    b.box([s*(w/2-.02),k*h,z-.004],[.03,.045,.01],m.nickel,'metal')
    b.detail(()=>{b.disc([s*(w/2-.02),k*h,z+.002],.008,.004,m.gun,'metal',10)})
  }
}
