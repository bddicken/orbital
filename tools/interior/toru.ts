import {Matrix4,Quaternion} from 'three'
import {Build, type XYZ,Random,V,Z,palette as p,TAU} from './mesh'
import {label} from './atlas'
import {nameplate} from './fittings/nameplate'
import {feed} from '../../src/station/lab-feed'
import {annulus,ringBolts,turned} from './fittings/rings'
import {hole,polygon,stamp} from './fittings/punch'
import {stock,legend} from './fittings/markings'
import {indicator} from './indicators'
import {cover} from './fittings/mechanical'
import {catchPlate,dataPlate} from './fittings/service-wall'
import {matingBoard,simvol,keypad,tray} from './fittings/docking'
import {laptop,bolts,vent} from './equipment'
import {loom,terminal,coiled} from './harness'
import {telephoto} from './observatory'

const steel=0x8c9499,gray=0x999f9d,bronze=0xb48d55,rubber=0x212122

// Articulated clamp on a vertical rail. End positions remain explicit
// so the camera bodies, lamp heads and portable computers can share it.
export function arm(b:Build,path:XYZ[]){
  b.disc(path[0],.058,.024,p.dark,'metal',32)
  let previous=path[0]
  for(const [i,pt] of path.entries()){
    if(i){
      b.rod(previous,pt,.014,0x24272c,'metal',12)
      const mid=previous.map((v,axis)=>.72*v+.28*pt[axis]) as XYZ
      b.rod(previous,mid,.019,0x4b4b49,'metal')
    }
    b.disc(pt,.031,.046,rubber,'rubber',26)
    b.disc([pt[0],pt[1],pt[2]+.021],.02,.014,p.alum,'metal',22)
    b.disc([pt[0],pt[1],pt[2]+.03],.011,.009,p.dark,'metal',6)
    previous=pt
  }
  b.cable(path.map(([x,y,z],i):XYZ=>[x-.012,y-(i>0&&i<path.length-1?.07:.02),z-.005]),.004,p.rubber,'rubber',18)
}
export function utilityCamera(b:Build,at:XYZ,side:number,heavy=false){
  b.at(at,()=>{
    arm(b,[[-side*.254,.188,.008],[-side*.27,.068,.095],[.04,.016,.192],[-.012,-.082,.277]])
    telephoto(b,[0,0,.291],[.11,-side*(heavy?2.21:1.75),.176],heavy?.281:.193)
    b.box([0,-.079,.283],[.139,.016,.084],p.black,'metal',.008)
    b.cable([[.06,0,.266],[.074,-.087,.272],[-.022,-.193,.177],[-side*.124,-.164,.042],[-side*.114,-.185,0]],.004,p.rubber)
  })
}
// Flex boot, stub shaft, moving ball and adjustable forearm support.
// The rotation control has a round palm knob and the translation side
// has a longer vertical grip. Restraints sit outboard of the tray.
function controller(b:Build,s:number){
  b.fitting(s>0?'Rotation grip':'Translation grip',[s*.31,-.16,.291],.171,.212,()=>{
    b.at([0,0,0],()=>{
      turned(b,[0,0,0],[[.07,-.011],[.074,-.004],[.074,.117],[.07,.124],
        [.066,.124],[.064,.132],[.042,.132],[.042,-.011]],0x676d6d,'paint',28)
      annulus(b,[0,0,.13],.073,.063,.017,p.bolt,'metal',28)
      ringBolts(b,[0,0,.131],.068,8,.0041)
      b.disc([0,0,.134],.063,.012,0x303133,'rubber',22)
      const rows:XYZ[][]=[]
      for(let k=0;k<6;k++)for(const [phase,scale] of [[0,.83],[.35,1],[.55,.992],[.96,.8]]){
        const t=(k+phase)/6,r=(.061-.036*t)*scale
        rows.push(Array.from({length:24},(_,i)=>{
          const a=i*TAU/24
          return [r*Math.cos(a)+t*s*.003,r*Math.sin(a)+t*.006,.139+t*.071-.002*Math.sin(a)*t]
        }))
      }
      b.loft(rows,0x262524,'rubber')
      b.rod([s*.003,.006,.205],[s*.003,.007,.241],.017,0x151619,'grip',18)
      annulus(b,[s*.003,.006,.224],.021,.014,.01,0x866036,'metal',18)
      b.mark(s<0?'translate':'rotate',[s*.003,.008,.253])
      b.sphere([s*.003,.008,.253],[.035,.036,.033],0x171719,'grip')
      if(s<0){
        b.rod([-.003,-.021,.253],[-.003,.042,.253],.031,0x171719,'grip',18)
        for(const k of [-1,1])b.sphere([-.003,.011+k*.033,.253],[.031,.019,.031],rubber,'grip')
        b.disc([-.004,.041,.284],.012,.009,0x873126,'paint',12)
      }
      for(const side of [-1,1]){
        b.at([side*.074,0,.078],()=>{
          legend(b,[0,0,.0005],.048,.021,s>0?'РУО':'РУД','foil')
        },[0,side*Math.PI/2,0])
        b.at([0,side*.074,.053],()=>stock(b,[0,0,.00057],.056,3+s),[-side*Math.PI/2,0,0])
      }
    },[.029,s*.058,.009])
    b.rod([0,-.07,.107],[0,-.159,.107],.023,p.alum,'metal')
    b.box([0,-.169,.105],[.091,.029,.252],steel,'metal',.009)
    b.fitting('Wrist rest',[s*.05,-.078,.081],.044,.204,()=>{
      // The outer adjustment strut carries a punched lock plate.
      b.at([0,0,0],()=>{
        const shape=polygon([[-.012,.01],[.016,.01],[.15,-.06],[.151,-.085],[.134,-.086],[-.012,-.014]])
        for(let i=0;i<6;i++)hole(shape,.013+.023*i,-.005-.0119*i,.0074-i*.00034)
        stamp(b,shape,.005,.009,p.alum,'metal',7)
        for(const [x,y] of [[0,0],[.145,-.073]]){
          b.disc([x,y,0],.016,.037,steel,'metal',16)
          for(const t of [-1,1])b.disc([x,y,.021*t],.007,.008,p.bolt,'metal',6)
        }
      },[0,-Math.PI/2,0])
    })
    b.cable([[s*.05,-.061,.043],[s*.084,-.098,.006],[s*.113,-.084,-.05],[s*.116,-.026,-.097],
      [s*.092,.022,-.137],[s*.043,.043,-.183]],.006,p.padded,'braid',30,9)
  })
}
// Bronze column that carries each armrest: a polished stem, a clamp
// collar and a bellows over the spring.
function gasStrut(b:Build,from:XYZ,to:XYZ){
  const a=V(from),axis=V(to).sub(a),l=axis.length()
  const turn=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(Z,axis.normalize())).setPosition(a)
  b.local(turn,()=>{
    turned(b,[0,0,0],[[.017,0],[.017,l*.56],[.0001,l*.56],[.0001,0]],0xb9b6aa,'metal',22)
    turned(b,[0,0,0],[[.029,l*.44],[.031,l*.45],[.031,l*.52],[.029,l*.53],[.0001,l*.53],[.0001,l*.44]],steel,'metal',26)
    b.box([.034,0,l*.485],[.02,.022,.03],steel,'metal',.003)
    b.disc([.046,0,l*.485],.009,.013,p.black,'polymer',12)
    const folds:number[][]=[]
    for(let i=0;i<=11;i++)folds.push([i%2?.041:.034,l*(.55+.034*i)])
    turned(b,[0,0,0],[[.0001,l*.53],...folds,[.036,l*.945],[.036,l],[.0001,l]],bronze,'metal',40)
  })
}

// Lower wall of the station: removable doors over the power units, each
// with its frame, fasteners and number.
function serviceDoors(b:Build,w:number){
  const top=.347,bottom=-.869
  b.box([0,(top+bottom)*.5,.066],[w,top-bottom,.041],0x5c625f,'metal')
  b.fitting('Service doors',[0,0,.1025],w,top-bottom,()=>{
    const doors:[number,number,number,number,number][]=[[-.507,.507,.31,.02,0xa3a7a2],[-.507,-.17,.012,-.36,0x9ba09b],[-.162,.162,.012,-.36,0xa3a7a2],[.17,.507,.012,-.36,0x9ba09b],
      [-.507,.02,-.368,-.855,0xa3a7a2],[.028,.507,-.368,-.855,0x9ba09b]]
    for(const [i,[x0,x1,y1,y0,tint]] of doors.entries()){
      const x=(x0+x1)*.5,y=(y0+y1)*.5,ww=x1-x0,hh=y1-y0
      cover(b,[x,y,0],ww,hh,.017,tint,'paint',.008)
      for(const s of [-1,1])for(const t of [-1,1])catchPlate(b,x+s*(ww*.5-.034),y+t*(hh*.5-.03),0,s>0?0:Math.PI)
      if(i>0)dataPlate(b,x+(i%2?-.04:.05),y0+.032,0,['*БП-'+i,'27 В'],.056)
    }
    // Finger recess and stay cord on the lower doors.
    for(const x of [-.03,.27]){
      cover(b,[x,-.44,.0025],.1,.03,.003,0x3c4141,'metal',.004)
      b.box([x,-.4385,.0027],[.084,.017,.001],0x191b1b,'rubber')
    }
  })
}
function screen(b:Build,x:number,channel:number){
  b.at([x,.059,.188],()=>{
    b.box([0,0,.011],[.299,.212,.047],gray,'metal',.006)
    b.box([0,.008,.037],[.273,.181,.008],0x262a2d,'rubber')
    b.display([0,.008,.042],.248,.157,channel)
    for(const s of [-1,1])b.disc([s*.143,.096,.037],.005,.012,p.dark,'metal',6)
    for(let i=0;i<9;i++)b.box([.023*(i-4),-.093,.036],[.015,.012,.009],i<7?p.cream:0x656663,'paint')
  })
}

export function toru(b:Build,r:Random,w:number){
  b.station('lev')
  b.box([0,0,.028],[w-.016,1.722,.046],0x8e8c7e,'soft')
  matingBoard(b)
  serviceDoors(b,w*.91)
  b.at([0,.004,.031],()=>{
    b.box([0,.064,.114],[1.01,.33,.176],0x919491,'metal',.021)
    screen(b,-.238,2)
    b.mark('klest',[.066,.063,.208])
    screen(b,.066,feed.klest)
    keypad(b,[.35,.061,.233])
    for(let k=0;k<6;k++){
      b.box([-.454,.128-.029*k,.217],[.04,.024,.018],k===1?p.gray:0xe5e1cb,'paint')
      indicator(b,[-.418,.128-.029*k,.203],.0046,k===4?0xf8b828:0x8ccb54,k!==2&&k!==5)
    }
    nameplate(b,[-.024,-.083,.21],.344,.026,.014,label('ТОРУ     ПУЛЬТ УПРАВЛЕНИЯ','#c7c4b8','#19191b',295,28))
  },[-.207,0,0])
  // Translation and orientation handles flank the angled pushbutton tray.
  for(const s of [-1,1]){
    controller(b,s)
    b.box([s*.318,-.159,.165],[.16,.183,.361],0x5b6365,'metal',.016)
    gasStrut(b,[s*.254,-.296,.309],[s*.248,-.741,.179])
    b.rod([s*.248,-.741,.184],[s*.225,-.789,.077],.027,steel)
    b.rod([s*.254,-.53,.241],[s*.405,-.503,.098],.014,steel)
    b.box([s*.303,-.339,.41],[.168,.03,.292],0xa7abad,'metal',.012)
    b.box([s*.302,-.316,.46],[.148,.024,.168],0x686865,'rubber',.009)
  }
  b.at([0,-.107,.253],()=>{
    b.box([0,-.161,-.016],[.447,.333,.054],steel,'metal',.017)
    tray(b)
    b.at([0,-.161,.016],()=>bolts(b,.209,.149,0))
    for(const s of [-1,1])b.rod([s*.214,-.321,.022],[s*.214,-.009,.022],.006,p.alum)
  },[-.919,0,0])
  simvol(b)
  arm(b,[[-.05,.546,.061],[-.102,.439,.181],[-.211,.427,.205],[-.27,.401,.231]])
  laptop(b,[-.259,.485,.379],[.068,.142,-.05],{pin:[-.27,.401,.231],power:[[-.359,.356,.211],[-.358,.293,.1025]]},0,.981)
  vent(b,-.394,-.558,.111,.203,.312)
  terminal(b,[.4,-.396,.104],.027)
  terminal(b,[.4,-.55,.104],.027)
  loom(b,r,[[.386,-.397,.163],[.47,-.456,.244],[.471,-.688,.302],[.385,-.801,.284],[.121,-.741,.176],[.03,-.79,.17],[.008,-.8,.158]],.026,4,p.black,true,true)
  terminal(b,[.008,-.8,.104],.024,p.gray)
  coiled(b,r,[.022,-.563,.142],.128,p.white,6,true)
  for(let i=0;i<4;i++){
    const s=i%2?1:-1
    const d=r.range(.03,.15)
    b.cable([[s*.411,.322,.057],[s*(.378+d),.158,.259],[s*.471,-.117,.361],[s*.459,-.22-d,.483],[s*.326,-.35-d,.377],[s*.32,-.531,.193],[s*.196,-.686,.086]],.004,r.pick([p.black,0xd2d1c2,0xc6c7c3,0x747776]),'rubber',40,6)
  }
}
