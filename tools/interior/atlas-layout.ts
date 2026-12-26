// Place the tallest artwork first, leaving a two-texel gutter on every
// side. A shorter neighbour can leave room for several rows of legends.
export function placeCards<T extends {id:string;w:number;h:number}>(cards:readonly T[],size:number){
  const free=[{x:0,y:0,w:size,h:size}]
  return cards.toSorted((a,b)=>b.h-a.h||b.w-a.w).map(card=>{
    const width=card.w+4,height=card.h+4
    let best=-1
    for(let i=0;i<free.length;i++){
      const slot=free[i]
      if(slot.w<width||slot.h<height)continue
      if(best<0||slot.y<free[best].y)best=i
    }
    if(best<0)throw Error('Atlas out of space at '+card.id)
    const [{x,y,w,h}]=free.splice(best,1)
    // Split across the full width below the card. The space at the
    // right ends at the split, so no two placements can share a pixel.
    if(w>width)free.push({x:x+width,y,w:w-width,h:height})
    if(h>height)free.push({x,y:y+height,w,h:h-height})
    return {card,x,y}
  })
}
