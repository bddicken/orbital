import type {Room} from '../../../src/station/layout'
import {Build,Random,Y,Z,palette as p} from '../mesh'
import {label} from '../atlas'
import {bag} from '../textiles'
import {Restraints} from './cargo-strap'
import {rivet} from './fasteners'
import {nameplate} from './nameplate'
import {tiedown} from './stowed-cargo'

const sides=[-1,1]

// A pair of slotted rails stands off the aft pressure dome. Keep the
// tie points and the handles in the same frame as the attached loads.
function frame(b:Build){
  b.box([0,0,-.052],[2.33,2.33,.102],0xa8a9a3,'metal')
  b.disc([0,0,.038],1.137,.096,0xaaa9a2,'metal',64)
  b.hoop([0,0,.084],1.019,.022,p.silver,'metal',72)
  b.disc([0,0,.094],.907,.023,0xe3dfd3,'soft',56)
  for(const s of sides){
    b.box([0,s*.504,.123],[1.727,.039,.04],p.alum,'metal')
    b.box([0,s*.504,.144],[1.717,.019,.003],0x393b3d,'rubber')
    b.box([s*.844,0,.129],[.049,1.193,.082],p.silver,'metal')
    b.rod([s*.847,-.467,.236],[s*.847,.466,.236],.016,0x2074a1,'metal',12)
    for(const t of sides){
      const x=s*.847,y=t*.481
      b.box([x,y,.191],[.042,.044,.058],0x858579,'metal',.005)
      b.rod([x,y,.194],[x,y,.236],.019,p.alum,'metal')
      b.rod([x,y,.236],[x,y-t*.029,.236],.018,p.silver,'metal')
    }
    b.detail(()=>{
      for(let i=-12;i<=12;i++)b.disc([i*.066,s*.504,.145],.011,.002,p.dark,'metal',8)
      for(const t of sides)for(const y of [.43,.564])rivet(b,s*.844,t*y,.17,.0057)
    })
  }
  b.box([0,.922,.132],[.427,.117,.108],p.gray,'metal',.008)
  nameplate(b,[0,.922,.199],.394,.098,.014,label('LEONARDO','#243853','#ebecee',252,59))
}

export function pmmEnd(b:Build,room:Room){
  b.face([0,0,room.length*.5],Z.clone().negate(),Y,()=>b.fitting('PMM stowage frame',[0,0,0],1.78,1.94,()=>{
    frame(b)
    const r=new Random(694),sling=new Restraints(b)
    // Leave a pocket between the four rear packs. A stowed costume
    // rises in it, so no part of a restraint should cross its face.
    for(const s of sides){
      const load=new Restraints(b)
      for(const t of sides){
        bag(b,r,[s*.597,t*.237,.115],.411,.435,.217,s*t*.044,{
          kind:'transfer',packed:true,barcode:true,code:t>0?s>0?'40509':'40503':s>0?'6107':'6712',
          cloth:t>0?0xece9e1:0xe4e2d7,web:0xd5d1c3,edge:0xc3bbae,tape:0xecebe5,
        })
        tiedown(b,s*(.622+t*.098),t*.503,.146)
      }
      load.cord([s*.524,-.494,.165],[s*.72,.495,.165],.0046,0x262829)
    }
    const high=new Restraints(b)
    bag(b,r,[.02,.674,.153],1.014,.322,.259,-.034,{
      kind:'large',cloth:0xf1efe8,edge:0xdddacb,tape:0xebe6dc,packed:true,code:'M02-1728',
    })
    for(const s of sides){
      tiedown(b,s*.765,.503,.146)
      tiedown(b,s*.281,.856,.107)
      high.cord([s*.764,.513,.165],[s*.281,.848,.128],.0043,0xd3cebb)
    }
    // The bottom parcel is slung forward of the suit. Its two lashings
    // lead out to the rails, passing on either side of the hand loops.
    bag(b,r,[.009,-.31,.68],.784,.636,.184,.029,{
      kind:'large',cloth:0xf2f1e9,edge:0xd9d4c8,tape:0xf1eee5,packed:true,code:'30546',barcode:true,
    })
    for(const [left,right] of [[-.234,-.211],[-.421,-.387]]){
      for(const [x,y] of [[-.847,left],[.847,right]]){
        b.rod([x,y-.012,.236],[x,y+.012,.236],.019,p.silver,'metal')
      }
      sling.cord([-.847,left,.254],[.847,right,.254],.0041,0x29292b)
    }
  }))
}
