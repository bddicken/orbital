import {Build,type XYZ} from '../interior/mesh'
import {bay,bays,faceHalf,hingesPerBlock,battenBow,battenHalf,diagonal,tapered,wireRadius} from '../../src/station/mast-layout'

// FAST Mast. Dimensions in Knight et al., NASA 20120008187, Fig. 4
// and Appendix A. Repeat one face about the beam's longitudinal X axis.
// Face axes here are X along the boom, Y across, Z pointing outboard.
const h=faceHalf
const aluminum=0x9fa8b3, cable=0xbcc2bd, champagne=0xd2b987
const joint=0x979598, dark=0x3b454b, steel=0xc9c9c4, bronze=0xb87839

function ring(x:number,z:number,w:number):XYZ[]{
  return [[x,-h-w,z-w],[x,-h+w,z-w],[x,-h+w,z+w],[x,-h-w,z+w]]
}

function rigid(b:Build,x:number){
  // Open, tapered C-section and a tubular section with a pressed joint.
  const edge=(y:number,w:number,t:number,half:number):XYZ[]=>[
    [x-w,y,h+t],[x-w,y,h-half],[x+w,y,h-half],[x+w,y,h+t],
  ]
  const a=edge(-h,.013,.009,.012),c=edge(-.03,.0065,.007,.006)
  for(let j=0;j<3;j++)b.quad(a[j],a[j+1],c[j+1],c[j],j===1?0x878582:champagne,'metal')
  b.rod([x,-.039,h],[x,h,h],.00635,0xe2cfa4,'metal',6)
}

function flex(b:Build,x:number){
  // A glass-fibre batten is installed in compression. Its outward
  // bow is visible even on the far side of the truss.
  let a:XYZ[]=[]
  for(let j=0;j<=5;j++){
    const t=j/5,y=h*(2*t-1),z=h+battenBow*4*t*(1-t)
    const c:XYZ[]=[[x-battenHalf,y,z-.00349],[x-battenHalf,y,z+.00349],[x+battenHalf,y,z+.00349],[x+battenHalf,y,z-.00349]]
    if(a.length)b.strip(a,c,0xc68543,'paint')
    a=c
  }
}

function wires(b:Build,x:number){
  // Two crossed stainless wire ropes in each half bay, slightly offset
  // at their crossing. Use two narrow facets per strand at optical size.
  for(const end of [-1,1])for(const side of [-1,1]){
    const {x0,x1,y:y0,z}=diagonal(x,end,side)
    const r=wireRadius,y1=-y0
    b.quad([x0-r,y0,z],[x1-r,y1,z],[x1+r,y1,z],[x0+r,y0,z],cable,'metal')
    b.quad([x0,y0,z-r],[x0,y0,z+r],[x1,y1,z+r],[x1,y1,z-r],0xbab8b4,'metal')
  }
}

export function mast(b:Build){
  for(let j=0;j<4;j++)b.at([0,0,0],()=>{
    for(let i=0;i<bays;i++){
      const x=i*bay
      const r=tapered(i)?.00749:.00635
      const mid=x+bay*.5
      b.strip(ring(x,h,r),ring(mid,h,.00635),aluminum,'metal')
      b.strip(ring(mid,h,.00635),ring(x+bay,h,r),aluminum,'metal')
      rigid(b,x)
      flex(b,mid)
      wires(b,x)
    }
    rigid(b,bay*bays)
  },[j*Math.PI*.5,0,0])
}

// Fittings in a block of four consecutive bays. This is a shared mesh
// shown only along the part of a wing an observer can resolve.
export function fittings(b:Build){
  for(let j=0;j<4;j++)b.at([0,0,0],()=>{
    for(let i=0;i<hingesPerBlock;i++)for(const elbow of [false,true]){
      const x=(i+Number(elbow)*.5)*bay
      b.at([x,-h,h],()=>{
        b.box([0,0,.005],[.041,.028,.024],joint,'metal')
        b.box([0,0,.018],[.036,.022,.004],dark,'metal')
        b.box([0,-.011,0],[.026,.013,.039],steel,'metal')
        if(elbow){
          // A fork of two clevis ends, pin and keeper.
          for(const d of [-1,1]){
            b.box([0,.011*d,-.002],[.028,.003,.034],champagne,'metal')
            b.box([d*.021,0,-.002],[.019,.018,.021],0x74818c,'metal')
          }
          b.rod([0,-.024,0],[0,.018,0],.0076,0xcbcbca,'metal',8)
          b.rod([0,-.024,0],[0,-.028,0],.005,0x6a6251,'metal',6)
          b.box([0,.025,.0045],[.016,.028,.011],bronze,'metal')
        }else{
          b.box([0,.031,.001],[.029,.012,.026],champagne,'metal')
          b.box([0,0,-.02],[.017,.018,.023],aluminum,'metal')
          b.disc([0,0,.021],.0067,.003,steel,'metal',6)
        }
        for(const s of [-1,1]){
          b.disc([s*.012,.002,.02],.003,.004,0xd0c9b8,'metal',6)
          b.rod([s*.015,.009,.012],[s*.037,.045,.011],.0028,steel,'metal',5)
          b.rod([s*.015,-.009,-.009],[s*.037,-.012,-.044],.0028,steel,'metal',5)
        }
      })
      if(!elbow)b.rod([x,-.051,h],[x,-.018,h],.0078,0xd4d1b8,'metal',7)
    }
  },[j*Math.PI*.5,0,0])
}
