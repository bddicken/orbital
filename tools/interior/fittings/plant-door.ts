import {Build,type XYZ} from '../mesh'
import {rim,roundRect} from './shell'
import {polygon,stamp} from './punch'
import {cover,grab,metal as m,screw} from './mechanical'
import {legend,stock} from './markings'

const pair=[-1,1],dark=0x20252c,alu=0x9f9f97,ivory=0xe6e5de
const joint:XYZ=[0,-.287,.039]

// The opaque white light cover is folded and secured above the
// viewing window. Its rolled return and seams move with the door.
function shade(b:Build){
  const layers:XYZ[][]=[]
  for(let i=0;i<=38;i++){
    const u=i/38,x=.434*(u-.5)
    const edge=Math.sin(u*Math.PI)
    const wave=Math.sin(23*u)+.52*Math.sin(46*u)
    const y=.22+edge*.00385*wave
    const slack=.0056*Math.sin(u*13)
    const fold=.0024*Math.cos(u*26)+.0031*Math.sin(43*u)
    const ring=[[.032,.041],[.039,.048],[.036,.056],[.02,.063],
      [-.019,.068],[-.031,.08],[-.011,.084],[.023,.078],[.028,.083],
      [.011,.089],[-.033,.092],[-.041,.084],[-.037,.069],[-.018,.061],[.011,.055],[.02,.042]]
    layers.push(ring.map(([dy,z],k):XYZ=>[x+.00097*Math.sin(k+i*.31),
      y+dy*(.937+.041*wave)+slack*Math.sin(k*.397),z+fold+.00142*Math.sin(k+11*u)]).reverse())
  }
  b.loft(layers,(_,j)=>j===4||j===8?0xc6c4b8:ivory,'soft')
  for(const j of [4,10])b.cable(layers.map(loop=>loop[j]),.00153,ivory,'soft',37,5)
  for(const s of pair){
    const x=.165*s
    b.cable([[x,.246,.039],[x,.258,.08],[x,.249,.092],[x,.187,.095],
      [x,.172,.082],[x,.18,.05]],.0034,0xb3aa9e,'soft',11,6)
    cover(b,[x,.221,.098],.021,.063,.007,m.tape,'soft',.003)
    screw(b,x,.243,.098,.0032)
  }
  stock(b,[.044,.211,.0935],.073,14)
}

export function plantDoor(b:Build){
  rim(b,[0,0,.002],.58,.597,.021,.037,.034,alu,'metal',6)
  rim(b,[0,0,.006],.526,.543,.03,.012,.02,0x35332e,'rubber',5)
  for(const s of pair){
    const x=s*.162
    for(const end of pair){
      const a=x+.05*end
      b.box([a,-.286,.009],[.033,.016,.034],alu,'metal')
      b.box([a,-.286,.029],[.032,.015,.022],m.nickel,'metal')
      b.rod([a-.016,-.287,.039],[a+.016,-.287,.039],.008,alu,'machined',12)
    }
    for(let i=-2;i<=2;i++){
      screw(b,s*.279,.099*i,.002,.0046)
      screw(b,.117*i,.281*s,.002,.0043)
    }
  }
  b.part({name:'APH door',labels:['Open habitat','Close habitat'],pivot:joint,
    axis:[1,0,0],angle:1.619,seconds:1.22,shift:[0,0,0]},d=>{
    rim(d,[0,.001,.042],.544,.544,.038,.039,.031,dark,'metal',6)
    rim(d,[0,.001,.044],.477,.476,.049,.011,.008,m.iron,'metal',6)
    rim(d,[0,.001,.031],.472,.476,.047,.008,.019,m.gun,'rubber',6)
    stamp(d,polygon(roundRect(.466,.465,.042,0,8)),.027,.007,0xc2d6df,'instrumentGlass',8)
    for(const sign of pair){
      const x=.162*sign
      d.rod([x-.032,-.287,.039],[x+.032,-.287,.039],.0085,alu,'machined',14)
      d.box([x,-.268,.032],[.051,.046,.016],alu,'metal')
      d.box([x,-.259,.043],[.058,.027,.006],m.tungsten,'metal')
      for(const s of pair)screw(d,x+s*.018,-.26,.046,.0036)
      for(let i=-3;i<=3;i++){
        const y=.068*i
        screw(d,.258*sign,y,.042,.0044,true)
        if(i!==0&&Math.abs(i)!==2)continue
        d.disc([.247*sign,y,.044],.008,.009,alu,'machined',12)
        d.disc([.247*sign,y,.052],.005,.011,m.iron,'metal',8)
      }
      cover(d,[.14*sign,.25,.047],.041,.019,.011,m.nickel,'metal')
      for(const s of pair)screw(d,.14*sign+.013*s,.25,.047,.00321)
    }
    grab(d,[0,.242,.048],.138,.078,.0073,alu)
    legend(d,[0,-.251,.0427],.139,.022,'PLANT HABITAT','dark')
    stock(d,[-.083,-.249,.0426],.027,7)
    shade(d)
  })
}
