import {Random,TAU} from '../interior/mesh'

// A short valley and a shallower rolled lip, with two free ends. Bias
// each dart separately so the wrinkles die out between the seams and
// the gathered sections of one limb don't match those on the other.
export function folds(seed:number,count:number){
  const r=new Random(seed)
  const darts=Array.from({length:count},(_,i)=>({
    center:(i+r.range(-.28,.28))/count,
    angle:r.range(0,TAU),span:r.range(.47,1.55),skew:r.range(-.034,.034),
    width:r.range(.011,.022),curve:r.range(-.018,.018),
    depth:r.range(.52,1.31),lip:r.range(-.67,.67),
  }))
  return (t:number,a:number)=>{
    let fold=0
    for(const p of darts){
      if(Math.abs(t-p.center)>.116)continue
      const u=a-p.angle,w=(1-Math.cos(u))*p.span
      if(w>1.5)continue
      const d=(t-p.center+p.skew*Math.sin(u)+p.curve*Math.sin(2*u))/p.width
      if(Math.abs(d)>2.8)continue
      fold+=p.depth*(1.51*d*d+p.lip*d-1)*Math.exp(-d*d-2.25*w)
    }
    return fold
  }
}
