import {
  DataTexture,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,PlaneGeometry,
} from 'three'
import {orlanDisplay} from './orlan'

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
  'В':[30,17,17,30,17,17,30],'К':[17,18,20,24,20,18,17],'Д':[6,10,10,10,10,31,17],
  'О':[14,17,17,17,17,17,14],'Р':[30,17,17,30,16,16,16],'Л':[7,9,9,9,9,9,17],
  'А':[14,17,17,31,17,17,17],'Н':[17,17,17,31,17,17,17],'-':[0,0,0,31,0,0,0],
  'М':[17,27,21,21,17,17,17],'С':[14,17,16,16,16,17,14],
}
// Twelve positions plus the normally dark malfunction indicator at
// the right of the display (EMU Hardware Data Book, section 2.1.7.4).
const width=(13*6+2)*4,height=11*4
const digits=(v:number)=>String(Math.floor(v)).padStart(2,'0')

export class ChestDisplay {
  private pixels:Uint8Array
  private face:DataTexture
  readonly mesh:Mesh<PlaneGeometry,MeshStandardMaterial>
  private last=-1
  constructor(private orlan=false){
    const rows=orlan?2*height:height
    this.pixels=new Uint8Array(width*rows*4)
    const face=this.face=new DataTexture(this.pixels,width,rows)
    face.minFilter=LinearMipmapLinearFilter
    face.magFilter=LinearFilter
    face.generateMipmaps=true
    face.anisotropy=4
    const m=new MeshStandardMaterial({map:face,roughness:.357})
    // The LCD and its backlight share the same mask. The front
    // polarizer loses contrast at oblique angles. Keep the moving
    // glint of the Sun on the cover separate from the bright cells.
    m.customProgramCacheKey=()=>'EMU chest display'
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float transmission=smoothstep(.04,.46,facing)*(.76+.24*facing);
          totalEmissiveRadiance=diffuseColor.rgb*vec3(.207,.286,.224)*transmission;
          diffuseColor.rgb*=.53*transmission;
        `)
        .replace('#include <opaque_fragment>',`
          outgoingLight=totalEmissiveRadiance+totalDiffuse+mix(.71,.195,facing)*totalSpecular;
          #include <opaque_fragment>
        `)
    }
    const lcd=orlan?orlanDisplay:{x:-.017,y:1.3339,z:-.282,width:.141,height:.029}
    this.mesh=new Mesh(new PlaneGeometry(lcd.width,lcd.height),m)
    this.mesh.receiveShadow=true
    this.mesh.rotation.x=-Math.PI/2
    this.mesh.position.set(lcd.x,lcd.y,lcd.z)
    this.update(0)
  }
  update(elapsed:number){
    const seconds=Math.floor(elapsed)
    if(seconds===this.last)return
    this.last=seconds
    const label=(this.orlan?'ВКД ':'EVA ')+digits(seconds/3600%100)+':'+digits(seconds/60%60)+':'+digits(seconds%60)
    const rows=this.orlan?2*height:height
    for(let y=0,k=0;y<rows;y++)for(let x=0;x<width;x++,k+=4){
      const title=y>=height
      const column=(x>>2)-1,row=8-((y%height)>>2)
      const bits=glyphs[(title?'ОРЛАН-МКС  5':label)[Math.floor(column/6)]]?.[row]??0
      const cell=column>=0&&column<78&&column%6<5&&row>=0&&row<7
      const on=bits&(16>>(column%6))
      const value=cell?(on?1:.016)*(x%4===0||y%4===0?.48:1):0
      this.pixels[k]=4+(title?101:151)*value
      this.pixels[k+1]=10+207*value
      this.pixels[k+2]=9+(title?244:114)*value
      this.pixels[k+3]=255
    }
    this.face.needsUpdate=true
  }
}
