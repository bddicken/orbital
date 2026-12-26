import {Build,type Paint} from '../mesh'
import {cover,gauge,led,metal as m,studs} from './mechanical'
import {inscription} from './markings'
import {annulus} from './rings'
import {port,selector,toggle} from './ports'
import {assetTag,catchPlate,dot,head,sides,strap} from './service-wall'

const amber=0xd9a52a,sand=0xb8b4a2,blue=0x93a9b6,grey=0x9ea39f,orange=0xc9822f

// Perforated angle bars painted amber. The holes are real recesses, so
// the bars keep their pattern at a grazing view along the wall.
function perforated(b:Build,x0:number,y0:number,x1:number,y1:number,z:number){
  const upright=Math.abs(y1-y0)>Math.abs(x1-x0),l=upright?y1-y0:x1-x0
  const x=(x0+x1)*.5,y=(y0+y1)*.5
  b.box([x,y,z],upright?[.034,l,.006]:[l,.034,.006],amber)
  b.box(upright?[x+.015*Math.sign(x||1),y,z-.03]:[x,y-.015,z-.03],upright?[.004,l,.06]:[l,.004,.06],amber)
  b.detail(()=>{
    const n=Math.round(l/.034)
    for(let i=0;i<n;i++){
      const t=-l*.5+(i+.5)*l/n
      dot(b,upright?x:x+t,upright?y+t:y,z+.0032,.0062,0x3b3525,'rubber',10)
    }
  })
}
function fuses(b:Build,w:number,h:number,nx:number,ny:number,first:number,tint:Paint){
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i-(nx-1)*.5)*w/nx,y=((ny-1)*.5-j)*h/ny,r=Math.min(w/nx,h/ny)*.27
    b.disc([x,y,.002],r*1.25,.004,m.nickel,'metal',6)
    b.disc([x,y,.008],r,.011,(i+j*2)%7===0?0xb3452f:m.ceramic,'polymer',18)
    b.detail(()=>{
      b.box([x,y,.0137],[r*1.25,r*.24,.001],m.gun,'rubber')
      inscription(b,[x,y+h/ny*.385,.0008],w/nx*.7,Math.min(.0085,h/ny*.16),['П'+(first+i+j*nx)],tint)
    })
  }
}
function switches(b:Build,w:number,h:number,nx:number,ny:number,titles:string[],tint:Paint){
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i-(nx-1)*.5)*w/nx,y=((ny-1)*.5-j)*h/ny-.004,n=i+j*nx
    toggle(b,[x,y,0],.0062,(n*5)%7!==2,false)
    if(n%3===0)led(b,x+w/nx*.3,y,.0003,n%2===0,0x7fbf5e,.0033)
    b.detail(()=>inscription(b,[x,y+h/ny*.36,.0008],w/nx*.88,Math.min(.009,h/ny*.17),[titles[n%titles.length]],tint))
  }
}
function face(b:Build,x:number,y:number,w:number,h:number,z:number,tint:Paint,title:string,draw:()=>void){
  b.at([x,y,z],()=>{
    b.box([0,0,-.05],[w-.014,h-.014,.09],0x6a6e69,'metal')
    cover(b,[0,0,0],w-.006,h-.006,.007,tint,'paint',.006)
    studs(b,[0,0,0],w-.026,h-.024,false,.0047)
    inscription(b,[0,h*.5-.019,.0008],Math.min(w*.72,title.length*.0088),.0115,['*'+title],tint)
    draw()
  })
}

// Hinged grey instrument box: two flush catches, a pull and paper tags.
function instrument(b:Build,x:number,y:number,w:number,h:number,z:number,serial:number,title:string){
  b.at([x,y,z],()=>{
    b.box([0,0,-.065],[w-.012,h-.012,.12],0x7a7f7b,'metal')
    cover(b,[0,0,0],w-.01,h-.01,.012,serial%2?grey:0xaeb1a8,'paint',.007)
    b.box([0,h*.5-.052,.0012],[w*.62,.026,.0024],m.aluminum,'metal')
    inscription(b,[0,h*.5-.052,.0028],w*.56,.02,['*'+title,'17КС.'+(4100+serial*37)],0xbabcb8)
    for(const s of sides)catchPlate(b,s*(w*.5-.045),-h*.5+.036,0,Math.PI/2)
    for(const s of sides)b.box([s*(w*.5-.008),h*.22,.004],[.016,.05,.012],m.nickel,'metal',.002)
    b.at([0,-.012,0],()=>{
      cover(b,[0,0,.003],w*.34,.042,.003,m.iron,'metal',.004)
      b.box([0,.004,.0035],[w*.3,.026,.001],m.black,'rubber')
      b.rod([-w*.13,.008,.0085],[w*.13,.008,.0085],.004,m.nickel,'metal',12)
      for(const s of sides)b.rod([s*w*.13,.008,.0085],[s*w*.13,.008,.001],.004,m.nickel,'metal',8)
    })
    b.detail(()=>{
      const n=Math.floor(w/.06)
      for(let i=0;i<n;i++)b.box([(i-(n-1)*.5)*.03,h*.5-.022,.0003],[.018,.005,.001],m.black,'rubber')
      for(const s of sides)for(const t of sides)head(b,s*(w*.5-.016),t*(h*.5-.014),0,.0038)
    })
    assetTag(b,(serial%2?-.21:.2)*w,-h*.27,0,.052,serial)
  })
}

// Electronics bay just ahead of the step: control faces and gauges in
// the upper frame, latched boxes under orange straps in the lower one.
export function electronics(b:Build,w:number,h:number){
  const z=.196,W=w-.09,x0=-W*.5
  b.fitting('Electronics bay',[0,0,0],w,h,()=>{
    face(b,x0+.17,.735,.34,.255,z,sand,'РАСПРЕДЕЛЕНИЕ ПИТАНИЯ  БРП-1',()=>b.at([0,-.017,0],()=>fuses(b,.32,.2,6,3,1,sand)))
    face(b,x0+.69,.735,.7-.0,.255,z,blue,'КОНТРОЛЬ СИСТЕМ  ПКС-2',()=>{
      for(const [i,x] of [-.265,-.135].entries()){
        b.at([x,.006,0],()=>gauge(b,[0,0,0],.046,.38+i*.21,i?30:60))
        inscription(b,[x,-.064,.0008],.08,.0095,[i?'ТОК  А':'НАПРЯЖ  В'],blue)
      }
      b.at([.155,.012,0],()=>switches(b,.36,.15,7,2,['ОСН','РЕЗ','СЕТЬ 1','СЕТЬ 2','НАГР','ВЕНТ','СБРОС','ТЕСТ','ЗУ'],blue))
      for(let i=0;i<9;i++)led(b,-.02+i*.04,-.1,.0003,i%4!==2,i===5?0xe2ae39:0x7fbf5e,.0036)
      inscription(b,[-.2,-.1,.0008],.17,.0095,['ИСПРАВНОСТЬ КАНАЛОВ'],blue)
    })
    face(b,x0+.225,.505,.45,.195,z,sand,'РАЗЪЁМЫ',()=>{
      for(let i=0;i<8;i++){
        const x=-.182+(i%4)*.089,y=.026-Math.floor(i/4)*.073
        port(b,[x,y,.0002],.0155,(['plug','signal','blank','power','signal','blank','plug','signal'] as const)[i],i%2?1:-1)
        b.detail(()=>inscription(b,[x+.036,y+.018,.0008],.026,.0095,['Х'+(i+11)],sand))
      }
      inscription(b,[.185,-.01,.0008],.05,.06,['27 В','БОРТ'],sand)
    })
    face(b,x0+.6,.505,.3,.195,z,blue,'РЕЖИМ',()=>{
      for(const [i,t] of ['КАНАЛ','ЯРКОСТЬ','СКОРОСТЬ'].entries()){
        const x=-.09+i*.09
        annulus(b,[x,.007,.0025],.034,.027,.0025,m.nickel,'metal',28)
        selector(b,[x,.007,0],.022,[-.7,.4,1.1][i],m.gun)
        inscription(b,[x,-.041,.0008],.074,.0095,[t],blue)
        b.detail(()=>{for(let k=0;k<7;k++){
          const a=(-.15+.215*k)*Math.PI
          b.box([x+.0308*Math.cos(a),.007+.0308*Math.sin(a),.0028],[.002,.002,.0006],m.black)
        }})
      }
      for(let i=0;i<5;i++){
        cover(b,[-.1+i*.05,-.069,.006],.038,.02,.006,i===4?0xb84330:m.bone,'polymer',.002)
        b.detail(()=>inscription(b,[-.1+i*.05,-.069,.0066],.032,.011,[['1','2','3','4','СТОП'][i]],i===4?0xe2a79d:m.bone))
      }
    })
    // Commemorative plate, etched blue aluminium.
    face(b,x0+.9,.505,.28,.195,z,sand,'17КС  №  12801',()=>{
      cover(b,[0,-.012,.004],.22,.112,.004,0x315f86,'anodized',.006)
      inscription(b,[0,-.012,.0046],.19,.088,['*ЗВЕЗДА','СЛУЖЕБНЫЙ МОДУЛЬ','12 ИЮЛЯ 2000'],0x9fc0d8)
    })
    face(b,x0+.26,.29,.52,.225,z,sand,'АВТОМАТЫ ЗАЩИТЫ',()=>b.at([0,-.012,0],()=>switches(b,.5,.165,9,3,['A1','A2','A3','B1','B2','B3','C1','C2','D1','D2'],sand)))
    face(b,x0+.78,.29,.52,.225,z,blue,'ТЕРМОКОНТРОЛЬ  СОТР',()=>{
      for(let i=0;i<3;i++){
        const x=-.18+i*.105
        gauge(b,[x,.012,0],.041,.3+i*.17,[40,100,60][i])
        inscription(b,[x,-.05,.0008],.074,.0095,[['КОНТУР 1','КОНТУР 2','РАСХОД'][i]],blue)
      }
      b.at([.165,.002,0],()=>switches(b,.15,.14,3,2,['НАСОС 1','НАСОС 2','РРЖ','АВТ','РУЧН','СБРОС'],blue))
      for(let i=0;i<4;i++)b.box([-.18+i*.05,-.086,.004],[.036,.013,.008],i===2?orange:m.bone,'polymer',.0015)
    })
    const names=['БЛОК БУ-7','ПРИБОР ПЗ-11','АККУМ. БЛОК','КОММУТАТОР','УСИЛИТЕЛЬ','ПРЕОБР. 27/120']
    const lower:[number,number,number,number][]=[[.21,-.005,.42,.3],[.73,-.005,.62,.3],[.29,-.32,.58,.29],[.81,-.32,.46,.29],[.22,-.635,.44,.31],[.74,-.635,.6,.31]]
    for(const [i,[x,y,ww,hh]] of lower.entries())instrument(b,x0+x,y,ww,hh,z+.004,i+1,names[i])
    for(const x of [-.33,.12,.39])strap(b,[[x,-.815,.17],[x,-.79,.204],[x,-.5,.206],[x,-.2,.206],[x,.135,.204],[x,.158,.17]],.031,orange,true,[.31,.52,.72][[-.33,.12,.39].indexOf(x)])
    for(const s of sides)perforated(b,s*(W*.5+.012),-h*.49,s*(W*.5+.012),h*.49,z+.012)
    for(const y of [.168,-.83])perforated(b,-W*.5,y,W*.5,y,z+.012)
    // Jumpers between the numbered sockets, each with a slack loop.
    for(const [a,c,d] of [[-.182,.085,.06],[.0,-.082,.05]]){
      const x=x0+.225
      b.cable([[x+a,.531-(a?0:.0),.232],[x+a+.01,.49,.27],[x+(a+c)*.5,.41+d*.2,.28],[x+c-.01,.42,.268],[x+c,.458,.232]],.0062,a?0x1f2122:0xdad6c8,'rubber',28,8)
    }
  })
  for(const s of sides){
    // Amber grab bars stand off the frame on turned posts.
    const x=s*(w*.46+.01)
    b.rod([x,-h*.5,.246],[x,h*.5,.246],.0135,0xe3b32e,'metal',14)
    for(let i=-2;i<=2;i++)b.rod([x,.4*i,.19],[x,.4*i,.246],.012,m.tungsten,'metal',12)
  }
}
