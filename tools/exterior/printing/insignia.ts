import { Path2D, loadImage, type SKRSContext2D } from '@napi-rs/canvas'
import sharp from 'sharp'

type Pen=SKRSContext2D
type Paint=(c:Pen)=>void
export type Printer=(id:string,width:number,height:number,color:string,paint:Paint)=>void
const paper='#e8e7df', ink='#25242c', red='#951e30', navy='#193375', umber='#562f2b'

// Coordinates are percentages of each sign's own trim box. Measure the ink
// bounds, including the side bearings of italic letters, before fitting.
function type(c:Pen,word:string,x:number,y:number,w:number,h:number,color:string,weight='bold'){
  c.save()
  c.font=weight+' 100px Arial, sans-serif'
  const m=c.measureText(word)
  c.translate(x,y)
  c.scale(w/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight),h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
  c.fillStyle=color
  c.fillText(word,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
  c.restore()
}

function shape(c:Pen,path:string,color:string,stroke=0){
  const p=new Path2D(path)
  if(stroke){
    c.lineWidth=stroke
    c.strokeStyle=color
    c.stroke(p)
  }else{
    c.fillStyle=color
    c.fill(p)
  }
}

function ellipse(c:Pen,x:number,y:number,rx:number,ry:number,color:string,stroke=0,angle=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,angle,0,Math.PI*2)
  if(stroke){
    c.strokeStyle=color
    c.lineWidth=stroke
    c.stroke()
  }else{
    c.fillStyle=color
    c.fill()
  }
}

function stars(c:Pen){
  c.fillStyle='#a22033'
  for(let i=0;i<13;i+=2)c.fillRect(0,100*i/13,100,100/13)
  c.fillStyle='#233460'
  c.fillRect(0,0,40,700/13)
  c.fillStyle=paper
  for(let row=1;row<=9;row++){
    for(let column=1+(1-row%2);column<=11;column+=2){
      c.beginPath()
      for(let p=0;p<10;p++){
        const phi=p*Math.PI/5, radius=p%2?.88:2.31
        c.lineTo(40*column/12+radius*Math.sin(phi)/1.52,70*row/13-radius*Math.cos(phi))
      }
      c.fill()
    }
  }
}

// Pre-redesign markings carried by the pressurised modules, reconstructed
// from the model decals and the original on-orbit photographs.
function asi(c:Pen){
  c.lineJoin='round'
  c.lineCap='round'
  ellipse(c,50,36,44,18,'#4697c0',1.24,-.235)
  shape(c,'M28 50L31 63H74V26H63V50Z',paper)
  shape(c,'M45 59C28 59 25 32 39 28C49 25 53 34 53 45V52C64 53 55 31 68 31V60 M48 59V43C48 29 35 34 37 45C38 50 42 52 44 51 M55 60C67 60 61 44 64 42',navy,2.36)
  ellipse(c,67.4,18.6,3.35,4.9,paper)
  ellipse(c,67.4,18.6,3.35,4.9,navy,1.95)
  type(c,'agenzia spaziale',19,64,62,14,navy,'normal')
  type(c,'italiana',36,79.5,28,11.5,navy,'normal')
}

function esa(c:Pen){
  c.save()
  c.beginPath()
  c.arc(50,50,47.5,0,Math.PI*2)
  c.clip()
  for(let i=0;i<58;i++)ellipse(c,72,50,1+i*1.91,1+i*1.91,'#315898',1.04)
  ellipse(c,72,50,24,24,paper)
  ellipse(c,72,50,13,13,'#315898')
  c.fillStyle=paper
  c.fillRect(58,48,43,7)
  c.fillRect(83,53,14,5)
  ellipse(c,49,76,5,5,paper)
  c.restore()
}

export function rkk(c:Pen){
  c.transform(.89,0,-.16,1,15,0)
  c.fillStyle='#a21a29'
  c.fillRect(67,8,27,49)
  ellipse(c,79,34,10,19,paper,1.1)
  ellipse(c,79,34,5.5,19,paper,.69,.4)
  shape(c,'M64 55L92 10L86 27L84 21Z',paper)
  type(c,'РКК',26,42,22,11,ink)
  type(c,'ЭНЕРГИЯ',5,57,90,22,'#1a425d')
  c.fillRect(5,82,90,1)
  c.fillStyle=red
  c.fillRect(5,84,90,5)
}

export function roscosmos(c:Pen){
  c.save()
  c.translate(50,43)
  c.scale(.68,1)
  ellipse(c,0,0,36.5,36.5,'#4f525d',2.2)
  shape(c,'M-22 17L5 -19L4 -6L29 -20Z','#b1222f')
  shape(c,'M-28 22L9 1L31 -7L12 3Z','#585967')
  c.restore()
  type(c,'РОСКОСМОС',26,85,48,8,'#514e53')
}

function energia(c:Pen){
  c.save()
  c.transform(.58,0,-.19,.76,26,4)
  ellipse(c,50,42,42,42,'#3d3733',1.1)
  for(let i=0;i<3;i++)ellipse(c,50,42,42,11+i*10,'#3d3733',.77,-.7)
  shape(c,'M-4 78L89 4L78 26L72 22Z','#3d3733')
  c.restore()
  type(c,'ЭНЕРГИЯ',9,72,82,21,'#3e3331','bold italic')
}

export async function insignia(add:Printer){
  const nasa=await loadImage(await sharp('tools/exterior/printing/nasa.svg',{density:1100}).png().toBuffer())
  add('nasa',544,544,paper,c=>c.drawImage(nasa,-2,3,108,95))
  add('asi',528,368,paper,asi)
  add('esa',368,368,paper,esa)
  add('esaType',400,168,paper,c=>type(c,'esa',4,17,92,66,'#182f75'))
  add('columbus',768,120,paper,c=>type(c,'COLUMBUS',3,18,94,64,'#151526','bold italic'))
  add('us',400,264,paper,stars)
  add('ru',288,192,paper,c=>{
    c.fillStyle='#1c4488'
    c.fillRect(0,100/3,100,100/3+.1)
    c.fillStyle='#a62635'
    c.fillRect(0,200/3,100,100/3+.1)
  })
  add('japan',448,448,'#cecac0',c=>{
    ellipse(c,50,33.6,20.8,20.8,'#992019')
    c.fillStyle='#e1ded7'
    c.fillRect(0,66.6,100,33.4)
    type(c,'JAPAN',3,72,94,23,ink)
  })
  add('roscosmos',352,240,paper,roscosmos)
  add('energia',352,248,'#c6bfb3',energia)
  add('rkk',368,244,paper,rkk)
  add('poisk',704,224,paper,c=>type(c,'ПОИСК',3,10,94,80,red))
  add('rassvet',784,176,paper,c=>type(c,'РАССВЕТ',2,10,96,80,red))
  add('zvezda',880,220,'#b5aea2',c=>type(c,'ЗВЕЗДА',6,17,88,60,'#58342f'))
  const pale='#d8d3c2'
  const arrow=(c:Pen,x:number,y:number,w:number,h:number)=>{
    c.save()
    c.translate(x,y)
    c.scale(w/10,h/10)
    shape(c,'M0 0L5 4H1.5V10H-1.5V4H-5Z',umber)
    c.restore()
  }
  add('pma',384,288,pale,c=>{
    arrow(c,50,11,14,34)
    type(c,'PMA I',12,52,76,33,umber)
  })
  add('pmaSide',512,144,pale,c=>{
    arrow(c,79,17,11,63)
    type(c,'PMA I',15,19,50,61,umber)
  })
  add('fgb',472,168,pale,c=>type(c,'ГАФГБ',13,25,74,50,umber))
  add('cm',260,224,pale,c=>{
    arrow(c,50,10,16,36)
    type(c,'СМ',22,51,56,35,umber)
  })
  add('sh',220,240,pale,c=>{
    arrow(c,50,15,16,32)
    type(c,'ШО',18,54,64,29,umber)
  })
  add('cmSh',168,312,pale,c=>{
    arrow(c,50,10,17,17)
    type(c,'СМ',18,34,64,18,umber)
    type(c,'ШО',16,67,68,18,umber)
  })
}

export function stencils(add:Printer){
  // JLP/01-12 on the flight hardware. Reuse glyphs for the matching
  // numbers on both halves of the cylinder and on the tapered plates.
  add('jlp',768,92,'#cfc3a9',c=>{
    const chars='0123456789JLP/-'
    for(let i=0;i<chars.length;i++)type(c,chars[i],(i+.117)*6.25,i===14?45:12,4.78,i===14?9:76,'#382d25')
    const light='#ddd4c3'
    c.fillStyle=light
    c.fillRect(93.75,0,6.25,100)
    shape(c,'M96.875 8L99.35 46H97.87V92H95.88V46H94.4Z','#56463a')
  })
  add('nauka',644,184,'#ece4d4',c=>type(c,'НАУКА',3,9,94,82,'#a02c27','normal'))
  add('rka',276,156,'#d8d4cb',c=>{
    c.fillStyle='#393c59'
    c.fillRect(1,2,98,75)
    type(c,'РК',9,18,45,44,'#ddd9d2')
    shape(c,'M22 100L87 6L82 93L67 74Z','#dcd8cb',4)
    shape(c,'M22 100L87 6L82 93L67 74Z','#853933')
  })
  add('agency',312,216,'#e6e1d6',c=>{
    ellipse(c,51,38,24,10,'#696469',2.7,-.45)
    shape(c,'M25 66L67 8L63 51L57 45Z','#bc252c')
    type(c,'РОСКОСМОС',9,74,82,14,'#3f3a3d')
  })
  const taps=[
    ['low','КУРС-ПНЧ'],['high','КУРС-ПВЧ'],['acr','АКР-ВКЧ'],['ao','2АО-ВКА'],
    ['bk','БКДО'],['arr','АР-2АР-ВКА'],['btp','БТП-2'],['mm','ММЗ-I'],['ck','СКК'],
    ['era1','МФ1 ERA'],['era2','МФ2 ERA'],['spares','ЗИП ERA'],['pvgf','PVGF'],
    ['uk1','УК1ПРМ'],['uk2','УК2ПРМ'],['uk4','УК4ПРМ'],['uk5','УК5ПРМ'],
    ['sh2','УК2 ШК'],['sh3','УК3ШК'],['fp','ФП-5'],['mlm','ГА МЛМ'],
    ['na1','НА 1'],['na2','НА 2'],['na3','НА 3'],['na4','НА 4'],
  ]
  for(const [key,word] of taps){
    add(key,word==='ГА МЛМ'?416:Math.max(104,word.length*28),48,'#e5dfce',
      c=>type(c,word,4,12,92,76,key==='mlm'?'#9f643e':'#67503c'))
  }
  add('ethernet',440,64,'#e1dbc6',c=>type(c,'ETHERNET НА',4,12,92,76,'#684b36'))
  add('prichal',512,148,'#dfdedb',c=>type(c,'ПРИЧАЛ',4,16,92,68,'#b62420'))
  for(let k=0;k<4;k++){
    add('sector'+k,384,64,'#d8d3c2',c=>{
      let width=0
      const bars=[0,1,2].map(i=>1+(i+k+1)%4)
      for(const n of bars)width+=n*5.2
      let x=(100-width-18)*.5
      for(const [i,n] of bars.entries()){
        if(i){
          ellipse(c,x+3.25,50,2.04,13,umber)
          x+=9
        }
        c.fillStyle=umber
        for(let j=0;j<n;j++)c.fillRect(x+1.4+j*5.2,14,2.2,72)
        x+=n*5.2
      }
    })
  }
}
