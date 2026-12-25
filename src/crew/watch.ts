import {CanvasTexture, Color, SRGBColorSpace, type MeshStandardMaterial} from 'three'

/** A single UTC texture can be shared by every cabin wristwatch. */
export class Wristwatch {
  private last=-1
  private readonly paint:CanvasRenderingContext2D
  readonly texture:CanvasTexture

  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    this.paint=canvas.getContext('2d')!
    this.texture=new CanvasTexture(canvas)
    this.texture.colorSpace=SRGBColorSpace
    this.texture.flipY=false
    this.texture.anisotropy=4
  }

  install(material:MeshStandardMaterial){
    material.map=material.emissiveMap=this.texture
    material.emissive=new Color(.086,.141,.149)
    material.needsUpdate=true
  }

  update(utc:number){
    const second=Math.floor(utc/1000)
    if(second===this.last)return
    this.last=second
    const c=this.paint
    const angle=Math.PI*2
    c.setTransform(1,0,0,1,128,128)
    c.fillStyle='#10161e'
    c.fillRect(-128,-128,256,256)
    for(let i=0;i<60;i++){
      const major=i%5===0
      c.fillStyle=major?'#f4f6ef':'#9ebacb'
      c.fillRect(major?-4:-1,-121,major?8:2,major?20:9)
      c.rotate(angle/60)
    }
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle='#ecefe9'
    c.font='bold 27px sans-serif'
    c.fillText('12',0,-80)
    c.fillText('3',83,0)
    c.fillText('9',-83,0)
    c.fillText('6',0,79)
    c.fillStyle='#7bbcdf'
    c.font='bold 16px monospace'
    c.fillText('U T C',0,-38)
    c.fillStyle='#b9ccc7'
    c.fillRect(-39,28,78,25)
    c.fillStyle='#15222d'
    c.font='bold 22px monospace'
    c.fillText(new Date(utc).toISOString().slice(11,16),0,42)
    const hand=(period:number,length:number,width:number,paint:string)=>{
      c.save()
      c.rotate(second%period/period*angle)
      c.fillStyle=paint
      c.fillRect(-width*.5,-length,width,length+19)
      c.restore()
    }
    hand(43200,63,11,'#fffef2')
    hand(3600,94,7,'#e3faec')
    hand(60,105,3,'#ff7035')
    c.fillStyle='#e18654'
    c.beginPath();c.arc(0,0,7,0,angle);c.fill()
    this.texture.needsUpdate=true
  }
}

