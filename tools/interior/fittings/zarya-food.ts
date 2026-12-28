import {tile} from '../atlas'
import {type Build,type XYZ} from '../mesh'
import {cover,metal as m} from './mechanical'
import {dash,pin} from './small'
import {band,front} from './zarya-panel'

// The short ends in ISS030-E-117515 and the strapped stack in
// ISS026-E-030136. Menu and bonus cases have different closures.
// These are representative numbers, not an inventory of the food aboard.
const sides=[-1,1]
const w=.444,h=.116,d=.298
const red=0xa5372b,blue=0x155b91,green=0x24886c,tape=0x95642a
const entries=['3633','3634','3629','3652','B676','B679','B681','B702','B703']

function label(i:number){
  const serial=entries[i],bonus=serial.startsWith('B')
  return tile('FGB food '+serial,236,34,g=>{
    g.fillStyle=bonus?'#155b91':'#a5372b'
    g.fillRect(0,0,236,34)
    g.fillStyle='#f4f3e9'
    g.font='bold 11px Helvetica'
    g.fillText(bonus?'BONUS FOOD':'MENU FOOD',4,13,86)
    g.fillText(bonus?'ДОП. ПРОДУКТЫ':'РАЦИОНЫ ПИТАНИЯ',128,13,104)
    g.font='bold 10px Helvetica'
    g.fillText('CONTAINER No. '+serial,4,26,87)
    g.fillText('КОНТЕЙНЕР № '+serial,128,26,103)
  })
}

function inventory(i:number){
  const code=entries[i]
  return tile('FGB seal '+code,86,20,g=>{
    g.fillStyle='#eeeee6'
    g.fillRect(0,0,86,20)
    g.fillStyle='#202124'
    for(let k=0,x=4;x<45;k++){
      const bar=1+(i+k*k)%3
      g.fillRect(x,3,bar,14)
      x+=bar+1+(i+k)%2
    }
    g.font='bold 11px Helvetica'
    g.fillText(code,51,14,32)
  },true)
}

// Folded case with a flat back against the mounting panel. The broad
// lid and the end with the web handle can both face the aisle.
export function foodCase(b:Build,x:number,y:number,i:number,turn:number){
  const bonus=i>=4,skin=bonus?0xa6b4be:0x9da9ad
  b.at([x,y,front],()=>{
    cover(b,[0,0,d],w,h,d+.002,skin,'paint',.004)
    // Return folds, seam on the lid and the two tape wraps.
    for(const s of sides){
      b.box([0,s*(h/2-.001),d-.01],[w+.004,.004,.029],m.aluminum,'metal')
      b.box([s*(w/2-.001),0,d-.002],[.004,h-.004,.009],m.aluminum,'metal')
      b.box([s*(w/2-.03),0,d-.017],[.025,h+.0008,.002],tape,'paint')
      b.detail(()=>{
        for(const t of sides){
          pin(b,s*(w/2-.009),t*(h/2-.008),d,.0028)
          for(let j=0;j<10;j++)dash(b,s*(j+.5)*.0216,t*(h/2-.004),d+.0006,.009,.0013,m.iron,'metal')
        }
      })
    }
    const field=bonus?blue:red
    b.box([0,bonus?.032:0,d+.0003],[w-.026,bonus?.04:h-.014,.0012],field,'paint')
    b.decal([0,.032,d+.0019],.281,.031,label(i))
    // Offset stowage seals leave the centre of the pull clear. A second
    // white tape tab folds over the rim on the opposite edge.
    const side=i%2?1:-1
    b.at([side*.095,-.036,d+.002],()=>b.decal([0,0,0],.056,.013,inventory(i)),[0,0,.028*((i%4)-1)])
    if(i%3!==1)b.box([-side*(.067+.009*i),-.048,d+.001],[.018,.023,.0016],0xe0e1d8,'paint')
    const z=d+.002
    if(bonus){
      // A green retaining band continues around the lid, under the pull.
      const a=(i%3-1)*.041
      const path:XYZ[]=[[a,-.059,-.001],[a,-.059,d-.004],[a,-.056,z+.001],[a,.056,z+.001],[a,.059,d-.004],[a,.059,-.001]]
      band(b,path,.023,green,[1,0,0],path.length-1,'soft',true)
    }
    // Sewn ends capture a little slack. The web stands proud of the
    // aluminium face and stays that way on the basic mesh.
    const web=bonus?0xe2dfcd:0x48454e
    for(const s of sides)b.box([s*.096,-.01,d+.002],[.044,.032,.005],bonus?m.bone:m.tungsten,'soft')
    const rise=.011+(i%4)*.003,skew=(i%5-2)*.004
    band(b,[[-.109,-.01,z+.001],[-.077,-.01,z+.002],[-.05,-.009+skew,z+rise],[.036,-.013+skew*.7,z+rise-.002],
      [.078,-.01,z+.002],[.109,-.01,z+.001]],.024,web,[0,1,0],10)
    b.detail(()=>{
      for(const s of sides)for(const a of sides)
        dash(b,s*.096,a*.009-.01,z+.0038,.017,.0012,bonus?0xadaba0:0x827d80)
    })
  },[0,0,turn])
}

// Below the end-on cases the same size tins lie flat, three deep.
// The swaged lid faces out. The first back sits on the fleece and
// each following back touches the four spacer pads on the one below.
export function foodStack(b:Build,x:number,y:number,i:number,turn:number){
  b.at([x,y,front],()=>{
    const step=h+.004
    for(let k=0;k<3;k++){
      const z=k*step+h
      cover(b,[0,0,z],w,d,h+(k?0:.002),0xa4afb2,'paint',.005)
      for(const s of sides){
        b.box([s*(w/2-.001),0,z-.004],[.005,d,.012],m.aluminum,'metal')
        if(k<2)for(const t of sides)b.box([s*.191,t*.115,z+.002],[.04,.035,.006],m.tungsten,'rubber')
      }
    }
    const z=2*step+h
    for(const s of sides){
      cover(b,[s*.088,-.023,z+.004],.041,.195,.005,0xafb9ba,'paint',.008)
      b.box([0,s*(d/2-.002),z-.002],[w,.007,.009],m.aluminum,'metal')
    }
    b.decal([0,.108,z+.001],.281,.041,label(i))
    b.decal([0,.057,z+.001],.067,.0156,inventory(i))
    for(const s of sides)b.box([s*.193,-.019,z+.0007],[.022,d-.048,.0023],tape,'paint')
  },[0,0,turn])
}
