import {BufferGeometry,Float32BufferAttribute,Matrix4,ShapeUtils,Vector2} from 'three'
import {type Build,Random,TAU,palette as p,type XYZ} from '../interior/mesh'
import {polar,tile} from './shell'

// Cygnus XL. ISS074-E-0378294 looks straight down the engine bell.
// Each half of a fan opens five gores. The inboard split carries the
// beam, the outboard split is laced shut. A gore folds down the middle.
const angle=TAU/10,split=.034,inner=.124,radius=1.833
const outer=radius*Math.cos(angle/2),taper=Math.tan(angle/2)
const pitch=.083,first=outer-.062
const columns=[15,14,11,8,5,1]
const along=(row:number)=>first-row*pitch
const across=(col:number)=>.008+(col+.5)*pitch
const vent=.432,hole=.028,slot=.032
const size=948,scale=531,mid=(inner+outer)*.5

// Nest each pair head to tail. There is room for the two shorter
// strings next to the lacing and the two full strings, at 44 texels
// per cell. Both sides use the same drawing in material coordinates.
function chart(short:boolean,side:number){
  const x=short?size*.5:0
  return {u:x+(side>0?51:size*.5-51),v:size*.5+side*scale*mid,k:side*scale}
}
export function ultraflex(reverse:boolean){
  return tile('UltraFlex '+reverse,size,size,c=>{
    const random=new Random(15249)
    c.fillStyle=reverse?'#ad7733':'#3c2930'
    c.fillRect(0,0,size,size)
    for(const short of [false,true])for(const side of [-1,1]){
      const {u,v,k}=chart(short,side)
      c.save()
      c.translate(u,v)
      c.scale(k,-k)
      // Extend the substrate beyond every cut edge for the mip chain.
      c.beginPath()
      c.moveTo(-.034,inner-.044)
      c.lineTo(taper*inner+.025,inner-.044)
      c.lineTo(taper*outer+.052,outer+.043)
      c.lineTo(-.034,outer+.043)
      c.closePath()
      c.fillStyle=reverse?'#dea652':'#bb6c26'
      c.fill()
      c.save()
      c.clip()
      // Seams, the double strip at the fold, and the thin perimeter tape.
      c.strokeStyle=reverse?'#935d2b':'#7f401e'
      c.lineWidth=.005
      c.beginPath()
      c.moveTo(.002,inner)
      c.lineTo(.002,outer-.005)
      c.lineTo(taper*outer-.006,outer-.005)
      c.lineTo(taper*inner-.006,inner)
      c.stroke()
      c.fillStyle='#ffcf785e'
      c.fillRect(.005,inner,.002,outer-inner)
      for(let i=0;i<5200;i++){
        c.fillStyle=random.pick(['#45280019','#fff6c815','#ffe39812'])
        c.fillRect(random.f()*.599,inner+random.f()*1.65,.0019,.006)
      }
      c.beginPath()
      c.arc(.075,vent,hole+.004,0,TAU)
      c.strokeStyle='#e9b752'
      c.lineWidth=.006
      c.stroke()
      for(const [col,count] of columns.entries())for(let row=0;row<count;row++){
        const x=across(col),y=along(row)
        c.save()
        c.translate(x,y)
        const open=col===1&&row===3
        const contact=col===0&&row===0&&side>0
        const spare=short&&row>=11
        if(open){
          c.strokeStyle=short?'#ede1c5':'#efa655'
          c.lineWidth=.006
          c.strokeRect(-.036,-.036,.072,.072)
        }else{
          // Clipped corners leave little diamonds of film at the joins.
          const w=.0396,d=.0085
          c.beginPath()
          for(const [a,b] of [[-w,-w+d],[-w+d,-w],[w-d,-w],[w,-w+d],
            [w,w-d],[w-d,w],[-w+d,w],[-w,w-d]])c.lineTo(a,b)
          c.closePath()
          c.fillStyle=contact?'#ece9d7':spare?'#a161295c':reverse?
            random.pick(['#915724','#a9692d','#ae7030','#b5742e']):
            random.pick(['#171629','#201e34','#15192f','#1e1a28','#19152a'])
          c.fill()
          if(!spare&&!contact){
            c.fillStyle=reverse?'#f7cc7459':'#e8eaff14'
            for(let j=-5;j<=5;j++)c.fillRect(-w+.004,j*.0067,.071,.00081)
            c.fillStyle=reverse?'#fce8a884':'#c0bad84c'
            c.fillRect(-.001,-w,.0016,2*w)
            for(const s of [-1,1]){
              c.fillStyle=reverse?'#efb961':'#c3bec0'
              c.fillRect(s*.025-.003,w-.002,.006,.006)
            }
            if(row===count-1){
              c.fillStyle=reverse?'#98602a':'#efb649'
              c.fillRect(-.031,-.044,.062,.004)
            }
          }
        }
        c.restore()
      }
      c.restore()
      c.restore()
    }
  })
}

function circle(x:number,y:number){
  return Array.from({length:14},(_,i)=>new Vector2(x+hole*Math.cos(i*TAU/14),y+hole*Math.sin(i*TAU/14)))
}

// Physical openings instead of alpha masking. Light, picking, the two
// coatings and window views all see the same triangular membrane.
function gore(b:Build,i:number,side:number){
  const short=i===0||i===9
  const {u,v,k}=chart(short,side)
  const bearing=(i+.5)*angle,shift=i<5?split:-split
  const x=along(3),y=across(1)
  const square=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>new Vector2(x+a*slot,y+b*slot))
  const round=short&&(side<0)===(i===0)
  const positions:number[]=[],uv:number[]=[],index:number[]=[]
  function piece(start:number,end:number,cut?:Vector2[]){
    const outline=[new Vector2(start,0),new Vector2(end,0),
      new Vector2(end,end*taper),new Vector2(start,start*taper)]
    const holes=cut?[cut]:[],offset=positions.length/3
    const triangles=ShapeUtils.triangulateShape(outline,holes)
    for(const {x:r,y:t} of [...outline,...holes.flat()]){
      const z=-.039*(r*taper-t)
      positions.push(r*Math.cos(bearing)-side*t*Math.sin(bearing),
        shift+r*Math.sin(bearing)+side*t*Math.cos(bearing),z)
      uv.push((u+k*t-.5)/(size-1),1-(v-k*r-.5)/(size-1))
    }
    for(const [a,d,e] of triangles)index.push(offset+a,offset+(side>0?d:e),offset+(side>0?e:d))
  }
  piece(inner,.35)
  piece(.35,.58,circle(vent,.075))
  piece(.58,1.29)
  piece(1.29,outer,round?circle(x,y):square)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  b.piece(g,new Matrix4(),0xffffff,'hardware',ultraflex(false))
}

// Deep triangular spar below the deployment beam, particularly clear
// edge-on in ISS073-E-0816140 and ISS075-E-0189563. The web tapers to
// a single rib at the hub. Each dark pocket has a glinting yellow lip.
function spar(b:Build){
  const base=-1.878,tip=-.103,depth=.393,top=-.044
  const z=(x:number)=>top-.012-depth*(tip-x)/(tip-base)
  const lip=0xc89943
  b.quad([base,-.056,z(base)],[base,.056,z(base)],[tip,.056,z(tip)],[tip,-.056,z(tip)],p.dark,'metal')
  b.quad([base,-.056,top],[base,.056,top],[base,.056,z(base)],[base,-.056,z(base)],p.bolt,'metal')
  b.quad([tip,-.056,z(tip)],[tip,.056,z(tip)],[tip,.056,top],[tip,-.056,top],p.bolt,'metal')
  b.quad([base,-.056,top],[tip,-.056,top],[tip,.056,top],[base,.056,top],p.silver,'metal')
  for(const s of [-1,1]){
    const y=s*.056,x=s<0?base:tip,end=s<0?tip:base
    b.quad([x,y,top],[x,y,z(x)],[end,y,z(end)],[end,y,top],0x26232a,'metal')
    b.rod([base,y,z(base)],[tip,y,z(tip)],.012,lip,'metal',6)
    for(let i=0;i<20;i++){
      const x=base+i*.089
      b.box([x,y,(z(x)+top)*.5],[.017,.018,top-z(x)],lip,'metal')
    }
    for(let j=0;j<4;j++){
      const h=top-j*.091
      const len=(tip-base)*(1-j*.091/depth)
      b.box([base+.5*len,y,h],[len,.019,.017],lip,'metal')
    }
    for(const x of [base+.14,base+.4]){
      b.rod([x,y*.95,-.182],[x,y*1.49,-.182],.017,p.silver,'metal',10)
    }
    b.rod([base,y,-.37],[-2.17,s*.108,-.416],.032,p.alum,'metal',10)
  }
}

function framework(b:Build){
  const gold=0xb68842
  for(const side of [-1,1]){
    const shift=side*split
    for(let i=0;i<=5;i++){
      const point=(r:number):XYZ=>{
        const [x,y]=polar(r,side*i*angle,0)
        return [x,y+shift,0]
      }
      // Thin radial battens are hinged on the open spider at the hub.
      b.rod([0,0,-.012],point(.154),.0034,p.alum,'metal',6)
      b.rod(point(.115),point(radius+.011),.0047,gold,'metal',6)
      b.rod(point(.114),point(.149),.0071,p.dark,'metal',7)
    }
  }
  // Pairs of ties run to a cord between the free battens.
  b.rod([0,0,-.006],[radius-.017,0,0],.0016,p.silver,'metal',5)
  for(let i=1;i<=15;i++){
    const x=.07+.115*i
    for(const s of [-1,1])b.rod([x,0,-.006*(1-x/(radius-.017))],[x+.028,s*split,0],.0013,p.silver,'metal',4)
  }
  b.disc([0,0,-.015],.042,.091,0x70675e,'metal',24)
  b.disc([0,0,.024],.054,.014,p.silver,'metal',24)
  b.disc([0,0,.034],.022,.014,p.dark,'metal',16)
  for(let i=0;i<6;i++)b.disc(polar(.034,TAU*i/6,.032),.004,.005,gold,'metal',6)
  // The inboard beam and the yoke enter the service bay between the
  // sheets. Keep the five outer battens on each side of the slot.
  b.box([-1.028,0,-.022],[2.072,.063,.065],0xc9c7b9,'metal')
  spar(b)
  for(const s of [-1,1]){
    b.rod([-.016,s*.03,-.003],[-1.904,s*.03,-.003],.009,p.silver,'metal',8)
    b.rod([-.034,s*.026,-.052],[-2.069,s*.026,-.052],.008,gold,'metal',8)
    b.box([-1.841,s*.033,-.014],[.138,.027,.081],0x968671,'metal')
    for(const x of [-1.878,-1.803])b.disc([x,s*.033,.029],.011,.008,p.dark,'metal',8)
  }
  for(const x of [-.19,-.486,-.782,-1.078,-1.374,-1.67])
    b.box([x,0,-.022],[.013,.075,.078],0x988b70,'metal')
  b.rod([-2.034,-.122,-.016],[-2.034,.122,-.016],.061,p.dark,'metal',16)
  for(const s of [-1,1]){
    b.rod([-2.034,s*.07,-.016],[-2.034,s*.11,-.016],.079,gold,'metal',18)
    b.rod([-2.034,s*.115,-.016],[-2.034,s*.135,-.016],.038,p.alum,'metal',12)
    b.box([-2.146,s*.09,-.016],[.214,.037,.118],0x9c998e,'metal')
    b.rod([-2.047,s*.088,-.053],[-2.164,s*.108,-.422],.025,gold)
    b.rod([-2.169,s*.108,-.422],[-1.82,s*.078,-.232],.019,p.silver)
    b.rod([-1.826,s*.05,-.235],[-1.826,s*.094,-.235],.034,gold,'metal',10)
    b.rod([-1.826,s*.09,-.235],[-1.826,s*.11,-.235],.023,p.alum,'metal',6)
    b.box([-2.168,s*.107,-.352],[.118,.079,.211],0x949086,'metal')
    b.cable([[-1.76,s*.06,-.118],[-1.932,s*.094,-.146],[-2.017,s*.151,-.24],
      [-2.14,s*.137,-.367]],.011,p.dark)
  }
}

export function fans(b:Build){
  for(const s of [-1,1])b.at([s*3.43,0,7.724],()=>{
    for(let i=0;i<10;i++)for(const side of [-1,1])gore(b,i,side)
    framework(b)
  },[0,0,s>0?0:Math.PI])
}
