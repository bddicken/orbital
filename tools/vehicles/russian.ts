import {Build,palette as p,Random,TAU} from '../interior/mesh'
import {orbitalModule} from './blankets'
import {wingSheet,polar,port,radial,shell,strap,thruster,type Profile} from './shell'

const sand=0xaf9866
const wrap=0x2e2d2a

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
  const rng=new Random(cargo?41:123)
  dockingAdapter(b,cargo)
  orbitalModule(b,cargo)
  antenna(b,false)
  antenna(b,true)
  if(!cargo){
    b.disc([0,0,2.398],.572,.209,0x83878b)
    b.hoop([0,0,2.383],.571,.053,p.gray)
    const capsule:Profile=[[2.421,.589],[2.49,.696],[2.659,.838],[2.95,.98],[3.3,1.037],[3.69,1.101],[4.271,1.13],[4.392,1.119]]
    shell(b,capsule,wrap,'soft',88,.026,22)
    for(let k=0;k<22;k++){
      const a=TAU*k/22
      strap(b,capsule,a,k%3?0x444342:sand)
    }
    radial(b,1.018,Math.PI/2,3.377,()=>{
      b.box([0,0,.021],[.257,1.873,.141],0x9a7850,'metal',.033)
      for(const s of [-1,1])b.box([s*.12,0,.077],[.015,1.79,.042],p.gray)
    },.233)
    for(const a of [0,Math.PI])radial(b,1.073,a,3.491,()=>port(b,[0,0,0],.17),.13)

  }else{
    b.hoop([0,0,2.932],1.036,.039,p.dark)
    const middle:Profile=[[2.893,1.018],[3.121,1.043],[3.553,1.06],[3.853,1.08],[4.27,1.081],[4.341,1.116]]
    shell(b,middle,0x2b2d32,'soft',48,.026,12)
    for(let k=0;k<12;k++){
      const a=k*TAU/12
      strap(b,middle,a,k%3?0x484847:0xb3ab88)
    }

  }
  // Unpressurized equipment and propulsion bay.
  b.disc([0,0,4.429],1.105,.119,p.gray,'metal',48)
  shell(b,[[4.44,1.004],[4.64,1.088],[4.781,1.098],[5.196,1.099],[5.751,1.104],[6.22,1.11],[6.44,1.206],[6.77,1.338],[6.976,1.358]],0xdcdad2,'paint')
  for(let i=0;i<28;i++){
    const a=i*TAU/28
    const r=i%2?1.101:1.108
    radial(b,r,a,5.549,()=>{
      b.box([0,0,0],[.223,1.399,.014],rng.pick([0xcdd1ce,0xc4c6c5,0xdad8d1,0xe0dfdf]))
      if(i%2===1)b.box([0,0,.021],[.016,1.33,.029],p.silver,'metal')
      if(i%7===0){
        b.box([0,-.834,.163],[.186,.24,.182],0xa09985,'metal',.017)
        b.disc([0,-.799,.267],.071,.055,p.dark)
        b.disc([0,-.883,.298],.054,.055,p.alum)
      }
    })
    b.rod(polar(1.107,a,6.177),polar(1.367,a,6.879),.016,p.silver)
    b.rod(polar(1.081,a,4.47),polar(1.138,a+.115,4.726),.025,i%3?p.alum:0xb69968)
    if(i%4===0)radial(b,1.282,a,6.603,()=>thruster(b,.558),.35)
  }
  for(const z of [4.502,4.748,4.806,6.195,6.247,6.902,6.99])b.hoop([0,0,z],z<6.3?1.117:1.352,.022,z<4.8?p.gray:p.alum)
  b.disc([0,0,6.962],1.357,.047,0x6e716e,'metal',48)
  b.hoop([0,0,6.991],1.294,.014,p.gray,'metal',64)
  b.disc([0,0,7.003],.664,.119,0x333237,'rubber',48)
  b.hoop([0,0,7.055],.635,.023,p.bolt,'metal',48)
  b.at([0,0,6.767],()=>thruster(b,2.6))
  for(let i=0;i<10;i++){
    const a=i*TAU/10
    b.at(polar(.94,a,6.995),()=>{
      b.disc([0,0,0],.131,.037,0x777470,'metal',16)
      thruster(b,.717)
    })
    for(const r of [.705,1.254])
      b.disc(polar(r,a+.05,6.991),.022,.018,p.silver,'metal',6)
    b.rod(polar(.675,a+.314,6.991),polar(1.265,a+.314,6.991),.008,0x343230,'rubber',5)
    b.cable([[.62,.145,7.042],[.746,.124,7.034],[.81,.053,7.013],[.94,0,7.021]]
      .map(([r,t,z])=>polar(r,a+t,z)),.012,i%2?0xa28a69:p.alum,'metal',6,5)
  }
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
            b.box([0,0,sign*.856],[.874,.043,.02],rail,'metal')
            for(const j of [-1,1])
              b.rod([j*.441,-.017,0],[0,-.017,sign*.855],.012,rail,'metal',5)
            b.box([0,-.013,sign*.499],[.376,.012,.013],0xbcbab5,'metal')
            if(i<3){
              b.rod([s*.462,0,sign*.823],[s*.462,0,sign*.742],.028,p.silver,'metal',8)
              b.box([s*.462,-.017,sign*.094],[.075,.033,.043],p.gray,'metal')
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
