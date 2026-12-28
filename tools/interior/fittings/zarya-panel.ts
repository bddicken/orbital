import {CatmullRomCurve3,Vector3} from 'three'
import {Build,V,type Finish,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m} from './mechanical'
import {rim,roundRect} from './shell'
import {hole,polygon,sheet as plate,stamp} from './punch'

// Wall panels of the FGB: aluminium honeycomb faced with cream fleece,
// held by quarter-turn catches along the frames. Heights are measured from
// the frame behind the wall, so the fleece finishes at `front`.
export const front=.09
export const fleece=0xd8cba8,railGrey=0xa3b3c1,bandYellow=0xe3b321,ochre=0xad7629,beige=0xb9a184,frameGrey=0x8d917f
const sides=[-1,1],steel=0xb6b6b0

// A countersunk head cheap enough to use by the hundred.
export function pin(b:Build,x:number,y:number,z:number,r=.004,tint:Paint=m.nickel){
  b.disc([x,y,z+.0008],r,.0022,tint,'metal',6)
}
export function catchPlate(b:Build,x:number,y:number,z=front,turn=0){
  b.at([x,y,z],()=>{
    b.box([0,0,.001],[.038,.05,.003],m.black,'metal')
    b.box([0,0,.0032],[.025,.036,.003],m.nickel,'metal')
    b.box([0,.004,.0062],[.011,.026,.0045],steel,'metal')
  },[0,0,turn])
}
// A keyhole for the panel tool: a square plate on four slotted screws
// around a window into the catch.
export function keyway(b:Build,x:number,y:number,z=front){
  rim(b,[x,y,z+.0032],.062,.054,.004,.0165,.003,steel,'metal',1)
  b.box([x,y,z-.0005],[.034,.026,.003],m.black,'metal')
  b.box([x-.005,y,z+.0014],[.013,.02,.002],m.straw,'metal')
  for(const s of sides)for(const k of sides)pin(b,x+s*.022,y+k*.019,z+.003,.0038,m.gun)
}
export function tieRing(b:Build,x:number,y:number,z=front,turn=0){
  b.at([x,y,z],()=>{
    b.box([0,.007,.0012],[.018,.008,.0028],m.nickel,'metal')
    b.cable([[-.007,.007,.003],[-.0095,-.007,.006],[0,-.0125,.007],[.0095,-.007,.006],[.007,.007,.003]],.0012,m.silver,'metal',7,4)
  },[0,0,turn])
}
// Keep the panel code and barcode on one face so no second layer
// of white ink can obscure the digits at grazing angles.
export function numberPlate(b:Build,x:number,y:number,n:number,z=front){
  b.at([x,y,z],()=>{
    b.box([0,0,.001],[.068,.045,.0024],0x9aa0a0,'metal')
    b.decal([0,0,.00285],.066,.043,tile('FGB panel plate '+n,104,68,g=>{
      g.fillStyle='#a9aead';g.fillRect(0,0,104,68)
      g.strokeStyle='#5f6664';g.lineWidth=2;g.strokeRect(3,3,98,62)
      g.fillStyle='#1b1f20';g.textAlign='center'
      g.font='bold 12px Helvetica';g.fillText('ФГБ',22,20);g.fillText('FGB',26,34)
      g.font='bold 23px Helvetica';g.fillText(String(n),65,31,46)
      g.fillStyle='#e9e8e0';g.fillRect(24,40,56,19)
      g.fillStyle='#17191a'
      for(let i=0,at=27;at<76;i++){const w=1+(i*i*5)%3;g.fillRect(at,42,w,14);at+=w+1+(i*3)%2}
    }))
    for(const s of sides)pin(b,s*.028,0,.0022,.0023,m.silver)
  })
}

interface Face {n?:number;at?:[number,number];keys?:[number,number][];rings?:[number,number,number?][];tint?:Paint;catches?:boolean}
// One removable panel, with its catches near the seams, where they meet
// the neighbouring pair.
export function panel(b:Build,x:number,y:number,w:number,h:number,face:Face={}){
  b.box([x,y,front-.026],[w-.011,h-.011,.052],face.tint??fleece,'soft',.008)
  b.detail(()=>{
    if(face.catches!==false)for(const s of sides)for(const k of h>.7?[-1,0,1]:sides){
      if(h>.7&&!k&&s>0)continue
      catchPlate(b,x+s*(w*.5-.034),y+k*(h*.5-.075))
    }
    for(const s of sides)b.disc([x+s*w*.31,y+h*.5-.022,front],.0042,.003,m.gun,'metal',6)
    if(face.n)numberPlate(b,...(face.at??[x+.18*w,y-.5*h+.07]),face.n)
    for(const [u,v] of face.keys??[])keyway(b,u,v)
    for(const [u,v,a] of face.rings??[])tieRing(b,u,v,front,a)
  })
}

// Extruded post between two bays with the threaded holes left from launch.
export function post(b:Build,x:number,h:number){
  // The return flange overlaps the backing sheet and catches the
  // recessed backs of the adjoining removable panels.
  b.box([x,0,.019],[.063,h-.023,.045],0x686c66,'metal')
  b.box([x,0,front-.03],[.023,h-.02,.066],frameGrey,'metal')
  b.detail(()=>{
    for(let i=-2;i<=2;i++)b.disc([x,i*h*.21+.012,front+.0034],.0046,.0015,i%2?m.gun:m.nickel,'metal',5)
  })
}

const foot=polygon([[0,0],[.027,0],[.019,.012],[.0085,.032],[.0035,.054],[-.006,.054],[-.006,0]])
// Tubular handrail with cast feet and yellow bands at the limits of the grip.
export function rail(b:Build,at:XYZ,length:number,vertical=false,reach=.074){
  b.at(at,()=>{
    const a=length/2,r=.0117
    b.cable([[-a,0,.008],[-a+.004,0,reach*.52],[-a+.019,0,reach*.86],[-a+.048,0,reach],[-a+.1,0,reach],
      [a-.1,0,reach],[a-.048,0,reach],[a-.019,0,reach*.86],[a-.004,0,reach*.52],[a,0,.008]],r,railGrey,'paint',22,8)
    for(const s of sides){
      b.box([s*(a+.004),0,.004],[.058,.045,.008],railGrey,'paint')
      b.at([s*(a-.002),0,.006],()=>stamp(b,foot,.004,.008,railGrey,'paint'),[Math.PI/2,0,s>0?0:Math.PI])
      for(const d of [.105,.124])b.rod([s*(a-d),0,reach],[s*(a-d-.009),0,reach],r+.0016,bandYellow,'paint',10)
    }
    b.detail(()=>{
      for(const s of sides)for(const k of sides)pin(b,s*(a+.024),k*.015,.008,.0038)
    })
  },[0,0,vertical?Math.PI/2:0])
}

// Flat web pulled over a path. The four-sided section keeps smooth normals
// along the run and a real thickness at the edge.
export function band(b:Build,path:XYZ[],width:number,tint:Paint,across:XYZ=[0,1,0],n=0,finish:Finish='soft',exact=false){
  const curve=new CatmullRomCurve3(path.map(V),false,'centripetal')
  const count=n||Math.max(6,Math.ceil(curve.getLength()/.045)),side=V(across).normalize()
  const sign=Math.sign(V(path.at(-1)!).sub(V(path[0])).cross(side).z)||1
  const rows:XYZ[][]=[]
  for(let i=0;i<=count;i++){
    const p=exact?V(path[i]):curve.getPointAt(i/count),t=exact?V(path[Math.min(count,i+1)]).sub(V(path[Math.max(0,i-1)])).normalize():curve.getTangentAt(i/count)
    const u=side.clone().addScaledVector(t,-side.dot(t)).normalize(),up=new Vector3().crossVectors(t,u).multiplyScalar(sign)
    const at=(s:number,z:number):XYZ=>p.clone().addScaledVector(u,s*width).addScaledVector(up,z).toArray()
    rows.push(exact?[at(-.5,.0014),at(.5,.0014),at(.5,-.001),at(-.5,-.001)]:[at(-.5,.0003),at(-.42,.0016),at(.42,.0016),at(.5,.0003),at(.42,-.001),at(-.42,-.001)])
    if(sign>0)rows.at(-1)!.reverse()
  }
  b.loft(rows,tint,finish)
}
// Bracket and wire loop that anchors a web on the wall.
export function buckle(b:Build,p:XYZ,width:number,angle=0){
  b.at(p,()=>{
    b.box([0,0,.003],[.022,width*1.24,.011],m.black,'metal')
    b.box([-.014,0,.001],[.014,width*.8,.004],m.nickel,'metal')
    const half=width*.57
    for(const s of sides)b.rod([.007,s*half,.006],[.017,s*half,.011],.002,m.nickel,'metal',6)
    b.rod([.017,-half-.001,.011],[.017,half+.001,.011],.002,m.silver,'metal',6)
  },[0,0,angle])
}
export function strap(b:Build,x:number,y:number,length:number,tint:Paint=beige,angle=0,width=.024,z=front){
  b.at([x,y,z],()=>{
    const a=length/2
    band(b,[[-a+.017,0,.011],[-a*.5,.001,.0094],[a*.4,-.0012,.0098],[a-.017,0,.011]],width,tint)
    buckle(b,[-a,0,0],width)
    buckle(b,[a,0,0],width,Math.PI)
    if(z>front)for(const s of sides){
      const back=front-z
      if(back>-.04)b.box([s*a,0,back/2],[.026,width*1.3,.004-back],m.iron,'metal')
      else{
        band(b,[[s*a,0,.003],[s*(a+.015),0,back*.48],[s*(a+.02),0,back+.002]],width,tint)
        b.box([s*(a+.02),0,back+.001],[.024,width*1.24,.01],m.iron,'metal')
      }
    }
  },[0,0,angle])
}
// Vacuum-formed yellow lid. Nested outlines give the skirt and the three
// embossed ribs a continuous radius.
export function lid(b:Build,x:number,y:number,w:number,h:number,ribs=3){
  const yellow=0xe9b410
  b.at([x,y,front-.052],()=>{
    const ring=(k:number,z:number,r:number)=>roundRect(w-2*k,h-2*k,Math.max(.012,r-k),z,5)
    b.loft([ring(0,-.01,.062),ring(0,.044,.062),ring(.004,.0497,.062),ring(.021,.0502,.062),ring(.026,.053,.062),
      ring(.036,.077,.062),ring(.044,.0815,.064),ring(.06,.083,.066),ring(.072,.0832,.066)],yellow,'polymer')
    stamp(b,polygon(ring(.072,0,.066)),.0832,0,yellow,'polymer')
    const rh=(h-.24)/ribs
    for(let i=0;i<ribs;i++){
      const cy=(i-(ribs-1)/2)*(h-.2)/ribs
      const rib=(k:number,z:number)=>roundRect(w-.21-2*k,rh-.05-2*k,.05-k,z,5).map(([u,v]):XYZ=>[u,v+cy,z])
      b.loft([rib(-.006,.0825),rib(0,.084),rib(.008,.0945),rib(.014,.0963),rib(.024,.0966)],yellow,'polymer')
      stamp(b,polygon(rib(.024,0)),.0966,0,yellow,'polymer')
    }
    b.detail(()=>{
      for(const s of sides)for(let i=0;i<4;i++)pin(b,s*(w/2-.0125),(i-1.5)*h*.29,.05,.0056)
      for(const s of sides)for(let i=0;i<3;i++)pin(b,(i-1)*w*.35,s*(h/2-.0125),.05,.0056)
    })
  })
}

// Return air grille: deep frame, raked slats and two stiffeners.
export function grille(b:Build,x:number,y:number,w:number,h:number,n:number,depth=0){
  b.at([x,y,front],()=>{
    rim(b,[0,0,.012+depth],w,h,.018,.026,.05,0xb9bcb0,'paint',3)
    b.box([0,0,-.032],[w-.04,h-.04,.006],m.black,'rubber')
    const step=(h-.056)/n
    for(let i=0;i<n;i++)b.at([0,(i-(n-1)/2)*step,-.004+depth],()=>b.box([0,0,0],[w-.05,.0021,step*1.15],0xc7c9be,'paint'),[-.62,0,0])
    for(const s of sides)b.box([s*w*.17,0,.006+depth],[.006,h-.05,.009],steel,'metal')
    b.detail(()=>{
      for(const s of sides)for(const k of sides){
        b.disc([s*(w/2-.013),k*(h/2-.02),.0145+depth],.0085,.006,m.nickel,'metal',10)
        b.box([s*(w/2-.013),k*(h/2-.02),.0178+depth],[.012,.0022,.0015],m.gun,'metal')
      }
    })
  })
}

// Riveted and lightened sheet behind a removed panel.
export function web(b:Build,at:XYZ,w:number,h:number,nx:number,ny:number,rot:XYZ=[0,0,0],tint:Paint=0x9da576){
  b.at(at,()=>{
    const s=plate(w,h,.004),dx=w/(nx+.35),dy=h/(ny+.35),r=Math.min(dx,dy)*.36
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)hole(s,(i-(nx-1)/2)*dx,(j-(ny-1)/2)*dy,r)
    stamp(b,s,0,.0022,tint,'metal',7)
    for(const k of sides)b.box([0,k*(h/2-.004),.004],[w,.0025,.013],tint,'metal')
    b.detail(()=>{
      const n=Math.round(w/.032)
      for(let i=0;i<=n;i++)for(const k of sides)b.disc([(i/n-.5)*(w-.02),k*(h/2-.013),.0008],.0022,.0016,0xb7bb96,'metal',5)
    })
  },rot)
}

export function stencil(b:Build,p:XYZ,w:number,h:number,lines:string[],ink='#26251f',ground?:string){
  const k=Math.max(1150,17*lines.length/h),pw=Math.round(Math.min(420,w*k)),ph=Math.round(pw*h/w)
  b.decal(p,w,h,tile('FGB stencil '+[pw,ph,ink,ground,...lines].join('|'),pw,ph,g=>{
    g.fillStyle=ground??'#d9cca9';g.fillRect(0,0,pw,ph)
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
    const row=ph/lines.length
    for(const [i,t] of lines.entries()){
      const strong=t.startsWith('*')
      g.font=(strong?'bold ':'')+Math.floor(row*.74)+'px Helvetica, sans-serif'
      g.fillText(strong?t.slice(1):t,pw/2,row*(i+.53),pw*.94)
    }
  }))
}
