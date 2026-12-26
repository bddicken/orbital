import {Build,Random,TAU,type Paint,type XYZ} from '../mesh'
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
}
// A stowage bag made from quilted Nomex panels over foam: square enough
// to stack, softened at the edges, with a zipped lid. The base is at z=0.
export function cargoBag(b:Build,at:XYZ,w:number,h:number,d:number,spec:Cargo){
  const r=new Random(spec.seed*3571+17),a=r.range(0,TAU),c=r.range(0,TAU)
  const tint=spec.tint??r.pick([0xdad6c9,0xe0dcd0,0xd4cfbf]),hem=0xc4bfae
  const q=spec.quilt??.092,fill=spec.fill??1
  // Rounded-square perimeter, shared by the walls and the lid.
  const nx=Math.max(8,Math.round(w/.045)),ny=Math.max(8,Math.round(h/.045))
  const radius=Math.min(.055,.16*Math.min(w,h))
  const seam=(s:number)=>1-Math.exp(-((s/q-Math.round(s/q))**2)*60)
  const border:[number,number][]=[]
  const corner=(x:number,y:number):[number,number]=>{
    const ax=Math.abs(x)-(w*.5-radius),ay=Math.abs(y)-(h*.5-radius)
    if(ax<=0||ay<=0)return [x,y]
    const l=Math.max(ax,ay)/Math.hypot(ax,ay)
    return [Math.sign(x)*(w*.5-radius+ax*l),Math.sign(y)*(h*.5-radius+ay*l)]
  }
  for(let i=0;i<nx;i++)border.push(corner(w*(i/nx-.5),-h*.5))
  for(let i=0;i<ny;i++)border.push(corner(w*.5,h*(i/ny-.5)))
  for(let i=0;i<nx;i++)border.push(corner(w*(.5-i/nx),h*.5))
  for(let i=0;i<ny;i++)border.push(corner(-w*.5,h*(.5-i/ny)))
  const crown=(x:number,y:number)=>{
    const u=2*x/w,v=2*y/h,slack=Math.max(0,(1-u**4)*(1-v**4))
    return d*(.93+.07*fill*slack)+.0045*seam(x+.013)*seam(y+.021)*slack+
      .006*slack*Math.sin(5*u+3*v+a)+.004*Math.sin(9*v-4*u+c)*slack+.0035*Math.sin(14*u+6*v+c)*(1-slack)
  }
  b.at(at,()=>{
    const levels=Math.max(4,Math.round(d/.045)),rows:XYZ[][]=[]
    for(let k=0;k<=levels;k++){
      const t=k/levels,z=d*.93*t
      const lip=t>.86?-.5*radius*((t-.86)/.14)**2:0
      rows.push(border.map(([x,y],i):XYZ=>{
        const along=i*.045,push=.012*fill*Math.sin(Math.PI*Math.min(1,t*1.06))+.0055*seam(along)*seam(z+.03)+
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
    const smooth=(u:number,v:number):XYZ=>{
      const i=Math.round(u*nx),j=Math.round(v*ny)
      const s=edge(i),n=edge(2*nx+ny-i),w0=edge(-j),e=edge(nx+j)
      const corners=part(part(edge(0),edge(nx),u) as XYZ,part(edge(2*nx+ny),edge(nx+ny),u) as XYZ,v)
      const ns=part(s,n,v),we=part(w0,e,u),q=ns.map((c,a)=>c+we[a]-corners[a])
      return [q[0],q[1],q[2]+Math.max(0,crown(q[0],q[1])-d*.93)]
    }
    sheet(b,nx,ny,smooth,tint,'canvas')
    const surface=facets(smooth,nx,ny),lid=(u:number,v:number,lift=0):XYZ=>{const q=surface(u,v);return [q[0],q[1],q[2]+lift]}
    const rim=(z:number,grow:number)=>top.map(([x,y,zz]):XYZ=>[x*(1+grow),y*(1+grow),zz+z])
    b.strip(rim(-.026,.006),rim(-.006,.006),hem,'soft')
    b.detail(()=>{
      const zip=rim(-.016,.0095)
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
    const web=(x:number)=>sheet(b,3,ny,(u,v)=>lid(.5+x/w+(u-.5)*.032/w,.02+v*.96,.0024),0xcfcabb,'canvas')
    for(const s of pair)web(s*w*.27)
    for(const [i,text] of (spec.marks??[]).entries()){
      const tw=Math.min(.2,w*.34),th=tw*.278,x=i%2?w*.04:-w*.03,y=(i%2?-.02:.18)*h
      sheet(b,10,4,(u,v)=>lid(.5+(x+(u-.5)*tw)/w,.5+(y+(v-.5)*th)/h,.0018),tint,'print',marker(text))
    }
    if(w>.4&&h>.4&&!spec.bands){
      // Inventory pocket in the corner of the lid, bound on all sides.
      const pocket=(pw:number,ph:number,lift:number)=>(s:number,t:number)=>lid(.5+(w*.02+(s-.5)*pw)/w,.27+((t-.5)*ph)/h,lift)
      sheet(b,12,8,pocket(.166,.118,.0022),0xb9b3a0,'canvas')
      sheet(b,12,8,pocket(.146,.0934,.0036),0xffffff,'print',stowageTile(spec.seed*3+2))
    }
    for(const {x,tint:shade,reach,foot} of spec.bands??[]){
      const run:XYZ[]=[[x,-reach,foot]],half=.013
      for(let i=0;i<=ny*2;i++)run.push(lid(.5+x/w,i/ny*.5,.0046))
      run.push([x,reach,foot])
      b.loft(run.map(([,y,z],i)=>{
        const lean=i===0?-1:i===run.length-1?1:0
        return [[x-half,y,z],[x+half,y,z],[x+half,y+lean*.002,z-.0022],[x-half,y+lean*.002,z-.0022]] as XYZ[]
      }),shade,'soft')
      for(const s of pair)b.box([x,s*reach*.985,foot+.008],[.036,.026,.012],m.gun,'rubber',.003)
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
