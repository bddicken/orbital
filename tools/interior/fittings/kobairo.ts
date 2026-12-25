import {Build} from '../mesh'
import {kobairoControls} from './kobairo-controls'
import {exchange} from './kobairo-exchange'
import {magazineCover} from './kobairo-magazine'
import {kobairoUtilities} from './kobairo-utilities'
import {vessel} from './kobairo-vessel'

export function kobairo(b:Build,w:number,h:number){
  b.fitting('Kobairo',[0,0,.128],w,h,()=>{
    b.at([-.237,0,0],()=>{
      exchange(b)
      vessel(b)
      magazineCover(b)
    })
    b.at([.237,0,0],()=>kobairoControls(b))
    kobairoUtilities(b)
  })
}
