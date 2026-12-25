type Bounds=[number,number,number,number,number,number,number,...number[]]
export class Geography {
  private coords:Int16Array=new Int16Array()
  private names:string[]=[]
  private polygons:Bounds[]=[]
  readonly ocean='#0b1b2c'
  async load(){
    const response=await fetch('./data/geography.bin')
    this.parse(await response.arrayBuffer())
  }
  parse(data:ArrayBuffer) {
    const size=new DataView(data).getUint32(0,true)
    const [names,polygons]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)))
    this.coords=new Int16Array(data,4+size+size%2)
    this.names=names
    this.polygons=polygons
  }
  place(lat:number,lon:number){
    const x=lon*100,y=lat*100,c=this.coords
    for(const p of this.polygons) {
      if(x<p[2]||y<p[3]||x>p[4]||y>p[5])continue
      let inside=false
      for(let k=7;k<p.length;k++){
        for(let i=p[k-1],j=p[k]-2;i<p[k];j=i,i+=2) {
          if((c[i+1]>y)!==(c[j+1]>y)&&x<(c[j]-c[i])*(y-c[i+1])/(c[j+1]-c[i+1])+c[i])inside=!inside
        }
      }
      if(inside)return this.names[p[0]]
    }
    if(!this.polygons.length)return 'Low Earth orbit'
    // Natural Earth leaves small gaps between marine regions near the coast.
    if(Math.abs(lat)>62)return lat>0?'Arctic Ocean':'Southern Ocean'
    if(lon>24&&lon<115&&lat<28)return 'Indian Ocean'
    return (lat>=0?'North ':'South ')+(lon>108||lon< -70?'Pacific':'Atlantic')+' Ocean'
  }
  paint(ctx:CanvasRenderingContext2D,width:number,height:number,land:string,sea:string,lines='transparent') {
    ctx.fillStyle=sea
    ctx.fillRect(0,0,width,height)
    ctx.fillStyle=land
    ctx.strokeStyle=lines
    ctx.lineWidth=width/3400
    const c=this.coords
    for(const p of this.polygons){
      if(!p[1])continue
      ctx.beginPath()
      for(let k=7;k<p.length;k++){
        for(let i=p[k-1];i<p[k];i+=2){
          const x=(.5+c[i]/36000)*width,y=(.5-c[i+1]/18000)*height
          if(i===p[k-1])ctx.moveTo(x,y)
          else ctx.lineTo(x,y)
        }
        ctx.closePath()
      }
      ctx.fill('evenodd')
      if(lines!=='transparent')ctx.stroke()
    }
  }
}
