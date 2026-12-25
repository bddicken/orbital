import test from 'node:test'
import assert from 'node:assert/strict'
import {recallPlaces,storePlaces} from '../src/render/pacing-memory'

function storage(initial?:string){
  const items=new Map<string,string>()
  if(initial!==undefined)items.set('orbital.pacing.1',initial)
  return {getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,v)},items}
}

test('places are recalled for the settings they were learned under',()=>{
  const s=storage()
  storePlaces('medium',{destiny:1_500_000,orbit:2_000_000},1,s)
  storePlaces('low',{destiny:2_400_000},2,s)
  assert.deepEqual(recallPlaces('medium',s),{destiny:1_500_000,orbit:2_000_000})
  assert.deepEqual(recallPlaces('low',s),{destiny:2_400_000})
  assert.deepEqual(recallPlaces('high',s),{})
})

test('a later record replaces the earlier one, and an empty one forgets it',()=>{
  const s=storage()
  storePlaces('medium',{destiny:1_500_000,harmony:1_200_000},1,s)
  storePlaces('medium',{destiny:1_800_000},2,s)
  assert.deepEqual(recallPlaces('medium',s),{destiny:1_800_000})
  storePlaces('medium',{},3,s)
  assert.deepEqual(recallPlaces('medium',s),{})
})

test('only the most recent few settings are kept',()=>{
  const s=storage()
  for(let i=0;i<7;i++)storePlaces('settings '+i,{orbit:1e6+i},i,s)
  assert.deepEqual(recallPlaces('settings 6',s),{orbit:1e6+6})
  assert.deepEqual(recallPlaces('settings 3',s),{orbit:1e6+3})
  assert.deepEqual(recallPlaces('settings 2',s),{})
})

test('damaged or unavailable storage is the same as none',()=>{
  for(const text of ['not json','[]','null','{"medium":7}','{"medium":{"at":1,"places":{"a":"x","":5,"b":-1,"c":null,"d":9}}}']){
    const s=storage(text)
    assert.deepEqual(recallPlaces('medium',s),text.includes('"d"')?{d:9}:{})
    storePlaces('low',{orbit:5},1,s)
    assert.deepEqual(recallPlaces('low',s),{orbit:5})
  }
  assert.deepEqual(recallPlaces('medium',undefined),{})
  storePlaces('medium',{orbit:1},1,undefined)
  const failing={getItem(){throw Error('denied')},setItem(){throw Error('denied')}}
  assert.deepEqual(recallPlaces('medium',failing),{})
  storePlaces('medium',{orbit:1},1,failing)
})
