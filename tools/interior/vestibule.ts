import {pmmPort} from './fittings/pmm-port'
import {sheet} from './fittings/flexible'
import {nameplate} from './fittings/nameplate'
import type {Opening,Room} from '../../src/station/layout'
import {Build,TAU,cornered,outline,subdivide,palette as p,type XYZ,type Paint,type Finish,Random} from './mesh'
import {flag,handle,vent} from './equipment'
import {label,kiboCurtain} from './atlas'
import {controls} from './fittings/controls'

// ISS040-E-006564 and ISS071-E-547724. The silver sealing lands and
// gaskets follow circular blends, with flat runs along the four faces.
const n=80
const bronze=0x8e8265,gray=0x807e78,dull=0x5d6265
const blue=0x146e9f,seal=0xb64426,chrome=0xd1cdc3,ivory=0xe1ded5
const both=[-1,1]
function curved(r:number,z:number,corner=.283,count=n):XYZ[]{
  return bent(r,z,corner,Array.from({length:count},(_,i)=>TAU*i/count))
}
function bent(r:number,z:number,corner:number,angles:number[]):XYZ[]{
  const offset=r-corner
  return angles.map(a=>{
    const c=Math.cos(a),s=Math.sin(a)
    const flat=r/Math.max(Math.abs(c),Math.abs(s))
    if(flat*Math.min(Math.abs(c),Math.abs(s))<=offset)return [flat*c,flat*s,z]
    const dot=(Math.abs(c)+Math.abs(s))*offset
    const t=dot+Math.sqrt(Math.max(0,dot*dot-2*offset*offset+corner*corner))
    return [c*t,s*t,z]
  })
}
function screw(b:Build,x:number,y:number,z:number,rad=.005){
  // A flat socket and a bright shoulder are visible on the sealing face.
  const s=rad*.99
  b.quad([x-s,y-s,z],[x+s,y-s,z],[x+s,y+s,z],[x-s,y+s,z],gray,'metal')
  const h=rad*.564
  b.quad([x-h,y-h,z+.0005],[x+h,y-h,z+.0005],[x+h,y+h,z+.0005],[x-h,y+h,z+.0005],p.black,'metal')
}

function verticalRail(b:Build,x:number,length:number){
  const y=length*.5
  b.rod([x,-y,.108],[x,y,.108],.016,blue,'metal',14)
  for(const d of both){
    b.rod([x,y*d,.038],[x,y*d,.108],.017,p.silver,'metal',8)
    b.rod([x,(y-.024)*d,.108],[x,(y+.012)*d,.108],.0175,p.alum,'metal',10)
    b.box([x,d*y,.034],[.061,.077,.034],0xa49f92,'metal')
    b.box([x,d*y,.012],[.068,.124,.027],0xd0ccbe)
    b.disc([x,d*(y+.047),.027],.007,.006,dull,'metal',8)
  }
  b.rod([x,.172,.108],[x,.2,.108],.0164,0xcccbc0,'soft',10)
}

// A radial sample on either side of a corner would shortcut it,
// leaving a slit between the end wall and the raceway. Snap the
// nearest sample onto each of the eight corners of the wall.
export function seatCorners(edge:XYZ[],w:number,h:number,cut:number){
  if(cut<=0||cut>=.999)return edge
  for(const sx of both)for(const sy of both)for(const side of both){
    const x=sx*w*(side>0?1:1-cut),y=sy*h*(side<0?1:1-cut)
    let next=0,best=Infinity
    for(let i=0;i<edge.length;i++){
      const d=(edge[i][0]-x)**2+(edge[i][1]-y)**2
      if(d<best){best=d;next=i}
    }
    edge[next]=[x,y,0]
  }
  return edge
}

export function rim(b:Build,room:Room,w:number,h:number,cut:number,port:Opening){
  const dest=port.destination
  const r=port.connection.radius-.02
  const trim=Math.min(Math.min(w,h)-r,cut===1?.094:.164)
  const paint=room.id==='unity'?0xe2b9a0:room.id==='kibo'?0xd1d8d7:room.id==='harmony'?0xd6d7d3:ivory
  const corner=(add:number)=>(cut===1?.36:.283)+add*.61
  const bevel=(add:number,z:number)=>bent(r+add,z,corner(add),cornered)
  const edge=cornered.map((a):XYZ=>{
    const x=Math.cos(a),y=Math.sin(a),k=cut>=.999?1:1/Math.max(Math.abs(x),Math.abs(y),(Math.abs(x)+Math.abs(y))/(2-cut))
    return [x*w*k,y*h*k,0]
  })
  b.strip(seatCorners(edge,w,h,cut),bevel(trim,0),paint)
  const lands:[number,number,Paint,Finish?][]=[
    [trim,0,paint],[trim-.014,.019,0xcfcbbf],[trim-.022,.02,0xe4e0d9],
    [trim-.023,.016,dull],[.074,.016,0x877c60],[.064,.031,bronze],
    [.058,.034,0x8c846d],[.055,.035,0xd1cdbf],[.053,.033,p.black,'rubber'],
    [.047,.033,seal,'rubber'],[.046,.036,0xe3ded5],[.034,.036,p.silver],
    [.033,.034,dull],[.027,.034,0xb43b1d,'rubber'],
    [.025,.037,chrome],[.017,.037,aluminum],[.015,.033,gray],[.012,.034,p.black,'rubber'],
    [.007,.029,0x736950],[0,.021,0xabaa98],[0,.0001,0x726f68],[.004,-.014,0x726f68],
  ]
  for(let i=1;i<lands.length;i++){
    const [rise,d,color,finish]=lands[i]
    b.loft([bevel(lands[i-1][0],lands[i-1][1]),bevel(rise,d)],color,finish??'metal')
  }
  for(const [i,point] of curved(r+.04,.0367,corner(.04)).entries())if(i%2===1)screw(b,...point,.0043)
  for(let j=0;j<4;j++)b.at([0,0,0],()=>{
    b.box([0,r+.041,.036],[.134,.032,.005],p.alum,'metal')
    b.box([0,r+.041,.039],[.066,.014,.005],chrome,'metal')
    for(const s of both){
      screw(b,s*.052,r+.041,.04,.005)
      b.box([s*.201,r+.098,.022],[.076,.022,.009],0xa39d8e,'metal')
      b.box([s*.201,r+.098,.028],[.058,.018,.009],0xe3e0d6)
      screw(b,s*.288,r+.083,.0177,.007)
    }
  },[0,0,TAU*j/4])
  if(room.id==='leonardo')return pmmPort(b,dest)
  for(const s of both){
    const x=s*Math.min(w-.06,r+.199)
    if(room.id!=='beam')verticalRail(b,x,cut===1?.436:Math.min(1.18,1.82*r))
    // Flush latch slots, push plates, seal inspection labels and hinge blocks.
    const side=s>0?1:-1
    if(w>r+.229&&cut!==1){
      const tx=side*(r+.128)
      b.box([tx,-.266,.024],[.046,.385,.018],0xc0bcb0,'metal')
      b.box([tx,-.263,.034],[.029,.23,.004],0x343331,'rubber')
      b.box([tx,-.291,.04],[.017,.154,.014],chrome,'metal')
      for(const dy of [-.428,-.093])screw(b,tx,dy,.035,.006)
      b.at([tx,.17,.028],()=>{
        nameplate(b,[0,0,0],.21,.032,.014,label('KEEP SEAL CLEAR','#e7e3d6','#ab321d',154,25))
      },[0,0,Math.PI/2])
    }
    const y=r+.083
    b.box([s*.343,y,.025],[.118,.091,.053],aluminum,'metal')
    b.rod([s*.268,y,.058],[s*.416,y,.058],.021,gray,'metal',10)
    for(const t of both)b.box([s*.343+.042*t,y,.052],[.027,.054,.055],0xb7b5ac,'metal')
    if(w>r+.386){
      const x=(r+.218+w)*.5*s
      // In the JLP the controls and tape stand on an uninterrupted
      // plate between the two sill harnesses.
      if(room.id==='logistics')b.box([x,.011,.0134],[w-r-.25,1.446,.03],paint)
      else b.box([x,.011,.014],[w-r-.25,1.446,.026],paint)
      controls(b,[x,-.356,.029],.213,.334,s===1?7:2)
      b.decal([x,.372,.029],.229,.059,label(s===1?'HATCH VIEW':'CBM POWER', '#e0ddd3','#2d3438',160,35))
      for(let j=0;j<4;j++){
        b.box([x-.048,.168-.049*j,.032],[.101,.029,.009],0xada38b,'soft')
        b.box([x+.053,.168-.049*j,.032],[.057,.03,.014],p.alum,'metal')
        b.disc([x+.053,.168-.049*j,.042],.013,.013,j===1?p.gold:p.black,'metal',8)
      }
    }
  }
  // Keep signs inside the corner harness, including on the lower
  // side ports where the harness runs just above the horizontal seal.
  const side=port.face!=='start'&&port.face!=='end'
  const plaque=side?Math.min(h-.141,r+.166):Math.min(h-.075,r+.247)
  const raised=side?.079:.035
  b.box([0,plaque,raised*.5],[.591,.096,raised],gray,'metal')
  b.box([0,plaque,raised+.009],[.612,.106,.03],p.dark,'rubber',.007)
  b.decal([0,plaque,raised+.025],.6,.097,label(dest.name.toUpperCase(),'#15405b','#f7f6f1',392,68))
  b.box([.372,plaque,raised*.5+.006],[.182,.076,raised+.016],gray,'metal')
  flag(b,.401,plaque,raised+.017,dest.mark,.119)
  if(h>r+.327){
    nameplate(b,[0,-r-.228,.017],.436,.061,.018,label('NO STEP  /  KEEP CLEAR','#efc142','#2c2621'))
    if(room.id==='logistics')for(const s of both){
      // The sealing land steps down behind the feet of the lower rail.
      b.box([s*.2915,-r-.137,.021],[.053,.056,.028],p.alum,'metal',.004)
    }
    handle(b,0,-r-.137,.034,.553,blue)
    b.box([-.65,.77,.025],[.20,.136,.04],p.alum,'metal')
    controls(b,[-.65,.77,.046],.193,.128,3)
    vent(b,0,h-.106,.012,.626,.151,9)
    for(let i=0;i<2;i++)b.cable([[-w+.091+.036*i,-h*.52,.064],[-w+.134+.021*i,.033,.091],
      [-w+.112+.028*i,h*.613,.121],[-w+.337,h*.827+i*.038,.063],
      [-.206,h-.235+i*.037,.038],[.559,h-.255+i*.034,.053],[w-.193,h-.312-i*.034,.074]],i?.009:.014,i?0xc0b69c:0x333431,'rubber',29)
    // Both runs end in connectors on a small bracket.
    for(const [x,y,turn] of [[-w+.109,-h*.52,0],[w-.193,h-.329,-Math.PI/2-.4]])b.at([x,y,.066],()=>{
      b.box([0,-.034,-.032],[.088,.03,.062],p.alum,'metal',.004)
      for(const [i,s] of both.entries()){
        b.rod([s*.0175,-.022,0],[s*.0175,.02,0],i?.0135:.0185,0x9a968a,'metal',14)
        b.rod([s*.0175,.018,0],[s*.0175,.04,0],i?.0112:.0162,p.dark,'rubber',14)
      }
    },[0,0,turn])
  }
}
const aluminum=0xbdbab1


// A padded white closeout covers the mechanical and electrical jumpers
// between each pair of CBMs. The underlying middle section is octagonal.
// The cloth is stretched at fasteners, draping into the open corners.
// NASA, Operating an Outpost, chapter 3, figs. 8 and 9.
const fine=3,columns=n*fine
function cuff(b:Build,outer:XYZ[],inner:XYZ[],profile:XYZ[],start:boolean,phase:number){
  // The edge rows follow the chords of the seal and of the middle ring.
  // Between them the cloth takes the smooth outline of the opening.
  // The machined lip and textile use different chords. Fold the
  // closeout under the lip so a grazing ray cannot slip between
  // their edges, including across the two independently packed rooms.
  const edge=subdivide(outer,fine)
  const flange=edge.map(([x,y,z]):XYZ=>[x*1.026,y*1.026,z+(start?.005:-.005)])
  b.strip(edge,flange,0x736c60,'rubber')
  const at=(j:number,t:number,lift=0):XYZ=>{
    const [x,y,z]=(t===0?edge:profile)[j%columns],[X,Y,Z]=inner[j%columns]
    const angle=TAU*j/columns
    const seam=Math.pow(Math.abs(Math.sin(4*angle)),15)
    const u=Math.sin(Math.PI*t)
    const fold=.012*Math.cos(11*angle+phase+.63*Math.sin(t*10))+
      .005*Math.cos(23*angle+t*7)+.003*Math.sin(41*angle+phase-t*11)
    const pressure=1+lift-u*(.019+fold+.025*seam)-.003*Math.sin(9*Math.PI*t)
    return [(x*(1-t)+X*t)*pressure,(y*(1-t)+Y*t)*pressure,
      z*(1-t)+Z*t+u*(.008*Math.sin(15*angle+phase)+.012*Math.cos(4*angle))]
  }
  // Points on the edge itself sit behind the seal in the dark. Keep the
  // next row close, or that darkness would fade across a wide triangle.
  const steps=[0,.018,...Array.from({length:15},(_,i)=>(i+1)/16),.982,1]
  const rows=steps.map(t=>Array.from({length:columns},(_,k)=>at(k,t)))
  // Eight tailored panels meet under a stitched webbing tape at every tie.
  const ties=Array.from({length:8},(_,i)=>(i*10+5)*fine)
  const tape=(col:number)=>ties.some(k=>col===k||col===k-1)
  b.lining(start?rows:rows.reverse(),(_,j)=>tape(j)?0xcac7bb:0xe4e0d6,'soft',{cuts:ties.flatMap(k=>[k-1,k+1]),stitched:true})
  // Retaining snaps and lacing on the curved hem.
  for(const k of ties){
    const path=Array.from({length:9},(_,j)=>at(k,j/8,-.004))
    b.cable(path,.0041,0xede9de,'soft',24,8)
    const [x,y,z]=path[2]
    b.at([x,y,z],()=>{
      b.box([0,0,0],[.006,.034,.062],0x9b998d,'soft',.0024)
      b.rod([-.005,0,0],[.002,0,0],.0075,0xaaa99f,'metal',14)
    },[0,0,Math.atan2(y,x)])
  }
}

function coupler(b:Build,r:number,length:number,side:number){
  // Inset access panels across the flat sides of the vestibule.
  const y=r-.009
  const width=1.13*r
  if(length<.131)return
  b.box([0,y,0],[width,.017,length-.022],side===2?0x8a8d8f:0xa8a69f,'metal')
  b.box([0,y-.012,0],[width-.034,.008,length-.044],side===0?0xc8c6bd:0xb5b4ac)
  for(const s of both){
    b.box([s*(width*.5-.041),y-.017,0],[.031,.003,length-.054],0xd5d0c3,'soft')
    for(const t of both)b.rod([s*(width/2-.066),y-.02,t*(length/2-.047)],
      [s*(width/2-.066),y-.014,t*(length/2-.047)],.006,dull,'metal',7)
    b.box([s*.17,y-.017,0],[.142,.003,.047],s===1?0xb3a992:0x84817a,'soft')
  }
  if(side%2===1){
    const span=length>.258?.46:.361
    for(const s of both){
      b.box([s*span*.5,y-.043,0],[.028,.048,.067],chrome,'metal')
      b.box([s*span*.5,y-.034,0],[.05,.022,.073],dull,'metal')
      b.rod([s*span*.5,y-.066,0],[s*(span*.5+.015),y-.066,0],.022,chrome,'metal',10)
    }
    b.rod([-span*.5,y-.066,0],[span*.5,y-.066,0],.014,blue,'metal',12)
  }else if(length>.22){
    b.at([0,y-.022,0],()=>{
      nameplate(b,[0,0,0],.177,.046,.007,label(side===2?'NO STEP':'KEEP CLEAR','#e1ded0','#87291e',142,36))
    },[Math.PI/2,0,0])
    b.box([.243,y-.023,.032],[.109,.013,.074],dull,'rubber')
    for(let j=0;j<4;j++)b.box([.209+.021*j,y-.031,.031],[.012,.005,.045],0x98968d,'metal')
  }
}

function blueCurtain(b:Build,r:number){
  // Blue noren at the entrance to the Japanese laboratory, seen in
  // ISS073-E-0424048. Hang it on the room side of the padded lip so
  // the cuff can't cover the lettering when looking up from Harmony.
  const banner=kiboCurtain()
  const width=.914,h=.15,pole=r+.018,z=.062
  b.rod([-.5,pole,z],[.5,pole,z],.006,gray,'metal',16)
  for(const s of both){
    const x=s*.478
    b.box([x,pole,.048],[.037,.039,.044],aluminum,'metal',.003)
    for(const t of both)b.disc([x,pole+.011*t,.0705],.0035,.002,dull,'metal',10)
    b.rod([s*.496,pole,z],[s*.503,pole,z],.01,chrome,'metal',14)
  }
  const m=24,k=10
  for(let i=0;i<3;i++){
    const wave=(u:number,v:number):XYZ=>{
      const t=(u+i)/3,loose=1-v
      return [width*(t-.5)+.007*(.5-u)+.004*loose*(i-1)+.002*loose*Math.sin(3.2*v+2*i),
        pole-.024-loose*h+.006*loose*Math.sin(5*t+6.33)-.004*v*Math.sin(Math.PI*u)+.001*v*Math.cos(27*t),
        z+(.004+.016*loose)*Math.sin(22*t-1.6*v)+.003*loose*Math.sin(59*t+v)+
          .003*Math.sin(7*t+4*v)+.018*loose*Math.cos(9*t)]
    }
    sheet(b,m,k,wave,0xffffff,'print',[banner[0]+banner[2]*i/3,banner[1],banner[2]/3,banner[3]])
    // The rolled edges follow the same vertices as the fabric.
    for(const side of [false,true])for(const edge of [0,1]){
      const steps=side?k:m,radius=!side&&edge?.0022:.00125
      b.loft(Array.from({length:steps+1},(_,j)=>{
        const [x,y,d]=side?wave(edge,j/steps):wave(j/steps,edge)
        return Array.from({length:6},(_,l):XYZ=>{
          const a=l*TAU/6,offset=radius*Math.cos(a)
          return [side?x+offset:x,side?y:y+offset,d+(side?-1:1)*radius*Math.sin(a)]
        })
      }),0x163a5b,'soft')
    }
    // Both ends of each loop enter the upper hem.
    for(const center of [2,m-2]){
      sheet(b,2,14,(u,v)=>{
        const [x,y,d]=wave((center+2*u-1)/m,1)
        const j=v*14
        if(j<3||j>11){
          const t=Math.min(j,14-j)/3
          return [x,y+(pole-y)*t,d+(z-d)*t+(j<3?1:-1)*(.0014+.0063*t)]
        }
        const a=(j-3)*Math.PI/8
        return [x,pole+.0077*Math.sin(a),z+.0077*Math.cos(a)]
      },0x1b4770,'canvas')
    }
  }
}

export function vestibule(b:Build,port:Opening){
  const {length:l,radius,from,to}=port.connection
  const r=radius-.02
  const phase=from.length+to.length*.5
  const dome=to.id==='cupola'
  const mouth=curved(r,0)
  const exit=dome?outline(.713,.713,-l,1,n):curved(r,-l)
  const mid=l*Math.min(.51,.318/l)
  const shell=r-.032
  const a=(mid-l)*.5,c=a-mid
  // Match every vertex of the cloth, including the two on each
  // chord which may round off the chord when the model is packed.
  const solid=(z:number,k=0)=>subdivide(outline(shell+k,shell+k,z,.29,n),fine)
  cuff(b,mouth,solid(a),curved(r,0,.283,columns),true,phase)
  cuff(b,exit,solid(c),dome?outline(.713,.713,-l,1,columns):curved(r,-l,.283,columns),false,phase+1.91)
  const lip=0x737574
  b.strip(solid(a),solid(a-.012,-.007),aluminum,'metal')
  b.strip(solid(a-.012,-.007),solid(a-.022),lip,'rubber')
  b.strip(solid(a-.022),solid(c+.022),0x918e86,'metal')
  b.strip(solid(c+.022),solid(c+.012,-.007),lip,'rubber')
  b.strip(solid(c+.012,-.007),solid(c),aluminum,'metal')
  for(let j=0;j<4;j++){
    b.at([0,0,-l*.5],()=>coupler(b,shell,mid-.033,j),[0,0,TAU*j/4])
  }
  for(let i=0;i<8;i++){
    const [x,y]=solid(a,-.016)[(5+i*10)*fine]
    // Short visible leads and lacing along the folded corners.
    const rng=new Random(91231+i)
    const t=Math.atan2(y,x)
    b.at([x,y,-l*.5],()=>{
      b.box([.008,0,0],[.021,.077,mid-.037],0xb7b3a8)
      const s=i%2?1:-1
      b.cable([[.016,.009,mid*.5+.067],[-.016,.016,mid*.5-.019],[-.019,.03*s,rng.range(-.018,.018)],
        [-.015,.022,-mid*.5+.039],[.014,-.004,-mid*.5-.038]],.006,i===1||i===6?0x313235:0xded9ce,'rubber',10,5)
      b.box([-.013,.019*s,.009],[.029,.061,.018],i===3?0xc39853:0x77766a,'soft')
      b.rod([-.009,-.012,-.028],[.028,-.012,-.028],.008,aluminum,'metal',8)
    },[0,0,t])
  }
  if(to.id==='kibo')blueCurtain(b,r)
}
