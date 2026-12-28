import {Build, outline, palette as p, TAU, type XYZ} from './mesh'
import {label,tile} from './atlas'
import {dots,fasteners,stowageCard,type Spot} from './fittings/closeout'
import {legend,stock,warning} from './fittings/markings'
import {labOpening} from './fittings/worf'
import {annulus} from './fittings/rings'
import {port} from './fittings/ports'
import {pad} from './fittings/restraints'
import {page} from './fittings/pages'
import {controls} from './fittings/controls'
import {handle,vent} from './equipment'
import {deckWindows,type Room} from '../../src/station/layout'

// A full-frame camera clamped to a mounting arm. In this local frame the
// optical axis is -Z, with the viewfinder and controls facing the cabin.
export function telephoto(b:Build,at:XYZ,rot:XYZ,length=.302){
  const black=0x17181a,dark=0x292929,rubber=0x111213
  b.at(at,()=>{
    b.box([.014,0,0],[.153,.126,.074],black,'rubber',.012)
    b.box([.078,-.006,-.021],[.037,.135,.094],dark,'rubber',.013)
    b.box([0,.054,0],[.056,.057,.067],black,'rubber',.008)
    b.box([0,.061,.041],[.042,.034,.023],dark,'rubber',.008)
    b.disc([0,.062,.054],.012,.006,0x092133,'visor')
    b.box([0,-.002,.039],[.082,.062,.008],dark,'rubber',.003)
    b.box([0,-.002,.044],[.074,.053,.004],0x11232d,'visor')
    b.box([0,-.051,.039],[.064,.014,.005],0x474c3c)
    b.decal([.041,-.051,.044],.032,.012,label('SSC-3','#dedacd','#252223',112,32))
    for(let i=0;i<5;i++)b.disc([-.049,.025-i*.014,.039],.004,.005,p.gray,'rubber',8)
    b.disc([.062,.005,.039],.014,.005,p.gray)
    b.disc([.062,.005,.043],.01,.005,p.black)
    b.disc([.062,.005,.046],.005,.005,p.rubber)
    b.rod([-.039,.058,0],[-.039,.076,0],.02,black,'metal',24)
    b.rod([.066,.056,-.037],[.066,.066,-.037],.009,p.gray)
    b.box([.07,.06,-.027],[.031,.006,.002],0xb63229)
    b.disc([0,0,-.043],.042,.019,p.alum)
    const r=length>.32?.069:.055
    b.disc([0,0,-.048-length*.5],r*.704,length,dark,'rubber',32)
    for(const [t,f,d] of [[.06,.73,.075],[.23,.81,.224],[.42,.86,.12],[.56,.88,.12],[.77,.984,.31],[.952,1,.182]]){
      b.disc([0,0,-.049-t*length],r*f,length*d,black,'rubber',36)
      for(const s of [-1,1])
        b.disc([0,0,-.049-(t+s*d*.45)*length],r*(f+.027),.004,t===.77&&s<0?0xa48745:dark,'metal',36)
    }
    b.disc([0,0,-.05-length*1.04],r*.916,.006,0x263e4c,'visor',36)
    b.hoop([0,0,-.056-length*1.04],r*.966,.004,rubber,'rubber',36)
    b.box([0,-.053,-.117],[.041,.047,.043],black,'metal')
    b.rod([0,-.061,-.117],[.056,-.119,-.146],.013,p.gray)
    b.disc([.057,-.121,-.134],.017,.046,p.bolt)
    b.cable([[.092,.036,.008],[.137,.006,-.022],[.118,-.115,.034],[.018,-.143,.048],[-.082,-.119,.037],[-.091,-.05,.007],[-.063,.021,0]],.006,rubber,'soft',23)
    b.cable([[-.058,-.019,.003],[-.098,-.035,.035],[-.109,-.128,-.066],[-.077,-.102,-.716*length],[0,-r*.95,-.93*length]],.0026,p.black)
  },rot)
}

// The research rack around the pane: utility strip, sun warning, and
// perforated outlets that blow dry air over the glass to keep it clear.
function worfSide(b:Build,x:number,s:number,h:number){
  b.fitting('Window rack trim',[x,0,0],.372,h,()=>{
    const z=.1425
    fasteners(b,.366,h-.034,z,.12,.013,.0052)
    warning(b,[-.055,-.262,z+.0006],.15,'vent')
    vent(b,-.055,-.426,z+.01,.2,.14,9)
    for(let i=0;i<2;i++){
      const y=-.392-i*.066
      port(b,[.108,y,z],.0185,i?'blank':'signal',s)
      legend(b,[.108,y+.031,z+.0006],.046,.0105,'J'+(s>0?3+i:1+i),'foil')
    }
    stowageCard(b,[-.02+.04*s,.468,z],s>0?31:18,.02*s,.078)
    pad(b,[-.12,.468,z],.044,.04)
    if(s>0){
      // Reminder on yellow tape, a roll of film tape and a swivel hook.
      b.at([.112,.455,z],()=>{
        b.box([0,0,.0006],[.1,.062,.0012],0xe8c437,'soft')
        b.decal([0,0,.0015],.094,.056,tile('Shutter reminder',176,105,g=>{
          g.fillStyle='#fff';g.fillRect(0,0,176,105);g.fillStyle='#23262b';g.textAlign='center'
          g.font='30px "Bradley Hand","Marker Felt",Helvetica,sans-serif'
          g.fillText('Check',88,44,164);g.fillText('LAB shutter',88,82,164)
        }),0xe8c437)
      },[0,0,-.06])
      b.at([.128,-.262,z],()=>{
        annulus(b,[0,0,.026],.041,.029,.025,0x7e3b1f,'polymer',36)
        annulus(b,[0,0,.0255],.0292,.0268,.0245,0xcdb48a,'soft',30)
        b.box([-.022,.036,.0135],[.026,.0016,.022],0x8a451f,'polymer')
      })
    }else{
      stock(b,[.105,-.262,z+.0006],.08,20)
      b.at([.12,.455,z],()=>page(b,[0,0,0],'activation',{w:.095,hold:'none',curl:.004}))
    }
  })
  for(const t of [-1,1])b.fitting('Purge outlet',[s*.432,t*.429,0],.07,.07,()=>{
    // Turned foot with a perforated cap, open enough to read as a grille.
    b.disc([0,0,.144],.034,.05,0x23272b,'metal',36)
    annulus(b,[0,0,.18],.0375,.0305,.03,0x3a3f43,'metal',36)
    b.disc([0,0,.1745],.031,.004,0x8d9294,'metal',36)
    const holes:Spot[]=[[0,0]]
    for(const [n,q] of [[6,.0085],[12,.0168],[18,.0248]])for(let i=0;i<n;i++)holes.push([q*Math.cos(TAU*i/n),q*Math.sin(TAU*i/n)])
    b.detail(()=>dots(b,holes,.177,.0031,0x08090a))
  })
}

export function viewingPort(b:Build,room:Room,w:number,h:number,tint=0x8d9272){
  const us=room.id==='destiny'
  const {radius,depth}=deckWindows[room.id]!
  const ring=(r:number,z:number)=>outline(r,r,z,1,64)
  const mouth=us?.423:.317
  if(us)labOpening(b,w,h,depth,radius)
  else{
    const box=(size:number,z:number)=>outline(size,size,z,1,64)
    const q=.081
    b.strip(outline(w*.5,h*.5,0,0,64),box(mouth+.05,0),tint)
    b.strip(box(mouth+.05,0),box(mouth+.049,q-.021),p.bolt,'metal')
    b.strip(box(mouth+.049,q-.021),box(mouth+.036,q),p.white)
    b.strip(box(mouth+.036,q),box(mouth+.012,q),p.gray,'metal')
    b.strip(box(mouth+.012,q),box(mouth,q-.012),p.black,'rubber')
    b.strip(box(mouth,q-.012),box(mouth,-.133),0x3a3d3b,'rubber')
    b.strip(box(mouth,-.133),ring(radius+.099,-depth+.073),0x767658,'metal')
    b.strip(ring(radius+.099,-depth+.073),ring(radius+.067,-depth+.036),0x682e28,'paint')
    b.strip(ring(radius+.067,-depth+.036),ring(radius+.035,-depth+.033),p.alum,'metal')
    b.strip(ring(radius+.035,-depth+.033),ring(radius+.013,-depth+.028),0x36383a,'rubber')
    b.strip(ring(radius+.013,-depth+.028),ring(radius,-depth),p.gray,'metal')
    b.disc([0,0,-depth],radius,.003,0xbfd1de,'window',64)
    for(let j=0;j<32;j++){
      const a=TAU*j/32
      b.disc([(radius+.05)*Math.cos(a),(radius+.05)*Math.sin(a),-depth+.037],.0055,.006,p.bolt,'metal',6)
    }
  }
  for(const s of [-1,1]){
    handle(b,s*(mouth+.09),.012,.078,.477,us?p.blue:p.green,true)
    if(us){
      const strip=s*(w*.25+mouth*.5+.041)
      b.box([strip,0,.069],[.372,h-.03,.146],0xd2d3cb,'paint',.014)
      controls(b,[strip,.108,.144],.344,h*.536,s===1?1:3)
      worfSide(b,strip,s,h)
    }else{
      vent(b,s*.639,.108,.043,.239,.351)
      handle(b,s*.629,-.256,.026,.26,p.gray)
    }
  }
  // Destiny's window box stands taller, so its name sits behind the frame.
  const name=us?[h*.5-.036,.081,.158]:[h*.44,.055,.106]
  b.box([0,name[0],name[1]],[.462,us?.064:.079,name[2]],p.cream,'paint',.009)
  b.decal([0,name[0],name[1]+name[2]*.5+.002],.449,us?.055:.061,label(us?'WORF   /   LAB1D3':'ИЛЛЮМИНАТОР','#273841','#edece5',320,48))
  if(us){
    b.cable([[.453,-.305,.152],[.5,-.31,.216],[.364,-.509,.243],[-.12,-.506,.21],[-.513,-.493,.178],[-.521,-.23,.123]],.022,0x2e3036,'soft',25)
    telephoto(b,[-.345,-.247,.214],[-.12,-.189,.335],.231)
    b.rod([-.245,-.34,.063],[-.49,-.358,.173],.017,p.gray)
  }
}
