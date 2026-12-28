import {orlanDisplay as lcd} from '../../src/crew/orlan'
import {Build,type XYZ,type Rect} from '../interior/mesh'
import {annulus,turned} from '../interior/fittings/rings'
import {hook} from '../interior/orlan-rig'
import {cover,teflon,alu,steel,ivory,thread,black,graphite,edge,panel} from '../emu/textile'
import {idTag} from '../emu/insignia'
import {chestPatch} from './markings'

const {PI}=Math
const web=0xad2b38,tan=0xc8bda8,alloy=0xb0a993
const h=1.11,d=.16
function mirrored(text:string,paper='#dcd6c9',ink='#27272a'):Rect{
  const [x,y,w,t]=idTag(text,paper,ink)
  return [x+w,y,-w,t]
}

// Six top retainers and a returned strip along the side of the chest
// electronics pouch. The white shoes slide inside the metal loops.
function fastener(b:Build){
  b.box([0,0,0],[.028,.042,.007],alu,'metal',.0018)
  b.box([0,-.001,.003],[.024,.033,.003],0x655f58,'metal')
  for(const x of [-.012,.012])b.rod([x,.019,0],[x,-.017,.007],.00185,teflon,'paint',6)
  b.rod([-.012,-.017,.007],[.012,-.017,.007],.00184,teflon,'paint',6)
  b.box([0,.001,.006],[.013,.036,.005],teflon,'paint')
  b.box([0,.009,.009],[.021,.012,.004],0xdedfd8,'paint')
  for(const y of [-.01,-.007,-.004])b.box([0,y,.0086],[.012,.0012,.0007],alu,'metal')
}
function electronics(b:Build){
  cover(b,[-.091,.145,.056],[.197,.211,.126],.029,13,.56,0xe4dfd0)
  b.box([-.091,.23,.073],[.181,.058,.088],0xb5b3a5,'metal',.008)
  b.at([-lcd.x,lcd.y-h,-lcd.z-d],()=>{
    b.box([0,0,-.006],[.16,.081,.011],0xdad8ce,'paint',.004)
    b.box([0,0,-.0019],[.136,.058,.0034],graphite,'metal',.0015)
    for(const x of [-.074,.074])for(const y of [-.027,0,.027])
      b.disc([x,y,-.0004],.0049,.004,y===0?0x5d6971:alu,'metal',10)
  },[-PI/2,0,0])
  b.box([-.098,.237,.113],[.179,.04,.019],ivory,'soft',.006)
  for(let i=0;i<6;i++)b.at([-.171+.029*i,.243,.123],()=>fastener(b))
  for(let i=0;i<4;i++)b.at([.005,.118+.033*i,.102],()=>fastener(b),[0,.243,-PI*.5])
  cover(b,[-.116,.161,.117],[.128,.082,.012],.005,3,.12,web,undefined,.018)
  b.box([-.116,.161,.121],[.124,.078,.006],0x162952,'soft',.003)
  b.decal([-.116,.161,.1243],.119,.074,chestPatch())
  for(const x of [-.165,-.013])edge(b,u=>[x,.065+.15*u,.113],22,.0022,thread)
  b.at([-.096,.084,.115],()=>{
    turned(b,[0,0,0],[[.029,-.009],[.028,.007],[.022,.014],[.014,.013],[.012,.009],[.013,0]],teflon,'paint',28)
    b.disc([0,0,.009],.016,.005,graphite,'metal',20)
    b.disc([0,0,.012],.011,.004,ivory,'paint',18)
    for(let i=0;i<3;i++){
      const a=2*PI*i/3
      b.disc([.022*Math.cos(a),.022*Math.sin(a),.0125],.0022,.002,steel,'metal',8)
    }
  })
  // Video camera in a padded cover with an orange restraint.
  b.at([-.019,.131,.142],()=>{
    cover(b,[0,0,-.009],[.092,.078,.076],.021,7,.57,ivory,undefined,.014)
    b.box([0,0,.028],[.057,.05,.013],0x222429,'paint',.004)
    b.box([.009,0,.035],[.036,.039,.007],black,'rubber',.003)
    annulus(b,[.009,0,.041],.017,.013,.007,0x353635,'metal',23)
    b.sphere([.009,0,.038],[.012,.012,.0034],0x172233,'metal')
    for(const x of [-.022,.023])for(const y of [-.021,.021])b.disc([x,y,.035],.0016,.0015,steel,'metal',7)
    b.disc([-.018,.011,.036],.004,.003,0x4a3436,'metal',10)
    b.rod([-.054,-.034,-.006],[-.054,.036,-.006],.005,0xd88b2e,'paint',12)
    for(const s of [-1,1])b.cable([[-.027,s*.033,-.002],[-.038,s*.04,.014],[-.052,s*.031,.009],
      [-.055,s*.03,-.012],[-.062,s*.025,-.02]],.0046,0xb55b27,'soft',13)
  },[-.082,.043,0])
}

function oxygen(b:Build){
  cover(b,[.074,.226,.038],[.118,.076,.081],.021,21,.56,ivory)
  b.at([.074,.236,.079],()=>{
    b.box([0,0,-.004],[.103,.046,.009],0xf1efe6,'soft',.004)
    b.decal([0,.009,.0008],.094,.019,idTag('ОРЛАН-МКС','#efece3'))
    b.decal([0,-.01,.0008],.034,.015,idTag('№ 5','#efece3'))
  },[-.16,.073,.014])
  // The emergency lever, fan and oxygen legends face the inspection
  // mirror. The suit number and agency insignia read normally.
  cover(b,[.08,.024,.044],[.169,.154,.103],.024,41,.39,0xe4dbca)
  b.at([.052,.04,.111],()=>{
    b.box([0,0,-.011],[.077,.084,.03],alloy,'metal',.004)
    b.box([0,.004,.003],[.074,.072,.008],0xdcd6c9,'soft',.003)
    for(const [i,line] of ['АВАР. ОТКЛ.','ИНЖ.','РЕЗ.   ОСН.'].entries())
      b.decal([0,.027-.024*i,.0071],i===1?.032:.067,.012,mirrored(line))
    b.box([0,-.047,-.008],[.066,.021,.02],0xeeeae2,'paint',.003)
    b.decal([0,-.047,.0023],.059,.011,mirrored('РЕЗ.   ОСН.','#eeeae2'))
    b.box([0,.051,-.014],[.014,.032,.018],steel,'metal')
    b.cable([[0,.053,-.005],[-.008,.076,.007],[-.016,.09,.001],[-.019,.112,-.032],
      [.033,.115,-.053],[.076,.092,-.065]],.0058,web,'soft',19,6)
  },[-.09,.09,0])
  b.at([.124,.041,.107],()=>{
    b.box([0,0,-.012],[.063,.08,.025],ivory,'paint',.005)
    b.disc([0,0,.001],.019,.008,black,'rubber',20)
    b.box([.002,0,.009],[.011,.04,.014],teflon,'paint',.003)
    b.decal([0,.029,.001],.051,.012,mirrored('ТЕПЛО','#e8dfcc','#b12d26'))
    b.decal([0,-.029,.001],.051,.012,mirrored('ХОЛОД','#e8dfcc','#20528e'))
  },[0,.26,.04])
  // Lever on the opposite side and its raised circular seat.
  b.at([-.106,-.04,.029],()=>{
    b.disc([0,0,0],.043,.034,alloy,'metal',28)
    annulus(b,[0,0,.023],.034,.018,.011,steel,'metal',24)
    b.rod([0,0,.015],[.046,.058,.065],.009,steel,'metal',12)
    b.sphere([.046,.058,.065],[.019,.02,.019],teflon,'paint')
    for(let j=0;j<6;j++){
      const a=.77+.23*j
      b.disc([.027*Math.cos(a),.027*Math.sin(a),.0233],.0018,.0015,j>3?web:black,'paint',7)
    }
  })
}

// Keep the carrier inside the swept volume of the chest console. Tools
// and test equipment carried in some of the photos are mission specific.
function carrier(b:Build){
  b.box([0,-.133,.037],[.144,.101,.071],steel,'metal',.013)
  b.box([0,-.137,.075],[.126,.083,.023],0xbbb4a4,'metal',.006)
  for(const s of [-1,1]){
    b.box([s*.045,-.136,.093],[.024,.065,.026],steel,'metal',.004)
    b.rod([s*.045,-.104,.104],[s*.045,-.176,.104],.006,alu,'metal',12)
    b.rod([s*.045,-.164,.104],[s*.145,-.161,.114],.009,alloy,'metal',12)
    b.rod([s*.146,-.16,.111],[s*.146,-.055,.109],.007,alu,'metal',10)
    b.rod([s*.146,-.055,.109],[s*.151,-.037,.015],.007,steel,'metal',10)
    b.disc([s*.146,-.139,.118],.01,.026,steel,'metal',10)
    // The folded bails pass through the rings at either end of the bar.
    b.hoop([s*.116,-.162,.114],.015,.0036,alu,'metal',18)
    hook(b,[s*.111,-.136,.117],[.23,-.12*s,.41*s],alloy,.84)
    b.cable([[s*.11,-.158,.104],[s*.074,-.178,.14],[s*.044,-.163,.155],
      [s*.026,-.122,.137],[s*.038,-.135,.097]],.0029,thread,'soft',23,6)
  }
  b.rod([-.148,-.165,.115],[.148,-.165,.115],.0076,alu,'metal',16)
  b.box([0,-.165,.128],[.061,.037,.029],0x6c665d,'metal',.004)
  for(let i=0;i<6;i++)b.box([-.021+.0084*i,-.165,.144],[.0046,.031,.006],alloy,'metal')
  const anchor:XYZ=[-.02,-.071,.119]
  b.rod([-.013,-.138,.104],anchor,.011,steel,'metal')
  b.disc(anchor,.022,.029,alu,'metal',15)
  b.cable([anchor,[-.06,-.061,.121],[-.088,-.072,.055],[-.143,-.082,.024]],.0041,teflon,'soft',18)
  panel(b,3,14,(u,v)=>[.1+.022*u-.121*v,-.112-.019*Math.sin(PI*v),.116+.037*Math.sin(PI*v)],tan)
}

export function controller(b:Build){
  b.at([0,h,-d],()=>{
    electronics(b)
    oxygen(b)
    carrier(b)
  },[0,PI,0])
}
