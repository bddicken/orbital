// Bake a periodic scalar field for windrows and rafts of sea ice. This
// supplies sub-grid shapes only. GFS determines the local fractional cover.
function currents(rand){
  const velocity=new Float32Array(256*256*2)
  // Perpendicular gradients of stream functions give a divergence-free
  // velocity field, with both large gyres and smaller, faster eddies.
  for(const scale of [3,4,6,9,13,20,26,44]){
    for(let k=0;k<7;k++){
      const a=rand()*Math.PI
      const i=Math.round(Math.cos(a)*scale),j=Math.round(Math.sin(a)*scale)
      const t=rand()*.5
      const w=1.145/scale**2.07
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const q=Math.sin((t+(x*i+y*j)/256)*2*Math.PI)*w
        const at=(x+y*256)*2
        velocity[at]+=q*j
        velocity[at+1]-=q*i
      }
    }
  }
  return velocity
}

export function floes(size,value,cells,rand){
  const mixed=currents(rand)
  let vx=0,vy=0
  function sample(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    const u=x-i,v=y-j
    const a=((i&255)+(j&255)*256)*2,b=(((i+1)&255)+(j&255)*256)*2
    const c=(a+512)&131071,d=(b+512)&131071
    const wa=(1-u)*(1-v),wb=u*(1-v),wc=(1-u)*v,wd=u*v
    vx=wa*mixed[a]+wb*mixed[b]+wc*mixed[c]+wd*mixed[d]
    vy=wa*mixed[a+1]+wb*mixed[b+1]+wc*mixed[c+1]+wd*mixed[d+1]
  }
  const pattern=new Uint16Array(size**2)
  const hist=new Uint32Array(4096)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size
    // Trace a point upstream with midpoint integration. Neighboring
    // source patches stretch into ribbons and fold around one another.
    let x=u*256,y=v*256
    const dt=1.28
    for(let s=0;s<48;s++){
      sample(x,y)
      sample(x-.5*dt*vx,y-.5*dt*vy)
      x-=dt*vx
      y-=dt*vy
    }
    x/=256
    y/=256
    const [a,b]=cells(u+.015*value(u,v,32),v+.015*value(v,u,32),32)
    const crack=Math.max(0,1-(b-a)*34)*value(u,v,16)
    const density=.58*value(x,y,16)+.30*value(x,y,32)+.16*value(x,y,128)
    const plate=.13*value(u,v,32)+.097*value(u,v,128)+.087*value(u,v,512)
    const pixel=Math.min(4095,Math.max(0,Math.floor(2940*(density+plate-.54*crack))))
    hist[pixel]++
    pattern[i+j*size]=pixel
  }
  // A uniform marginal distribution lets a fractional cover estimate
  // determine the threshold directly.
  let total=0
  for(let k=0;k<hist.length;k++){
    const n=hist[k]
    hist[k]=Math.round(255*(total+.5*n)/pattern.length)
    total+=n
  }
  return Uint8Array.from(pattern,n=>hist[n])
}
