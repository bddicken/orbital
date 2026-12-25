// Shared with the pixel worker, so keep this free of renderer imports.
export interface ResponseRows {size:number;count:number;values:Uint8Array}

// Each row of the transfer map describes a group of receivers. Keep one
// channel and regroup it so that a pane's contributions are contiguous.
export function unpackResponse(panes:number,width:number,height:number,
    pixels:(y:number,rows:number)=>Uint8ClampedArray):ResponseRows{
  const stride=width/(16*panes)
  const count=height/stride*16
  if(!Number.isInteger(stride)||stride<8||stride>48||count<32||count%32||count>2048)throw Error('Invalid sun transfer map')
  const size=stride-3
  const values=new Uint8Array(count*panes*size*size)
  for(let y=0;y<height;y+=stride){
    // Decode in strips to avoid a second RGBA copy of the full map.
    const strip=pixels(y+1,size)
    for(let k=0;k<16;k++){
      const group=16*y/stride+k
      for(let pane=0;pane<panes;pane++){
        const x0=(k*panes+pane)*stride+1
        for(let v=0;v<size;v++){
          const from=4*(width*v+x0)
          let to=(pane*size+v)*size*count+group
          for(let u=0;u<size;u++,to+=count)values[to]=strip[from+4*u]
        }
      }
    }
  }
  return {size,count,values}
}
