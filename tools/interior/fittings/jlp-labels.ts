import {cargoStencil,label,tile} from '../atlas'
import {waterCard} from './stowed-cargo'

// The previous JLP and the other cabins still use these slots on the
// common equipment sheet. Reserve them in the original tie-break order
// before adding the new storage racks. The new IDs go in the gaps.
export function logisticsLabels(){
  const paper=(text:string)=>label(text,'#f0efe5','#171b20',Math.min(256,text.length*13+16),28)
  const foil=(text:string)=>label(text,'#c6c8c8','#1c2228',text.length*13+16,28)
  label('KIBO   LOGISTICS   ELM-PS','#1a486a','#eef7ff',300,54)
  for(const side of ['S','P'])foil('JLP1  AFT  '+side)
  paper('INSULATION  BLANKET')
  for(const n of [1,3,2,4])foil('AIR  RETURN  '+n)
  paper('ACCESS  TO  PRESSURE  SHELL')
  paper('LOOSEN  14  FASTENERS.  DO  NOT  PRY.')
  label('PFE','#e9e6dd','#a32618',55,28)
  paper('BREATHING  MASKS')
  for(const i of [4,5,6])label('CB '+i,'#222629','#efeee3',68,28)
  for(const name of ['STOWAGE','JEM PAYLOAD','EQUIPMENT','SAMPLES'])label(name,'#ebe8df','#173451',213,29)
  for(let i=1;i<=8;i++)label('ELM-PS  '+i,'#dfe8ec','#14374c',161,33)
  foil('PWR    DATA')
  paper('ACCESS PANEL')
  for(let i=1;i<=6;i++)foil('P  '+i)
  paper('REG')
  paper('ISOLATE')
  paper('PRESSURE MANIFOLD')
  paper('PAYLOAD HARDWARE')
  waterCard()
  foil('PRESSURE  VESSEL')
  cargoStencil(2)
  paper('PAYLOAD DRAWER')
  paper('SIGNAL CONDITIONING')
}

// Pack the aisle labels after the pre-existing tiles. Each one fits in
// the short strips left beside the other modules' equipment markings.
export function rackTag(text:string){
  const width=12*text.length+12
  return tile('JLP strip '+text,width,22,g=>{
    g.fillStyle='#ffffff'
    g.fillRect(0,0,width,22)
    g.fillStyle='#202226'
    g.font='bold 18px Helvetica'
    g.textAlign='center'
    g.fillText(text,width/2,17,width-6)
  },true)
}

// The note on the tape beside the flashlight and the writing on the
// white foam are visible at full resolution in S131-E-010344.
export function markerStrip(text:string,width:number,tape=false){
  return tile('JLP pen '+text,width,22,g=>{
    g.fillStyle=tape?'#48b8d9':'#f3f1e9'
    g.fillRect(0,0,width,22)
    g.fillStyle=tape?'#123960':'#354e74'
    g.font='bold 19px "Bradley Hand","Marker Felt",Helvetica'
    g.textAlign='center'
    g.fillText(text,width/2,17,width-7)
  },true)
}
