// The inboard support bends around two sides of the blanket. Its
// three bays have different widths, with wider panels in the middle.
// Distances in this table are across a half wing, in metres.
export const bays=[[.115,.818,.119],[.834,1.641,.157],[1.657,2.359,.119]]

// Atlas regions vacated by the flat blanket and the five rows of
// oversized holes. The two legs share the same pitch at the bend.
export function trayChart(middle,back){
  const left=middle?544:12,right=middle?1012:522
  const top=back?12:211,bottom=back?192:337
  return [left,top,right-left,bottom-top]
}

const clamp=x=>Math.min(1,Math.max(0,x))
export function trayMasks(data,width){
  // ISS069-E-018537. The back has thirteen staggered rows with
  // unpunched lands around the studs. The side has larger openings
  // between the three groups of holes. Use the edge distance to give
  // the alpha test a smooth contour without increasing atlas size.
  for(const middle of [false,true])for(const back of [false,true]){
    const [left,top,w,h]=trayChart(middle,back)
    const span=middle?807:702,rise=back?259:182
    const sx=w/span,sy=h/rise
    const pixel=(x,y)=>4*((y+top)*width+x+left)
    for(let y=-6;y<h+6;y++)for(let x=-6;x<w+6;x++){
      const u=(x+.5)/sx,v=(y+.5)/sy
      const edge=back?Math.min(v,rise-v):rise-v
      const shade=1-.094*Math.exp(-Math.abs(edge-10)*.84)-.073*Math.exp(-Math.abs(v-132)*.61)
      const tint=edge<9?[190,120,31]:[198,197,189]
      const p=pixel(x,y)
      for(let k=0;k<3;k++)data[p+k]=Math.round(tint[k]*shade)
      data[p+3]=255
    }
    const mark=(u,v,r,solid=false)=>{
      const x0=Math.max(0,Math.floor((u-r)*sx)-2),x1=Math.min(w,Math.ceil((u+r)*sx)+2)
      const y0=Math.max(0,Math.floor((v-r)*sy)-2),y1=Math.min(h,Math.ceil((v+r)*sy)+2)
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const dx=(x+.5)/sx-u,dy=(y+.5)/sy-v
        const p=pixel(x,y)
        const d=Math.sqrt(dx*dx+dy*dy)-r
        if(d>3)continue
        if(solid){
          const c=d>0?clamp((d+.4)*.3):d>-.87?.47:dx*.47+dy>1?.67:1.19
          for(let k=0;k<3;k++)data[p+k]=Math.round(data[p+k]*c)
        }else{
          // The material has a 40% cutoff. Preserve a fine highlight
          // around each lip as the filtered edge rolls into the shadow.
          data[p+3]=Math.round(clamp(.4+.215*d)*255)
          const shade=clamp((dy-dx)/r*.55+.5)
          const rim=(1-clamp(d/2.63))*(.37*shade-.22)
          for(let k=0;k<3;k++)data[p+k]=Math.min(255,Math.round(data[p+k]*(1+rim)))
        }
      }
    }
    const count=middle?44:38
    const holes=(row,v,include)=>{
      const n=count-row%2
      for(let i=0;i<n;i++){
        const u=span*.5+(i-(n-1)*.5)*18.2
        if(include(u))mark(u,v,5.64)
      }
    }
    const end=middle?202:176
    const distance=u=>Math.min(u,span-u)
    if(back){
      for(let j=0;j<7;j++)holes(j,15+j*16.5,u=>{
        if(j<3)return true
        return distance(u)<end||Math.abs(u-span*.5)<(middle?94:63)
      })
      for(let j=0;j<6;j++)holes(j,156+j*16.5,()=>true)
      for(const sign of [-1,1]){
        const center=span*.5+sign*bays[middle?1:0][2]*1000
        for(const x of [-1,1]){
          const u=center+39*x
          for(let j=-1;j<3;j++)for(let k=-1;k<=1;k++)mark(u+9*k,100+9*j,1.58)
          mark(u,91,3.82,true)
        }
        for(const u of [center,span*.5+sign*(span*.5-21)])mark(u,134,4.8,true)
      }
    }else{
      for(let j=0;j<10;j++)holes(j,14+j*16.8,u=>{
        const d=distance(u)
        const zone=d<end||Math.abs(u-span*.5)<(middle?104:65)
        return (j===0||j>7||zone)&&Math.hypot(d-114,121-(14+j*16.8))>26
      })
      for(const sign of [-1,1]){
        mark(span*.5+sign*(span*.5-114),121,18.2)
        for(const k of [-1,1]){
          const u=span*.5+sign*(span*.5-end-44)+33*k
          for(const v of [40,103])mark(u,v,4.1,true)
        }
      }
    }
  }
}
