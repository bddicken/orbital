import {Build,Random,type Paint,type XYZ} from '../mesh'
import {label,tile} from '../atlas'

// Printed legends only. All controls, keys, ports, needles, hoses and
// even the clips holding the legends sit on their own mechanical parts.
export function legend(b:Build,p:XYZ,w:number,h:number,text:string,
  style:'light'|'dark'|'foil'|'yellow'|'blue'|'red'|'black'='light'){
  const [bg,ink]={
    light:['#f0efe5','#171b20'],dark:['#222629','#efeee3'],
    foil:['#c6c8c8','#1c2228'],yellow:['#f8c739','#160f0b'],
    blue:['#304b73','#f0f2ec'],red:['#e9e6dd','#a32618'],black:['#101114','#d2d9d9'],
  }[style]
  // Common label sizes share an atlas tile even on different racks.
  const width=Math.min(256,Math.max(42,Math.round(13*text.length+16)))
  b.decal(p,w,h,label(text,bg,ink,width,28))
}

export function stock(b:Build,p:XYZ,w:number,serial:number){
  const key=Math.floor(Math.abs(serial))%24
  b.decal(p,w,w*.32,tile('Inventory '+key,146,47,g=>{
    const r=new Random(8599797+key)
    g.fillStyle='#e7e7df'
    g.fillRect(0,0,146,47)
    g.fillStyle='#17191a'
    for(let x=5;x<141;){
      const stroke=r.pick([1,1,1,2,3,4])
      g.fillRect(x,3,stroke,25)
      x+=stroke+r.pick([1,2,2,3])
    }
    g.textAlign='center';g.font='bold 14px Helvetica'
    g.fillText('P/N  '+(281417+key*11)+'-'+(key+19),73,42,135)
  }))
}

export function warning(b:Build,p:XYZ,w:number,kind:'impact'|'hot'|'lift'|'vent'|'data'|'power'|'cold'='impact'){
  b.decal(p,w,w*.455,tile('Guard '+kind,192,88,g=>{
    g.fillStyle='#f5c520';g.fillRect(0,0,192,88)
    g.fillStyle='#171820'
    for(let i=-1;i<8;i++){
      for(const y of [0,74]){
        const x=28*i
        g.beginPath();g.moveTo(x,y+14);g.lineTo(x+13,y)
        g.lineTo(x+26,y);g.lineTo(x+13,y+14);g.closePath();g.fill()
      }
    }
    g.font='bold 22px Helvetica, sans-serif';g.textAlign='center'
    g.fillText(kind==='power'||kind==='hot'||kind==='cold'?'WARNING':'CAUTION',96,39)
    g.fillRect(10,45,172,1)
    g.font='bold 15px Helvetica'
    g.fillText({impact:'AVOID IMPACT',hot:'HOT SURFACE',cold:'COLD INSIDE',lift:'NO HANDHOLD',
      vent:'KEEP VENT CLEAR',data:'STATIC SENSITIVE',power:'ISOLATE POWER'}[kind],96,65,174)
    g.strokeStyle='#715718';g.lineWidth=2;g.strokeRect(1,1,190,86)
  }))
}

export function scalePlate(scale:number,unit='kPa',note='PRESSURE'){
  return tile('Gauge plate '+scale+(unit==='kPa'?'':' '+unit+note),168,168,g=>{
    g.fillStyle='#222324';g.fillRect(0,0,168,168)
    g.translate(84,84)
    g.fillStyle='#ecece5';g.beginPath();g.arc(0,0,80,0,Math.PI*2);g.fill()
    g.textAlign='center';g.fillStyle='#16181a';g.font='bold 15px Helvetica'
    g.fillText(unit,0,35)
    g.font='bold 9px Helvetica';g.fillText(note,0,49)
    for(let j=0;j<=50;j++){
      const a=(.76+1.48*j/50)*Math.PI
      g.save();g.rotate(a)
      if(j<50){
        g.fillStyle=j>39?'#ac382b':j<11?'#bc9e36':'#588369'
        g.fillRect(71,-4,4,8)
      }
      g.fillStyle='#222';g.fillRect(j%5===0?53:61,-.9,j%5===0?17:8,j%5===0?2.6:1.6)
      g.restore()
      if(j%10===0){
        g.font='bold 12px Helvetica'
        g.fillText(String(j*scale/50),40*Math.cos(a),40*Math.sin(a)+4,23)
      }
    }
  })
}

export function placard(b:Build,p:XYZ,w:number,h:number,id:number){
  const copy=[
    ['PAYLOAD HARDWARE','CLOSE AND LATCH','BEFORE RELOCATION','SECURE ALL LEADS','USE BOTH HANDLES'],
    ['BYPASS','PUMP POWER OFF','CLOSE INLET','CLOSE RETURN','CHECK PRESSURE'],
    ['THERMAL CONTROL','S/N  00945','INSTALLED CONFIG','KEEP AIRFLOW CLEAR','DO NOT COVER'],
    ['EXPRESS','SERIAL DATA       J5','ANALOG IN         J6','DISCRETE           J7','28 VDC               J3'],
    ['PANEL ACCESS','CAP CONNECTORS','RETAIN SCREWS','REPLACE COVER','STOW TOOL'],
    ['ВНИМАНИЕ','ТОЛЬКО ДЛЯ','СЛУЖЕБНОГО','ПОЛЬЗОВАНИЯ','БОРТ  1'],
  ][id%6]
  b.decal(p,w,h,tile('Rack placard '+id%6,152,113,g=>{
    g.fillStyle='#efeee5';g.fillRect(0,0,152,113)
    g.fillStyle='#1e252c';g.textAlign='center'
    g.fillRect(8,24,136,1)
    for(let i=0;i<copy.length;i++){
      g.font=(i?'500 13px':'bold 16px')+' Helvetica, sans-serif'
      g.fillText(copy[i],76,i?24+i*19:19,140)
    }
  }))
}

// Stencilled legends on a painted face share its albedo. A scaled print
// area preserves letter proportions when a short line occupies a wide plate.
export function inscription(b:Build,p:XYZ,w:number,h:number,lines:string[],color:Paint,edge=0){
  const height=Math.ceil(Math.max(lines.length*21,h*2000))
  const width=Math.ceil(Math.min(568,height*w/h))
  const id='Face lettering '+width+' '+height+' '+edge+' '+lines.join('|')
  b.decal(p,w,h,tile(id,width,height,g=>{
    g.fillStyle='#fff'
    g.fillRect(0,0,width,height)
    g.fillStyle=g.strokeStyle='#232226'
    if(edge){
      g.lineWidth=Math.max(1.65,width*edge/w)
      const r=Math.min(.12*height,.063*width),m=g.lineWidth
      g.beginPath()
      g.roundRect(m,m,width-2*m,height-2*m,r)
      g.stroke()
    }
    const gap=height*(edge?.796:.914)/lines.length
    g.textAlign='center'
    g.textBaseline='middle'
    for(const [i,line] of lines.entries()){
      const strong=line.startsWith('*')
      const font=Math.round(Math.min(gap*.846,width*gap*.846*h/(height*w)))
      g.font=(strong?'bold ':'')+font+'px Helvetica, sans-serif'
      g.fillText(strong?line.slice(1):line,width/2,height/2+gap*(i+.5-lines.length/2)+.056*gap,
        width*(edge?.895:.952))
    }
  }),color)
}
