import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Texture} from 'three'
import {Graphics,TextureFiltering} from '../src/render/graphics'

const desktop={available:true,samples:[2,4],canvasSamples:4,limited:false,anisotropy:16}

test('graphics presets keep their original pixel budgets and lighting',()=>{
  const g=new Graphics(desktop)
  assert.deepEqual(g.values,{resolution:0,aa:4,lighting:2,effects:2,detail:1,filtering:0})
  assert.equal(g.size(1280,760,1,1.48).scale,1)
  assert.equal(g.size(1280,760,2,1.48).scale,1.48)
  assert.equal(g.size(1280,760,2,1.48).automaticLimit,1.56)
  g.select('ultra')
  assert.deepEqual(g.values,{resolution:240,aa:4,lighting:2,effects:2,detail:3,filtering:0})
  assert.equal(g.size(1280,760,1,1).scale,2.4)
  assert.equal(g.size(3840,2160,2,1).scale,Math.sqrt(10_000_000/(3840*2160)))
  g.select('fast')
  assert.deepEqual(g.values,{resolution:81,aa:4,lighting:0,effects:0,detail:0,filtering:0})
  assert.equal(g.size(1280,760,2,1).scale,.81)
  assert.equal(g.size(2560,1440,2,1).scale,Math.sqrt(1_400_000/(2560*1440)))
})

test('tuning one option keeps the others and a preset clears every override',()=>{
  const g=new Graphics(desktop)
  g.select('ultra')
  g.tune({aa:1})
  g.tune({effects:0,filtering:2})
  assert.equal(g.size(1280,760,1,1).scale,2.4)
  assert.deepEqual(g.overrides,{aa:1,effects:0,filtering:2})
  g.tune({resolution:0})
  assert.equal(g.size(1280,760,1,.87).scale,.87)
  assert.deepEqual(g.values,{resolution:0,aa:1,effects:0,filtering:2,lighting:2,detail:3})
  g.tune({resolution:150})
  assert.equal(g.size(1280,760,1,.87).scale,1.5)
  g.tune({filtering:0})
  assert.deepEqual(g.overrides,{resolution:150,aa:1,effects:0})
  g.select('ultra')
  assert.deepEqual(g.overrides,{})
  assert.equal(g.values.aa,4)
})

test('unsupported or malformed stored values cannot disable hardware limits',()=>{
  const g=new Graphics({...desktop,limited:true,available:false,anisotropy:1,samples:[]})
  assert.deepEqual(g.choices.aa,[4])
  assert.deepEqual(g.choices.filtering,[1])
  assert.equal(g.size(1280,760,2,1).automaticLimit,1.13)
  g.tune({aa:1,lighting:2,effects:2,filtering:16,detail:5,resolution:241})
  g.tune({resolution:'150',lighting:-1,detail:NaN,quality:'bad'})
  g.tune(null)
  assert.deepEqual(g.overrides,{})
  assert.equal(g.values.lighting,1)
  assert.equal(g.values.effects,0)
  g.tune({resolution:90,detail:2})
  assert.deepEqual(g.overrides,{resolution:90,detail:2})
})

test('a manual scale stays continuous across the Low preset and survives reload',()=>{
  const g=new Graphics(desktop)
  g.select('fast')
  for(const resolution of [80,81,82,81]){
    g.tune({resolution})
    assert.equal(g.size(3840,2160,1,1).scale,resolution/100)
  }
  const restored=new Graphics(desktop)
  restored.select('fast')
  restored.tune(g.overrides)
  assert.equal(restored.size(3840,2160,1,1).scale,.81)
  restored.select('fast')
  assert.ok(restored.size(3840,2160,1,1).scale<.5)
})

test('MSAA falls back to a supported count when switching to a half-float target',()=>{
  const g=new Graphics({...desktop,samples:[2]})
  g.select('fast')
  assert.equal(g.values.aa,4)
  g.tune({effects:1})
  assert.equal(g.values.aa,2)
  g.select('fast')
  assert.equal(g.values.aa,4)
})

test('texture filtering covers later loads and restores each original independently',()=>{
  const filters=new TextureFiltering()
  const atlas=new Texture(),weave=new Texture()
  atlas.anisotropy=8
  filters.add(atlas)
  filters.apply(2)
  filters.add(atlas)
  filters.add(weave,4)
  assert.deepEqual([atlas.anisotropy,weave.anisotropy],[2,2])
  const version=atlas.version
  filters.apply(2)
  assert.equal(atlas.version,version)
  filters.apply(0)
  assert.deepEqual([atlas.anisotropy,weave.anisotropy],[8,4])
})
