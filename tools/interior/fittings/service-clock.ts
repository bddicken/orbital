import {Build,type XYZ,type Rect} from '../mesh'
import {inscription,legend,stock} from './markings'
import {cover,grab,metal as m,screw,studs} from './mechanical'
import {toggle,selector} from './ports'
import {pad} from './restraints'

const sides=[-1,1],plate=0xb0c1c9,panel=0x929695,base=0xccbd9e

// A separate hexagonal diode bar for each of the seven segments. Its
// constant UV address feeds the cabin optic shader in the existing lamp
// draw. No font texture or browser clock is used on this instrument.
function character(b:Build,x:number,y:number,index:number){
  // The glare from one digit is averaged across the changing strokes.
  b.signal([x,y,.0112],.00334,0xfa3921)
  for(let k=0;k<7;k++){
    const dx=[0,1,1,0,-1,-1,0][k]*.00341
    const dy=[2,1,-1,-2,-1,1,0][k]*.00361
    const vertical=k!==0&&k!==3&&k!==6
    const point=(a:number,c:number):XYZ=>{
      const u=vertical?c:a,v=vertical?a:c
      return [x+dx+u+.088*(dy+v),y+dy+v,.0098]
    }
    const uv:Rect=[.8+(index+.5)/90,(k+.5)/7,0,0]
    for(const side of sides){
      const points=[point(-.00321,0),point(-.00251,side*.00072),
        point(.00251,side*.00072),point(.00321,0)]
      if(vertical!==(side>0))points.reverse()
      b.quad(points[0],points[1],points[2],points[3],0xfa3921,'lamp',uv)
    }
  }
}

function face(b:Build,x:number,y:number,date:boolean){
  const w=date?.068:.092
  cover(b,[x,y,.008],w+.003,.033,.008,m.gun,'metal',.003)
  cover(b,[x,y,.009],w,.03,.003,0x1e1112,'rubber',.002)
  if(date){
    for(let i=0;i<3;i++)character(b,x+[-.022,-.009,.021][i],y,6+i)
    inscription(b,[x-.015,y-.028,.001],.03,.019,['ЧИСЛО','DATE'],m.shell)
    inscription(b,[x+.021,y-.028,.001],.03,.019,['ДЕНЬ','DAY'],m.shell)
  }else{
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*.0141
      character(b,u,y,i)
      if(i===1||i===3)b.box([u+.007,y-.01,.0098],[.002,.002,.0012],0xe64a28,'lamp')
    }
    for(let i=-1;i<=1;i++){
      inscription(b,[x+i*.0286,y+.029,.0008],.0277,.019,[['ЧАС','МИН','СЕК'][i+1],
        ['HOUR','MINUTE','SECOND'][i+1]],m.shell)
    }
  }
  b.box([x,y,.01074],[w+.0006,.031,.00076],0x512327,'instrumentGlass')
}

function clock(b:Build){
  cover(b,[0,0,0],.205,.189,.014,panel,'metal',.004)
  studs(b,[0,0,0],.17,.172,false,.0056)
  face(b,-.041,.036,false)
  face(b,-.053,-.031,true)
  for(const s of sides){
    const x=.05+s*.021
    toggle(b,[x,.047,0],.0051,s===1,false)
    b.disc([x,.018,.006],.007,.013,m.seal,'rubber',12)
    inscription(b,[x,.066,.00069],.037,.016,s<0?['РАБОТА','RUN']:['УСТ','SET'],m.shell)
    grab(b,[x,-.016,0],.031,.024,.0026,m.silver,true)
  }
  b.disc([.011,-.025,.006],.0068,.012,m.seal,'rubber',10)
  toggle(b,[.051,-.021,0],.006,true,false)
  inscription(b,[.051,.031,.00069],.06,.009,['КОРРЕКЦИЯ'],m.shell)
  inscription(b,[-.004,-.046,.0008],.032,.018,['СТАРТ','ПУСК'],m.shell)
  inscription(b,[0,-.081,.0008],.065,.021,['*ТМ ЭЛЕКТРОЧАСЫ','DIGITAL CLOCK'],m.shell)
  pad(b,[.018,.087,.0001],.029,.012,m.tape)
}

function fusePanel(b:Build){
  cover(b,[0,0,0],.195,.251,.017,plate,'paint',.006)
  studs(b,[0,0,0],.172,.226,false,.0051)
  inscription(b,[0,.109,.00072],.136,.019,['*СВЕТ ОТСЕКА','COMPARTMENT LIGHTS'],plate)
  for(let i=0;i<5;i++)for(let row=0;row<2;row++){
    const x=(i-2)*.033,y=.073-row*.057
    // Lever and raised blue protective cheeks.
    toggle(b,[x,y,.001],.0051,(i+row)!==2,false)
    b.disc([x,y-.016,.004],.0068,.007,0x967345,'metal',14)
    screw(b,x,y-.016,.007,.0031)
    b.detail(()=>inscription(b,[x,y+.018,.00073],.023,.008,['П-'+(1+i+5*row)],plate))
    for(const t of (i===4?sides:[-1])){
      const u=x+t*.0165
      b.box([u,y,.011],[.0026,.026,.023],plate,'paint',.001)
      b.rod([u,y-.013,.019],[u,y+.013,.019],.0024,m.aluminum,'metal',9)
    }
  }
  cover(b,[0,-.067,.0009],.168,.082,.002,m.tungsten,'metal')
  cover(b,[0,-.067,.004],.165,.078,.004,plate,'paint')
  inscription(b,[0,-.067,.0047],.132,.025,['*ПРЕДОХРАНИТЕЛИ','FUSES'],plate)
  b.disc([0,-.039,.01],.009,.014,m.aluminum,'machined',18)
  for(const s of sides)b.rod([s*.051-.015,-.105,.007],[s*.051+.015,-.105,.007],.004,m.nickel,'metal',12)
  pad(b,[-.059,-.093,.004],.036,.018,m.tape)
}

export function timePanel(b:Build,p:XYZ){
  b.fitting('Digital clock',p,.24,.724,()=>{
    cover(b,[0,0,0],.246,.721,.017,base,'paint',.011)
    cover(b,[0,.287,.004],.117,.061,.006,m.aluminum,'metal',.003)
    stock(b,[0,.275,.0048],.051,4)
    inscription(b,[0,.304,.0048],.094,.018,['СМ     434'],m.aluminum)
    b.at([0,.148,.009],()=>clock(b))
    b.at([0,-.082,.013],()=>fusePanel(b))
    b.at([.034,-.287,.012],()=>{
      cover(b,[0,0,0],.119,.106,.013,plate,'paint')
      studs(b,[0,0,0],.102,.091)
      for(const s of sides)for(const t of sides)toggle(b,[s*.02,t*.018,0],.006,s===t,false)
      inscription(b,[0,.04,.00078],.082,.01,['АВТ   РУЧН'],plate)
    })
    for(const s of sides){
      cover(b,[-.092,.299*s,.006],.036,.059,.019,m.tungsten,'metal',.006)
      cover(b,[-.092,.299*s,.013],.019,.052,.009,m.aluminum,'metal',.003)
      screw(b,-.092,.299*s,.013,.004)
      screw(b,.106,.298*s,0,.005)
    }
  })
}

export function localControl(b:Build,p:XYZ,w:number,h:number){
  b.fitting('Local controls',p,w,h,()=>{
    cover(b,[0,0,.001],w,h,.017,0x95acb4,'paint',.008)
    const width=w*.451
    cover(b,[-.233*w,-.005,.008],width,h*.687,.012,plate,'paint')
    cover(b,[-.233*w,-.005,.009],width*.97,h*.643,.003,m.tungsten,'metal')
    cover(b,[-.233*w,-.005,.01],width*.96,h*.634,.002,plate,'paint')
    for(const sign of sides)b.rod([-.233*w+sign*.063-.019,.345*h,.012],[-.233*w+sign*.063+.019,.345*h,.012],.006,m.silver,'metal')
    b.disc([-.233*w,.19*h,.017],.01,.014,m.silver,'machined')
    inscription(b,[-.233*w,-.009,.01065],.146,.028,['*УПРАВЛЕНИЕ','CONTROL'],plate)
    for(let i=0;i<4;i++){
      const x=w*.25+(i-1.5)*.046
      cover(b,[x,-.028,.006],.041,.034,.006,m.iron,'metal')
      cover(b,[x,-.028,.013],.039,.031,.009,m.ceramic,'polymer',.005)
      inscription(b,[x,-.028,.0137],.033,.021,[['СБРОС','ВЫЗОВ','ВКЛ','ОТКЛ'][i],
        ['RESET','CALL','ON','OFF'][i]],m.ceramic)
    }
    selector(b,[w*.274,.043,.001],.019,.626,m.seal)
    for(let j=0;j<3;j++)toggle(b,[.021+.03*j,.042,.001],.0051,j!==1,false)
    grab(b,[0,h*.33,.001],w*.918,.039,.004,m.silver)
    for(const sign of sides)screw(b,sign*w*.476,-h*.41,.002)
    legend(b,[w*.401,.045,.0019],.052,.016,'ПУ-4','foil')
  })
}
