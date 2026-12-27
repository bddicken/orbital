import {Path2D} from '@napi-rs/canvas'
import type {Rect} from '../interior/mesh'
import {tile} from './shell'

// Crew-13, KSC-20260927-PH-SPX01_0001, _0002 and _0006. Keep the
// side and aft stencils in the old badge footprint, with white around
// each for mip filtering. All the other ships keep their UVs.
export function emblems(){
  const [x,y,w,h]=tile('Dragon emblems',216,216,c=>{
    c.fillStyle='#fff'
    c.fillRect(0,0,216,216)
    c.lineWidth=10
    c.strokeStyle='#cf262b'
    c.stroke(new Path2D('M12 67V22C12 15 20 14 23 21L40 61C43 68 51 67 51 60V15'))
    for(const dx of [0,101]){
      c.save()
      c.translate(dx,0)
      c.stroke(new Path2D('M62 67L76 21C78 14 86 14 88 21L102 67'))
      c.restore()
    }
    c.stroke(new Path2D('M152 20H122C109 20 108 39 122 40L142 42C156 43 155 62 142 62H111'))
    c.fillStyle='#1c2735'
    c.fill(new Path2D('M29 143H51L80 161L67 170ZM89 175L104 168L142 192H116Z'))
    c.fill(new Path2D('M23 192Q101 141 201 136Q119 147 47 192Z'))
  })
  const agency:Rect=[x,y,w,h*81/215]
  const company:Rect=[x,y+h*121/215,w,h*90/215]
  return {agency,company}
}

export function crest(){
  return tile('Dragon',288,96,c=>{
    c.scale(288/320,96/76)
    c.fillStyle='#fff'
    c.fillRect(0,0,320,76)
    c.fillStyle='#19293a'
    c.fill(new Path2D('M44 4Q123 19 179 16L196 19L207 18L219 23L237 23L255 32L254 38L245 43L220 38L211 40Q191 38 176 48Q161 35 139 48Q123 31 85 28Q121 26 139 32Q128 23 94 16Z'))
    c.fillStyle='#fff'
    c.fill(new Path2D('M80 11Q124 23 145 24L182 23Q158 24 147 29Q120 23 80 11M181 30L203 23L212 26L201 26ZM224 33L254 37L255 39L247 38Z'))
    c.fillStyle='#19293a'
    c.font='bold 20px Arial, sans-serif'
    c.textAlign='center'
    c.translate(32,69)
    c.scale(1.52,1)
    for(const [i,ch] of [...'DRAGON'].entries())c.fillText(ch,i*33.6,0)
  })
}
