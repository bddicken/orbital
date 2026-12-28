type Slot=[x:number,y:number,w:number,h:number]
// Every maximal empty rectangle left on the sheet. A tile goes as low as
// it can, so small tags fill the ends of rows and the gaps beside tall
// cards. Plain shelves wasted one row in eight and had filled the sheet.
export function placeCards<T extends {id:string;w:number;h:number;extension?:boolean}>(cards:readonly T[],width:number,tallest=width){
  const placed:{card:T;x:number;y:number}[]=[]
  let free:Slot[]=[[0,0,width,tallest]]
  const inside=(a:Slot,b:Slot)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3]
  // Fit new markings into the gaps last. As long as the padded atlas
  // height holds, existing rooms keep their exact texture coordinates.
  for(const card of cards.toSorted((a,b)=>Number(!!a.extension)-Number(!!b.extension)||b.h-a.h||b.w-a.w)){
    const {id,w,h}=card,W=w+4,H=h+4
    let best:Slot|undefined
    for(const f of free)if(f[2]>=W&&f[3]>=H&&(!best||f[1]<best[1]||f[1]===best[1]&&f[0]<best[0]))best=f
    if(!best)throw Error('Atlas out of space at '+id)
    const [x,y]=best
    const kept:Slot[]=[],cut:Slot[]=[]
    for(const f of free){
      const [u,v,a,d]=f
      if(x>=u+a||x+W<=u||y>=v+d||y+H<=v){kept.push(f);continue}
      if(x>u)cut.push([u,v,x-u,d])
      if(x+W<u+a)cut.push([x+W,v,u+a-x-W,d])
      if(y>v)cut.push([u,v,a,y-v])
      if(y+H<v+d)cut.push([u,y+H,a,v+d-y-H])
    }
    free=[...kept,...cut.filter((s,i)=>s[2]>=5&&s[3]>=5&&!kept.some(k=>inside(s,k))&&
      !cut.some((k,j)=>i!==j&&inside(s,k)&&(j<i||!inside(k,s))))]
    placed.push({card,x,y})
  }
  return placed
}
