import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {Build,Random,TAU,type Finish,type Paint,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {cover,metal as m} from './mechanical'
import {legend} from './markings'
import {pad} from './restraints'

const identity=new Matrix4(),pair=[-1,1]
export type Spot=[number,number]

// Holes too fine to cut one by one: a perforated intake, blind inserts,
// the round pockets of a seat track. Each is a small dark facet lying a
// coat of paint above the plate, so a whole field stays one cheap piece.
export function dots(b:Build,points:Spot[],z:number,r:number,tint:Paint=m.gun,finish:Finish='rubber',sides=6){
  // On short end panels the labels can occupy the entire insert row.
  if(!points.length)return
  const pos:number[]=[],normal:number[]=[],index:number[]=[]
  for(const [x,y] of points){
    const base=pos.length/3
    for(let i=0;i<sides;i++){
      const a=TAU*(i+.5)/sides
      pos.push(x+r*Math.cos(a),y+r*Math.sin(a),z);normal.push(0,0,1)
      if(i>1)index.push(base,base+i-1,base+i)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
  g.setIndex(index)
  b.piece(g,identity,tint,finish)
  g.dispose()
}

// Staggered perforation inside a framed opening.
export function perforated(b:Build,p:XYZ,w:number,h:number,tint:Paint,hole:Paint=0x0b1420,pitch=.0105){
  b.at(p,()=>{
    cover(b,[0,0,.0014],w,h,.0032,tint,'metal',.004)
    b.detail(()=>{
      const rows=Math.floor((h-.012)/(pitch*.866)),cols=Math.floor((w-.012)/pitch),at:Spot[]=[]
      for(let j=0;j<rows;j++)for(let i=0;i<cols-(j%2);i++)
        at.push([(i-(cols-1-(j%2))*.5)*pitch,(j-(rows-1)*.5)*pitch*.866])
      dots(b,at,.0017,pitch*.34,hole)
    })
  })
}

// Low screw heads with a dark socket. The same shape as screw(), without
// the faces that lie against the plate.
export function heads(b:Build,points:Spot[],z:number,r:number,sides=7){
  const pos:number[]=[],normal:number[]=[],index:number[]=[],rise=.0022
  for(const [x,y] of points){
    const base=pos.length/3
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides,c=Math.cos(a),s=Math.sin(a)
      pos.push(x+r*c,y+r*s,z,x+r*.9*c,y+r*.9*s,z+rise,x+r*.9*c,y+r*.9*s,z+rise)
      normal.push(c,s,.1,c,s,.1,0,0,1)
      const p=base+3*i,q=base+3*((i+1)%sides)
      index.push(p,q,q+1,p,q+1,p+1)
      if(i>1)index.push(base+2,base+3*(i-1)+2,p+2)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
  g.setIndex(index)
  b.piece(g,identity,m.nickel,'metal')
  g.dispose()
  dots(b,points,z+rise+.0004,r*.42,m.iron,'metal',5)
}

// Aluminium L-section track with round pockets every inch. The studs of
// rails, restraints and cargo straps enter the pockets and slide between.
export function seatTrack(b:Build,p:XYZ,length:number,vertical=false,w=.034){
  b.at(p,()=>{
    b.box([0,0,-.004],[length,w,.009],m.aluminum,'metal')
    for(const s of pair)b.box([0,s*w*.355,.0015],[length,w*.27,.004],m.silver,'metal')
    b.box([0,0,.0008],[length,w*.3,.0012],0x23262a,'rubber')
    b.detail(()=>{
      const n=Math.max(1,Math.floor(length/.0254))
      dots(b,Array.from({length:n},(_,i)=>[(i-(n-1)*.5)*.0254,0] as Spot),.0038,w*.255,0x1c1f22,'rubber',10)
    })
  },[0,0,vertical?Math.PI/2:0])
}

// Quarter-turn fasteners follow the edge at an even pitch.
export function fasteners(b:Build,w:number,h:number,z:number,pitch=.105,inset=.016,r=.0046){
  b.detail(()=>{
    const nx=Math.max(1,Math.round((w-inset*2)/pitch)),ny=Math.max(1,Math.round((h-inset*2)/pitch))
    const x=(i:number)=>(i/nx-.5)*(w-inset*2),y=(j:number)=>(j/ny-.5)*(h-inset*2)
    const at:Spot[]=[]
    for(let i=0;i<=nx;i++)for(const s of pair)at.push([x(i),s*(h*.5-inset)])
    for(let j=1;j<ny;j++)for(const s of pair)at.push([s*(w*.5-inset),y(j)])
    heads(b,at,z,r)
  })
}

const stock=['Cable, network, 3 m','Filter, return air','Wipes, dry','Tape, grey, 2 in','Straps, cargo, 1 in',
  'Seat track studs','Bracket, camera','Gloves, nitrile, M','Bags, zip, large','Battery, lamp','Lamp assembly',
  'Hose, flexible, 1.5 m','Fuse kit','Swabs, sterile','Sample bags','Clamp, multi-use','Cable ties','Fasteners, spare',
  'Air duct, 2 m','Towels, dry']
// Keep the original sheet order independent of which rack first uses
// a card. A change in one bay must not move labels on cached room meshes.
const cardOrder=[10,4,7,12,17,8,15,3,1,19,6,2,5,0,11,16,14,18,9,13]
let cards:Map<number,ReturnType<typeof tile>>|undefined
export function stowageTile(serial:number){
  cards??=new Map(cardOrder.map(key=>[key,makeCard(key)]))
  return cards.get(Math.abs(serial)%cardOrder.length)!
}
function makeCard(key:number){
  return tile('Stowage card '+key,150,96,g=>{
    const r=new Random(4021+key*77)
    g.fillStyle='#f6f6f0';g.fillRect(0,0,150,96)
    g.fillStyle='#17191c';g.font='bold 21px Helvetica, sans-serif'
    g.fillText('ABCDE'[key%5]+(1+(key>>2)),8,23)
    g.font='bold 13px Helvetica, sans-serif';g.textAlign='right';g.fillText('QTY '+(1+key*7%11),142,22);g.textAlign='left'
    g.fillRect(8,29,134,1.5)
    g.font='bold 14px Helvetica, sans-serif'
    g.fillText(stock[key],8,46,134)
    for(let x=9;x<136;){const w=r.pick([1,1,2,2,3]);g.fillRect(x,54,w,21);x+=w+r.pick([1,2,2,3])}
    g.font='11px Helvetica, sans-serif'
    g.fillText('S/N '+(1000+key*437),8,89,134)
  })
}
// Laminated location card on the square of tape that holds it. The tape
// yellows with age and always shows around the edge.
export function stowageCard(b:Build,p:XYZ,serial:number,angle=0,w=.083){
  b.at(p,()=>{
    b.box([0,0,.0004],[w+.013,w*.636+.012,.0009],serial%3?0xdcd6b4:0xd2d2c8,'soft')
    b.decal([0,0,.0013],w,w*.636,stowageTile(serial))
  },[0,0,angle])
}

export function firePortTile(){
  return tile('Fire port',148,98,g=>{
    g.fillStyle='#f3efe6';g.fillRect(0,0,148,98)
    g.save();g.beginPath();g.rect(0,0,148,98);g.rect(15,15,118,68);g.clip('evenodd')
    g.fillStyle='#c02f24'
    for(let x=-100;x<160;x+=20){g.beginPath();g.moveTo(x,98);g.lineTo(x+10,98);g.lineTo(x+108,0);g.lineTo(x+98,0);g.fill()}
    g.restore()
    g.fillStyle='#b4261c';g.textAlign='center'
    g.font='bold 12px Helvetica, sans-serif';g.fillText('EMERGENCY USE',74,36,112)
    g.font='bold 20px Helvetica, sans-serif';g.fillText('FIRE PORT',74,60,112)
    g.font='bold 11px Helvetica, sans-serif';g.fillText('KEEP CLEAR',74,76,112)
  })
}

// Red-hatched access point for the extinguisher nozzle, with its plug.
export function firePort(b:Build,p:XYZ){
  b.at(p,()=>{
    b.decal([-.028,0,.0006],.074,.049,firePortTile())
    b.disc([.034,0,.0012],.0205,.0026,0xb8b4ab,'paint',28)
    b.disc([.034,0,.0022],.0168,.0024,0xa5281f,'paint',28)
    b.disc([.034,0,.003],.0112,.0022,0x8f8d88,'paint',24)
  })
}

// Yellow lock-direction flag beside a quarter-turn corner fastener.
export function turnTag(b:Build,p:XYZ,n:number,angle=0){
  b.at(p,()=>b.decal([0,0,.0006],.0255,.0195,tile('Turn tag '+n%4,50,38,g=>{
    g.fillStyle='#e8a82a';g.fillRect(0,0,50,38)
    g.strokeStyle=g.fillStyle='#1b1a17';g.lineWidth=3
    g.beginPath();g.arc(17,20,8,.7,5.2);g.stroke()
    g.beginPath();g.moveTo(18,5);g.lineTo(28,12);g.lineTo(18,18);g.fill()
    g.font='bold 20px Helvetica, sans-serif';g.fillText(String(n%4+1),31,30)
  })),[0,0,angle])
}

export interface Closeout{
  code:string
  seed:number
  tint?:Paint
  pitch?:number
  cards?:number
  pads?:number
  port?:Spot
  track?:[number,number,number]
  hinge?:-1|1
  flags?:boolean
  // Rectangles, as x, y, width and height, that other equipment covers.
  avoid?:[number,number,number,number][]
}
// A removable aluminium closeout. The face carries what every such panel
// on orbit collects: captive fasteners all round, hook-and-loop squares,
// blind inserts, location cards and one or two labels.
export function closeout(b:Build,p:XYZ,w:number,h:number,spec:Closeout){
  const r=new Random(spec.seed*7919+31),tint=spec.tint??0xd2cec1
  const taken:[number,number,number,number][]=[...spec.avoid??[]]
  const free=(x:number,y:number,rw:number,rh:number)=>taken.every(([a,c,u,v])=>Math.abs(a-x)>(u+rw)*.5||Math.abs(c-y)>(v+rh)*.5)
  const place=(rw:number,rh:number,edge=.05):Spot|undefined=>{
    const mx=w*.5-edge-rw*.5,my=h*.5-edge-rh*.5
    if(mx<=0||my<=0)return
    for(let i=0;i<40;i++){
      // Cards line up with the fastener rows instead of lying at random.
      const x=Math.round(r.range(-mx,mx)/.04)*.04,y=Math.round(r.range(-my,my)/.04)*.04
      if(!free(x,y,rw+.014,rh+.014))continue
      taken.push([x,y,rw,rh]);return [x,y]
    }
  }
  b.at(p,()=>{
    cover(b,[0,0,-.0035],w,h,.012,m.gun,'metal',.004)
    cover(b,[0,0,0],w-.005,h-.005,.0105,tint,'paint',.007)
    fasteners(b,w-.005,h-.005,0,spec.pitch)
    if(spec.hinge){
      const y=spec.hinge*(h*.5-.002)
      b.rod([-w*.44,y,.0025],[w*.44,y,.0025],.0048,m.aluminum,'metal',8)
      b.detail(()=>{
        const n=Math.round(w*.88/.048)
        for(let i=0;i<=n;i++)b.rod([(i/n-.5)*w*.88-.0011,y,.0025],[(i/n-.5)*w*.88+.0011,y,.0025],.0053,m.iron,'metal',8)
      })
    }
    if(spec.track){
      const [x,y,length]=spec.track
      seatTrack(b,[x,y,.0045],Math.abs(length),length<0,.026)
      taken.push([x,y,length>0?length+.02:.05,length>0?.05:.02-length])
    }
    if(spec.port){
      firePort(b,[...spec.port,0])
      taken.push([...spec.port,.14,.06])
    }
    taken.push([-w*.5+.07,h*.5-.036,.12,.04])
    legend(b,[-w*.5+.065,h*.5-.037,.0005],.066,.0165,spec.code.split('_')[0],'dark')
    for(let i=0;i<(spec.cards??2);i++){
      const at=place(.1,.07)
      // Neighbouring panels have neighbouring seeds, and never the same card.
      const lean=(r.f(),r.range(-.014,.014))
      if(at)stowageCard(b,[...at,0],spec.seed*7+i*9,lean)
    }
    for(let i=0;i<(spec.pads??4);i++){
      const at=place(.052,.05)
      if(at)pad(b,[...at,0],.047,.044,i%3===1?0xd5d2c4:0xb9b9b2)
    }
    if(spec.flags??true)for(const [i,s] of pair.entries())
      turnTag(b,[s*(w*.5-.045),s*(h*.5-.046),0],spec.seed+i,i?Math.PI:0)
    b.detail(()=>{
      const inserts:Spot[]=[]
      for(let x=-w*.5+.115;x<w*.5-.1;x+=.13)for(let y=-h*.5+.13;y<h*.5-.1;y+=.15)
        if(free(x,y,.008,.008))inserts.push([x,y])
      dots(b,inserts,.0004,.0026,0x4c4b47)
    })
  })
}
