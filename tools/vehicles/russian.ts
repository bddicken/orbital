import {Build,palette as p,TAU} from '../interior/mesh'
import {orbitalModule} from './blankets'
import {wingSheet,polar,radial,shell} from './shell'
import {middle} from './descent'
import {serviceModule} from './service-module'

// ISS075-E-0280136 and ISS074-E-0814100 show the forward end of
// Progress and Soyuz from the docking port. Leave the probe retracted.
function dockingAdapter(b:Build,cargo:boolean){
  const rows=[
    [-.044,.646,p.bolt],[.077,.646,p.alum],[.096,.678,p.silver],[.122,.678,p.gray],
    [.131,.669,p.gray],[.215,.686,p.alum],[.225,.709,p.silver],[.26,.709,p.gray],
    [.274,.691,p.gray],[.439,cargo?.705:.72,p.gray],
  ]
  const rings=rows.map(([z,r])=>Array.from({length:96},(_,i)=>polar(r,i*TAU/96,z)))
  b.loft(rings,i=>rows[i][2],'metal')
  b.disc([0,0,.099],.648,.058,p.gray,'metal',48)
  for(let k=0;k<8;k++){
    const a=k*TAU/8
    b.rod(polar(.651,a,.09),polar(.712,a,.369),.028,p.silver,'metal',7)
    radial(b,.697,a,.367,()=>{
      b.box([0,0,.015],[.138,.119,.056],p.bolt,'metal')
      b.box([0,0,.042],[.107,.061,.016],k%2?p.gray:0x9c7146,'metal')
    })
  }
}

function antenna(b:Build,bottom:boolean){
  const reach=bottom?1.53:1.652
  b.at([0,0,0],()=>{
    b.rod([.81,0,.611],[reach,0,.523],.036,p.alum,'metal',8)
    b.box([.99,0,.564],[.158,.133,.122],p.gray,'metal')
    for(const s of [-1,1]){
      b.rod([.741,s*.24,.564],[1.12,s*.026,.571],.021,p.silver,'metal',6)
      b.rod([1.024,s*.052,.602],[1.263,s*.009,.565],.015,p.bolt,'metal',6)
    }
    b.rod([1.112,0,.578],[1.174,0,.571],.055,0x484541,'metal',8)
    b.cable([[.74,.139,.617],[.983,.103,.613],[1.064,.092,.568],[1.192,.041,.61],
      [reach-.153,.052,.558],[reach,.033,.523]],.009,0x2e2d2b,'rubber',10,5)
    b.at([reach,0,.453],()=>{
      // One curved surface, turned lip and a bridge across the focus.
      shell(b,[[-.044,.251],[-.055,.25],[-.043,.236],[.004,.177],[.045,.098],[.06,.021]],0xd2d2c8,'metal',24)
      b.disc([0,0,.056],.046,.043,p.gray,'metal',12)
      b.box([0,0,-.061],[.029,.509,.016],p.silver,'metal')
      b.box([0,-.008,-.074],[.068,.087,.026],bottom?p.bolt:p.alum,'metal')
      b.rod([0,0,-.062],[0,0,-.145],.011,p.gray,'metal',6)
      b.disc([0,0,-.149],.025,.018,p.dark,'metal',9)
    },[0,-.09,0])
  },[0,0,bottom?-Math.PI/2:0])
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
