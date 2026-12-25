import {Matrix4,RingGeometry} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,grab,led,metal as m,screw,studs,vent} from './mechanical'
import {legend,stock} from './markings'
import {port,toggle} from './ports'
import {annulus,ringBolts} from './rings'
import {line,patch} from './lines'
import {digits} from './digits'
import {hole,polygon,sheet,stamp} from './punch'
import {removableTrays} from './freezer-tray'
import {coldGlove,quilt} from './thermal-gear'

const sides=[-1,1]
const z=.201,ys=[.044,-.426],pitch=.234
const hinge:XYZ=[0,-.224,.028]

function coldWarning(b:Build){
  b.decal([-.102,.043,.0311],.079,.035,tile('Cold hazard',183,82,g=>{
    g.fillStyle='#f9ce27';g.fillRect(0,0,183,82)
    g.fillStyle='#16181a'
    for(let i=0;i<7;i++)for(const y of [0,66]){
      g.beginPath();const x=28*i-9
      g.moveTo(x,y+16);g.lineTo(x+16,y);g.lineTo(x+30,y);g.lineTo(x+14,y+16);g.fill()
    }
    g.textAlign='center';g.font='bold 21px Helvetica'
    g.fillText('WARNING',91,36)
    g.font='bold 20px Helvetica';g.fillText('COLD HAZARD',91,59)
  }))
}
// Local chips and scuffed paint follow the sweep of the lever and
// the edges of the cover. The lacquer is much thinner than the rim.
function scuffs(b:Build,seed:number){
  const r=new Random(862193+seed)
  for(let i=0;i<34;i++){
    const angle=i<24?r.range(0,TAU):r.range(.296,2.663)
    const scale=i<24?r.range(.0011,.0093):r.range(.0007,.0024)
    const d=i<24?r.range(.145,.191):.147
    const x=d*Math.cos(angle),y=d*Math.sin(angle)
    const shape=polygon(Array.from({length:12},(_,j)=>{
      const a=TAU*j/12,l=scale*r.range(.48,1.31)
      return [x+l*Math.cos(a),y+l*.616*Math.sin(a)]
    }))
    stamp(b,shape,.03054,0,i%3===2?0xb2a475:0xc2ae73,'paint')
  }
}

function lever(b:Build){
  b.at([0,.145,.03],()=>{
    const track=(angle:number,d:number):XYZ=>[d*Math.sin(angle),d*Math.cos(angle)-.145,.002]
    for(let i=0;i<24;i++){
      const a=(i/24-.5)*1.671,c=((i+1)/24-.5)*1.671
      b.quad(track(a,.138),track(c,.138),track(c,.14),track(a,.14),0xbbb6a5)
    }
    for(const s of sides){
      const angle=s*.76
      b.at(track(angle,.15),()=>{
        b.box([0,0,.002],[.07,.023,.006],m.tungsten,'metal',.003)
        b.disc([0,0,.006],.016,.008,m.iron,'metal',14)
        b.rod([-.02,0,.006],[.02,0,.006],.009,m.tungsten,'metal',8)
        for(const k of sides)screw(b,.028*k,0,.0045,.0032)
      },[0,0,-angle])
    }
    b.at([-.056,-.005,.012],()=>{
      b.box([0,0,0],[.174,.032,.016],m.tungsten,'metal',.006)
      b.box([.008,0,.009],[.133,.025,.006],m.iron,'rubber',.004)
      b.disc([.071,0,.003],.017,.017,m.tungsten,'metal',17)
      b.disc([.071,0,.013],.012,.006,m.nickel,'metal',14)
      screw(b,.071,0,.016,.0032)
      b.box([-.016,0,.014],[.11,.017,.003],0x726a60,'soft',.001)
    },[0,0,.623])
  })
}

function lid(b:Build,section:number,serial:number){
  b.disc([0,0,.018],.212,.02,m.nickel,'metal',52)
  // A single triangle fan would smear occlusion from the central
  // boss and the hinge arms into a cross across the entire door.
  const enamel=serial===1?0xdedbc9:0xd5d5ce
  b.disc([0,0,.022],.204,.013,enamel,'paint',56)
  b.piece(new RingGeometry(.015,.2039,56,11),new Matrix4().makeTranslation(0,0,.0305),enamel)
  annulus(b,[0,0,.031],.214,.203,.022,0x77716b,'metal',52)
  annulus(b,[0,0,.032],.214,.212,.006,m.aluminum,'metal',48)
  b.disc([0,0,.032],.027,.009,0xb39969,'metal',24)
  b.disc([0,0,.037],.022,.006,0xcab893,'metal',20)
  ringBolts(b,[0,0,.036],.024,3,.0024)
  lever(b)
  coldWarning(b)
  if(section===1)legend(b,[.113,.017,.031],.054,.075,String(serial),'red')
  for(const k of sides){
    b.at([k*.048,.043,.03088],()=>{
      legend(b,[0,0,0],.035,.009,k===1?'OPEN':'CLOSE')
    },[0,0,k*.461])
    // Captive hinge arms on the outside of the door.
    b.at([k*.143,-.14,.034],()=>{
      cover(b,[0,0,.007],.052,.122,.013,m.iron,'metal',.009)
      b.box([0,-.024,.009],[.042,.054,.005],m.bone,'soft')
      for(const s of sides)for(const j of [0,1])screw(b,s*.014,.02+.031*j,.007,.0041)
      stock(b,[0,.034,.0081],.018,section)
    },[0,0,k*.726])
    b.rod([.137*k,-.145,.038],[.151*k,-.224,.028],.009,m.tungsten,'metal',9)
    b.rod([k*.134,-.224,.028],[k*.171,-.224,.028],.011,m.tungsten,'metal',12)
    b.rod([k*.168,-.224,.028],[k*.202,-.224,.028],.0052,m.nickel,'metal',12)
  }
  if(serial!==2)scuffs(b,section+serial)
  // Machined radial reinforcing ribs, four hook-and-loop pads and
  // the quadrant lookup on the inner side of the lid.
  b.at([0,0,.008],()=>{
    b.disc([0,0,.001],.196,.004,0x9b9484,'metal',44)
    for(let i=0;i<8;i++)b.at([0,0,0],()=>{
      if(i!==2)b.box([0,.101,.004],[.008,.151,.003],0xa7a091,'metal')
      if(i%2){
        b.box([0,.162,.005],[.057,.04,.006],m.deck,'metal')
        b.box([0,.162,.009],[.054,.032,.003],m.ceramic,'soft')
      }
    },[0,0,i*Math.PI/4])
    b.disc([0,.08,.006],.058,.003,m.shell,'paint',28)
    for(const s of sides)for(const d of sides){
      legend(b,[s*.024,.082+d*.021,.008],.03,.014,['A','B','C','D'][(s>0?1:0)+(d>0?0:2)])
    }
    b.box([0,.08,.008],[.001,.114,.001],m.iron)
    b.box([0,.08,.008],[.113,.001,.001],m.iron)
    b.disc([0,-.179,.005],.008,.006,0xab9258,'metal',12)
  },[Math.PI,0,0])
}

function vessel(b:Build,number:number,serial:number){
  const panel=sheet(.463,.464,.006)
  hole(panel,0,0,.197)
  stamp(b,panel,-.008,.028,m.shell,'paint',28)
  // This bore reaches all the way to the insulated back wall.
  annulus(b,[0,0,-.019],.206,.193,.663,0x7d7771,'metal',48)
  annulus(b,[0,0,.0002],.214,.189,.024,m.gun,'rubber',52)
  annulus(b,[0,0,-.003],.222,.212,.006,m.nickel,'metal',48)
  ringBolts(b,[0,0,-.002],.218,20,.0043)
  b.disc([0,0,-.686],.199,.017,m.iron,'metal',36)
  b.disc([0,0,-.676],.182,.005,m.tungsten,'metal',32)
  for(let i=0;i<4;i++)b.at([0,0,0],()=>{
    b.box([0,.092,-.371],[.003,.176,.596],m.aluminum,'metal')
    b.box([0,.164,-.356],[.015,.018,.531],m.tungsten,'metal')
  },[0,0,i*Math.PI/2])
  for(const s of sides){
    b.box([s*.225,0,-.34],[.013,.462,.652],m.tungsten,'metal')
    b.box([s*.228,0,.001],[.008,.413,.026],m.nickel,'metal')
    for(const j of sides){
      b.box([s*.203,j*.184,-.006],[.044,.067,.008],m.aluminum,'metal')
      b.detail(()=>{
        for(let i=-6;i<=6;i++)screw(b,s*.228,.032*i,.0137,.0039)
        screw(b,s*.196,j*.181,-.0019,.0049)
      })
    }
    b.box([s*.2,-.215,.004],[.051,.022,.027],m.tungsten,'metal')
    b.at([s*.205,-.224,.028],()=>{
      annulus(b,[0,0,0],.013,.007,.028,m.aluminum,'metal',16)
      b.disc([0,0,.0062],.009,.007,m.iron,'metal',8)
    },[0,s*Math.PI/2,0])
    b.box([s*.112,-.225,-.004],[.123,.012,.011],m.nickel,'metal')
    b.box([s*.11,.22,-.003],[.169,.009,.014],m.iron,'metal')
  }
  b.disc([-.181,.181,-.003],.022,.005,m.ceramic,'paint',16)
  legend(b,[-.182,.179,.0001],.043,.018,'DWR '+number,'foil')
  const name='MELFI dewar '+serial+' / '+number
  b.part({name,labels:['Open freezer','Close freezer'],pivot:hinge,axis:[1,0,0],angle:1.586,
    shift:[0,0,0],seconds:.925},d=>lid(d,number,serial))
  removableTrays(b,number,name)
}

function monitor(b:Build){
  cover(b,[0,.714,.169],.935,.181,.581,m.tungsten,'metal')
  cover(b,[0,.713,.18],.923,.175,.017,m.shell)
  legend(b,[.052,.785,.1809],.534,.028,'MINUS EIGHTY LAB FREEZER FOR ISS (MELFI)')
  legend(b,[-.297,.746,.1807],.244,.019,'MELFI  −80 °C  ELECTRONIC UNIT','foil')
  for(let j=0;j<2;j++){
    const y=.715-j*.058
    for(let i=0;i<5;i++){
      const x=-.416+i*.034
      led(b,x,y,.18,i!==2&&i%2===j,i===3?0xc3671b:0x9ac239,.004)
      b.detail(()=>legend(b,[x,y+.012,.1806],.023,.008,i<4?'D'+(i+1):'RUN'))
    }
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.144+.032
    const y=.674
    cover(b,[x,y,.183],.13,.075,.005,m.aluminum)
    toggle(b,[x-.042,y,.184],.0081,i!==3)
    digits(b,[x+.021,y,.184],.069,.031,['-94','-95','-35','  2'][i],0xd8331d)
    legend(b,[x+.02,y+.024,.184],.057,.012,'DEWAR '+(i+1))
  }
  digits(b,[.373,.742,.181],.111,.034,' 137',0xd93925)
  legend(b,[.364,.775,.1807],.126,.015,'POWER  W')
  for(const s of sides){
    toggle(b,[.367+s*.029,.675,.18],.009,s>0)
    port(b,[-.211,.677+s*.022,.18],.0122,s>0?'blank':'signal')
    for(const k of [-1,0,1])screw(b,s*.446,.714+k*.068,.18,.0061)
  }
  legend(b,[.011,.738,.181],.187,.021,'FREEZER STATUS')
}

function blanket(b:Build,serial:number){
  cover(b,[0,.45,.114],.932,.35,.586,m.nickel,'metal')
  quilt(b,[0,.458,.162],.841,.328,serial)
  for(const s of sides){
    b.box([s*.43,.45,.17],[.046,.342,.117],m.iron,'metal')
    grab(b,[s*.407,.465,.21],.186,.045,.008,m.aluminum,true)
  }
  // Stowed cold protection gloves and liners, loosely retained with
  // an elastic cord across the quilt. Different loads on each rack.
  const gold=0xbf945c,black=0x252729
  const pair=serial!==2
  if(pair){
    coldGlove(b,[.153,.525,.219],1,black,-.066,5)
    coldGlove(b,[.294,.505,.229],-1,gold,.068,9)
    coldGlove(b,[-.008,.503,.215],-1,gold,-.22,17)
  }else{
    coldGlove(b,[-.182,.519,.215],-1,m.ceramic,-.19,8)
    coldGlove(b,[-.309,.482,.218],1,0xe1dfd3,.181,21)
    coldGlove(b,[.201,.519,.211],1,0x333639,.329,32)
  }
  for(const s of sides){
    const y=.451+.01*s
    line(b,[[-.409,y,.252],[-.275,y+.004,.255],[-.114,y-.013,.249],[.017,y-.016,.243],
      [.241,y+.003,.263],[.409,y+.023,.25]],.0041,{jacket:'braid',color:0xa49b8a,ties:s>0?[.242,.821]:[]})
  }
  if(pair){
    b.at([-.247,.51,.223],()=>{
      cover(b,[0,0,0],.186,.125,.015,m.bone,'soft')
      legend(b,[0,.033,.001],.146,.021,'MELFI  '+serial)
      stock(b,[0,-.009,.001],.109,23)
    },[-.023,.071,.078])
  }
}

function services(b:Build,serial:number){
  const y=-.739
  // End service strip, nitrogen ports and a removable data lead.
  cover(b,[0,y,.149],.937,.141,.627,m.nickel,'metal')
  cover(b,[0,y,.154],.92,.127,.007,m.deck)
  studs(b,[0,y,.155],.897,.101,false)
  const x=serial===1?1:-1
  for(let i=0;i<5;i++){
    const pos=x*(-.39+.092*i)
    port(b,[pos,y,.154],.0206,(['blank','supply','return','signal','power'] as const)[i])
    b.detail(()=>legend(b,[pos,y+.041,.155],.053,.014,['VENT','IN','OUT','RS422','PWR'][i]))
  }
  patch(b,[x*.089,y,.154],[x*.363,y,.154],[
    [.146*x,y-.009,.269],[.276*x,y+.014,.296],[.352*x,y+.042,.249],
  ],.011,{jacket:'loom',ties:[.26,.656],tags:[[.432,'DATA 1']]})
  stock(b,[x*.224,y,.156],.13,serial)
}

export function freezer(b:Build,w:number,h:number,serial:number){
  b.fitting('MELFI '+serial,[0,0,0],w,h,()=>{
    b.box([0,0,-.521],[.945,1.625,.033],m.iron,'metal')
    for(const s of sides){
      b.box([.471*s,0,-.205],[.011,1.608,.749],m.tungsten,'metal')
      b.box([.468*s,0,.181],[.014,1.608,.024],m.aluminum,'metal')
    }
    for(let i=0;i<4;i++)b.at([(i%2?1:-1)*pitch,ys[Math.floor(i/2)],z],()=>vessel(b,i+1,serial))
    monitor(b)
    blanket(b,serial)
    services(b,serial)
    const gap=h*.5-.811
    if(gap>.039){
      const y=.811+gap*.5
      for(const s of sides){
        cover(b,[0,y*s,.145],w-.014,gap-.002,.627,m.deck)
        studs(b,[0,y*s,.145],w-.042,gap-.019,false)
        for(const t of sides){
          const x=.286*t
          if(s===1)vent(b,[x,y,.146],.27,gap*.586,true)
          else{
            b.box([x,-y,.147],[.268,gap*.631,.004],m.aluminum,'metal')
            for(let j=-1;j<=1;j++)port(b,[x+.085*j,-y,.15],.0131,j===1?'power':'blank')
          }
        }
      }
      stock(b,[0,-y,.146],.134,serial)
      legend(b,[0,y,.146],.201,.029,'MELFI  '+serial,'foil')
    }
    const s=serial===1?1:-1
    for(const t of sides){
      const x=t*.514
      b.box([x,0,.197],[.016,1.592,.036],m.nickel,'metal')
      for(let j=-7;j<=7;j++)b.disc([x,j*.1,.216],.0048,.005,m.iron,'metal',8)
    }
    grab(b,[s*.512,.019,.205],1.141,.077,.014,m.blue,true)
  })
}
