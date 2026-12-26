import {Build} from '../mesh'
import {cover,metal as m,vent} from './mechanical'
import {pad} from './restraints'
import {line} from './lines'
import {firePort,hooks,plug,printed,sheetPanel,stowTag} from './node-panel'
import {quilt} from './quarters-kit'
import {document} from './papers'
import {polygon,stamp} from './punch'
import {write} from './thread'

const pair=[-1,1],tan=0xb59a72

/** The outer walls. One faces the treadmill, the other the next hatch. */
export function hygieneShell(b:Build){
  b.at([.5815,0,.395],()=>{
    sheetPanel(b,[0,.44,.004],.62,.84);sheetPanel(b,[0,-.43,.004],.62,.86)
    b.at([0,0,.004],()=>{
      // Somebody in Expedition 33 stuck a smile on this wall. It is still up.
      const arc=(q:number,k:number)=>Array.from({length:15},(_,i):[number,number]=>{const a=Math.PI*(1.12+.76*i/14);return [.12+q*Math.cos(a),k+q*Math.sin(a)]})
      stamp(b,polygon([...arc(.075,.03),...arc(.082,.052).toReversed()]),.0012,.001,0x1c1f22,'soft')
      firePort(b,[-.19,.74,0],'NOD3F5-H1');stowTag(b,.02,.74,0,'0311');vent(b,[.16,.68,.002],.17,.1,true)
      hooks(b,[[-.22,.55],[-.18,.55],[-.05,.38],[.22,.45],[-.24,.1],[.23,-.1],[-.08,-.14],[-.25,-.35],[.2,-.38],[.16,-.38],[-.1,-.62],[.24,-.66]],0)
      document(b,[-.12,.3,.0005],.15,.2,'T2 RUN LOG',['MARA   5.1 KM   70 PCT','JON    4.0 KM   75 PCT','AIKO   6.2 KM   65 PCT','YURI   5.0 KM   80 PCT','LENA   3.4 KM   60 PCT','*WIPE BELT AFTER USE'],{hold:'tape',curl:.7,turn:-.03})
      // A towel rail and spare bungees for runners.
      cover(b,[.02,-.25,.02],.42,.035,.02,m.aluminum,'metal')
      for(let i=0;i<3;i++)line(b,[[-.12+i*.1,-.25,.028],[-.13+i*.1,-.38,.04],[-.115+i*.1,-.5,.03],[-.1+i*.1,-.38,.042],[-.11+i*.1,-.25,.032]],.0055,{jacket:'tracer',color:[0x25476e,0x7a2c26,0x24282c][i]})
      write(b,[.02,-.25,.0203],.011,'HARNESS BUNGEES',printed,{lift:.0002})
      plug(b,[.2,-.76,0],.028)
    })
  },[0,Math.PI/2,0])
  b.at([-.5815,0,.395],()=>{
    // Tan quilt with blue piping keeps the noise of the fans in.
    quilt(b,[0,.42,.002],.6,.82,4,5,.014,tan);quilt(b,[0,-.42,.002],.6,.82,4,5,.014,0xae936b)
    for(const s of pair){
      for(const t of pair)b.rod([t*.302,s*.42-.41,.008],[t*.302,s*.42+.41,.008],.006,0x24507c,'soft',10)
      for(const t of pair)b.rod([-.302,s*.42+t*.412,.008],[.302,s*.42+t*.412,.008],.006,0x24507c,'soft',10)
      for(const t of [-.2,0,.2])b.at([t,s*.42+.36,.013],()=>pad(b,[0,0,0],.05,.03,0xd9cfb4))
    }
    b.box([0,.08,.018],[.17,.05,.003],0xe9e5d8,'soft');b.detail(()=>write(b,[0,.08,.0197],.018,'WHC',printed,{lift:.0002,weight:.18}))
  },[0,-Math.PI/2,0])
}
