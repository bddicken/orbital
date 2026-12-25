import {Build,type XYZ} from '../mesh'
import {cover,led,metal as m,screw} from './mechanical'
import {legend,inscription,stock} from './markings'
import {dataSocket,port,toggle} from './ports'
import {powerPin,dataPin} from './utilities'
import {line} from './lines'

const sides=[-1,1],paint=0xd1d0c9
// Forward wall, top-right locker over the habitat. The two front
// sections have separate fasteners and raised power switch guards.
export function adsep(b:Build){
  cover(b,[.235,.655,.004],.463,.308,.044,m.iron,'metal')
  cover(b,[.235,.655,.014],.46,.303,.027,paint)
  for(const s of sides){
    const x=.235+s*.11
    cover(b,[x,.596,.017],.219,.163,.005,0xd6d4cc)
    for(const k of sides)for(let j=-2;j<=2;j++){
      screw(b,x+.049*j,.596+k*.071,.017,.0036)
      b.detail(()=>screw(b,x+.098*k,.596+j*.026,.017,.0031))
    }
    inscription(b,[x,.59,.0175],.128,.024,['*MODULE   '+(s<0?'B':'C')],paint,.00071)
  }
  b.box([.131,.737,.0147],[.0015,.12,.001],m.tungsten,'metal')
  b.box([.306,.737,.0147],[.0015,.12,.001],m.tungsten,'metal')
  inscription(b,[.213,.782,.0146],.112,.027,['*ADSEP  2'],0xe7e7e5)
  stock(b,[.243,.76,.01474],.06,7)
  legend(b,[.378,.738,.0146],.119,.025,'ADSEP','blue')
  for(const [i,v] of [.724,.681].entries()){
    const p:XYZ=[.072,v,.014],x=(i?powerPin:dataPin)[2]
    port(b,p,i?.0158:.0138,'plug',-1)
    port(b,[x,.854,.0064],i?.0164:.0144,'plug',-1)
    led(b,.099,v+.009,.014,true,0x5c9e51,.0032)
    b.detail(()=>legend(b,[.071,v-.02,.0146],.039,.008,i?'PWR  J1':'DATA J2'))
    const u=x+.074+.033*i
    line(b,[[x,.854,i?.049:.044],[x,.857,.083],[u,.808,.14],[u+.053,.758,.148],
      [u+.011,.724-i*.024,.151],[.113,v,.118],[.074,v,.091],[.072,v,i?.055:.05]],
      i?.0072:.0041,{jacket:i?'loom':'insulation',color:m.tape,ties:[.187,.434,.639,.846],
        leads:[0x43996a,m.ceramic,m.shell,0xc75533,m.ceramic],tags:[[.51,'serial']],index:i+11})
  }
  dataSocket(b,[.099,.636,.018],.043)
  for(const s of sides){
    const x=.219+s*.042
    cover(b,[x,.717,.017],.071,.063,.004,m.ceramic)
    toggle(b,[x,.72,.017],.0076,true)
    led(b,x+.022,.731,.0175,true,0x77bf47,.0041)
    legend(b,[x,.693,.0177],.044,.011,s<0?'POWER':'CTRL')
  }
}
