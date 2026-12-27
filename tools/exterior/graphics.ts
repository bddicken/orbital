import {createCanvas} from '@napi-rs/canvas'
import sharp from 'sharp'
import type {Rect} from '../interior/mesh'
const size=2048
const pixels=createCanvas(size,size)
const ctx=pixels.getContext('2d')
const codes=new Map<string,Rect>()
let x=0,y=0

export function label(text:string,paper='#d4c6a3',ink='#2b231b'):Rect{
  const key=[text,paper,ink].join(' / ')
  if(codes.has(key))return codes.get(key)!
  const w=4*Math.min(173,Math.max(27,Math.round(text.length*10.45))),h=64
  if(x+w+8>size){x=0;y+=h+10}
  if(y+72>1040)throw Error('Exterior label sheet is full')
  ctx.fillStyle=paper
  ctx.fillRect(x,y,w+8,h+8)
  ctx.fillStyle=ink
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 61px Helvetica, sans-serif'
  ctx.save()
  ctx.translate(x+4+w/2,y+h/2+7)
  ctx.scale((w-19)/ctx.measureText(text).width,1)
  ctx.fillText(text,0,0)
  ctx.restore()
  const rect:Rect=[(x+4)/size,(y+4)/size,w/size,h/size]
  codes.set(key,rect)
  x+=w+9
  return rect
}

export async function saveExteriorLabels(directory:string){
  reelLabel()
  for(const i of [1,2,3,4,11,12])releaseMark(i)
  beamLabels()
  gimbalLabels()
  await sharp(pixels.toBuffer('image/png')).webp({quality:96,smartSubsample:true})
    .toFile(directory+'/markings.webp')
}

// KSC-06pd1181 and the SSU close-up on ESA's EVA 35 page. Use the
// same sheet on all eight wings. Leave individual flight serials and
// the firmware revisions blank on this shared label.
export function gimbalLabels(){
  const light='#dfdbcb',black='#232222',brass='#b79762'
  const patch=(x:number,y:number,w:number,h:number,bg:string,draw:()=>void):Rect=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.fillStyle=bg
    ctx.fillRect(-5,-5,w+10,h+10)
    ctx.beginPath()
    ctx.rect(-5,-5,w+10,h+10)
    ctx.clip()
    ctx.textBaseline='alphabetic'
    draw()
    ctx.restore()
    return [x/size,y/size,w/size,h/size]
  }
  const line=(text:string,x:number,y:number,h:number,w:number,ink=light,left=false)=>{
    ctx.fillStyle=ink
    ctx.font='bold '+h+'px Helvetica, sans-serif'
    ctx.textAlign=left?'left':'center'
    ctx.fillText(text,x,y,w)
  }
  function field(x:number,y:number,w:number,label:string,value=''){
    line(label,x+w/2,y,13,w-4)
    ctx.fillStyle=light
    ctx.fillRect(x,y+5,w,24)
    if(value)line(value,x+w/2,y+23,18,w-8,black)
  }
  const plate=(shunt:boolean)=>patch(shunt?16:812,1264,778,256,black,()=>{
    line('Boeing North American, Inc.',16,31,24,367,light,true)
    line('Rocketdyne Division',16,53,17,291,light,true)
    field(15,75,426,'PART NAME',shunt?'Sequential Shunt Unit (SSU)':'Electronic Control Unit (ECU)')
    field(15,136,283,'PART NUMBER')
    field(310,136,131,'CAGE')
    field(15,192,426,'MFR NAME',shunt?'Space Systems/Loral':'')
    field(461,136,151,'MFR PART NO.')
    field(625,136,137,'CONTRACT NO.')
    field(461,192,151,'MFR SERIAL NO.')
    field(625,192,137,'DATE CODE')
    line('U.S.A.',389,246,14,87)
    line('REV',501,26,14,79)
    ctx.fillStyle=light
    ctx.fillRect(461,32,80,72)
    ctx.fillRect(564,13,198,91)
  })
  const direction=patch(1610,1264,418,115,'#c6c4bd',()=>{
    for(const x of [32,386]){
      ctx.fillStyle=black
      ctx.fillRect(x-6,26,12,75)
      ctx.beginPath()
      ctx.moveTo(x,7)
      ctx.lineTo(x-16,35)
      ctx.lineTo(x+16,35)
      ctx.fill()
    }
    line('MAST',209,47,45,263,black)
    line('CANISTER',209,98,45,272,black)
  })
  const lock=patch(1610,1398,418,119,'#d4bb84',()=>{
    line('UNLOCK',82,78,41,151,black)
    line('LOCK',347,78,41,128,black)
    ctx.fillStyle=black
    ctx.fillRect(184,45,77,21)
    ctx.beginPath()
    ctx.moveTo(242,25)
    ctx.lineTo(278,56)
    ctx.lineTo(242,87)
    ctx.fill()
  })
  const firmware=patch(16,1052,416,192,black,()=>{
    line('Boeing North American, Inc.',14,20,14,297,light,true)
    line('Rocketdyne Division',14,36,13,269,light,true)
    line('LDI FIRMWARE IDENTIFICATION',208,71,24,381)
    field(29,95,358,'COMMON PRODUCT CONTROL CODE')
    field(29,144,358,'APPLICATION PRODUCT CONTROL CODE')
  })
  const warning=patch(452,1052,434,172,black,()=>{
    for(let j=-1;j<5;j++){
      const k=j*121
      ctx.fillStyle=brass
      ctx.beginPath()
      ctx.moveTo(k,172)
      ctx.lineTo(k+56,172)
      ctx.lineTo(k+199,0)
      ctx.lineTo(k+143,0)
      ctx.fill()
    }
    ctx.fillStyle=light
    ctx.fillRect(31,26,372,120)
    line('CAUTION',217,61,35,233,black)
    line('PARTS AND ASSEMBLIES',217,85,19,355,black)
    line('SENSITIVE TO',217,109,19,355,black)
    line('ELECTROSTATIC DISCHARGE',217,133,19,355,black)
  })
  return {shunt:plate(true),controller:plate(false),direction,lock,firmware,warning}
}

// Like the reel, these occupy fixed positions in the atlas so the arm,
// tether and roll-out assemblies can be regenerated independently.
export function releaseMark(index:number):Rect{
  const x=16+(index>10?index-7:index-1)*144,y=1584
  ctx.save()
  ctx.fillStyle='#ebe9e3'
  ctx.fillRect(x,y,136,136)
  ctx.fillStyle='#28262c'
  ctx.font='bold '+(index>10?62:74)+'px Helvetica, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  ctx.fillText('R'+index,x+68,y+(index>10?91:94),114)
  ctx.restore()
  return [(x+7)/size,(y+7)/size,122/size,122/size]
}

// ISS065-E-144867 shows the alternate black and yellow border, the
// direction arrow at the fold and the reading order of the two sides.
export function beamLabels(){
  const y=1584
  const patch=(x:number,w:number,h:number):Rect=>[(x+5)/size,(y+5)/size,(w-10)/size,(h-10)/size]
  const ink='#202025',paper='#efede5'
  ctx.save()
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  ctx.fillStyle=ink
  ctx.fillRect(880,y,250,136)
  ctx.save()
  ctx.beginPath()
  ctx.rect(880,y,250,136)
  ctx.clip()
  ctx.fillStyle='#dcb657'
  for(let i=-3;i<5;i++){
    const x=876+i*63
    ctx.beginPath()
    ctx.moveTo(x,y+136)
    ctx.lineTo(x+31,y+136)
    ctx.lineTo(x+159,y)
    ctx.lineTo(x+128,y)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle=paper
  ctx.fillRect(898,y+18,214,100)
  ctx.fillStyle=ink
  ctx.font='bold 19px Helvetica, sans-serif'
  ctx.fillText('C A U T I O N',1005,y+40)
  ctx.font='bold 15px Helvetica, sans-serif'
  const lines=['DO NOT RELEASE UNTIL','SOLAR ARRAY IS','CONFIRMED FULLY','DEPLOYED']
  for(const [i,line] of lines.entries())ctx.fillText(line,1005,y+59+16*i)
  const legend=(x:number,text:string)=>{
    ctx.fillStyle=paper
    ctx.fillRect(x,y,214,58)
    ctx.fillStyle=ink
    ctx.font='bold 40px Helvetica, sans-serif'
    ctx.fillText(text,x+107,y+43,191)
    return patch(x,214,58)
  }
  const left=legend(1142,'LEFT'),right=legend(1412,'RIGHT'),name=legend(1830,'ISS ROSA')
  ctx.fillStyle=paper
  ctx.fillRect(1682,y,136,136)
  ctx.fillStyle=ink
  ctx.fillRect(1732,y+68,36,55)
  ctx.beginPath()
  ctx.moveTo(1696,y+72)
  ctx.lineTo(1750,y+13)
  ctx.lineTo(1804,y+72)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  return {caution:patch(880,250,136),left,right,name,arrow:patch(1682,136,136)}
}

// Fixed patch beside the two arm emblems. A partial build of the arm
// and a partial build of the reel must produce the same UV coordinates.
export function reelLabel():Rect{
  const x=1590,y=1736
  ctx.save()
  ctx.fillStyle='#e2dfd4'
  ctx.fillRect(x,y,345,304)
  ctx.fillStyle='#1b1b21'
  ctx.font='209px Helvetica,sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='alphabetic'
  ctx.fillText('2·3',x+172,y+208)
  ctx.font='bold 18px Helvetica,sans-serif'
  ctx.fillText('SAFETY TETHER',x+172,y+245)
  ctx.font='15px monospace'
  ctx.fillText('EVA     85 FT',x+172,y+268)
  ctx.restore()
  return [(x+5)/size,(y+5)/size,335/size,294/size]
}

// Print directly on the gently creased insulation. Keep the lettering
// sharp around the circumference by allocating the long faces a separate row.
export function armInsignia(){
  const y=size-310
  ctx.save()
  ctx.translate(8,y)
  ctx.fillStyle='#e4e3da'
  ctx.fillRect(-8,-8,1128,303)
  ctx.fillStyle='#161617'
  ctx.font='293px Times New Roman,serif'
  ctx.textBaseline='alphabetic'
  ctx.textAlign='left'
  ctx.save()
  ctx.translate(14,248)
  ctx.scale(1053/ctx.measureText('Canada').width,1)
  ctx.fillText('Canada',0,0)
  ctx.restore()
  ctx.fillStyle='#9f211d'
  for(const x of [910,1026])ctx.fillRect(x,39,38,79)
  ctx.save()
  ctx.translate(987,79)
  ctx.beginPath()
  const side=[[0,-34],[7,-21],[13,-25],[10,-5],[19,-14],[21,-10],[30,-12],[27,-1],[31,1],[16,14],[17,21],[2,19],[2,32]]
  for(const [x,y] of side)ctx.lineTo(x,y)
  for(const [x,y] of side.toReversed())ctx.lineTo(-x,y)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.translate(1300,144)
  ctx.fillStyle='#d1bc96'
  ctx.fillRect(-151,-151,302,302)
  ctx.strokeStyle=ctx.fillStyle='#342c21'
  ctx.lineWidth=11
  ctx.beginPath()
  ctx.arc(0,0,126,0,Math.PI*2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-88,28)
  ctx.bezierCurveTo(34,-149,147,-17,43,43)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-102,48)
  ctx.lineTo(0,-18)
  ctx.lineTo(97,48)
  ctx.lineTo(0,10)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-6,-61,14,0,Math.PI*2)
  ctx.fill()
  ctx.font='bold 33px Helvetica,sans-serif'
  ctx.textAlign='center'
  ctx.fillText('CSA ASC',0,72)
  ctx.restore()
  return {canada:[8/size,y/size,1102/size,285/size] as Rect,
    badge:[1165/size,(y+1)/size,286/size,286/size] as Rect}
}
