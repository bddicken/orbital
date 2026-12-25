import {Build,TAU,type XYZ} from './mesh'
import {label,tile} from './atlas'
import {disc} from '../cupola-geometry'
import {spindles} from '../../src/station/shutter-controls'

const dark=0x17181a,gray=0x3e4044,steel=0x909297,jet=0x101216
const brown=0x765641

function markings(open:boolean){
  return tile('CUP dial '+open,156,82,g=>{
    g.fillStyle='#e5e7e7'
    g.fillRect(0,0,156,82)
    g.fillStyle='#13171a'
    g.textAlign='center'
    g.font='bold 33px Helvetica'
    g.fillText(open?'FULL OP':'CLOSED',78,36,141)
    g.font='bold 31px Helvetica'
    g.fillText(open?'or 30° OP':'or 120° OP',78,70,142)
  })
}

// ISS057-E-122169 shows the two opposing pairs of legends, the drive
// sockets and a little rectangle of worn hook-and-loop tape on the face.
export function shutterWheel(b:Build){
  b.disc([0,0,.004],.023,.012,jet,'metal')
  const ring=(r:number,z:number):XYZ[]=>Array.from({length:80},(_,i)=>{
    const a=TAU*i/80
    const size=r+.00285*Math.cos(4*a)-.0011*Math.cos(8*a)
    return [size*Math.cos(a),size*Math.sin(a),z]
  })
  const section=[[.033,0],[.037,.002],[.039,.006],[.039,.024],[.038,.028],[.034,.031]]
  b.loft(section.map(([r,z])=>ring(r,z)),dark,'paint')
  disc(b,ring(.034,.031),0x222429,'paint')
  disc(b,ring(.033,0),dark,'rubber',true)
  for(const s of [-1,1]){
    b.at([0,s*.021,.0313],()=>b.decal([-.0058,0,0],.0265,.0138,markings(s>0)),[0,0,s>0?0:Math.PI])
    b.disc([.0178,s*.0151,.03135],.0089,.0015,0x343639)
    b.disc([.0178,s*.0151,.0322],.0076,.0015,jet)
    b.hoop([.0178,s*.0151,.033],.006,.00094,0x515055,'metal',20)
    b.disc([.0178,s*.0151,.033],.00475,.0009,0x0e0e0f,'metal',10)
  }
  b.box([.019,0,.0324],[.022,.016,.0022],0xc6ae88,'soft',.001)
  b.at([-.026,0,.0313],()=>b.decal([0,0,0],.019,.0075,label('←  CL','#dcdcdc','#121719',88,38)),[0,0,Math.PI*.5])
}

export function sockets(b:Build){
  for(const [i,{origin,normal,up}] of spindles.entries())b.face(origin.toArray(),normal,up,()=>{
    const nadir=i===6
    if(!nadir){
      b.box([0,-.006,-.038],[.164,.105,.033],brown,'soft',.013)
      for(const s of [-1,1]){
        b.box([s*.068,-.002,-.022],[.032,.105,.008],0x8a694e,'soft',.004)
        for(const k of [-1,1]){
          const x=s*.068+k*.011
          b.rod([x,-.051,-.018],[x,.049,-.018],.00082,0xd4b693,'soft',5)
        }
      }
    }
    b.disc([0,0,-.024],nadir?.029:.04,.039,dark,'paint',32)
    b.disc([0,0,-.009],.031,.009,steel)
    b.disc([0,0,-.004],.028,.005,gray)
    b.disc([0,0,-.001],.021,.006,jet)
    b.hoop([0,0,-.003],.026,.001,dark,'metal')
    if(!nadir){
      b.box([0,.055,-.028],[.053,.018,.012],dark,'rubber',.003)
      b.decal([0,.055,-.0217],.049,.014,label('CUP1 W'+(i+1),'#dcdfda','#141819',128,38))
    }
  })
}
