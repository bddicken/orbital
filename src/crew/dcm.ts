import {
  DataTexture,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,PlaneGeometry,
} from 'three'

// Five by seven cells under the cover glass. One small texture update per
// second, independent of camera distance, canvas resolution or time warp.
const glyphs:Record<string,number[]>={
  '0':[14,17,19,21,25,17,14],'1':[4,12,4,4,4,4,14],
  '2':[14,17,1,2,4,8,31],'3':[30,1,1,14,1,1,30],
  '4':[2,6,10,18,31,2,2],'5':[31,16,30,1,1,17,14],
  '6':[6,8,16,30,17,17,14],'7':[31,1,2,4,8,8,8],
  '8':[14,17,17,14,17,17,14],'9':[14,17,17,15,1,2,12],
  ':':[0,4,4,0,4,4,0],E:[31,16,16,30,16,16,31],
  V:[17,17,17,17,17,10,4],A:[14,17,17,31,17,17,17],
}
const width=74*4,height=11*4
const digits=(v:number)=>String(Math.floor(v)).padStart(2,'0')

export class ChestDisplay {
  private pixels=new Uint8Array(width*height*4)
  private face=new DataTexture(this.pixels,width,height)
  readonly mesh:Mesh<PlaneGeometry,MeshStandardMaterial>
  private last=-1
  constructor(){
    const face=this.face
    face.minFilter=LinearMipmapLinearFilter
    face.magFilter=LinearFilter
    face.generateMipmaps=true
    face.anisotropy=4
    const m=new MeshStandardMaterial({map:face,emissiveMap:face,emissive:0x9cb5a2,
      emissiveIntensity:.59,roughness:.28,metalness:.08})
    this.mesh=new Mesh(new PlaneGeometry(.141,.029),m)
    this.mesh.receiveShadow=true
    this.mesh.rotation.x=-Math.PI/2
    this.mesh.position.set(-.017,1.3339,-.282)
    this.update(0)
  }
  update(elapsed:number){
    const seconds=Math.floor(elapsed)
    if(seconds===this.last)return
    this.last=seconds
    const label='EVA '+digits(seconds/3600%100)+':'+digits(seconds/60%60)+':'+digits(seconds%60)
    for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
      const column=(x>>2)-1,row=8-(y>>2)
      const bits=glyphs[label[Math.floor(column/6)]]?.[row]??0
      const on=bits&(16>>(column%6))
      const value=on?(x%4===0||y%4===0?.48:1):0
      this.pixels[k]=4+151*value
      this.pixels[k+1]=10+207*value
      this.pixels[k+2]=9+114*value
      this.pixels[k+3]=255
    }
    this.face.needsUpdate=true
  }
}
