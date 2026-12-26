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
function buckle(b:Build,at:XYZ,w:number,tilt:XYZ,strap:Paint){
  b.at(at,()=>{
    for(const s of pair)b.box([0,s*.0145,.003],[w*1.3,.005,.007],p.dark,'polymer')
    for(const s of pair)b.box([s*w*.6,0,.003],[.005,.031,.006],p.dark,'polymer')
    b.box([0,0,.0055],[w*1.2,.004,.004],p.gray,'metal')
    b.box([0,-.033,.004],[w,.034,.0022],strap,'soft')
    b.box([0,-.05,.0052],[w*1.02,.005,.0045],strap,'soft')
  },tilt)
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

export function bag(b:Build,r:Random,center:XYZ,w:number,h:number,d:number,rotation=0,{card:own,...wish}:Partial<Look>&{card?:Rect}={}){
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
      const depth=d*(.813+.103*slack)+.016*fullness*Math.sin(Math.PI*(1-rim)*.68)+wrinkle-Math.min(.014,d*.087)*press*slack
      return [x*w*.467*(1-.062*yy*yy)+.006*Math.sin(3*y+a)*xx,
        y*h*.46*(1-.065*xx*xx)+.0045*Math.sin(4*x+c)*yy,depth]
    }
    // Everything sewn or stuck to the bag follows the triangles of its
    // cloth, so a thin label can lie close without sinking into a fold.
    const columns=14,rows=12
    const mesh=Array.from({length:rows+1},(_,j)=>Array.from({length:columns+1},(_,i)=>drape(2*i/columns-1,2*j/rows-1)))
    const skin=(x:number,y:number,lift=0):XYZ=>{
      const u=(x+1)*columns/2,v=(y+1)*rows/2
      const i=Math.max(0,Math.min(columns-1,Math.floor(u))),j=Math.max(0,Math.min(rows-1,Math.floor(v)))
      const f=u-i,g=v-j,m=mesh[j][i+1],n=mesh[j+1][i],o=f+g<1?mesh[j][i]:mesh[j+1][i+1]
      const [k,l]=f+g<1?[f,g]:[1-g,1-f]
      return [0,1,2].map(q=>o[q]+k*(m[q]-o[q])+l*(n[q]-o[q])+(q===2?lift:0)) as XYZ
    }
    const at=(x:number,y:number,lift:number):Patch=>(u,v)=>skin(x+u/(w*.467),y+v/(h*.46),lift)
    const frame=.8
    if(net){
      // The cloth forms a hem around the net. Its contents lie behind.
      const ring=(k:number,sink:number)=>{
        const out:XYZ[]=[]
        for(const q of [1,-1]){
          for(let i=0;i<columns;i++)out.push(skin(q*k*(2*i/columns-1),-q*k,-sink))
          for(let i=0;i<rows;i++)out.push(skin(q*k,q*k*(2*i/rows-1),-sink))
        }
        return out
      }
      const well=Math.min(.045,d*.3)
      b.loft([ring(1,0),ring(.9,-.003),ring(frame,0),ring(frame*.97,well)],i=>i===1?edge:cloth)
      b.box([0,0,d*.8-well],[w*.75,h*.74,.012],0x3c3f42,'soft')
      const nx=Math.max(2,Math.round(w/.2)),ny=Math.max(2,Math.round(h/.18))
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
        const px=((i+.5)/nx*2-1)*frame*.94,py=((j+.5)/ny*2-1)*frame*.94,pw=w*.72/nx,ph=h*.7/ny
        const [x,y,z]=skin(px,py,-well*s.range(.5,.62))
        b.at([x+s.range(-.1,.1)*pw,y+s.range(-.12,.12)*ph,z+s.range(-.012,.006)],()=>b.box([0,0,0],[pw*s.range(.7,1.12),ph*s.range(.66,1.15),well],s.pick(goods),'soft',Math.min(.02,well*.45)),
          [s.range(-.12,.12),s.range(-.12,.12),s.range(-.3,.3)])
      }
      const pitch=Math.max(.043,(w+h)/26),span=w*.467*frame+h*.46*frame
      for(const q of pair)for(let k=-Math.floor(span/pitch);k<=span/pitch;k++){
        // Clip each diagonal cord to the opening.
        const X=w*.467*frame,Y=h*.46*frame,o=k*pitch
        const lo=Math.max(-X,q>0?-Y-o:o-Y),hi=Math.min(X,q>0?Y-o:o+Y)
        if(hi-lo<.02)continue
        const n=Math.max(2,Math.ceil((hi-lo)/.07)),run=Array.from({length:n+1},(_,i)=>{
          const x=lo+(hi-lo)*i/n,y=q>0?x+o:o-x
          return [x/(w*.467),y/(h*.46)]
        })
        const t=.0016/(w*.467)
        for(let i=0;i<n;i++)b.quad(skin(run[i][0]+t,run[i][1],.001),skin(run[i+1][0]+t,run[i+1][1],.001),
          skin(run[i+1][0]-t,run[i+1][1],.001),skin(run[i][0]-t,run[i][1],.001),0xb9b7ab,'soft')
      }
    }else{
      const surface=new ParametricGeometry((u,v,q)=>q.set(...skin(u*2-1,v*2-1)),columns,rows)
      stitching(surface,columns,rows)
      b.piece(surface,identity,cloth,'soft')
    }
    // The outer seam follows the face exactly. Folds go around the
    // corners and into a varying depth gusset and flat rear panel.
    const loop=(k:number,lift=0)=>{
      const out:XYZ[]=[]
      for(const q of [1,-1]){
        // Turn on the grid lines of the cloth, and at the corners.
        const t=(i:number,n:number)=>q*Math.max(-k,Math.min(k,i?2*i/n-1:-1))
        for(let i=0;i<columns;i++)out.push(skin(t(i,columns),-q*k,lift))
        for(let i=0;i<rows;i++)out.push(skin(q*k,t(i,rows),lift))
      }
      return out
    }
    const border=loop(1),gusset=[border]
    for(const [j,depth] of [.68,.4,.105,-.04].entries())gusset.push(border.map(([x,y,z],i):XYZ=>{
      const fold=crease*(.007*Math.cos(a+1.576*i+2*j)+.003*Math.cos(i*.61+c-j))*(1-j*.13)
      const scale=[1.039,1.056,1.033,.956][j]
      return [x*scale+fold,y*scale+fold*.63,d*depth+fold*.42+(z-d*.813)*.23]
    }))
    b.loft([...gusset].reverse(),(i)=>kind==='flap'&&i>1?edge:cloth)
    b.box([0,0,-.025*d],[w*.846,h*.83,.038*d],cloth,'soft')
    // Zip tape around the lid with the coil down its middle. A large bag
    // opens along three sides only, a flap bag has no zip.
    const zipAt=big?.965:.9
    if(kind!=='flap'&&!net){
      b.strip(loop(zipAt+.032,.004),loop(zipAt-.032,.004),tape,'soft')
      b.strip(loop(zipAt+.007,.0052),loop(zipAt-.007,.0052),tape===0x8b8e8f?0x4a4c4e:0x85847c,'rubber')
    }
    const flapEdge=-.04+.03*Math.sin(a)
    // Height of the loose flap over the front of the bag.
    const over=(x:number,y:number)=>kind!=='flap'||y<flapEdge?0:
      .008+.012*(1-(y-flapEdge)/(1-flapEdge))*Math.max(0,Math.cos(x*Math.PI/2))
    if(kind==='flap'){
      const lid:Patch=(u,v)=>skin((2*u-1)*(.985-.02*(1-v)),flapEdge+(1.0-flapEdge)*v,over((2*u-1)*(.985-.02*(1-v)),flapEdge+(1.0-flapEdge)*v))
      textile(b,lid,columns,6,cloth)
      textile(b,(u,v)=>{const q=lid(u,v*.055);return [q[0],q[1],q[2]+.002]},10,2,edge)
      b.strip([lid(0,0),lid(.25,0),lid(.5,0),lid(.75,0),lid(1,0)],[skin(-.965,flapEdge-.01),skin(-.48,flapEdge-.01),skin(0,flapEdge-.01),
        skin(.48,flapEdge-.01),skin(.965,flapEdge-.01)],edge,'soft')
    }
    const strap=(side:number):Patch=>across?(u,v)=>skin(2*u-1,side*place+(v-.5)*2*wide/(h*.92),.0085):
      (u,v)=>skin(side*place+(u-.5)*2*wide/(w*.934),2*v-1,.0085+(kind==='flap'&&v>.5?.01:0))
    const ends=pair.map(()=>s.chance(.5)?.78:.2)
    if(straps)for(const side of pair)textile(b,strap(side),across?12:3,across?3:12,web)
    // Carrying handles stand clear of the cloth between their sewn ends.
    const handles:Patch[]=[]
    const grip=(x:number,y:number,length:number,upright=false,rise=.036)=>handles.push((u,v)=>{
      const along=(u-.5)*length,off=(v-.5)*.031,lift=.01+rise*Math.max(0,Math.sin(Math.PI*u))**.68
      return upright?at(x,y,lift)(-off,along):at(x,y,lift)(along,off)
    })
    if(kind==='transfer'||kind==='labelled'){
      if(across)grip(0,-.44,Math.min(.27,w*.4));else grip(0,-.4,w*.5)
    }else if(kind==='flap')grip(0,.8,Math.min(.24,w*.45))
    else if(net)grip(0,.905,Math.min(.2,w*.4),false,.03)
    else{
      grip(-.62,.22,Math.min(.22,h*.34),true);grip(.62,.16,Math.min(.22,h*.34),true)
      if(h>.4)grip(.02,-.8,Math.min(.24,w*.4))
    }
    const plain=[0xdad6c7,0xe9e7de,0xcccac1,web]
    const tint=big?0xf1efe8:kind==='transfer'?s.pick(plain):web
    // Drawn over the bow of each handle, printed on the two station-made bags.
    for(const q of handles)textile(b,q,10,2,tint)
    // A compliant document pocket with its inventory card.
    // Between two upright straps the pocket keeps to the space they leave.
    const wid=Math.min(w*.42,h*.5,big?.2:.19,firm&&!across?2*(place*w*.467-wide*.6)/1.13:1),tall=wid*.64
    const cardAt:[number,number]=kind==='transfer'?across?[0,.1+.1*Math.sin(c)]:[0,.17+.05*Math.sin(c)]:kind==='labelled'?[0,.08]:
      kind==='flap'?[s.pick([-.02,.02]),.46]:net?[0,-.905]:[0,.62]
    const card=(k:number,lift:number):Patch=>(u,v)=>at(...cardAt,lift)((u-.5)*wid*k,(v-.5)*tall*k)
    const tag=wid*.62
    const strip=(k:number,lift:number):Patch=>(u,v)=>at(...cardAt,lift)((u-.5)*tag*k,(v-.5)*tag*.44*k)
    if(net)textile(b,strip(1,.006),4,1,0xfffefa,cargoTag(index))
    else if(kind==='flap'||big&&index%3===2&&!own)textile(b,(u,v)=>at(...cardAt,.006+over(cardAt[0],cardAt[1]))((u-.5)*tag*1.15,(v-.5)*tag*.506),4,2,0xfffefa,cargoTag(index))
    else{
      textile(b,card(1.13,.0065),4,3,kind==='labelled'?0xb9bdbd:0xc9c6bb)
      textile(b,card(1,.0095),5,4,0xfffefa,own??(kind==='labelled'?cargoStencil(index):cargoCard(index)))
    }

    b.fitting('Cargo bag',[0,0,0],w,h,()=>b.detail(()=>{
      const flat=(q:Patch,n:number,m:number,c:Paint,print?:Rect)=>{
        if(print)return textile(b,q,n,m,c,print)
        for(let i=0;i<n;i++)for(let j=0;j<m;j++)
          b.quad(q(i/n,j/m),q((i+1)/n,j/m),q((i+1)/n,(j+1)/m),q(i/n,(j+1)/m),c,'soft')
      }
      const block=(x:number,y:number,u:number,v:number,lift:number,c:Paint,print?:Rect)=>
        flat((i,j)=>at(x,y,lift)((i-.5)*u,(j-.5)*v),Math.max(1,Math.round(u/(print?.02:.06))),Math.max(1,Math.round(v/(print?.017:.05))),c,print)
      // Bound outer seam, and a row of stitching inside it.
      if(!net){
        b.strip(loop(.999,.0016),loop(.975,.0032),edge,'soft')
        if(kind!=='flap'&&!big)b.strip(loop(.945,.0016),loop(.939,.0016),edge,'soft')
      }
      if(kind!=='flap'&&!net){
        const y=s.range(-.3,.5),q=s.pick(pair)
        pull(b,skin(q*zipAt,y,.006),q,s.pick([0x2b2e32,0xb0432f,0xd9d5c6]))
        if(!big||s.chance(.5))pull(b,skin(q*zipAt,y-.05/(h*.46)-.12,.006),q,0x2b2e32)
      }
      if(straps)for(const [i,side] of pair.entries()){
        const q=strap(side),t=kind==='flap'?.5+flapEdge*.5-.03:ends[i]
        const [x,y,z]=across?q(t,.5):q(.5,t)
        buckle(b,[x,y,z+.001],2*wide*.8,[0,0,across?Math.PI/2:0],web)
        // Box stitching where the webbing is sewn to the hem.
        for(const e of [.045,.955]){
          const P=across?(u:number,v:number)=>q(e+(u-.5)*.06,v*.86+.07):(u:number,v:number)=>q(u*.86+.07,e+(v-.5)*.06)
          for(const [u,v,k,l] of [[0,0,1,.1],[0,.9,1,.1],[0,0,.07,1],[.93,0,.07,1]])
            flat((i,j)=>{const m=P(u+i*k,v+j*l);return [m[0],m[1],m[2]+.0012]},1,1,edge)
        }
      }
      for(const [i,q] of handles.entries()){
        for(const e of [0,1])flat((u,v)=>{const m=q(e?.925+u*.09:-.015+u*.09,v*1.24-.12);return [m[0],m[1],m[2]+.002]},1,1,big?0xdcd9cf:edge)
        if(big||kind==='transfer'&&i===0&&s.chance(.45))
          flat((u,v)=>{const m=q(.2+u*.6,.12+v*.76);return [m[0],m[1],m[2]+.0032]},6,2,0xffffff,cargoNotice(0))
      }
      if(kind==='transfer'||big&&(own||index%3!==2)||kind==='labelled'){
        // The welt of the pocket and its clear front.
        const k=1.13
        for(const q of pair){
          flat((u,v)=>card(k,.0106)(q<0?u*.04:1-u*.04,v),1,3,tape)
          flat((u,v)=>card(k,.0106)(u,q<0?v*.06:1-v*.06),4,1,tape)
        }
      }
      // Hook-and-loop squares hold cue cards and other bags.
      const spare=kind==='transfer'?across?[[-.86,.72],[.86,-.72]]:[[-.24,.74],[.24,.74]]:big?[[.8,-.12],[.78,.7]]:
        kind==='flap'?[[-.3,-.62],[.3,-.62]]:kind==='labelled'?[[-.8,-.76],[.8,.76]]:[]
      for(const [x,y] of spare)block(x,y,.045,.04,.0055,s.pick([0xf0eee6,0xd8d5ca,0xb7b5ac]))
      // Reinforced corners.
      if(firm)for(const x of pair)for(const y of pair)for(const k of [0,1])
        b.quad(skin(x*.93,y*.93,.0062),skin(x*(k?.93:.8),y*(k?.8:.93),.0062),skin(x*(k?.9:.8),y*(k?.8:.9),.0062),skin(x*.9,y*.9,.0062),edge,'soft')
      const {x:wx,y:wy,z:wz}=b.point([0,0,0]),digits=Math.abs(Math.round(wx*7919+wy*3571+wz*5023))
      const serial=big&&!cargoLanguage()?['M01-1','M03-1','M02-1','M01-2'][digits%4]+String(digits%997).padStart(3,'0'):String(1010+digits%1187)
      // A number between two straps has to fit there.
      const gap=straps&&!across?2*(place*w*.467-wide*.75)/(serial.length*.72):1
      const size=Math.min(big?.085:.062,small*.17,gap)
      if(big){
        marker(b,at(0,-.45,.0026),serial,Math.min(size,w*.72/(serial.length*.72)),ink)
        // Quilting seams across the panel.
        for(const q of pair)for(const upright of [false,true])
          flat((u,v)=>upright?skin(q*.36+(v-.5)*.006,1.86*u-.93,.0017):skin(1.86*u-.93,q*.36+(v-.5)*.008,.0017),10,1,edge)
      }else if(kind==='transfer'){
        // Beside the pocket on a wide bag, below the lid on a tall one.
        if(across)marker(b,at(.0,.67,.003),serial,Math.min(size,h*.11),ink)
        else if(h>.3)marker(b,at(0,-.7,.003),serial,Math.min(size,h*.08),ink)
      }else if(kind==='flap')marker(b,at(0,-.36,.003),serial,size,ink)
      if(s.chance(big?.7:.3)){
        const y=big?-.8:kind==='flap'?-.72:kind==='labelled'?-.74:0
        if(big)block(-.62,-.76,.105,.066,.0085,0xffffff,cargoNotice(1+index%2))
        else if(y&&w>.3)block(kind==='flap'?0:.05,y,.108,.067,.0085,0xffffff,cargoNotice(1+index%2))
      }
      // A second barcode on the end panels, read when bags are stacked.
      const n=columns+rows
      for(const [first,length] of [[0,columns],[columns,rows],[n,columns],[n+columns,rows]]){
        const mid=first+Math.floor(length/2)
        const on=(i:number,k:number,lift:number):XYZ=>{
          const A=gusset[1][i%(2*n)],B=gusset[2][i%(2*n)]
          const o=1+lift/Math.hypot(A[0],A[1])
          return [(A[0]+(B[0]-A[0])*k)*o,(A[1]+(B[1]-A[1])*k)*o,A[2]+(B[2]-A[2])*k]
        }
        if(d<.13)continue
        // A carrying loop on the ends, the tag on the longer sides.
        if(length===(w<h?columns:rows)){
          const band=(t:number,k:number):XYZ=>{
            const A=on(mid-2,k,.004),B=on(mid+2,k,.004),o=1+.03*Math.sin(Math.PI*t)/Math.hypot(A[0],A[1])
            return [(A[0]+(B[0]-A[0])*t)*o,(A[1]+(B[1]-A[1])*t)*o,A[2]+(B[2]-A[2])*t]
          }
          for(let i=0;i<6;i++)b.quad(band(i/6,.35),band((i+1)/6,.35),band((i+1)/6,.62),band(i/6,.62),web,'soft')
        }
        else{
          const [u,v,k,l]=cargoTag(index+5)
          for(let i=0;i<2;i++)b.quad(on(mid-1+i,.95,.007),on(mid+i,.95,.007),on(mid+i,.1,.007),on(mid-1+i,.1,.007),0xfffefa,'print',[u+k*i/2,v,k/2,l])
        }
      }
    }))
  },[0,0,rotation])
}
