// Greg Chamitoff (White) against Earth, 2008. The first five moves as the
// school team's coach reported them. The full score is not reproduced.
export const opening:[san:string,from:string,to:string][]=[
  ['1. d4','d2','d4'],['1… Nf6','g8','f6'],
  ['2. Nf3','g1','f3'],['2… d5','d7','d5'],
  ['3. Bf4','c1','f4'],['3… c5','c7','c5'],
  ['4. e3','e2','e3'],['4… Nc6','b8','c6'],
  ['5. Bb5','f1','b5'],['5… Qa5+','d8','a5'],
]
export const pitch=.0264
export const ranks=(()=>{
  const back='RNBQKBNR',men:{kind:string;square:string}[]=[]
  for(let i=0;i<8;i++){
    const file='abcdefgh'[i]
    men.push({kind:'w'+back[i],square:file+1},{kind:'wP',square:file+2},{kind:'bP',square:file+7},{kind:'b'+back[i],square:file+8})
  }
  return men
})()
/** White sits on the +Z side of the board. */
export function place(square:string):[x:number,z:number]{
  return [(square.charCodeAt(0)-100.5)*pitch,(4.5-Number(square[1]))*pitch]
}
