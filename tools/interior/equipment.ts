import {Build, Random, type XYZ, type Paint, palette as p, TAU} from './mesh'
import {label,patch} from './atlas'
import {keyboard} from './fittings/keys'

export function handle(b:Build,x:number,y:number,z:number,length:number,c:Paint=p.blue,vertical=false,r=.014) {
  b.at([x,y,z],()=>{
    const a=length/2
    b.rod([-a,0,.057],[a,0,.057],r,c,'metal',14)
    for(const s of [-1,1]){
      b.rod([s*a,0,.057],[s*(a+.015),0,.009],r,c,'metal')
      b.box([s*(a+.015),0,.005],[r*2.8,r*3.1,.012],p.silver,'metal')
      b.disc([s*(a+.016),.011,.013],.004,.006,p.dark,'metal',6)
    }
  },[0,0,vertical?Math.PI/2:0])
}
export function bolts(b:Build,w:number,h:number,z:number){
  for(const i of [-1,1])for(const j of [-1,1]){
    b.disc([i*w,j*h,z],.009,.005,p.bolt,'metal',8)
    b.disc([i*w,j*h,z+.003],.003,.002,p.black,'metal',6)
  }
}
export function fan(b:Build,x:number,y:number,z:number,r:number){
  b.at([x,y,z],()=>{
    b.box([0,0,0],[2.3*r,2.3*r,.025],p.alum,'metal',.008)
    b.disc([0,0,.014],r,.012,p.black,'rubber',36)
    // Each blade twists from the hub and widens towards its swept tip.
    for(let i=0;i<9;i++)b.at([0,0,.021],()=>{
      const rows=[.2,.42,.66,.94].map((k,n):XYZ[]=>{
        const w=r*(.1+.05*n),t=.62-.13*n,sweep=r*.11*k*k
        const lead:XYZ=[r*k,sweep+w*Math.cos(t),w*.42*Math.sin(t)],trail:XYZ=[r*k,sweep-w*Math.cos(t),-w*.42*Math.sin(t)]
        return [lead,trail,[trail[0],trail[1],trail[2]-.0015],[lead[0],lead[1],lead[2]-.0015]]
      })
      b.loft(rows,0x4b5358,'metal')
    },[0,0,TAU*i/9])
    b.disc([0,0,.024],r*.22,.017,0x282b2e,'rubber',28)
    for(const f of [.2,.4,.6,.8,1])b.hoop([0,0,.035],r*f,.0025,p.gray,'metal',40)
    for(const d of [-1,1])b.rod([-.72*r,-d*.72*r,.037],[.72*r,d*.72*r,.037],.0027,p.alum,'metal',6)
    bolts(b,r,r,.016)
  })
}
export function vent(b:Build,x:number,y:number,z:number,w:number,h:number,count=12){
  b.box([x,y,z],[w,h,.014],p.silver,'metal')
  b.box([x,y,z+.008],[w-.02,h-.02,.007],0x31363b,'rubber')
  for(let i=0;i<count;i++){
    b.box([x,y+(i+.5-count*.5)*(h-.02)/count,z+.014],[w-.024,(h-.02)*.47/count,.01],p.gray,'metal')
  }
  for(const s of [-1,1])b.box([x+w*.31*s,y,z+.019],[.008,h-.016,.008],p.silver,'metal')
}
export function laptop(b:Build,at:XYZ,angle:XYZ,num=0,scale=1,keyboardAngle=-1.26) {
  b.at(at,()=>{
    const w=.368*scale,h=.244*scale
    b.rod([-.055,-.105,-.1],[0,-.094,-.007],.016,p.bolt)
    b.disc([0,-.094,-.02],.04,.02,p.black)
    b.box([0,0,0],[w,h,.019],0x242930,'rubber',.008)
    b.box([0,0,.01],[w-.017,h-.022,.007],0x101315,'rubber')
    b.display([0,0,.0143],w-.03,h-.035,num%4)
    b.disc([.004,h*.466,.011],.003,.004,0x08080a)
    for(const s of [-1,1])b.rod([s*w*.27,-h/2,0],[s*w*.41,-h/2,0],.009,p.black)
    b.at([0,-h/2,0],()=>{
      b.box([0,-.106*scale,0],[w,.232*scale,.022],0x191c21,'rubber',.007)
      keyboard(b,[0,-.108*scale,.0115],w-.018,.205*scale)
      b.decal([w*.24,-.201*scale,.012],.085,.013,label('SSC  '+(1+num%4),'#ece8d9','#1b1d25',128,32))
      b.box([-.05,-.217*scale,.012],[.008,.003,.002],0x6cec77,'lamp')
    },[keyboardAngle,0,0])
    b.cable([[-w*.5,-h*.5,.02],[-w*.63,-h*.5,.02],[-w*.72,-h*.99,-.04],[-w*.7,-h*1.1,-.149]],.005,p.black)
  },angle)
}
export {bag} from './textiles'
export function flag(b:Build,x:number,y:number,z:number,agency:string,w=.13){
  const h=w*.63
  b.box([x,y,z],[w+.008,h+.008,.008],p.navy,'rubber')
  const red=0xbb2931,white=0xf2eee6,blue=0x1a4279
  if(agency==='EU'){
    b.box([x,y,z+.006],[w,h,.005],blue)
    for(let i=0;i<12;i++)b.disc([x+h*.31*Math.sin(TAU*i/12),y+h*.31*Math.cos(TAU*i/12),z+.01],w*.018,.003,p.gold,'paint',6)
  }else if(agency==='JP'){
    b.box([x,y,z+.006],[w,h,.005],white)
    b.disc([x,y,z+.01],h*.303,.002,red,'paint')
  }else if(agency==='US'){
    for(let i=0;i<13;i++)b.box([x,y+(6-i)*h/13,z+.006],[w,h/13,.005],i%2===0?red:white)
    b.box([x-w*.285,y+3*h/13,z+.01],[w*.43,h*7/13,.004],p.navy)
    for(let i=0;i<20;i++)b.box([x+(-.45+.083*(i%5))*w,y+(.046+.12*Math.floor(i/5))*h,z+.013],[.002,.002,.001],white)
  }else{
    for(let i=0;i<3;i++){
      if(agency==='IT')b.box([x+(i-1)*w/3,y,z+.006],[w/3,h,.004],[0x257044,white,red][i])
      else b.box([x,y+(1-i)*h/3,z+.006],[w,h/3,.004],[white,blue,red][i])
    }
  }
}
export function missionWall(b:Build,r:Random,width:number){
  b.box([0,0,.046],[width,.62,.06],0x354651,'soft',.018)
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const x=width*.188*(j-2)
    b.at([x,(i-2)*.119,.079],()=>{
      const w=Math.min(.104,width*.16)
      b.decal([0,0,0],w,w,patch((i*5+j)%17))
    },[0,0,r.range(-.098,.098)])
  }
}
