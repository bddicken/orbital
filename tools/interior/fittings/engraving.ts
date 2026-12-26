import {createCanvas} from '@napi-rs/canvas'
import {tile} from '../atlas'
import {type Build,type Paint,type XYZ} from '../mesh'

const ruler=createCanvas(8,8).getContext('2d')
const px=21,measured=new Map<string,number>()
const face=(size:number)=>'bold '+size+'px Helvetica, sans-serif'
/** Width of a line of lettering, as a multiple of its height. */
export function measure(text:string){
  if(!measured.has(text)){
    ruler.font=face(16)
    measured.set(text,Math.ceil(ruler.measureText(text).width+5)/px)
  }
  return measured.get(text)!
}
// Lettering cut into a painted panel. The background takes the colour of
// the paint around it, so only the letters show. One tile serves every
// panel, whatever its colour and however large the letters.
export function engrave(b:Build,p:XYZ,text:string,color:Paint,height=.0085,limit=Infinity,align=0){
  const ratio=measure(text),h=Math.min(height,limit/ratio),w=h*ratio
  b.decal([p[0]-align*w/2,p[1],p[2]],w,h,tile('Engraved '+text,Math.round(ratio*px),px,g=>{
    g.fillStyle='#fff';g.fillRect(0,0,ratio*px+1,px)
    g.fillStyle='#1d2123';g.font=face(16)
    g.textAlign='center';g.textBaseline='middle'
    g.fillText(text,ratio*px/2,px/2+1)
  }),color)
}

type Scale={unit:string;note?:string;max:number;major:number;round?:boolean;bands?:[number,number,string][]}
export const scales={
  volts:{unit:'В',note:'M4200',max:40,major:4,bands:[[23,29,'#3f8a55']]},
  amps:{unit:'А',note:'M4200',max:30,major:3,bands:[[25,30,'#b03a2b']]},
  celsius:{unit:'°C',max:50,major:5,bands:[[18,28,'#3f8a55'],[42,50,'#b03a2b']]},
  cabin:{unit:'мм рт. ст.',max:960,major:4,round:true,bands:[[700,800,'#3f8a55'],[0,560,'#b03a2b']]},
  pressure:{unit:'кгс/см²',max:16,major:4,round:true,bands:[[12,16,'#b03a2b']]},
  oxygen:{unit:'O₂ мм рт. ст.',max:400,major:4,round:true,bands:[[140,200,'#3f8a55'],[350,400,'#b03a2b']]},
} satisfies Record<string,Scale>
export type Meter=keyof typeof scales
/** Pointer angle in radians, anticlockwise from the X axis. */
export function bearing(kind:Meter,value:number){
  const s=scales[kind] as Scale,t=value/s.max
  return s.round?(1.25-1.5*t)*Math.PI:(.79-.58*t)*Math.PI
}
/** Printed face of an indicator. Round faces are cut to a disc. */
export function scaleFace(kind:Meter){
  const s=scales[kind] as Scale,size=132
  return tile('Scale '+kind,size,size,g=>{
    g.fillStyle='#f0eee3';g.fillRect(0,0,size,size)
    const cx=66,cy=s.round?66:97,R=s.round?50:66
    for(const [a,b,c] of s.bands??[]){
      g.strokeStyle=c;g.lineWidth=5;g.beginPath()
      g.arc(cx,cy,R-3,-bearing(kind,a),-bearing(kind,b));g.stroke()
    }
    g.fillStyle=g.strokeStyle='#16181a'
    g.textAlign='center';g.textBaseline='middle'
    const fine=s.major*5
    for(let i=0;i<=fine;i++){
      const a=-bearing(kind,s.max*i/fine),c=Math.cos(a),d=Math.sin(a),long=i%5===0
      g.lineWidth=long?2.2:1.1
      g.beginPath();g.moveTo(cx+c*R,cy+d*R);g.lineTo(cx+c*(R-(long?11:6)),cy+d*(R-(long?11:6)));g.stroke()
      if(!long)continue
      g.font='bold 11px Helvetica'
      g.fillText(String(s.max*i/fine),cx+c*(R-(s.round?20:-9)),cy+d*(R-(s.round?20:-9)))
    }
    g.font='bold '+(s.unit.length>5?10:17)+'px Helvetica'
    g.fillText(s.unit,cx,s.round?101:77)
    if(s.note){g.font='8px Helvetica';g.fillText(s.note,26,121);g.fillText('ГОСТ 8711',101,121)}
  })
}
/** Numbered positions around a rotary switch. */
export function selectorFace(names:string[],color:Paint,b:Build,p:XYZ,r:number){
  // The lettering stands clear of the skirt of the knob.
  const step=Math.min(.62,3.9/names.length)
  for(const [i,text] of names.entries()){
    const a=Math.PI/2-(i-(names.length-1)/2)*step
    const d=r*1.5+Math.abs(Math.cos(a))*measure(text)*.0034
    engrave(b,[p[0]+d*Math.cos(a),p[1]+d*Math.sin(a),p[2]],text,color,.0068)
  }
  return (i:number)=>-(i-(names.length-1)/2)*step
}
