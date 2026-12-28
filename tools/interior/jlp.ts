import {Build,Random,TAU,type XYZ} from './mesh'
import {cover,metal as m} from './fittings/mechanical'
import {rivet} from './fittings/fasteners'
import {markerStrip,rackTag} from './fittings/jlp-labels'
import {stock} from './fittings/markings'
import {torch} from './fittings/minilab'
import {controls} from './fittings/controls'
import {japaneseLoad} from './fittings/jlp-load'
import {stowage} from './textiles'

export {japaneseEnd} from './fittings/jlp-end'

const pair=[-1,1]
const blue=0x127bbe,railBlue=0x196eaa
const walls=['AFT','STBD','FWD','PORT']

// Blue handrail with a flattened section, a paler wear edge and a metal
// sleeve on each end. The hinge cheeks bear on the rack's seat track.
function grip(b:Build,x:number,y:number,z:number,span:number){
  const half=span/2
  b.at([x,y,z],()=>{
    for(const side of pair){
      const a=side*half
      cover(b,[a,0,.008],.064,.066,.017,m.silver,'metal',.006)
      cover(b,[a,0,.074],.034,.043,.068,m.aluminum,'metal')
      b.rod([a,.025,.066],[a,-.025,.066],.013,m.iron,'metal',12)
      b.rod([a,0,.066],[a-side*.029,0,.066],.0235,m.silver,'metal',14)
      b.detail(()=>{
        for(const t of pair)rivet(b,a+t*.023,0,.008,.0042)
        b.box([a-side*.049,0,.0812],[.022,.008,.002],m.ceramic,'paint')
      })
    }
    const section=(x:number):XYZ[]=>Array.from({length:14},(_,i)=>{
      const a=TAU*i/14
      return [x,.0198*Math.cos(a),.066+.0156*Math.sin(a)]
    })
    b.loft([section(-half+.024),section(half-.024)],(_,i)=>i===3?0x389fe3:blue,'anodized')
  })
}

// View from the lab looking up the branch. The aisle runs along local
// +Z, with forward above the hatch and starboard to the viewer's left.
export function japaneseSill(b:Build,face:number,sign:number,y:number){
  b.fitting('JLP '+walls[face]+' sill',[0,y,.056],1.77,.315,()=>{
    grip(b,0,sign<0?.045:-.057,0,sign<0?.71:.58)
    const welcome=face===2&&sign<0
    const strip=welcome?-.037:-sign*.071
    cover(b,[0,strip,.003],.42,.072,.006,m.shell)
    b.decal([0,strip,.00355],.201,.064,rackTag(walls[face]),0x9fd3ec)
    if(welcome){
      // A paper flag and a crew welcome written on blue tape.
      cover(b,[.564,-.021,.003],.148,.101,.008,0xf2f1ec,'soft')
      b.disc([.564,-.021,.0037],.034,.001,0xd32936,'paint',24)
      cover(b,[0,-.114,.003],1.053,.045,.006,0x52adca,'soft')
      b.decal([0,-.114,.00361],1.048,.043,
        markerStrip('Welcome to the highest place of Japan over Mt. Fuji.',506,true))
      b.at([-.532,.046,.004],()=>{
        cover(b,[0,0,.006],.075,.037,.012,m.seal,'rubber')
        for(const s of pair){
          b.box([.026*s,0,.014],[.012,.027,.014],m.black,'rubber')
          b.rod([.026*s-.006,0,.024],[.026*s+.006,0,.024],.013,m.seal,'rubber',12)
        }
        torch(b,[0,0,.024],-Math.PI/2,m.black)
        b.detail(()=>{
          for(const x of [-.064,-.058,.048])b.rod([x-.001,0,.024],[x+.001,0,.024],x<0?.012:.01768,m.silver,'metal',16)
          b.cable([[-.079,0,.024],[-.112,.024,.019],[-.119,-.021,.014],
            [-.08,-.039,.009],[-.033,-.01,.007]],.00197,m.gun,'soft',15,5)
        })
      })
    }
    for(const s of pair){
      if(face===0&&sign<0||face===1&&sign>0){
        controls(b,[s*.604,0,.001],.34,.123,s<0?15:4)
      }else if(!(face===2&&sign<0&&s>0)){
        cover(b,[s*.628,0,.003],.362,.157,.025,0xd9d9d0)
        b.detail(()=>{
          for(const a of pair)for(const t of pair)rivet(b,s*.628+a*.161,t*.061,.003)
          stock(b,[s*.74,-.038,.0036],.085,3*face+sign*s)
        })
      }
    }
  })
}

// SSP 50621, fig. 7.1-1. Each side of the module has two rack
// positions, with bay 1 by the hatch and bay 2 by the end cone.
export function japaneseRack(b:Build,r:Random,w:number,h:number,col:number,face:number){
  const location='JLP1'+walls[face][0]+(col+1)
  const soft=face===0||face===3
  const hw=w/2,hh=h/2
  b.fitting(location+' '+(soft?'ZSR':'JBSR'),[0,0,0],w,h,()=>{
    cover(b,[0,0,.061],w-.006,h-.006,.064,soft?0xc5c3ba:0x9aa0a1,soft?'soft':'paint')
    for(const s of pair){
      const x=s*(hw-.049)
      cover(b,[x,0,.126],.087,h-.026,.104,m.aluminum,'metal',.006)
      cover(b,[x,0,.129],.064,h-.055,.009,soft?0xc5c5bd:railBlue,'anodized')
      cover(b,[x-s*.015,0,.131],.008,h-.105,.004,soft?0x6d6c68:0x154e76,'metal')
      cover(b,[0,s*(hh-.056),.143],w-.154,.104,.106,m.ceramic,'paint')
      b.detail(()=>{
        for(let i=-8;i<=8;i++)rivet(b,x+s*.011,i*.101,.129,.0056)
        for(const t of pair)for(const a of pair)rivet(b,t*(hw-.109),s*(hh-.054)+a*.027,.143,.0052)
      })
    }
    // The plate is legible from the hatch even with the forward load in place.
    b.at([.005,-hh+.05,.143],()=>{
      cover(b,[0,0,.003],.323,.082,.006,m.aluminum,'metal',.004)
      cover(b,[0,0,.005],.299,.069,.003,0x94c3dd,'paint')
      b.decal([0,0,.0056],.273,.061,rackTag(location),0x94c3dd)
      b.detail(()=>stock(b,[.263,0,.0007],.13,face*2+col))
    })
    stowage(b,()=>japaneseLoad(b,r,face,col,hw-.049))
    // Paired blue grips on the closed covers leave the aisle free.
    if(!soft&&!col){
      const y=face===1?-.324:.337
      for(const d of [-.058,.058])grip(b,0,y+d,.096,.671)
    }
  })
}
