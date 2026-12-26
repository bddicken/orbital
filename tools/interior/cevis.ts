import {Build,Random,TAU,palette as p,type XYZ} from './mesh'
import {label} from './atlas'
import {serviceLoop,loom} from './harness'
import {duct} from './textiles'
import {controls} from './fittings/controls'
import {cover,grab,metal as m,screw,vent} from './fittings/mechanical'
import {legend,stock} from './fittings/markings'
import {facets,sheet} from './fittings/flexible'
import {doors} from './fittings/overhead'
import {firePort,dots} from './fittings/closeout'
import {line} from './fittings/lines'
import {annulus} from './fittings/rings'

const pair=[-1,1],cream=0xdfdac8,webbing=0xe9e4d2

function strap(b:Build,run:XYZ[],w:number,tint:number,across:'x'|'y'){
  b.loft(run.map(([x,y,z]):XYZ[]=>across==='x'?[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y,z-.0022],[x-w/2,y,z-.0022]]:
    [[x,y+w/2,z],[x,y-w/2,z],[x,y-w/2,z-.0022],[x,y+w/2,z-.0022]]),tint,'soft')
}

// Brown mesh organizer slung between the seat tracks behind the rider.
// Cream webbing divides it into pockets, and a zip closes the lower half.
function organizer(b:Build){
  const w=.6,h=.62,nx=20,ny=20
  const shape=(u:number,v:number):XYZ=>{
    const x=2*u-1,y=2*v-1,edge=Math.max(0,(1-x**4)*(1-y**4)),low=v<.5?1:.55
    const bulge=.031*low*Math.max(0,Math.sin(Math.PI*u)*Math.sin(Math.PI*Math.min(1,Math.abs(v-.52)*2.05)))
    return [(u-.5)*w*(1-.03*y*y),(v-.5)*h*(1-.035*x*x),.004+edge*(.007+bulge+.0044*Math.sin(9*u+13*v)+.003*Math.sin(23*u-9*v))]
  }
  b.fitting('Mesh organizer',[.02,.31,.152],w,h,()=>{
    b.box([0,0,-.012],[w*.93,h*.93,.012],0x5b3a1d,'soft',.004)
    sheet(b,nx,ny,shape,0x5e3817,'canvas')
    const lay=facets(shape,nx,ny,.0028)
    const over=(u0:number,v0:number,u1:number,v1:number):XYZ[]=>Array.from({length:17},(_,i)=>lay(u0+(u1-u0)*i/16,v0+(v1-v0)*i/16))
    for(const v of [.985,.76,.015])strap(b,over(.005,v,.995,v),v===.76?.026:.034,webbing,'y')
    for(const u of [.015,.985])strap(b,over(u,.005,u,.995),.034,webbing,'x')
    for(const u of [.4,.72])strap(b,over(u,.52,u,.99),.024,webbing,'x')
    strap(b,over(.005,.52,.995,.52),.05,webbing,'y')
    const zip=over(.03,.52,.97,.52).map(([x,y,z]):XYZ=>[x,y,z+.0016])
    b.cable(zip,.0031,0x4b4a45,'metal',40,6)
    const [zx,zy,zz]=zip[13]
    b.box([zx,zy,zz+.002],[.019,.0105,.007],m.nickel,'metal',.002)
    b.cable([[zx,zy,zz+.004],[zx+.01,zy-.014,zz+.011],[zx+.007,zy-.034,zz+.006]],.0018,0xd9d2bd,'soft',6,5)
    for(const s of pair)for(const t of pair){
      const [x,y]=lay(.5+s*.48,.5+t*.48)
      b.at([x,y,.004],()=>{
        annulus(b,[s*.026,t*.02,.004],.0135,.0096,.004,m.silver,'metal',18)
        strap(b,[[s*.026,t*.02,.005],[s*.05,t*.036,.004],[s*.085,t*.052,-.02]],.018,webbing,'y')
      })
    }
    b.box([-.17,-.045,.047],[.074,.05,.0016],0xf0ede2,'soft')
    stock(b,[-.17,-.045,.0485],.064,16)
  })
}

// The drive hangs from its frame in a quilted jacket. Only one crank
// faces the aisle. Its partner is on the rack side of the same axle.
function drive(b:Build){
  const w=.665,h=.311,d=.157
  b.fitting('Ergometer drive',[0,-.154,.234],w,h,()=>{
    b.box([0,0,-.004],[w-.004,h-.004,d-.014],cream,'soft',.03)
    const seams=[-.72,-.24,.18,.62]
    const front=(u:number,v:number):XYZ=>{
      const x=2*u-1,y=2*v-1,edge=Math.max(0,(1-x**8)*(1-y**6))
      const stitch=seams.reduce((s,a)=>s+Math.exp(-(((x-a)*26)**2)),0)
      return [(u-.5)*(w-.026),(v-.5)*(h-.026),d*.5-.014+edge*(.0155-.0062*stitch+.0022*Math.sin(11*u+5*v)+.0016*Math.sin(17*v-8*u))]
    }
    sheet(b,34,14,front,0xe4dfce,'canvas')
    const lay=facets(front,34,14,.002)
    b.detail(()=>{
      for(const a of seams)for(const s of pair)b.cable(Array.from({length:15},(_,i)=>lay(.5+a*.5+s*.0045,.02+.96*i/14)),.0009,0xb9b19b,'soft',14,4)
    })
    const patch=(u:number,v:number,pw:number,ph:number,tint:number)=>sheet(b,6,6,(s,t)=>{const q=lay(u+(s-.5)*pw/w,v+(t-.5)*ph/h);return [q[0],q[1],q[2]+.0006]},tint,'canvas')
    for(const [u,ph] of [[.055,.17],[.095,.17],[.86,.15],[.935,.15]])patch(u,.5,.021,ph,0xe7ecef)
    patch(.235,.8,.1,.085,0xd6cfba);patch(.235,.2,.1,.085,0xd6cfba)
    const at=lay(.215,.5)
    b.at([at[0]+.03,at[1],at[2]+.0005],()=>{
      firePort(b,[0,0,0])
    })
    const R=lay(.63,.52)
    b.decal([R[0],R[1],R[2]+.0012],.034,.034,label('R','#f1efe6','#b0291f',44,44))
    const tag=lay(.77,.17)
    b.decal([tag[0],tag[1],tag[2]+.0024],.1,.021,label('CEVIS  2','#efeee8','#313437',110,24))
    // Forged crank with a clip pedal, clear of the jacket by a finger.
    const arm=(z:number,sign:number)=>{
      const run:[number,number,number][]=[[-.018,.0195,.011],[.02,.0205,.011],[.06,.015,.0095],[.125,.0125,.0085],[.166,.0155,.0085],[.182,.012,.0075]]
      b.loft(run.map(([x,half,t]):XYZ[]=>[[x,-half,z-t],[x,-half,z+t*.55],[x,-half*.66,z+t],[x,half*.66,z+t],[x,half,z+t*.55],[x,half,z-t]]).reverse(),0xb9bcbd,'metal')
      b.disc([0,0,z],.021,.026,m.nickel,'metal',26)
      b.disc([0,0,z+sign*.0145],.0125,.006,m.gun,'metal',6)
      b.disc([.17,0,z],.0135,.021,m.silver,'metal',20)
      b.box([.093,0,z+sign*.0092],[.052,.0105,.001],0x25282b,'paint')
    }
    b.at([-.018,-.004,.082],()=>{
      b.disc([0,0,.01],.047,.006,0x8f6d4c,'soft',30)
      b.disc([0,0,.018],.027,.03,m.aluminum,'metal',26)
      b.at([0,0,.047],()=>{
        arm(0,1)
        b.rod([.17,0,.008],[.17,0,.05],.0085,m.nickel,'metal',16)
        b.at([.17,0,.056],()=>{
          b.loft([[-.052,.017,.009],[-.03,.03,.012],[.004,.031,.013],[.03,.022,.012],[.047,.013,.007]].map(([x,half,t]):XYZ[]=>
            [[x,-half,-t],[x,-half,t*.5],[x,-half*.6,t],[x,half*.6,t],[x,half,t*.5],[x,half,-t]]).reverse(),0x6f757a,'metal')
          b.box([-.041,0,.0115],[.017,.05,.009],m.silver,'metal',.003)
          b.rod([-.05,-.024,.009],[-.05,.024,.009],.0045,m.nickel,'metal',12)
          b.box([.012,0,.0135],[.034,.03,.004],0x24282c,'rubber',.0015)
          b.detail(()=>{for(const s of pair)screw(b,.03,s*.009,.0125,.0034)})
        },[0,0,-1.02])
      },[0,0,1.96])
    })
    b.at([-.018,-.004,-.1],()=>{arm(0,-1);b.box([.17,0,-.02],[.07,.05,.024],0x3b4044,'rubber',.006)},[0,0,1.96-Math.PI])
    b.rod([-.018,-.004,-.1],[-.018,-.004,-.07],.02,m.nickel,'metal',20)
    // Clamps join the jacketed housing to the frame at both ends.
    for(const s of pair){
      cover(b,[s*(w*.5-.03),h*.5+.018,.012],.05,.07,.05,0x565c5d,'metal',.008)
      b.rod([s*(w*.5-.03),h*.5+.024,.012],[s*(w*.5-.03),h*.5+.024,.046],.009,m.silver,'metal',16)
      b.disc([s*(w*.5-.03),h*.5+.024,.05],.0195,.014,m.gun,'rubber',12)
    }
  })
}

// Cycle ergometer, restrained against the port-side rack when stowed.
// The isolated support frame carries both the drive and the control head.
export function cevis(b:Build,r:Random,w:number,h:number){
  b.box([0,0,.05],[w,h,.04],0x6d7373,'metal')
  b.fitting('Lockers behind the ergometer',[0,0,0],w,h,()=>{
    b.at([0,h*.09,0],()=>doors(b,w+.09,h*.82,.094,2,5))
    b.at([0,-h*.408,.084],()=>{
      cover(b,[0,0,0],w-.03,h*.165,.014,0xcfcec4,'paint')
      vent(b,[-w*.22,.03,.001],w*.38,.12,true)
      dots(b,Array.from({length:8},(_,i)=>[(i-3.5)*.1,-.115] as [number,number]),.0006,.0032)
      legend(b,[w*.22,.095,.0006],.17,.018,'AIR DUCT  /  AFT')
    })
  })
  duct(b,[[-w*.52,-h*.427,.119],[-.207,-h*.42,.131],[.153,-h*.426,.133],[.409,-h*.4,.129],[.42,-.31,.119]],.044,0xb4502c,.023)
  const steel=0x6c7271
  b.fitting('Isolation frame',[0,0,0],w,h,()=>{
    for(const side of pair){
      const x=side*.357
      b.box([x,-.018,.239],[.046,h*.91,.044],steel,'metal',.004)
      for(let i=-6;i<=6;i++)b.disc([x,i*.112-.03,.2612],.0062,.0016,0x1d2021,'rubber',12)
      b.box([0,side*h*.441-.018,.239],[.76,.05,.046],steel,'metal',.004)
      cover(b,[x-side*.03,side*h*.41,.268],.085,.088,.008,0x7f8584,'metal',.02)
      cover(b,[x-side*.03,-side*h*.41-.03,.268],.085,.088,.008,0x7f8584,'metal',.02)
      for(const s of pair){
        const y=s*h*.441-.018
        b.rod([x,y,.088],[x,y,.21],.022,p.rubber,'rubber',20)
        for(let k=0;k<4;k++)b.rod([x,y,.106+k*.024],[x,y,.117+k*.024],.0275,0xa6a8a3,'metal',22)
        b.disc([x,y,.269],.013,.009,p.bolt,'metal',12)
        b.detail(()=>{for(let q=0;q<3;q++)for(const t of pair)screw(b,x-side*(.022+q*.017),y+t*.013,.268,.0044)})
      }
      // Coloured hook tape marks the stowed and deployed positions.
      b.box([x,.37,.2618],[.03,.034,.0022],side<0?0x3b8f56:0xe6c42e,'soft')
      b.box([x,-.335,.2618],[.03,.034,.0022],0xe6c42e,'soft')
      b.box([x,.012,.262],[.031,.062,.002],0xd9d8d0,'soft')
      b.decal([x,.112,.2616],.03,.026,label(side<0?'L':'R','#ece9e1','#1f2525',32,26))
    }
    // Handgrip wrapped in green tape, on two adjustable clamps.
    for(const t of pair){
      b.box([.3,.36+t*.1,.274],[.075,.032,.032],0x24282b,'metal',.005)
      b.rod([.262,.36+t*.1,.274],[.262,.36+t*.1,.33],.0105,m.nickel,'metal',16)
      b.rod([.262,.36+t*.1+.016,.327],[.262,.36+t*.1-.016,.327],.0165,m.silver,'metal',20)
    }
    b.rod([.262,.228,.327],[.262,.492,.327],.0145,0x2a5f8f,'metal',18)
    b.rod([.262,.268,.327],[.262,.452,.327],.0205,0x1f5a4c,'rubber',18)
    b.detail(()=>{
      for(let i=0;i<11;i++){const y=.276+i*.0168;b.rod([.2624,y-.003,.3272],[.2616,y+.004,.3268],.0214,i%3?0x24685a:0x1b5144,'rubber',18)}
    })
  })
  organizer(b)
  drive(b)
  // Folding backrest pad on its own post.
  b.fitting('Backrest',[.105,.52,.262],.2,.33,()=>{
    b.rod([0,-.17,-.02],[0,.02,-.02],.016,0x8b908f,'metal',18)
    b.box([0,-.02,-.012],[.075,.05,.026],0x3a3f42,'metal',.005)
    b.box([0,.02,.026],[.205,.33,.052],0xc9c3bb,'soft',.024)
    sheet(b,12,14,(u,v)=>{
      const x=2*u-1,y=2*v-1,e=Math.max(0,(1-x**6)*(1-y**6))
      return [(u-.5)*.185,.02+(v-.5)*.31,.049+.011*e+.0009*Math.sin(16*u+9*v)*e]
    },0xd0c9c1,'canvas')
    b.cable(Array.from({length:41},(_,i):XYZ=>{const a=TAU*i/40,c=Math.cos(a),s=Math.sin(a);return [.1*Math.sign(c)*Math.abs(c)**.34,.02+.162*Math.sign(s)*Math.abs(s)**.34,.041]}),.0028,0x9a958e,'soft',60,5)
  })
  b.rod([-.352,.634,.245],[-.352,.634,.358],.02,p.silver,'metal',18)
  b.at([-.204,.572,.339],()=>b.fitting('Ergometer display',[0,0,0],.324,.226,()=>{
    b.box([0,0,0],[.324,.226,.124],0xabaea8,'metal',.014)
    cover(b,[0,0,.069],.288,.194,.014,0xd9d6ca,'paint',.012)
    controls(b,[.047,.022,.0695],.158,.107,10)
    b.decal([.047,-.062,.0698],.132,.03,label('CEVIS','#ebeade','#23282c',126,29))
    vent(b,[-.091,.004,.0695],.056,.136)
    for(const s of pair)for(const t of pair)screw(b,s*.131,t*.084,.069,.0054)
    for(const s of pair)grab(b,[s*.17,0,.02],.13,.02,.006,m.aluminum,true)
    b.detail(()=>{for(let i=0;i<6;i++)b.box([(i-2.5)*.042,.1138,0],[.026,.0024,.07],0x30353a,'rubber')})
  }),[-.034,-.15,.041])
  b.fitting('Ergometer leads',[0,0,0],w,h,()=>{
    line(b,[[-.311,.581,.327],[-.4,.614,.334],[-.444,.307,.37],[-.422,.11,.31],[-.39,.03,.25],[-.31,.022,.236],[-.25,.02,.246]],.0098,
      {jacket:'loom',ties:[.18,.44,.7,.9],tags:[[.31,'CEVIS J1']],leads:[m.ceramic,0xd8d3c4,m.ceramic,0x2d3134]})
  })
  loom(b,r,[[.405,-.2,.12],[.44,.02,.17],[.43,.3,.185],[.445,.58,.17],[.43,.79,.12]],.017,3,p.padded)
  serviceLoop(b,r,w*.455,.63,.118,.225,-1,3)
}
