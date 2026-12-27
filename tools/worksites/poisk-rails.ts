// The rails over MRM-2 follow the outer blanket. Stations are in the
// IGOAL frame, measured from the centre of the cylinder toward +X (+Z
// is 90 degrees). The two angled ladders and straight bars stay in place.
import {CatmullRomCurve3} from 'three'
import {
  Worksite,V,Y,steel,silver,aluminum,brass,champagne,seal,type Fixture,type XYZ,
} from './machine'
import {hold,rail,type Run} from './russian-rails'

const radians=Math.PI/180
const bronze=0x736955,clamp=0x595345,wrap=0xe9e6d9,both=[-1,1]
const waist=-1.883,shoulder=-.382,upper=1.2344
const point=(a:number,y:number,r:number):XYZ=>[-23.69+Math.cos(a*radians)*r,y,Math.sin(a*radians)*r]
const radial=(a:number)=>V([Math.cos(a*radians),0,Math.sin(a*radians)])
function face(b:Fixture,a:number,y:number,r:number,draw:()=>void){
  b.face(point(a,y,r),radial(a),Y,draw)
}

// A heel plate over the fabric, two blades and an outer saddle. The
// short plate at the outboard end takes the screw through the rail.
function bracket(b:Fixture,a:number,y:number,r:number,root:number,vertical=false){
  face(b,a,y,r,()=>{
    const dz=root-r
    b.at([0,0,0],()=>{
      b.panel([0,0,dz],[.078,.056,.044],0x897e68,.009,.002,'anodized')
      for(const s of both){
        b.box([s*.011,0,(dz+.01)*.5],[.006,.026,-dz-.026],clamp,'anodized')
        b.bolt(s*.028,0,dz+.022,.005)
      }
      b.panel([0,0,-.001],[.048,.037,.039],bronze,.004,.001,'anodized')
      b.detail(()=>{
        b.panel([0,0,dz+.024],[.037,.034,.006],steel,.003,.001,'metal')
        b.disc([0,0,.019],.008,.003,steel,'anodized',10)
        b.disc([0,0,.022],.005,.004,champagne,'metal',6)
      })
    },[0,0,vertical?Math.PI/2:0])
  })
}

// Distances in metres from the preceding support. Keep the whole
// extrusion in the mesh, reserving only clear lengths for the glove.
type Obstacle=[number,number]
function sweep(b:Fixture,a:number,end:number,y:number,r:number,blocked:Obstacle[]=[]){
  const length=(end-a)*radians*r
  const run:Run={length,outward:[0,1,0],point:d=>point(a+d/(radians*r),y,r)}
  rail(b,run,[.063,length-.063])
  let from=.042
  for(const [start,stop] of blocked){
    if(start-from>=.154)hold(b,run,from,start)
    from=stop
  }
  if(length-.042-from>=.154)hold(b,run,from,length-.042)
}

function collar(b:Fixture){
  // The nine short inclined stems disappear into the flared docking
  // collar. The three disconnected arcs meet their outboard ends.
  const y=.702,r=.944
  for(const angles of [[-17.82,19.8],[86,114,144],[167,193.07,219.1,252.5]]){
    for(const [i,a] of angles.entries()){
      face(b,a,y,r,()=>{
        b.panel([0,0,.002],[.046,.036,.042],bronze,.006,.001,'anodized')
        b.detail(()=>{
          b.disc([0,0,.024],.008,.005,silver,'metal',8)
          b.disc([0,0,.027],.005,.003,clamp,'metal',6)
        })
      })
      if(i)sweep(b,angles[i-1],a,y,r)
    }
  }
}

function upperBars(b:Fixture){
  // Clamp blocks and tape bands slide over the ends of the three
  // preserved axial extrusions. The aft one carries a second tier.
  for(const a of [-23.991,77.973,170.996]){
    bracket(b,a,.326,upper,1.094,true)
    face(b,a,0,upper,()=>{
      for(const y of [-.282,.258])b.box([0,y,0],[.028,.05,.028],wrap)
    })
  }
  for(const a of [-119,-84,-51.7,-39.1,-23.991,4.5,77.973,124.5,148,170.996,202.9])
    bracket(b,a,shoulder,upper,1.093)
  // A boom, the folded apparatus under the target and a strut
  // respectively cross the first three arcs of the shoulder.
  sweep(b,-119,-84,shoulder,upper,[[.593,.735]])
  sweep(b,-23.991,4.5,shoulder,upper,[[0,.48]])
  sweep(b,124.5,148,shoulder,upper,[[0,.287]])
  for(const [lo,hi] of [[148,170.996],[170.996,202.9]])
    sweep(b,lo,hi,shoulder,upper)
  const y=.0739
  bracket(b,195.7,y,upper,1.093)
  face(b,170.996,y,upper,()=>b.panel([0,0,0],[.042,.041,.035],clamp,.005,.001,'anodized'))
  sweep(b,170.996,195.7,y,upper)
}

// Four returning rails run down the tapered skirt, curving inboard as
// they approach Zvezda. Fit through the measured stations of each bow.
function returns(b:Fixture){
  const stations=[[-2.767,.868],[-2.717,.93],[-2.552,1.05],[-2.367,1.147],
    [-2.167,1.218],[-1.956,1.261],[waist,1.27]]
  for(const a of [-120.1,-29.9,69.9,149]){
    const curve=new CatmullRomCurve3(stations.map(([y,r])=>V(point(a,y,r))))
    const length=curve.getLength()
    const run:Run={length,outward:radial(a-90).toArray(),point:d=>curve.getPointAt(d/length).toArray()}
    rail(b,run,[.066,length-.077])
    if(a===69.9){
      hold(b,run,.043,.504)
      hold(b,run,.612,length-.049)
    }else hold(b,run,.043,length-.049)
    bracket(b,a,-2.767,.868,.693,true)
    face(b,a,waist,1.27,()=>{
      b.panel([0,-.013,0],[.039,.053,.037],clamp,.005,.002,'anodized')
      b.detail(()=>b.disc([0,-.026,.02],.006,.004,silver,'metal',6))
    })
  }
}

function lowerBars(b:Fixture){
  const angles=[-170.1,-148.1,-119.4,-91.6,-65.1,-29.9,-4.7,17.5,36,70.8,102,133.2,149.9,173]
  // Ladders, boom attachments and the feet at both ends of the two
  // covered carriers are all bolted directly through the lower hoop.
  const blocked=new Map<number,Obstacle[]>([
    [-148.1,[[0,.174],[.462,.56]]],[-119.4,[[.512,.6]]],[-91.6,[[0,.19]]],
    [-65.1,[[.29,.36],[.522,.59]]],[-29.9,[[0,.121]]],[-4.7,[[.103,.17],[.337,.405]]],
    [17.5,[[.13,.362]]],[36,[[.711,.745]]],[70.8,[[.091,.194]]],
    [102,[[.232,.346]]],[133.2,[[.311,.345]]],[173,[[0,.317]]],
  ])
  for(const [i,a] of angles.entries()){
    const next=i+1<angles.length?angles[i+1]:angles[0]+360
    bracket(b,a,waist,1.27,1.092)
    sweep(b,a,next,waist,1.27,blocked.get(a))
  }
  returns(b)
}

// The shallow carriers flanking the ring have insulated flaps over
// the row of four sockets. A narrow orange web follows each uneven
// outer edge. The two bent wires at each end secure the corners.
function carrier(b:Fixture,angle:number){
  face(b,angle,-1.768,1.259,()=>{
    b.panel([0,0,0],[.368,.121,.013],silver,.007,.001,'anodized')
    for(const s of both){
      const x=s*.116
      b.panel([x,-.083,0],[.027,.064,.013],bronze,.004,.001,'anodized')
      b.panel([x,-.115,.006],[.038,.038,.039],clamp,.004,.001,'anodized')
      b.detail(()=>{
        b.disc([x,-.115,.029],.012,.008,steel,'metal',14)
        b.disc([x,-.115,.037],.008,.009,brass,'metal',8)
        b.rod([x-.016,-.115,.041],[x+.016,-.115,.041],.003,aluminum,'metal',8)
      })
    }
    b.tube([[-.171,.042,-.002],[-.171,.119,-.002],[-.047,.119,-.002],[-.047,.042,-.002]],
      .0116,0x736c5e,.021,'anodized',10)
    for(const x of [-.171,-.047])b.box([x,.054,-.004],[.03,.03,.024],steel,'anodized')
    for(const x of [-.147,-.049,.049,.147]){
      b.disc([x,0,.006],.023,.007,seal,'rubber',14)
      b.disc([x,0,.019],.016,.024,champagne,'metal',10)
    }
    // Swept cross section of the soft cover. Pull in the fabric where
    // it is lashed down, letting it pillow out over each fitting.
    const seam=[[-.055,.004],[-.067,.014],[-.065,.04],[-.055,.052],
      [-.047,.057],[-.038,.059],[-.035,.058],[-.031,.06],[-.006,.062],[.018,.061],[.034,.059],
      [.044,.056],[.056,.047],[.063,.028],[.063,.01],[.054,.003]]
    const rows=Array.from({length:65},(_,i)=>{
      const u=i/32-1,x=-u*.19,pinch=1-.83*Math.pow(u,12)
      return seam.map(([y,z],j):XYZ=>{
        const fold=Math.cos(i*.82+j*.77+angle)*.0015+.0012*Math.cos(i*.365-j)
        const h=(z-.002)*pinch
        const billow=Math.cos(4*u*Math.PI+.17*j)*.0032
        return [x,y*(1-.11*u**10)+fold,.004+h*(1-billow/.06)+.86*fold]
      })
    })
    b.loft(rows,(_,j)=>j===4?0xb76822:j===2||j===11?0xc3b8a4:0xddd9ca,'soft')
    for(const end of [0,rows.length-1]){
      const cap=rows[end]
      for(let j=0;j<cap.length/2-1;j++){
        const k=cap.length-1-j
        if(end)b.quad(cap[j],cap[j+1],cap[k-1],cap[k],wrap,'soft')
        else b.quad(cap[k],cap[k-1],cap[j+1],cap[j],wrap,'soft')
      }
    }
    for(const s of both){
      b.cable([[s*.186,-.052,.003],[s*.178,-.06,.03],[s*.161,-.05,.053],
        [s*.134,-.044,.065],[s*.09,-.043,.065]],.0043,0xba6629,'soft',10,6)
      b.detail(()=>{
        for(const t of both){
          const x=s*.177,y=t*.045
          b.rod([x,y,-.007],[x,y,.046],.0035,steel,'metal',8)
          b.disc([x,y,.044],.006,.004,champagne,'metal',8)
          b.hoop([x+s*.006,y,.048],.012,.0017,silver,'metal',18)
          b.rod([x-s*.004,y-.009,.047],[x+s*.005,y+.012,.049],.0018,steel,'metal',6)
        }
      })
    }
  })
}

export function poiskRails(){
  const site=new Worksite('Poisk rails')
  site.add(265,b=>{
    collar(b)
    upperBars(b)
    lowerBars(b)
  })
  site.add(266,b=>{
    carrier(b,-45.3)
    carrier(b,6.59)
  })
  return site
}
