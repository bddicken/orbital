import {CatmullRomCurve3,Matrix4,Vector3} from 'three'
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js'
import {Build,Random,TAU,palette as p,type Paint,type Rect,type XYZ} from './mesh'
import {stitching} from './weave'
import {cargoCard,cargoLanguage,cargoTag,cargoNotice,cargoStencil} from './atlas'

const identity=new Matrix4(),pair=[-1,1]
export type Patch=(u:number,v:number)=>XYZ
// A curved rectangular patch with the same UV convention as Build.decal.
// Used for a woven label or piece of webbing laid over an uneven bag.
export function textile(b:Build,point:Patch,n:number,m:number,paint:Paint,print?:Rect){
  const panel=new ParametricGeometry((u,v,out)=>out.set(...point(u,v)),n,m)
  if(!print)stitching(panel,n,m)
  b.piece(panel,identity,paint,print?'print':'soft',print)
}

// Crews write the bag number on the cloth with a broad marker. Each stroke
// is a ribbon laid on the folds, so it stays sharp at arm's length and
// costs no room on the label atlas.
const strokes:Record<string,number[][]>={
  '0':[[.3,1,.08,.8,.05,.3,.22,.02,.45,.08,.57,.4,.52,.85,.3,1]],
  '1':[[.12,.78,.34,1,.32,0]],
  '2':[[.06,.8,.2,.98,.46,.96,.52,.72,.3,.36,.04,.02,.58,.05]],
  '3':[[.07,.93,.4,.98,.5,.78,.24,.55,.52,.4,.5,.12,.24,0,.04,.1]],
  '4':[[.42,1,.05,.36,.58,.38],[.42,.66,.4,0]],
  '5':[[.54,.98,.14,.97,.09,.57,.38,.6,.55,.36,.42,.06,.06,.03]],
  '6':[[.46,.98,.14,.62,.06,.24,.26,0,.5,.12,.46,.42,.12,.36]],
  '7':[[.05,.96,.56,.97,.22,0]],
  '8':[[.3,.53,.1,.74,.3,1,.5,.76,.3,.53,.07,.26,.28,0,.54,.24,.3,.53]],
  '9':[[.5,.72,.28,.52,.08,.74,.26,1,.5,.86,.44,0]],
  'M':[[.03,0,.08,1,.3,.4,.54,1,.6,0]],
  'C':[[.56,.84,.3,1,.07,.66,.1,.2,.34,0,.56,.16]],
  'J':[[.5,1,.5,.2,.32,.0,.1,.14]],
  'L':[[.1,1,.08,.04,.52,.05]],
  'A':[[.03,0,.3,1,.58,0],[.14,.36,.48,.36]],
  'B':[[.1,0,.1,1,.44,.94,.46,.6,.1,.54],[.1,.54,.5,.48,.52,.08,.1,0]],
  'W':[[.02,1,.14,0,.3,.62,.46,0,.6,1]],
  'P':[[.1,0,.1,1,.46,.94,.5,.62,.1,.48]],
  'T':[[.02,.96,.56,.98],[.32,.94,.27,.02]],
  '.':[[.24,.02,.3,.055,.26,.1]],
  '-':[[.12,.46,.46,.48]],
}
export function marker(b:Build,at:Patch,text:string,size:number,ink:Paint=0x23242a,pen=.0052){
  let x=-text.length*.36*size
  for(const letter of text){
    for(const line of strokes[letter]??[]){
      const pts:number[][]=[]
      if('0235689CJPB'.includes(letter)){
        const knots=Array.from({length:line.length/2},(_,i)=>new Vector3(x+size*line[2*i],size*(line[2*i+1]-.5),0))
        const curve=new CatmullRomCurve3(knots,false,'centripetal')
        const n=Math.max(line.length,Math.ceil(curve.getLength()/.013))
        for(let i=0;i<=n;i++){const q=curve.getPoint(i/n);pts.push([q.x,q.y])}
      }else for(let i=0;i+3<line.length;i+=2){
        const [a,c,d,e]=line.slice(i,i+4),n=Math.max(1,Math.ceil(Math.hypot(d-a,e-c)*size/.016))
        for(let k=i?1:0;k<=n;k++)pts.push([x+size*(a+(d-a)*k/n),size*(c+(e-c)*k/n-.5)])
      }
      const rim=pts.map(([u,v],i)=>{
        const a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)]
        const dx=c[0]-a[0],dy=c[1]-a[1],l=Math.hypot(dx,dy)||1,h=pen/2
        return [at(u-dy/l*h,v+dx/l*h),at(u+dy/l*h,v-dx/l*h)]
      })
      for(let i=1;i<rim.length;i++)b.quad(rim[i-1][1],rim[i][1],rim[i][0],rim[i-1][0],ink,'soft')
    }
    x+=.72*size
  }
}

// Ladder-lock on webbing, drawn at the strap's own width.
function buckle(b:Build,w:number,strap:Paint){
  for(const s of pair)b.box([0,s*.0145,.001],[w*1.3,.005,.008],p.dark,'polymer')
  for(const s of pair)b.box([s*w*.6,0,.002],[.005,.031,.008],p.dark,'polymer')
  b.box([0,0,.003],[w*1.2,.006,.007],p.gray,'metal')
  b.box([0,-.014,.006],[w,.034,.003],strap,'soft')
  b.box([0,-.03,.007],[w*1.03,.005,.0045],strap,'soft')
}
function pull(b:Build,at:XYZ,side:number,tint:Paint){
  const [x,y,z]=at
  b.box([x,y,z+.003],[.02,.012,.008],p.bolt,'metal')
  b.box([x,y,z+.008],[.011,.006,.004],p.silver,'metal')
  b.cable([[x,y,z+.007],[x-side*.005,y-.012,z+.014],[x-side*.013,y-.03,z+.012],[x-side*.016,y-.047,z+.004]],.0024,tint,'soft',6,4)
  b.box([x-side*.0165,y-.052,z+.003],[.009,.017,.005],tint,'soft')
}

export type BagKind='transfer'|'large'|'flap'|'net'|'labelled'
interface Look {kind:BagKind;cloth:Paint;edge:Paint;tape:Paint;web:Paint;ink:Paint}
const white=[0xe9e7df,0xe4e0d3,0xedebe5,0xdfdccf,0xe6e4dc]
const looks={
  gray:{cloth:0x9da3a6,edge:0x73797d,tape:0x62686c,web:0x50565b,ink:0x1f2125},
  tan:{cloth:0xc6b38f,edge:0xa28f6a,tape:0xb3a582,web:0x8f7f5e,ink:0x26241f},
  blue:{cloth:0x30496f,edge:0x203552,tape:0x18294a,web:0x20293a,ink:0xe9e9e2},
  olive:{cloth:0x8a8c74,edge:0x66684f,tape:0x55573f,web:0x42442f,ink:0x1d1e19},
}
function choose(s:Random,small:number,area:number):Look{
  const t=s.f(),large=small>.4||area>.29
  const kind:BagKind=large?t<.5?'large':t<.72?'transfer':t<.84?'flap':t<.92?'labelled':'net':
    t<.5?'transfer':t<.68?'flap':t<.84?'net':t<.95?'labelled':'large'
  const c=s.f()
  const tone=kind==='labelled'?c<.8?looks.blue:looks.gray:kind==='large'?c<.82?undefined:looks.tan:
    kind==='flap'?c<.35?undefined:c<.62?looks.gray:c<.86?looks.tan:looks.olive:
    c<.68?undefined:c<.8?looks.gray:c<.92?looks.tan:looks.blue
  return tone?{kind,...tone}:{kind,cloth:s.pick(white),edge:s.pick([0xc9c5b8,0xb6b3a9,0xd3cfc2]),tape:s.pick([0xf0efe9,0xb9b6ac,0xc6c9c8,0x8b8e8f]),
    web:s.pick([0xdedbd0,0xc4c1b5,0xd0c9b2,0x8f9390]),ink:0x23242a}
}
// Contents of a net-fronted bag: wrapped packets of different sizes.
const goods=[0xcfd3d2,0xe2dfd5,0xe2dfd5,0xb3a489,0x596a80,0xb9bfc3,0x9a9d9c,0xc9bfa4,0x6d6257,0x8b4a3c]

export function bag(b:Build,r:Random,center:XYZ,w:number,h:number,d:number,rotation=0,
  {card:own,code,packed=false,barcode=false,...wish}:Partial<Look>&{card?:Rect;code?:string;packed?:boolean;barcode?:boolean}={}){
  // The callers' generator advances exactly as it always has, so a change
  // to a bag never rearranges the rest of its room.
  r.f();const index=Math.floor(r.f()*12)
  if(r.chance(.35))r.f()
  const s=new Random(r.seed),look={...choose(new Random(r.seed^0x5bd1e995),Math.min(w,h),w*h),...wish}
  // A bag with a card of its own needs a pocket to show it in.
  if(own&&(look.kind==='net'||look.kind==='flap'))look.kind='transfer'
  const {kind,cloth,edge,tape,web,ink}=look
  const a=s.range(0,TAU),c=s.range(0,TAU),small=Math.min(w,h)
  const firm=kind==='transfer'||kind==='labelled',net=kind==='net',big=kind==='large'
  // The full-height BEAM stowage faces need more than one sample per
  // fold, especially where the cloth gathers at the ends of a seam.
  const moduleBag=wish.kind==='large'&&code!==undefined
  const fullness=firm?s.range(.7,.95):s.range(.9,1.29),crease=big?1.45:firm?.62:1
  const straps=kind==='transfer'||kind==='flap'||kind==='labelled'
  const across=kind==='transfer'&&w>h*1.25
  // Upright straps stand far enough apart for the pocket between them.
  const wide=Math.min(.044,small*.12)
  const place=Math.max(s.range(.5,.66),firm&&!across?(Math.min(w*.37,h*.45,.18)*.565+wide*.6)/(w*.467):0)
  b.at(center,()=>{
    // Coordinates cover [-1, 1] in each dimension. The tight bands sit
    // in two shallow troughs while the loose cloth bellies out between.
    const drape=(x:number,y:number):XYZ=>{
      const xx=x*x,yy=y*y,rim=Math.max(xx,yy)
      const t=across?y:x,slack=(1-xx*xx)*(1-yy*yy)
      const press=straps?Math.exp(-((Math.abs(t)-place)**2)*219):
        big?.55*Math.exp(-((Math.abs(x)-.36)**2)*420)+.55*Math.exp(-((Math.abs(y)-.36)**2)*420):0
      const wrinkle=crease*(.0036*Math.sin(9*x+4*y+a)+.0033*Math.sin(11*y-4*x+c)+
        .0026*Math.sin(13*y+5*x+a+2*Math.cos(6*x)))*(.24+.76*rim)
      const gather=moduleBag?.008*(.24+rim)*(
        Math.sin(15*y+3*x+a)*Math.sin(9*x-2*y+c)+
        .46*Math.cos(19*x+7*y+a)*Math.sin(11*y+c)):0
      // Overfilled transfer bags have round shoulders, with radiating
      // puckers where the zip constrains the extra material at a corner.
      const fullnessAtEdge=packed?rim**3*(.0062*Math.sin(18*x-13*y+a+1.4*Math.cos(6*x+7*y+c))-.016):0
      const depth=fullnessAtEdge+gather+d*(.813+.103*slack)+.016*fullness*Math.sin(Math.PI*(1-rim)*.68)+wrinkle-Math.min(.014,d*.087)*press*slack
      if(net)return [x*w*.467*(1-.023*yy*yy),y*h*.46*(1-.025*xx*xx),depth]
      return [x*w*.467*(1-.062*yy*yy)+.006*Math.sin(3*y+a)*xx,
        y*h*.46*(1-.065*xx*xx)+.0045*Math.sin(4*x+c)*yy,depth]
    }
    // A pair of successive rings shares its knots all the way around,
    // including the corners. No duplicate end points at a turn.
    const border=(n:number,m:number,at:Patch)=>{
      const out:XYZ[]=[]
      for(let i=0;i<n;i++)out.push(at(i/n,0))
      for(let i=0;i<m;i++)out.push(at(1,i/m))
      for(let i=0;i<n;i++)out.push(at(1-i/n,1))
      for(let i=0;i<m;i++)out.push(at(0,1-i/m))
      return out
    }
    const columns=moduleBag?26:packed?18:net?10:w<.52?12:14
    const rows=moduleBag?24:packed?18:net?8:h<.51?10:12,X=w*.467,Y=h*.46
    const rim=(k:number,z=0)=>border(columns,rows,(u,v)=>{
      const p=drape(k*(2*u-1),k*(2*v-1));p[2]+=z;return p
    })
    const outer=rim(1),inside=net||kind==='flap'?1:big?.94:.91
    const zipAt=1-(1-inside)*.5
    // Sample the actual triangles on which the webbing and pockets
    // are sewn. An analytic surface can miss a crease by several mm.
    const top=d*.84+.013
    const clothGrid=(face:Patch,n:number,m:number)=>{
      const grid=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>face(i/n,j/m)))
      return (x:number,y:number,lift=0):XYZ=>{
        const u=x*n,v=y*m
        const i=Math.max(0,Math.min(n-1,Math.floor(u))),j=Math.max(0,Math.min(m-1,Math.floor(v)))
        const f=u-i,g=v-j,a=grid[j][i+1],c=grid[j+1][i],o=f+g<1?grid[j][i]:grid[j+1][i+1]
        const [k,l]=f+g<1?[f,g]:[1-g,1-f]
        return [0,1,2].map(q=>o[q]+k*(a[q]-o[q])+l*(c[q]-o[q])+(q===2?lift:0)) as XYZ
      }
    }
    const front:Patch=(u,v)=>drape(inside*(2*u-1),inside*(2*v-1))
    const panel=clothGrid(front,columns,rows)
    const skin=(x:number,y:number,lift=0):XYZ=>net?[x*X,y*Y,top+lift]:panel(.5+x/(2*inside),.5+y/(2*inside),lift)
    const at=(x:number,y:number,lift:number):Patch=>(u,v)=>skin(x+u/X,y+v/Y,lift)
    const frame=.78
    if(net){
      // A recessed lining carries the packets. Each diagonal terminates
      // in the turned edge of the hem and clears the other set of cords.
      const well=Math.min(.076,d*.42)
      const ring=(k:number,z:number)=>border(columns,rows,(u,v)=>skin((2*u-1)*k,(2*v-1)*k,z))
      b.loft([outer,ring(.94,0),ring(frame,0),ring(frame,-well)],i=>i===1?edge:cloth)
      const base=(x:number,y:number)=>skin(frame*x,frame*y,-well)
      b.quad(base(-1,-1),base(1,-1),base(1,1),base(-1,1),0x3c3f42,'soft')
      const nx=Math.max(2,Math.round(w/.2)),ny=Math.max(2,Math.round(h/.18))
      const pw=X*frame*2/nx,ph=Y*frame*2/ny
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
        const x=(i+.5-nx/2+s.range(-.022,.022))*pw,y=(j+.5-ny/2+s.range(-.02,.02))*ph
        const depth=well-s.range(.009,.016),spin=s.range(-.075,.075)
        b.at([x,y,top-well+depth/2-.003],()=>b.box([0,0,0],
          [pw*s.range(.78,.845),ph*s.range(.77,.85),depth],s.pick(goods),'soft',Math.min(.017,depth*.4)),[0,0,spin])
      }
      const pitch=Math.max(.043,(w+h)/26),span=(X+Y)*frame
      for(const q of pair)for(let k=-Math.floor(span/pitch);k<=span/pitch;k++){
        const o=k*pitch,x=X*frame+.002,y=Y*frame+.002
        const lo=Math.max(-x,-y-q*o),hi=Math.min(x,y-q*o)
        if(hi-lo<.02)continue
        const cord=(t:number,s:number):XYZ=>[t-q*s,q*t+o+s,top-(q>0?.003:.006)]
        const r=.00112
        b.quad(cord(lo,-r),cord(hi,-r),cord(hi,r),cord(lo,r),0xb9b7ab,'soft')
      }
    }else{
      textile(b,front,columns,rows,cloth)
      if(kind!=='flap'){
        // Both zipper tapes and the coil form part of the lid itself.
        const coil=tape===0x8b8e8f?0x4a4c4e:0x85847c
        b.loft([outer,rim(zipAt+.01,.003),rim(zipAt-.01,.003),rim(inside)],
          (i,j)=>big&&j<columns?edge:i===1?coil:tape,shade=>shade===coil?'rubber':'soft')
      }
    }
    // Fold the sides into the flat rear seam.
    const gusset=[outer]
    for(const [j,depth] of [.61,.23].entries())gusset.push(outer.map(([x,y,z],i):XYZ=>{
      const fold=crease*(.007*Math.cos(a+1.576*i+2*j)+.003*Math.cos(i*.61+c-j))*(1-j*.13)
      const scale=j?1.035:1.052
      return [x*scale+fold,y*scale+fold*.63,d*depth+fold*.42+(z-d*.813)*.23]
    }))
    const back=(u:number,v:number):XYZ=>[(u-.5)*w*.846,(v-.5)*h*.83,-.03*d]
    if(packed){
      const shoulder=outer.map(([x,y,z],i):XYZ=>{
        const [a,b]=gusset[1][i]
        return [x*.48+a*.53,y*.48+b*.53,z-d*.056]
      })
      const heel=gusset[2].map(([x,y,z]):XYZ=>[x*.98,y*.98,z*.191])
      gusset.splice(1,0,shoulder)
      gusset.push(heel)
    }
    gusset.push(border(columns,rows,back))
    b.loft([...gusset].reverse(),i=>kind==='flap'&&i===2?edge:cloth)
    b.quad(back(0,0),back(0,1),back(1,1),back(1,0),cloth,'soft')

    const flapEdge=-.04+.03*Math.sin(a)
    let cover=skin
    if(kind==='flap'){
      // Turn the bound edge down over the bag. The centre panel, rolled
      // lip and return share the same outline, including the corner folds.
      const flap=(k:number,lift:number,down=false):Patch=>(u,v)=>{
        const x=(u*2-1)*.97*k,y=flapEdge+(.97-flapEdge)*(.5+(v-.5)*k)
        const arch=.012*(1-v)*Math.cos(x*Math.PI/2)
        return skin(x,y,lift+(down?0:arch))
      }
      const lid=flap(.95,.008)
      const rim=(face:Patch)=>border(columns,6,face)
      textile(b,lid,columns,6,cloth)
      b.loft([rim(flap(1,-.003,true)),rim(flap(1,.01)),rim(lid)],edge)
      const grid=clothGrid(lid,columns,6)
      cover=(x,y,lift=0)=>y<flapEdge?skin(x,y,lift):
        grid(.5+x/(1.94*.95),.5+((y-flapEdge)/(.97-flapEdge)-.5)/.95,lift)
    }
    const strap=(side:number):Patch=>(u,v)=>{
      const t=across?u:v,k=across?v:u
      const run=(t*2-1)*(kind==='flap'?.94:inside),cross=side*place+(k-.5)*wide/(across?Y:X)
      // Sink both selvedges and both ends into the cloth.
      const z=t===0||t===1||k===0||k===1?-.0013:.0045
      return across?cover(run,cross,z):cover(cross,run,z)
    }
    const ends=pair.map(()=>s.chance(.5)?.78:.2)
    if(straps)for(const side of pair)textile(b,strap(side),across?columns:4,across?4:rows,web)
    // Soft handles have an underside and rounded selvages. The two
    // ends stitch down, leaving room for a gloved hand between them.
    const handles:Patch[]=[]
    const grip=(x:number,y:number,length:number,upright=false,rise=.04)=>handles.push((u,v)=>{
      const along=(u-.5)*length,off=(v-.5)*(net?Math.min(.031,.136*Y):.031)
      const lift=-.0005+rise*Math.max(0,Math.sin(Math.PI*u))**.68
      return upright?cover(x-off/X,y+along/Y,lift):cover(x+along/X,y+off/Y,lift)
    })
    if(firm){
      if(across)grip(0,-place,Math.min(.27,w*.4))
      else grip(0,-.47,w*.5)
    }else if(kind==='flap')grip(0,.79,Math.min(.24,w*.42))
    else if(net)grip(0,.86,Math.min(.2,w*.4),false,.03)
    else{
      grip(-.62,.22,Math.min(.22,h*.34),true);grip(.62,.16,Math.min(.22,h*.34),true)
      if(h>.4)grip(.02,-.8,Math.min(.24,w*.4))
    }
    const plain=[0xdad6c7,0xe9e7de,0xcccac1,web]
    const tint=big?0xf1efe8:kind==='transfer'?s.pick(plain):web
    for(const q of handles){
      const section=[[1,-.0025],[.91,0],[.09,0],[0,-.0025],[.09,-.005],[.91,-.005]]
      b.loft(Array.from({length:11},(_,i)=>section.map(([v,z])=>{
        const p=q(i/10,v);p[2]+=z;return p
      })),tint)
    }
    // The inventory card is the exposed face of the pocket. Its binding
    // turns down into the cloth. Small stencils sit in the lower net hem.
    const slim=net||kind==='flap'||(barcode||big&&index%3===2)&&!own
    const wid=Math.min(w*.42,h*.5,big?.2:.19,firm&&!across?2*(place*X-wide*.6)/1.13:1)
    const width=net?Math.min(wid*.62,Y*.30):slim?wid*.715:wid,height=width*(slim?.44:.64)
    const cardAt=kind==='transfer'?across?[0,Math.min(.09+.09*Math.sin(c),place-(wide*.6+height*.56)/Y)]:[0,.17+.05*Math.sin(c)]:
      kind==='labelled'?[0,.08]:kind==='flap'?[s.pick([-.02,.02]),.46]:net?[0,-.86]:[0,Math.min(.62,.9-.56*height/Y)]
    const card=(k:number,lift:number):Patch=>(u,v)=>cover(cardAt[0]+(u-.5)*width*k/X,cardAt[1]+(v-.5)*height*k/Y,lift)
    const n=slim?4:6,m=slim?2:4
    const welt=(k:number,z:number)=>border(n,m,card(k,z))
    b.loft([welt(1.11,-.004),welt(1.1,.0117),welt(1,.0107)],kind==='labelled'?0xb9bdbd:0xc9c6bb)
    const face=card(1,.0107)
    if(barcode&&code&&!own){
      // A short label with a handwritten inventory number. Use just the
      // bars on the stock tag and follow the fold below them with the pen.
      const [u,v,w,h]=cargoTag(index),blank:Patch=(x,y)=>face(x,y*.5)
      textile(b,(x,y)=>face(x,.5+.5*y),n,1,0xfffefa,[u,v,w,h*.62])
      textile(b,blank,n,1,0xf4f3e9)
      const paper=clothGrid(blank,n,1),size=Math.min(height*.31,width/(1+code.length*.72))
      marker(b,(x,y)=>paper(.5+x/width,.5+y/(height*.5),.0012),code,size,ink,size*.115)
    }else textile(b,face,n,m,0xfffefa,own??(slim?cargoTag(index):kind==='labelled'?cargoStencil(index):cargoCard(index)))

    // The module bags are identifiable from the hatch. Keep their
    // broad inventory strokes even when close-up fittings are off.
    if(moduleBag)marker(b,at(0,-.51,.0036),code,.085,ink,.0052)
    b.fitting('Cargo bag',[0,0,0],w,h,()=>b.detail(()=>{
      const flat=(q:Patch,n:number,m:number,c:Paint,print?:Rect)=>{
        if(print)return textile(b,q,n,m,c,print)
        for(let i=0;i<n;i++)for(let j=0;j<m;j++)
          b.quad(q(i/n,j/m),q((i+1)/n,j/m),q((i+1)/n,(j+1)/m),q(i/n,(j+1)/m),c,'soft')
      }
      const block=(x:number,y:number,size:number,height:number,c:Paint,print?:Rect)=>{
        const n=print?4:2,m=print?3:2
        const patch=(z:number):Patch=>(u,v)=>at(x,y,z)((u-.5)*size,(v-.5)*height)
        const lift=print?.006:.0045
        b.loft([border(n,m,patch(-.002)),border(n,m,patch(lift))],c)
        textile(b,patch(lift),n,m,c,print)
        return patch(lift)
      }
      let noticeSide=-1
      if(kind!=='flap'&&!net){
        const y=s.range(-.3,.5),side=s.pick(pair)
        noticeSide=-side
        const slider=(t:number,color:Paint)=>{
          const j=Math.round((t+1)*rows/2)
          const q=drape(side*zipAt,zipAt*(j*2/rows-1))
          q[2]+=.002
          pull(b,q,side,color)
        }
        slider(y,s.pick([0x2b2e32,0xb0432f,0xd9d5c6]))
        if(!big||s.chance(.5))slider(y-.05/Y-.12,0x2b2e32)
      }
      if(straps)for(const [i,side] of pair.entries()){
        const count=across?columns:rows
        const t=kind==='flap'?.5-1/rows:Math.round(ends[i]*count)/count
        const q=strap(side),u=across?t:.5,v=across?.5:t
        const span=(u:number,v:number)=>new Vector3(...q(u,v))
        const right=span(u+.05,v).sub(span(u-.05,v))
        const up=span(u,v+.05).sub(span(u,v-.05))
        const normal=new Vector3().crossVectors(right,up).normalize()
        b.face(q(u,v),normal,across?right:up,()=>buckle(b,wide,web))
      }
      for(const [i,q] of handles.entries()){
        if(big||kind==='transfer'&&i===0&&s.chance(.45))
          flat((u,v)=>{const m=q(.2+u*.6,.09+v*.82);return [m[0],m[1],m[2]+.0026]},6,1,0xffffff,cargoNotice(0))
      }
      // Hook-and-loop squares hold cue cards and other bags.
      const space=across?.89-place-wide*.59/Y:.24,rail=.89-space*.5
      const spare=kind==='transfer'?across?[[-.67,rail],[.67,-rail]]:[[-.24,.74],[.24,.74]]:big?[[.79,-.12],[.78,.76]]:
        kind==='flap'?[[-.75,-.76],[.75,-.76]]:kind==='labelled'?[[-.28,.74],[.28,.74]]:[]
      for(const [x,y] of spare)block(x,y,Math.min(.045,X*.187),Math.min(.04,Y*space*.93),s.pick([0xf0eee6,0xd8d5ca,0xb7b5ac]))
      const {x:wx,y:wy,z:wz}=b.point([0,0,0]),digits=Math.abs(Math.round(wx*7919+wy*3571+wz*5023))
      const serial=code??(big&&!cargoLanguage()?['M01-1','M03-1','M02-1','M01-2'][digits%4]+String(digits%997).padStart(3,'0'):String(1010+digits%1187))
      // A number between two straps has to fit there.
      const gap=straps&&!across?2*(place*X-wide*.84-.006)/(serial.length*.72):1
      const size=Math.min(big?.085:.062,small*.17,gap)
      // A named transfer gets a sewn-on number tab. Draw on its actual
      // triangles so the tab and its handwriting flex with the contents.
      const number=(x:number,y:number,height:number)=>{
        if(!code)return marker(b,at(x,y,.0036),serial,height,ink,Math.min(.0052,height*.11))
        const size=Math.min(.023,height*.82),w=size*(1+serial.length*.72),h=size*1.66
        const patch=clothGrid(block(x,y,w,h,0xf0ede2),2,2)
        marker(b,(u,v)=>patch(.5+u/w,.5+v/h,.0018),serial,size,0x24272b,.12*size)
      }
      if(big){
        const scale=Math.min(size,h*.12,w*.67/(serial.length*.72))
        if(!moduleBag)number(0,-.51,scale)
        // Continuous quilt seams turn at the same knots as the panel.
        // Leave the bottom field clear for the large marker inscription.
        for(const q of pair){
          const j=Math.round(rows/3),k=2*inside/rows
          const lift=(u:number)=>packed&&(u===0||u===1)?-.002:.002
          flat((u,v)=>skin(q*.36+(v-.5)*.006,inside-k*Math.round(rows*2/3)*u,lift(u)),Math.round(rows*2/3),1,edge)
          flat((u,v)=>skin(inside*(2*u-1),q*(inside-j*k)+(v-.5)*.008,lift(u)),columns,1,edge)
        }
      }else if(kind==='transfer'){
        if(across){
          const start=width*.56/X+.033,scale=Math.min(size,(.81-start)*X/(serial.length*.72))
          number((start+.81)/2,0,scale)
        }else if(h>.3||code)number(0,-.743,Math.min(size,h*.08))
      }else if(kind==='flap')number(0,-.36,Math.min(size,h*.118))
      else if(code){
        if(net)number(-.493,-.86,Math.min(X*.45/(serial.length*.72),Y*.083))
        else number(0,-.743,Math.min(size,h*.08))
      }
      if(s.chance(big?.7:.3)){
        if(big){
          const label=Math.min(.105,X*.376,Y*.36)
          block(.703*noticeSide,-.785,label,label*.625,0xffffff,cargoNotice(1+index%2))
        }else if((kind==='flap'||kind==='labelled'&&!code)&&w>.3){
          const label=Math.min(.108,X*.71,Y*.42)
          block(0,-.744,label,label*.625,0xffffff,cargoNotice(1+index%2))
        }
      }
      // A second barcode on the end panels, read when bags are stacked.
      const n=columns+rows
      for(const [first,length] of [[0,columns],[columns,rows],[n,columns],[n+columns,rows]]){
        const mid=first+Math.floor(length/2)
        const on=(i:number,k:number,lift:number):XYZ=>{
          const A=gusset[packed?2:1][i%(2*n)],B=gusset[packed?3:2][i%(2*n)]
          const o=1+lift/Math.hypot(A[0],A[1])
          return [(A[0]+(B[0]-A[0])*k)*o,(A[1]+(B[1]-A[1])*k)*o,A[2]+(B[2]-A[2])*k]
        }
        if(d<.13)continue
        // A carrying loop on the ends, the tag on the longer sides.
        if((first%n===0)===(w<h)){
          const band=(t:number,k:number,depth:number):XYZ=>{
            const inset=packed?-.009:-.003,A=on(mid-2,k,inset),B=on(mid+2,k,inset)
            const x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t
            const o=1+(.029*Math.sin(Math.PI*t)+depth)/Math.hypot(x,y)
            return [x*o,y*o,A[2]+(B[2]-A[2])*t]
          }
          b.loft(Array.from({length:6},(_,i)=>[
            band(i/5,.35,0),band(i/5,.62,0),band(i/5,.485,-.003),
          ]),web)
        }
        else{
          const [u,v,k,l]=cargoTag(index+5)
          const tag=(lift:number)=>border(2,1,(i,t)=>on(mid-1+2*i,.95-.85*t,lift))
          b.loft([tag(-.001),tag(.0035)],edge)
          for(let i=0;i<2;i++)b.quad(on(mid-1+i,.95,.0035),on(mid+i,.95,.0035),on(mid+i,.1,.0035),on(mid-1+i,.1,.0035),0xfffefa,'print',[u+k*i/2,v,k/2,l])
        }
      }
    }))
  },[0,0,rotation])
}
