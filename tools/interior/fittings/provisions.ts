import {Build,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m,screw} from './mechanical'
import {pad,webbing} from './restraints'
import {rim} from './shell'

const sides=[-1,1],paint=0x99adb6,lip=0x889ca6

// The ribs are a continuous pressed lid. A separately printed sheet
// bridges the grooves, with white hook-and-loop strips on the high lands.
export function provisions(b:Build){
  b.fitting('Food container',[.117,.485,.091],.649,.573,()=>{
    cover(b,[0,0,.085],.631,.562,.099,lip,'paint',.014)
    rim(b,[0,0,.11],.642,.571,.014,.024,.027,lip,'paint',4)
    cover(b,[0,0,.108],.61,.545,.018,paint,'paint',.011)
    // Widen the bevels at the ends of each pressed channel.
    for(let i=-3;i<=3;i++){
      const x=i*.085
      const profile=(w:number,h:number,c:number,z:number):XYZ[]=>[
        [x-w+c,-h,z],[x+w-c,-h,z],[x+w,-h+c,z],[x+w,h-c,z],
        [x+w-c,h,z],[x-w+c,h,z],[x-w,h-c,z],[x-w,-h+c,z]]
      const a=profile(.029,.247,.006,.108),k=profile(.023,.24,.006,.115),f=profile(.019,.236,.006,.117)
      b.strip(a,k,paint);b.strip(k,f,paint)
      b.quad(f[0],f[1],f[2],f[7],paint)
      b.quad(f[7],f[2],f[3],f[6],paint)
      b.quad(f[6],f[3],f[4],f[5],paint)
    }
    for(const s of sides){
      for(const t of sides){
        pad(b,[.255*s,.172*t,.117],.033,.098,m.tape)
        screw(b,.304*s,t*.257,.11,.0042)
        b.box([.314*s,.17*t,.005],[.038,.082,.062],m.nickel,'metal')
      }
      b.box([s*.317,.002,.073],[.012,.566,.038],m.aluminum,'metal',.005)
      b.box([s*.316,.026,.118],[.017,.063,.025],m.tungsten,'metal',.003)
    }
    cover(b,[0,.174,.119],.134,.046,.002,m.ceramic)
    b.decal([0,.174,.1196],.132,.045,tile('B677',184,68,g=>{
      g.fillStyle='#f1f0ea';g.fillRect(0,0,184,68)
      g.fillStyle='#1a1b20';g.font='bold 54px Georgia';g.fillText('В677',15,53)
    }))
    b.at([.002,-.004,.118],()=>{
      b.box([0,0,.00063],[.479,.226,.002],0xe5e5e0,'soft')
      b.decal([0,0,.00217],.477,.225,packingList())
      pad(b,[-.182,-.015,.0024],.071,.069,m.tape)
    },[0,0,.018])
    // A grey tape handle, folded back on itself through its keeper.
    b.box([.245,.006,.129],[.064,.036,.014],m.seal,'rubber',.003)
    pad(b,[.245,.008,.135],.055,.03)
    webbing(b,[.297,.019,.14],.119,.033,.214,0x788186,.043)
    b.box([.35,.03,.081],[.018,.046,.118],m.silver,'metal',.005)
  })
}

function packingList(){
  return tile('Galley provisions list',650,306,g=>{
    const contents=['Сырок в томатном соусе','Рыба с овощным гарниром','Судак заливной',
      'Телятина в желе','Говядина тушёная','Картофельное пюре','Чернослив с орехами',
      'Творог с клюквой','Молоко цельное сухое','Конфеты шоколадные','Шоколад','Печенье']
    g.fillStyle='#f4f3ec';g.fillRect(0,0,650,306)
    g.fillStyle='#262832';g.font='bold 15px Helvetica'
    g.fillText('Дополнительный набор продуктов питания',14,23)
    g.fillText('Контейнер № В 677',14,40)
    g.font='13px Georgia'
    g.fillText('Наименование',155,62);g.fillText('Кол.',418,62);g.fillText('Партия',523,62)
    g.fillStyle='#555762'
    for(const x of [10,48,403,474,638])g.fillRect(x,45,1.1,248)
    for(let j=0;j<=13;j++)g.fillRect(10,j?48+19*j:45,629,1)
    for(const [i,name] of contents.entries()){
      g.font='14px Georgia';const y=82+i*19
      g.fillText(String(i+1)+'.',17,y);g.fillText(name,57,y)
      g.fillText((i%4===1?4:2)+' шт.',416,y);g.fillText('В 677  /  '+(22+i%3),515,y)
    }
  })
}
