import {Build,TAU,palette as p,type Rect} from '../interior/mesh'
import {polar,shell,type Profile} from './shell'
import {pressureShell} from './crew-dragon'
import {trunk} from './dragon-trunk'

export function dragon(b:Build,badge:Rect) {
  const white=0xe6e7e2, carbon=0x20232a
  b.disc([0,0,.079],.813,.2,p.gray,'metal',52)
  b.hoop([0,0,.14],.822,.052,p.silver,'metal',56)
  pressureShell(b,badge)
  for(const z of [.3,.387,3.593,3.671])b.hoop([0,0,z],z<.4?1.064:1.834,.013,z<.4?0x873728:carbon,'rubber',80)
  b.disc([0,0,.39],1.091,.137,carbon,'rubber',72)
  // Local +Y points forward at the zenith port. The centre of the closed
  // cap is a radius inboard of the hinge. Swing the whole assembly clear
  // of the mating adapter, on the side opposite the integrated truss.
  for(const x of [-.123,.123]){
    b.rod([x,.975,.389],[x,1.144,.325],.054,0x6e7071)
    b.rod([x-.052,1.144,.325],[x+.052,1.144,.325],.068,p.alum)
  }
  b.rod([-.19,1.144,.325],[.19,1.144,.325],.041,p.dark)
  b.at([0,1.144,.325],()=>{
    b.at([0,-1.078,0],()=>{
      const cap:Profile=[]
      for(let i=0;i<=12;i++){
        const u=i/12
        cap.push([-.602*(1-u*u),1.066*u])
      }
      shell(b,cap,white)
      b.disc([0,0,.003],1.053,.019,0x61676c,'metal',64)
      b.hoop([0,0,.014],1.043,.023,p.silver,'metal',64)
      b.hoop([0,0,.029],.988,.018,0x4a3a34,'rubber',64)
      b.disc([0,0,.038],.71,.048,p.dark,'metal',48)
      b.hoop([0,0,.064],.694,.015,p.bolt,'metal',48)
      for(let k=0;k<16;k++){
        const angle=k*TAU/16
        b.rod(polar(.67,angle,.067),polar(1.013,angle,.029),.012,0xadb1b3)
        b.disc(polar(.937,angle,.044),.035,.028,0x848587,'metal',12)
        b.disc(polar(.937,angle,.061),.013,.009,p.dark,'metal',6)
      }
    })
  },[115*Math.PI/180,0,0])
  trunk(b)
}
