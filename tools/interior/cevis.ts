import {nameplate} from './fittings/nameplate'
import {Build,Random,palette as p} from './mesh'
import {handle,bolts,vent} from './equipment'
import {label} from './atlas'
import {controls} from './fittings/controls'
import {plate} from './instruments'
import {serviceLoop,loom} from './harness'
import {duct} from './textiles'

// Cycle ergometer, restrained against the port-side rack when stowed.
// The isolated support frame carries both the drive and the control head.
export function cevis(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.065],[w,h,.034],0xb5b8b4,'metal')
  plate(b,'interfaces',[0,h*.422,.085],w,.22)
  plate(b,'control',[0,h*.091,.085],w,h*.472)
  controls(b,[0,-h*.288,.085],w*.91,h*.248,3)
  duct(b,[[-w*.52,-h*.427,.119],[-.207,-h*.42,.131],[.153,-h*.426,.133],[.409,-h*.4,.129],[.42,-.31,.119]],.044,0xa4482a,.023)
  for(const side of [-1,1]){
    const x=side*.357
    b.box([x,-.018,.239],[.041,h*.91,.041],0x818886,'metal')
    for(let i=-6;i<=6;i++)b.disc([x,i*.094,.264],.005,.008,p.rubber,'rubber',6)
    b.box([0,side*h*.441-.018,.239],[.747,.046,.044],p.silver,'metal',.004)
    for(const s of [-1,1]){
      const y=s*h*.441-.018
      b.rod([x,y,.088],[x,y,.21],.022,p.rubber)
      b.rod([x,y,.109],[x,y,.193],.028,0xa6a8a3,'metal')
      b.disc([x,y,.269],.013,.009,p.bolt,'metal',8)
      for(let q=0;q<3;q++)b.disc([x-side*(.033+q*.018),y,.264],.005,.008,p.bolt,'metal',6)
    }
    b.box([x,.012,.266],[.047,.22,.02],0x282d30,'rubber',.003)
    b.decal([x,.074,.278],.037,.031,label(side<0?'L':'R','#ece9e1','#1f2525',32,26))
  }
  // Flywheel casing, axle and opposing cranks. With no weight to
  // support, the pedals and restraints replace a bicycle saddle.
  b.at([0,-.154,.234],()=>{
    b.box([0,0,0],[.665,.311,.157],0xd8d5c9,'soft',.032)
    for(const s of [-1,1]){
      b.box([s*.193,0,.08],[.03,.308,.015],p.white,'soft')
      b.box([s*.269,.025,.081],[.067,.22,.011],p.cream,'soft')
    }
    nameplate(b,[.201,-.095,.092],.157,.033,.015,label('CEVIS  –  2','#efeee8','#313437',142,29))
    b.disc([-.049,.002,.092],.107,.037,0x8d9294)
    b.disc([-.049,.002,.117],.079,.021,p.white)
    b.disc([-.049,.002,.142],.034,.041,p.gray)
    b.at([-.049,.002,.163],()=>{
      for(const s of [-1,1]){
        b.box([.091*s,0,.002],[.203,.027,.025],p.alum,'metal',.009)
        b.disc([.183*s,0,.016],.018,.054,p.bolt)
        b.at([.183*s,0,.058],()=>{
          b.box([0,0,0],[.109,.074,.038],0x1c2223,'rubber',.009)
          b.box([0,0,.021],[.083,.048,.009],0x53585b,'metal')
          for(let i=0;i<4;i++)b.box([i*.02-.03,0,.028],[.005,.044,.009],0x181919,'rubber')
          for(const s of [-1,1]){
            b.box([.052*s,0,0],[.011,.057,.041],p.black,'rubber')
            b.box([.056*s,0,.015],[.009,.041,.015],0xad3a1a,'paint')
          }
        },[0,0,-.406])
      }
      b.disc([0,0,.011],.018,.023,0x687270,'metal',6)
    },[0,0,.406])
  })
  b.box([.047,.341,.214],[.405,.536,.067],0x9d754f,'soft',.038)
  for(const t of [-1,1]){
    b.box([.047,.34+t*.108,.252],[.402,.026,.012],0xe9e6d3,'soft')
    b.box([.047+t*.195,.34,.252],[.023,.507,.016],p.cream,'soft')
  }
  b.box([.047,.342,.255],[.027,.533,.016],p.cream,'soft')
  handle(b,.05,.334,.262,.313,p.blue,true,.017)
  b.rod([-.352,.634,.245],[-.352,.634,.358],.02,p.silver)
  b.at([-.204,.572,.339],()=>{
    b.box([0,0,0],[.324,.226,.124],0xabaea8,'metal',.014)
    b.box([0,0,.062],[.282,.187,.014],p.cream,'metal')
    controls(b,[.043,.02,.07],.158,.107,10)
    b.decal([.041,-.059,.071],.132,.03,label('CEVIS','#ebeade','#23282c',126,29))
    vent(b,-.091,0,.076,.052,.136,8)
    bolts(b,.151,.098,.061)
  },[-.034,-.15,.041])
  loom(b,r,[[-.311,.581,.327],[-.4,.614,.334],[-.444,.307,.37],[-.422,.11,.232],[-.349,-.018,.161],[-.196,-.058,.153]],.019,4,p.rubber)
  serviceLoop(b,r,w*.455,.63,.118,.225,-1,3)
}
