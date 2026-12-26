import {Build,Random,TAU,type Paint,type Rect,type XYZ} from '../mesh'
import {tile} from '../atlas'
import {metal as m} from './mechanical'
import {facets,sheet} from './flexible'
import {line} from './lines'
import {stowageTile} from './closeout'

const pair=[-1,1]
export function marker(text:string){
  return tile('Marker '+text,172,48,g=>{
    g.scale(.75,.75)
    g.fillStyle='#fff';g.fillRect(0,0,230,64)
    g.fillStyle='#24282f';g.textAlign='center'
    g.font='40px "Bradley Hand","Marker Felt","Noteworthy",Helvetica,sans-serif'
    g.fillText(text,115,46,218)
  })
}
export interface Cargo{
  angle?:number
  tint?:Paint
  marks?:string[]
  seed:number
  quilt?:number
  // Length of an elastic tie over the lid, across the short side.
  tie?:number
  fill?:number
  // Straps over the lid, at x, down to anchors at +/- reach.
  bands?:{x:number;tint:Paint;reach:number;foot:number}[]
  // Cloth name tags and appliques, sewn flat to the lid.
  tags?:{x:number;y:number;w:number;h:number;tint:Paint;art?:Rect}[]
}
// Pull the grid towards both ends, so the rounded corners get the points.
export const crowd=(t:number)=>t-.62*Math.sin(TAU*t)/TAU
export function spread(t:number){
  let s=t
  for(let i=0;i<7;i++)s-=(crowd(s)-t)/Math.max(.2,1-.62*Math.cos(TAU*s))
  return Math.min(1,Math.max(0,s))
}
// A stowage bag made from quilted Nomex panels over foam: square enough
// to stack, softened at the edges, with a zipped lid. The base is at z=0.
export function cargoBag(b:Build,at:XYZ,w:number,h:number,d:number,spec:Cargo){
  const r=new Random(spec.seed*3571+17),a=r.range(0,TAU),c=r.range(0,TAU)
  const tint=spec.tint??r.pick([0xdad6c9,0xe0dcd0,0xd4cfbf]),hem=0xc4bfae
  const q=spec.quilt??.092,fill=spec.fill??1
  // Rounded-square perimeter, shared by the walls and the lid.
  const nx=Math.max(9,Math.round(w/.04)+1),ny=Math.max(9,Math.round(h/.04)+1)
  const radius=Math.min(.055,.16*Math.min(w,h))
  const seam=(s:number)=>1-Math.exp(-((s/q-Math.round(s/q))**2)*60)
  const border:[number,number][]=[]
  const corner=(x:number,y:number):[number,number]=>{
    const ax=Math.abs(x)-(w*.5-radius),ay=Math.abs(y)-(h*.5-radius)
    if(ax<=0||ay<=0)return [x,y]
    const l=Math.max(ax,ay)/Math.hypot(ax,ay)
    return [Math.sign(x)*(w*.5-radius+ax*l),Math.sign(y)*(h*.5-radius+ay*l)]
  }
  for(let i=0;i<nx;i++)border.push(corner(w*(crowd(i/nx)-.5),-h*.5))
  for(let i=0;i<ny;i++)border.push(corner(w*.5,h*(crowd(i/ny)-.5)))
  for(let i=0;i<nx;i++)border.push(corner(w*(.5-crowd(i/nx)),h*.5))
  for(let i=0;i<ny;i++)border.push(corner(-w*.5,h*(.5-crowd(i/ny))))
  let around=0
  const walk=border.map(([x,y],i)=>{const [u,v]=border[i?i-1:0];return around+=Math.hypot(x-u,y-v)})
  // The lid may only rise inside its own edge, or it lifts off the wall.
  const crown=(x:number,y:number,p=2*x/w,q=2*y/h)=>{
    const u=2*x/w,v=2*y/h,slack=Math.max(0,1-p**4)*Math.max(0,1-q**4)
    return d*(.93+.07*fill*slack)+.0045*seam(x+.013)*seam(y+.021)*slack+
      .006*slack*Math.sin(5*u+3*v+a)+.004*Math.sin(9*v-4*u+c)*slack+.009*Math.sin(14*u+6*v+c)*(1-slack)*slack
  }
  b.at(at,()=>{
    const levels=Math.max(4,Math.round(d/.045)),rows:XYZ[][]=[]
    for(let k=0;k<=levels;k++){
      const t=k/levels,z=d*.93*t
      const lip=t>.86?-.5*radius*((t-.86)/.14)**2:0
      rows.push(border.map(([x,y],i):XYZ=>{
        const along=walk[i],push=.012*fill*Math.sin(Math.PI*Math.min(1,t*1.06))+.0055*seam(along)*seam(z+.03)+
          .004*Math.sin(along*13+t*4+a)*(1-.4*t)
        const l=Math.hypot(x/w,y/h)*Math.max(w,h)||1,s=1+(push+lip)/Math.max(.08,l)
        return [x*s,y*s,z+.003*Math.sin(along*17+c)*t]
      }))
    }
    const top=rows[rows.length-1]
    b.loft(rows,tint)
    // The lid spans the last ring exactly, so its edge is the wall's edge.
    const edge=(k:number)=>top[(k+top.length)%top.length]
    const part=(p:XYZ,q:XYZ,t:number)=>p.map((c,i)=>c+(q[i]-c)*t)
    const smooth=(s0:number,t0:number):XYZ=>{
      const i=Math.round(s0*nx),j=Math.round(t0*ny),u=crowd(s0),v=crowd(t0)
      const s=edge(i),n=edge(2*nx+ny-i),w0=edge(-j),e=edge(nx+j)
      const corners=part(part(edge(0),edge(nx),u) as XYZ,part(edge(2*nx+ny),edge(nx+ny),u) as XYZ,v)
      const ns=part(s,n,v),we=part(w0,e,u),q=ns.map((c,a)=>c+we[a]-corners[a])
      return [q[0],q[1],q[2]+Math.max(0,crown(q[0],q[1],2*u-1,2*v-1)-d*.93)]
    }
    sheet(b,nx,ny,smooth,tint,'canvas')
    const surface=facets(smooth,nx,ny),lid=(u:number,v:number,lift=0):XYZ=>{const q=surface(spread(u),spread(v));return [q[0],q[1],q[2]+lift]}
    const rim=(z:number,grow:number)=>top.map(([x,y,zz]):XYZ=>[x*(1+grow),y*(1+grow),zz+z])
    // The zip follows the shoulder, where the wall leans in to the lid.
    const wall=rows[rows.length-2],shoulder=(t:number,out:number)=>wall.map((p,i):XYZ=>{
      const q=part(p,top[i],t),l=Math.hypot(q[0],q[1])||1
      return [q[0]*(1+.7*out/l),q[1]*(1+.7*out/l),q[2]+.7*out]
    })
    b.strip(shoulder(.36,.0016),shoulder(.64,.0016),hem,'soft')
    b.detail(()=>{
      const zip=shoulder(.5,.0028)
      b.cable([...zip,zip[0]],.0026,0x6f6b60,'rubber',border.length,4)
      const s=zip[Math.floor(nx*.8)]
      b.box(s,[.021,.009,.013],m.nickel,'metal',.002)
      b.cable([s,[s[0]+.008,s[1]-.012,s[2]-.014],[s[0]+.004,s[1]-.017,s[2]-.033]],.0017,0x37342f,'rubber',6,5)
      const edge=rim(.001,.002)
      b.cable([...edge,edge[0]],.0021,hem,'soft',border.length,4)
    })
    // Two carrying webs run down the long sides and stand off as grips.
    for(const s of pair)for(const t of pair){
      const x=t*w*.27,run:XYZ[][]=[]
      for(let i=0;i<=8;i++){
        const v=i/8,z=d*(.14+.7*v),bow=.012+.022*Math.sin(Math.PI*v)
        const y=s*(h*.5+bow)
        run.push([[x-.016,y,z],[x+.016,y,z],[x+.016,y+s*.003,z],[x-.016,y+s*.003,z]])
      }
      b.loft(s<0?run.reverse():run,0xcfcabb,'soft')
    }
    // Cargo straps take the place of the sewn webs they would cover.
    const web=(x:number)=>spec.bands?.some(s=>Math.abs(s.x-x)<.05)||sheet(b,3,ny,(u,v)=>lid(.5+x/w+(u-.5)*.032/w,.02+v*.96,.0024),0xcfcabb,'canvas')
    for(const s of pair)web(s*w*.27)
    for(const [i,text] of (spec.marks??[]).entries()){
      const tw=Math.min(.2,w*.4),th=tw*.278,y=(i%2?-.02:.18)*h
      let x=i%2?w*.04:-w*.03
      // Nobody writes under a strap.
      for(const s of spec.bands??[]){
        const gap=tw*.46+.015-Math.abs(x-s.x)
        if(gap>0)x+=(s.x>0?-1:1)*gap
      }
      sheet(b,10,4,(u,v)=>lid(.5+(x+(u-.5)*tw)/w,.5+(y+(v-.5)*th)/h,.0018),tint,'print',marker(text))
    }
    if(w>.4&&h>.4&&!spec.bands){
      // Inventory pocket in the corner of the lid, bound on all sides.
      const pocket=(pw:number,ph:number,lift:number)=>(s:number,t:number)=>lid(.5+(w*.02+(s-.5)*pw)/w,.27+((t-.5)*ph)/h,lift)
      sheet(b,12,8,pocket(.166,.118,.0022),0xb9b3a0,'canvas')
      sheet(b,12,8,pocket(.146,.0934,.0036),0xffffff,'print',stowageTile(spec.seed*3+2))
    }
    for(const {x,tint:shade,reach,foot} of spec.bands??[]){
      // Three points across, each resting on the cloth, so that no fold of
      // the lid comes up through the webbing.
      const half=.013,over=(i:number,dx:number)=>lid(.5+(x+dx)/w,crowd(i/ny*.5),.0034)
      const span=ny*2,run:XYZ[][]=[]
      for(let i=-1;i<=span+1;i++){
        const end=i<0?-1:i>span?1:0
        const [a,c,e]=[-half,0,half].map((dx):XYZ=>end?[x+dx,end*reach,foot]:[x+dx,...over(i,dx).slice(1)] as XYZ)
        const top=Math.max(c[2],(a[2]+e[2])*.5)+(end?0:.0006),drop=end?0:-.003
        run.push([a,[c[0],c[1],end?c[2]:top],e,[e[0],e[1]+end*.002,e[2]+drop],[a[0],a[1]+end*.002,a[2]+drop]])
      }
      b.loft(run,shade,'soft')
      for(const s of pair)b.box([x,s*reach*.985,foot+.008],[.036,.026,.012],m.gun,'rubber',.003)
    }
    for(const {x,y,w:tw,h:th,tint:shade,art} of spec.tags??[]){
      const on=(u:number,v:number,dw:number,lift:number)=>lid(.5+(x+(u-.5)*(tw+dw))/w,.5+(y+(v-.5)*(th+dw))/h,lift)
      sheet(b,10,5,(u,v)=>on(u,v,0,art?.0052:.0054),shade,'canvas')
      if(art)sheet(b,10,5,(u,v)=>on(u,v,-.008,.0066),0xffffff,'print',art)
    }
    if(spec.tie){
      const reach=spec.tie*.5,y=h*.06
      const over:XYZ[]=[[-reach,y-.03,.018],[-w*.5-.021,y-.012,d*.45],[-w*.46,y,d*.99],
        ...[-.25,0,.25].map((s):XYZ=>[s*w,y+.008*s,crown(s*w,y)+.007]),[w*.46,y+.01,d*.99],[w*.5+.021,y+.012,d*.45],[reach,y+.024,.018]]
      line(b,over,.0042,{jacket:'braid',color:0xb9bab6,ties:[.12,.88]})
      for(const s of pair){
        b.box([s*reach,s<0?y-.03:y+.024,.012],[.022,.012,.016],m.nickel,'metal',.003)
        b.detail(()=>b.cable([[s*reach,s<0?y-.03:y+.024,.012],[s*(reach+.013),y,.026],[s*(reach+.018),y,.009],[s*(reach+.006),y,.001]],
          .0021,m.silver,'metal',8,6))
      }
    }
  },[0,0,spec.angle??0])
}

// Foam packing block taped into a corner of a hold. Hard edges, no zip.
export function foamBlock(b:Build,at:XYZ,w:number,h:number,d:number,tint:Paint,marks:string[],angle=0){
  b.at(at,()=>{
    b.box([0,0,d*.5],[w,h,d],tint,'soft',.007)
    for(const s of pair)b.box([s*w*(w<.25?.41:.31),0,d+.0006],[.049,h+.002,.0014],0xd9cfa4,'soft')
    for(const [i,text] of marks.entries())b.decal([i%2?w*.09:-w*.03,(.22-.34*i)*h,d+.0005],.15,.0417,marker(text),tint)
  },[0,0,angle])
}
