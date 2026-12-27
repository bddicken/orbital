import {Build,palette as p,TAU} from '../interior/mesh'
import {orbitalModule} from './blankets'
import {wingSheet,polar} from './shell'
import {antenna} from './rendezvous'
import {middle} from './descent'
import {serviceModule} from './service-module'

// ISS075-E-0280136 and ISS074-E-0814100 show the forward end of
// Progress and Soyuz from the docking port. Leave the probe retracted.
function dockingAdapter(b:Build,cargo:boolean){
  // Only the mating rim is bare on a docked ship. Gather the dark
  // blanket behind the retaining band and tuck it into the shoulder
  // of the orbital module (ISS075-E-0279362, ISS075-E-0145003).
  const cloth=cargo?0x36363a:0x404044,hem=0x29282c
  const rows=[
    [-.044,.646,p.bolt],[.036,.646,p.alum],[.052,.657,p.silver],[.068,.657,p.gray],
    [.073,.666,hem],[.091,.688,cloth],[.163,.703,cloth],[.257,.708,cloth],
    [.276,.709,hem],[.288,.713,cloth],[.354,.72,cloth],[.416,.729,hem],
    [.439,cargo?.705:.72,hem],
  ]
  const rings=rows.map(([z,r],j)=>Array.from({length:96},(_,i)=>{
    const a=i*TAU/96
    const loose=j>4&&j<rows.length-1
    const gather=loose?.007*Math.cos(a*23+z*8)+.004*Math.sin(a*39-z*5):0
    return polar(r+gather,a,z)
  }))
  b.loft(rings,(i,j)=>i>=5&&j%12===1?hem:rows[i][2],c=>c===hem||c===cloth?'soft':'metal')
  b.disc([0,0,.039],.65,.027,p.gray,'metal',48)
}

function ferry(b:Build,cargo:boolean){
  dockingAdapter(b,cargo)
  orbitalModule(b,cargo)
  antenna(b,false)
  antenna(b,true)
  middle(b,cargo)
  serviceModule(b,cargo)
}
// ISS075-E-0145003, ISS069-E-092250. The rectangular leaves hinge
// together. Their aluminium braces, junctions and leads are on the back.
function wings(b:Build,tilt:number) {
  const sheet=wingSheet()
  const rail=0xc8c9c6
  for(const s of [-1,1]){
    b.at([0,0,5.475],()=>{
      b.rod([s*1.036,0,0],[s*1.656,0,0],.046,p.alum)
      b.rod([s*1.097,0,0],[s*1.221,0,0],.126,p.bolt,'metal',12)
      b.rod([s*1.16,0,0],[s*1.346,0,0],.095,p.gray)
      b.rod([s*1.32,0,0],[s*1.38,0,0],.106,p.alum,'metal',12)
      for(const sign of [-1,1]){
        b.rod([s*1.352,0,0],[s*1.647,0,sign*.69],.022,rail,'metal',7)
        b.box([s*1.641,0,sign*.69],[.049,.061,.089],p.gray,'metal')
      }
      for(let i=0;i<4;i++){
        const x=s*(2.092+.924*i)
        b.at([x,0,0],()=>{
          // Share one membrane for both sides, including shadows.
          // Leave a 10 mm gap between consecutive leaves. Continuous
          // rails laid across the hinges used to share a plane there.
          b.quad([-.438,0,.848],[.438,0,.848],[.438,0,-.848],[-.438,0,-.848],0xffffff,'hardware',sheet)
          for(const sign of [-1,1]){
            b.box([sign*.447,0,0],[.02,.046,1.732],rail,'metal')
            b.box([0,0,sign*.854],[.887,.041,.018],rail,'metal')
            for(const j of [-1,1])
              b.rod([j*.441,-.017,0],[0,-.017,sign*.855],.012,rail,'metal',5)
            b.box([0,-.013,sign*.499],[.376,.012,.013],0xbcbab5,'metal')
            if(i<3){
              b.rod([s*.462,0,sign*.823],[s*.462,0,sign*.742],.028,p.silver,'metal',8)
              b.box([s*.462,-.022,sign*.094],[.075,.033,.043],p.gray,'metal')
            }
          }
          b.box([0,-.021,0],[.898,.022,.028],rail,'metal')
          b.box([-s*.284,-.028,.049],[.129,.039,.076],0xc6c5bb,'metal')
          b.box([-s*.277,-.049,.047],[.052,.006,.024],p.gray,'metal')
          b.rod([-.443,-.035,-.024],[.443,-.035,-.024],.008,0xaaa897,'metal',5)
          if(i<3)b.cable([[s*.42,-.032,-.023],[s*.46,-.07,-.047],[s*.52,-.064,-.04],[s*.59,-.039,.039]],.008,p.silver,'metal',6,5)
        })
      }
      const x=s*(2.092+3*.924+.447)
      b.rod([x,0,-.831],[x,0,-.994],.014,rail,'metal',7)
      b.disc([x,0,-1.012],.047,.053,0xd6d7ce,'paint',10)
      b.cable([[x,-.02,-.641],[x+s*.057,-.022,-.683],[x+s*.029,0,-.918],[x,0,-.998]],.01,rail,'metal',7,5)
    },[tilt,0,0])
  }
}
export function russian(b:Build,cargo:boolean,tilt:number){
  ferry(b,cargo)
  wings(b,tilt)
}
