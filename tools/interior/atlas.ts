import type {Primitive} from '@gltf-transform/core'
import {createCanvas, type Canvas, type SKRSContext2D} from '@napi-rs/canvas'
import {Random,type Rect} from './mesh'
import sharp from 'sharp'
// The sheet is as tall as its labels need, up to what every desktop GPU
// takes. Phones load it at half size.
const width=4096,tallest=8192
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
type Slot=[x:number,y:number,w:number,h:number]
// Every maximal empty rectangle left on the sheet. A tile goes as low as
// it can, so small tags fill the ends of rows and the gaps beside tall
// cards. Plain shelves wasted one row in eight and had filled the sheet.
function pack(primitives:Primitive[]){
  const placed:[Card,number,number][]=[]
  let free:Slot[]=[[0,0,width,tallest]],usedHeight=0
  const inside=(a:Slot,b:Slot)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3]
  for(const card of cards.toSorted((a,b)=>b.h-a.h||b.w-a.w)){
    const {id,w,h}=card,W=w+4,H=h+4
    let best:Slot|undefined
    for(const f of free)if(f[2]>=W&&f[3]>=H&&(!best||f[1]<best[1]||f[1]===best[1]&&f[0]<best[0]))best=f
    if(!best)throw Error('Atlas out of space at '+id)
    const [x,y]=best
    usedHeight=Math.max(usedHeight,y+H)
    const kept:Slot[]=[],cut:Slot[]=[]
    for(const f of free){
      const [u,v,a,d]=f
      if(x>=u+a||x+W<=u||y>=v+d||y+H<=v){kept.push(f);continue}
      if(x>u)cut.push([u,v,x-u,d])
      if(x+W<u+a)cut.push([x+W,v,u+a-x-W,d])
      if(y>v)cut.push([u,v,a,y-v])
      if(y+H<v+d)cut.push([u,y+H,a,v+d-y-H])
    }
    free=[...kept,...cut.filter((s,i)=>s[2]>20&&s[3]>20&&!kept.some(k=>inside(s,k))&&
      !cut.some((k,j)=>i!==j&&inside(s,k)&&(j<i||!inside(k,s))))]
    placed.push([card,x,y])
  }
  const height=Math.ceil(usedHeight/128)*128
  const atlas=createCanvas(width,height),g=atlas.getContext('2d')
  for(const [{index,w,h,source},x,y] of placed){
    g.drawImage(source,x,y,w+4,h+4)
    g.drawImage(source,x+2,y+2)
    mapping[index]=[(x+2.5)/width,(y+2.5)/height,(w-1)/width,(h-1)/height]
  }
  mapLabels(primitives)
  console.log('Atlas',tiles.size,'entries,',usedHeight,'rows')
  return atlas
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
  const atlas=pack(primitives)
  await sharp(atlas.toBuffer('image/png')).webp({quality:94,smartSubsample:true,effort:5}).toFile(out+'equipment.webp')
  await sharp(out+'equipment.webp').resize(width/2).webp({quality:93}).toFile(out+'equipment-small.webp')
}

// Working papers. Each is a real form with readable entries: the daily
// schedule sent up by radiogram, a stowage list, a filter log and a table of
// communication passes, or their English counterparts in the other modules.
interface Form {title:string;sub:string;cols:number[];head:string[];rows:string[][];note:string}
const forms:Record<'ru'|'en',Form[]>={
  ru:[
    {title:'РАДИОГРАММА № 4127У',sub:'ФОРМА 24  •  ЧТ  24.12',cols:[12,46,78],head:['ВРЕМЯ','ЭКИПАЖ','ОПЕРАЦИЯ'],rows:[
      ['06.00','ВСЕ','Подъём. Осмотр станции'],['06.40','ВСЕ','Завтрак'],['07.35','ВСЕ','Конференция с ЦУП (ДПК)'],
      ['08.00','БИ-1','ТО СОЖ. Проверка АСУ'],['09.15','КЭ','Эксперимент «УРАГАН»'],['10.30','БИ-2','Физкультура (БД-2)'],
      ['12.00','ВСЕ','Обед'],['13.00','БИ-1','Замена фильтров ПФ1–4'],['14.30','КЭ','Укладка отходов в ТГК'],
      ['15.45','БИ-2','Замер уровня шума'],['17.00','КЭ','Физкультура (ВБ-3М)'],['18.30','ВСЕ','Конференция с ЦУП (ДПК)'],
      ['19.00','ВСЕ','Ужин'],['21.30','ВСЕ','Сон']],note:'БИ-1: взять пылесос, панель 322'},
    {title:'ПЕРЕЧЕНЬ УКЛАДКИ',sub:'ПАНЕЛЬ 324  •  СУМКА 11',cols:[12,28,158,190],head:['№','НАИМЕНОВАНИЕ','КОЛ.','ШТРИХКОД'],rows:[
      ['1','Полотенца влажные','24','00417'],['2','Салфетки сухие','40','00418'],['3','Перчатки х/б, пара','12','00533'],
      ['4','Фильтр ПФ','4','01207'],['5','Лента липкая серая','2','00961'],['6','Контейнер КТО','3','02210'],
      ['7','Мешок резинотканевый','6','02215'],['8','Лампа СД1-7','2','01844'],['9','Аккумулятор 28 В','1','03105'],
      ['10','Ремень фиксирующий','8','00702'],['11','Кабель USB, 3 м','2','04416'],['12','Рацион, контейнер 7','1','05007'],
      ['13','Аптечка бортовая','1','00039'],['14','Ветошь','10','00420']],note:'Взято: лента, 1 шт.'},
    {title:'ЗАМЕНА ФИЛЬТРОВ',sub:'ЖУРНАЛ УЧЁТА  •  СОЖ',cols:[12,54,104,172],head:['ДАТА','ФИЛЬТР','МЕСТО','ПОДПИСЬ'],rows:[
      ['02.10','ПФ1','Панель 116','~'],['02.10','ПФ2','Панель 117','~'],['09.10','ПФ3','Панель 316','~'],
      ['09.10','ПФ4','Панель 317','~'],['23.10','В1','Каюта левая','~'],['23.10','В2','Каюта правая','~'],
      ['06.11','ПФ1','Панель 116','~'],['06.11','ПФ2','Панель 117','~'],['20.11','ЦВ1','Решётка','~'],
      ['04.12','ПФ3','Панель 316','~'],['04.12','ПФ4','Панель 317','~'],['18.12','СКВ-1','Сетка','~'],
      ['','','',''],['','','','']],note:'След. замена  08.01'},
    {title:'СЕАНСЫ СВЯЗИ',sub:'ВРЕМЯ МОСКОВСКОЕ  •  24.12',cols:[12,54,100,146],head:['ВИТОК','НАЧАЛО','КОНЕЦ','СРЕДСТВО'],rows:[
      ['1','07.32','07.51','Луч-5А'],['2','09.04','09.26','Луч-5А'],['3','10.41','10.49','НИП Щёлково'],
      ['4','12.15','12.38','Луч-5Б'],['5','13.50','14.02','Луч-5Б'],['6','15.22','15.31','НИП Уссурийск'],
      ['7','16.57','17.19','Луч-5В'],['8','18.28','18.52','Луч-5В'],['9','20.05','20.13','НИП Щёлково'],
      ['10','21.36','21.58','Луч-5А'],['','','',''],['','УКВ-1','143,625 МГц',''],['','УКВ-2','130,167 МГц',''],['','','','']],note:'ТВ-сеанс: виток 4'},
  ],
  en:[
    {title:'DAILY SUMMARY',sub:'THURSDAY  •  GMT 358',cols:[12,46,82],head:['GMT','CREW','ACTIVITY'],rows:[
      ['06:00','ALL','Wake, morning inspection'],['07:35','ALL','Daily planning conference'],['08:00','FE-3','Sample exchange'],
      ['09:10','FE-4','Resistive exercise'],['10:20','FE-1','Return grid cleaning'],['11:15','FE-3','Camera setup, Node 2'],
      ['12:00','ALL','Midday meal'],['13:00','FE-4','Water sampling'],['14:10','FE-1','Glovebox operations'],
      ['15:30','FE-3','Treadmill'],['16:40','FE-4','Stowage consolidation'],['18:15','ALL','Daily planning conference'],
      ['19:00','ALL','Evening meal'],['21:30','ALL','Sleep']],note:'FE-1: vacuum is in LAB1D4'},
    {title:'STOWAGE LIST',sub:'BAG 1037  •  LAB1O2',cols:[12,28,158,190],head:['#','ITEM','QTY','BARCODE'],rows:[
      ['1','Dry wipes, pack','6','00417'],['2','Disinfectant wipes','8','00418'],['3','Nitrile gloves, pair','20','00533'],
      ['4','Velcro strips','12','01207'],['5','Gray tape','2','00961'],['6','Zip bags, 6 in','25','02210'],
      ['7','AA batteries','16','02215'],['8','Tie wraps','30','01844'],['9','Bungee, short','4','03105'],
      ['10','Power cable, 6 ft','2','00702'],['11','Penlight','1','04416'],['12','Safety glasses','2','05007'],
      ['13','Marker, black','3','00039'],['14','Sample bags','10','00420']],note:'1 roll of tape out'},
    {title:'EQUIPMENT CHECKLIST',sub:'WEEKLY  •  OPS NOTE 14',cols:[12,34,186],head:['','STEP','DONE'],rows:[
      ['1','Panel power switch  OFF','~'],['2','Verify light is off','~'],['3','Disconnect J3, cap both ends','~'],
      ['4','Turn quarter turn fasteners','~'],['5','Vacuum inlet screen','~'],['6','Inspect seal for debris','~'],
      ['7','Close panel, engage fasteners','~'],['8','Reconnect J3','~'],['9','Panel power switch  ON','~'],
      ['10','Verify airflow at grille',''],['11','Report to Houston',''],['','',''],['','',''],['','','']],note:'Screen was clean'},
  ],
}
let native=true
/** Chooses the language of the papers in the room being built. */
export function paperwork(russian:boolean){native=russian}
export function listCard(id:number){
  const set=forms[native?'ru':'en'],n=Math.abs(id)%set.length,f=set[n]
  return tile('Form '+f.title,232,320,c=>{
    const r=new Random(1239+n*31+(native?0:7)),ink='#24262a',pen=n%2?'#1f3f8f':'#2a2f6b'
    c.fillStyle=['#f7f5ec','#f1f1ea','#f6f1e2','#f9f8f1'][n];c.fillRect(0,0,232,320)
    c.textBaseline='alphabetic'
    print(c,f.title,12,22,14,206,ink)
    print(c,f.sub,12,36,9,206,'#494c50')
    c.fillStyle=ink;c.fillRect(10,42,212,1.4);c.fillRect(10,57,212,.8)
    for(const [i,x] of f.cols.entries())print(c,f.head[i],x,53,7.5,(f.cols[i+1]??224)-x-3,'#494c50')
    c.fillStyle='#e6d769'
    c.fillRect(10,60+16*(3+n*2),212,14)
    for(const [j,row] of f.rows.entries()){
      const y=70+j*16
      c.fillStyle='#b9bbb8';c.fillRect(10,y+4.2,212,.6)
      for(const [i,x] of f.cols.entries()){
        const w=(f.cols[i+1]??224)-x-3,text=row[i]
        if(text==='~'){
          // Initials in ballpoint
          c.strokeStyle=pen;c.lineWidth=1.1;c.beginPath();c.moveTo(x+2,y+1)
          for(let k=1;k<=6;k++)c.quadraticCurveTo(x+k*5-2,y-r.range(-2,11),x+k*5,y-r.range(-1,5))
          c.stroke()
        }else if(text){
          c.fillStyle=ink;c.font=(i===0?'bold ':'')+'9.5px Helvetica, sans-serif';c.fillText(text,x,y,w)
        }
      }
    }
    c.strokeStyle=pen;c.lineWidth=1.3
    if(n!==2&&native||n===0){
      for(const j of [1,2,4])if(!(n===1&&j===4)){
        const y=66+j*16;c.beginPath();c.moveTo(3,y);c.lineTo(6,y+3);c.lineTo(11,y-6);c.stroke()
      }
    }
    c.save();c.translate(16,307);c.rotate(-.035)
    c.fillStyle=pen;c.font='italic 11px "Bradley Hand", "Snell Roundhand", Helvetica';c.fillText(f.note,0,0,200)
    c.restore()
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
