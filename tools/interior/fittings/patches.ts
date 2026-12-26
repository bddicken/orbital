import {CatmullRomCurve3,Matrix4,TubeGeometry,Vector3} from 'three'
import {Build,TAU,type Paint,type XYZ} from '../mesh'
import {polygon,stamp} from './punch'
import {arch,sew,script,type Trace} from './thread'

// Crew patches for the wall in Unity. The emblems are our own: they follow
// how such patches are made, not any that has flown. Each is a piece of
// twill with an overlocked edge, and every colour is a layer of thread.
type Points=[number,number][]
type Outline='round'|'shield'|'hexagon'|'diamond'|'oval'|'triangle'|'square'|'drop'
const circle=(r:number,x=0,y=0,n=36,from=0,to=TAU):Points=>Array.from({length:n},(_,i)=>{
  const a=from+(to-from)*i/(to-from>TAU-.01?n:n-1)
  return [x+r*Math.cos(a),y+r*Math.sin(a)]
})
const ellipse=(a:number,c:number,turn=0,x=0,y=0,from=0,to=TAU,n=40):Points=>circle(1,0,0,n,from,to).map(([u,v])=>
  [x+a*u*Math.cos(turn)-c*v*Math.sin(turn),y+a*u*Math.sin(turn)+c*v*Math.cos(turn)])
const spokes=(n:number,R:number,r:number,x=0,y=0,turn=Math.PI/2):Points=>Array.from({length:2*n},(_,i)=>{
  const a=turn+i*Math.PI/n,d=i%2?r:R
  return [x+d*Math.cos(a),y+d*Math.sin(a)]
})
const mirror=(half:Points):Points=>[...half,...half.toReversed().filter(([x])=>x).map(([x,y]):[number,number]=>[-x,y])]
const smooth=(points:Points,n=52):Points=>new CatmullRomCurve3(points.map(([x,y])=>new Vector3(x,y,0)),true,'centripetal')
  .getPoints(n).slice(0,n).map(({x,y})=>[x,y])
// Cut a filled shape to the lower or upper part of a disc.
const cap=(r:number,y:number,n=26):Points=>{
  const a=Math.asin(y/r)
  return circle(r,0,0,n,Math.PI-a,TAU+a)
}
const outlines:Record<Outline,Points>={
  round:circle(1,0,0,48),
  oval:ellipse(1.13,.84,0,0,0,0,TAU,48),
  shield:smooth(mirror([[0,-1.08],[.3,-.95],[.62,-.68],[.83,-.3],[.9,.14],[.88,.58],[.92,.8],[.9,.83],[.62,.8],[.3,.86],[0,.98]])),
  hexagon:Array.from({length:6},(_,i):[number,number]=>[1.03*Math.cos(i*TAU/6),1.03*Math.sin(i*TAU/6)]),
  diamond:[[0,-1.16],[1.06,0],[0,1.16],[-1.06,0]],
  triangle:mirror([[0,-.86],[.92,-.86],[1.02,-.78],[1,-.64],[.12,.97],[0,1.04]]),
  square:mirror([[0,-.9],[.8,-.9],[.9,-.8],[.9,.8],[.8,.9],[0,.9]]),
  drop:smooth(mirror([[0,-.98],[.42,-.88],[.76,-.6],[.9,-.2],[.84,.2],[.58,.6],[.24,.94],[.02,1.1],[0,1.11]])),
}

interface Kit {
  fill(points:Points,color:Paint):void
  line(points:Points|Trace,color:Paint,width?:number):void
  stars(at:Points,size:number,color:Paint):void
  top(text:string,color:Paint,r?:number,h?:number):void
  foot(text:string,color:Paint,r?:number,h?:number):void
  word(text:string,x:number,y:number,h:number,color:Paint):void
}
interface Design {form:Outline;twill:Paint;edge:Paint;draw(k:Kit):void}
const gold=0xd8a63a,ivory=0xece6d2,navy=0x142443,sky=0x4e92c4,deep=0x0b1220,scarlet=0xb2372a,
  leaf=0x3f7a54,teal=0x2a7f86,plum=0x533263,silver=0xaeb6bd,orange=0xd9732c,rose=0xc98a86,ink=0x15181f

// A generic winged spacecraft and a small station made of plain bars.
const ship=(x:number,y:number,s:number):Points=>([[0,1],[.13,.55],[.15,.05],[.5,-.42],[.5,-.6],[.15,-.5],[.12,-.68],
  [-.12,-.68],[-.15,-.5],[-.5,-.6],[-.5,-.42],[-.15,.05],[-.13,.55]] as Points).map(([u,v])=>[x+u*s,y+v*s])
function outpost(k:Kit,x:number,y:number,s:number,c:Paint,wing:Paint){
  k.line([[x-s,y],[x+s,y]],c,.05*s)
  k.line([[x,y-.42*s],[x,y+.42*s]],c,.13*s)
  k.line([[x-.26*s,y+.16*s],[x+.26*s,y+.16*s]],c,.1*s)
  for(const t of [-1,1])for(const u of [-1,1])for(const d of [.62,.9])
    k.fill([[x+t*s*(d-.1),y+u*.07*s],[x+t*s*(d+.08),y+u*.07*s],[x+t*s*(d+.08),y+u*.48*s],[x+t*s*(d-.1),y+u*.48*s]],wing)
}
const bird=(x:number,y:number,s:number):Points=>([[-1,.3],[-.55,.46],[-.12,.2],[.1,.34],[.36,.3],[.5,.18],[.35,.12],
  [.2,-.05],[.62,-.72],[.1,-.36],[-.1,-.62],[-.12,-.2],[-.5,.1]] as Points).map(([u,v])=>[x+u*s,y+v*s])

export const designs:Design[]=[
  {form:'round',twill:navy,edge:gold,draw(k){
    k.fill(cap(.8,-.2),sky);k.fill(circle(.24,0,-.13,20,0,Math.PI),gold)
    for(let i=1;i<8;i++){const a=i*Math.PI/8;k.line([[.31*Math.cos(a),-.13+.31*Math.sin(a)],[.52*Math.cos(a),-.13+.52*Math.sin(a)]],gold,.035)}
    k.line(ellipse(.78,.24,.32,0,.02,0,TAU),ivory,.03);k.word('57',0,-.5,.26,ivory);k.top('EXPEDITION',ivory)}},
  {form:'shield',twill:0x23384c,edge:silver,draw(k){
    k.fill([[-.72,-.38],[-.28,.22],[-.05,-.08],[.24,.36],[.74,-.32],[.5,-.7],[0,-1],[-.5,-.7]],0x5c6f7c)
    k.fill([[-.28,.22],[-.4,.05],[-.27,.1],[-.17,.06]],ivory);k.fill([[.24,.36],[.08,.14],[.22,.2],[.38,.17]],ivory)
    k.fill(spokes(5,.13,.055,.42,.56),gold);k.line([[-.6,.28],[-.2,.46],[.3,.55]],gold,.03)
    k.word('EXPEDITION',0,.72,.095,ivory);k.word('58',0,-.62,.3,ivory)}},
  {form:'hexagon',twill:deep,edge:scarlet,draw(k){
    k.fill(circle(.52,.05,-.02,34),0x8d9094);for(const [x,y,r] of [[-.12,.18,.09],[.24,-.18,.12],[.28,.2,.06],[-.18,-.2,.05]])k.fill(circle(r,x,y,14),0x73777c)
    outpost(k,0,.06,.72,ivory,gold);k.stars([[-.62,.3],[.66,.36],[-.5,-.46],[.55,-.5]],.05,ivory)
    k.word('EXPEDITION 59',0,-.72,.1,ivory)}},
  {form:'diamond',twill:0x173b52,edge:ivory,draw(k){
    k.fill(spokes(4,.68,.13),ivory);k.fill(spokes(4,.4,.11,0,0,Math.PI/4),orange);k.fill(circle(.1,0,0,14),scarlet)
    k.line(circle(.5,0,0,30).concat([[.5,0]]),gold,.028);k.word('60',0,-.78,.2,gold);k.word('N',0,.82,.12,gold)}},
  {form:'round',twill:plum,edge:0xc08a2d,draw(k){
    k.line(ellipse(.74,.17,-.35,0,.02,Math.PI*.02,Math.PI*.98),rose,.07)
    k.fill(circle(.37,0,.02,30),orange);k.line(ellipse(.36,.06,-.35,0,.12,Math.PI,TAU,14),gold,.05)
    k.line(ellipse(.74,.17,-.35,0,.02,Math.PI*.98,TAU*1.01),ivory,.07)
    k.stars([[-.5,.4],[.55,.44],[.3,-.42],[-.6,-.12],[.12,.56]],.045,ivory);k.top('EXPEDITION',ivory);k.foot('SIXTY-ONE',ivory)}},
  {form:'oval',twill:0x2d6f9d,edge:0xe6dfca,draw(k){
    k.fill(circle(.3,.38,.12,22),gold);k.fill(bird(-.12,.02,.72),ivory);k.line([[-.95,-.24],[-.4,-.36],[.2,-.32],[.95,-.42]],navy,.03)
    k.word('62',.5,-.42,.2,ivory);k.top('EXPEDITION',navy,.64,.11)}},
  {form:'triangle',twill:0x101a2e,edge:sky,draw(k){
    k.fill([[-.62,-.5],[-.52,-.62],[.18,.12],[.05,.24]],0x35618b);k.fill([[-.4,-.4],[-.32,-.46],[.18,.12],[.1,.2]],ivory)
    k.fill(circle(.15,.14,.19,18),ivory);k.stars([[-.25,.22],[.32,-.12],[.5,-.42],[.05,-.34]],.05,gold);k.word('EXPEDITION 63',0,-.7,.1,ivory)}},
  {form:'shield',twill:0x7c2a27,edge:gold,draw(k){
    k.fill([[-.52,-.3],[.52,-.3],[.36,-.52],[-.34,-.52]],0x6b4a2c);k.line([[0,-.3],[0,.6]],0x6b4a2c,.05)
    k.fill([[.05,-.22],[.05,.5],[.46,-.12]],ivory);k.fill([[-.05,-.22],[-.05,.38],[-.44,-.1]],0xd8cfb6)
    for(let i=0;i<4;i++)k.line([[-.6+.32*i,-.62],[-.5+.32*i,-.56],[-.4+.32*i,-.62]],sky,.045)
    k.stars([[-.45,.52],[.42,.5]],.07,gold);k.word('64',0,-.82,.2,gold);k.word('EXPEDITION',0,.73,.09,ivory)}},
  {form:'round',twill:0x1f4a34,edge:0xd9d3bd,draw(k){
    k.line([[0,-.42],[0,.12]],0x7a5a36,.09);for(const [x,y,r] of [[0,.32,.24],[-.24,.14,.19],[.24,.14,.19]])k.fill(circle(r,x,y,18),0x7fae6c)
    for(const s of [-1,1])k.line([[0,-.42],[s*.22,-.52],[s*.5,-.44]],0x7a5a36,.05)
    k.stars([[0,.36],[-.2,.18],[.22,.12]],.045,gold);k.top('EXPEDITION',ivory);k.foot('65',ivory,.72,.2)}},
  {form:'hexagon',twill:0x1a2140,edge:0x8fb4c7,draw(k){
    const p:Points=[[-.56,.38],[-.26,.22],[.02,.26],[.24,.04],[.6,.12],[.52,-.26],[.2,-.22]]
    k.line([...p,p[3]],0x7d92b8,.02);k.stars(p,.085,ivory);k.word('EXPEDITION',0,.68,.11,silver);k.word('66',0,-.62,.26,gold)}},
  {form:'round',twill:0x0f2b3d,edge:teal,draw(k){
    k.fill([...circle(.33,.2,.22,20,-1.2,2.7),...circle(.27,.3,.3,16,2.75,-1.3)],ivory)
    k.fill([[-.78,-.2],[-.5,.1],[-.16,.12],[.02,-.04],[-.14,-.02],[-.2,-.12],[.1,-.3],[.5,-.22],[.79,-.14],[.7,-.42],[.4,-.7],[0,-.8],[-.45,-.67]],teal)
    k.line([[-.5,.1],[-.16,.12],[.02,-.04]],ivory,.05);k.top('EXPEDITION',ivory);k.word('67',0,-.52,.24,ivory)}},
  {form:'square',twill:0xc7c0a8,edge:navy,draw(k){
    k.fill([[-.14,-.5],[.14,-.5],[.09,.3],[-.09,.3]],scarlet);k.fill([[-.12,.3],[.12,.3],[.12,.42],[0,.52],[-.12,.42]],navy)
    k.fill([[.1,.36],[.8,.56],[.8,.24]],gold);k.fill([[-.1,.36],[-.8,.5],[-.8,.28]],gold)
    k.line([[-.115,-.1],[.115,-.1]],ivory,.09);k.fill([[-.8,-.5],[.8,-.5],[.8,-.62],[-.8,-.62]],navy);k.word('EXPEDITION 68',0,-.75,.12,navy)}},
  {form:'oval',twill:0x16324f,edge:orange,draw(k){
    k.fill([[-.72,.02],[-.4,.3],[.1,.32],[.52,.12],[.7,.3],[.92,.34],[.8,.14],[.92,-.06],[.68,-.02],[.4,-.16],[-.1,-.26],[-.5,-.2]],0x6f8ba1)
    k.fill([[-.66,-.02],[-.3,-.08],[.2,-.1],[-.1,-.26],[-.5,-.2]],ivory);k.fill(circle(.035,-.46,.12,10),deep)
    for(const s of [-1,0,1])k.line([[-.42,.36],[-.42+s*.12,.52+.05*Math.abs(s)]],sky,.035)
    k.word('EXPEDITION 69',0,-.53,.115,orange)}},
  {form:'drop',twill:0x24262d,edge:gold,draw(k){
    k.fill([[0,.78],[.2,.42],[.42,.12],[.4,-.2],[.2,-.42],[0,-.48],[-.2,-.42],[-.4,-.2],[-.3,.14],[-.1,.3]],orange)
    k.fill([[.02,.4],[.2,.08],[.18,-.22],[0,-.36],[-.18,-.2],[-.12,.06]],gold);k.fill(ship(.02,-.12,.2),ivory)
    k.word('70',0,-.7,.22,ivory)}},
  {form:'round',twill:0xd4cdb8,edge:scarlet,draw(k){
    k.line(Array.from({length:49},(_,i)=>{const t=i*TAU/48;return [.17*(Math.sin(t)+2*Math.sin(2*t)),-.05+.17*(Math.cos(t)-2*Math.cos(2*t))]}),navy,.1)
    k.stars([[0,-.05]],.1,scarlet);k.top('EXPEDITION',navy);k.foot('71',navy,.74,.17)}},
  {form:'shield',twill:0x2b4d63,edge:0xe2dcc8,draw(k){
    for(let i=0;i<13;i++){const t=i/12*2-1,x=.26*Math.cos(t*4.2),y=t*.52+.06
      k.line([[-x,y],[x,y]],i%2?gold:rose,.03)}
    for(const s of [-1,1])k.line(Array.from({length:21},(_,i)=>{const t=i/10-1;return [s*.26*Math.cos(t*4.2),t*.56+.06]}),ivory,.055)
    k.word('EXPEDITION',0,.73,.09,ivory);k.word('72',0,-.72,.22,ivory)}},
  {form:'hexagon',twill:0x5d2430,edge:ivory,draw(k){
    k.line(circle(.56,0,0,41),gold,.03);k.fill(ship(0,.02,.56),ivory);k.fill([[-.07,-.36],[.07,-.36],[0,-.62]],orange)
    k.line([[-.2,.0],[.2,.0]],navy,.05);k.word('CREW NINE',0,-.74,.1,gold);k.word('ORBITAL',0,.72,.11,ivory)}},
  {form:'round',twill:0x39434b,edge:0xe8b13a,draw(k){
    const box=(x:number,y:number,c:Paint)=>k.fill([[x-.14,y-.12],[x+.14,y-.12],[x+.14,y+.12],[x-.14,y+.12]],c)
    box(-.16,-.14,0xc9a56b);box(.16,-.14,0xb98d52);box(0,.13,0xd8b77e);for(const [x,y] of [[-.16,-.14],[.16,-.14],[0,.13]])k.line([[x,y-.12],[x,y+.12]],scarlet,.035)
    k.line([[-.56,-.34],[.56,-.34]],silver,.05);k.top('CARGO OPS',gold);k.foot('NOD 1',gold,.76,.15)}},
  {form:'diamond',twill:leaf,edge:gold,draw(k){
    for(let i=0;i<5;i++)for(const s of [-1,1]){const y=-.4+.2*i
      k.fill([[0,y],[s*.12,y+.05],[s*(.4-.05*i),y+.26],[s*.14,y+.24]],0x9cc37c)}
    k.line([[0,-.56],[0,.66]],ivory,.035);k.word('VEG',0,-.76,.16,ivory)}},
  {form:'oval',twill:ink,edge:silver,draw(k){
    k.line([[-.7,-.2],[-.5,-.2],[-.4,.12],[-.24,-.42],[-.08,.42],[.06,-.3],[.16,-.2],[.7,-.2]],0x5dc18a,.045)
    k.fill(mirror([[0,.3],[.12,.42],[.26,.36],[.28,.2],[0,-.08]]).map(([x,y])=>[x+.44,y+.06]),scarlet);k.top('MEDICAL OFFICER',silver,.68,.1)}},
  {form:'square',twill:0x1d3152,edge:orange,draw(k){
    k.fill(circle(.4,0,.1,30),0x2f2f33);k.fill(circle(.29,0,.1,26),0x5b7f9b);k.fill(circle(.17,0,.1,20),deep);k.fill(circle(.06,.1,.2,10),ivory)
    k.line([[-.62,.5],[-.62,.66],[-.44,.66]],ivory,.04);k.line([[.62,.5],[.62,.66],[.44,.66]],ivory,.04)
    k.line([[-.62,-.3],[-.62,-.44],[-.44,-.44]],ivory,.04);k.line([[.62,-.3],[.62,-.44],[.44,-.44]],ivory,.04);k.word('EARTH OBS',0,-.68,.15,orange)}},
  {form:'round',twill:0x0c3f5c,edge:0xd7d1bf,draw(k){
    k.line([[0,-.42],[0,.44]],ivory,.07);k.line([[-.2,.24],[.2,.24]],ivory,.06);k.line(circle(.09,0,.52,14).concat([[.09,.52]]),ivory,.045)
    k.line(circle(.4,0,-.02,18,Math.PI*1.1,Math.PI*1.9),ivory,.07);k.fill([[-.48,-.06],[-.3,-.1],[-.44,-.26]],ivory);k.fill([[.48,-.06],[.3,-.1],[.44,-.26]],ivory)
    k.top('BERTHING TEAM',gold,.8,.13);k.foot('EST 2009',gold,.8,.12)}},
  {form:'triangle',twill:0x6a7f43,edge:0x2a3320,draw(k){
    k.fill([[-.5,-.42],[0,.34],[.5,-.42]],0x465a2c);k.fill([[-.2,-.42],[0,-.02],[.2,-.42]],gold);k.line([[0,.34],[0,.62]],ivory,.03)
    k.fill([[0,.62],[.24,.54],[0,.46]],scarlet);k.word('CAMP NODE',0,-.65,.13,ivory)}},
  {form:'shield',twill:0xb9bfc2,edge:navy,draw(k){
    k.fill(spokes(12,.42,.34,0,.04),navy);k.fill(circle(.17,0,.04,18),0xb9bfc2);k.line([[-.5,-.44],[.5,.5]],scarlet,.1);k.line([[-.5,.5],[.5,-.44]],scarlet,.1)
    k.word('MAINTENANCE',0,.73,.085,navy);k.word('IFM',0,-.72,.2,navy)}},
]

// The emblem shows from across the node, so it stays with the room. Only
// the small lettering waits until someone comes close.
export function crewPatch(b:Build,p:XYZ,d:number,index:number,turn=0){
  const {form,twill,edge,draw}=designs[index%designs.length]
  const u=d/2,place=(z:number)=>(x:number,y:number):XYZ=>[x*u,y*u,z]
  b.at(p,()=>{
    const outline=outlines[form].map(([x,y])=>[x*u*.97,y*u*.97])
    stamp(b,polygon(outline),.0021,.0021,twill,'soft')
    const ring=outlines[form].flatMap(([x,y],i,all):Points=>{
      // Extra points keep the corners of a cut patch from rounding off.
      const [X,Y]=all[(i+1)%all.length],l=Math.hypot(X-x,Y-y)
      return l>.3?[[x,y],[x+.06*(X-x),y+.06*(Y-y)],[x+.94*(X-x),y+.94*(Y-y)]]:[[x,y]]
    }).map(([x,y]):XYZ=>[x*u,y*u,.0016])
    const curve=new CatmullRomCurve3(ring.map(p=>new Vector3(...p)),true,'centripetal')
    const hem=new TubeGeometry(curve,Math.max(44,Math.min(56,ring.length*2)),Math.min(.0026,.045*u),4,true)
    b.piece(hem,new Matrix4(),edge,'soft')
    hem.dispose()
    let z=.0021
    const next=()=>z+=.00042
    const kit:Kit={
      fill:(points,c)=>stamp(b,polygon(points.map(([x,y])=>[x*u,y*u])),next(),0,c,'soft'),
      line:(points,c,w=.04)=>sew(b,[points as Trace],place(next()),w*u,w*u>.0024?.0004:.0002,c),
      stars:(at,size,c)=>{next();for(const [x,y] of at)stamp(b,polygon(spokes(4,size,size*.4,x,y).map(([x,y])=>[x*u,y*u])),z,0,c,'soft')},
      top:(text,c,r=.76,h=.15)=>{next();b.detail(()=>arch(b,z,r*u,h*u,text,c,{lift:.0002}))},
      foot:(text,c,r=.77,h=.14)=>{next();b.detail(()=>arch(b,z,-r*u,h*u,text,c,{lift:.0002}))},
      word:(text,x,y,h,c)=>{
        const {runs,width}=script(text)
        const at=z+.0004,put=()=>sew(b,runs,(s,t)=>[(x+(s-width/2)*h)*u,(y+(t-.5)*h)*u,at],h*u*.17,h*u>.012?.0004:.0002,c)
        if(h>.17)put()
        else b.detail(put)
      },
    }
    draw(kit)
  },[0,0,turn])
}
