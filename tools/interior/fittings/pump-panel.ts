import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,studs} from './mechanical'
import {legend,stock} from './markings'
import {selector,toggle,port} from './ports'
import {digits} from './digits'

// Pump and valve control of the experiment airlock, between the two
// windows. Its cable runs over the chamber to the hatch.
export function pumpPanel(b:Build){
  const z=.094
  cover(b,[0,0,z],.224,.329,z-.004,0xcbcac1,'paint',.014)
  cover(b,[0,.004,z+.0025],.206,.296,.004,0xdedcd2,'paint',.008)
  studs(b,[0,.004,z+.0025],.186,.274,true,.0042)
  const f=z+.0025
  legend(b,[0,.1335,f+.0006],.112,.0165,'JEM AIRLOCK','blue')
  // Chamber pressure, read before anybody touches the crank.
  cover(b,[-.028,.094,f+.007],.108,.045,.008,m.gun,'polymer',.005)
  digits(b,[-.028,.094,f+.0075],.086,.028,'101.3',0x9fe06a)
  legend(b,[.058,.101,f+.0006],.034,.0105,'kPa','light')
  legend(b,[-.028,.0625,f+.0006],.088,.0095,'CHAMBER PRESSURE','foil')
  for(const [i,text] of ['SEALED','PUMP','FAULT'].entries()){
    const y=.034-i*.0175
    led(b,.036,y,f,i===0,i===2?0xe0432f:i?0xe8a02d:0x4ec571,.0042)
    legend(b,[.066,y,f+.0006],.038,.0095,text,'light')
  }
  b.at([-.042,.014,f],()=>{
    b.disc([0,0,.001],.0335,.0028,0xb9b8af,'metal',36)
    selector(b,[0,0,.0024],.0235,.62)
    for(const [a,text] of [[2.36,'VENT'],[1.57,'OFF'],[.78,'EVAC']] as const)
      b.detail(()=>legend(b,[.0475*Math.cos(a),.0405*Math.sin(a),.0006],.026,.009,text,'light'))
  })
  for(const [i,text] of ['POWER','PUMP','VALVE'].entries()){
    const x=(i-1)*.056
    toggle(b,[x,-.07,f],.0072,i!==1)
    legend(b,[x,-.0415,f+.0006],.04,.0095,text,'foil')
  }
  stock(b,[.05,-.122,f+.0006],.066,63)
  legend(b,[-.052,-.122,f+.0006],.072,.0125,'CHECK HATCH FIRST','red')
  b.at([0,-.1645,.045] as XYZ,()=>port(b,[0,0,0],.012,'plug'),[Math.PI/2,0,0])
}
