import {Line3,Vector3} from 'three'
import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {sheet} from './flexible'
import {metal as m} from './mechanical'
import {turned} from './rings'
import {band,beige,front,pin} from './zarya-panel'

const sides=[-1,1]
const power=(v:number,k:number)=>Math.sign(v)*Math.abs(v)**k

export interface Cloth {
  size:XYZ
  /** 1 is round in plan, .3 a stuffed box. */
  plan:number
  /** Height from the bottom, then the scale in width and in depth. */
  rows:[number,number,number][]
  tint:Paint
  seed:number
  folds?:number
  pleats?:(t:number)=>number
  columns?:number
  /** Colour of a band at a given height. */
  hem?:(t:number)=>Paint|undefined
}
// Round off the listed profile with extra rows wherever they are far apart.
function smooth(rows:Cloth['rows']):Cloth['rows']{
  const slope=(i:number,k:number)=>{
    const a=rows[Math.max(0,i-1)],c=rows[Math.min(rows.length-1,i+1)]
    const left=(rows[i][k]-a[k])/(rows[i][0]-a[0]||1),right=(c[k]-rows[i][k])/(c[0]-rows[i][0]||1)
    return left*right<=0?0:(left+right)/2
  }
  return rows.flatMap((row,i)=>{
    const next=rows[i+1]
    if(!next)return [row]
    const span=next[0]-row[0],n=span>.21?3:span>.07?2:1
    return Array.from({length:n},(_,j):[number,number,number]=>{
      const f=j/n,at=(k:number)=>row[k]*(1+2*f)*(1-f)**2+next[k]*f*f*(3-2*f)+slope(i,k)*span*f*(1-f)**2-slope(i+1,k)*span*f*f*(1-f)
      return [row[0]+span*f,at(1),at(2)]
    })
  })
}
// A filled bag standing on its bottom seam, its back against z=0. Returns a
// point on the front, so that prints and webbing can follow the cloth.
export function cloth(b:Build,cut:Cloth){
  const s={...cut,rows:smooth(cut.rows)}
  const [w,h,d]=s.size,n=s.columns??26,visible=Math.ceil(n*.58),
    // Few columns are spent on the side that lies against the wall.
    turns=[...Array.from({length:visible},(_,i)=>Math.PI*i/visible),...Array.from({length:Math.ceil(n*.2)},(_,i,list=Math.ceil(n*.2))=>Math.PI*(1+i/list))],r=new Random(9173*s.seed+77)
  const p=r.range(0,TAU),q=r.range(0,TAU),bend=r.range(-.4,.4),amp=s.folds??1
  const ripple=(a:number,t:number)=>amp*(.0042*Math.sin(3*a+7*t+p)+.0034*Math.sin(5*a-11*t+q)+.0028*Math.sin(9*a+16*t*bend+p)+
    .0026*Math.sin(23*t+2*a+q))
  const point=(a:number,t:number,k:number,l:number,lift=0):XYZ=>{
    const c=power(Math.cos(a),s.plan),e=power(Math.sin(a),s.plan)
    // Tension at the tied neck gathers the fabric into deep folds.
    // They spread and twist on their way into the body of the sack.
    const pleat=(s.pleats?.(t)??0)*Math.cos(11*a+5*t+p+.75*Math.sin(4*a+t*3))*Math.min(1,k*6)
    const swell=ripple(a,t)*Math.min(1,k*1.6)+pleat+lift
    const f=e<0?.35:1
    return [(w*.5*k+swell)*c+.012*Math.sin(3*t+q)*amp,h*t+.004*Math.sin(2*a+p)*amp*Math.min(1,k),d*.5+(d*.5*l+swell*f)*e]
  }
  const rings=s.rows.map(([t,k,l])=>turns.map(a=>point(a,t,k,l))).reverse()
  const first=s.rows[0],last=s.rows.at(-1)!
  // Draw the bottom seam and gathered neck in to a closed, convex end.
  // Keep wrinkles out of this last tiny ring where they would invert it.
  const cap=([t,k,l]:[number,number,number],dy:number)=>turns.map((a):XYZ=>[
    .04*w*k*Math.cos(a)+.012*Math.sin(3*t+q)*amp,h*t+dy,d*(.5+.04*l*Math.sin(a))])
  const all=[cap(last,.003),...rings,cap(first,-.003)]
  const color=(i:number)=>s.hem?.(s.rows[Math.max(0,s.rows.length-i-1)][0])??s.tint
  b.loft(all,color,'soft',undefined,color(rings.length),color(0))
  // Follow the facets rather than the ideal surface, so a print never dips
  // below a flat between two folds.
  const mesh=[...rings].reverse(),mix=(p:XYZ,q:XYZ,f:number)=>p.map((v,k)=>v+(q[k]-v)*f) as XYZ
  const skin=(x:number,t:number,lift=.002):XYZ=>{
    let j=s.rows.findIndex(row=>row[0]>=t)
    if(j<1)j=j<0?s.rows.length-1:1
    const f=Math.max(0,Math.min(1,(t-s.rows[j-1][0])/(s.rows[j][0]-s.rows[j-1][0])))
    let left=mix(mesh[j-1][0],mesh[j][0],f)
    for(let i=1;i<=visible;i++){
      const next=mix(mesh[j-1][i],mesh[j][i],f)
      if(next[0]<=x||i===visible){
        const g=Math.max(0,Math.min(1,(left[0]-x)/(left[0]-next[0]||1)))
        const [,y,z]=mix(left,next,g)
        return [x,y,z+lift]
      }
      left=next
    }
    return left
  }
  /** Seam down one front corner, on the vertices themselves. */
  const seam=(side:number)=>mesh.slice(1,-1).map(ring=>{
    const i=Math.round(visible*.25),[x,y,z]=ring[side>0?i:visible-i]
    return [x+side*.0008,y,z+.0008] as XYZ
  })
  return Object.assign(skin,{seam})
}
const shade=(c:Paint,k:number)=>[16,8,0].reduce((n,b)=>n|Math.round(((c as number)>>b&255)*k)<<b,0)
type Skin=ReturnType<typeof cloth>
// A printed or sewn-on patch that bends with the bag. Sizes in metres.
export function patch(b:Build,at:Skin,h:number,x:number,y:number,w:number,tall:number,print:ReturnType<typeof tile>|Paint,lift=.0035){
  const ink=typeof print==='object'&&Array.isArray(print)
  sheet(b,8,5,(u,v)=>at(x+(u-.5)*w,(y+(v-.5)*tall)/h,lift),ink?0xffffff:print as Paint,ink?'print':'soft',ink?print as ReturnType<typeof tile>:undefined)
}
export function sewn(b:Build,at:Skin,h:number,x:number,from:number,to:number,w:number,tint:Paint,n=10){
  sheet(b,4,n,(u,v)=>at(x+(u-.5)*w,(from+(to-from)*v)/h,u===0||u===1?-.0018:.0024),tint,'soft')
}
export function belt(b:Build,at:Skin,h:number,y:number,half:number,w:number,tint:Paint){
  sheet(b,14,4,(u,v)=>at((u-.5)*2*half,(y+(v-.5)*w)/h,v===0||v===1?-.0018:.0024),tint,'soft')
}

export function lettering(lines:string[],bg:string,ink:string,w=150,h=84,frame=false){
  return tile('FGB cloth '+[bg,ink,w,h,...lines].join('|'),w,h,g=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h)
    g.strokeStyle=ink;g.lineWidth=2
    // An unframed name sits on a sewn patch.
    if(!frame){g.globalAlpha=.45;g.lineWidth=1;g.setLineDash([4,3])}
    g.strokeRect(3,3,w-6,h-6);g.globalAlpha=1
    g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
    const pad=Math.min(7,h*.1),row=(h-2*pad)/lines.length
    for(const [i,t] of lines.entries()){
      g.font='bold '+Math.floor(Math.min(row*.84,h*.52))+'px Helvetica, sans-serif'
      g.fillText(t,w/2,pad+row*(i+.54),w*.88)
    }
  })
}
// Ink goes straight on the cloth, whose weave is a little darker than paper.
const css=(c:Paint)=>'#'+[16,8,0].map(k=>Math.round(((c as number)>>k&255)*.955).toString(16).padStart(2,'0')).join('')

const box:Cloth['rows']=[[0,.9,.8],[.015,.975,.93],[.05,1,.99],[.2,1.01,1.02],[.4,1,1.04],[.6,1.005,1.03],[.8,1.01,1.02],[.95,1,.99],[.985,.975,.93],[1,.9,.8]]
interface Pack {tint:Paint;text?:string[];ink?:string;tag?:string;shift?:number;seed:number;straps?:Paint;plan?:number;zip?:boolean;handle?:boolean}
// Zipped soft case. `at` is the middle of its back.
export function pack(b:Build,at:XYZ,size:XYZ,o:Pack,turn=0){
  const [w,h]=size
  b.at(at,()=>b.at([0,-h/2,0],()=>{
    const skin=cloth(b,{size,plan:o.plan??.36,rows:box,tint:o.tint,seed:o.seed})
    if(o.straps!==undefined)for(const s of sides)sewn(b,skin,h,s*w*.31,.02*h,.98*h,.03,o.straps,12)
    if(o.text){
      const tw=Math.min(w*(o.straps!==undefined?.5:.7),.24),th=Math.min(h*.5,tw*(o.text.length>1?.52:.3))
      patch(b,skin,h,o.shift??0,h*.52,tw,th,lettering(o.text,o.tag??css(o.tint),o.ink??'#f1efe4',Math.round(tw*580),Math.round(th*580),!!o.tag))
    }
    if(o.zip!==false){
      const y=.93*h,path=Array.from({length:15},(_,i)=>skin((i/7-1)*w*.45,y/h,.003))
      b.cable(path,.0032,0x59574f,'rubber',16,4)
      const [x,yy,z]=path[12]
      b.box([x,yy,z+.003],[.018,.011,.007],m.nickel,'metal')
      b.box([x-.004,yy-.017,z+.006],[.006,.026,.002],o.straps??m.bone,'soft')
    }
    for(const s of sides)b.cable(skin.seam(s),.0027,shade(o.tint,.7),'soft',18,4)
    if(o.handle!==false){
      // Each sewn end follows its own fold. Even a narrow or sloping
      // bag has two points of contact and room for fingers underneath.
      const a=Math.min(.066,w*.27),tint=o.straps??o.tint
      const path=[skin(-a,.8,-.004),skin(-a*.85,.8,.003),skin(-a*.59,.785,.022),skin(0,.777,.03),
        skin(a*.62,.786,.021),skin(a*.85,.8,.003),skin(a,.8,-.004)]
      band(b,path,.022,tint,[0,1,0],12)
    }
  }),[0,0,turn])
}

// Bag closed with a cord. `at` is where the cord is tied to the rail.
export function sack(b:Build,at:XYZ,size:XYZ,tint:Paint,seed:number,text?:string[],ink='#e8762a',turn=0,neck:Paint=tint,onRail=false){
  const [w,h]=size
  b.at(at,()=>b.at([0,-h*1.02,-.008],()=>{
    const skin=cloth(b,{size,plan:.62,seed,tint,folds:1.54,columns:42,
      rows:[[0,.62,.6],[.02,.83,.8],[.07,.97,.96],[.2,1.03,1.03],[.42,1.02,1.05],[.6,.98,1],[.72,.86,.88],[.8,.6,.66],[.855,.3,.36],[.88,.2,.27],[.905,.26,.33],[.94,.38,.44],[1,.46,.5]],
      pleats:t=>t<.48?.003*(1-t/.48):t<.88?.013*(t-.48)/.4:.011,hem:t=>t>.9?neck:undefined})
    if(text){
      const tw=w*.62,th=Math.min(h*.25,tw*(text.length>1?.6:.34)),k=Math.min(600,130/tw)
      patch(b,skin,h,0,h*.42,tw,th,lettering(text,css(tint),ink,Math.round(tw*k),Math.round(th*k)))
    }
    const y=h*.88,z=size[2]*.5
    b.cable(Array.from({length:9},(_,i):XYZ=>[w*.115*Math.cos(TAU*i/8),y+.002*Math.sin(i*2),z+size[2]*.15*Math.sin(TAU*i/8)]),.0033,0xdedacb,'soft',16,5)
    const top=1.02*h,cord=0xdedacb
    // A separate turn keeps the knot tight even on long sacks. The two
    // ends of the hitch overlap the suspension cord at the thimble.
    const knot:XYZ=[-.004,top-.012,.022]
    b.cable([[.01,y,z+size[2]*.15],[.02,y+.021,z+size[2]*.17],
      [.008,top-.018,z*.65],knot],.003,cord,'soft',10,5)
    b.cable([knot,[-.018,top-.023,z*.59],[-.036,h*.948,z+size[2]*.21],
      [-.025,y,z+size[2]*.146]],.0028,cord,'soft',11,5)
    if(onRail){
      // The bar lies eight millimetres ahead of the sack's local back.
      b.cable([knot,[.003,top+.006,.021],[.003,top+.013,.008],[.002,top+.006,-.004],
        [-.005,top-.009,-.002],[-.006,top-.014,.011],knot],.003,cord,'soft',16,6)
    }else{
      // Eye on a wall panel or, for the rag bag, a lug in the foam frame.
      const depth=at[2]-front
      const back=.008-(depth>.1?.018:depth)
      b.box([0,top-.004,back+.001],[.038,.031,.005],m.tungsten,'metal')
      b.cable([[-.012,top,back],[-.014,top-.007,.018],knot,[.013,top-.007,.018],[.012,top,back]],.0032,m.nickel,'metal',10,6)
    }
    b.rod([-.007,top-.018,.022],[-.002,top-.008,.02],.0064,0x978d79,'soft',8)
    for(const s of sides)b.cable(skin.seam(s),.0018,shade(tint,.8),'soft',20,4)
  }),[0,0,turn])
}

// Waste container: rolled steel drum with a clamped lid, axis along +y.
export function drum(b:Build,at:XYZ,r:number,h:number,rot:XYZ=[0,0,0],text=''){
  // Pads under the base of an upright drum, or under each rolled bead
  // of one stowed across the bay. Keep them clear of the closure ring.
  const base=rot[0]!==0,depth=at[2]-front-(base?h/2:r)
  b.at([at[0],at[1],front],()=>{
    for(const y of base?[-.4*r,.4*r]:[-.2*h,.12*h])
      b.box([0,y,depth/2],[r*.95,.031,depth+.006],m.tungsten,'rubber')
  },[0,0,rot[2]])
  b.at(at,()=>b.at([0,-h/2,0],()=>{
    turned(b,[0,0,0],[[r*.9,0],[r*.965,.009],[r*.965,h*.27],[r*1.01,h*.282],[r*1.01,h*.305],[r*.965,h*.317],[r*.965,h*.6],[r*1.01,h*.612],
      [r*1.01,h*.635],[r*.965,h*.647],[r*.965,h*.84],[r*1.07,h*.846],[r*1.07,h*.876],[r*.985,h*.884],[r*.93,h*.95],[r*.62,h*.985],[r*.6,h*.97],[0,h*.97],[0,0]],0xbdbcb5,'metal',46)
    b.disc([0,0,h*.985],r*.2,h*.04,0x9b9d9a,'metal',28)
    for(const s of sides)b.cable([[r*.36*s,-.035,h*.96],[r*.36*s,-.03,h*.975+.018],[r*.36*s,.03,h*.975+.018],[r*.36*s,.035,h*.96]],.0034,m.nickel,'metal',7,6)
    for(let i=0;i<8;i++)b.at([0,0,h*.86],()=>{
      b.box([r*1.09,0,-.004],[.016,.024,.05],0xa4a49d,'metal')
      b.box([r*1.12,0,.004],[.009,.013,.03],m.silver,'metal')
    },[0,0,TAU*(i+.5)/8])
    b.detail(()=>{
      for(let i=0;i<10;i++)pin(b,r*.8*Math.cos(TAU*i/10),r*.8*Math.sin(TAU*i/10),h*.965,.0046)
    })
    if(text){
      const t=lettering([text],'#c2c1ba','#26282a',96,46)
      sheet(b,6,1,(u,v)=>{const a=-Math.PI/2+(u-.5)*.75;return [r*.968*Math.cos(a),r*.968*Math.sin(a),h*(.39+.14*v)]},0xffffff,'print',t)
    }
  },[-Math.PI/2,0,0]),rot)
}

// Water container in its quilted cover, lid and coupling up. Axis +y.
export function edv(b:Build,at:XYZ,rot:XYZ=[0,0,0],seed=1,tint:Paint=0x24539b,no='1064'){
  const r=.148,h=.385
  // Anti-chafe pads sit between both reinforced seams and the fleece.
  const depth=at[2]-front-r
  b.at([at[0],at[1],front],()=>{
    for(const y of [-h*.21,h*.24])b.box([0,y,depth/2],[r,.034,depth+.008],0x777568,'soft')
  },rot)
  b.at(at,()=>b.at([0,-h/2,-r],()=>{
    const skin=cloth(b,{size:[2*r,h,2*r],plan:1,tint,seed,folds:.75,columns:28,
      rows:[[0,.9,.9],[.02,.97,.97],[.07,1,1],[.25,1,1],[.27,1.025,1.025],[.31,1.025,1.025],[.33,1,1],[.52,.995,.995],[.7,1,1],[.72,1.025,1.025],[.76,1.025,1.025],[.78,1,1],[.93,1,1],[.985,.97,.97],[1,.92,.92]],
      hem:t=>t>.265&&t<.315||t>.715&&t<.765?0x1a3d76:undefined})
    patch(b,skin,h,0,h*.515,.15,.056,lettering(['ЭДВ   № '+no],'#ecebe2','#1c2126',116,43,true))
    b.at([0,h,r],()=>{
      turned(b,[0,0,0],[[r*.93,-.004],[r*.93,.012],[r*.88,.017],[r*.55,.019],[r*.5,.013],[0,.013],[0,-.004]],0xb9bbb6,'metal',40)
      turned(b,[r*.34,0,.013],[[.024,0],[.024,.014],[.019,.017],[.019,.034],[.016,.037],[.009,.037],[.009,.02],[0,.02],[0,0]],0xd0cec5,'machined',20)
      b.disc([-r*.35,.02,.018],.02,.014,0x2e3234,'rubber',14)
      b.cable([[-.03,-.05,.009],[-.028,-.05,.04],[.03,-.05,.04],[.032,-.05,.009]],.0042,m.nickel,'metal',10,7)
      b.detail(()=>{
        for(let i=0;i<8;i++)pin(b,r*.8*Math.cos(TAU*i/8),r*.8*Math.sin(TAU*i/8),.0185,.0042)
      })
    },[-Math.PI/2,0,0])
    // Steel ring on a web tab that the cosmonauts carry it by.
    for(const s of sides){
      const p=skin(s*.045,.9,.001)
      b.box(p,[.022,.03,.008],0x1a3d76,'soft')
      b.at([p[0],p[1]+.014,p[2]+.006],()=>b.hoop([0,0,0],.015,.0021,m.silver,'metal',14),[.5,0,0])
    }
  }),rot)
}

// Felt pocket quilted in a grid. Heavier at the bottom, with the flap
// turned down over two press studs.
export function pocket(b:Build,at:XYZ,w:number,h:number,seed:number,tint:Paint=0xa99c8d,open=false,turn=0){
  b.at(at,()=>b.at([0,-h,0],()=>{
    const d=.105
    const skin=cloth(b,{size:[w,h,d],plan:.42,seed,tint,folds:1.2,
      rows:[[0,.86,.7],[.02,.96,.95],[.09,1.02,1.12],[.25,1.03,1.16],[.45,1,1.02],[.65,.985,.84],[.85,.97,.66],[.96,.96,.52],[1,.95,.34]]})
    for(let i=-2;i<=2;i++)b.cable(Array.from({length:8},(_,k)=>skin(i*w*.19,.03+k*.115,.0006)),.0011,0xc9c0b2,'soft',14,3)
    for(let k=1;k<6;k++)b.cable(Array.from({length:9},(_,i)=>skin((i/4-1)*w*.45,k*.155,.0006)),.0011,0xc9c0b2,'soft',14,3)
    if(!open){
      const drop=h*.34
      sheet(b,12,7,(u,v)=>{
        const x=(u-.5)*w*(.98-.2*(1-v)*(1-v)),y=h*1.01-drop*(1-v)*(1-.35*Math.abs(2*u-1)**3)
        const q=skin(Math.max(-w*.46,Math.min(w*.46,x)),Math.min(.985,y/h),.009+.012*(1-v)*Math.sin(u*9+seed)**2)
        return [x,y,q[2]+(v>.9?-.012*(v-.9)*10:0)]
      },tint,'soft')
      b.detail(()=>b.disc([0,h*.72,skin(0,.72,.019)[2]],.007,.004,m.nickel,'metal',10))
    }
    for(const s of sides){
      const x=s*w*.36
      band(b,[[x,h+.036,.001],[x,h+.023,.003],[x,h+.007,.027],skin(x,.988,.002),skin(x,.941,-.003)],.026,beige,[1,0,0],9)
      b.disc([x,h+.027,.003],.006,.01,m.gun,'metal',8)
      b.detail(()=>b.disc([s*w*.36,h+.027,.009],.006,.004,m.gun,'metal',8))
    }
  }),[0,0,turn])
}

// Towel or garment held flat to the wall at the top and free below.
export function drape(b:Build,at:XYZ,w:number,h:number,tint:Paint,seed:number,top=.72,off=.02,hem?:Paint,rail=false){
  const r=new Random(seed*811+3),p=r.range(0,TAU),q=r.range(0,TAU),skew=r.range(-.03,.03)
  const anchor=front+(rail?.074:.01)-at[2],radius=rail?.0125:.009
  b.at(at,()=>{
    const at=(u:number,v:number):XYZ=>{
      const k=1-v,x=(u-.5)*w*(top+(1-top)*Math.min(1,k*2.2))
      const fold=(.5+.5*k)*(.0095*Math.sin(u*14+p+k*.7)+.0045*Math.sin(u*29-k*2+q))
      const a=Math.min(1,k*5),z=off+.016+fold+.02*Math.sin(k*2.6)
      return [x+skew*k+.004*Math.sin(k*6+u*3)*k,-h*k-.014*k*Math.sin(u*4+q)-.011*(1-a),
        (anchor+radius)*(1-a)+z*a]
    }
    if(hem===undefined)sheet(b,22,12,at,tint,'soft')
    else{
      // Weave the two stripes into the cloth. Extra rows keep the
      // transition narrow and let the stripes share the exact folds.
      const rows=[0,.042,.082,.088,.122,.128,.157,.163,...Array.from({length:10},(_,i)=>.163+.837*(i+1)/10)]
      const row=(v:number)=>rows[Math.round(v*(rows.length-1))]
      sheet(b,22,rows.length-1,(u,v)=>at(u,row(v)),(_,v)=>{
        const t=row(v)
        return t<.085||t>.125&&t<.16?hem:tint
      },'soft')
    }
    // Start on the very same edge and turn around the actual web
    // or rail before dropping the free end behind it.
    sheet(b,22,8,(u,v)=>{
      const [x,y]=at(u,1),a=Math.min(1,v/.75)*Math.PI
      return [x,y+radius*Math.sin(a)-Math.max(0,v-.75)*.32,anchor+radius*Math.cos(a)]
    },tint,'soft',undefined,true)
  })
}

// Coil of cable tied at two points, hung over a wall hook.
export function coil(b:Build,at:XYZ,r:number,turns:number,wire:number,tint:Paint,seed:number,tie:Paint=m.black){
  const g=new Random(seed*577+9)
  b.at(at,()=>{
    const n=turns*14,path:XYZ[]=[]
    const p=g.range(0,TAU)
    for(let i=0;i<=n;i++){
      const a=Math.PI/2+TAU*i/14,k=Math.floor(i/14)+i%14/14
      const rad=r*(1+.055*Math.sin(k*2.6+p)+.03*Math.sin(3*a+k))
      path.push([rad*.93*Math.cos(a)+.006*Math.sin(k*3),-r+rad*Math.sin(a),.022+wire*1.5*(k%3)+.004*Math.sin(2*a+k)])
    }
    path.push([path[n][0]+r*.5,-r*.6,.05],[r*1.05,-r*1.5,.04],[r*.95,-r*2.3,.03])
    b.cable(path,wire,tint,'rubber',n*1.25+10|0,5)
    for(const a of [.62,2.65]){
      const u=Math.cos(a)*r*.95,v=-r+Math.sin(a)*r
      b.at([u,v,.026],()=>b.box([0,0,0],[r*.22+wire*3,.016,wire*5+.012],tie,'soft',.003),[0,0,a])
    }
    // Hook, then the plug on the loose end.
    b.box([0,.022,.002],[.022,.034,.004],m.nickel,'metal')
    b.cable([[0,.014,.004],[0,-.004,.012],[0,-.012,.034],[0,.004,.047],[0,.014,.046]],.0028,m.silver,'metal',9,6)
    const e=path.at(-1)!
    b.rod(e,[e[0]-.006,e[1]-.036,e[2]],wire*1.9,m.gun,'metal',9)
    b.rod([e[0]-.006,e[1]-.036,e[2]],[e[0]-.008,e[1]-.05,e[2]],wire*1.5,m.nickel,'metal',9)
  })
}

// Keep only the points of a cord where it bends.
const thin=(p:Vector3[],slack:number):Vector3[]=>{
  const a=p[0],c=p.at(-1)!,line=new Line3(a,c),q=new Vector3()
  let far=0,at=0
  for(let i=1;i<p.length-1;i++){const d=line.closestPointToPoint(p[i],true,q).distanceTo(p[i]);if(d>far){far=d;at=i}}
  return far>slack?[...thin(p.slice(0,at+1),slack).slice(0,-1),...thin(p.slice(at),slack)]:[a,c]
}
// Knotted net in a canvas frame, bellied out by whatever is behind it.
export function net(b:Build,at:XYZ,w:number,h:number,surface:(x:number,y:number)=>number,edge=.03){
  // Pull a square mesh tight over the stowage, pinned at its four corners.
  const nx=30,ny=Math.round(nx*h/w),z:number[][]=[],floor:number[][]=[]
  for(let j=0;j<=ny;j++){
    floor.push(Array.from({length:nx+1},(_,i)=>{
      // Look one mesh around, so that the cords pass outside an upright side
      // and not through it. The border itself stays near the wall.
      let top=.02
      const span=i%nx&&j%ny?1.3:.55
      for(const s of [-1,-.5,0,.5,1])for(const k of [-1,-.5,0,.5,1])top=Math.max(top,surface(at[0]+(i/nx-.5+s*span/nx)*w,at[1]+(j/ny-.5+k*span/ny)*h)-at[2]+.012)
      return top
    }))
    z.push([...floor[j]])
  }
  for(const j of [0,ny])for(const i of [0,nx])z[j][i]=floor[j][i]=.022
  for(let k=0;k<420;k++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i>0&&i<nx,v=j>0&&j<ny
    if(!u&&!v)continue
    const a=u&&v?(z[j][i-1]+z[j][i+1]+z[j-1][i]+z[j+1][i])/4:u?(z[j][i-1]+z[j][i+1])/2:(z[j-1][i]+z[j+1][i])/2
    z[j][i]=Math.max(floor[j][i],a)
  }
  // Use one curve for each selvage and all the cord ends sewn to
  // it. A separate resampling of the border used to leave the mesh
  // hanging in the air wherever the corner turned over a bag.
  const ax=w/2-edge*.31,ay=h/2-edge*.31
  const sag=(x:number,y:number)=>{
    const u=Math.max(0,Math.min(nx,(x/ax+1)*nx*.5)),v=Math.max(0,Math.min(ny,(y/ay+1)*ny*.5))
    const i=Math.min(nx-1,Math.floor(u)),j=Math.min(ny-1,Math.floor(v)),f=u-i,g=v-j
    return (z[j][i]*(1-f)+z[j][i+1]*f)*(1-g)+(z[j+1][i]*(1-f)+z[j+1][i+1]*f)*g
  }
  b.at(at,()=>{
    const span=2*(ax+ay),count=Math.round(span/.098)
    for(const s of sides)for(let i=1;i<count;i++){
      const c=(i/count-.5)*span
      const lo=Math.max(-ax,s*c-ay),hi=Math.min(ax,s*c+ay)
      if(hi-lo<.05)continue
      const n=Math.max(3,Math.ceil((hi-lo)/.012))
      const path=thin(Array.from({length:n+1},(_,k)=>{
        const x=lo+(hi-lo)*k/n,y=c-s*x
        const f=Math.min(1,k*.25,(n-k)*.25)
        return new Vector3(x+f*.004*Math.sin(14*y),y+f*.004*Math.cos(13*x),sag(x,y)+.002+f*.0014*s)
      }),.0028)
      b.loft(path.map((p,k)=>{
        const t=path[Math.min(path.length-1,k+1)].clone().sub(path[Math.max(0,k-1)]).normalize()
        const u=new Vector3(-t.y,t.x,0).normalize(),v=new Vector3().crossVectors(t,u)
        return [0,1,2].map(e=>p.clone().addScaledVector(u,.0021*Math.cos(TAU*e/3)).addScaledVector(v,.0021*Math.sin(TAU*e/3)).toArray() as XYZ)
      }),0xddd8c8,'soft')
    }
    for(const s of sides){
      const run=(n:number,f:(t:number)=>[number,number])=>Array.from({length:n+1},(_,i):XYZ=>{const [x,y]=f(i/n-.5);return [x,y,sag(x,y)+.002]})
      band(b,run(nx,t=>[2*ax*t,s*ay]),edge,0xd8d2bf,[0,1,0],nx,'soft',true)
      band(b,run(ny,t=>[s*ax,2*ay*t]),edge,0xd8d2bf,[1,0,0],ny,'soft',true)
      for(const k of sides){
        const x=s*ax,y=k*ay
        b.box([x,y,.021],[.035,.035,.013],0xcfc8b3,'soft')
        b.disc([x,y,.013],.009,.034,m.nickel,'metal',10)
        b.detail(()=>pin(b,x,y,.03,.005,m.iron))
      }
    }
  })
}

// Foam packing cut to protect a returned unit.
export function foam(b:Build,at:XYZ,size:XYZ,tint:Paint=0xd9d2b4,turn=0){
  const [w,h,d]=size
  b.at(at,()=>{
    b.box([0,0,d*.3],[w,h,d*.6],tint,'soft',.006)
    for(const s of sides){
      b.box([s*w*.36,0,d*.8],[w*.28,h,d*.4],tint,'soft',.006)
      b.box([0,s*h*.38,d*.77],[w*.45,h*.24,d*.34],tint,'soft',.006)
    }
    b.box([0,0,d*.61],[w*.4,h*.48,.0064],0x9a937b,'soft')
  },[0,0,turn])
}
