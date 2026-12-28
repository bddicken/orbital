import {tile,stitch} from '../emu/insignia'

const cream='#efeada',navy='#153267',gold='#ddaf4d',rust='#c52d37'
export function flag(){
  return tile('Россия',314,242,g=>{
    g.fillStyle=gold
    g.fillRect(0,0,314,242)
    g.textAlign='center'
    g.font='bold 54px Arial'
    g.fillStyle='#1e1e22'
    g.fillText('РОССИЯ',157,53,278)
    for(const [i,tint] of [cream,'#214d9a',rust].entries()){
      g.fillStyle=tint
      g.fillRect(11,62+i*56,292,56)
    }
    stitch(g,314,242,5)
  })
}

// An original circular mission badge. Keep it independent of the
// astronaut names and expedition numbers on the different flight suits.
export function stationBadge(){
  return tile('МКС',330,330,g=>{
    g.fillStyle='#dcd5c3'
    g.fillRect(0,0,330,330)
    g.translate(165,165)
    const circle=(r:number,color:string)=>{
      g.beginPath()
      g.arc(0,0,r,0,Math.PI*2)
      g.fillStyle=color
      g.fill()
    }
    circle(164,navy)
    circle(158,cream)
    circle(154,'#20417a')
    circle(123,'#8da7b8')
    circle(119,'#112543')
    g.save()
    g.clip()
    for(let i=0;i<37;i++){
      const a=i*3.912,r=35+(i%9)*11
      g.fillStyle=cream
      g.fillRect(r*Math.cos(a),r*Math.sin(a),3,3)
    }
    g.rotate(-.46)
    g.save()
    g.translate(0,256)
    circle(238,cream)
    circle(230,'#6db6d2')
    circle(222,'#2665a4')
    g.restore()
    g.strokeStyle=gold
    g.lineWidth=4
    g.beginPath()
    g.ellipse(0,42,129,43,1.23,0,Math.PI*2)
    g.stroke()
    g.fillStyle='#ddd9c7'
    g.fillRect(-95,-21,190,8)
    g.fillRect(-8,-71,16,106)
    g.fillRect(-18,-42,36,48)
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        g.fillStyle=i%2===0?'#eda543':gold
        g.fillRect(side*(39+17*i)-7,-74,14,108)
        g.fillStyle='#75452a'
        for(let j=0;j<11;j++)g.fillRect(side*(39+17*i)-7,-68+j*10,14,1.7)
      }
      g.fillStyle='#989bad'
      g.fillRect(side*15-10,-30,20,15)
    }
    g.restore()
    g.textAlign='center'
    g.fillStyle=cream
    g.font='bold 26px Arial'
    g.fillText('МКС',0,-128)
    g.rotate(Math.PI)
    for(const [i,color] of [cream,'#407cda',rust].entries()){
      g.fillStyle=color
      g.fillRect(-41,-148+i*7,82,7)
    }
    g.setLineDash([4,3])
    g.lineWidth=2
    g.strokeStyle=gold
    g.beginPath()
    g.arc(0,0,161,0,2*Math.PI)
    g.stroke()
  })
}

export function chestPatch(){
  return tile('Роскосмос',350,214,g=>{
    g.fillStyle=navy
    g.fillRect(0,0,350,214)
    g.lineWidth=4
    g.strokeStyle=cream
    g.beginPath()
    g.ellipse(175,91,62,20,-.3,0,Math.PI*2)
    g.stroke()
    g.fillStyle=rust
    g.beginPath()
    g.moveTo(106,139)
    g.lineTo(226,17)
    g.lineTo(161,122)
    g.lineTo(164,101)
    g.fill()
    g.fillStyle=cream
    g.font='bold 37px Arial'
    g.textAlign='center'
    g.fillText('РОСКОСМОС',175,181,302)
    stitch(g,350,214,8)
  })
}
