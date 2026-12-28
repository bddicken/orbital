import {test} from 'node:test'
import assert from 'node:assert/strict'
import {placeCards} from '../tools/interior/atlas-layout'

test('short labels can stack beside a tall sheet without sharing their texture gutters',()=>{
  const cards=[
    {id:'strip',w:28,h:4},{id:'plate',w:12,h:8},
    {id:'sheet',w:12,h:20},{id:'plate 2',w:12,h:8},
  ]
  const pixels=new Uint8Array(32*32)
  for(const {card,x,y} of placeCards(cards,32)){
    for(let j=y;j<y+card.h+4;j++)for(let i=x;i<x+card.w+4;i++){
      assert.ok(i>=0&&i<32&&j>=0&&j<32,card.id)
      pixels[j*32+i]++
    }
  }
  assert.ok(pixels.every(value=>value===1))
  assert.equal(cards[0].id,'strip','preserve registration order')
  assert.throws(()=>placeCards([...cards,{id:'extra',w:1,h:1}],32),/out of space at extra/)
})

test('supplemental markings occupy spare space without relocating existing labels',()=>{
  const existing=[{id:'tag',w:8,h:5},{id:'card',w:11,h:13},{id:'plate',w:9,h:8}]
  const extra={id:'new',w:16,h:18,extension:true}
  const layout=placeCards([extra,...existing],48)
  assert.deepEqual(layout.filter(p=>p.card!==extra),placeCards(existing,48))
  assert.ok(layout.some(p=>p.card===extra))
})
