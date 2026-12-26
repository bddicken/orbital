import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
import {cover,metal as m,screw} from './mechanical'
import {polygon,stamp} from './punch'
import {turned} from './rings'
import {pad,webbing} from './restraints'
import {sheet} from './flexible'
import {line} from './lines'
import {crewPatch} from './patches'
import {headset} from './headset'
import {page} from './papers'
import {printed} from './node-panel'
import {script,sew,write,type Trace} from './thread'

const pair=[-1,1]

/** Quilted acoustic cloth: square pillows between lines of stitching.
 * A door leaf is a model of its own, without a separate close-up part. */
export function quilt(b:Build,at:XYZ,w:number,h:number,columns:number,rows:number,puff:number,tint:Paint,flip=false,leaf=false){
  const k=5
  const face=(u:number,v:number):XYZ=>{
    const s=Math.abs(Math.sin(Math.PI*u*columns)),t=Math.abs(Math.sin(Math.PI*v*rows))
    const edge=Math.min(1,18*Math.min(u,1-u,v,1-v))
    // Even the seams stay clear of the backing, whose shadow would show.
    const z=.003+puff*(.12+.88*Math.pow(s*t,.42))*edge+.0007*Math.sin(61*u+37*v)*edge
    return [(u-.5)*w,(v-.5)*h,z]
  }
  b.at(at,()=>{
    sheet(b,columns*k,rows*k,face,tint,'canvas')
    const seam=(path:XYZ[])=>b.cable(path,.0009,0xb6b3a6,'soft',path.length-1,3)
    const seams=()=>{
      for(let i=1;i<columns;i++)seam(Array.from({length:rows+1},(_,j)=>{const p=face(i/columns,Math.min(.996,Math.max(.004,j/rows)));return [p[0],p[1],p[2]+.0006]}))
      for(let j=1;j<rows;j++)seam(Array.from({length:columns+1},(_,i)=>{const p=face(Math.min(.996,Math.max(.004,i/columns)),j/rows);return [p[0],p[1],p[2]+.0006]}))
    }
    if(leaf)seams()
    else b.detail(seams)
  },flip?[0,Math.PI,0]:[0,0,0])
}

/** Rules for the sleep station, on a stiff card in a corner-screwed frame. */
export function doorCard(b:Build,p:XYZ,name:string){
  b.at(p,()=>{
    cover(b,[0,0,.005],.128,.2,.005,0xc9c7ba,'polymer',.007)
    cover(b,[0,0,.0063],.114,.186,.002,0xf0eee4,'polymer',.004)
    b.box([0,.076,.0067],[.106,.024,.0008],0x1f4f7d)
    b.detail(()=>{
      const y=.05
      write(b,[0,.076,.0072],Math.min(.0125,.098/script(name).width),name,0xf3f3ee,{lift:.0002,weight:.18})
      const lines=['SLEEP 2130 - 0600','KNOCK BEFORE ENTRY','LIGHTS DIM IN AISLE','KEEP AIR INLET CLEAR','ALARM: CHECK INSIDE']
      for(const [i,text] of lines.entries()){
        b.disc([-.049,y-i*.0245,.0065],.0024,.0008,i===4?0xb5382a:0x1f4f7d,'paint',8)
        const [a,c]=[text.slice(0,text.lastIndexOf(' ')),text.slice(text.lastIndexOf(' ')+1)]
        write(b,[-.043,y+.003-i*.0245,.0065],.0058,text.length>17?a:text,printed,{align:'left',lift:.0002})
        if(text.length>17)write(b,[-.043,y-.0065-i*.0245,.0065],.0058,c,printed,{align:'left',lift:.0002})
      }
      for(const s of pair)for(const t of pair)screw(b,s*.057,t*.093,.0052,.0026)
    })
  })
}

// Keepsakes on the pin board. Drawn by the same hand that draws the
// patches: a child's picture, a postcard and a list, different each time.
const art=(b:Build,z:(x:number,y:number)=>number,run:Trace,c:Paint,w=.0022)=>sew(b,[run],(x,y)=>[x,y,z(x,y)+.0005],w,.0003,c)
const ring=(x:number,y:number,r:number,n=14):Trace=>Array.from({length:n+1},(_,i)=>[x+r*Math.cos(TAU*i/n),y+r*Math.sin(TAU*i/n)])
function drawing(b:Build,p:XYZ,n:number,turn:number){
  page(b,p,.148,.112,{turn,curl:1},z=>{
    const go=(run:Trace,c:Paint,w?:number)=>art(b,z,run,c,w)
    const scribble=(x:number,y:number,w:number,h:number,c:Paint,k=9)=>go(Array.from({length:k*2},(_,i)=>[x+(i%2?w:0)+.002*Math.sin(i*5),y+h*i/(k*2)]),c,.0026)
    if(n%2===0){
      scribble(-.066,-.05,.13,.016,0x4f9a55,5);go(ring(.05,.034,.011),0xe5a92f,.004)
      for(let i=0;i<8;i++){const a=i*TAU/8;go([[.05+.015*Math.cos(a),.034+.015*Math.sin(a)],[.05+.022*Math.cos(a),.034+.022*Math.sin(a)]],0xe5a92f)}
      scribble(-.03,-.022,.026,.045,0xc8463a,12);go([[-.031,-.022],[-.031,.024],[-.017,.046],[-.003,.024],[-.003,-.022],[-.031,-.022]],0x2d3c66)
      go(ring(-.017,.012,.0056),0x3f86c4,.003);go([[-.031,-.008],[-.044,-.026],[-.031,-.022]],0x2d3c66);go([[-.003,-.008],[.01,-.026],[-.003,-.022]],0x2d3c66)
      go([[-.026,-.024],[-.017,-.042],[-.008,-.024]],0xe7842f,.004)
    }else{
      scribble(-.066,-.05,.13,.014,0x4f9a55,4);scribble(-.055,-.034,.046,.03,0xd9b263,8)
      go([[-.056,-.035],[-.056,-.003],[-.008,-.003],[-.008,-.035]],0x6b4530);go([[-.062,-.004],[-.032,.024],[-.002,-.004]],0xb5382a,.004)
      for(const [i,x] of [.02,.036,.052].entries()){const s=i===1?.75:1;go(ring(x,-.008*s-.002,.0052),0x3b4c7c);go([[x,-.014*s],[x,-.03]],0x3b4c7c);go([[x-.007,-.02],[x+.007,-.02]],0x3b4c7c);go([[x-.005,-.04],[x,-.03],[x+.005,-.04]],0x3b4c7c)}
      go(ring(.03,.036,.008),0xe5a92f,.0035);for(let i=0;i<4;i++)go(Array.from({length:12},(_,k)=>{const a=Math.PI*(1-k/11);return [-.03+(.05-.004*i)*Math.cos(a),.004+(.044-.004*i)*Math.sin(a)]}),[0xb5382a,0xe5a92f,0x4f9a55,0x3f86c4][i],.003)
    }
  })
}
function postcard(b:Build,p:XYZ,n:number,turn:number){
  page(b,p,.138,.094,{turn,tint:0xf4f2ea},()=>{
    const fill=(pts:[number,number][],c:Paint,z:number)=>stamp(b,polygon(pts),z,0,c,'paint')
    const w=.063,h=.041,z=.0034
    const sky=[0x8fc0dc,0xe9b27a,0x24375c,0xa8cfe0][n%4]
    fill([[-w,-h],[w,-h],[w,h],[-w,h]],sky,z)
    const disc=(x:number,y:number,r:number,c:Paint,k:number)=>fill(ring(x,y,r,18).slice(0,18) as [number,number][],c,k)
    if(n%4===0){disc(.036,.02,.009,0xf4e6b0,z+.0004);fill([[-w,-h],[-w,.004],[-.03,.026],[-.012,.008],[.014,.03],[.04,.002],[w,.012],[w,-h]],0x55708a,z+.0004)
      fill([[-.03,.026],[-.041,.016],[-.031,.018],[-.022,.017]],0xf2f3ef,z+.0008);fill([[.014,.03],[.003,.0205],[.014,.022],[.024,.019]],0xf2f3ef,z+.0008);fill([[-w,-h],[-w,-.012],[-.02,-.004],[.02,-.015],[w,-.006],[w,-h]],0x3e6b46,z+.0008)}
    if(n%4===1){disc(0,-.004,.015,0xf6e2a4,z+.0004);fill([[-w,-h],[-w,-.006],[w,-.006],[w,-h]],0x2f6d86,z+.0008);fill([[-w,-h],[-w,-.028],[.01,-.02],[w,-.034],[w,-h]],0xd9be8a,z+.0012)
      art(b,()=>z+.001,[[-.04,-.024],[-.036,.002],[-.03,.02]],0x5a402b,.003);for(const [x,y] of [[-.052,.014],[-.045,.03],[-.024,.032],[-.013,.018],[-.03,.036]])art(b,()=>z+.001,[[-.03,.02],[(x-.03)/2,(y+.024)/2+.004],[x,y]],0x3e6b46,.0035)}
    if(n%4===2){for(let i=0;i<9;i++){const x=-w+.014*i,t=.004+.026*Math.abs(Math.sin(i*2.3+1));fill([[x,-h],[x+.0125,-h],[x+.0125,t-.02],[x,t-.02]],i%2?0x101a30:0x18243f,z+.0004+.0004*(i%2))
      for(let k=0;k<5;k++)if((i*3+k*5)%4)fill([[x+.003,-.036+k*.007],[x+.006,-.036+k*.007],[x+.006,-.033+k*.007],[x+.003,-.033+k*.007]],0xf0c86a,z+.0012)};disc(.042,.026,.007,0xf1ecd8,z+.0004)}
    if(n%4===3){fill([[-w,-h],[-w,-.01],[-.02,.002],[.03,-.008],[w,.004],[w,-h]],0x7fa463,z+.0004);fill([[-.012,-.022],[.012,-.022],[.009,.018],[-.009,.018]],0xf1efe6,z+.0008);fill([[-.0095,.018],[.0095,.018],[0,.028]],0xb5382a,z+.0008)
      for(let i=0;i<4;i++){const a=.5+i*TAU/4;art(b,()=>z+.0013,[[.002*Math.cos(a),.015+.002*Math.sin(a)],[.027*Math.cos(a),.015+.027*Math.sin(a)]],0x5c4a3a,.0034)}}
  })
}
function list(b:Build,p:XYZ,n:number,turn:number){
  page(b,p,.1,.136,{turn,curl:1.2,tint:n%2?0xf5e79f:0xf1eee3},z=>{
    const title=['TODAY','HOME CALLS','MOVIES','PACK LIST'][n%4]
    const items=[['EXERCISE 0730','FIX MWA LIGHT','PHOTO: ETNA','CALL MOM'],['MUM  SUN 1400','LENA  TUE 1910','ANTON  FRI 2030','DR HOLT  0900'],
      ['SUBMARINE','THE LONG WAY','PAPER MOONS','DUST ROAD'],['SOCKS X4','FILM CARDS','SMALL GLOBE','LETTERS']][n%4]
    const put=(x:number,y:number,h:number,text:string,c:Paint)=>write(b,[x,y,.0009],h,text,c,{over:z,align:'left',weight:.12,slant:.6,lift:.0002})
    put(-.039,.048,.0098,title,0x1f4f7d)
    for(const [i,text] of items.entries()){
      const y=.026-i*.022
      put(-.031,y,.0062,text,0x272a31)
      art(b,z,[[-.041,y-.003],[-.041,y+.003],[-.035,y+.003],[-.035,y-.003],[-.041,y-.003]],0x272a31,.0008)
      if(i<2+n%2)art(b,z,[[-.0405,y+.001],[-.038,y-.003],[-.032,y+.006]],0xb5382a,.0014)
    }
  })
}
export function pinBoard(b:Build,n:number){
  const spots:[number,number,number][]=[[-.17,.09,.05],[.02,.1,-.04],[.19,-.02,.06],[-.13,-.1,-.03]]
  const at=(i:number):[XYZ,number]=>{const [x,y,t]=spots[(i+n)%4];return [[x*1.02,y,.004],t+.03*Math.sin(i*3+n)]}
  drawing(b,...(([p,t])=>[p,n,t] as const)(at(0)))
  postcard(b,...(([p,t])=>[p,n,t] as const)(at(1)))
  list(b,...(([p,t])=>[p,n,t] as const)(at(2)))
  postcard(b,...(([p,t])=>[p,n+2,t] as const)(at(3)))
  crewPatch(b,[.05,-.13,.002],.1,[7,3,10,13][n%4],.08)
}

/** Mesh pocket on the back wall with rolled clothing pushing out of it. */
export function meshPocket(b:Build,p:XYZ,w:number,h:number,seed:number){
  b.at(p,()=>{
    const r=new Random(seed*577+13),cloth=[0x33476b,0x7a2f2b,0x8c8f8a,0x54614a,0xb9ad93,0x2b2f36]
    for(let i=0;i<4;i++){
      const y=-h*.36+i*h*.235,c=cloth[(seed+i*2)%6],rad=h*.115
      const ringAt=(x:number,k=1):XYZ[]=>Array.from({length:14},(_,j)=>{const a=TAU*j/14,q=rad*k*(1+.07*Math.sin(3*a+x*40+i));return [x,y+q*Math.cos(a),.046+q*.9*Math.sin(a)]})
      const L=w*.43-r.range(0,.02)
      b.loft([ringAt(-L,.35),ringAt(-L+.004,.86),...[-.6,-.2,.2,.6].map(t=>ringAt(L*t,1+r.range(-.04,.05))),ringAt(L-.004,.86),ringAt(L,.35)],c,'soft')
      b.detail(()=>{const spiral:XYZ[]=Array.from({length:22},(_,j)=>{const a=j*.62,q=rad*.82*(1-j/24);return [L+.001,y+q*Math.cos(a),.046+q*.9*Math.sin(a)]});b.cable(spiral,.0014,0x1c2026,'soft',30,4)})
    }
    // Netting is stretched over the rolls and gathered by an elastic hem.
    const z=(x:number,y:number)=>.05+h*.128*(1-(2*x/w)**6)*(.86+.14*Math.cos(y/h*TAU*4))
    const nx=11,ny=9
    b.detail(()=>{
      for(let i=0;i<=nx;i++)b.cable(Array.from({length:ny+1},(_,j):XYZ=>{const x=(i/nx-.5)*w,y=(j/ny-.5)*h*.86-h*.06;return [x,y,i%nx===0?.012:z(x,y)]}),.0011,0x3a4348,'soft',16,4)
      for(let j=0;j<=ny;j++)b.cable(Array.from({length:nx+1},(_,i):XYZ=>{const x=(i/nx-.5)*w,y=(j/ny-.5)*h*.86-h*.06;return [x,y,i%nx===0?.012:z(x,y)]}),.0011,0x3a4348,'soft',20,4)
    })
    const hem:XYZ[]=Array.from({length:12},(_,i)=>{const x=(i/11-.5)*w;return [x,h*.37,i%11===0?.012:z(x,h*.37)+.001]})
    b.cable(hem,.0052,0x2c4f77,'soft',24,8)
    for(const s of pair){webbing(b,[s*w/2,-h*.05,.012],h*.92,.024,Math.PI/2,0x2c4f77,.001);b.box([s*w/2,h*.38,.014],[.03,.022,.009],m.nickel,'metal',.002)}
    webbing(b,[0,-h*.5,.014],w,.024,0,0x2c4f77,.002)
  })
}

/** Small things kept within reach of the sleeping bag. */
export function bedside(b:Build,p:XYZ,n:number){
  b.at(p,()=>{
    cover(b,[0,0,.004],.27,.17,.004,0x5d7180,'soft',.01)
    // A paperback behind an elastic, a drink pouch and a torch.
    b.at([-.075,.005,.006],()=>{
      const c=[0x2f5a48,0x7d3a2c,0x32486f,0x6a5530][n%4]
      b.box([0,0,.011],[.092,.136,.018],0xece7d8,'soft',.001)
      cover(b,[0,0,.0225],.096,.14,.0015,c,'polymer',.002);b.box([-.0475,0,.012],[.002,.14,.022],c,'polymer')
      b.detail(()=>{
        const title=['THE NORTH','LIGHTHOUSE','DEEP WATER','SMALL SUNS'][n%4]
        write(b,[0,.036,.0227],.0105,title,0xf0e8cf,{lift:.0002,weight:.16});write(b,[0,-.05,.0227],.0062,['R. ALDEN','M. VOSS','J. OKORO','T. LINDE'][n%4],0xf0e8cf,{lift:.0002})
        stamp(b,polygon(Array.from({length:20},(_,i)=>[.021*Math.cos(TAU*i/20),-.008+.021*Math.sin(TAU*i/20)])),.0229,0,[0xd8b45a,0xe0dccb,0x86b7d0,0xe08a3c][n%4],'paint')
        sew(b,[[[-.036,-.02],[-.012,-.014],[.012,-.022],[.036,-.016]]],(x,y)=>[x,y,.0232],.003,.0002,c)
      })
      webbing(b,[0,-.03,.028],.13,.014,.03,0x24282e,.002)
    })
    b.at([.022,-.004,.018],()=>{
      const s=(u:number,v:number,k:number):XYZ=>[(u-.5)*.07,(v-.5)*.125,k*.017*Math.pow(Math.sin(Math.PI*u)*Math.sin(Math.PI*v),.6)]
      for(const k of pair)sheet(b,8,10,(u,v)=>s(u,v,k),0xbfc4c4,'polymer')
      b.box([0,.018,.0165],[.044,.034,.0012],0xf1eee4);b.detail(()=>{write(b,[0,.024,.0174],.0074,['TEA','COFFEE','COCOA','WATER'][n%4],printed,{lift:.0002});write(b,[0,.011,.0174],.005,'PORT 4',printed,{lift:.0002})})
      b.rod([0,.06,0],[0,.082,0],.005,0xe6e4da,'polymer',12);line(b,[[0,.08,0],[.004,.1,.004],[.02,.108,.012]],.0024,{color:0xe6e4da})
    },[0,0,-.06])
    b.at([.095,-.006,.018],()=>{
      turned(b,[0,0,0],[[0,-.05],[.0088,-.05],[.0095,-.046],[.0095,.022],[.0128,.03],[.0128,.046],[.011,.047],[.0095,.043],[0,.041]],0x23272d,'anodized',20)
    },[-Math.PI/2,0,0])
    for(const y of [-.035,.018])webbing(b,[.095,y,.028],.045,.012,0,0x24282e,.001)
    pad(b,[-.12,.095,.001],.03,.022);pad(b,[.12,-.095,.001],.03,.022)
  })
}
export {headset}
