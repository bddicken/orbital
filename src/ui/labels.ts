// Keep the full engineering names on the model and in exported photos.
// Short forms on controls are the flight hardware or module identifiers.
const equipment:Record<string,string>={
  'Alpha Magnetic Spectrometer':'AMS-02',
  'Control moment gyroscope':'Gyroscope',
  'Spare end effector':'Spare LEE',
  'Spare Dextre arm':'Dextre spare',
  'Kibo exposed facility':'Kibo platform',
  'External payload platform':'Payload platform',
  'Kibo small fine arm':'Kibo SFA',
  'Kibo robotic arm':'Kibo arm',
  'Mobile base system':'Mobile base',
  'Arm foot restraint':'Foot restraint',
  'Quest crew lock':'Crew lock',
  'Port solar arrays':'Port arrays',
}
export function hardwareName(name:string){
  return equipment[name]??name
    .replace(/^Logistics carrier /,'ELC-')
    .replace(/^Stowage platform /,'ESP-')
    .replace(/^Mating adapter /,'PMA-')
    .replace(/^Docking adapter /,'IDA-')
    .replace(/^CETA cart /,'CETA ')
    .replace(/^Cupola · /,'')
    .replace(/ · Panel (\d+)/,' #$1')
    .replace(/ · (port|starboard) (solar|folded) wing/,' $1')
    .replace(/ (solar|roll-out|array) (wing|array|mast|radiator)$/,' $2')
}

export function briefAction(name:string){
  if(name==='Spacewalk here')return 'Spacewalk'
  if(name==='Enter Kibo Logistics')return 'Enter Logistics'
  if(name==='Enter Quest crew lock')return 'Enter airlock'
  if(name.endsWith(' quarters'))return name.split(' ')[0]+' quarters'
  return name
}
