import {feed} from '../../../src/station/lab-feed'
import {Build,type XYZ} from '../mesh'
import {plantChamber} from './plant-chamber'
import {plantHarness} from './plant-harness'
import {plantSystems} from './plant-systems'
import {merlin} from './merlin'
import {adsep} from './adsep'
import {plantDoor} from './plant-door'
import {plantTray} from './plant-tray'
import {auxiliaryRow,midDeck} from './express-rack'
import {distributionPanel} from './utilities'
import {cover,grab,led,metal as m,screw} from './mechanical'
import {stock,legend} from './markings'
import {elbowArm} from './notebook'
import {line} from './lines'
import {pad} from './restraints'
import {port} from './ports'

const pair=[-1,1],dark=0x252831,caseBlue=0x213546

function monitor(b:Build){
  const center:XYZ=[.15,.431,.195]
  const angle:XYZ=[.087,-.151,-.068]
  const end:XYZ=[.157,.437,.139]
  elbowArm(b,[.331,.477,.023],[.347,.366,.128],end)
  b.at(center,()=>{
    cover(b,[0,0,.005],.31,.242,.017,dark,'rubber',.012)
    cover(b,[0,0,.008],.305,.237,.005,0x13151a,'rubber',.011)
    b.display([0,0,.00874],.268,.201,feed.plant)
    for(const s of pair){
      for(const k of pair){
        cover(b,[s*.134,k*.113,.011],.049,.021,.028,caseBlue,'rubber',.007)
        cover(b,[s*.151,k*.092,.012],.016,.047,.029,caseBlue,'rubber',.004)
        screw(b,.146*s,.111*k,.011,.00246,true)
      }
      b.box([.097*s,0,-.018],[.016,.221,.017],0x17191e,'rubber')
      b.box([0,.053*s,-.021],[.211,.013,.022],caseBlue,'rubber')
    }
    b.box([0,0,-.02],[.134,.097,.026],m.iron,'metal')
    b.disc([0,0,-.035],.042,.016,m.tungsten,'metal',14)
    b.disc([0,.111,.0084],.0034,.002,0x323a3e,'metal',10)
    led(b,.011,.111,.0083,true,0x86be8a,.0017)
    b.disc([.144,0,.0096],.0071,.002,m.iron,'rubber',13)
    b.disc([.144,0,.011],.0061,.0016,dark,'rubber',13)
    legend(b,[-.066,-.111,.0086],.073,.012,'APH  /  PH-04','dark')
    stock(b,[.074,-.111,.00855],.041,12)
    b.box([-.162,.001,.001],[.024,.016,.011],m.iron,'rubber',.003)
  },angle)
  port(b,[.067,.369,.014],.01,'plug')
  line(b,[[-.019,.444,.17],[-.033,.446,.161],[-.031,.411,.132],
    [.009,.338,.103],[.051,.345,.071],[.067,.369,.04]],
    .0036,{color:0x272729,ties:[.153,.718]})
}

function upper(b:Build){
  b.at([0,.857,0],()=>distributionPanel(b,{occupied:[0,1,2,3,4,5],live:[0,1,2]}))
  merlin(b)
  adsep(b)
  b.at([.235,.341,0],()=>midDeck(b,.313,6))
  pad(b,[.122,.387,.014],.083,.037)
  pad(b,[.32,.285,.014],.059,.029)
  b.at([0,.148,0],()=>auxiliaryRow(b))
  b.at([0,.063,0],()=>distributionPanel(b,{lower:true,live:[0,1,2,3],occupied:[0,1,2,3,4,5,6,7],wet:[0,1]}))
  grab(b,[-.487,.414,.013],.531,.096,.012,0x1d6091,true)
  monitor(b)
}

export function plantHabitat(b:Build,w:number,h:number){
  b.fitting('Advanced Plant Habitat',[0,0,.141],w,h,()=>{
    b.box([0,0,-.566],[.948,h,.014],m.iron,'metal')
    b.box([.235,.462,-.066],[.47,.907,.082],0x555657,'metal')
    for(const s of pair)b.box([s*.468,0,-.271],[.011,h,.555],0x54514e,'metal')
    upper(b)
    plantSystems(b)
    plantHarness(b)
    b.at([.109,-.291,0],()=>{
      plantChamber(b)
      plantDoor(b)
      plantTray(b)
    })
  })
}
