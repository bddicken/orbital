// Original flight insignia and a woven sleeve flag. These are texture
// coordinates on the shirt itself, so they deform with the fabric.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'

const c = createCanvas(1024,1024), g=c.getContext('2d')
const gold='#e5b867',cream='#f4eee0', navy='#172d48', rust='#bc512e'
const tau=Math.PI*2
function disk(x,y,r,paint,stroke=0){
  g.beginPath()
  g.arc(x,y,r,0,tau)
  if(stroke){g.strokeStyle=paint;g.lineWidth=stroke;g.stroke()}
  else {g.fillStyle=paint;g.fill()}
}
function tile(id){
  g.setTransform(1,0,0,1,256+(id%2)*512,256+Math.floor(id/2)*512)
  g.lineCap='round'
}
function rect(x,y,w,h,paint){
  g.fillStyle=paint
  g.fillRect(x,y,w,h)
}
function line(x,y,a,b,w,paint){
  g.beginPath();g.moveTo(x,y);g.lineTo(a,b)
  g.strokeStyle=paint;g.lineWidth=w;g.stroke()
}
function arcText(text,r,span,size,col){
  g.save()
  g.font=`bold ${size}px "Arial"`
  g.textAlign='center'
  g.fillStyle=col
  for(let i=0;i<text.length;i++){
    g.save()
    g.rotate(span*(i/(text.length-1)-.5))
    g.fillText(text[i],0,-r)
    g.restore()
  }
  g.restore()
}
function star(x,y,r,col){
  g.fillStyle=col
  g.beginPath()
  for(let i=0;i<10;i++){
    const a=i*tau/10-Math.PI/2,t=i%2?.41*r:r
    g.lineTo(x+Math.cos(a)*t,y+Math.sin(a)*t)
  }
  g.closePath();g.fill()
}
function rim(){
  disk(0,0,151,'#112540')
  disk(0,0,146,gold,9)
  disk(0,0,135,cream,1.5)
  for(let i=0;i<247;i++){
    g.rotate(tau/247)
    line(0,143,.32,150,1.4,i%2?'#d39c46':'#f0cf8a')
  }
}
tile(0)
rim()
arcText('SPACE STATION',104,2.26,24,cream)
g.save()
disk(0,0,100,navy)
g.clip()
disk(100,222,212,'#347db4')
disk(100,222,212,'#a8e0fd',7)
disk(100,222,185,'#275594',24)
disk(100,222,148,'#18355f',48)
for(const [x,y,r] of [[-22,-68,10],[-77,-12,6],[62,-51,7],[48,-73,4],[-64,-50,4],[78,1,4],[-40,21,5]])star(x,y,r,cream)
g.translate(0,-5)
g.rotate(-.38)
line(-83,0,83,0,6,cream)
line(-3,-42,-3,42,11,cream)
line(-22,16,8,16,9,cream)
for(const s of [-1,1]){
  rect(22*s-3,-26,7,45,cream)
  for(const x of [46,65]){
    rect(x*s-7,-50,14,98,gold)
    rect(x*s-7,-4,14,8,navy)
    for(let j=0;j<7;j++)line(x*s-7,-39+j*13,x*s+7,-39+j*13,1.3,'#826334')
  }
}
line(-69,81,44,-75,4,'#ed6e47')
g.restore()
disk(0,0,100,cream,3)
for(const s of [-1,1])for(let j=0;j<3;j++){
  const a=1.31-j*.36
  star(s*119*Math.sin(a),119*Math.cos(a),8,gold)
}
g.fillStyle=cream;g.textAlign='center';g.font='bold 27px Arial';g.fillText('I S S',0,126)

tile(1)
g.save()
g.scale(process.argv[2]==='jp'||process.argv[2]==='ru'?.839:1,.984)
rect(-157,-87,314,174,'#1c2e47')
rect(-154,-84,308,168,'#c7a263')
rect(-151,-81,302,162,cream)
const flag=process.argv[2]||'us'
if(flag==='jp'){
  rect(-148,-78,296,156,'#f9f9f8')
  disk(0,0,47,'#b82038')
}else if(flag==='ru'){
  rect(-148,-78,296,52,'#f9f9f8')
  rect(-148,-26,296,52,'#214983')
  rect(-148,26,296,52,'#be3b42')
}else{
  for(let i=0;i<7;i++)rect(-148,-78+24*i,296,12,'#b43642')
  rect(-148,-78,119,84,'#23345e')
  for(let j=0;j<9;j++)for(let i=0;i<6-j%2;i++){
    star(-138+19.8*i+9.9*(j%2),-69.56+8.37*j,4.7,cream)
  }
}
g.restore()

tile(2)
rim()
arcText('INTERNATIONAL',105,2.23,21,cream)
g.save()
disk(0,0,99,'#1a4978')
g.clip()
disk(-95,149,168,'#489cb4')
disk(-95,149,168,cream,6)
disk(-95,149,135,'#276396',13)
disk(-95,149,110,'#15426e',36)
g.translate(0,0)
for(let i=0;i<6;i++){
  g.rotate(tau/6)
  line(0,0,0,-110,8,navy)
}
disk(0,0,41,navy,10)
g.restore()
disk(0,0,103,cream,4)
for(const s of [-1,1])star(s*118,19,12,gold)
g.lineCap='round'
g.beginPath();g.ellipse(0,0,147,32,-.46,.85,3.7)
g.strokeStyle=rust;g.lineWidth=12;g.stroke()
star(87,-66,21,cream)
arcText('SPACE',-128,-1.08,23,cream)

tile(3)
g.scale(.87,.87)
g.translate(-7,-5)
g.save()
g.translate(-85,0)
g.rotate(-.36)
line(-60,0,52,0,7,cream)
line(0,-33,0,33,10,cream)
line(-17,18,12,18,9,cream)
for(const s of [-1,1]){
  rect(18*s-3,-22,7,38,cream)
  for(const x of [34,47])rect(x*s-4,-45,8,88,gold)
}
g.restore()
g.textAlign='left'
g.font='bold italic 93px Arial'
g.fillStyle=cream
g.fillText('ISS',-11,28)
g.beginPath()
g.moveTo(-139,63)
g.bezierCurveTo(-62,81,65,55,156,-46)
g.strokeStyle='#e85f3c'
g.lineWidth=9
g.stroke()
writeFileSync(process.argv[3]||'.work/crew/patches.png',c.toBuffer('image/png'))
