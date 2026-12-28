import {type Build,type Random,type XYZ} from '../mesh'
import {cargoCard} from '../atlas'
import {bag} from '../cargo-bag'
import {Restraints} from './cargo-strap'
import {stowageBin} from './soft-rack'
import {waterBag} from './stowed-cargo'
import {cover,metal as m} from './mechanical'
import {markerStrip,rackTag} from './jlp-labels'
import {stock} from './markings'
import {rivet} from './fasteners'
import {turned} from './rings'

const pair=[-1,1],blue=0x24699f

// The end blocks ride in the exposed rails. The stainless barrels and
// transverse straps are visible through the open sides on S131-E-010344.
function carrier(b:Build,x:number,angle:number){
  b.at([x,.293,.062],()=>{
    cover(b,[0,0,.046],.379,.906,.056,m.aluminum,'metal',.016)
    b.at([0,0,.159],()=>{
      turned(b,[0,0,0],[[.104,-.401],[.116,-.383],[.116,.383],[.104,.401],[.098,.401],[.098,-.401]],
        0xe8e7df,'spun',40)
      for(const a of [-.327,.327]){
        turned(b,[0,0,a],[[.115,-.012],[.119,-.009],[.119,.009],[.115,.012]],m.silver,'anodized',32)
      }
    },[-Math.PI/2,0,0])
    for(const s of pair){
      const y=s*.392
      if(s===-1){
        cover(b,[0,y,.311],.358,.119,.286,0xf3f1e9,'soft',.014)
        if(x<0)b.detail(()=>{
          b.decal([-.017,y+.022,.3116],.146,.03,markerStrip('KEEP FOAM',122))
          b.decal([.011,y-.021,.3116],.238,.03,markerStrip('FOR RFTA STOWAGE',192))
        })
      }else{
        cover(b,[0,y,.289],.353,.106,.263,m.aluminum,'metal',.012)
        for(const t of pair)b.detail(()=>rivet(b,.14*t,y,.289,.0065))
      }
      cover(b,[.165*s,0,.279],.044,.773,.269,m.aluminum,'anodized')
      cover(b,[.166*s,0,.28],.026,.704,.003,m.nickel,'metal')
      cover(b,[0,y-s*.065,.285],.317,.026,.047,m.silver,'metal')
      cover(b,[s*.094,0,.281],.019,.666,.068,m.silver,'metal')
      b.detail(()=>{
        for(const t of pair)rivet(b,.137*t,y-s*.065,.285,.0037)
        for(const a of [-.204,.206]){
          cover(b,[.166*s,a,.284],.027,.061,.01,m.silver,'metal',.004)
          rivet(b,.166*s,a,.284,.0041,true)
        }
      })
    }
    cover(b,[0,-.098,.285],.205,.031,.009,m.aluminum,'metal',.003)
    b.detail(()=>{
      for(const s of pair)rivet(b,.09*s,-.098,.285,.0043)
      stock(b,[.078,.39,.2896],.092,x<0?19:22)
      b.decal([-.072,.38,.2896],.127,.031,rackTag('JLP1S2'),m.ceramic)
    })
  },[0,0,angle])
}

function dummyPanel(b:Build,serial:number){
  // Removable hard dummy panel on a JEM Blue Stowage Rack.
  cover(b,[0,0,.083],1.112,1.622,.05,blue,'paint')
  cover(b,[0,0,.096],1.057,1.581,.031,0xeaeae6,'paint')
  for(const s of pair){
    const x=s*.502
    cover(b,[x,0,.099],.02,1.55,.008,0xc8cbc6,'paint')
    for(let j=-4;j<=4;j++)b.detail(()=>rivet(b,x,.176*j,.099,.005))
    cover(b,[s*.224,-.698,.098],.09,.036,.006,m.deck,'soft')
  }
  stock(b,[.375,-.69,.0966],.112,serial)
  b.decal([-.391,-.696,.0966],.113,.042,rackTag('HDP'),0xe9e8e3)
}

function water(b:Build,r:Random,y:number,full:boolean){
  const size=full?.15:.14
  for(const x of [-.341,0,.341]){
    const twist=r.range(-.05,.05)
    waterBag(b,r,[x,y+r.range(-.008,.008),size+.056],size,full?.682:.546,true,twist)
  }
}

export function japaneseLoad(b:Build,r:Random,face:number,col:number,track:number){
  const id=2*face+col
  const blueRack=face===1||face===2
  if(blueRack&&id!==3)dummyPanel(b,id)
  // Expose some of the sewn-in inventory pockets behind the overpacks.
  // The bay numbers and the accessible opening vary with the load.
  if(id===0||id===7){
    const sign=id===0?1:-1
    for(let j=0;j<2;j++)for(const s of pair){
      const n=4*id+2*j+(s>0?1:0)
      b.at([.272*s,sign*(.608-.37*j),.084],()=>stowageBin(b,n,.534,.358,cargoCard(n)))
    }
  }
  const load=new Restraints(b)
  const line=(y:number,skew:number,width=0)=>{
    const a:XYZ=[-track,y-skew,.14],c:XYZ=[track,y+skew,.14]
    if(width)load.strap(a,c,width,0xe8e4d8,.672)
    else{
      for(const p of [a,c]){
        b.disc([p[0],p[1],.132],.014,.014,m.silver,'metal',10)
        b.disc(p,.007,.01,m.tungsten,'metal',8)
      }
      load.cord(a,c,.0036,0x252629)
    }
  }
  const parcel=(x:number,y:number,w:number,h:number,d:number,angle:number,serial:string,big=false)=>{
    const z=blueRack?.096:.062
    bag(b,r,[x,y,z],w,h,d,angle,{
      kind:big?'large':'transfer',code:serial,packed:true,
      edge:r.pick([0xc3bfb5,0xbdb7a9,0xbcc1bd]),tape:0xd6d4ca,web:0xe1ded1,
      ink:0x3a3841,cloth:r.pick([0xefeee9,0xe6e4de,0xeeeada,0xe8e5dc]),
    })
  }
  switch(id){
    case 0:
      parcel(.008,-.398,1.015,.77,.424,-.042,'M02-1416',true)
      line(-.215,.041)
      line(-.602,-.017,.037)
      break
    case 1:
      parcel(-.255,.511,.505,.493,.331,.03,'1614')
      parcel(.254,.51,.49,.506,.363,-.077,'1846')
      parcel(.01,-.225,1.004,.91,.486,.064,'M01-1442',true)
      line(.515,-.036);line(-.08,.095);line(-.532,-.039,.029)
      break
    case 2:
      parcel(-.103,.346,.684,.544,.276,.107,'1324')
      line(.322,-.08)
      break
    case 3:
      carrier(b,-.231,-.03)
      carrier(b,.225,.105)
      water(b,r,-.469,false)
      line(.132,-.127)
      line(-.346,-.019);line(-.632,.03)
      break
    case 4:
      parcel(.013,-.384,.941,.569,.302,-.061,'M01-1325',true)
      line(-.261,.049);line(-.531,-.021)
      break
    case 5:
      parcel(-.251,.283,.49,.876,.43,.036,'1835')
      parcel(.255,.239,.493,.892,.409,-.018,'1416')
      line(.388,.075);line(.005,-.073,.027)
      // A folded spare drawn tight under two strips of yellow tape.
      const spare=new Restraints(b)
      bag(b,r,[-.122,-.502,.103],.763,.407,.303,-.061,{
        kind:'flap',packed:true,cloth:0xf0ede4,edge:0xdbd7c9,tape:0xe6dece,web:0xeae7e0,ink:0x544f47,
      })
      for(const x of [-.398,.155])spare.strap([x-.031,-.748,.095],[x+.016,-.256,.095],.04,0xe8b544,0,true)
      break
    case 6:
      water(b,r,.401,true)
      parcel(.008,-.362,.994,.692,.379,-.014,'M03-1486',true)
      line(.59,-.01);line(.26,.036);line(-.364,-.036)
      break
    case 7:
      parcel(.186,.401,.639,.709,.416,.087,'1659')
      parcel(-.342,.414,.353,.69,.315,-.068,'1493')
      line(.566,-.069,.029);line(.211,.033)
  }
}
