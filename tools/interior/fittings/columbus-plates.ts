import {label,tile} from '../atlas'
import type {Rect} from '../mesh'

function payloads(){
  const [u,v,w,h]=tile('BER 10B payloads',568,38,g=>{
    g.fillStyle='#efeee8';g.fillRect(0,0,568,38)
    g.fillStyle='#191e28'
    g.font='italic bold 23px Helvetica';g.fillText('EXPRESS',6,26,114)
    g.font='bold 24px Helvetica';g.fillText('10B',123,26,44)
    g.font='bold 16px Helvetica';g.fillText('Spaceborne Computer-2',179,17,187)
    g.fillRect(180,21,184,1)
    g.fillStyle='#1e6352';g.fillRect(183,24,10,11)
    g.fillStyle='#202126'
    for(let i=0;i<26;i++)g.fillRect(275+i*3.4,24,1+i%3,10)
    g.font='bold 13px Helvetica'
    for(let i=0;i<4;i++)g.fillText('DATA   J'+(i+1),379+i%2*97,i<2?14:33,84)
  })
  const area=(x:number,y:number,dx:number,dy:number):Rect=>[u+w*x/568,v+h*y/38,w*dx/568,h*dy/38]
  return {rack:area(0,0,170,38),computer:area(176,0,194,38),
    data:Array.from({length:4},(_,i)=>area(376+i%2*97,i<2?0:19,94,18))}
}

function enclosures(){
  const [u,v,w,h]=tile('FSL VMU and fibre payload',424,46,g=>{
    g.fillStyle='#efeee7';g.fillRect(0,0,424,46)
    g.fillStyle='#242a32'
    g.font='bold 23px Helvetica';g.fillText('Video Management Unit',6,31,266)
    g.font='bold 20px Helvetica'
    g.fillText('Space Fibers 2',286,19,132)
    g.fillText('Docking Module',286,40,132)
  })
  const slice=(x:number,width:number):Rect=>[u+w*x/424,v,w*width/424,h]
  return {video:slice(0,278),fibers:slice(282,142)}
}

// Keep the panel lettering in the existing Columbus print sizes. The
// other eighteen rooms share this sheet, including the compact version.
export function columbusPlates(){
  const white=(name:string,w:number,h=28)=>label(name,'#efeee7','#242a32',w,h)
  const guards=()=>{
    // Repeated caution and laser placards on the two optical enclosures.
    const [u,v,w,h]=tile('FSL safety placards',280,156,g=>{
      g.fillStyle='#f5f3e9';g.fillRect(0,0,280,156)
      g.fillStyle='#e8b636';g.fillRect(1,1,134,154)
      g.fillStyle='#242321'
      for(const y of [2,132])for(let i=0;i<5;i++){
        const x=3+i*26
        g.beginPath();g.moveTo(x,y);g.lineTo(x+11,y)
        g.lineTo(x+20,y+20);g.lineTo(x+9,y+20);g.fill()
      }
      g.textAlign='center'
      g.font='bold 23px Helvetica';g.fillText('CAUTION',68,62,118)
      g.font='bold 15px Helvetica';g.fillText('PINCH POINT',68,87)
      g.fillText('KEEP CLEAR',68,106)
      g.fillStyle='#282328';g.fillRect(145,1,134,154)
      g.fillStyle='#af302b';g.beginPath();g.ellipse(212,32,61,27,0,0,Math.PI*2);g.fill()
      g.fillStyle='#faf7ee';g.font='bold 23px Helvetica';g.fillText('DANGER',212,40,107)
      g.font='bold 14px Helvetica';g.fillText('LASER RADIATION',212,83,125)
      g.fillText('AVOID EXPOSURE',212,107,125);g.fillText('TO BEAM',212,128)
    })
    const sign=(x:number):Rect=>[u+x*w,v,w*.478,h]
    return {caution:sign(0),danger:sign(.522)}
  }
  return {
    express:white('ER10B',81),bunk:white('CASA',81),
    name:white('Fluid Science Laboratory (FSL)',568,37),
    experiment:white('Central Experiment Module',256),
    optics:white('Optical Diagnostics Module',424,46),
    ...enclosures(),
    module:white('Work Bench',146),
    title:white('Crew Alternate Sleep Accommodation',568,38),
    ...guards(),
    ...payloads(),
    monitor:white('Power Control Unit',198),
    coolant:white('TCS   RETURN',159),supply:white('TCS   SUPPLY',159),
    control:white('Master Control Unit',424,46),thermal:white('Thermal Control System',424,46),
    vent:white('AIR OUTLET',146),plug:white('FSL 12',94),fsl:white('FSL',55),
  }
}
export type Plates=ReturnType<typeof columbusPlates>
