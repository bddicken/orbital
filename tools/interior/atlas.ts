import type {Primitive} from '@gltf-transform/core'
import {createCanvas, type Canvas, type SKRSContext2D} from '@napi-rs/canvas'
import {Random,type Rect} from './mesh'
import sharp from 'sharp'
const size=4096
const atlas=createCanvas(size,size)
const g=atlas.getContext('2d')
const tiles=new Map<string,Rect>()
const rand=new Random(58272)
// Use an integer tile ID in U while building geometry. The fractional
// part is local to the graphic. This lets the packer sort by height once
// it knows every label, instead of consuming a large shelf per small tag.
interface Card {
  id:string
  index:number
  w:number
  h:number
  source:Canvas
}
const cards:Card[]=[]
export function tile(id:string,w:number,h:number,draw:(g:SKRSContext2D)=>void):Rect{
  const existing=tiles.get(id)
  if(existing)return existing
  const index=cards.length
  // Draw in registration order. The procedural artwork shares a seeded
  // generator and must remain independent of its position on the atlas.
  const source=createCanvas(w,h)
  draw(source.getContext('2d'))
  cards.push({id,index,w,h,source})
  const rect:Rect=[index+.125,.125,.75,.75]
  tiles.set(id,rect)
  return rect
}
const mapping:Rect[]=[]
function pack(primitives:Primitive[]){
  // Keep every empty rectangle, overlapping ones too, and set each card
  // as low as it goes. Shelves of equal height wasted an eighth of the
  // sheet once the cabins held a few thousand labels.
  let free:Rect[]=[[0,0,size,size]],usedHeight=0
  for(const {id,index,w,h,source:c} of cards.toSorted((a,b)=>b.h-a.h||b.w-a.w)){
    const u=w+4,v=h+4
    let best:Rect|undefined,low=Infinity,slack=Infinity
    for(const f of free){
      if(f[2]<u||f[3]<v)continue
      const bottom=f[1]+v,spare=Math.min(f[2]-u,f[3]-v)
      if(bottom<low||bottom===low&&spare<slack){best=f;low=bottom;slack=spare}
    }
    if(!best)throw Error('Atlas out of space at '+id)
    const [x,y]=best
    usedHeight=Math.max(usedHeight,low)
    g.drawImage(c,x,y,w+4,h+4)
    g.drawImage(c,x+2,y+2)
    mapping[index]=[(x+2.5)/size,(y+2.5)/size,(w-1)/size,(h-1)/size]
    const split:Rect[]=[]
    for(const f of free){
      const [a,d,k,l]=f
      if(x>=a+k||x+u<=a||y>=d+l||y+v<=d){split.push(f);continue}
      if(x>a)split.push([a,d,x-a,l])
      if(x+u<a+k)split.push([x+u,d,a+k-x-u,l])
      if(y>d)split.push([a,d,k,y-d])
      if(y+v<d+l)split.push([a,y+v,k,d+l-y-v])
    }
    free=split.filter((f,i)=>!split.some((o,j)=>j!==i&&o[0]<=f[0]&&o[1]<=f[1]&&o[0]+o[2]>=f[0]+f[2]&&o[1]+o[3]>=f[1]+f[3]&&
      (j<i||o.some((n,k)=>n!==f[k]))))
  }
  mapLabels(primitives)
  console.log('Atlas',tiles.size,'entries,',usedHeight,'rows')
}

export function mapLabels(primitives:Primitive[]){
  for(const p of primitives){
    if(!['print','laminate','screen'].includes(p.getMaterial()!.getName()))continue
    const uv=p.getAttribute('TEXCOORD_0')!.getArray()!
    for(let i=0;i<uv.length;i+=2){
      const index=Math.floor(uv[i])
      const [x,y,w,h]=mapping[index]
      uv[i]=x+(uv[i]-index-.125)/.75*w
      uv[i+1]=y+(uv[i+1]-.125)/.75*h
    }
  }
}
export function label(text:string,bg='#eae9e1',fg='#1c2830',w=256,h=48){
  return tile('label'+text+bg+fg+w+h,w,h,c=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.strokeStyle='#00000028';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)
    c.fillStyle=fg;c.font='bold '+Math.floor(h*.64)+'px Helvetica, sans-serif';c.textAlign='center'
    c.fillText(text,w/2,h*.742,w-12)
  })
}
function print(c:SKRSContext2D,text:string,x:number,y:number,h:number,w:number,color='#212329'){
  c.fillStyle=color;c.font='bold '+h+'px Helvetica, sans-serif';c.fillText(text,x,y,w)
}
function barcode(c:SKRSContext2D,x:number,y:number,w:number,h:number){
  c.fillStyle='#f9f9f6';c.fillRect(x,y,w,h)
  c.fillStyle='#101215'
  for(let i=4;i<w-4;){
    const s=rand.pick([1,1,2,3])
    c.fillRect(x+i,y+3,s,h*.58)
    i+=s+rand.pick([1,2,3])
  }
  print(c,'S/N  '+Math.floor(rand.range(1000000,9999999)),x+4,y+h-3,h*.22,w-8)
}
// Documents on a cargo transfer bag. Every bag draws from the same small
// set. The large number on the cloth is written by hand and is geometry.
function bars(c:SKRSContext2D,x:number,y:number,w:number,h:number,seed:number){
  const r=new Random(seed*7919+31)
  c.fillStyle='#f9f9f6';c.fillRect(x-3,y-2,w+6,h+4)
  c.fillStyle='#101215'
  for(let i=0;i<w-3;){
    const s=r.pick([1,1,2,2,3])
    c.fillRect(x+i,y,s,h)
    i+=s+r.pick([1,2,2,3])
  }
}
const contents=[
  ['CREW PROVISIONS','HYGIENE  KIT  B',['WIPES, WET            40','WIPES, DRY            60','TOWEL, SMALL          12']],
  ['ECLSS  SPARES','FILTER  ASSEMBLY',['FILTER, HEPA           4','O-RING, 2.5 IN        10','SEAL, V-BAND           2']],
  ['SCIENCE  RETURN','SAMPLE  KIT  04',['TUBE RACK, EMPTY       3','BAG, ZIP LOCK         25','LABEL, BARCODE        50']],
  ['OFFICE  SUPPLIES','PRINTER  PAPER',['PAPER, REAM            2','INK CARTRIDGE          3','TAPE, KAPTON           6']],
  ['CLOTHING','CREW  T-SHIRTS',['T-SHIRT, COTTON       18','SOCKS, PAIR           24','SHORTS                12']],
  ['CAMERA  EQUIPMENT','LENS  AND  CABLE',['CABLE, HDMI 3 M        4','BATTERY, D5            8','LENS CLOTH            20']],
  ['EXERCISE  GEAR','ARED  SPARES',['CABLE, WIRE ROPE       2','STRAP, WRIST           4','GREASE, BRAYCOTE       1']],
  ['WASTE  SYSTEM','WHC  CONSUMABLES',['KTO LINER             20','HOSE, URINE            2','GLOVE, NITRILE       100']],
  ['FOOD','MENU  BOB  7',['VEGETABLES, SOUP      14','MEAT, FISH            16','BEVERAGE              40']],
] as const
// Bags of the Russian segment are marked in Russian. Zarya is the
// exception: it is owned by NASA and full of American bags.
const russian=[
  ['СРЕДСТВА  ГИГИЕНЫ','УКЛАДКА  САЛФЕТОК',['САЛФЕТКИ ВЛАЖНЫЕ      40','САЛФЕТКИ СУХИЕ        60','ПОЛОТЕНЦА             12']],
  ['ЗИП  СОЖ','СМЕННЫЕ  ФИЛЬТРЫ',['ФИЛЬТР ПЫЛЕВОЙ         4','КОЛЬЦО УПЛОТНИТ.      10','ХОМУТ                  2']],
  ['РАЦИОН  ПИТАНИЯ','КОНТЕЙНЕР  7',['КОНСЕРВЫ МЯСНЫЕ       14','ТВОРОГ С ОРЕХАМИ      16','СОК ФРУКТОВЫЙ         24']],
  ['ОДЕЖДА','БЕЛЬЁ  КОСМОНАВТА',['ФУТБОЛКА              18','НОСКИ, ПАРА           24','ШОРТЫ                 12']],
] as const
let cyrillic=false
export const cargoLanguage=(ru?:boolean)=>cyrillic=ru??cyrillic
/** Inventory card behind the clear pocket: blue for crew items, white for the rest. */
export function cargoCard(i:number){
  const ru=cyrillic,id=i%(ru?russian:contents).length,[head,name,lines]=(ru?russian:contents)[id],blue=id%2===0
  return tile('cargo card '+(ru?'ru ':'')+id,212,136,c=>{
    c.fillStyle=blue?'#22458c':'#f6f5ee';c.fillRect(0,0,212,136)
    const ink=blue?'#f4f4ee':'#1b2027'
    if(!blue){c.fillStyle='#d9a72c';c.fillRect(0,0,212,27)}
    print(c,head,9,20,16,194,blue?'#ffffff':'#1b1c20')
    c.fillStyle=ink;c.fillRect(9,29,194,1.4)
    print(c,name,9,44,12,120,ink)
    print(c,(ru?'УКЛ  ':'CTB  ')+(1041+id*7),203-58,44,12,58,ink)
    for(let k=0;k<3;k++){
      c.fillStyle=ink;c.font='10px Helvetica, sans-serif'
      const [item,count]=lines[k].split(/  +(?=\d+$)/)
      c.fillText(item,9,60+k*13,150);c.textAlign='right';c.fillText(count,203,60+k*13);c.textAlign='left'
    }
    bars(c,12,97,130,22,id+3)
    c.fillStyle='#f9f9f6';c.fillRect(9,118,136,13)
    print(c,(ru?'00':'CTB')+(1041+id*7)+'  '+(3310274+id*1187),13,129,10,126)
    print(c,ru?'МЕСТО':'LOC',152,107,9,50,ink);print(c,ru?['СМ П.214','ФГБ П.306','СМ П.421','МЛМ П.112'][id]:['PMM1 O2','JLP1 A3','NOD1 D4','PMM1 F1','COL1 O1','LAB1 P6','NOD3 F5','NOD3 A4','PMM1 A2'][id],152,123,12,54,ink)
  })
}
export function cargoTag(i:number){
  const ru=cyrillic,id=i%(ru?2:5)
  return tile('cargo tag '+(ru?'ru ':'')+id,128,56,c=>{
    c.fillStyle='#f6f6f0';c.fillRect(0,0,128,56)
    bars(c,8,5,112,28,id+17)
    print(c,ru?['УКЛ','ИУС'][id]+'  '+(1022+id*13):['CTBE','CTBH','M-01','CTBD','KIT'][id]+'  '+(1022+id*13),8,48,15,112)
  })
}
/** 0: handle tape, 1 and 2: yellow and white handling notices. */
export function cargoNotice(i:number){
  const ru=cyrillic
  if(!i)return tile('cargo handle'+(ru?' ru':''),150,20,c=>{
    c.fillStyle='#f4f3ec';c.fillRect(0,0,150,20)
    print(c,ru?'ТЯНУТЬ  ЗДЕСЬ':'ZERO  G  ONLY',14,15.5,15,122,'#17181c')
  })
  const say=(en:string,text:string)=>ru?text:en
  return tile('cargo notice '+(ru?'ru ':'')+i,144,90,c=>{
    c.fillStyle=i===1?'#f0c832':'#f3f2ea';c.fillRect(0,0,144,90)
    c.textAlign='center'
    if(i===1){
      print(c,say('RETURN  TO  EARTH','ВОЗВРАТ  НА  ЗЕМЛЮ'),72,20,15,134,'#17181b')
      c.fillStyle='#17181b';c.fillRect(8,27,128,1.5)
      print(c,say('DO NOT USE AS TRASH','НЕ УДАЛЯТЬ С ОТХОДАМИ'),72,43,11,130,'#17181b')
      print(c,say('CONTACT  HOUSTON  ISO','ПЕРЕД  ПЕРЕНОСОМ'),72,57,10,130,'#17181b')
      print(c,say('BEFORE  RELOCATION','СВЯЗАТЬСЯ  С  ЦУП'),72,69,10,130,'#17181b')
      print(c,say('SpX  /  DOWN','СОЮЗ  /  СПУСК'),72,84,11,130,'#17181b')
    }else{
      c.fillStyle='#ac3226';c.fillRect(0,0,144,24)
      print(c,say('FRAGILE','ХРУПКОЕ'),72,19,19,134,'#ffffff')
      print(c,say('HANDLE WITH CARE','ОСТОРОЖНО'),72,43,13,134,'#a32b20')
      print(c,say('DO  NOT  STACK','НЕ СТАВИТЬ СВЕРХУ'),72,59,12,134)
      print(c,say('FOAM  LINED   4.2 KG','МАССА   4,2  КГ'),72,78,11,134)
    }
  })
}
/** White barcode panel on the blue and grey hardware bags. */
export function cargoStencil(i:number){
  const ru=cyrillic,id=i%(ru?2:3)
  return tile('cargo stencil '+(ru?'ru ':'')+id,200,128,c=>{
    c.fillStyle='#f5f5ef';c.fillRect(0,0,200,128)
    print(c,ru?['НАУЧНАЯ  АППАРАТУРА','УКЛАДКА  ВКД'][id]:['ISS  HARDWARE','EVA  SUPPORT','PAYLOAD  KIT'][id],10,23,19,180)
    c.fillStyle='#17191d';c.fillRect(10,30,180,2)
    bars(c,14,40,172,42,id+41)
    print(c,(ru?'ИУС  ':'JM')+['0211063','0214187','0208530'][id],14,105,20,172)
    print(c,ru?'ЧЕРТ.  11Ф732.'+(4215+id*66)+'-0'+(id+1):'P/N  SEG3310'+(4215+id*66)+'-30'+(id+1),14,120,11,172)
  })
}
export function patch(i:number){
  return tile('patch'+i,128,128,c=>{
    c.fillStyle='#1d2433';c.fillRect(0,0,128,128)
    const hue=rand.pick(['#d49434','#548abb','#b44638','#ecead1','#82a68a'])
    c.lineWidth=6;c.strokeStyle=hue;c.beginPath();c.arc(64,64,56,0,6.29);c.stroke()
    c.fillStyle='#a9cfe7'
    for(let j=0;j<26;j++)c.fillRect(rand.range(20,107),rand.range(26,87),1.5,1.5)
    c.strokeStyle='#e3e6e8';c.lineWidth=2;c.beginPath();c.ellipse(64,67,49,16,i*.23,0,6.29);c.stroke()
    c.fillStyle=hue;c.beginPath();c.moveTo(31,83);c.lineTo(95,40);c.lineTo(80,65);c.fill()
    print(c,''+(56+i),38,89,54,66,'#f6f6e9')
    print(c,'EXPEDITION',30,32,11,76,'#ffffff')
  })
}
export async function saveAtlas(primitives:Primitive[],out='public/interior/'){
  pack(primitives)
  await sharp(atlas.toBuffer('image/png')).webp({quality:94,smartSubsample:true,effort:5}).toFile(out+'equipment.webp')
  await sharp(out+'equipment.webp').resize(2048).webp({quality:93}).toFile(out+'equipment-small.webp')
}

export function listCard(id:number){
  return tile('listcard'+id,188,260,c=>{
    const r=new Random(1239+id)
    const title=['СХЕМА  СИСТЕМЫ','ЭКИПАЖ • СМ','СВЯЗЬ / СЕАНС','ЭКСПЕРИМЕНТ','ОРБИТА • МКС','ПРИБОРЫ','STOWAGE','FLIGHT NOTES'][id]
    c.fillStyle=['#f7f2e3','#e9ece7','#e8dfce','#fbf9ee'][id%4]
    c.fillRect(0,0,188,260)
    print(c,title,13,21,13,163)
    c.strokeStyle='#5b6164';c.lineWidth=2;c.beginPath();c.moveTo(12,28);c.lineTo(176,28);c.stroke()
    const tint=r.pick(['#4c7666','#365775','#6e4b44'])
    c.strokeStyle='#747774';c.lineWidth=.7
    for(let i=0;i<16;i++){
      const y=37+i*13
      if(i%5===0){
        c.fillStyle=tint;c.fillRect(13,y,7,6)
        print(c,(18+i)+'.'+(11+id),24,y+6,8,26,tint)
      }
      const start=i%5===0?54:24
      for(let col=start;col<168;){
        const width=r.range(3,14)
        c.fillStyle=r.pick(['#4e5459','#656767','#676964'])
        c.fillRect(col,y+1,Math.min(172-col,width),r.range(2.3,4))
        col+=width+r.range(1.5,4)
      }
      if(i%5===4){c.beginPath();c.moveTo(12,y+9);c.lineTo(175,y+9);c.stroke()}
    }
    print(c,(id<6?'МКС':'ISS')+'     '+(22+id)+'  /  41',112,255,8,62)
    c.strokeStyle='#793b2c'
    for(let j=0;j<3;j++){
      c.beginPath();c.ellipse(r.range(39,154),43+Math.floor(r.range(0,14))*13,17,6,-.11,0,Math.PI*2);c.stroke()
    }
  })
}

export function mealCard(i:number){
  const names=['MANGO DRINK','COFFEE','RICE WITH VEGETABLES','TORTILLAS','CHICKEN FAJITAS','MIXED NUTS','APPLE SLICES','PEACHES']
  return tile('meal'+i,177,106,c=>{
    c.fillStyle=i%3===2?'#e7e0ca':'#e9e7da';c.fillRect(0,0,177,106)
    print(c,names[i%names.length],6,19,15,162)
    c.fillStyle='#313330';c.fillRect(6,23,165,1)
    print(c,i<2?'BEVERAGE     /     SINGLE SERVING':'SPACE FOOD SYSTEMS',6,35,9,164)
    print(c,['REHYDRATABLE','HOT','HEAT BEFORE SERVING','READY TO EAT'][i%4],6,47,9,154)
    print(c,'LOT  '+(7051+i*21)+'                  '+(21+i*8)+' G',7,61,9,162)
    barcode(c,7,66,110,32)
    c.fillStyle=i%2?'#ab492e':'#175575';c.fillRect(136,69,33,28)
    print(c,'F'+(i+1),139,89,17,26,'#f2ece3')
  })
}


export function kiboCurtain(){
  return tile('Kibo noren',600,114,c=>{
    c.fillStyle='#144573'
    c.fillRect(0,0,600,114)
    // Painted hiragana きぼう on three separate sections of indigo
    // cloth. Explicit paths keep the atlas independent of installed fonts.
    c.strokeStyle='#efefe9'
    c.lineWidth=10
    c.lineJoin='round'
    c.lineCap='butt'
    const stroke=(draw:()=>void)=>{c.beginPath();draw();c.stroke()}
    stroke(()=>{
      c.moveTo(68,30);c.quadraticCurveTo(104,31,132,23)
      c.moveTo(64,51);c.quadraticCurveTo(99,54,138,42)
      c.moveTo(92,10);c.bezierCurveTo(95,31,109,58,124,73)
      c.moveTo(126,72);c.bezierCurveTo(89,59,72,69,74,81)
      c.bezierCurveTo(74,96,107,96,126,90)
    })
    stroke(()=>{
      c.moveTo(272,17);c.bezierCurveTo(266,42,262,65,268,92)
      c.lineTo(278,70)
      c.moveTo(289,27);c.quadraticCurveTo(313,28,334,24)
      c.moveTo(285,50);c.quadraticCurveTo(315,51,341,44)
      c.moveTo(318,28);c.lineTo(322,82)
      c.bezierCurveTo(322,102,284,95,288,80)
      c.bezierCurveTo(293,66,324,73,342,88)
    })
    c.lineWidth=6
    stroke(()=>{c.moveTo(328,8);c.lineTo(336,21);c.moveTo(339,6);c.lineTo(347,19)})
    c.lineWidth=10
    stroke(()=>{
      c.moveTo(481,17);c.quadraticCurveTo(501,25,522,26)
      c.moveTo(465,52);c.bezierCurveTo(499,41,528,32,527,60)
      c.bezierCurveTo(526,82,506,93,482,96)
    })
    const yarn=new Random(74291)
    for(let i=0;i<60000;i++){
      c.fillStyle=yarn.chance(.53)?'#07000718':'#ffffff11'
      c.fillRect(yarn.range(0,600),yarn.range(0,114),yarn.chance(.1)?7:1,1)
    }
    c.strokeStyle='#6f8d9a80'
    c.lineWidth=.8
    for(let i=0;i<3;i++)c.strokeRect(2+200*i,3,196,108)
  })
}
