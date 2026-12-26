import {CircleGeometry,Matrix4,Shape,Vector2} from 'three'
import {Build,Random,TAU,type XYZ} from '../mesh'
import {sleepRestraint} from '../quarters'
import {cover,metal as m} from './mechanical'
import {annulus,ringBolts,turned} from './rings'
import {polygon,stamp} from './punch'
import {sheet} from './flexible'
import {roundRect} from './shell'
import {pen} from './stationery'
import {line} from './lines'
import {bezel,caption,clip,extrusion,page,paper,plate,pull,screw,screen,slab,sm,strap} from './zvezda-parts'

const sides=[-1,1]
export const doorWidth=.66,doorHeight=1.66
// Towards the forward edge of the bay, clear of the lockers that stand
// against the aft bulkhead.
export const doorOffset=.155
const front=.158

// Snapshots the crew stick up at home. All of them are places.
export function picture(i:number){
  return paper('Zvezda snapshot '+i,230,160,g=>{
    const r=new Random(4417+i*97)
    const grad=(y0:number,y1:number,a:string,c:string)=>{
      const q=g.createLinearGradient(0,y0,0,y1);q.addColorStop(0,a);q.addColorStop(1,c);g.fillStyle=q;g.fillRect(0,y0,230,y1-y0)
    }
    if(i===0){ // Birches by a lake in September
      grad(0,82,'#7fa6c6','#dbe3dd');grad(82,160,'#5c7f95','#2e4d5b')
      g.fillStyle='#6d6b3a';g.beginPath();g.moveTo(0,84)
      for(let x=0;x<=230;x+=6)g.lineTo(x,70+7*Math.sin(x*.05)+r.range(-4,4))
      g.lineTo(230,86);g.lineTo(0,86);g.fill()
      for(let k=0;k<900;k++){g.fillStyle=r.pick(['#d9a32b','#c67c21','#e5bd4a','#8d8a36']);g.fillRect(r.range(0,120)*r.f()**.5,r.range(8,92),3,2.4)}
      for(let k=0;k<6;k++){const x=9+k*17+r.range(-4,4);g.fillStyle='#e6e4db';g.fillRect(x,18,3.4,140);g.fillStyle='#3b3a36';for(let y=20;y<150;y+=r.range(6,15))g.fillRect(x,y,2.4,1.5)}
      g.fillStyle='#6f6330';g.fillRect(0,146,230,14)
    }else if(i===1){ // Night launch from the steppe
      grad(0,120,'#0e1a30','#5a4a4b');grad(120,160,'#3a2d22','#1b1614')
      const glow=g.createRadialGradient(118,112,2,118,112,72);glow.addColorStop(0,'#fff3cf');glow.addColorStop(.25,'#f3b252');glow.addColorStop(1,'#f3a24200')
      g.fillStyle=glow;g.fillRect(30,30,180,120)
      g.fillStyle='#e9e6dc';g.beginPath();g.moveTo(118,30);g.lineTo(122,40);g.lineTo(122,72);g.lineTo(127,90);g.lineTo(109,90);g.lineTo(114,72);g.lineTo(114,40);g.fill()
      g.fillStyle='#ffe9a9';g.beginPath();g.moveTo(110,90);g.lineTo(126,90);g.lineTo(119,122);g.fill()
      g.fillStyle='#171615';for(const x of [62,176]){g.fillRect(x,60,3,64);g.fillRect(x-6,60,15,3)}
      for(let k=0;k<50;k++){g.fillStyle='#ffffffaa';g.fillRect(r.range(0,230),r.range(0,60),1,1)}
    }else if(i===2){ // White-walled church above a river
      grad(0,90,'#9cc0dc','#e7ecec');grad(90,160,'#7f9d53','#4e6b34')
      g.fillStyle='#6d93ab';g.beginPath();g.moveTo(0,160);g.quadraticCurveTo(70,112,230,120);g.lineTo(230,138);g.quadraticCurveTo(120,132,60,160);g.fill()
      g.fillStyle='#f0eee6';g.fillRect(118,62,42,40);g.fillRect(133,38,13,30)
      g.fillStyle='#3c6a8f';g.beginPath();g.ellipse(139.5,35,9,10,0,0,TAU);g.fill();g.fillRect(138.6,17,1.8,12);g.fillRect(135,20,9,1.7)
      g.fillStyle='#7d8a4a';for(let k=0;k<34;k++){g.beginPath();g.arc(r.range(0,110),r.range(82,100),r.range(4,11),0,TAU);g.fill()}
      g.fillStyle='#4b4a44';for(let k=0;k<3;k++)g.fillRect(124+k*12,78,4,11)
    }else if(i===4){ // A crayon drawing sent up with the last cargo
      g.fillStyle='#f1ede0';g.fillRect(0,0,230,160)
      const line=(c:string,w:number,p:number[][])=>{g.strokeStyle=c;g.lineWidth=w;g.lineJoin='round';g.beginPath();p.forEach(([x,y],k)=>k?g.lineTo(x+r.range(-1,1),y+r.range(-1,1)):g.moveTo(x,y));g.stroke()}
      for(let k=0;k<26;k++)line('#6fa8d6',3,[[8,12+k*2.1],[r.range(150,224),12+k*2.2]])
      for(let k=0;k<22;k++)line('#58a04c',4,[[6+k*10,152],[12+k*10,r.range(116,128)]])
      g.fillStyle='#f0b92c';g.beginPath();g.arc(38,40,15,0,TAU);g.fill()
      for(let k=0;k<9;k++){const a=k*TAU/9;line('#f0a21f',3,[[38+19*Math.cos(a),40+19*Math.sin(a)],[38+29*Math.cos(a),40+29*Math.sin(a)]])}
      g.fillStyle='#e8e6ea';g.beginPath();g.moveTo(120,24);g.lineTo(136,52);g.lineTo(136,104);g.lineTo(104,104);g.lineTo(104,52);g.fill()
      line('#c8382c',4,[[120,24],[136,52],[136,104],[104,104],[104,52],[120,24]]);line('#c8382c',4,[[104,84],[90,108],[104,104]]);line('#c8382c',4,[[136,84],[150,108],[136,104]])
      line('#2f62b0',4,[[128,64],[125,71],[118,73],[112,68],[113,60],[120,56],[127,59],[128,64]])
      for(let k=0;k<7;k++)line(k%2?'#ee7a1f':'#f2c431',4,[[107+k*4.4,108],[105+k*5,r.range(120,136)]])
      line('#7a4a2b',5,[[196,128],[196,92]]);line('#7a4a2b',4,[[184,150],[196,128],[208,150]]);line('#c44a86',5,[[182,96],[196,106],[212,94]])
      g.strokeStyle='#d99a6c';g.lineWidth=5;g.beginPath();g.arc(196,82,9,0,TAU);g.stroke()
      g.fillStyle='#4a3b8f';g.font='bold 21px Helvetica';g.save();g.rotate(-.05);g.fillText('ПАПЕ',150,44);g.restore()
    }else if(i===5){ // River delta fanning into a shallow sea
      grad(0,160,'#8b7657','#75694c')
      for(let k=0;k<700;k++){g.fillStyle=r.pick(['#7f6f50','#98866a','#66664a','#a8987c']);g.fillRect(r.range(0,230),r.range(0,112),r.range(2,9),2)}
      const sea=g.createLinearGradient(0,92,0,160);sea.addColorStop(0,'#6d7f72');sea.addColorStop(1,'#1f3f58');g.fillStyle=sea
      g.beginPath();g.moveTo(0,122);for(let x=0;x<=230;x+=7)g.lineTo(x,112-18*Math.sin(x*.0137)+r.range(-4,4));g.lineTo(230,160);g.lineTo(0,160);g.fill()
      const run=(x:number,y:number,a:number,w:number)=>{for(let q=0;q<34&&y<124;q++){
        const u=x+Math.sin(a)*5,v=y+Math.cos(a)*5;g.strokeStyle='#4d6046';g.lineWidth=w+3;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();g.strokeStyle='#27414c';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
        x=u;y=v;a=a*.93+r.range(-.24,.24);if(w>1&&r.f()<.24)run(x,y,a+r.range(.3,.7)*(r.f()<.5?-1:1),w*.72)}}
      run(96,0,.2,4.6);run(104,30,.55,2.6);run(100,28,-.45,2.6)
    }else if(i===6){ // Coral ring in open ocean, clouds and their shadows
      grad(0,160,'#123c68','#0d2f57')
      g.save();g.translate(118,84);g.rotate(-.3)
      for(const [w,c] of [[24,'#1f6f8f'],[15,'#46a8ab'],[6,'#d8d0ab']] as const){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let q=0;q<=40;q++){const a=q/40*TAU,k=1+.07*Math.sin(a*3+1)+.05*Math.sin(a*7);g.lineTo(62*k*Math.cos(a),36*k*Math.sin(a))}g.stroke()}
      g.fillStyle='#2c8394';g.beginPath();g.ellipse(0,0,50,26,0,0,TAU);g.fill();g.restore()
      g.fillStyle='#4f7a4a';for(const a of [.4,1.1,2.5,3.6,4.9])g.fillRect(118+58*Math.cos(a),82+34*Math.sin(a),11,3.5)
      // Trade-wind cumulus, strung out in rows
      const puffs=Array.from({length:240},()=>{const row=Math.floor(r.range(0,6)),x=r.range(-8,238);return [x,12+row*30+x*.12-14+r.range(-5,5)*r.f(),r.range(.6,2.6),r.range(1,2.6)]})
      for(const [d,c] of [[3,'#06203f66'],[0,'#e4eaeec0']] as const)for(const [x,y,q,k] of puffs){g.fillStyle=c;g.beginPath();g.ellipse(x+d,y+d,q*k,q,-.1,0,TAU);g.fill()}
    }else if(i===7){ // Winter evening in a village
      grad(0,100,'#33436b','#c98f8d');grad(94,160,'#b9c3d8','#e2e6ee')
      g.fillStyle='#2b3a45';for(let k=0;k<26;k++){const x=k*9.4,y=r.range(52,72);g.beginPath();g.moveTo(x,y);g.lineTo(x+8,100);g.lineTo(x-8,100);g.fill()}
      for(const [x,s] of [[46,1],[120,1.25],[186,.9]]){
        g.fillStyle='#4e372a';g.fillRect(x-20*s,96-6*s,40*s,24*s);g.fillStyle='#eef0f4';g.beginPath();g.moveTo(x-26*s,92-4*s);g.lineTo(x,70-10*s);g.lineTo(x+26*s,92-4*s);g.fill()
        g.fillStyle='#f6c65c';for(const q of [-9,5])g.fillRect(x+q*s,98-2*s,6*s,8*s)
        g.strokeStyle='#d9d7df';g.lineWidth=3;g.beginPath();g.moveTo(x+12*s,72-6*s);g.quadraticCurveTo(x+18*s,54,x+12*s,38);g.stroke()
      }
      for(let k=0;k<120;k++){g.fillStyle='#ffffffcc';g.fillRect(r.range(0,230),r.range(0,160),1.6,1.6)}
    }else{ // Snow peaks at first light
      grad(0,110,'#3d5c86','#e8b79d')
      for(let k=0;k<3;k++){
        g.fillStyle=['#8d97ab','#66748c','#38445a'][k];g.beginPath();g.moveTo(0,160)
        for(let x=0;x<=230;x+=9)g.lineTo(x,62+k*24-34*Math.abs(Math.sin(x*.021+k*1.9))+r.range(-6,6));g.lineTo(230,160);g.fill()
      }
      g.fillStyle='#f3e6dc';for(let k=0;k<44;k++)g.fillRect(r.range(10,220),r.range(34,64),r.range(4,14),2)
    }
    g.strokeStyle='#f4f2ea';g.lineWidth=9;g.strokeRect(2,2,226,156)
  })
}

const fabric='soft' as const
// Padded door leaf bound in rubber, facing +Z with its face at z=0. The
// hinge is on local +X or -X.
export function leaf(b:Build,p:XYZ,w:number,h:number,hinge:number,inner=false,grille=true){
  b.at(p,()=>{
    const ring=(k:number,z:number)=>roundRect(w-2*k,h-2*k,Math.max(.002,.092-k),z,8)
    b.loft([ring(.001,-.05),ring(0,-.045),ring(0,-.007),ring(.003,-.0015),ring(.012,-.001)],0x55554f,'rubber')
    const cloth=inner?0xc9bfa6:sm.cloth
    b.loft([ring(.0115,-.004),ring(.0125,.002),ring(.016,.0052),ring(.022,.0065)],cloth,fabric)
    stamp(b,polygon(ring(.022,0)),.0065,0,cloth,fabric)
    // Lock escutcheon with a turned knob recessed into it.
    const x=-hinge*(w*.5-.055)
    slab(b,[x,-.03,.0098],.066,.082,.009,.006,0x232424,'rubber',3)
    annulus(b,[x,-.03,.0135],.027,.0215,.006,m.silver,'machined',28)
    b.disc([x,-.03,.0095],.021,.006,m.nickel,'machined',28)
    b.box([x,-.03,.0145],[.036,.0092,.009],m.silver,'metal',.003)
    b.detail(()=>{
      for(const s of sides)for(const t of sides)screw(b,x+s*.025,-.03+t*.033,.0098,.0034)
      b.rod([x,-.03,.019],[x+.012,-.03,.0193],.0011,m.gun,'metal',6)
    })
    for(const y of [-h*.33,h*.33]){
      const u=hinge*(w*.5-.019)
      cover(b,[u,y,.0092],.037,.082,.004,0xa3a39c,'metal',.004)
      b.rod([hinge*(w*.5+.004),y-.036,.004],[hinge*(w*.5+.004),y+.036,.004],.0062,m.nickel,'metal',12)
      cover(b,[hinge*(w*.5+.027),y,-.003],.034,.082,.004,0xa3a39c,'metal',.004)
      b.detail(()=>{
        for(const t of [-.027,0,.027]){
          screw(b,u-hinge*.004,y+t,.0092,.0042)
          screw(b,hinge*(w*.5+.03),y+t,-.003,.0042)
          b.rod([hinge*(w*.5+.004),y+t-.0011,.004],[hinge*(w*.5+.004),y+t+.0011,.004],.0068,m.iron,'metal',12)
        }
      })
    }
    if(grille)b.at([0,-h*.5+.115,.0065],()=>{
      const W=w*.66,H=.066
      bezel(b,[0,0,.008],W,H,.028,.012,.009,0xa7a9a5,'metal',6)
      slab(b,[0,0,.0016],W-.018,H-.018,.02,.0008,0xa8611f,'soft',5,.0003)
      b.detail(()=>{
        for(let i=-13;i<=13;i++)for(const s of sides)
          b.rod([i*W*.032-s*.011,-H*.36,.0024],[i*W*.032+s*.011,H*.36,.0024],.0006,0x5f3310,'metal',4)
        for(let i=-3;i<=3;i++)for(const s of sides)screw(b,i*W*.13,s*(H*.5-.006),.008,.0025)
        for(const s of sides)screw(b,s*(W*.5-.006),0,.008,.0025)
      })
    })
  })
}

// Black anodized door case with the sealing lip the leaf closes on.
function casing(b:Build,x:number,z:number){
  const W=doorWidth+.066,H=doorHeight+.066
  bezel(b,[x,0,z],W,H,.12,.04,.03,0x2b2927,'anodized',8)
  bezel(b,[x,0,z+.004],doorWidth+.004,doorHeight+.004,.092,.011,.02,0x191918,'rubber',8)
  b.detail(()=>{
    for(const s of sides){
      for(let j=-7;j<=7;j++)screw(b,x+s*(W*.5-.0135),j*.098,z,.0036)
      for(let j=-3;j<=3;j++)screw(b,x+j*.075,s*(H*.5-.0135),z,.0036)
    }
  })
}

function surround(b:Build,w:number,x:number,starboard:boolean,n:number){
  for(const s of sides)screen(b,[x,s*.99,.096],.56,.17,n+s,sm.pleat)
  plate(b,x+.255*(starboard?1:-1),.866,.096,n,starboard)
  for(const s of sides)for(const y of [-.62,.1,.66])pull(b,s*(w*.5-.028),y,.096,0,.9)
}

// Four apricots saved from the last fresh food in a zip bag.
function fruitBag(b:Build,p:XYZ){
  b.at(p,()=>{
    const skin=(sign:number)=>(u:number,v:number):XYZ=>{
      const x=u*2-1,y=v*2-1,e=(1-x**6)*(1-y**6)
      return [x*.078+.002*Math.sin(y*9),y*.092,.018+sign*(.001+(sign>0?.0215:.0155)*Math.max(0,e)**.6*(.86-.26*y))+.0016*Math.sin(x*17+y*9)*e]
    }
    sheet(b,9,9,skin(1),0xe6ecea,'film')
    sheet(b,9,9,skin(-1),0xe6ecea,'film')
    for(const [i,[x,y]] of [[-.034,-.052],[.018,-.055],[-.008,-.012],[.042,-.012]].entries())
      // Soft skin with the seam that runs from the stalk.
      b.at([x,y,.0175],()=>sheet(b,18,12,(u,v)=>{
        const a=TAU*u,q=Math.PI*v,seam=1-.1*Math.exp(-(((u-.5)/.045)**2))*Math.sin(q)
        return [.0222*Math.sin(q)*Math.sin(a)*seam,-.0215*Math.cos(q),-.0148*Math.sin(q)*Math.cos(a)*seam]
      },[0xc25a10,0xcf6c14,0xb84c0c,0xc8640f][i],'soft',undefined,true),[0,.5-i*.4,i*1.3-1])
    b.box([0,.094,.018],[.156,.007,.0032],0x9fc2cf,'polymer')
    clip(b,[-.01,.108,.018],0)
  })
}

export function closedCabin(b:Build,w:number,h:number,side:number){
  const x=-side*doorOffset
  b.fitting('Crew cabin',[0,0,0],w,h,()=>{
    b.box([0,0,.017],[w-.013,h-.004,.045],0x6d6a58,'metal')
    b.box([0,0,.066],[w-.02,h-.014,.06],sm.cloth,'soft',.012)
    casing(b,x,.112)
    leaf(b,[x,0,front-.0065],doorWidth,doorHeight,side)
    surround(b,w,x,true,235)
    b.at([x,0,front],()=>{
      caption(b,[-.02,.545,0],.17,.042,'КАЮТА  '+(side>0?1:2),'dark')
      badge(b,[.165,.61,.0014],.044)
      fruitBag(b,[-.13,.27,0])
      page(b,[.128,.31,.001],.15,.104,-.06,picture(4),.006,2)
      b.detail(()=>{
        pen(b,[.225,.13,.006],m.black,-Math.PI/2+.05)
        b.box([.225,.13,.0025],[.013,.05,.005],m.tape,'soft')
      })
    })
    // Rail between the door and the galley.
    extrusion(b,[-side*(w*.5-.04),.04,.17],1.7,true,.05)
  })
}

function badge(b:Build,p:XYZ,r:number){
  const disc=new CircleGeometry(r,30)
  b.piece(disc,new Matrix4().makeTranslation(...p),0xffffff,'print',crest())
  b.at(p,()=>b.hoop([0,0,0],r,.0014,0xb58c3c,'soft',30))
}
function crest(){
  return paper('Zvezda cabin crest',190,190,g=>{
    g.fillStyle='#b9ab86';g.fillRect(0,0,190,190)
    g.fillStyle='#17284a';g.beginPath();g.arc(95,95,90,0,TAU);g.fill()
    g.lineWidth=7;g.strokeStyle='#c69b45';g.beginPath();g.arc(95,95,86,0,TAU);g.stroke()
    g.fillStyle='#3f7fb1';g.beginPath();g.arc(95,190,96,Math.PI*1.12,Math.PI*1.88);g.lineTo(95,190);g.fill()
    g.lineWidth=3;g.strokeStyle='#e9e5d6';g.beginPath();g.ellipse(95,100,68,22,-.42,0,TAU);g.stroke()
    g.fillStyle='#e8c65b';g.beginPath()
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?9:23;g.lineTo(95+r*Math.cos(a),70+r*Math.sin(a))}
    g.fill()
    g.fillStyle='#f0ede2';g.font='bold 22px Helvetica';g.textAlign='center';g.fillText('ЗВЕЗДА',95,150)
  })
}

// Leaf swung right round and held flat against the neighbouring panel.
export function foldedDoor(b:Build,x:number,side:number,draw:()=>void){
  leaf(b,[x,0,.128],doorWidth,doorHeight,side,true,true)
  b.at([x,0,.1345],draw)
}

const hull=(y:number)=>1.27-Math.sqrt(1.93**2-y*y)
function porthole(b:Build,x:number,y:number){
  b.at([x,y,hull(y)+.04],()=>{
    turned(b,[0,0,0],[[.182,-.06],[.18,-.03],[.176,-.03],[.176,.01],[.168,.022],[.139,.026],[.133,.02],[.133,-.05],[.182,-.05]],0x8c989e,'paint',48)
    turned(b,[0,0,0],[[.134,-.03],[.134,.016],[.128,.021],[.118,.021],[.114,.012],[.114,-.05]],m.silver,'metal',48)
    ringBolts(b,[0,0,.021],.1235,16,.0035)
    b.detail(()=>{for(let i=0;i<6;i++){const a=TAU*(i+.3)/6;b.disc([Math.cos(a)*.154,Math.sin(a)*.154,.0255],.006,.004,m.silver,'metal',8)}})
    turned(b,[0,0,0],[[.115,-.055],[.115,-.004],[.108,-.012],[.083,-.022],[.08,-.055]],0x131415,'rubber',48)
    for(let i=0;i<16;i++){const a=TAU*i/16;b.at([Math.cos(a)*.096,Math.sin(a)*.096,-.0125],()=>b.box([0,0,0],[.021,.0024,.0015],m.ceramic,'paint'),[0,.36,a])}
    b.disc([0,0,-.032],.0835,.003,0x0b1118,'visor',40)
    // Hinged protective cover, stowed to one side on its thumb nut.
    b.box([.15,.045,.026],[.034,.028,.014],0x9aa09c,'metal',.003)
    b.disc([.15,.045,.037],.0155,.01,0xa58e58,'machined',22)
  },[Math.asin(y/1.93),0,0])
}

function net(b:Build,p:XYZ,w:number,h:number,d:number,color:number,step=.034){
  b.at(p,()=>{
    const f=(u:number,v:number):XYZ=>[(u-.5)*w,(v-.5)*h,d*Math.sin(Math.PI*(.06+.88*u))**.5*(1-.35*v)+.004*Math.sin(u*19+v*11)]
    b.detail(()=>{
      const n=Math.round((w+h)/step)
      for(let i=1;i<n;i++)for(const s of sides){
        const c=(i/n)*(w+h),pts:XYZ[]=[]
        for(let j=0;j<=6;j++){
          const u0=Math.max(0,c-h)/w,u1=Math.min(w,c)/w,u=u0+(u1-u0)*j/6,v=(c-u*w)/h
          pts.push(f(s>0?u:1-u,Math.min(1,Math.max(0,v))))
        }
        b.cable(pts,.0009,color,'soft',6,3)
      }
    })
    b.cable(Array.from({length:12},(_,i)=>f(i/11,1)),.0045,color,'soft',14,7)
    b.cable(Array.from({length:12},(_,i)=>f(i/11,0)),.0035,color,'soft',14,7)
  })
}

// Cabin seen through its open doorway. The back wall follows the hull,
// the sleeping bag hangs along the aft half and the desk folds down from
// the forward partition beside the porthole.
export function openCabin(b:Build,w:number,h:number,side:number){
  const x0=-side*doorOffset
  b.fitting('Crew cabin',[0,0,0],w,h,()=>{
    const wall=new Shape([[-w/2+.006,-h/2+.002],[w/2-.006,-h/2+.002],[w/2-.006,h/2-.002],[-w/2+.006,h/2-.002]].map(([x,y])=>new Vector2(x,y)))
    wall.holes.push(new Shape(roundRect(doorWidth+.02,doorHeight+.02,.1,0,8).map(([x,y])=>new Vector2(x+x0,y)).reverse()))
    stamp(b,wall,.096,0,sm.cloth,'soft')
    b.strip(([[-w/2+.006,-h/2+.002],[w/2-.006,-h/2+.002],[w/2-.006,h/2-.002],[-w/2+.006,h/2-.002]] as const).map(([x,y]):XYZ=>[x,y,-.06]),
      ([[-w/2+.006,-h/2+.002],[w/2-.006,-h/2+.002],[w/2-.006,h/2-.002],[-w/2+.006,h/2-.002]] as const).map(([x,y]):XYZ=>[x,y,.096]),0x6d6a58,'metal')
    casing(b,x0,.112)
    b.strip(roundRect(doorWidth-.016,doorHeight-.016,.085,.105,8).map(([x,y,z])=>[x+x0,y,z]),
      roundRect(doorWidth-.016,doorHeight-.016,.085,-.055,8).map(([x,y,z])=>[x+x0,y,z]),0x2b2927,'anodized')
    surround(b,w,x0,false,135)
    const L=w*.5-.018,top=1.07,wine=0x85706c,cloth=0xc6bca3
    const lift=Array.from({length:19},(_,i)=>-top+2*top*i/18)
    b.lining(lift.map(y=>Array.from({length:15},(_,i):XYZ=>[-L+2*L*i/14,y,hull(y)])),cloth,'soft',{open:true})
    for(const y of [-.42,.12,.84])b.cable([-1,0,1].map((t):XYZ=>[t*(L-.004),y,hull(y)+.001]),.0035,0xa89e84,'soft',6,5)
    for(const s of sides){
      b.lining(lift.map(y=>[0,.5,1].map((t):XYZ=>{
        const z=hull(y)*(s>0?1-t:t)-.055*(s>0?t:1-t);return [s*L,y,z]
      })),wine,'soft',{open:true})
      b.lining([0,.5,1].map(t=>[0,.25,.5,.75,1].map((u):XYZ=>{
        const z=hull(top)*(s>0?1-t:t)-.055*(s>0?t:1-t);return [-L+2*L*u,s*top,z]
      })),wine,'soft',{open:true})
    }
    // Inside face of the front partition around the opening.
    stamp(b,wall,-.055,0,wine,'soft')
    b.at([side*.235,-.02,-.43],()=>sleepRestraint(b,new Random(773),0xb7a88e,28,62))
    porthole(b,x0+.115,.3)
    // Strip lamp over the doorway side of the ceiling.
    b.box([x0,top-.028,-.29],[.44,.05,.085],0xb9b8ad,'paint',.008)
    b.at([x0,top-.055,-.29],()=>{
      b.box([0,0,0],[.36,.007,.054],0xfff4e2,'lamp')
      b.at([0,-.006,0],()=>b.diffuser([0,0,0],.34,.05,.72,[1,.93,.83]),[Math.PI/2,0,0])
      b.detail(()=>caption(b,[.0,.026,.0425],.12,.014,'СД1-7','foil'))
    })
    // Folding desk with a log book, a lamp and a tethered pencil.
    const dx=x0+.255
    b.box([dx,-.235,-.33],[.23,.016,.3],0x9a9d92,'paint',.004)
    b.box([dx,-.235,-.176],[.232,.022,.012],0x3a3a36,'rubber',.003)
    for(const z of [-.24,-.42])b.rod([dx+.1,-.24,z],[L*-side,-.42,z],.006,m.nickel,'metal',8)
    b.at([dx-.01,-.2265,-.31],()=>{
      b.box([0,0,.006],[.15,.205,.011],0x2f4d6e,'polymer',.003)
      b.box([.003,0,.0125],[.142,.197,.004],0xeae6d9,'soft')
      b.decal([.003,0,.0149],.138,.193,logPage())
      pen(b,[.03,-.03,.021],0x1d4c84,.9)
      strap(b,[-.075,.07,.0155],[.081,.07,.0155],.014,0x2a2c2d,.002,0)
    },[-Math.PI/2,0,0])
    line(b,[[-side*(L-.004),.02,-.2],[-side*(L-.05),.04,-.22],[-side*(L-.1),-.05,-.23],[-side*(L-.12),-.12,-.27]],.006,{jacket:'metal'})
    b.at([-side*(L-.12),-.125,-.275],()=>{
      turned(b,[0,0,0],[[.012,-.02],[.014,.0],[.03,.034],[.031,.036],[.027,.036],[.012,.006],[0,.005]],0x3f4f5a,'anodized',22)
      b.sphere([0,0,.02],[.011,.011,.011],0xf6eedb,'polymer')
    },[Math.PI/2.6,0,0])
    // Snapshots, badges and family drawings round the window.
    const at=(x:number,y:number,run:()=>void)=>b.at([x,y,hull(y)+.002],run,[Math.asin(y/1.93),0,0])
    for(const [i,x,y,a] of [[7,.05,.625,-.07],[3,.19,.59,.05]])at(x0+x,y,()=>page(b,[0,0,0],.115,.08,a,picture(i),.004,i))
    at(x0+.01,.51,()=>caption(b,[0,0,0],.086,.026,'БОРТИНЖЕНЕР','dark'))
    at(x0+.275,.67,()=>badge(b,[0,0,.0016],.036))
    at(x0-.03,.4,()=>plate(b,0,0,0,443,false,.06))
    // Clothing held in a net below the desk, slippers and a kit bag.
    const r=new Random(62)
    for(const [x,y,c] of [[.19,-.62,0x2d4d7c],[.29,-.68,0x8d9496],[.12,-.72,0xb9b2a0],[.25,-.79,0x3b5a49],[.13,-.85,0x9c4a33]])
      b.at([x0+x,y,hull(y)+.075],()=>b.box([0,0,0],[.2,.105,.12],c,'soft',.034),[r.range(-.1,.1),0,r.range(-.25,.25)])
    net(b,[x0+.19,-.74,hull(-.74)+.03],.36,.36,.14,0xe2ded0)
    line(b,[[x0+.33,.9,-.06-.02],[x0+.31,.55,-.09],[x0+.33,.1,-.08],[x0+.335,-.13,-.13],[x0+.33,-.205,-.19],[x0+.325,-.218,-.225]],.0045,{jacket:'insulation',color:0xe5e2d6})
    b.box([x0+.324,-.2195,-.247],[.018,.013,.042],0x2a2c2e,'polymer',.003)
    // Curtain gathered at the aft jamb, tied back with a cord.
    b.loft(Array.from({length:14},(_,j)=>{
      const y=-.79+1.58*j/13,tie=1-.42*Math.exp(-(((y+.05)/.16)**2))
      return Array.from({length:30},(_,i):XYZ=>{
        const a=TAU*i/30,k=1+.3*Math.sin(a*6+y*2.1)
        return [x0+side*(doorWidth*.5+.012)+Math.cos(a)*.036*k*tie,y,-.1+Math.sin(a)*.032*k*tie]
      })
    }).reverse(),0x6c7a5c,'soft')
  })
}

function logPage(){
  return paper('Zvezda cabin log',276,386,g=>{
    g.fillStyle='#f3f0e4';g.fillRect(0,0,276,386)
    g.strokeStyle='#8fa9bb';g.lineWidth=1
    for(let y=40;y<380;y+=18){g.beginPath();g.moveTo(8,y);g.lineTo(268,y);g.stroke()}
    g.strokeStyle='#c4776a';g.beginPath();g.moveTo(38,0);g.lineTo(38,386);g.stroke()
    g.fillStyle='#22407a';g.font='italic 16px Georgia'
    const text=['24 декабря, четверг','','07:10  подъём, завтрак','08:30  замена фильтров ПФ-2','10:00  велоэргометр, 60 мин','12:15  съёмка Каспия, облачно','13:00  обед','14:20  связь с ЦУП','15:00  инвентаризация, п. 445','17:40  дорожка БД-2','19:30  ужин в СМ','21:00  письмо домой','','Полярное сияние над','Канадой — очень яркое.']
    for(const [i,t] of text.entries())g.fillText(t,46,35+i*18+18*Math.floor(i/15),222)
  })
}
