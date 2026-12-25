// Snap to the global texel lattice. The same column of air then has the
// same texel coordinates when a window follows the ISS across the date line.
export function origin(value:number,scale:number,step:number){
  const snaps=scale*step
  return Math.round(value*snaps)/snaps
}
export function longitudeDelta(a:number,b:number){
  return a-b-Math.round(a-b)
}

