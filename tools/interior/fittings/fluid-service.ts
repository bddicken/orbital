import {Path,Shape} from 'three'
import {Build,TAU,type XYZ} from '../mesh'
import {cover,gauge,metal as m,screw,studs} from './mechanical'
import {legend,placard,stock,warning} from './markings'
import {line,loops,plumbing} from './lines'
import {port} from './ports'
import {annulus} from './rings'
import {hole,stamp} from './punch'

const pair=[-1,1]
const finish=0xb2a068,lip=0xc2b078,steel=0xbfbdb2
const oRing=0x43443e,ink=0x292b2e,strap=0x47534d

// Curved hand slots machined all the way through the two end frames
// on the portable fluid control pump. Keep the centre spider open.
function endRing(b:Build,pump:boolean){
  if(!pump){
    annulus(b,[0,0,.0075],.192,.164,.019,finish,'metal',48)
    return
  }
  const sheet=new Shape()
  sheet.absarc(0,0,.19,0,TAU,false)
  for(let i=0;i<12;i++){
    const t=i*TAU/12,d=.207,slot=new Path()
    const at=(angle:number,r:number)=>[Math.cos(angle)*r,Math.sin(angle)*r] as const
    slot.absarc(0,0,.182,t+d,t-d,true)
    slot.absarc(...at(t-d,.175),.007,t-d,t-d-Math.PI,true)
    slot.absarc(0,0,.168,t-d,t+d,false)
    slot.absarc(...at(t+d,.175),.007,t+d+Math.PI,t+d,true)
    slot.closePath()
    sheet.holes.push(slot)
    if(i%3===0){
      const q=t,window=new Path()
      const u=q+.074,v=q+Math.PI*.5-.074
      window.absarc(0,0,.16,v,u,true)
      window.lineTo(...at(q+.249,.047))
      window.absarc(0,0,.047,q+.249,q+Math.PI*.5-.249,false)
      window.lineTo(...at(v,.16))
      window.closePath()
      sheet.holes.push(window)
      for(const r of [.061,.094,.127])hole(sheet,...at(t,r),.0065)
    }
  }
  hole(sheet,0,0,.021)
  stamp(b,sheet,.006,.012,finish,'metal',8)
  b.detail(()=>annulus(b,[0,0,.007],.191,.186,.014,lip,'metal',48))
}

function frame(b:Build,pump:boolean){
  const len=pump?.222:.246
  for(const s of pair){
    const y=s*len
    b.at([0,y,0],()=>endRing(b,pump),[-s*Math.PI/2,0,0])
    b.box([0,y,-.185],[.246,.038,.066],m.gun,'rubber',.009)
    for(const d of pair){
      b.box([d*.13,y,-.16],[.055,.03,.111],m.nickel,'metal')
      b.box([d*.118,y,-.118],[.042,.049,.024],m.iron,'rubber')
    }
  }
  for(let i=0;i<4;i++){
    const a=(i+.5)*TAU/4
    const x=Math.cos(a)*.178,z=Math.sin(a)*.178
    b.rod([x,-len,z],[x,len,z],pump?.0126:.009,finish,'metal',14)
    for(const s of pair){
      b.rod([x,(len-.014)*s,z],[x,(len+.008)*s,z],.0154,lip,'metal',12)
      b.rod([x,(len+.008)*s,z],[x,(len+.013)*s,z],.0116,m.silver,'metal',6)
      b.rod([x,(len-.016)*s,z],[x,(len-.044)*s,z],.0138,s===1?m.black:0x8e7230,'rubber',10)
    }
    if(pump&&z>0){
      b.at([x,.091,z],()=>{
        b.rod([0,-.041,0],[0,.041,0],.0131,0x9d905f,'metal',12)
        legend(b,[0,0,.01355],.075,.014,'HOLD HERE','foil')
      },[0,0,-Math.PI/2])
    }
  }
}

function supply(b:Build){
  frame(b,false)
  b.rod([0,-.221,0],[0,.221,0],.152,0x979385,'metal',42)
  for(const s of pair){
    b.at([0,s*.222,0],()=>{
      b.sphere([0,0,-.008],[.151,.151,.017],steel,'metal')
      b.disc([0,0,.008],.088,.004,steel,'metal',28)
      for(const t of [-.026,-.009,.002])
        b.disc([0,0,t],.154,.004,t<0?finish:steel,'metal',40)
      b.disc([0,0,.014],.036,.014,m.nickel,'metal',12)
      b.disc([0,0,.023],.028,.01,m.silver,'metal',6)
      b.disc([0,0,.033],.017,.014,m.nickel,'metal',10)
      for(const x of pair){
        b.box([.136*x,0,.017],[.08,.029,.012],lip,'metal')
        screw(b,.112*x,0,.023,.009)
      }
    },[-s*Math.PI/2,0,0])
  }
  b.box([0,.069,.15],[.113,.089,.006],0x978f7f,'metal',.003)
  stock(b,[0,.081,.1533],.093,11)
  legend(b,[0,.053,.15342],.106,.018,'SUPPLY TANK','foil')
  b.detail(()=>{
    for(const x of [-.118,-.107,.091]){
      const z=Math.sqrt(.152**2-x*x)
      b.rod([x,-.196,z],[x,.2,z],.00071,m.tungsten,'metal',6)
    }
  })
  const coil=loops([.006,.031,.279],.134,.119,2.42,.0067,-Math.PI/2)
  b.at([0,0,0],()=>{
    line(b,[[.119,-.022,.244],[.099,-.046,.262],...coil,[-.094,.113,.301],[-.098,.119,.269]],
      .003,{jacket:'insulation',color:m.ceramic,ties:[.041,.229,.442,.649,.801],tags:[[.55,'FSS']]})
  },[-Math.PI*.5,0,0])
  line(b,[[0,-.252,0],[-.003,-.296,.062],[.021,-.312,.164],[.13,-.318,.207],[.211,-.275,.167]],
    .014,{jacket:'braid',ties:[.38],tags:[[.609,'serial']]})
}

function pump(b:Build){
  frame(b,true)
  // Three valve bonnets, mode selector, plumbing and dual manometers.
  for(const s of pair){
    const x=s*.067
    b.rod([x,-.159,-.011],[x,.138,-.011],.052,steel,'metal',22)
    for(const y of [-.15,-.07,.076,.13]){
      b.rod([x,y,-.011],[x,y+.018,-.011],.058,m.nickel,'metal',16)
      b.rod([x,y+.017,-.011],[x,y+.021,-.011],.059,steel,'metal',16)
    }
    b.box([x,.062,.048],[.11,.11,.066],0x8c826f,'metal',.009)
    b.disc([x,.071,.1],.042,.051,steel,'metal',20)
    gauge(b,[x,.071,.126],.051,s===1?.177:.624,s===1?60:100)
    cover(b,[x,.008,.0832],.088,.018,.012,m.aluminum,'metal',.003)
    legend(b,[x,.008,.084],.081,.014,s===1?'INLET':'OUTLET','foil')
    const ty=s>0?.159:-.16
    plumbing(b,[[x,ty-.031*s,-.012],[x,ty+.013*s,-.012],[-x,ty+.013*s,-.012],[-x,ty-.032*s,-.012]],.014)
    b.disc([x*1.943,ty+.138*s,-.188],.023,.044,m.iron,'metal',12)
    port(b,[x*1.943,ty+.138*s,-.168],.016,'hose')
    b.rod([x,ty,-.011],[x,ty,.033],.018,m.tungsten,'metal',6)
    port(b,[x,ty,.033],.021,'hose')
    line(b,[[x,ty,.092],[x*.991,ty,.151],[x*1.247,ty+.038*s,.191],
      [x*1.53,ty+.083*s,.183],[x*1.529,ty+.09*s,.099],[x*1.82,ty+.11*s,.082],
      [x*1.943,ty+.138*s,.014],[x*1.943,ty+.138*s,-.149]],.009,{jacket:'braid',tags:[[.523,'FSS']]})
  }
  cover(b,[0,-.063,.086],.161,.109,.055,m.nickel,'metal',.015)
  for(const i of [-1,0,1]){
    const x=i*.053,y=-.078+.014*Math.abs(i)
    b.disc([x,y,.1],.037,.037,finish,'metal',18)
    b.disc([x,y,.12],.032,.004,lip,'metal',16)
    const h=i===0?.024:.01
    b.disc([x,y,.122+h*.5],.0094,h,m.aluminum,'metal',6)
    if(!i){
      b.at([x,y,.146],()=>{
        b.box([.031,0,0],[.082,.019,.009],m.nickel,'metal',.002)
        b.disc([0,0,.006],.0041,.003,m.iron,'metal',7)
      },[0,0,.223])
    }
  }
  legend(b,[0,-.018,.087],.063,.011,'MODE','foil')
  // A laminated instruction card is secured to the cage with cord.
  b.at([.034,-.193,.181],()=>{
    b.box([0,0,0],[.164,.128,.003],0xe0ddcf,'soft',.0014)
    placard(b,[0,-.011,.002],.139,.085,1)
    legend(b,[0,.045,.002],.115,.019,'Purge Mode')
    line(b,[[-.159,.026,-.055],[-.106,.026,.002],[-.069,.027,.005],[.047,.028,.007],
      [.088,.03,.003],[.092,.033,-.055]],.0032,{color:strap,jacket:'fabric'})
  },[-.069,-.074,.056])
}

export function fluidService(b:Build){
  cover(b,[0,0,-.006],.892,.998,.106,0xb8b9b5,'paint')
  for(const s of pair){
    const x=s*.214
    cover(b,[x,0,.002],.408,.971,.027,0xcbccc6,'paint')
    studs(b,[x,0,.002],.374,.927)
    b.at([x,.036,.21],()=>s<0?supply(b):pump(b))
    for(const k of pair){
      const p:XYZ=[x+.129*k,-.339,.002]
      b.disc(p,.027,.014,oRing,'rubber',12)
      if(s>0)port(b,p,.0225,'hose')
      else port(b,p,.021,k>0?'supply':'return')
    }
    legend(b,[x,.436,.0025],.174,.021,s===1?'FCPA':'FSS   /   WATER')
    warning(b,[x+.147,.423,.0025],.078,'lift')
  }
  const supplyLine:XYZ[]=[[-.003,-.239,.377],[.027,-.305,.365],[.131,-.35,.289],[.173,-.372,.151],
    [.116,-.369,.094],[.085,-.339,.066]]
  line(b,supplyLine,.014,{jacket:'braid',tags:[[.68,'SUPPLY']]})
  const jumper=loops([-.106,-.369,.153],.202,.092,1.75,.024,.12)
  line(b,[[.343,-.339,.064],[.308,-.346,.124],[.215,-.355,.146],...jumper,
    [.155,-.462,.184],[.336,-.454,.176],[.382,-.541,.088],[.381,-.613,.066]],
    .0108,{jacket:'braid',tags:[[.47,'RETURN']],ties:[.097,.246,.623,.876]})
  for(const s of pair){
    b.box([.074*s,-.464,.099],[.021,.027,.188],ink,'rubber')
    b.rod([.074*s,-.446,.158],[.074*s,-.463,.222],.012,m.aluminum,'metal')
  }
}
